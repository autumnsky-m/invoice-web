-- 연차의 계산 경계, 잔여·겹침, 권한, 비공개, 공간 격리를 확인합니다. 계정·자료는 새 UUID로 만들고
-- 마지막에 전체를 되돌립니다. 취소 시험은 실행 날짜와 무관하게 2090년 날짜를 씁니다.
begin;
set local lock_timeout = '2s';
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
create temporary table test_results(line text);
grant insert on test_results to anon, authenticated;
select plan(149);

-- 1 A대표(2단계 인증), 2 A관리자, 3 A직원, 4 A직원, 5 B대표, 6 A관리자, 7 개인 공간, 8 A신입
create temporary table actors as
  select n, gen_random_uuid() uid, gen_random_uuid() sid, gen_random_uuid() mid, gen_random_uuid() factor
  from generate_series(1,8) n;
grant select on actors to authenticated;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
  select uid,uid::text || '@example.invalid',now(),false from actors;
insert into auth.identities(user_id,provider,provider_id,identity_data)
  select uid,'google',uid::text,jsonb_build_object('sub',uid::text) from actors;
insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
  select factor,uid,'totp','verified',now(),now() from actors where n in (1,5);
insert into auth.sessions(id,user_id,aal,factor_id,created_at)
  select sid,uid,(case when n in (1,5) then 'aal2' else 'aal1' end)::auth.aal_level,
    case when n in (1,5) then factor end,clock_timestamp() from actors;
create function pg_temp.login_as(actor integer,level text default null) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',uid,'session_id',sid,
    'role','authenticated','aal',coalesce(level,case when n in (1,5) then 'aal2' else 'aal1' end),
    'amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,true)
  from actors where n=actor
$$;

create temporary table ids as select
  (select id from public.companies order by created_at,id limit 1) a, gen_random_uuid() b,
  gen_random_uuid() solo;
grant select on ids to authenticated;
insert into public.companies(id,name) select b,'검토-B' from ids;
insert into public.companies(id,name,kind) select solo,'검토-개인','personal' from ids;
insert into public.profiles(id,company_id,user_id,signup_name,display_name,role,status)
  select mid,case n when 5 then b when 7 then solo else a end,uid,'검토'||n,'검토'||n,
    case when n in (1,5,7) then 'owner' when n in (2,6) then 'admin' else 'member' end,'approved'
  from actors cross join ids;

-- 신청 ID
create temporary table r as select gen_random_uuid() trip, gen_random_uuid() spring,
  gen_random_uuid() half_am, gen_random_uuid() hour_day, gen_random_uuid() admin_own,
  gen_random_uuid() boss, gen_random_uuid() hour_one, gen_random_uuid() free,
  gen_random_uuid() far_pending, gen_random_uuid() far_confirmed, gen_random_uuid() past,
  gen_random_uuid() adjust, gen_random_uuid() adjust2, gen_random_uuid() bonus,
  gen_random_uuid() recent, gen_random_uuid() ancient;
grant select on r to authenticated;

create function pg_temp.member(actor integer) returns uuid language sql as $$
  select mid from actors where n=actor
$$;
create function pg_temp.body(unit text,starts text,ends text default null,extra jsonb default '{}')
returns jsonb language sql as $$
  select jsonb_build_object('unit',unit,'startsOn',starts,'endsOn',coalesce(ends,starts))||extra
$$;
create function pg_temp.req(id uuid,body jsonb) returns text language sql as $$
  select coalesce(x->>'reason','ok:'||(x->>'status')) from (select public.request_leave(id,body) x) y
$$;
create function pg_temp.res(x jsonb) returns text language sql as $$
  select coalesce(x->>'reason','ok')
$$;
create function pg_temp.bal(key text,on_day date default '2027-06-01') returns numeric language sql as $$
  select (public.my_leave(on_day)->'balance'->>key)::numeric
$$;
create function pg_temp.row_of(member uuid,on_day date default '2027-06-01') returns jsonb language sql as $$
  select m from jsonb_array_elements(public.leave_admin(on_day)->'members') m where m->>'id'=member::text
$$;
create function pg_temp.former(member uuid) returns jsonb language sql as $$
  select f from jsonb_array_elements(public.leave_admin('2027-06-01')->'former') f where f->>'id'=member::text
