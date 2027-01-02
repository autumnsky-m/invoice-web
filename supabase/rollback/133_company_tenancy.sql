-- 20270102073947_company_tenancy를 되돌립니다(Task 133).
-- 공간이 둘 이상이면 자료가 섞이므로 중단합니다. 한 트랜잭션이라 중간에 실패하면 아무것도 바뀌지 않습니다.
-- 웹 코드가 quote_pdf_wait를 부르는 버전이면 먼저 이전 버전으로 되돌립니다.
-- 되돌린 뒤 supabase migration repair --status reverted 20270102073947 로 적용 기록도 지워야 다시 적용됩니다.
begin;
set local lock_timeout = '2s';

do $$ begin
  lock table public.companies in access exclusive mode;
  if (select count(*) from public.companies)>1 then
    raise exception '공간이 둘 이상이라 되돌릴 수 없습니다. 자료를 먼저 옮기거나 지워야 합니다.';
  end if;
end $$;

do $$
declare target regprocedure;
begin
  for target in select p.oid from pg_proc p where p.pronamespace='private'::regnamespace
    and p.proowner='app_tenant'::regrole loop
    execute format('alter function %s owner to postgres',target);
  end loop;
end $$;

drop function public.quote_pdf_wait(text), private.quote_pdf_wait(text);
drop function private.open_transfer(uuid);

