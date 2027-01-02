-- 회사·개인 공간: 업무 자료를 공간별로 나눕니다(Task 133). RPC 이름과 인자는 그대로입니다.
--
-- 격리 방식
--   1. 로그인한 회원의 업무를 처리하는 security definer 함수는 전용 역할 app_tenant 소유로 둡니다.
--      app_tenant는 RLS를 받으므로 함수 안에서도 다른 공간의 행이 보이지 않습니다.
--   2. 공간에 속한 표마다 제한(restrictive) 정책 company_wall을 겁니다.
--   3. auth·storage를 읽거나 로그인 없이 부르는 함수만 postgres 소유로 남기고 직접 거릅니다.
--
-- 이 뒤에 private에 만드는 security definer 함수는 app_tenant 소유로 바꾸거나,
-- 133 시험의 예외 목록에 추가해야 합니다(시험이 검사합니다).

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  kind text not null default 'company' check (kind in ('company','personal')),
  document_prefix text not null default '' check (char_length(document_prefix) <= 20),
  created_at timestamptz not null default now()
);

-- 지금까지의 자료가 속하는 첫 공간. 문서번호 모양(S-miles : ...)을 이어 씁니다.
insert into public.companies(id,name,document_prefix) values (
  '00000000-0000-4000-8000-000000000001',
  coalesce((select nullif(btrim(left(company_name,100)),'') from public.supplier where id=1),'우리 회사'),
  'S-miles');

-- 상수 기본값으로 추가해 UPDATE 없이 기존 행을 첫 공간에 넣습니다(잠금·버전 트리거가 돌지 않음).
alter table public.profiles add column company_id uuid not null
  default '00000000-0000-4000-8000-000000000001' references public.companies;
alter table public.member_events add column company_id uuid not null
  default '00000000-0000-4000-8000-000000000001' references public.companies;
alter table public.quotes add column company_id uuid not null
  default '00000000-0000-4000-8000-000000000001' references public.companies;
alter table public.minutes add column company_id uuid not null
  default '00000000-0000-4000-8000-000000000001' references public.companies;
alter table public.project_folders add column company_id uuid not null
  default '00000000-0000-4000-8000-000000000001' references public.companies;
alter table public.trash_batches add column company_id uuid not null
  default '00000000-0000-4000-8000-000000000001' references public.companies;
alter table public.supplier add column company_id uuid not null
  default '00000000-0000-4000-8000-000000000001' references public.companies;
alter table private.document_number_counters add column company_id uuid not null
  default '00000000-0000-4000-8000-000000000001' references public.companies;
alter table private.supplier_image_versions add column company_id uuid not null
  default '00000000-0000-4000-8000-000000000001' references public.companies;
alter table private.transfers add column company_id uuid not null
  default '00000000-0000-4000-8000-000000000001' references public.companies;

-- 어느 공간인지만 알려 줍니다. 세션이 유효한지는 require_member·is_approved_member가 따로 검사합니다.
-- session_user_id를 쓰지 않는 이유: 본인 탈퇴는 첫 단계에서 세션이 무효가 되고 이력을 이어서 남깁니다.
create function private.current_company() returns uuid
language sql stable security definer set search_path='' as $$
  select company_id from public.profiles where user_id=(select auth.uid())
$$;

-- 공간이 하나뿐일 때의 기본값. 둘 이상이면 null이라, 공간을 정하지 않은 저장은 실패합니다.
create function private.sole_company() returns uuid
language sql stable security definer set search_path='' as $$
  select case when count(*)=1 then (array_agg(id))[1] end from public.companies
$$;

alter table public.profiles alter column company_id set default coalesce(private.current_company(),private.sole_company());
alter table public.member_events alter column company_id set default coalesce(private.current_company(),private.sole_company());
alter table public.quotes alter column company_id set default coalesce(private.current_company(),private.sole_company());
alter table public.minutes alter column company_id set default coalesce(private.current_company(),private.sole_company());
alter table public.project_folders alter column company_id set default coalesce(private.current_company(),private.sole_company());
alter table public.trash_batches alter column company_id set default coalesce(private.current_company(),private.sole_company());
alter table public.supplier alter column company_id set default coalesce(private.current_company(),private.sole_company());
alter table private.document_number_counters alter column company_id set default coalesce(private.current_company(),private.sole_company());
alter table private.supplier_image_versions alter column company_id set default coalesce(private.current_company(),private.sole_company());
alter table private.transfers alter column company_id set default coalesce(private.current_company(),private.sole_company());

