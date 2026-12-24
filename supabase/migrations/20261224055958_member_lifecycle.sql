-- 상태와 처리 이력에는 개인 식별 정보를 복제하지 않는다.
alter table public.member_events drop constraint member_events_action_check;
alter table public.member_events add column transfer_id uuid,
  add constraint member_events_action_check check (action in
    ('apply','approve','reject','suspend','reactivate','promote','demote','requestTransfer',
     'accepted','rejected','cancelled','expired','withdraw','remove','purge','autoPurge'));

create table private.transfers (
  id uuid primary key default gen_random_uuid(),
  sender uuid references public.profiles on delete set null,
  recipient uuid references public.profiles on delete set null,
  requested_at timestamptz not null,
  expires_at timestamptz not null check (expires_at=requested_at+interval '168 hours'),
  resolved_at timestamptz,
  status text not null default 'pending' check(status in ('pending','accepted','rejected','cancelled','expired')),
  check (sender <> recipient), check ((status='pending')=(resolved_at is null))
);
create unique index one_open_transfer on private.transfers(status) where status='pending';
create index transfer_sender on private.transfers(sender,requested_at desc);
create index transfer_recipient on private.transfers(recipient,requested_at desc);

create table private.rechecks (
  session_id uuid primary key,
  challenge uuid not null unique default gen_random_uuid(),
  member_id uuid not null references public.profiles on delete cascade,
  started_at timestamptz not null default clock_timestamp(),
  confirmed_at timestamptz
);
create index recheck_member on private.rechecks(member_id);
create table private.logins (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at timestamptz not null
);
create index login_history on private.logins(user_id,logged_at desc);

-- 삭제가 완료되어야 큐에서 빠진다. Auth 삭제가 지연되는 동안 재신청은 차단한다.
create table private.member_cleanup (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique,
  path text,
  attempted_at timestamptz,
  check(user_id is not null or path is not null)
);
create unique index cleanup_path on private.member_cleanup(path);
create table private.cleanup_tickets (
  token uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default clock_timestamp()
);
do $$
declare t text;
begin
  foreach t in array array['transfers','rechecks','logins','member_cleanup','cleanup_tickets'] loop
    execute format('alter table private.%I enable row level security',t);
    execute format('revoke all on private.%I from public,anon,authenticated,service_role',t);
    execute format('create policy internal_only on private.%I as restrictive for all to public using(false) with check(false)',t);
  end loop;
end $$;

-- 재확인은 기존 세션이 시작하고 같은 사용자의 새 Google 로그인 세션만 완료한다.
create function private.start_recheck() returns uuid
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.require_member();
  result uuid;
begin
  insert into private.rechecks(session_id,member_id)
    values ((auth.jwt()->>'session_id')::uuid,actor)
  on conflict (session_id) do update set challenge=excluded.challenge,
    started_at=excluded.started_at,confirmed_at=null returning challenge into result;
  return result;
end $$;

