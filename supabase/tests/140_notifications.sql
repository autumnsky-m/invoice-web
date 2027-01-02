-- 가상 세션과 회사 격리는 138의 시험과 같은 방식으로 준비한다.
begin;
set local lock_timeout = '2s';
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
create temporary table test_results(line text);
grant insert on test_results to anon, authenticated;
select plan(15);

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


insert into public.leave_requests(id,company_id,member_id,unit,starts_on,ends_on,minutes,day_minutes,status,decided_at,reason)
  select gen_random_uuid(),a,mid,'day',current_date+i,current_date+i,480,480,state,stamp,'개인 사유'
  from actors cross join ids cross join (values
    (3,1,'pending',null::timestamptz),(2,2,'pending',null),
    (3,3,'confirmed',now()),(3,4,'confirmed',null),(3,5,'rejected',now()),
    (3,6,'cancelled',now()),(3,7,'rejected',now()-interval '8 days')
  ) t(who,i,state,stamp) where n=who;

insert into public.events(id,company_id,kind,title,starts_on,ends_on,created_by)
  select gen_random_uuid(),a,kind,title,d+i,d+i,mid
  from actors cross join ids cross join (select (now() at time zone 'Asia/Seoul')::date d) k
  cross join (values (3,'event','내일',1),(3,'meeting','회의',1),(3,'event','오늘',0),
    (2,'event','참석',1),(2,'event','남의 행사',1)) t(who,kind,title,i) where n=who;
insert into public.event_attendees select e.id,mid from public.events e cross join actors
  where e.title='참석' and n=3;

grant execute on function pg_temp.login_as(integer,text) to authenticated;
set local role authenticated;
select pg_temp.login_as(1);
insert into test_results select is(public.my_notifications()->>'pending','2','대표 대기 건수');
insert into test_results select is(jsonb_array_length(public.my_notifications()->'items'),2,'대표 승인 요청');
select pg_temp.login_as(2);
insert into test_results select is(public.my_notifications()->>'pending','2','관리자 본인 포함한 탭 건수');
insert into test_results select is((select count(*)::int from jsonb_array_elements(public.my_notifications()->'items') i
  where i->>'kind'='request'),1,'관리자 본인에게 요청하지 않음');
select pg_temp.login_as(3);
insert into test_results select is(public.my_notifications()->>'pending','0','직원 대기 건수 비공개');
insert into test_results select is(jsonb_array_length(public.my_notifications()->'items'),4,'참석 및 작성한 내일 행사와 최근 두 결과만');
insert into test_results select is((select count(*)::int from jsonb_array_elements(public.my_notifications()->'items') i
  where i->>'kind'='confirmed'),1,'자동 확정 제외');
insert into test_results select ok(public.my_notifications()::text not like '%개인 사유%','사유 비공개');
insert into test_results select ok(not public.see_notifications(mid,statement_timestamp()),'남의 읽음 변경 거절') from actors where n=2;
insert into test_results select ok(not public.see_notifications(mid,now()+interval '1 day'),'미래 시각 거절') from actors where n=3;
insert into test_results select ok(public.see_notifications(mid,statement_timestamp()),'확인한 알림 표시') from actors where n=3;
select public.see_notifications(mid,now()-interval '1 day') from actors where n=3;
insert into test_results select ok(not exists(select 1 from jsonb_array_elements(public.my_notifications()->'items') i
  where (i->>'unread')::boolean),'다른 탭이 예전 시각으로 되돌리지 않음');
select pg_temp.login_as(1);
insert into test_results select ok((public.my_notifications()->'items'->0->>'unread')::boolean,'대표 계정과 읽음 분리');
select pg_temp.login_as(5);
insert into test_results select is(public.my_notifications()->'items','[]'::jsonb,'다른 회사 격리');
select pg_temp.login_as(7);
insert into test_results select is(public.my_notifications()->'items','[]'::jsonb,'개인 공간 격리');
reset role;
insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