$$;
grant execute on function pg_temp.former(uuid),pg_temp.login_as(integer,text),pg_temp.member(integer),
  pg_temp.body(text,text,text,jsonb),pg_temp.req(uuid,jsonb),pg_temp.res(jsonb),
  pg_temp.bal(text,date),pg_temp.row_of(uuid,date) to authenticated;

-- 법정 일수(근로기준법 제60조) 경계
insert into test_results select is(private.leave_legal_days(v.hire,v.day),v.days,v.label)
from (values
  ('2026-01-15'::date,'2026-01-14'::date,0::numeric,'입사 전은 0일'),
  ('2026-01-15','2026-02-14',0,'1개월 전날은 0일'),
  ('2026-01-15','2026-02-15',1,'1개월에 1일'),
  ('2026-01-15','2026-12-15',11,'11개월에 11일'),
  ('2026-01-15','2027-01-14',11,'1년 전날까지 11일'),
  ('2026-01-15','2027-01-15',15,'1년에 15일'),
  ('2026-01-15','2028-01-15',15,'2년은 15일'),
  ('2026-01-15','2029-01-14',15,'3년 전날은 15일'),
  ('2026-01-15','2029-01-15',16,'3년에 16일'),
  ('2026-01-15','2045-01-15',24,'19년은 24일'),
  ('2026-01-15','2047-01-15',25,'21년에 25일'),
  ('2026-01-15','2049-01-15',25,'25일이 한도'),
  ('2027-01-31','2027-02-28',0,'말일 입사: 2월 28일은 아직'),
  ('2027-01-31','2027-03-01',1,'말일 입사: 3월 1일에 1일'),
  ('2028-02-29','2029-02-28',11,'윤일 입사: 2월 28일까지 첫해'),
  ('2028-02-29','2029-03-01',15,'윤일 입사: 3월 1일에 1년')
) v(hire,day,days,label);
insert into test_results select is(p.starts::text||'~'||p.ends::text||'/'||p.years,'2027-01-15~2028-01-15/1',
  '입사일 기준 기간') from private.leave_period('hire_date','2026-01-15','2027-06-01') p;

set local role authenticated;

-- 기본 설정과 설정 권한
select pg_temp.login_as(3);
insert into test_results select is(public.my_leave('2027-06-01')->>'memberId',
  (select mid::text from actors where sid=(auth.jwt()->>'session_id')::uuid),'본인의 회원 ID');
insert into test_results select is(public.my_leave('2027-06-01')->'settings',
  '{"approvalRequired":true,"calcMode":"manual","smallestUnit":"hour","dailyHours":8}'::jsonb,'기본 설정');
insert into test_results select throws_ok($q$select public.set_leave_settings('{}')$q$,'42501',null,
  '직원은 설정 불가');
select pg_temp.login_as(2);
insert into test_results select throws_ok($q$select public.set_leave_settings('{}')$q$,'42501',null,
  '관리자도 회사 설정은 불가');
select pg_temp.login_as(1,'aal1');
insert into test_results select throws_ok($q$select public.set_leave_settings('{}')$q$,'42501',null,
  '2단계 인증 전의 대표는 불가');
select pg_temp.login_as(1);
insert into test_results select is(pg_temp.res(public.set_leave_settings(
  '{"approvalRequired":true,"calcMode":"manual","smallestUnit":"hour","dailyHours":9}')),'invalid',
  '하루 근무시간은 8시간까지');

-- 직접 입력: 부여 전에는 신청할 수 없음
select pg_temp.login_as(3);
insert into test_results select is(pg_temp.req(trip,pg_temp.body('day','2027-02-26','2027-03-03')),
  'balance','부여 전 신청 거절') from r;
insert into test_results select throws_ok(format('select public.set_leave_total(%L,2027,10)',pg_temp.member(3)),
  '42501',null,'직원은 일수 입력 불가');
select pg_temp.login_as(2);
insert into test_results select is(pg_temp.res(public.set_leave_total(pg_temp.member(3),2027,10)),'ok',
  '관리자가 총 일수 입력');

-- 일수 계산
select pg_temp.login_as(3);
insert into test_results select is(pg_temp.req(trip,pg_temp.body('day','2027-02-26','2027-03-03',
  '{"reason":"가족 행사"}')),'ok:pending','승인 필요면 대기') from r;