-- 공간마다 하나씩 있어야 하는 값: 공급자 정보, 문서번호, 폴더 이름, 대표, 진행 중인 이관
alter table public.supplier drop constraint supplier_pkey, add primary key (company_id,id);
alter table public.quotes drop constraint quotes_document_number_key,
  add constraint quotes_document_number_key unique (company_id,document_number);
alter table private.document_number_counters drop constraint document_number_counters_pkey,
  add primary key (company_id,issued_on);
alter table public.project_folders drop constraint project_folders_pkey, add primary key (company_id,name);
drop index public.profiles_one_owner;
create unique index profiles_one_owner on public.profiles(company_id) where role='owner';
drop index private.one_open_transfer;
create unique index one_open_transfer on private.transfers(company_id) where status='pending';

create index profiles_company on public.profiles(company_id);
create index member_events_company on public.member_events(company_id);
create index minutes_company on public.minutes(company_id);
create index trash_batches_company on public.trash_batches(company_id);

-- 새 공간에는 빈 공급자 정보가 함께 생깁니다.
create function private.create_company_supplier() returns trigger
language plpgsql set search_path='' as $$
begin
  insert into public.supplier(company_id) values(new.id);
  return new;
end $$;
create trigger company_supplier after insert on public.companies
  for each row execute function private.create_company_supplier();

-- 전용 역할과 권한
do $$ begin
  create role app_tenant nologin;
exception when duplicate_object then null;
end $$;
grant app_tenant to postgres with inherit true, set true;
grant usage on schema public, private, extensions to app_tenant;

alter table public.companies enable row level security;
revoke all on public.companies from public, anon, authenticated, service_role;
grant select on public.companies to authenticated, app_tenant;
create policy own_company on public.companies for select to authenticated, app_tenant
  using (id=(select private.current_company()) and (select private.is_approved_member()));

grant select, insert, update, delete on
  public.profiles, public.member_events, public.quotes, public.quote_plans, public.quote_items,
  public.minutes, public.minutes_tasks, public.minutes_shares, public.project_folders,
  public.trash_batches, public.supplier,
  private.document_number_counters, private.transfers, private.rechecks, private.logins,
  private.member_cleanup, private.export_windows, private.quote_viewers, private.minutes_viewers,
  private.quote_changes
to app_tenant;

-- 모든 역할을 막던 제한 정책은 API 역할에만 겁니다. 허용 정책이 없어 직접 접근은 계속 막힙니다.
alter policy counters_never_direct on private.document_number_counters to anon, authenticated;
alter policy internal_only on private.export_windows to anon, authenticated;
alter policy internal_only on private.logins to anon, authenticated;
alter policy internal_only on private.member_cleanup to anon, authenticated;
alter policy internal_only on private.minutes_viewers to anon, authenticated;
alter policy internal_only on private.quote_changes to anon, authenticated;
alter policy internal_only on private.quote_viewers to anon, authenticated;
alter policy internal_only on private.rechecks to anon, authenticated;
alter policy internal_only on private.transfers to anon, authenticated;
alter policy internal_only on public.minutes_shares to anon, authenticated;

do $$
declare
  target text;