create function private.confirm_recheck(p_challenge uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.require_member();
begin
  update private.rechecks r set confirmed_at=s.created_at from auth.sessions s
    where r.challenge=p_challenge and r.member_id=actor and r.confirmed_at is null
      and s.id=(auth.jwt()->>'session_id')::uuid and s.user_id=auth.uid()
      and r.session_id<>s.id and s.created_at>=r.started_at
      and r.started_at>clock_timestamp()-interval '10 minutes'
      and exists(select from auth.sessions original where original.id=r.session_id
        and original.user_id=s.user_id);
  return found;
end $$;

create function private.rechecked(actor uuid) returns boolean
language sql set search_path='' as $$
  select exists(select from private.rechecks where member_id=actor
    and session_id=(auth.jwt()->>'session_id')::uuid
    and confirmed_at>clock_timestamp()-interval '10 minutes')
$$;

create function private.record_login() returns void
language sql security definer set search_path='' as $$
  insert into private.logins(session_id,user_id,logged_at)
    select s.id,s.user_id,s.created_at from auth.sessions s
    where s.id=(auth.jwt()->>'session_id')::uuid and s.user_id=private.session_user_id()
      and not exists(select from private.member_cleanup c where c.user_id=s.user_id)
    on conflict do nothing
$$;

create function private.account_state() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  uid uuid := private.session_user_id();
  actor uuid;
  item private.transfers;
  result jsonb;
begin
  select id into actor from public.profiles where user_id=uid and status='approved';
  if actor is null then raise insufficient_privilege using message='access_denied'; end if;
  select * into item from private.transfers
    where recipient=actor or (sender=actor and private.is_owner_mfa())
    order by requested_at desc limit 1;
  if found then
    if item.status='pending' and item.expires_at<=statement_timestamp() then
      item.status:='expired'; item.resolved_at:=item.expires_at;
    end if;
    result:=jsonb_build_object('id',item.id,'sender',coalesce(item.sender=actor,false),'status',item.status,
      'requestedAt',item.requested_at,'expiresAt',item.expires_at,'resolvedAt',item.resolved_at,
      'recipient',case when item.sender=actor then item.recipient end);
  end if;
  return jsonb_build_object('verified',private.session_user_id(true) is not null,
    'rechecked',private.rechecked(actor),'transfer',result,
    'logins',(select jsonb_agg(jsonb_build_object('at',l.logged_at,
      'current',l.session_id=(auth.jwt()->>'session_id')::uuid,
      'active',s.id is not null and (s.not_after is null or s.not_after>statement_timestamp()))
      order by l.logged_at desc) from (
        select session_id,logged_at from private.logins where user_id=uid
        union select id,created_at from auth.sessions where user_id=uid
        order by logged_at desc limit 10
      ) l left join auth.sessions s on s.id=l.session_id and s.user_id=uid));
end $$;

-- 1회용 경로. 프로필 회원 ID와 원본 파일명은 브라우저에 보내지 않는다.
create function private.save_profile(p_name text,p_photo jsonb) returns void
language plpgsql security definer set search_path='' as $$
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
end $$;

-- 팀원 목록에서 회원 ID나 실제 경로를 공개하지 않고 현재 연결된 사진만 읽는다.
create function private.profile_photo_path(p_photo uuid) returns text
language sql stable security definer set search_path='' as $$
  select p.id::text||'/'||p.photo_id::text||'.webp' from public.profiles p
    where p.photo_id=p_photo and ((p.status='approved' and (select private.is_approved_member()))
      or (p.status='suspended' and (select private.is_owner_mfa())))
$$;
create unique index profile_photo_lookup on public.profiles(photo_id) where photo_id is not null;

-- 이관 당사자 양쪽에 같은 단계의 이력을 남긴다. 화면에서는 transfer_id로 묶는다.
create function private.transfer_event(t private.transfers,actor uuid) returns void
language sql set search_path='' as $$
  insert into public.member_events(member_id,actor_id,automatic,action,transfer_id,
    from_role,to_role,from_status,to_status,created_at)
  select p.id,actor,actor is null,case when t.status='pending' then 'requestTransfer' else t.status end,
    t.id,p.role,case when t.status<>'accepted' then p.role
      when p.id=t.sender then 'admin' else 'owner' end,p.status,p.status,coalesce(t.resolved_at,t.requested_at)
  from public.profiles p where p.id in(t.sender,t.recipient)
$$;

create function private.resolve_transfer(t private.transfers,outcome text,actor uuid) returns void
language plpgsql set search_path='' as $$
begin
  update private.transfers set status=outcome,
    resolved_at=case when outcome='expired' then expires_at else clock_timestamp() end
    where id=t.id and status='pending' returning * into strict t;
  perform private.transfer_event(t,actor);
  if outcome='accepted' then
    update public.profiles set role='admin' where id=t.sender and status='approved' and role='owner';
    if not found then raise invalid_parameter_value using message='invalid_sender'; end if;
    update public.profiles set role='owner' where id=t.recipient and status='approved' and role='admin';
    if not found then raise invalid_parameter_value using message='invalid_recipient'; end if;
  end if;
end $$;

-- 모든 이관·역할·탈퇴는 같은 순서로 잠근다. 대기 중 기한이나 자격이 바뀌었는지도 확인한다.
create function private.open_transfer() returns private.transfers
language plpgsql set search_path='' as $$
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
end $$;

create function private.retire_member(target public.profiles,actor uuid,reason text,processed timestamptz)
returns void language plpgsql set search_path='' as $$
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
end $$;

create function private.member_change(p_action text,p_id uuid) returns text
language plpgsql security definer set search_path='' as $$
declare
  actor uuid;
  target public.profiles;
  t private.transfers;
  next_role text;
  processed timestamptz;
begin
  if p_action is null or p_id is null or p_action not in
    ('promote','demote','requestTransfer','accept','cancel','decline','withdraw','remove','purge')
    then return 'invalid'; end if;
  t:=private.open_transfer();
  actor:=private.require_member(p_action not in ('accept','decline','withdraw'));
  if p_action='accept' and private.session_user_id(true) is null then return 'mfa'; end if;
  if p_action in ('promote','demote','requestTransfer','accept','withdraw') and
     not private.rechecked(actor) then return 'recheck'; end if;

  if p_action in ('accept','cancel','decline') then
    if t.id is distinct from p_id or
      (case when p_action='cancel' then t.sender else t.recipient end) is distinct from actor or t.expires_at<=clock_timestamp()
      then return 'stale'; end if;
    perform private.resolve_transfer(t,case p_action when 'accept' then 'accepted'
      when 'cancel' then 'cancelled' else 'rejected' end,actor);
    return 'ok';
  end if;
  select * into target from public.profiles where id=p_id and user_id is not null for update;
  processed:=clock_timestamp();
  if not found or (actor=p_id)<>(p_action='withdraw') or target.role='owner'
    or target.purge_at<=processed then return 'stale'; end if;

  if p_action in ('promote','demote','requestTransfer') then
    if target.status<>'approved' or target.role<>(case when p_action='promote' then 'member' else 'admin' end)
      then return 'stale'; end if;
    if p_action='requestTransfer' then
      if t.id is not null then return 'stale'; end if;
      insert into private.transfers(sender,recipient,requested_at,expires_at)
        values(actor,p_id,processed,processed+interval '168 hours') returning * into t;
      perform private.transfer_event(t,actor);
      return 'ok';
    end if;
    next_role:=case when p_action='promote' then 'admin' else 'member' end;
    update public.profiles set role=next_role where id=p_id;
    insert into public.member_events(member_id,actor_id,action,from_role,to_role,from_status,to_status,created_at)
      values(p_id,actor,p_action,target.role,next_role,'approved','approved',processed);
    perform private.open_transfer();
    return 'ok';
  end if;

  if target.status<>(case p_action when 'withdraw' then 'approved'
    when 'remove' then 'suspended' else 'rejected' end) then return 'stale'; end if;
  if t.recipient=p_id then perform private.resolve_transfer(t,'cancelled',null); end if;
  perform private.retire_member(target,actor,p_action,processed);
  return 'ok';
end $$;

create function private.expire_members() returns void
language plpgsql set search_path='' as $$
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
end $$;
create or replace function private.session_user_id(require_mfa boolean default false)
returns uuid language sql stable security definer set search_path = ''
as $$
  select s.user_id
  from auth.sessions s join auth.users u on u.id = s.user_id
  where s.id = nullif(auth.jwt()->>'session_id','')::uuid
    and s.user_id = auth.uid()
    and (auth.jwt()->'amr') @> '[{"method":"oauth"}]'::jsonb
    and (s.not_after is null or s.not_after > statement_timestamp())
    and not exists(select from private.member_cleanup q where q.user_id=u.id)
    and not exists(select from public.profiles p where p.user_id=u.id and p.purge_at<=statement_timestamp())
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


-- 2분 동안 한 번만 쓰는 호출 전용 난수. 함수 호출에 프로젝트 키를 보내지 않는다.
create function private.cleanup_ticket() returns uuid language sql security definer set search_path='' as $$
  insert into private.cleanup_tickets default values returning token
$$;

create function private.take_cleanup(p_token uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  delete from private.cleanup_tickets where token=p_token and created_at>clock_timestamp()-interval '2 minutes';
  if not found then raise insufficient_privilege; end if;
  with tasks as (
    update private.member_cleanup set attempted_at=clock_timestamp() where id in
      (select id from private.member_cleanup order by attempted_at nulls first limit 25 for update skip locked)
    returning id,user_id,path
  ) select coalesce(jsonb_agg(to_jsonb(tasks)),'[]'::jsonb) into result from tasks;
  return result;
end $$;

create function private.finish_cleanup(p_id uuid) returns void
language sql security definer set search_path='' as $$
  delete from private.member_cleanup q where id=p_id and attempted_at is not null
    and not exists(select from auth.users u where u.id=q.user_id)
    and not exists(select from storage.objects o where o.bucket_id='profile-photos' and o.name=q.path
      and o.archived_at is null and not coalesce(o.is_delete_marker,false))
$$;

create function public.start_recheck() returns uuid language sql security invoker set search_path=''
as $$ select private.start_recheck() $$;
revoke all on function public.start_recheck(),private.start_recheck() from public,anon,authenticated,service_role;
grant execute on function public.start_recheck(),private.start_recheck() to authenticated;

create function public.confirm_recheck(p_challenge uuid) returns boolean language sql security invoker set search_path=''
as $$ select private.confirm_recheck(p_challenge) $$;
revoke all on function public.confirm_recheck(uuid),private.confirm_recheck(uuid) from public,anon,authenticated,service_role;
grant execute on function public.confirm_recheck(uuid),private.confirm_recheck(uuid) to authenticated;

create function public.record_login() returns void language sql security invoker set search_path=''
as $$ select private.record_login() $$;
revoke all on function public.record_login(),private.record_login() from public,anon,authenticated,service_role;
grant execute on function public.record_login(),private.record_login() to authenticated;

create function public.account_state() returns jsonb language sql stable security invoker set search_path=''
as $$ select private.account_state() $$;
revoke all on function public.account_state(),private.account_state() from public,anon,authenticated,service_role;
grant execute on function public.account_state(),private.account_state() to authenticated;

create function public.save_profile(p_name text,p_photo jsonb) returns void language sql security invoker set search_path=''
as $$ select private.save_profile(p_name,p_photo) $$;
revoke all on function public.save_profile(text,jsonb),private.save_profile(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.save_profile(text,jsonb),private.save_profile(text,jsonb) to authenticated;

create function public.profile_photo_path(p_photo uuid) returns text language sql stable security invoker set search_path=''
as $$ select private.profile_photo_path(p_photo) $$;
revoke all on function public.profile_photo_path(uuid),private.profile_photo_path(uuid) from public,anon,authenticated,service_role;
grant execute on function public.profile_photo_path(uuid),private.profile_photo_path(uuid) to authenticated;

create function public.member_change(p_action text,p_id uuid) returns text language sql security invoker set search_path=''
as $$ select private.member_change(p_action,p_id) $$;
revoke all on function public.member_change(text,uuid),private.member_change(text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.member_change(text,uuid),private.member_change(text,uuid) to authenticated;

create function public.cleanup_ticket() returns uuid language sql security invoker set search_path=''
as $$ select private.cleanup_ticket() $$;
revoke all on function public.cleanup_ticket(),private.cleanup_ticket() from public,anon,authenticated,service_role;
grant execute on function public.cleanup_ticket(),private.cleanup_ticket() to service_role;

create function public.take_cleanup(p_token uuid) returns jsonb language sql security invoker set search_path=''
as $$ select private.take_cleanup(p_token) $$;
revoke all on function public.take_cleanup(uuid),private.take_cleanup(uuid) from public,anon,authenticated,service_role;
grant execute on function public.take_cleanup(uuid),private.take_cleanup(uuid) to service_role;

create function public.finish_cleanup(p_id uuid) returns void language sql security invoker set search_path=''
as $$ select private.finish_cleanup(p_id) $$;
revoke all on function public.finish_cleanup(uuid),private.finish_cleanup(uuid) from public,anon,authenticated,service_role;
grant execute on function public.finish_cleanup(uuid),private.finish_cleanup(uuid) to service_role;

revoke all on function private.retire_member(public.profiles,uuid,text,timestamptz),
 private.rechecked(uuid),private.transfer_event(private.transfers,uuid),private.open_transfer(),
 private.resolve_transfer(private.transfers,text,uuid),private.expire_members()
 from public,anon,authenticated,service_role;

-- 앱을 열지 않아도 DB 정리와 실패한 파일·로그인 계정 삭제를 재시도한다.
create extension if not exists pg_net with schema extensions;
create function private.dispatch_cleanup() returns void language plpgsql set search_path='' as $$
begin
  if exists(select from private.member_cleanup) or exists(select from private.supplier_image_versions v
    where not exists (select from public.supplier s where v.id in(s.logo_id,s.seal_id))
    and exists(select from storage.objects o where o.bucket_id='supplier-images' and o.name=v.slot||'/'||v.id::text||'.png'
      and o.archived_at is null and not coalesce(o.is_delete_marker,false))
    and not exists (select from public.quotes q where q.supplier_image_ids->>v.slot=v.id::text)) then
    perform net.http_post(
      url:='https://ccfgvervzljbqtsueyjq.supabase.co/functions/v1/member-cleanup',
      body:=jsonb_build_object('ticket',private.cleanup_ticket()),timeout_milliseconds:=30000);
  end if;
end $$;
revoke all on function private.dispatch_cleanup() from public,anon,authenticated,service_role;
select cron.schedule('invoice-member-expiry','*/5 * * * *','select private.expire_members()');
select cron.schedule('invoice-member-cleanup','2-59/5 * * * *','select private.dispatch_cleanup()');