-- 고치기 전 함수
CREATE OR REPLACE FUNCTION private.apply_membership(p_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := private.session_user_id();
  applicant uuid;
  clean_name text := private.trim_text(p_name);
begin
  if uid is null then raise insufficient_privilege using message = 'access_denied'; end if;
  if coalesce(clean_name,'') = '' then raise invalid_parameter_value using message = 'invalid_name'; end if;
  insert into public.profiles(user_id,signup_name,display_name) values(uid,clean_name,clean_name)
    on conflict (user_id) do nothing returning id into applicant;
  if found then
    insert into public.member_events(member_id,actor_id,action,to_status,to_role)
      values(applicant,applicant,'apply','pending','member');
  end if;
  return private.my_membership();
end
$function$
;
CREATE OR REPLACE FUNCTION private.create_folder(p_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  folder text := private.project_name(p_name);
  created boolean := false;
begin
  perform private.require_member();
  if coalesce(folder,'')='' then return '{"ok":false,"reason":"failed"}'::jsonb; end if;
  perform private.lock_folder(folder);
  if not exists (select from public.quotes where project_name=folder and trash_batch_id is null)
    and not exists (select from public.minutes where project_name=folder and trash_batch_id is null) then
    insert into public.project_folders(name) values(folder) on conflict(name) do nothing;
    created := found;
  end if;
  return jsonb_build_object('ok',true,'created',created,'name',folder);
end
$function$
;
CREATE OR REPLACE FUNCTION private.expire_members()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare target public.profiles;
begin
  perform private.open_transfer();
  for target in select * from public.profiles where purge_at<=clock_timestamp()
    order by purge_at for update skip locked loop
    perform private.retire_member(target,null,'autoPurge',clock_timestamp());
  end loop;
  delete from private.rechecks where started_at<=clock_timestamp()-interval '20 minutes';
  delete from private.cleanup_tickets where created_at<=clock_timestamp()-interval '2 minutes';
  delete from private.logins where logged_at<=clock_timestamp()-interval '720 hours';
  insert into private.member_cleanup(path)
    select o.name from storage.objects o where o.bucket_id='profile-photos'
      and o.created_at<clock_timestamp()-interval '1 hour' and o.archived_at is null
      and not coalesce(o.is_delete_marker,false)
      and o.name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.webp$'
      and not exists(select from public.profiles p where p.id::text||'/'||p.photo_id::text||'.webp'=o.name)
    on conflict do nothing;
end $function$
;
CREATE OR REPLACE FUNCTION private.lock_folder(p_name text)
 RETURNS void
 LANGUAGE sql
 STRICT
 SET search_path TO ''
AS $function$ select pg_advisory_xact_lock(hashtextextended(p_name, 2102)) $function$
;
CREATE OR REPLACE FUNCTION private.member_directory()
 RETURNS TABLE(id uuid, name text, signup_name text, photo_id uuid, role text, status text, requested_at timestamp with time zone, reviewed_at timestamp with time zone, purge_at timestamp with time zone, email text, provider text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.id,p.display_name,p.signup_name,p.photo_id,p.role,p.status,p.requested_at,
    p.reviewed_at,p.purge_at,case when p.status <> 'withdrawn' then u.email::text end,
    case when p.status <> 'withdrawn' and exists (select from auth.identities i
      where i.user_id=p.user_id and i.provider='google') then 'google' end
  from public.profiles p left join auth.users u on p.user_id=u.id
  where (select private.is_owner_mfa()) and (p.purge_at is null or p.purge_at > statement_timestamp())
  order by (p.status='pending') desc,p.requested_at desc,p.id
$function$
;
CREATE OR REPLACE FUNCTION private.next_document_number(p_day date)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  n text;
begin
  insert into private.document_number_counters as c(issued_on,last_number)
    values(p_day,1) on conflict (issued_on) do update set last_number=c.last_number+1
    returning last_number::text into n;
  return 'S-miles : '||to_char(p_day,'YYYYMMDD')||'_'||lpad(n,greatest(2,length(n)),'0');
end
$function$
;
CREATE OR REPLACE FUNCTION private.open_transfer()
 RETURNS private.transfers
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare t private.transfers;
begin
  perform pg_advisory_xact_lock(222,1);
  select * into t from private.transfers where status='pending' for update;
  if not found then return null; end if;
  if t.expires_at<=clock_timestamp() then
    perform private.resolve_transfer(t,'expired',null);
  elsif not exists(select from public.profiles where id=t.recipient and role='admin' and status='approved' and user_id is not null)
    or not exists(select from public.profiles where id=t.sender and role='owner' and status='approved') then
    perform private.resolve_transfer(t,'cancelled',null);
  else return t; end if;
  return null;
end $function$
;
CREATE OR REPLACE FUNCTION private.resolve_trash(p_selection jsonb, p_restore boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  stale constant jsonb := '{"ok":false,"reason":"stale"}';
  batch public.trash_batches;
  whole boolean;
  selected uuid[];
  selected_minutes uuid[];
  item uuid;
  minutes_item uuid;
  total integer;
begin
  perform private.require_member();
  if p_restore is null then return stale; end if;
  select * into batch from public.trash_batches where id=(p_selection->>'batchId')::uuid for update;
  if not found or batch.deleted_at <= clock_timestamp()-interval '720 hours' then return stale; end if;
  if p_selection->>'kind'='batch' then
    whole := true;
    if jsonb_typeof(p_selection->'count') is distinct from 'number' then return stale; end if;
    if p_restore and batch.manual then perform private.lock_folder(batch.folder_name); end if;
  elsif p_selection->>'kind'='quote' then
    whole := false;
    item := (p_selection->>'quoteId')::uuid;
  elsif p_selection->>'kind'='minutes' then
    whole := false;
    minutes_item := (p_selection->>'minutesId')::uuid;
  else
    return stale;
  end if;
  selected := array(select id from public.quotes
    where trash_batch_id=batch.id and (whole or id=item) order by id for update);
  selected_minutes := array(select id from public.minutes
    where trash_batch_id=batch.id and (whole or id=minutes_item) order by id for update);
  total := cardinality(selected)+cardinality(selected_minutes);
  -- 이전 화면에서 확인한 견적 수와 우연히 같은 개수의 다른 문서를 지우지 않는다.
  if whole and not p_restore then
    if jsonb_typeof(coalesce(p_selection->'minutesIds','[]')) is distinct from 'array' then return stale; end if;
    if selected_minutes is distinct from array(select value::uuid
        from jsonb_array_elements_text(p_selection->'minutesIds') order by 1) then return stale; end if;
  end if;
  if (whole and total <> (p_selection->'count')::numeric)
    or (not whole and total<>1)
    or batch.deleted_at <= clock_timestamp()-interval '720 hours' then return stale; end if;

  if p_restore then
    if whole and batch.manual then
      insert into public.project_folders(name,version) values(batch.folder_name,batch.id)
        on conflict(name) do nothing;
    end if;
    update public.quotes set trash_batch_id=null,revision=revision+1,updated_at=clock_timestamp()
      where id=any(selected) and trash_batch_id=batch.id;
    update public.minutes set trash_batch_id=null,revision=revision+1,updated_at=clock_timestamp()
      where id=any(selected_minutes) and trash_batch_id=batch.id;
  elsif not whole then
    delete from public.minutes where id=minutes_item and trash_batch_id=batch.id;
    delete from public.quotes where id=item and trash_batch_id=batch.id;
  end if;
  -- 전체 영구 삭제는 해당 이동 기록에 아직 남은 문서만 외래 키로 정리한다.
  if whole or (not batch.manual and not exists
    (select from public.quotes where trash_batch_id=batch.id)
    and not exists(select from public.minutes where trash_batch_id=batch.id)) then
    delete from public.trash_batches where id=batch.id;
  end if;
  return jsonb_build_object('ok',true,'batchId',batch.id,'quoteIds',selected,'minutesIds',selected_minutes);
exception when invalid_text_representation then return stale;
end
$function$
;
CREATE OR REPLACE FUNCTION private.retire_member(target profiles, actor uuid, reason text, processed timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if target.role='owner' then raise insufficient_privilege; end if;
  if target.user_id is not null or target.photo_id is not null then
    insert into private.member_cleanup(user_id,path)
      values(target.user_id,target.id::text||'/'||target.photo_id::text||'.webp');
  end if;
  delete from private.rechecks where member_id=target.id;
  delete from private.logins where user_id=target.user_id;
  insert into public.member_events(member_id,actor_id,automatic,action,from_role,to_role,from_status,to_status,created_at)
    values(target.id,actor,actor is null,reason,target.role,'member',target.status,
      case when reason in ('purge','autoPurge') then 'deleted' else 'withdrawn' end,processed);
  if reason in ('purge','autoPurge') then
    delete from public.profiles where id=target.id;
  else
    update public.profiles set status='withdrawn',withdrawn_at=processed,purge_at=processed+interval '720 hours',
      reviewed_at=processed,reviewed_by=actor,user_id=null,role='member',signup_name=null,display_name=null,photo_id=null
      where id=target.id;
  end if;
end $function$
;
CREATE OR REPLACE FUNCTION private.transfer_event(t private.transfers, actor uuid)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  insert into public.member_events(member_id,actor_id,automatic,action,transfer_id,
    from_role,to_role,from_status,to_status,created_at)
  select p.id,actor,actor is null,case when t.status='pending' then 'requestTransfer' else t.status end,
    t.id,p.role,case when t.status<>'accepted' then p.role
      when p.id=t.sender then 'admin' else 'owner' end,p.status,p.status,coalesce(t.resolved_at,t.requested_at)
  from public.profiles p where p.id in(t.sender,t.recipient)
$function$
;
CREATE OR REPLACE FUNCTION private.save_minutes(p_id uuid, p_body text, p_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  doc jsonb;
  current_revision bigint;
  saved_at timestamptz;
  written integer;
begin
  perform private.require_member();
  select revision into current_revision from public.minutes
    where id=p_id and trash_batch_id is null for update;
  if not found then return '{"ok":false,"reason":"not_found"}'::jsonb; end if;
  if current_revision is distinct from p_revision then
    return '{"ok":false,"reason":"conflict"}'::jsonb;
  end if;
  doc := private.parse_minutes(p_body,false);
  if doc is null then return '{"ok":false,"reason":"invalid"}'::jsonb; end if;

  begin
    update public.minutes set body=doc-'tasks',revision=revision+1,updated_at=clock_timestamp()
      where id=p_id returning revision,updated_at into current_revision,saved_at;
    delete from public.minutes_tasks old_task where old_task.minutes_id=p_id
      and not exists(select from jsonb_array_elements(doc->'tasks') t
        where (t->>'id')::uuid=old_task.id);

    -- 새 업무만 입력 상태를 사용한다. 남아 있는 업무의 진행 상태와 버전은 보존한다.
    insert into public.minutes_tasks as existing(id,minutes_id,position,content,assignee,due,status)
      select (t->>'id')::uuid,p_id,n-1,t->>'content',t->>'assignee',t->>'due',t->>'status'
      from jsonb_array_elements(doc->'tasks') with ordinality a(t,n)
      order by (t->>'id')::uuid
      on conflict(id) do update
        set position=excluded.position,content=excluded.content,assignee=excluded.assignee,due=excluded.due
        where existing.minutes_id=excluded.minutes_id;
    get diagnostics written = row_count;
    -- 다른 회의록의 업무에 걸린 경우 앞의 본문 변경과 삭제까지 취소한다.
    if written<>jsonb_array_length(doc->'tasks') then
      raise invalid_parameter_value using message='invalid_minutes_task';
    end if;
  exception when data_exception or integrity_constraint_violation then
    return '{"ok":false,"reason":"invalid"}'::jsonb;
  end;
  return jsonb_build_object('ok',true,'revision',current_revision,'updatedAt',saved_at,
    'tasks',private.minutes_task_rows(p_id,true));
end $function$
;

CREATE OR REPLACE FUNCTION private.team_members()
 RETURNS TABLE(name text, role text, photo_id uuid, is_self boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.display_name,p.role,p.photo_id,p.user_id=(select auth.uid())
  from public.profiles p
  where (select private.is_approved_member()) and p.status='approved' and p.user_id is not null
  order by case p.role when 'owner' then 1 when 'admin' then 2 else 3 end, p.display_name, p.id
$function$
;

CREATE OR REPLACE FUNCTION private.pdf_export_wait(p_number text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare target uuid;
begin
  select id into target from public.quotes where document_number=p_number
    and status='published' and trash_batch_id is null for share;
  if not found then return -1; end if;
  return private.export_wait('pdf',target);
end $function$
;

revoke all on function private.open_transfer() from public,anon,authenticated,service_role;
alter function private.rechecked(uuid) security invoker;
alter function private.supplier_image(text,uuid,jsonb) security invoker;

-- 정책
do $$
declare target record;
begin
  for target in select schemaname,tablename,policyname from pg_policies
    where schemaname in ('public','private') and policyname in ('company_wall','tenant_functions') loop
    execute format('drop policy %I on %I.%I',target.policyname,target.schemaname,target.tablename);
  end loop;
end $$;
alter policy counters_never_direct on private.document_number_counters to public;
alter policy internal_only on private.export_windows to public;
alter policy internal_only on private.logins to public;
alter policy internal_only on private.member_cleanup to public;
alter policy internal_only on private.minutes_viewers to public;
alter policy internal_only on private.quote_changes to public;
alter policy internal_only on private.quote_viewers to public;
alter policy internal_only on private.rechecks to public;
alter policy internal_only on private.transfers to public;
alter policy internal_only on public.minutes_shares to public;

-- 제약. 공간 열을 지우기 전에 원래 열만으로 되돌립니다.
alter table public.supplier drop constraint supplier_pkey, add constraint supplier_pkey primary key (id);
alter table public.quotes drop constraint quotes_document_number_key,
  add constraint quotes_document_number_key unique (document_number);
alter table private.document_number_counters drop constraint document_number_counters_pkey,
  add constraint document_number_counters_pkey primary key (issued_on);
alter table public.project_folders drop constraint project_folders_pkey,
  add constraint project_folders_pkey primary key (name);
drop index public.profiles_one_owner;
create unique index profiles_one_owner on public.profiles(role) where role='owner';
drop index private.one_open_transfer;
create unique index one_open_transfer on private.transfers(status) where status='pending';

alter table public.profiles drop column company_id;
alter table public.member_events drop column company_id;
alter table public.quotes drop column company_id;
alter table public.minutes drop column company_id;
alter table public.project_folders drop column company_id;
alter table public.trash_batches drop column company_id;
alter table public.supplier drop column company_id;
alter table private.document_number_counters drop column company_id;
alter table private.supplier_image_versions drop column company_id;
alter table private.transfers drop column company_id;

drop table public.companies;
drop function private.create_company_supplier(), private.current_company(), private.sole_company();

-- 전용 역할
alter default privileges for role postgres in schema private revoke execute on functions from app_tenant;
drop owned by app_tenant;
revoke app_tenant from postgres;
drop role app_tenant;

notify pgrst, 'reload schema';
commit;