insert into test_results select is(pg_temp.bal('pending'),3::numeric,'주말과 3·1절을 뺀 3일');
insert into test_results select is(pg_temp.req(trip,pg_temp.body('day','2027-02-26','2027-03-03',
  '{"reason":"가족 행사"}')),'ok:pending','같은 신청을 다시 보내면 성공') from r;
insert into test_results select is(pg_temp.req(trip,pg_temp.body('day','2027-03-04')),'conflict',
  '같은 ID의 다른 신청은 거절') from r;
select pg_temp.login_as(2);
insert into test_results select throws_ok($q$select public.save_company_holiday('2027-03-10','창립일')$q$,
  '42501',null,'관리자는 회사 휴일 등록 불가');
select pg_temp.login_as(1);
insert into test_results select is(pg_temp.res(public.save_company_holiday('2027-03-10','창립일')),'ok',
  '대표가 회사 휴일 등록');
insert into test_results select is(pg_temp.res(public.save_company_holiday('2027-03-10','창립일')),'ok',
  '같은 휴일을 다시 보내도 성공');
insert into test_results select is((select count(*) from jsonb_array_elements(
  public.list_schedule('2027-03-01','2027-03-31')->'holidays') h where (h->>'company')::boolean),1::bigint,
  '일정 화면에 회사 휴일 한 건');
select pg_temp.login_as(3);
insert into test_results select is(pg_temp.req(spring,pg_temp.body('day','2027-03-09','2027-03-10')),
  'ok:pending','회사 휴일이 낀 신청') from r;
insert into test_results select is(pg_temp.bal('pending'),4::numeric,'회사 휴일은 빼고 1일');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-03-06','2027-03-07')),
  'no_workday','주말만 신청 거절');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-02-30')),
  'invalid','없는 날짜 거절');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('half','2027-03-15')),
  'invalid','반차는 오전·오후 필요');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2028-03-02')),
  'no_holidays','공휴일이 없는 해는 거절');

-- 겹침
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-03-02')),
  'overlap','같은 날 종일 겹침');
insert into test_results select is(pg_temp.req(gen_random_uuid(),
  pg_temp.body('half','2027-03-03',null,'{"half":"am"}')),'overlap','종일 휴가 날의 반차 겹침');
insert into test_results select is(pg_temp.req(half_am,pg_temp.body('half','2027-03-15',null,'{"half":"am"}')),
  'ok:pending','오전 반차') from r;
insert into test_results select is(pg_temp.req(gen_random_uuid(),
  pg_temp.body('half','2027-03-15',null,'{"half":"am"}')),'overlap','오전 반차 두 번 거절');
insert into test_results select is(pg_temp.req(gen_random_uuid(),
  pg_temp.body('half','2027-03-15',null,'{"half":"pm"}')),'ok:pending','같은 날 오후 반차는 가능');
insert into test_results select is(pg_temp.req(gen_random_uuid(),
  pg_temp.body('hour','2027-03-15',null,'{"startsAt":"11:00","hours":1}')),'overlap','하루를 넘는 신청 거절');
insert into test_results select is(pg_temp.req(gen_random_uuid(),
  pg_temp.body('quarter','2027-03-16',null,'{"startsAt":"09:00"}')),'ok:pending','반반차 09~11시');
insert into test_results select is(pg_temp.req(gen_random_uuid(),
  pg_temp.body('hour','2027-03-16',null,'{"startsAt":"10:00","hours":1}')),'overlap','시각이 겹침');
insert into test_results select is(pg_temp.req(hour_day,
  pg_temp.body('hour','2027-03-16',null,'{"startsAt":"11:00","hours":1}')),'ok:pending','이어지는 시각은 가능')
  from r;
insert into test_results select is(pg_temp.bal('pending'),5.375::numeric,'분 단위 합계');

-- 잔여 경계 (10일 중 5.375일 사용)
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-04-05','2027-04-09')),
  'balance','남은 일수를 넘는 신청 거절');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-04-05','2027-04-08')),
  'ok:pending','4일 신청');
insert into test_results select is(pg_temp.req(gen_random_uuid(),
  pg_temp.body('half','2027-04-09',null,'{"half":"am"}')),'ok:pending','남은 0.625일 중 반차');
