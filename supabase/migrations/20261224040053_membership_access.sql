-- 앱이 새로 만드는 객체는 명시적으로 허용할 때만 API에서 사용할 수 있다.
-- PUBLIC의 기본 함수 실행 권한은 스키마별 회수만으로 제거되지 않는다.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated, service_role;
create schema private;
revoke all on schema private from public, anon, authenticated, service_role;
grant usage on schema private to authenticated, service_role;

-- 표시 이름과 공백 판정은 앱의 trim 및 공백 처리와 일치시킨다.
create function private.trim_text(value text)
returns text language sql immutable strict set search_path = ''
as $$
  select btrim(value, U&'\0009\000a\000b\000c\000d\0020\00a0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200a\2028\2029\202f\205f\3000\feff')
$$;

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  signup_name text,
  display_name text,
  photo_id uuid,
  role text not null default 'member' check (role in ('owner','admin','member')),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','suspended','withdrawn')),
  requested_at timestamptz not null default now(),
  rejected_at timestamptz,
  withdrawn_at timestamptz,
  purge_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (role = 'member' or status = 'approved'),
  check (role <> 'owner' or user_id is not null),
  check ((status = 'rejected') = (rejected_at is not null)),
  check ((status = 'withdrawn') = (withdrawn_at is not null)),
  check ((status in ('withdrawn','rejected')) = (purge_at is not null)),
  check (purge_at is null or purge_at = coalesce(rejected_at,withdrawn_at) + interval '720 hours'),
  check (case when status = 'withdrawn'
    then signup_name is null and display_name is null and photo_id is null
    else coalesce(private.trim_text(signup_name),'') <> ''
     and coalesce(private.trim_text(display_name),'') <> '' end)
);
create unique index profiles_one_owner on public.profiles(role) where role = 'owner';
create index profiles_queue on public.profiles(status, requested_at desc);
create index profiles_reviewer on public.profiles(reviewed_by);
create index profiles_purge on public.profiles(purge_at) where purge_at is not null;

create table public.member_events (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.profiles(id) on delete set null,
  actor_id uuid references public.profiles(id) on delete set null,
  automatic boolean not null default false,
  action text not null check (action in ('apply','approve','reject','suspend','reactivate')),
  from_status text,
  to_status text not null,
  from_role text,
  to_role text not null,
  created_at timestamptz not null default now(),
  check (not automatic or actor_id is null)
);
create index member_events_member on public.member_events(member_id, created_at desc);
create index member_events_actor on public.member_events(actor_id);
create index member_events_recent on public.member_events(created_at desc);

alter table public.profiles enable row level security;
alter table public.member_events enable row level security;
revoke all on public.profiles, public.member_events from public, anon, authenticated, service_role;

-- 서명된 사용자와 현재 세션이 일치해야 하며 로그아웃·차단 이후 토큰은 거절한다.
create function private.session_user_id(require_mfa boolean default false)
returns uuid language sql stable security definer set search_path = ''
as $$
  select s.user_id
  from auth.sessions s join auth.users u on u.id = s.user_id
  where s.id = nullif(auth.jwt()->>'session_id','')::uuid
    and s.user_id = auth.uid()
    and (auth.jwt()->'amr') @> '[{"method":"oauth"}]'::jsonb
    and (s.not_after is null or s.not_after > statement_timestamp())
    and u.deleted_at is null and u.email_confirmed_at is not null
    and not coalesce(u.is_anonymous,false)
    and (u.banned_until is null or u.banned_until <= statement_timestamp())
    and exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'google')
    and (not require_mfa or (
      auth.jwt()->>'aal' = 'aal2' and s.aal = 'aal2'
      and exists (select 1 from auth.mfa_factors f where f.user_id = u.id
        and f.id = s.factor_id and f.factor_type = 'totp' and f.status = 'verified')
    ))
$$;

create function private.is_approved_member()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select from public.profiles p where p.user_id = (select private.session_user_id())
    and p.status = 'approved')
$$;

create function private.is_owner_mfa()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select from public.profiles p where p.user_id = (select private.session_user_id(true))
    and p.role = 'owner' and p.status = 'approved')
$$;

-- 쓰기 중 권한 변경이 끼어들지 않도록 현재 회원부터 잠근다.
create function private.require_member(owner_only boolean default false)
returns uuid language plpgsql set search_path = ''
as $$
declare
  actor uuid;
begin
  select id into actor from public.profiles
  where user_id = private.session_user_id(owner_only) and status = 'approved'
    and (not owner_only or role = 'owner') for share;
  if actor is null then raise insufficient_privilege using message = 'access_denied'; end if;
  return actor;
