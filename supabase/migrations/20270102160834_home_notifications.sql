-- Task 140. 알림 본문은 원본에서만 읽고, 본인이 마지막으로 열어 본 시각만 남긴다.
alter table public.profiles add column notifications_seen_at timestamptz;
create index leave_requests_pending_company on public.leave_requests(company_id,created_at)
  where status='pending';

create function private.my_notifications() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  me public.profiles;
  today date := (statement_timestamp() at time zone 'Asia/Seoul')::date;
  company boolean;
  manager boolean;
begin
  select * into me from public.profiles p where p.user_id=private.session_user_id()
    and p.status='approved' and private.company_open(p.company_id);
  if me.id is null then raise insufficient_privilege using message='access_denied'; end if;
  select c.kind='company' into company from public.companies c where c.id=me.company_id;
  manager := company and me.role in ('owner','admin');

  return (
    with pending as (
      -- 직원 연차 탭과 같은 건수. 관리자 본인의 신청도 포함하되 본인에게 승인을 요청하지 않는다.
      select r.id,r.member_id,r.starts_on,r.ends_on,r.created_at,p.display_name
      from public.leave_requests r join public.profiles p on p.id=r.member_id
      where manager and r.status='pending'
    ), notices as (
      select id,'request' kind,display_name title,starts_on,ends_on,null::text starts_at,created_at happened
        from pending where member_id<>me.id
      union all
      select r.id,r.status,null,r.starts_on,r.ends_on,null,r.decided_at
        from public.leave_requests r
        where company and r.member_id=me.id and r.status in ('confirmed','rejected')
          and r.decided_at>=statement_timestamp()-interval '7 days'
      union all
      -- 기존 일정 함수의 '내 일정' 기준을 사용한다. 전날 자정부터 알리고 이후 수정도 반영한다.
      select (e->>'id')::uuid,'event',e->>'title',today+1,(e->>'endsOn')::date,e->>'startsAt',
        greatest(today::timestamp at time zone 'Asia/Seoul',(e->>'updatedAt')::timestamptz)
        from jsonb_array_elements(private.list_schedule(today+1,today+1)->'events') e
        where e->>'kind'='event' and (e->>'mine')::boolean and (e->>'startsOn')::date=today+1
    )
    select jsonb_build_object(
      'memberId',me.id,'checkedAt',statement_timestamp(),
      'pending',(select count(*) from pending),
      'items',coalesce(jsonb_agg(jsonb_build_object(
        'id',id,'kind',kind,'title',title,'startsOn',starts_on,'endsOn',ends_on,
        'startsAt',starts_at,'at',happened,'unread',me.notifications_seen_at is null or happened>me.notifications_seen_at
      ) order by happened desc,id),'[]'::jsonb))
    from notices
  );
end $$;

-- 오래 열린 탭이 읽음 시각을 되돌리거나 다른 계정의 새 알림까지 지우지 않게 한다.
create function private.see_notifications(p_member uuid,p_until timestamptz) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if p_until is null or not isfinite(p_until) or p_until>statement_timestamp() then return false; end if;
  update public.profiles p set notifications_seen_at=greatest(p.notifications_seen_at,p_until)
    where p.id=p_member and p.user_id=private.session_user_id() and p.status='approved'
      and private.company_open(p.company_id);
  return found;
end $$;

create function public.my_notifications() returns jsonb
language sql stable security invoker set search_path='' as $$ select private.my_notifications() $$;
create function public.see_notifications(p_member uuid,p_until timestamptz) returns boolean
language sql security invoker set search_path='' as $$ select private.see_notifications(p_member,p_until) $$;

revoke all on function private.my_notifications(),private.see_notifications(uuid,timestamptz),
  public.my_notifications(),public.see_notifications(uuid,timestamptz) from public,anon,authenticated,service_role;
grant execute on function private.my_notifications(),private.see_notifications(uuid,timestamptz),
  public.my_notifications(),public.see_notifications(uuid,timestamptz) to authenticated;

grant create on schema private to app_tenant;
alter function private.my_notifications() owner to app_tenant;
alter function private.see_notifications(uuid,timestamptz) owner to app_tenant;
revoke create on schema private from app_tenant;
notify pgrst, 'reload schema';
