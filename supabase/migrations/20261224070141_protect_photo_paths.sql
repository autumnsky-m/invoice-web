-- 회원 클라이언트는 접근 가능 여부만 확인한다. 내부 경로는 서버 전용 키로만 조회한다.
create function private.profile_photo_visible(p_photo uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.profiles p where p.photo_id=p_photo and (
    (p.status='approved' and (select private.is_approved_member()))
    or (p.status='suspended' and (select private.is_owner_mfa()))))
$$;
create function public.profile_photo_visible(p_photo uuid) returns boolean
language sql stable security invoker set search_path='' as $$
  select private.profile_photo_visible(p_photo)
$$;
revoke all on function public.profile_photo_visible(uuid),private.profile_photo_visible(uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.profile_photo_visible(uuid),private.profile_photo_visible(uuid)
  to authenticated;

revoke all on function public.profile_photo_path(uuid),private.profile_photo_path(uuid)
  from public,anon,authenticated,service_role;
create or replace function private.profile_photo_path(p_photo uuid) returns text
language sql stable security definer set search_path='' as $$
  select p.id::text||'/'||p.photo_id::text||'.webp' from public.profiles p
    where current_setting('role')='service_role' and p.photo_id=p_photo and p.status in ('approved','suspended')
$$;
grant execute on function public.profile_photo_path(uuid),private.profile_photo_path(uuid) to service_role;