insert into test_results select is(pg_temp.req(hour_one,
  pg_temp.body('hour','2027-04-12',null,'{"startsAt":"13:00","hours":1}')),'ok:pending','마지막 1시간') from r;
insert into test_results select is(pg_temp.req(gen_random_uuid(),
  pg_temp.body('hour','2027-04-13',null,'{"startsAt":"13:00","hours":1}')),'balance','잔여 0에서 거절');
insert into test_results select is(pg_temp.bal('remaining'),0::numeric,'남은 일수 0');

-- 승인과 비공개
select pg_temp.login_as(4);
insert into test_results select throws_ok(format('select public.decide_leave(%L,true)',trip),'42501',null,
  '직원은 승인 불가') from r;
insert into test_results select is(jsonb_array_length(public.list_leaves('2027-01-01','2027-12-31')),0,
  '남의 승인 대기는 안 보임');
select pg_temp.login_as(2);
insert into test_results select is(pg_temp.res(public.decide_leave(trip,true)),'ok','관리자 승인') from r;
insert into test_results select is(pg_temp.res(public.decide_leave(trip,true)),'ok','다시 승인해도 성공') from r;
insert into test_results select is(pg_temp.res(public.decide_leave(trip,false)),'conflict',
  '승인한 신청은 반려 불가') from r;
insert into test_results select is(pg_temp.res(public.decide_leave(spring,false)),'ok','반려') from r;
insert into test_results select is(pg_temp.res(public.cancel_leave(spring)),'conflict','반려는 취소 불가') from r;
insert into test_results select is((select x->>'reason' from jsonb_array_elements(
  public.list_leaves('2027-01-01','2027-12-31')) x where x->>'id'=(select trip::text from r)),'가족 행사',
  '관리자는 사유를 봄');
select pg_temp.login_as(4);
insert into test_results select ok(x->>'reason' is null and x->>'name'='검토3' and not (x->>'mine')::boolean,
  '동료는 누가 언제 쉬는지만 봄') from jsonb_array_elements(public.list_leaves('2027-01-01','2027-12-31')) x;
insert into test_results select throws_ok($q$select public.leave_admin()$q$,'42501',null,'직원은 현황 조회 불가');
insert into test_results select throws_ok($q$select * from public.leave_requests$q$,'42501',null,
  '신청 표를 직접 읽을 수 없음');
insert into test_results select is(pg_temp.res(public.cancel_leave(trip)),'forbidden','남의 휴가 취소 불가')
  from r;

-- 줄인 일수는 승인할 때 다시 확인
select pg_temp.login_as(2);
insert into test_results select is(pg_temp.res(public.add_leave_adjustment(adjust,pg_temp.member(3),
  '2027-01-01',-7,'차감')),'ok','일수 차감') from r;
insert into test_results select is(pg_temp.res(public.add_leave_adjustment(adjust,pg_temp.member(3),
  '2027-01-01',-7,'차감')),'ok','같은 차감을 다시 보내면 한 번만') from r;
insert into test_results select is(pg_temp.res(public.decide_leave(hour_one,true)),'balance',
  '남은 일수를 넘으면 승인 불가') from r;
insert into test_results select is(pg_temp.res(public.delete_leave_adjustment(adjust)),'ok','차감 삭제') from r;
select public.add_leave_adjustment(adjust2,pg_temp.member(3),'2027-01-01',-6,'차감') from r;
insert into test_results select is(pg_temp.res(public.decide_leave(hour_one,true)),'ok',
  '다른 대기와 합치면 넘어도 확정분 안이면 승인') from r;
select public.delete_leave_adjustment(adjust2) from r;

-- 관리자와 대표 본인의 신청
select public.set_leave_total(pg_temp.member(2),2027,3),public.set_leave_total(pg_temp.member(1),2027,3);
insert into test_results select is(pg_temp.req(admin_own,pg_temp.body('day','2027-05-10')),'ok:pending',
  '관리자 본인 신청은 대기') from r;
insert into test_results select is(pg_temp.res(public.decide_leave(admin_own,true)),'self',
  '자기 신청은 승인 불가') from r;
select pg_temp.login_as(6);
insert into test_results select is(pg_temp.res(public.decide_leave(admin_own,true)),'ok',
  '다른 관리자가 승인') from r;
