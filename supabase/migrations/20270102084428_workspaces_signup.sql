-- Task 134: 가입 흐름(회사 만들기·초대 참여·개인으로 시작)과 공간 삭제
--
-- 공간 삭제는 바로 접근을 막고 720시간(30일) 뒤 영구 삭제합니다. 그 전에는 대표가 취소할 수 있습니다.

alter table public.companies
  add column closed_at timestamptz,
  add column purge_at timestamptz,
  add column purged_at timestamptz,
  add constraint companies_closed check ((closed_at is null)=(purge_at is null));

-- 삭제를 요청한 공간인지. 닫힌 공간은 회원 업무와 고객 링크가 모두 멈춥니다.
create function private.company_open(p_company uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.companies where id=p_company and closed_at is null)
$$;

create or replace function private.current_company() returns uuid
language sql stable security definer set search_path='' as $$
  select p.company_id from public.profiles p join public.companies c on c.id=p.company_id
    where p.user_id=(select auth.uid()) and c.closed_at is null
$$;

create or replace function private.is_approved_member()
returns boolean language sql stable security definer set search_path='' as $$
  select exists (select from public.profiles p where p.user_id = (select private.session_user_id())
    and p.status = 'approved' and private.company_open(p.company_id))
$$;

create or replace function private.is_owner_mfa()
returns boolean language sql stable security definer set search_path='' as $$
  select exists (select from public.profiles p where p.user_id = (select private.session_user_id(true))
    and p.role = 'owner' and p.status = 'approved' and private.company_open(p.company_id))
$$;

create or replace function private.require_member(owner_only boolean default false)
returns uuid language plpgsql set search_path='' as $$
declare
  actor uuid;
begin
  select id into actor from public.profiles
  where user_id = private.session_user_id(owner_only) and status = 'approved'
    and (not owner_only or role = 'owner') and private.company_open(company_id) for share;
  if actor is null then raise insufficient_privilege using message = 'access_denied'; end if;
  return actor;
end
$$;

create or replace function private.my_membership()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  uid uuid := private.session_user_id();
  p public.profiles;
  c public.companies;
  space jsonb;
begin
  if uid is null then raise insufficient_privilege using message = 'access_denied'; end if;
  select * into p from public.profiles where user_id = uid;
  if not found then return null; end if;
  select * into strict c from public.companies where id = p.company_id;
  space := jsonb_build_object('kind',c.kind,'name',c.name);
  if c.closed_at is not null and p.status in ('approved','suspended') then
    return jsonb_build_object('status','closed','role',p.role,'company',space,'purgeAt',c.purge_at);
  end if;
  if p.status <> 'approved' then return jsonb_build_object('status',p.status); end if;
  return jsonb_build_object('id',p.id,'status',p.status,'role',p.role,'name',p.display_name,
    'signupName',p.signup_name,'photoId',p.photo_id,'company',space);
end
$$;

