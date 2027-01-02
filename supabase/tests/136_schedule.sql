-- 일정·휴일의 권한, 버전 충돌, 공간 격리를 확인합니다. 계정·자료는 새 UUID로 만들고 마지막에 전체를 되돌립니다.
begin;
set local lock_timeout = '2s';
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
create temporary table test_results(line text);
grant insert on test_results to anon, authenticated;
select plan(43);

-- 1 A대표, 2 A관리자, 3 A작성자, 4 A다른 회원, 5 B대표, 6 A 승인 대기, 7 A 탈퇴할 회원
create temporary table actors as
  select n, gen_random_uuid() uid, gen_random_uuid() sid, gen_random_uuid() mid, gen_random_uuid() factor
  from generate_series(1,7) n;
grant select on actors to authenticated;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
  select uid,uid::text || '@example.invalid',now(),false from actors;
insert into auth.identities(user_id,provider,provider_id,identity_data)
  select uid,'google',uid::text,jsonb_build_object('sub',uid::text) from actors;
insert into auth.sessions(id,user_id,created_at) select sid,uid,clock_timestamp() from actors;
create function pg_temp.login_as(actor integer) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',uid,'session_id',sid,
    'role','authenticated','aal','aal1','amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,true)
  from actors where n=actor
$$;

create temporary table ids as select
  (select id from public.companies order by created_at,id limit 1) a, gen_random_uuid() b,
  gen_random_uuid() event, gen_random_uuid() multi, gen_random_uuid() other;
grant select on ids to authenticated;
insert into public.companies(id,name) select b,'검토-B' from ids;
insert into public.profiles(id,company_id,user_id,signup_name,display_name,role,status)
  select mid,case when n=5 then b else a end,uid,'검토'||n,'검토'||n,
    case when n in (1,5) then 'owner' when n=2 then 'admin' else 'member' end,
    case when n=6 then 'pending' else 'approved' end
  from actors cross join ids;

create function pg_temp.member(actor integer) returns uuid language sql as $$
  select mid from actors where n=actor
