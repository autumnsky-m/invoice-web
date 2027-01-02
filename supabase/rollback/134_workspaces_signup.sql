-- 20270102084428_workspaces_signup.sql 되돌리기. Task 133까지 되돌리려면 이 파일을 먼저 실행합니다.
-- 순서: 1) 웹을 이전 버전으로 다시 배포 2) 이 파일 실행 3) supabase migration repair --status reverted 20270102084428
-- 삭제 예정인 공간이 있으면 실행하지 않습니다. 이전 함수로 돌아가면 그 자료가 다시 열립니다.
-- 이 파일 적용 전에 만든 회사·개인 공간과 회원은 남습니다. 초대 링크는 사라집니다.
-- 이미 영구 삭제한 공간은 '삭제된 공간'이라는 빈 기록으로 남습니다.
begin;
set local lock_timeout='2s';

-- 확인하는 동안 새 삭제 요청이 끼어들지 못하게 합니다.
lock table public.companies in share row exclusive mode;
do $$ begin
  if exists(select from public.companies where closed_at is not null and purged_at is null) then
    raise exception '삭제 예정인 공간이 있어 되돌릴 수 없습니다.';
  end if;
end $$;

drop function public.create_workspace(text,text,text), public.invite_state(), public.create_invite(),
  public.revoke_invite(), public.invite_preview(text), public.join_with_invite(text,text),
  public.close_company(text), public.restore_company(), public.leave_closed_company();
drop function private.create_workspace(text,text,text), private.invite_state(), private.create_invite(),
  private.revoke_invite(), private.invite_preview(text), private.join_with_invite(text,text),
  private.close_company(text), private.restore_company(), private.leave_closed_company(),
  private.invite_company(), private.purge_companies();
drop table private.invites;

-- Task 133 시점의 함수
CREATE OR REPLACE FUNCTION private.save_profile(p_name text, p_photo jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid;
  current_id uuid;
  next_id uuid;
  clean_name text:=private.trim_text(p_name);
begin
  select id,photo_id into actor,current_id from public.profiles
    where user_id=private.session_user_id() and status='approved' for update;
  if actor is null then raise insufficient_privilege using message='access_denied'; end if;
  if coalesce(clean_name,'')='' or jsonb_typeof(p_photo) is distinct from 'object' then
    raise invalid_parameter_value using message='invalid_profile'; end if;
  next_id:=case when p_photo?'id' then (p_photo->>'id')::uuid else current_id end;
  if next_id is distinct from current_id then
    if next_id is not null and not exists(
      select from storage.objects o where o.bucket_id='profile-photos'
      and o.name=actor::text||'/'||next_id::text||'.webp'
      and o.owner is null and coalesce(o.owner_id,'')='' and o.archived_at is null
      and not coalesce(o.is_delete_marker,false) and o.created_at>clock_timestamp()-interval '10 minutes'
      and o.metadata->>'mimetype'='image/webp' and (o.metadata->>'size')::bigint between 1 and 5242880
      and not exists(select from private.member_cleanup q where q.path=o.name)
    ) then raise invalid_parameter_value using message='invalid_photo'; end if;
    if current_id is not null then
      insert into private.member_cleanup(path) values(actor::text||'/'||current_id::text||'.webp');
    end if;
  end if;
  update public.profiles set display_name=clean_name,photo_id=next_id where id=actor;
end $function$
;;
CREATE OR REPLACE FUNCTION private.current_company()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select company_id from public.profiles where user_id=(select auth.uid())
$function$;

CREATE OR REPLACE FUNCTION private.is_approved_member()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select from public.profiles p where p.user_id = (select private.session_user_id())
    and p.status = 'approved')
$function$;

CREATE OR REPLACE FUNCTION private.is_owner_mfa()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select from public.profiles p where p.user_id = (select private.session_user_id(true))
    and p.role = 'owner' and p.status = 'approved')
$function$;