select pg_temp.login_as(1);
insert into test_results select is(pg_temp.req(boss,pg_temp.body('day','2027-06-01')),'ok:confirmed',
  '대표 본인 신청은 바로 확정') from r;

-- 승인 없음, 사용 단위, 하루 근무시간
select public.set_leave_total(pg_temp.member(4),2027,5);
insert into test_results select is(pg_temp.res(public.set_leave_settings(
  '{"approvalRequired":false,"calcMode":"manual","smallestUnit":"half","dailyHours":4}')),'ok','설정 변경');
select pg_temp.login_as(3);
insert into test_results select is(pg_temp.bal('used')+pg_temp.bal('pending'),9::numeric,
  '하루 근무시간을 바꿔도 지난 신청의 일수는 같음');
select pg_temp.login_as(4);
insert into test_results select is(pg_temp.req(free,pg_temp.body('day','2027-06-08')),'ok:confirmed',
  '승인 없음이면 바로 확정') from r;
insert into test_results select is(pg_temp.req(gen_random_uuid(),
  pg_temp.body('quarter','2027-06-09',null,'{"startsAt":"09:00"}')),'unit','허용하지 않는 단위 거절');

-- 취소 (2090년 날짜)
reset role;
insert into public.holidays(day,name) values('2090-01-01','시험 휴일');
set local role authenticated;
select pg_temp.login_as(1);
select public.set_leave_settings(
  '{"approvalRequired":true,"calcMode":"manual","smallestUnit":"hour","dailyHours":8}'),
  public.set_leave_total(pg_temp.member(3),2090,5);
select pg_temp.login_as(3);
insert into test_results select is(pg_temp.req(far_pending,pg_temp.body('day','2090-03-06')),'ok:pending',
  '대기 신청') from r;
insert into test_results select is(pg_temp.res(public.delete_leave(far_pending)),'conflict','대기 신청은 삭제 불가')
  from r;
insert into test_results select is(pg_temp.res(public.cancel_leave(far_pending)),'ok','대기 취소') from r;
insert into test_results select is(pg_temp.res(public.cancel_leave(far_pending)),'ok','다시 취소해도 성공')
  from r;
insert into test_results select is(pg_temp.req(far_confirmed,pg_temp.body('day','2090-03-06')),'ok:pending',
  '취소한 날은 다시 신청 가능') from r;
reset role;
update public.leave_requests set status='confirmed' where id=(select far_confirmed from r);
insert into public.leave_requests(id,member_id,company_id,unit,starts_on,ends_on,minutes,day_minutes,status)
  select past,pg_temp.member(3),a,'day','2026-12-01','2026-12-01',480,480,'confirmed' from r,ids;
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select is(pg_temp.res(public.cancel_leave(far_confirmed)),'ok','시작 전 확정 휴가 취소')
  from r;
insert into test_results select is(pg_temp.res(public.cancel_leave(past)),'past','지난 휴가는 본인 취소 불가')
  from r;
select pg_temp.login_as(2);
insert into test_results select is(pg_temp.res(public.cancel_leave(past)),'ok','관리자는 지난 휴가 취소') from r;

-- 취소한 신청 삭제와 지난 내역
insert into test_results select is(pg_temp.res(public.delete_leave(past)),'forbidden','남의 신청은 삭제 불가')
  from r;
reset role;
insert into public.leave_requests(id,member_id,company_id,unit,starts_on,ends_on,minutes,day_minutes,status)
  select x.id,pg_temp.member(3),ids.a,'day',x.day,x.day,480,480,'cancelled'
  from ids,r,lateral (select extract(year from now() at time zone 'Asia/Seoul')::integer as year) y,
    lateral (values (r.recent,make_date(y.year-3,1,1)),(r.ancient,make_date(y.year-4,12,31))) x(id,day);
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select ok(
  (select count(*) from jsonb_array_elements(public.my_leave()->'requests') x where x->>'id'=r.recent::text)=1
  and not exists(select from jsonb_array_elements(public.my_leave()->'requests') x
    where x->>'id'=r.ancient::text),'내 내역은 올해 포함 최근 4개 연도') from r;
insert into test_results select is(pg_temp.res(public.delete_leave(trip)),'conflict','확정한 휴가는 삭제 불가')
  from r;
