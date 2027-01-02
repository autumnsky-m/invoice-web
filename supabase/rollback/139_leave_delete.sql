-- 20270102144222_leave_delete.sql을 되돌립니다. 이미 삭제한 신청은 되살아나지 않습니다.
-- 138_leave.sql까지 되돌릴 때는 이 파일을 먼저 실행합니다(138은 delete_leave를 지우지 않음).
begin;
drop function public.delete_leave(uuid);
drop function private.delete_leave(uuid);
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
        and r.starts_on>=coalesce((balance->>'startsOn')::date,on_day)));
end $$;
notify pgrst, 'reload schema';
commit;