begin
  foreach target in array array[
    'public.profiles','public.member_events','public.quotes','public.quote_plans','public.quote_items',
    'public.minutes','public.minutes_tasks','public.minutes_shares','public.project_folders',
    'public.trash_batches','public.supplier','private.document_number_counters','private.transfers',
    'private.rechecks','private.logins','private.member_cleanup','private.export_windows',
    'private.quote_viewers','private.minutes_viewers','private.quote_changes']
  loop
    execute format('create policy tenant_functions on %s for all to app_tenant using (true) with check (true)',target);
  end loop;

  -- 공간 열이 있는 표
  foreach target in array array[
    'public.profiles','public.member_events','public.quotes','public.minutes','public.project_folders',
    'public.trash_batches','public.supplier','private.document_number_counters',
    'private.supplier_image_versions','private.transfers']
  loop
    execute format('create policy company_wall on %s as restrictive for all to authenticated, app_tenant
      using (company_id=(select private.current_company()))
      with check (company_id=(select private.current_company()))',target);
  end loop;
end $$;

-- 부모를 따르는 표. 부모 조회에도 같은 벽이 적용됩니다.
create policy company_wall on public.quote_plans as restrictive for all to authenticated, app_tenant
  using (exists(select from public.quotes p where p.id=quote_plans.quote_id))
  with check (exists(select from public.quotes p where p.id=quote_plans.quote_id));
create policy company_wall on public.quote_items as restrictive for all to authenticated, app_tenant
  using (exists(select from public.quote_plans p where p.id=quote_items.plan_id))
  with check (exists(select from public.quote_plans p where p.id=quote_items.plan_id));
create policy company_wall on public.minutes_tasks as restrictive for all to authenticated, app_tenant
  using (exists(select from public.minutes p where p.id=minutes_tasks.minutes_id))
  with check (exists(select from public.minutes p where p.id=minutes_tasks.minutes_id));
create policy company_wall on public.minutes_shares as restrictive for all to authenticated, app_tenant
  using (exists(select from public.minutes p where p.id=minutes_shares.minutes_id))
  with check (exists(select from public.minutes p where p.id=minutes_shares.minutes_id));
create policy company_wall on private.quote_viewers as restrictive for all to authenticated, app_tenant
  using (exists(select from public.quotes p where p.id=quote_viewers.quote_id))
  with check (exists(select from public.quotes p where p.id=quote_viewers.quote_id));
create policy company_wall on private.quote_changes as restrictive for all to authenticated, app_tenant
  using (exists(select from public.quotes p where p.id=quote_changes.quote_id))
  with check (exists(select from public.quotes p where p.id=quote_changes.quote_id));
create policy company_wall on private.minutes_viewers as restrictive for all to authenticated, app_tenant
  using (exists(select from public.minutes p where p.id=minutes_viewers.minutes_id))
  with check (exists(select from public.minutes p where p.id=minutes_viewers.minutes_id));

-- 함수 변경

-- 초대·공간 만들기가 생기기 전(Task 134)까지는 공간이 하나일 때만 가입을 받습니다.
create or replace function private.apply_membership(p_name text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid := private.session_user_id();
  applicant uuid;
  target uuid;
  clean_name text := private.trim_text(p_name);
begin
  if uid is null then raise insufficient_privilege using message = 'access_denied'; end if;
  if coalesce(clean_name,'') = '' then raise invalid_parameter_value using message = 'invalid_name'; end if;
  if not exists(select from public.profiles where user_id=uid) then
    target := private.sole_company();
    if target is null then raise insufficient_privilege using message = 'invite_required'; end if;
    insert into public.profiles(company_id,user_id,signup_name,display_name)
      values(target,uid,clean_name,clean_name)
      on conflict (user_id) do nothing returning id into applicant;
    if found then
      insert into public.member_events(company_id,member_id,actor_id,action,to_status,to_role)
        values(target,applicant,applicant,'apply','pending','member');
    end if;
  end if;
  return private.my_membership();
end $$;

create or replace function private.team_members()
returns table(name text, role text, photo_id uuid, is_self boolean)
language sql stable security definer set search_path='' as $$
  select p.display_name,p.role,p.photo_id,p.user_id=(select private.session_user_id())
  from public.profiles p
  where (select private.is_approved_member()) and p.status='approved' and p.user_id is not null
  order by case p.role when 'owner' then 1 when 'admin' then 2 else 3 end, p.display_name, p.id
$$;

-- auth.users의 이메일을 읽어 postgres 소유로 남기므로 공간을 직접 거릅니다.
create or replace function private.member_directory()
returns table(id uuid, name text, signup_name text, photo_id uuid, role text, status text,
  requested_at timestamptz, reviewed_at timestamptz, purge_at timestamptz, email text, provider text)
language sql stable security definer set search_path='' as $$
  select p.id,p.display_name,p.signup_name,p.photo_id,p.role,p.status,p.requested_at,
    p.reviewed_at,p.purge_at,case when p.status <> 'withdrawn' then u.email::text end,
    case when p.status <> 'withdrawn' and exists (select from auth.identities i
      where i.user_id=p.user_id and i.provider='google') then 'google' end
  from public.profiles p left join auth.users u on p.user_id=u.id
  where (select private.is_owner_mfa()) and p.company_id=(select private.current_company())
    and (p.purge_at is null or p.purge_at > statement_timestamp())
  order by (p.status='pending') desc,p.requested_at desc,p.id
$$;

-- 전용 역할의 함수가 부를 수 있도록 postgres 권한으로 실행합니다(auth·storage 조회).
alter function private.rechecked(uuid) security definer;
alter function private.supplier_image(text,uuid,jsonb) security definer;

create or replace function private.next_document_number(p_day date)
returns text language plpgsql set search_path='' as $$
declare
  space uuid := coalesce(private.current_company(),private.sole_company());
  prefix text;
  n text;
begin
  insert into private.document_number_counters as c(company_id,issued_on,last_number)
    values(space,p_day,1) on conflict (company_id,issued_on) do update set last_number=c.last_number+1
    returning last_number::text into n;
  select document_prefix into prefix from public.companies where id=space;
  return case when coalesce(prefix,'')='' then '' else prefix||' : ' end
    ||to_char(p_day,'YYYYMMDD')||'_'||lpad(n,greatest(2,length(n)),'0');
end $$;

create or replace function private.lock_folder(p_name text)
returns void language sql strict set search_path='' as $$
  select pg_advisory_xact_lock(hashtextextended(
    coalesce(private.current_company()::text,'')||'/'||p_name, 2102))
$$;

create or replace function private.create_folder(p_name text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  folder text := private.project_name(p_name);
  created boolean := false;
begin
  perform private.require_member();
  if coalesce(folder,'')='' then return '{"ok":false,"reason":"failed"}'::jsonb; end if;
  perform private.lock_folder(folder);
  if not exists (select from public.quotes where project_name=folder and trash_batch_id is null)
    and not exists (select from public.minutes where project_name=folder and trash_batch_id is null) then
    insert into public.project_folders(name) values(folder) on conflict(company_id,name) do nothing;
    created := found;
  end if;
  return jsonb_build_object('ok',true,'created',created,'name',folder);
end $$;

create or replace function private.resolve_trash(p_selection jsonb, p_restore boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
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
        on conflict(company_id,name) do nothing;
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
end $$;

-- 다른 공간의 업무 ID를 넣으면 on conflict 갱신이 RLS에 걸려 42501이 됩니다.
-- 전처럼 invalid를 돌려주도록 예외 절에 insufficient_privilege만 더합니다.
create or replace function private.save_minutes(p_id uuid, p_body text, p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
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
  exception when data_exception or integrity_constraint_violation or insufficient_privilege then
    return '{"ok":false,"reason":"invalid"}'::jsonb;
  end;
  return jsonb_build_object('ok',true,'revision',current_revision,'updatedAt',saved_at,
    'tasks',private.minutes_task_rows(p_id,true));
end $$;

-- 이관은 공간마다 따로 진행합니다. 예약 작업은 공간을 지정해 부릅니다.
drop function private.open_transfer();
create function private.open_transfer(p_company uuid default private.current_company())
returns private.transfers language plpgsql set search_path='' as $$
declare t private.transfers;
begin
  perform pg_advisory_xact_lock(222,1);
  select * into t from private.transfers where status='pending' and company_id=p_company for update;
  if not found then return null; end if;
  if t.expires_at<=clock_timestamp() then
    perform private.resolve_transfer(t,'expired',null);
  elsif not exists(select from public.profiles where id=t.recipient and role='admin' and status='approved' and user_id is not null)
    or not exists(select from public.profiles where id=t.sender and role='owner' and status='approved') then
    perform private.resolve_transfer(t,'cancelled',null);
  else return t; end if;
  return null;
end $$;

create or replace function private.transfer_event(t private.transfers, actor uuid)
returns void language sql set search_path='' as $$
  insert into public.member_events(company_id,member_id,actor_id,automatic,action,transfer_id,
    from_role,to_role,from_status,to_status,created_at)
  select p.company_id,p.id,actor,actor is null,case when t.status='pending' then 'requestTransfer' else t.status end,
    t.id,p.role,case when t.status<>'accepted' then p.role
      when p.id=t.sender then 'admin' else 'owner' end,p.status,p.status,coalesce(t.resolved_at,t.requested_at)
  from public.profiles p where p.id in(t.sender,t.recipient)
$$;

create or replace function private.retire_member(target public.profiles, actor uuid, reason text, processed timestamptz)
returns void language plpgsql set search_path='' as $$
begin
  if target.role='owner' then raise insufficient_privilege; end if;
  if target.user_id is not null or target.photo_id is not null then
    insert into private.member_cleanup(user_id,path)
      values(target.user_id,target.id::text||'/'||target.photo_id::text||'.webp');
  end if;
  delete from private.rechecks where member_id=target.id;
  delete from private.logins where user_id=target.user_id;
  insert into public.member_events(company_id,member_id,actor_id,automatic,action,from_role,to_role,from_status,to_status,created_at)
    values(target.company_id,target.id,actor,actor is null,reason,target.role,'member',target.status,
      case when reason in ('purge','autoPurge') then 'deleted' else 'withdrawn' end,processed);
  if reason in ('purge','autoPurge') then
    delete from public.profiles where id=target.id;
  else
    update public.profiles set status='withdrawn',withdrawn_at=processed,purge_at=processed+interval '720 hours',
      reviewed_at=processed,reviewed_by=actor,user_id=null,role='member',signup_name=null,display_name=null,photo_id=null
      where id=target.id;
  end if;
end $$;

create or replace function private.expire_members()
returns void language plpgsql set search_path='' as $$
declare
  target public.profiles;
  space uuid;
begin
  for space in select company_id from private.transfers where status='pending' order by company_id loop
    perform private.open_transfer(space);
  end loop;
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
end $$;

-- 고객 링크의 PDF 제한은 문서번호 대신 공유 토큰으로 찾습니다. 문서번호는 이제 공간 안에서만 유일합니다.
create function private.quote_pdf_wait(p_token text)
returns integer language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  select id into target from public.quotes where share_token=p_token
    and status='published' and trash_batch_id is null for share;
  if not found then return -1; end if;
  return private.export_wait('pdf',target);
end $$;
create function public.quote_pdf_wait(p_token text)
returns integer language sql security invoker set search_path='' as $$
  select private.quote_pdf_wait(p_token)
$$;
revoke all on function public.quote_pdf_wait(text), private.quote_pdf_wait(text)
  from public, anon, authenticated, service_role;
grant execute on function public.quote_pdf_wait(text), private.quote_pdf_wait(text) to service_role;

-- 배포돼 있는 웹이 아직 부르는 함수. 번호가 겹치면 아무 문서도 고르지 않습니다.
create or replace function private.pdf_export_wait(p_number text)
returns integer language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  select id into strict target from public.quotes where document_number=p_number
    and status='published' and trash_batch_id is null for share;
  return private.export_wait('pdf',target);
exception when no_data_found or too_many_rows then return -1;
end $$;

-- 새 함수까지 만든 뒤 전용 역할에 실행 권한과 소유권을 줍니다.
grant execute on all functions in schema private to app_tenant;
-- 예약 작업과 서버 전용 함수는 전용 역할이 부를 일이 없습니다.
revoke execute on function
  private.expire_members(), private.expire_trash(), private.dispatch_cleanup(),
  private.cleanup_ticket(), private.take_cleanup(uuid), private.finish_cleanup(uuid),
  private.unused_supplier_images(), private.profile_photo_path(uuid), private.customer_quote(text),
  private.shared_minutes(text), private.shared_minutes_pdf_wait(text),
  private.pdf_export_wait(text), private.quote_pdf_wait(text)
from app_tenant;
alter default privileges for role postgres in schema private grant execute on functions to app_tenant;
revoke all on function private.current_company(), private.sole_company() from public, anon, service_role;
grant execute on function private.current_company() to authenticated;

grant create on schema private to app_tenant;
do $$
declare
  names constant text[] := array[
    'change_quote_alias','create_folder','create_minutes_copy','create_quote_copy','duplicate_minutes',
    'editor_minutes','excel_export_wait','leave_minutes','leave_quote','list_minutes_rows','list_trash',
    'member_change','minutes_export_wait','move_to_trash','new_quote','open_new_minutes','open_new_quote',
    'profile_photo_visible','published_token','resolve_trash','review_membership','save_minutes',
    'save_supplier','set_minutes_task_status','set_quote_alias','share_minutes','team_members',
    'trashed_minutes','trashed_quote','unpublish_quote','unshare_minutes','watch_minutes','watch_quote',
    'write_quote'];
  target regprocedure;
  changed integer := 0;
begin
  for target in select p.oid from pg_proc p
    where p.pronamespace='private'::regnamespace and p.proname=any(names) loop
    execute format('alter function %s owner to app_tenant',target);
    changed := changed+1;
  end loop;
  if changed<>cardinality(names) then
    raise exception '소유자를 바꿀 함수 수가 다릅니다: % / %',changed,cardinality(names);
  end if;
end $$;
revoke create on schema private from app_tenant;

notify pgrst, 'reload schema';