insert into test_results select is(pg_temp.res(public.delete_leave(spring)),'conflict','반려는 삭제 불가')
  from r;
insert into test_results select is(pg_temp.res(public.delete_leave(past)),'ok','취소한 신청 삭제') from r;
insert into test_results select is(pg_temp.res(public.delete_leave(past)),'ok','다시 삭제해도 성공') from r;
insert into test_results select ok(not exists(
    select from jsonb_array_elements(public.my_leave()->'requests') x where x->>'id'=r.past::text),
  '삭제한 신청은 내역에 없음') from r;

-- 반차와 시각 휴가 (2090년, 하루 8시간)
select pg_temp.login_as(3);
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('half','2090-03-13',null,'{"half":"am"}')),
  'ok:pending','오전 반차');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('hour','2090-03-13',null,'{"startsAt":"11:00","hours":1}')),
  'overlap','오전 반차와 12시 전 시각은 겹침');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('hour','2090-03-13',null,'{"startsAt":"12:00","hours":1}')),
  'ok:pending','12시부터는 가능');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('hour','2090-03-14',null,'{"startsAt":"13:00","hours":1}')),
  'ok:pending','13~14시');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('half','2090-03-14',null,'{"half":"pm"}')),
  'overlap','13시 뒤에 끝나는 휴가와 오후 반차는 겹침');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('hour','2090-03-14',null,'{"startsAt":"23:00","hours":2}')),
  'invalid','자정을 넘는 시간 거절');
-- 하루 7시간: 4시간을 0.571일로 넣어도 4시간을 쓸 수 있음
select pg_temp.login_as(1);
select public.set_leave_settings(
  '{"approvalRequired":true,"calcMode":"manual","smallestUnit":"hour","dailyHours":7}'),
  public.set_leave_total(pg_temp.member(4),2090,0.571);
select pg_temp.login_as(4);
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('hour','2090-03-15',null,'{"startsAt":"09:00","hours":4}')),
  'ok:pending','반올림한 총 일수만큼 사용');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('hour','2090-03-15',null,'{"startsAt":"14:00","hours":1}')),
  'balance','그보다 많으면 거절');

-- 입사일
select pg_temp.login_as(4);
insert into test_results select is(pg_temp.res(public.set_hire_date(pg_temp.member(3),'2025-01-01')),
  'forbidden','남의 입사일 입력 불가');
insert into test_results select is(pg_temp.res(public.set_hire_date(pg_temp.member(4),'2025-05-05')),
  'ok','비어 있으면 본인 입력');
insert into test_results select ok(x->>'hireDate'='2025-05-05' and x->>'hireEnteredBy'='self',
  '본인 입력으로 표시') from (select public.my_leave(null) x) y;
insert into test_results select is(pg_temp.res(public.set_hire_date(pg_temp.member(4),'2025-05-06')),
  'locked','입력한 뒤에는 본인이 바꿀 수 없음');
select pg_temp.login_as(2);
insert into test_results select is(pg_temp.res(public.set_hire_date(pg_temp.member(4),'2025-05-05')),
  'ok','관리자 확정');
select pg_temp.login_as(4);
insert into test_results select is(pg_temp.res(public.set_hire_date(pg_temp.member(4),'2025-05-05')),
  'locked','관리자가 넣으면 본인은 잠김');
insert into test_results select is(pg_temp.res(public.set_hire_date(pg_temp.member(4),null)),
  'forbidden','본인은 지울 수 없음');
select pg_temp.login_as(2);
insert into test_results select is(pg_temp.res(public.set_hire_date(pg_temp.member(4),'2100-01-01')),
  'invalid','먼 미래 입사일 거절');

-- 입사일 기준 계산
select pg_temp.login_as(1);
select public.set_leave_settings(
  '{"approvalRequired":false,"calcMode":"hire_date","smallestUnit":"hour","dailyHours":8}');
insert into test_results select is(pg_temp.res(public.set_leave_total(pg_temp.member(3),2027,20)),'mode',
  '자동 계산에서는 총 일수를 넣지 않음');
select pg_temp.login_as(8);
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-07-01')),
  'no_hire_date','입사일이 없으면 거절');