$$;
create function pg_temp.body(changes jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('kind','meeting','title','검토 회의','startsOn','2027-03-02',
    'endsOn','2027-03-02','startsAt','10:00','endsAt','11:00','place','회의실','memo','',
    'attendeeIds',jsonb_build_array(pg_temp.member(4))) || changes
$$;
create function pg_temp.save(event uuid,changes jsonb,revision bigint) returns text language sql as $$
  select coalesce(r->>'reason','ok:'||(r->>'revision'))
  from (select public.save_event(event,pg_temp.body(changes),revision) r) x
$$;
create function pg_temp.events() returns jsonb language sql as $$
  select public.list_schedule('2027-01-01','2027-12-31')->'events'
$$;
grant execute on function pg_temp.login_as(integer),pg_temp.member(integer),pg_temp.body(jsonb),
  pg_temp.save(uuid,jsonb,bigint),pg_temp.events() to authenticated;

set local role authenticated;

-- 만들기와 다시 보내기
select pg_temp.login_as(3);
insert into test_results select is(pg_temp.save(event,'{}',0),'ok:1','회원이 일정을 만듦') from ids;
insert into test_results select is(pg_temp.save(event,'{}',0),'ok:1','같은 내용으로 다시 보내면 성공') from ids;
insert into test_results select is(pg_temp.save(event,'{"title":"다른 제목"}',0),'conflict',
  '같은 ID에 다른 내용을 새로 만들 수 없음') from ids;
insert into test_results select is(jsonb_array_length(pg_temp.events()),1,'한 건만 저장됨');
insert into test_results select ok((e->>'canEdit')::boolean and (e->>'mine')::boolean
    and e->>'startsAt'='10:00' and e->>'endsAt'='11:00' and e->>'createdBy'='검토3'
    and e->'attendees'->0->>'name'='검토4','만든 사람에게 보이는 값')
  from (select pg_temp.events()->0 e) x;

-- 권한
select pg_temp.login_as(4);
insert into test_results select ok(not (e->>'canEdit')::boolean and (e->>'mine')::boolean,
  '참석자는 보기만 하고 내 일정에 보임') from (select pg_temp.events()->0 e) x;
insert into test_results select is(pg_temp.save(event,'{"title":"몰래"}',1),'forbidden','다른 회원은 못 고침') from ids;
insert into test_results select is(public.delete_event(event,1)->>'reason','forbidden','다른 회원은 못 지움') from ids;
select pg_temp.login_as(2);
insert into test_results select ok((e->>'canEdit')::boolean and not (e->>'mine')::boolean,
  '관리자는 고칠 수 있고 내 일정은 아님') from (select pg_temp.events()->0 e) x;

-- 버전 충돌
select pg_temp.login_as(3);
insert into test_results select is(pg_temp.save(event,'{"title":"작성자 수정"}',1),'ok:2','만든 사람이 고침') from ids;
select pg_temp.login_as(2);
insert into test_results select is(pg_temp.save(event,'{"title":"늦은 수정"}',1),'conflict','먼저 고친 내용이 있으면 충돌') from ids;
insert into test_results select is(pg_temp.events()->0->>'title','작성자 수정','충돌한 내용은 저장되지 않음');
insert into test_results select is(public.delete_event(event,1)->>'reason','conflict','옛 버전으로는 못 지움') from ids;
insert into test_results select is(pg_temp.save(event,'{"title":"관리자 수정","startsAt":null,"endsAt":null}',2),
  'ok:3','관리자가 고치고 시각을 비움') from ids;

-- 입력 검사
select pg_temp.login_as(3);
insert into test_results select is((select array_agg(pg_temp.save(gen_random_uuid(),changes,0) order by n)
  from (values
    (1,'{"title":"  "}'::jsonb),(2,jsonb_build_object('title',repeat('가',101))),
    (3,'{"startsOn":"2027-02-30"}'),(4,'{"endsOn":"2027-03-01"}'),(5,'{"startsAt":null}'),
    (6,'{"startsAt":"24:00"}'),(7,'{"endsAt":"09:00"}'),(8,'{"kind":"party"}'),
    (9,'{"endsOn":"2028-04-01"}'),(10,'{"attendeeIds":"없음"}'),(11,'{"attendeeIds":["x"]}'),
    (12,jsonb_build_object('attendeeIds',jsonb_build_array(gen_random_uuid()))),
    (13,jsonb_build_object('attendeeIds',jsonb_build_array(pg_temp.member(5)))),
    (14,jsonb_build_object('attendeeIds',jsonb_build_array(pg_temp.member(6)))),
    (15,jsonb_build_object('memo',repeat('가',2001))),(16,'{"title":{"a":1}}'),(17,'{"memo":[1]}')
  ) as cases(n,changes)),array_fill('invalid'::text,array[17]),'잘못된 입력은 모두 거절');
insert into test_results select is(pg_temp.save(null,'{}',0),'invalid','ID 없는 저장 거절');
insert into test_results select is(jsonb_array_length(pg_temp.events()),1,'거절한 입력은 남지 않음');

-- 다른 공간
select pg_temp.login_as(5);
insert into test_results select is(pg_temp.events(),'[]'::jsonb,'B에는 A의 일정이 안 보임');
insert into test_results select is(pg_temp.save(event,'{"attendeeIds":[]}',0),'conflict','B가 A의 ID로 만들 수 없음') from ids;
insert into test_results select is(pg_temp.save(event,'{"attendeeIds":[]}',3),'not_found','B가 A의 일정을 못 고침') from ids;
insert into test_results select is(public.delete_event(event,3)->>'reason','not_found','B가 A의 일정을 못 지움') from ids;
insert into test_results select is((select array_agg(name) from public.company_members()),array['검토5'],
  'B의 구성원 목록에는 B만');
select pg_temp.login_as(3);
insert into test_results select ok(array['검토2','검토3','검토4','검토7']<@array_agg(name)
    and not array['검토5','검토6']&&array_agg(name),'구성원 목록은 이 공간의 승인 회원만')
  from public.company_members();

-- 승인 전 회원과 직접 접근
select pg_temp.login_as(6);
insert into test_results select throws_ok($$select pg_temp.events()$$,'42501',null,'승인 대기는 못 읽음');
insert into test_results select throws_ok($$select public.save_event(gen_random_uuid(),pg_temp.body(),0)$$,
  '42501',null,'승인 대기는 못 씀');
select pg_temp.login_as(3);
insert into test_results select throws_ok($$select * from public.events$$,'42501',null,'표를 직접 읽지 못함');
insert into test_results select throws_ok($$select public.list_schedule('2027-01-01','2028-12-31')$$,
  '22023',null,'너무 긴 기간 거절');
insert into test_results select throws_ok($$select public.list_schedule('infinity','infinity')$$,
  '22023',null,'끝없는 날짜 거절');
set local role anon;
insert into test_results select throws_ok($$select public.list_schedule('2027-01-01','2027-01-31')$$,
  '42501',null,'로그인 없이 못 읽음');
reset role;

-- 휴일
insert into public.holidays(company_id,day,name) select a,'2027-04-01','창립기념일' from ids;
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select is((select array[count(*) filter (where not (h->>'company')::boolean),
    count(*) filter (where (h->>'company')::boolean)]
  from jsonb_array_elements(public.list_schedule('2027-01-01','2027-12-31')->'holidays') h),
  array[24,1]::bigint[],'법정 공휴일 24일과 회사 휴일');
select pg_temp.login_as(5);
insert into test_results select is(jsonb_array_length(
  public.list_schedule('2027-01-01','2027-12-31')->'holidays'),24,'B에는 A의 회사 휴일이 없음');

-- 여러 날 일정은 기간이 겹치면 보임
select pg_temp.login_as(3);
insert into test_results select is(pg_temp.save(multi,
    jsonb_build_object('startsOn','2027-03-30','endsOn','2027-04-02','startsAt',null,'endsAt',null,
      'attendeeIds',jsonb_build_array(pg_temp.member(7))),0),'ok:1','여러 날 일정') from ids;
insert into test_results select is(jsonb_array_length(
  public.list_schedule('2027-04-01','2027-04-30')->'events'),1,'기간에 걸친 일정이 보임');

-- 탈퇴한 참석자와 지워진 작성자
reset role;
select private.retire_member(p,null,'withdraw',clock_timestamp()) from public.profiles p
  where p.id=pg_temp.member(7);
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select is(pg_temp.save(multi,
    jsonb_build_object('startsOn','2027-03-30','endsOn','2027-04-02','startsAt',null,'endsAt',null,
      'attendeeIds',jsonb_build_array(pg_temp.member(7))),1),'ok:2','탈퇴한 참석자를 두고 고칠 수 있음') from ids;
insert into test_results select is(public.list_schedule('2027-04-01','2027-04-30')->'events'->0->'attendees'->0->>'name',
  '탈퇴한 회원','탈퇴한 참석자의 이름은 남지 않음');
reset role;
select private.retire_member(p,null,'purge',clock_timestamp()) from public.profiles p
  where p.id=pg_temp.member(7);
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select is((select e->>'revision' from jsonb_array_elements(pg_temp.events()) e
    where e->>'id'=ids.multi::text),'3','영구 삭제한 참석자가 있던 일정은 버전이 올라감') from ids;
reset role;
select private.retire_member(p,null,'purge',clock_timestamp()) from public.profiles p
  where p.id=pg_temp.member(3);
set local role authenticated;
select pg_temp.login_as(4);
insert into test_results select is(public.delete_event(multi,2)->>'reason','forbidden',
  '작성자가 지워진 일정도 일반 회원은 못 지움') from ids;
select pg_temp.login_as(1);
insert into test_results select is(public.delete_event(multi,3)->>'ok','true','대표가 지움') from ids;

-- 이용 중지 회원과 삭제 예정 공간
reset role;
update public.profiles set status='suspended' where id=pg_temp.member(4);
set local role authenticated;
select pg_temp.login_as(4);
insert into test_results select throws_ok($$select pg_temp.events()$$,'42501',null,'이용 중지 회원은 못 읽음');
insert into test_results select is((select count(*)::int from public.company_members()),0,
  '이용 중지 회원에게는 구성원 목록이 없음');
reset role;
update public.profiles set status='approved' where id=pg_temp.member(4);
update public.companies set closed_at=clock_timestamp(),purge_at=clock_timestamp()+interval '30 days'
  where id=(select a from ids);
set local role authenticated;
select pg_temp.login_as(4);
insert into test_results select throws_ok($$select pg_temp.events()$$,'42501',null,'삭제 예정 공간은 못 읽음');
insert into test_results select throws_ok(format('select public.delete_event(%L,3)',event),'42501',null,
  '삭제 예정 공간은 못 지움') from ids;
reset role;
update public.companies set closed_at=null,purge_at=null where id=(select a from ids);

-- 공간 영구 삭제
reset role;
insert into public.events(id,company_id,kind,title,starts_on,ends_on) select other,b,'event','B 행사',
  '2027-05-10','2027-05-10' from ids;
insert into public.holidays(company_id,day,name) select b,'2027-05-11','B 휴일' from ids;
update public.companies set closed_at=clock_timestamp()-interval '31 days',
  purge_at=clock_timestamp()-interval '1 day' where id=(select b from ids);
select private.purge_companies();
insert into test_results select ok(
  not exists(select from public.events where company_id=ids.b)
  and not exists(select from public.holidays where company_id=ids.b)
  and exists(select from public.events where id=ids.event)
  and (select count(*) from public.holidays where company_id is null
    and day between '2027-01-01' and '2027-12-31')=24,
  '삭제한 공간의 일정·휴일만 지움') from ids;

insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
