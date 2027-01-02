-- Task 139 보완: 취소한 신청 삭제(delete_leave)와 지난 신청 내역 보기
--
-- 삭제는 본인의 취소한 신청만 됩니다. 쓰지 않은 휴가라 퇴사자 보존 기록의 대상도 아닙니다.
-- my_leave는 지금 기간과 함께 올해를 포함한 최근 4개 연도의 본인 신청을 돌려줍니다.

create function private.delete_leave(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me public.profiles;
  target public.leave_requests;
begin
  me:=private.leave_writer();
  select * into target from public.leave_requests where id=p_id for update;
  -- 다시 눌렀거나 다른 곳에서 먼저 지운 경우
  if target.id is null then return '{"ok":true}'; end if;
  if target.member_id<>me.id then return '{"ok":false,"reason":"forbidden"}'; end if;
  if target.status<>'cancelled' then return '{"ok":false,"reason":"conflict"}'; end if;
  delete from public.leave_requests where id=p_id;
  return '{"ok":true}';
end $$;

create or replace function private.my_leave(p_on date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  me public.profiles;
  today date:=(statement_timestamp() at time zone 'Asia/Seoul')::date;
  on_day date;
  saved public.leave_members;
  balance jsonb;
begin
  me:=private.leave_viewer();
  on_day:=coalesce(p_on,today);
  if not isfinite(on_day) or on_day not between '2000-01-01' and '2100-12-31' then
    raise invalid_parameter_value using message='invalid_range';
  end if;
  select * into saved from public.leave_members where member_id=me.id;
  balance:=private.leave_balance(me.id,on_day);
  return jsonb_build_object(
    'memberId',me.id,
    'settings',private.leave_settings_json(private.leave_config()),
    'hireDate',saved.hire_date,'hireEnteredBy',saved.entered_by,'balance',balance,
    'requests',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',r.id,'unit',r.unit,'startsOn',r.starts_on,'endsOn',r.ends_on,'half',r.half,
        'startsAt',to_char(r.starts_at,'HH24:MI'),'minutes',r.minutes,'dayMinutes',r.day_minutes,
        'reason',r.reason,'status',r.status,
        'canCancel',r.status='pending' or r.status='confirmed'
          and (me.role in ('owner','admin') or r.starts_on>today))
        order by r.starts_on desc,r.starts_at desc nulls last,r.id),'[]'::jsonb)
      from public.leave_requests r where r.member_id=me.id
        and r.starts_on>=least(coalesce((balance->>'startsOn')::date,on_day),
          make_date(extract(year from today)::integer-3,1,1))));
end $$;

create function public.delete_leave(p_id uuid) returns jsonb
language sql security invoker set search_path='' as $$ select private.delete_leave(p_id) $$;

revoke all on function private.delete_leave(uuid),public.delete_leave(uuid)
  from public,anon,authenticated,service_role;
grant execute on function private.delete_leave(uuid),public.delete_leave(uuid) to authenticated;

grant create on schema private to app_tenant;
alter function private.delete_leave(uuid) owner to app_tenant;
revoke create on schema private from app_tenant;

notify pgrst, 'reload schema';