CREATE OR REPLACE FUNCTION private.require_member(owner_only boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  actor uuid;
begin
  select id into actor from public.profiles
  where user_id = private.session_user_id(owner_only) and status = 'approved'
    and (not owner_only or role = 'owner') for share;
  if actor is null then raise insufficient_privilege using message = 'access_denied'; end if;
  return actor;
end
$function$;

CREATE OR REPLACE FUNCTION private.my_membership()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := private.session_user_id();
  p public.profiles;
begin
  if uid is null then raise insufficient_privilege using message = 'access_denied'; end if;
  select * into p from public.profiles where user_id = uid;
  if not found then return null; end if;
  if p.status <> 'approved' then return jsonb_build_object('status',p.status); end if;
  return jsonb_build_object('id',p.id,'status',p.status,'role',p.role,'name',p.display_name,
    'signupName',p.signup_name,'photoId',p.photo_id);
end
$function$;

CREATE OR REPLACE FUNCTION private.customer_quote(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'documentNumber',q.document_number,'title',q.title,'clientName',q.client_name,
    'eventPeriod',q.event_period,'venue',q.venue,'paymentTerms',q.payment_terms,
    'issueDate',q.issue_date,'validDays',q.valid_days,'managementRate',q.management_rate,
    'profitRate',q.profit_rate,'roundingUnit',q.rounding_unit,'notice',q.notice,
    'columnWidths',q.column_widths,
    'supplierSnapshot',q.supplier_snapshot,'supplierImageIds',q.supplier_image_ids,
    'plans',(select jsonb_agg(jsonb_build_object(
      'name',p.name,'items',(select jsonb_agg(jsonb_build_object(
        'category',i.category,'name',i.name,'description',i.description,
        'quantity',i.quantity,'days',i.days,'unitPrice',i.unit_price,
        'manualAmount',i.manual_amount,'continuesItem',i.continues_item,
        'excluded',i.excluded,'note',i.note) order by i.position)
        from public.quote_items i where i.plan_id=p.id)
    ) order by p.position) from public.quote_plans p where p.quote_id=q.id)
  )
  from public.quotes q
  where current_setting('role')='service_role' and p_token ~ '^[0-9a-f]{48}$'
    and q.share_token=p_token and q.status='published' and q.trash_batch_id is null
$function$;

CREATE OR REPLACE FUNCTION private.shared_minutes(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select s.public from public.minutes_shares s
  join public.minutes m on m.id=s.minutes_id
  where s.token=p_token and m.trash_batch_id is null and s.expires_at>clock_timestamp()
$function$;

CREATE OR REPLACE FUNCTION private.shared_minutes_pdf_wait(p_token text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  doc uuid;
  target uuid;
  deadline timestamptz;
  wait_seconds integer;
begin
  -- 공유 갱신·중지와 같은 순서로 부모 행을 잠근 뒤 현재 링크를 다시 읽는다.
  select m.id into doc from public.minutes m join public.minutes_shares s on s.minutes_id=m.id
    where s.token=p_token and m.trash_batch_id is null and s.expires_at>clock_timestamp()
    for share of m;
  if not found then return -1; end if;
  select link_id,expires_at into target,deadline from public.minutes_shares
    where minutes_id=doc and token=p_token and expires_at>clock_timestamp() for share;
  if not found then return -1; end if;
  wait_seconds := private.export_wait('minutes_shared_pdf',target);
  if clock_timestamp()>=deadline then raise sqlstate 'P3502'; end if;
  return wait_seconds;
exception when sqlstate 'P3502' then
  -- 한도 기록 잠금을 기다리는 동안 만료됐다면 추가한 기록도 취소한다.
  return -1;
end $function$;

CREATE OR REPLACE FUNCTION private.quote_pdf_wait(p_token text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare target uuid;
begin
  select id into target from public.quotes where share_token=p_token
    and status='published' and trash_batch_id is null for share;
  if not found then return -1; end if;
  return private.export_wait('pdf',target);
end $function$;

CREATE OR REPLACE FUNCTION private.pdf_export_wait(p_number text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare target uuid;
begin
  select id into strict target from public.quotes where document_number=p_number
    and status='published' and trash_batch_id is null for share;
  return private.export_wait('pdf',target);
exception when no_data_found or too_many_rows then return -1;
end $function$;

CREATE OR REPLACE FUNCTION private.expire_members()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION private.apply_membership(p_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.apply_membership(p_name text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.apply_membership(p_name) $function$;

revoke all on function public.apply_membership(text), private.apply_membership(text)
  from public, anon, authenticated, service_role;
grant execute on function public.apply_membership(text), private.apply_membership(text) to authenticated;

drop function private.company_open(uuid);
alter table public.companies drop constraint companies_closed,
  drop column closed_at, drop column purge_at, drop column purged_at;

notify pgrst, 'reload schema';
commit;