-- 가입. 아직 공간이 없는 Google 계정만 만들거나 참여할 수 있습니다(계정 하나에 공간 하나).
create function private.create_workspace(p_kind text, p_company_name text, p_name text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid := private.session_user_id();
  space uuid;
  member uuid;
  clean_name text := private.trim_text(p_name);
  space_name text := private.trim_text(p_company_name);
begin
  if uid is null then raise insufficient_privilege using message='access_denied'; end if;
  if p_kind is null or p_kind not in ('company','personal') or coalesce(clean_name,'')=''
    or (p_kind='company' and coalesce(space_name,'')='') then
    raise invalid_parameter_value using message='invalid_name';
  end if;
  if exists(select from public.profiles where user_id=uid) then return private.my_membership(); end if;
  insert into public.companies(name,kind)
    values(case when p_kind='personal' then clean_name else space_name end,p_kind) returning id into space;
  insert into public.profiles(company_id,user_id,signup_name,display_name,role,status,reviewed_at)
    values(space,uid,clean_name,clean_name,'owner','approved',clock_timestamp()) returning id into member;
  insert into public.member_events(company_id,member_id,action,to_status,to_role)
    values(space,member,'approve','approved','owner');
  return private.my_membership();
end $$;

-- 초대 링크. 회사마다 하나이고, 새로 만들면 이전 링크는 꺼집니다.
create table private.invites (
  company_id uuid primary key references public.companies on delete cascade,
  token text not null unique check (token ~ '^[0-9a-f]{48}$'),
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null
);
create index invites_creator on private.invites(created_by);
alter table private.invites enable row level security;
revoke all on private.invites from public, anon, authenticated, service_role;
grant select, insert, update, delete on private.invites to app_tenant;
create policy internal_only on private.invites as restrictive for all to anon, authenticated
  using (false) with check (false);
create policy tenant_functions on private.invites for all to app_tenant using (true) with check (true);
create policy company_wall on private.invites as restrictive for all to authenticated, app_tenant
  using (company_id=(select private.current_company()))
  with check (company_id=(select private.current_company()));

-- 초대를 다룰 수 있는 사람(2단계 인증한 회사 대표)의 공간을 돌려줍니다.
create function private.invite_company() returns uuid
language plpgsql set search_path='' as $$
declare
  actor uuid := private.require_member(true);
  space uuid;
begin
  select p.company_id into space from public.profiles p join public.companies c on c.id=p.company_id
    where p.id=actor and c.kind='company';
  if space is null then raise insufficient_privilege using message='access_denied'; end if;
  return space;
end $$;

create function private.invite_state() returns jsonb
language plpgsql security definer set search_path='' as $$
declare space uuid := private.invite_company();
begin
  return (select jsonb_build_object('token',token,'expiresAt',expires_at) from private.invites
    where company_id=space and expires_at>clock_timestamp());
end $$;

create function private.create_invite() returns jsonb
language plpgsql security definer set search_path='' as $$
declare space uuid := private.invite_company();
begin
  insert into private.invites(company_id,token,created_by,expires_at)
    values(space,encode(extensions.gen_random_bytes(24),'hex'),private.require_member(),
      clock_timestamp()+interval '168 hours')
  on conflict (company_id) do update set token=excluded.token,created_by=excluded.created_by,
    created_at=clock_timestamp(),expires_at=excluded.expires_at;
  return private.invite_state();
end $$;

create function private.revoke_invite() returns void
language plpgsql security definer set search_path='' as $$
declare space uuid := private.invite_company();
begin
  delete from private.invites where company_id=space;
end $$;

-- 로그인한 신청자에게 회사 이름만 알려 줍니다. 쓸 수 없는 링크면 null입니다.
create function private.invite_preview(p_token text) returns text
language sql stable security definer set search_path='' as $$
  select c.name from private.invites i join public.companies c on c.id=i.company_id
    where (select private.session_user_id()) is not null and i.token=p_token
      and i.expires_at>clock_timestamp() and c.closed_at is null
$$;

create function private.join_with_invite(p_token text, p_name text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid := private.session_user_id();
  space uuid;
  applicant uuid;
  clean_name text := private.trim_text(p_name);
begin
  if uid is null then raise insufficient_privilege using message='access_denied'; end if;
  if coalesce(clean_name,'')='' then raise invalid_parameter_value using message='invalid_name'; end if;
  if exists(select from public.profiles where user_id=uid) then return private.my_membership(); end if;
  -- 삭제 요청과 겹치면 먼저 끝난 쪽을 따릅니다.
  select c.id into space from private.invites i join public.companies c on c.id=i.company_id
    where i.token=p_token and i.expires_at>clock_timestamp() and c.closed_at is null for share of i, c;
  if space is null then raise invalid_parameter_value using message='invalid_invite'; end if;
  insert into public.profiles(company_id,user_id,signup_name,display_name)
    values(space,uid,clean_name,clean_name) returning id into applicant;
  insert into public.member_events(company_id,member_id,actor_id,action,to_status,to_role)
    values(space,applicant,applicant,'apply','pending','member');
  return private.my_membership();
end $$;

drop function public.apply_membership(text);
drop function private.apply_membership(text);

-- 회사(개인 계정) 삭제. 반환값: ok | mfa | recheck | name
create function private.close_company(p_name text) returns text
language plpgsql security definer set search_path='' as $$
declare
  actor uuid;
  me public.profiles;
  space public.companies;
  pending private.transfers;
  moment timestamptz;
begin
  -- 다른 회원 변경(member_change)과 같은 순서로 잠급니다.
  perform private.open_transfer(private.current_company());
  actor := private.require_member();
  select * into strict me from public.profiles where id=actor;
  if me.role<>'owner' then raise insufficient_privilege using message='access_denied'; end if;
  select * into strict space from public.companies where id=me.company_id for update;
  -- 개인 공간은 2단계 인증을 쓰지 않습니다.
  if space.kind='company' and private.session_user_id(true) is null then return 'mfa'; end if;
  if not private.rechecked(actor) then return 'recheck'; end if;
  if private.trim_text(p_name) is distinct from private.trim_text(space.name) then return 'name'; end if;

  select * into pending from private.transfers where company_id=space.id and status='pending' for update;
  if found then perform private.resolve_transfer(pending,'cancelled',actor); end if;
  delete from private.invites where company_id=space.id;
  -- 승인 전 신청자는 자료에 접근한 적이 없어 바로 풀어 줍니다.
  delete from public.profiles where company_id=space.id and status='pending';
  moment := clock_timestamp();
  update public.companies set closed_at=moment, purge_at=moment+interval '720 hours' where id=space.id;
  return 'ok';
end $$;

-- 반환값: ok | stale
create function private.restore_company() returns text
language plpgsql security definer set search_path='' as $$
declare uid uuid := private.session_user_id();
begin
  if uid is null then raise insufficient_privilege using message='access_denied'; end if;
  update public.companies c set closed_at=null, purge_at=null from public.profiles p
    where p.user_id=uid and p.role='owner' and p.status='approved' and c.id=p.company_id
      and c.purge_at>clock_timestamp() and c.purged_at is null;
  return case when found then 'ok' else 'stale' end;
end $$;

-- 삭제 예정인 회사의 구성원은 기다리지 않고 탈퇴해 새로 시작할 수 있습니다. 반환값: ok | stale
create function private.leave_closed_company() returns text
language plpgsql security definer set search_path='' as $$
declare
  uid uuid := private.session_user_id();
  target public.profiles;
begin
  if uid is null then raise insufficient_privilege using message='access_denied'; end if;
  select p.* into target from public.profiles p join public.companies c on c.id=p.company_id
    where p.user_id=uid and p.role<>'owner' and p.status in ('approved','suspended')
      and c.closed_at is not null for update of p;
  if not found then return 'stale'; end if;
  perform private.retire_member(target,target.id,'withdraw',clock_timestamp());
  return 'ok';
end $$;

-- 30일이 지난 공간의 영구 삭제. 예약 작업(expire_members)에서만 부릅니다.
create function private.purge_companies() returns void
language plpgsql set search_path='' as $$
declare space uuid;
begin
  for space in select id from public.companies where purge_at<=clock_timestamp() and purged_at is null
    order by purge_at for update skip locked loop
   -- 한 공간의 삭제가 실패해도 다른 공간과 회원 만료는 계속합니다.
   begin
    -- 로그인 계정과 사진은 회원 탈퇴와 같은 대기열로 지웁니다.
    insert into private.member_cleanup(user_id,path)
      select user_id, id::text||'/'||photo_id::text||'.webp' from public.profiles
        where company_id=space and (user_id is not null or photo_id is not null)
      on conflict do nothing;
    delete from private.logins where user_id in (select user_id from public.profiles where company_id=space);
    -- 발행한 견적은 삭제 잠금이 있어 먼저 풉니다.
    update public.quotes set status='draft', revision=revision+1 where company_id=space and status='published';
    delete from public.quotes where company_id=space;
    delete from public.minutes where company_id=space;
    delete from public.trash_batches where company_id=space;
    delete from public.project_folders where company_id=space;
    delete from public.supplier where company_id=space;
    delete from private.document_number_counters where company_id=space;
    delete from private.transfers where company_id=space;
    delete from private.invites where company_id=space;
    delete from public.member_events where company_id=space;
    delete from public.profiles where company_id=space;
    -- 이미지 버전 기록이 남아야 예약 정리가 파일을 지웁니다. 공간은 이름을 지운 빈 기록만 남깁니다.
    update public.companies set name='삭제된 공간', document_prefix='', purged_at=clock_timestamp()
      where id=space;
   exception when others then
    raise warning 'purge_companies % failed: %', space, sqlerrm;
   end;
  end loop;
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
  perform private.purge_companies();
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

-- 삭제를 요청한 공간에서는 프로필도 바꾸지 않습니다.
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
    where user_id=private.session_user_id() and status='approved' and private.company_open(company_id) for update;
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

-- 고객 링크: 삭제를 요청한 공간의 문서는 열리지 않습니다.
create or replace function private.customer_quote(p_token text)
returns jsonb language sql stable security definer set search_path='' as $$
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
    and private.company_open(q.company_id)
$$;

create or replace function private.shared_minutes(p_token text)
returns jsonb language sql security definer set search_path='' as $$
  select s.public from public.minutes_shares s
  join public.minutes m on m.id=s.minutes_id
  where s.token=p_token and m.trash_batch_id is null and s.expires_at>clock_timestamp()
    and private.company_open(m.company_id)
$$;

create or replace function private.shared_minutes_pdf_wait(p_token text)
returns integer language plpgsql security definer set search_path='' as $$
declare
  doc uuid;
  target uuid;
  deadline timestamptz;
  wait_seconds integer;
begin
  -- 공유 갱신·중지와 같은 순서로 부모 행을 잠근 뒤 현재 링크를 다시 읽는다.
  select m.id into doc from public.minutes m join public.minutes_shares s on s.minutes_id=m.id
    where s.token=p_token and m.trash_batch_id is null and s.expires_at>clock_timestamp()
      and private.company_open(m.company_id)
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
end $$;

create or replace function private.quote_pdf_wait(p_token text)
returns integer language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  select id into target from public.quotes where share_token=p_token
    and status='published' and trash_batch_id is null and private.company_open(company_id) for share;
  if not found then return -1; end if;
  return private.export_wait('pdf',target);
end $$;

create or replace function private.pdf_export_wait(p_number text)
returns integer language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  select id into strict target from public.quotes where document_number=p_number
    and status='published' and trash_batch_id is null and private.company_open(company_id) for share;
  return private.export_wait('pdf',target);
exception when no_data_found or too_many_rows then return -1;
end $$;

-- API 함수와 권한
create function public.create_workspace(p_kind text, p_company_name text, p_name text) returns jsonb
language sql security invoker set search_path='' as $$
  select private.create_workspace(p_kind,p_company_name,p_name)
$$;
create function public.invite_state() returns jsonb
language sql security invoker set search_path='' as $$ select private.invite_state() $$;
create function public.create_invite() returns jsonb
language sql security invoker set search_path='' as $$ select private.create_invite() $$;
create function public.revoke_invite() returns void
language sql security invoker set search_path='' as $$ select private.revoke_invite() $$;
create function public.invite_preview(p_token text) returns text
language sql security invoker set search_path='' as $$ select private.invite_preview(p_token) $$;
create function public.join_with_invite(p_token text, p_name text) returns jsonb
language sql security invoker set search_path='' as $$ select private.join_with_invite(p_token,p_name) $$;
create function public.close_company(p_name text) returns text
language sql security invoker set search_path='' as $$ select private.close_company(p_name) $$;
create function public.restore_company() returns text
language sql security invoker set search_path='' as $$ select private.restore_company() $$;
create function public.leave_closed_company() returns text
language sql security invoker set search_path='' as $$ select private.leave_closed_company() $$;

do $$
declare
  api constant text[] := array['create_workspace(text,text,text)','invite_state()','create_invite()',
    'revoke_invite()','invite_preview(text)','join_with_invite(text,text)','close_company(text)',
    'restore_company()','leave_closed_company()'];
  signature text;
begin
  foreach signature in array api loop
    execute format('revoke all on function public.%s, private.%s from public, anon, authenticated, service_role',
      signature,signature);
    execute format('grant execute on function public.%s, private.%s to authenticated',signature,signature);
  end loop;
end $$;

revoke all on function private.company_open(uuid), private.invite_company(), private.purge_companies()
  from public, anon, authenticated, service_role;
-- 예약 작업 전용
revoke execute on function private.purge_companies() from app_tenant;

-- 공간 안에서만 움직이는 초대 함수는 RLS를 받는 전용 역할 소유로 둡니다.
grant create on schema private to app_tenant;
alter function private.invite_state() owner to app_tenant;
alter function private.create_invite() owner to app_tenant;
alter function private.revoke_invite() owner to app_tenant;
revoke create on schema private from app_tenant;

notify pgrst, 'reload schema';