select pg_temp.login_as(2);
select public.set_hire_date(pg_temp.member(8),'2027-01-04');
select pg_temp.login_as(8);
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-01-03')),
  'no_workday','휴일은 입사 전이어도 일하는 날이 아님');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-02-03')),
  'balance','1개월 전에는 쓸 수 없음');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-02-04')),
  'ok:confirmed','1개월 뒤 1일');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-03-04')),
  'ok:confirmed','2개월에 생긴 날');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-03-02')),
  'balance','뒤 날짜를 먼저 신청해도 그때까지 생긴 일수를 넘지 못함');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-02-25')),
  'balance','그 날짜까지 생긴 일수를 넘으면 거절');
select pg_temp.login_as(2);
select public.add_leave_adjustment(bonus,pg_temp.member(8),'2027-01-04',1,'추가') from r;
select pg_temp.login_as(8);
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-02-25')),
  'ok:confirmed','관리자가 더하면 가능');
select pg_temp.login_as(2);
select public.set_hire_date(pg_temp.member(2),'2026-03-02'),public.set_hire_date(pg_temp.member(6),'2027-06-01'),
  public.set_hire_date(pg_temp.member(1),'2024-01-02');
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-02-26','2027-03-03')),
  'split_period','기간을 넘는 신청은 나눠야 함');
select pg_temp.login_as(6);
insert into test_results select is(pg_temp.req(gen_random_uuid(),pg_temp.body('day','2027-05-10')),
  'before_hire','입사 전 날짜 거절');
insert into test_results select is((pg_temp.row_of(pg_temp.member(1))->'balance'->>'granted')::numeric,16::numeric,
  '3년 근속은 16일');

-- 지난해로 등록한 회사 휴일도 목록에 남음
select pg_temp.login_as(1);
select public.save_company_holiday('2026-03-10','잘못 넣은 날');
insert into test_results select ok(public.leave_admin('2027-06-01')->'holidays' @> '[{"day":"2026-03-10"}]',
  '지난해 휴일도 지울 수 있게 보임');

-- 다른 공간
select pg_temp.login_as(5);
insert into test_results select is(jsonb_array_length(public.list_leaves('2026-01-01','2026-12-31'))
  +jsonb_array_length(public.list_leaves('2027-01-01','2027-12-31')),0,'다른 공간의 휴가는 안 보임');
insert into test_results select is(jsonb_array_length(public.leave_admin('2027-06-01')->'members'),1,
  '현황은 자기 공간만');
insert into test_results select is(pg_temp.res(public.decide_leave(trip,true))||'/'
  ||pg_temp.res(public.cancel_leave(trip))||'/'||pg_temp.res(public.set_hire_date(pg_temp.member(3),'2020-01-01'))
  ||'/'||pg_temp.res(public.add_leave_adjustment(gen_random_uuid(),pg_temp.member(3),'2027-01-01',1,''))
  ||'/'||pg_temp.res(public.delete_leave_adjustment(bonus)),
  'not_found/not_found/not_found/not_found/not_found','다른 공간의 자료는 바꿀 수 없음') from r;
insert into test_results select is(pg_temp.res(public.delete_leave(recent)),'ok','다른 공간의 신청은 없는 것으로 봄')
  from r;
reset role;
insert into test_results select ok(exists(select from public.leave_requests where id=r.recent),
  '다른 공간의 신청은 지워지지 않음') from r;
set local role authenticated;
select pg_temp.login_as(5);
select public.set_leave_total(pg_temp.member(5),2027,5);
insert into test_results select is(pg_temp.req(trip,pg_temp.body('day','2027-08-02')),'conflict',
  '다른 공간의 신청 ID는 쓸 수 없음') from r;

-- 개인 공간
select pg_temp.login_as(7);
insert into test_results select throws_ok($q$select public.my_leave()$q$,'42501',null,'개인 공간에는 연차 없음');
insert into test_results select throws_ok(format('select public.request_leave(%L,%L)',gen_random_uuid(),
  pg_temp.body('day','2027-08-02')),'42501',null,'개인 공간은 신청 불가');

-- 퇴사자 기록 보존: 대표의 삭제(이용 중지 → remove)
reset role;
update public.profiles set status='suspended' where id=pg_temp.member(4);
set local role authenticated;
select pg_temp.login_as(1);
insert into test_results select is(public.member_change('remove',pg_temp.member(4)),'ok','대표가 회원 삭제');
insert into test_results select ok(x->>'name'='검토4' and x->>'hireDate'='2025-05-05'
  and jsonb_array_length(x->'requests')>0 and jsonb_array_length(x->'grants')>0,'이름과 기록을 보존')
  from (select pg_temp.former(pg_temp.member(4)) x) y;