end
$$;

-- 대표 관리자도 회원 테이블을 직접 바꾸거나 인증 사용자 ID를 조회할 수 없다.
create policy owner_reads_profiles on public.profiles for select to authenticated
  using ((select private.is_owner_mfa()) and (purge_at is null or purge_at > statement_timestamp()));
grant select(id,signup_name,display_name,photo_id,role,status,requested_at,rejected_at,
  withdrawn_at,purge_at,reviewed_by,reviewed_at,created_at) on public.profiles to authenticated;
create policy owner_reads_history on public.member_events for select to authenticated
  using ((select private.is_owner_mfa()));
grant select on public.member_events to authenticated;

create function private.my_membership()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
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
$$;

create function private.apply_membership(p_name text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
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
$$;

create function private.review_membership(p_member_id uuid, p_action text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.require_member(true);
  target public.profiles;
  next_status text;
  processed timestamptz;
begin
  select * into target from public.profiles
    where id = p_member_id and id <> actor and role = 'member' and user_id is not null for update;
  processed := clock_timestamp();
  next_status := case
    when target.status='pending' and p_action='approve' then 'approved'
    when target.status='pending' and p_action='reject' then 'rejected'
    when target.status='approved' and p_action='suspend' then 'suspended'
    when target.status='suspended' and p_action='reactivate' then 'approved' end;
  if next_status is null then raise invalid_parameter_value using message = 'invalid_transition'; end if;
  update public.profiles set status=next_status, reviewed_by=actor, reviewed_at=processed,
    rejected_at=case when next_status='rejected' then processed end,
    purge_at=case when next_status='rejected' then processed + interval '720 hours' end
  where id=p_member_id;
  insert into public.member_events(member_id,actor_id,action,from_status,to_status,from_role,to_role,created_at)
    values(p_member_id,actor,p_action,target.status,next_status,target.role,target.role,processed);
  return next_status;
end
$$;

create function private.team_members()
returns table (name text, role text, photo_id uuid, is_self boolean)
language sql stable security definer set search_path = ''
as $$
  select p.display_name,p.role,p.photo_id,p.user_id=(select auth.uid())
  from public.profiles p
  where (select private.is_approved_member()) and p.status='approved' and p.user_id is not null
  order by case p.role when 'owner' then 1 when 'admin' then 2 else 3 end, p.display_name, p.id
$$;

-- 인증 이메일은 복사하지 않고 2단계 인증을 마친 대표 관리자에게만 제공한다.
create function private.member_directory()
returns table (id uuid, name text, signup_name text, photo_id uuid, role text, status text,
  requested_at timestamptz, reviewed_at timestamptz, purge_at timestamptz, email text, provider text)
language sql stable security definer set search_path = ''
as $$
  select p.id,p.display_name,p.signup_name,p.photo_id,p.role,p.status,p.requested_at,
    p.reviewed_at,p.purge_at,case when p.status <> 'withdrawn' then u.email::text end,
    case when p.status <> 'withdrawn' and exists (select from auth.identities i
      where i.user_id=p.user_id and i.provider='google') then 'google' end
  from public.profiles p left join auth.users u on p.user_id=u.id
  where (select private.is_owner_mfa()) and (p.purge_at is null or p.purge_at > statement_timestamp())
  order by (p.status='pending') desc,p.requested_at desc,p.id
$$;

create function public.my_membership()
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.my_membership() $$;
create function public.apply_membership(p_name text)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.apply_membership(p_name) $$;
create function public.review_membership(p_member_id uuid, p_action text)
returns text language sql security invoker set search_path = ''
as $$ select private.review_membership(p_member_id,p_action) $$;
create function public.team_members()
returns table (name text, role text, photo_id uuid, is_self boolean)
language sql stable security invoker set search_path = ''
as $$ select * from private.team_members() $$;
create function public.member_directory()
returns table (id uuid, name text, signup_name text, photo_id uuid, role text, status text,
  requested_at timestamptz, reviewed_at timestamptz, purge_at timestamptz, email text, provider text)
language sql stable security invoker set search_path = ''
as $$ select * from private.member_directory() $$;

revoke execute on all functions in schema private from public, anon, authenticated, service_role;
grant execute on function private.is_approved_member(),private.is_owner_mfa(),
  private.my_membership(),private.apply_membership(text),private.review_membership(uuid,text),
  private.team_members(),private.member_directory(),
  public.my_membership(),public.apply_membership(text),public.review_membership(uuid,text),
  public.team_members(),public.member_directory() to authenticated;