insert into test_results select ok((x->>'purgeOn')::date=((x->>'leftOn')::date+interval '3 years')::date,
  '3년 뒤 삭제 예정') from (select pg_temp.former(pg_temp.member(4)) x) y;
insert into test_results select is(pg_temp.row_of(pg_temp.member(4)),null,'직원 목록에서는 빠짐');
insert into test_results select ok(pg_temp.former(pg_temp.member(4))->'accruals'->0
  @> '{"startsOn":"2025-05-05","days":11}','입사일 기준의 지난 부여 일수도 보존');
-- 본인 탈퇴
reset role;
insert into private.rechecks(session_id,member_id,confirmed_at)
  select sid,mid,clock_timestamp() from actors where n=3;
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select is(public.member_change('withdraw',pg_temp.member(3)),'ok','본인 탈퇴');
select pg_temp.login_as(1);
insert into test_results select is(pg_temp.former(pg_temp.member(3))->>'name','검토3','탈퇴한 본인의 기록 보존');
insert into test_results select is((select count(*) from jsonb_array_elements(
  public.list_leaves('2027-01-01','2027-12-31')) x where x->>'memberId'=pg_temp.member(3)::text),0::bigint,
  '휴가 목록에서는 빠짐');
insert into test_results select throws_ok($q$select * from public.leave_archive$q$,'42501',null,
  '보존 표를 직접 읽을 수 없음');
select pg_temp.login_as(5);
insert into test_results select is(jsonb_array_length(public.leave_admin('2027-06-01')->'former'),0,
  '다른 공간의 퇴사자 기록은 안 보임');
-- 남은 행의 삭제와 직접 삭제
reset role;
delete from public.profiles where id=pg_temp.member(3);
delete from public.profiles where id=pg_temp.member(8);
insert into test_results select is((select count(*) from public.leave_archive
  where member_id in (pg_temp.member(3),pg_temp.member(8))),2::bigint,'회원 행을 지워도 한 번씩 보존');
insert into test_results select ok(
  not exists(select from public.leave_requests where member_id in (pg_temp.member(3),pg_temp.member(4),
    pg_temp.member(8)))
  and not exists(select from public.leave_members where member_id in (pg_temp.member(4),pg_temp.member(8))),
  '옮긴 기록은 원래 표에서 지움');
-- 3년이 지난 기록
update public.leave_archive set purge_at=clock_timestamp() where member_id=pg_temp.member(8);
do $$ begin
  execute (select command from cron.job where jobname='invoice-leave-archive-expiry');
end $$;
insert into test_results select is((select string_agg(name,',' order by name) from public.leave_archive),
  '검토3,검토4','기한이 지난 기록만 삭제');
-- 삭제 예정 회사에서 본인이 나가는 경로
update public.companies set closed_at=clock_timestamp(),purge_at=clock_timestamp()+interval '720 hours'
  where id=(select a from ids);
set local role authenticated;
select pg_temp.login_as(2);
insert into test_results select is(public.leave_closed_company(),'ok','닫힌 회사에서 탈퇴');
reset role;
insert into test_results select is((select name from public.leave_archive
  where member_id=pg_temp.member(2)),'검토2','닫힌 회사에서 나가도 보존');
insert into public.leave_archive(member_id,company_id,name,requests,grants)
  select gen_random_uuid(),b,'검토-B퇴사','[]','[]' from ids;

-- 공간 영구 삭제
reset role;
update public.companies set closed_at=clock_timestamp()-interval '31 days',
  purge_at=clock_timestamp()-interval '1 day' where id=(select b from ids);
select private.purge_companies();
insert into test_results select ok(
  not exists(select from public.leave_settings where company_id=ids.b)
  and not exists(select from public.leave_grants where company_id=ids.b)
  and not exists(select from public.leave_archive where company_id=ids.b)
  and exists(select from public.leave_archive where company_id=ids.a)
  and exists(select from public.leave_requests where company_id=ids.a),'삭제한 공간의 연차만 지움') from ids;

insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
