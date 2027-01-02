-- 가입(회사·초대·개인)과 공간 삭제를 확인합니다. 계정·자료는 새 UUID로 만들고 마지막에 전체를 되돌립니다.
begin;
set local lock_timeout = '2s';
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
create temporary table test_results(line text);
grant insert on test_results to anon, authenticated, service_role;
select plan(66);

-- 1 A대표, 2 A회원, 3 B를 만들 계정, 4 B에 참여할 계정, 5 개인 계정, 6 늦게 온 계정, 7 B 승인 대기, 8 Google 연결 없음
create temporary table actors as
  select n, gen_random_uuid() uid, gen_random_uuid() sid, gen_random_uuid() mid, gen_random_uuid() factor
  from generate_series(1,8) n;
grant select on actors to authenticated;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
  select uid,uid::text || '@example.invalid',now(),false from actors;
insert into auth.identities(user_id,provider,provider_id,identity_data)
  select uid,'google',uid::text,jsonb_build_object('sub',uid::text) from actors where n<>8;
insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
  select factor,uid,'totp','verified',now(),now() from actors where n in (1,3);
insert into auth.sessions(id,user_id,aal,factor_id,created_at)
  select sid,uid,(case when n in (1,3) then 'aal2' else 'aal1' end)::auth.aal_level,
    case when n in (1,3) then factor end,clock_timestamp() from actors;
create function pg_temp.login_as(actor integer,level text default null) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',uid,'session_id',sid,
    'role','authenticated','aal',coalesce(level,case when n in (1,3) then 'aal2' else 'aal1' end),
    'amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,true)
  from actors where n=actor
$$;
grant execute on function pg_temp.login_as(integer,text) to authenticated;

create temporary table ids as select
  (select id from public.companies order by created_at,id limit 1) a, null::uuid b,
  gen_random_uuid() task, null::text invite, null::text old_invite, null::uuid quote_a, null::uuid quote_b,
  null::text link_a, null::text link_b, null::uuid doc, null::text share,
  null::jsonb body, null::jsonb minutes_body;
grant select, update on ids to authenticated;
grant select on ids to service_role;

insert into public.profiles(id,company_id,user_id,signup_name,display_name,role,status)
  select mid,a,uid,'A신청'||n,'A회원'||n,case when n=1 then 'owner' else 'member' end,'approved'
  from actors cross join ids where n in (1,2);
update ids set body=jsonb_build_object('title','검토-행사','clientName','검토-고객','venue','','eventPeriod','',
  'paymentTerms','','issueDate','2027-01-02','validDays',7,'managementRate',0,'profitRate',0,'roundingUnit',1,
  'notice','','plans',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name','기본안','items',
    jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name','가','category','분류','description','',
      'note','','excluded',false,'quantity',1,'days',1,'unitPrice',100))))),
  minutes_body=jsonb_build_object('title','검토-회의','project','','writtenOn','2027-01-02','author','검토',
    'meetingDate','','startTime','','endTime','','location','','agenda','','attendees','[]'::jsonb,'memo','',
    'topics','[]'::jsonb,'tasks',jsonb_build_array(jsonb_build_object('id',task,'content','확인','assignee','',
      'due','','status','pending')),'decisions','[]'::jsonb,'unresolved','[]'::jsonb,'nextAgenda','','remarks','');
create function pg_temp.fresh_body() returns jsonb language sql as $$
  select jsonb_set(jsonb_set(body,'{plans,0,id}',to_jsonb(gen_random_uuid())),
    '{plans,0,items,0,id}',to_jsonb(gen_random_uuid())) from pg_temp.ids
$$;
grant execute on function pg_temp.fresh_body() to authenticated;
create function pg_temp.supplier(p_name text) returns jsonb language sql as $$
  select public.save_supplier(jsonb_build_object('businessNumber','','companyName',p_name,'representative','',
    'address','','businessType','','businessItem','','phone','','fax',''),(select revision from public.supplier))
$$;
grant execute on function pg_temp.supplier(text) to authenticated;
create function pg_temp.blank() returns text language sql as $$
  select (minutes_body||jsonb_build_object('title','','tasks','[]'::jsonb))::text from pg_temp.ids
$$;
grant execute on function pg_temp.blank() to authenticated;
-- 예약 작업·서버처럼 로그인 정보 없이 실행합니다.
create function pg_temp.customer(p_token text) returns jsonb language sql as $$
  select public.customer_quote(p_token)
$$;
grant execute on function pg_temp.customer(text) to service_role;

-- 공간 만들기
set local role anon;
insert into test_results select throws_ok($q$select public.create_workspace('company','x','x')$q$,'42501',null,'비로그인 만들기 차단');
set local role authenticated;
select pg_temp.login_as(8);
insert into test_results select throws_ok($q$select public.create_workspace('company','x','x')$q$,'42501',null,'Google 미연결 차단');
select pg_temp.login_as(3);
insert into test_results select throws_ok($q$select public.create_workspace('team','x','x')$q$,'22023','invalid_name','모르는 종류 거절');
insert into test_results select throws_ok($q$select public.create_workspace('company','  ','x')$q$,'22023','invalid_name','빈 회사명 거절');
insert into test_results select is(public.create_workspace('company',' 검토-새회사 ',' 검토-B대표 ')->>'role','owner','만든 사람이 대표');
insert into test_results select is(public.my_membership()->'company',
  '{"kind":"company","name":"검토-새회사"}'::jsonb,'공간 종류와 이름');
insert into test_results select is(public.create_workspace('company','검토-두번째','x')->'company'->>'name',
  '검토-새회사','계정 하나에 공간 하나');
insert into test_results select is((select count(*) from public.supplier),1::bigint,'자기 공급자 정보만 보임');
reset role;
update ids set b=(select company_id from public.profiles where user_id=(select uid from actors where n=3));
insert into test_results select is((select count(*) from public.companies where name like '검토-%'),1::bigint,'회사는 하나만 생김');
insert into test_results select is((select document_prefix from public.companies where id=ids.b),'','새 회사는 번호 머리말 없음') from ids;

set local role authenticated;
select pg_temp.login_as(5);
insert into test_results select is(public.create_workspace('personal',null,'검토-개인')->'company',
  '{"kind":"personal","name":"검토-개인"}'::jsonb,'개인 공간의 이름은 본인 이름');
insert into test_results select throws_ok('select public.create_invite()','42501',null,'개인 공간은 초대 불가');

-- 초대
select pg_temp.login_as(2);
insert into test_results select throws_ok('select public.create_invite()','42501',null,'일반 회원은 초대 불가');
insert into test_results select throws_ok('select public.invite_state()','42501',null,'일반 회원은 링크 조회 불가');
select pg_temp.login_as(3);
select pg_temp.login_as(3,'aal1');
insert into test_results select throws_ok('select public.create_invite()','42501',null,'2단계 인증 없이는 초대 불가');
select pg_temp.login_as(3);
update ids set old_invite=public.create_invite()->>'token';
update ids set invite=public.create_invite()->>'token';
insert into test_results select ok(invite ~ '^[0-9a-f]{48}$' and invite<>old_invite,'새 링크는 이전과 다름') from ids;
insert into test_results select ok((public.invite_state()->>'expiresAt')::timestamptz
  between now()+interval '167 hours' and now()+interval '169 hours','7일 동안 유효');
select pg_temp.login_as(1);
insert into test_results select is(public.invite_state(),null::jsonb,'다른 회사의 링크는 안 보임');
select pg_temp.login_as(4);
insert into test_results select is(public.invite_preview(invite),'검토-새회사','신청자에게 회사 이름') from ids;
insert into test_results select is(public.invite_preview(old_invite),null,'이전 링크는 꺼짐') from ids;
insert into test_results select throws_ok(format('select public.join_with_invite(%L,''x'')',old_invite),
  '22023','invalid_invite','꺼진 링크로 참여 불가') from ids;
insert into test_results select throws_ok($q$select public.join_with_invite(repeat('0',48),'x')$q$,
  '22023','invalid_invite','모르는 링크로 참여 불가');
insert into test_results select is(public.join_with_invite(invite,'검토-B회원'),'{"status":"pending"}'::jsonb,'참여는 승인 대기') from ids;
insert into test_results select is((select count(*) from public.team_members()),0::bigint,'승인 전에는 팀원 차단');
select pg_temp.login_as(7);
insert into test_results select is(public.join_with_invite(invite,'검토-B대기')->>'status','pending','링크는 여러 명이 사용') from ids;
reset role;
update actors set mid=(select id from public.profiles p where p.user_id=actors.uid) where n in (3,4,5,7);
insert into test_results select is((select count(*) from public.member_events where company_id=ids.b and action='apply'),
  2::bigint,'참여 신청 이력은 그 회사에') from ids;
set local role authenticated;
select pg_temp.login_as(1);
insert into test_results select throws_ok(format('select public.review_membership(%L,''approve'')',
  (select mid from actors where n=4)),'22023',null,'다른 회사 대표는 승인 불가');
select pg_temp.login_as(3);
insert into test_results select is(public.review_membership((select mid from actors where n=4),'approve'),'approved','B 대표가 승인');
reset role;
update private.invites set expires_at=clock_timestamp()-interval '1 second' where company_id=(select b from ids);
set local role authenticated;
select pg_temp.login_as(6);
insert into test_results select throws_ok(format('select public.join_with_invite(%L,''x'')',invite),
  '22023','invalid_invite','만료된 링크 거절') from ids;
select pg_temp.login_as(3);
insert into test_results select is(public.invite_state(),null::jsonb,'만료된 링크는 표시 안 함');
update ids set invite=public.create_invite()->>'token';
select public.revoke_invite();
select pg_temp.login_as(6);
insert into test_results select is(public.invite_preview(invite),null,'끈 링크 거절') from ids;

-- 두 회사의 자료: 발행 견적과 공유 회의록
reset role;
insert into private.rechecks(session_id,member_id,confirmed_at)
  select sid,mid,clock_timestamp() from actors where n=1;
set local role authenticated;
select pg_temp.login_as(1);
select pg_temp.supplier('검토-A상사');
update ids set quote_a=public.create_quote();
select public.save_quote(quote_a,pg_temp.fresh_body(),1) from ids;
insert into test_results select is(public.publish_quote(quote_a,pg_temp.fresh_body(),2,
  (select revision from public.supplier))->>'ok','true','A 견적 발행') from ids;
update ids set link_a=public.editor_quote(quote_a)->>'shareToken';
select pg_temp.login_as(3);
select public.create_invite();
update ids set invite=public.invite_state()->>'token';
select pg_temp.supplier('검토-B상사');
update ids set quote_b=public.create_quote();
select public.save_quote(quote_b,pg_temp.fresh_body(),1) from ids;
insert into test_results select is(public.publish_quote(quote_b,pg_temp.fresh_body(),2,
  (select revision from public.supplier))->>'ok','true','B 견적 발행') from ids;
update ids set link_b=public.editor_quote(quote_b)->>'shareToken';
select public.create_folder('검토-B폴더');
update ids set doc=public.open_new_minutes('{}',pg_temp.blank());
select public.save_minutes(doc,minutes_body::text,1) from ids;
select public.share_minutes(doc,minutes_body::text,2) from ids;
reset role;
update ids set share=(select token from public.minutes_shares s where s.minutes_id=ids.doc);
set local role service_role;
insert into test_results select ok(pg_temp.customer(link_b) is not null and public.shared_minutes(share) is not null,
  '삭제 전 B의 고객 링크가 열림') from ids;

-- 삭제 요청
set local role authenticated;
select pg_temp.login_as(4);
insert into test_results select throws_ok($q$select public.close_company('검토-새회사')$q$,'42501',null,'일반 회원은 삭제 불가');
select pg_temp.login_as(3);
insert into test_results select is(public.close_company('검토-새회사'),'recheck','본인 확인 전에는 삭제 불가');
reset role;
insert into private.rechecks(session_id,member_id,confirmed_at)
  select sid,mid,clock_timestamp() from actors where n=3;
set local role authenticated;
select pg_temp.login_as(3,'aal1');
insert into test_results select is(public.close_company('검토-새회사'),'mfa','회사 삭제는 2단계 인증 필요');
select pg_temp.login_as(3);
insert into test_results select is(public.close_company('다른 이름'),'name','회사명이 다르면 삭제 안 함');
insert into test_results select is(public.close_company('검토-새회사'),'ok','대표가 회사 삭제 요청');
insert into test_results select is(public.my_membership()->>'status','closed','대표는 삭제 예정 상태');
insert into test_results select ok((public.my_membership()->>'purgeAt')::timestamptz
  between now()+interval '719 hours' and now()+interval '721 hours','30일 뒤 삭제');
insert into test_results select is((select count(*) from public.list_quote_rows()),0::bigint,'삭제 예정이면 목록이 빔');
insert into test_results select throws_ok('select public.create_quote()','42501',null,'삭제 예정이면 저장 차단');
insert into test_results select is((select count(*) from public.supplier),0::bigint,'삭제 예정이면 표 조회도 없음');
insert into test_results select is((select count(*) from public.member_directory()),0::bigint,'관리자 명단도 차단');
insert into test_results select throws_ok($q$select public.save_profile('바꿈','{}'::jsonb)$q$,'42501',null,'삭제 예정이면 프로필 저장 차단');
set local role service_role;
insert into test_results select ok(pg_temp.customer(link_b) is null and public.shared_minutes(share) is null
  and public.quote_pdf_wait(link_b)=-1 and public.shared_minutes_pdf_wait(share)=-1,'B의 고객 링크가 멈춤') from ids;
insert into test_results select ok(pg_temp.customer(link_a) is not null,'A의 고객 링크는 그대로') from ids;
reset role;
insert into test_results select ok(not exists(select from public.profiles where user_id=(select uid from actors where n=7))
  and not exists(select from private.invites where company_id=ids.b),'대기 신청과 초대 링크는 바로 제거') from ids;

-- 취소와 구성원 탈퇴
set local role authenticated;
select pg_temp.login_as(4);
insert into test_results select is(public.my_membership()->>'status','closed','구성원도 삭제 예정 안내');
insert into test_results select is(public.restore_company(),'stale','구성원은 취소 불가');
select pg_temp.login_as(3);
insert into test_results select is(public.leave_closed_company(),'stale','대표는 탈퇴 대신 취소');
insert into test_results select is(public.restore_company(),'ok','대표가 삭제 취소');
insert into test_results select is(public.my_membership()->>'status','approved','다시 이용');
set local role service_role;
insert into test_results select ok(pg_temp.customer(link_b) is not null,'고객 링크 복구') from ids;
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select is(public.close_company('검토-새회사'),'ok','다시 삭제 요청');
select pg_temp.login_as(4);
insert into test_results select is(public.leave_closed_company(),'ok','구성원은 기다리지 않고 탈퇴');
insert into test_results select throws_ok('select public.my_membership()','42501',null,'탈퇴한 로그인은 끊김');

-- 30일 뒤 영구 삭제
reset role;
update public.companies set closed_at=clock_timestamp()-interval '721 hours',
  purge_at=clock_timestamp()-interval '1 hour' where id=(select b from ids);
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select is(public.restore_company(),'stale','기한이 지나면 취소 불가');
reset role;
create temporary table before_a as select
  (select count(*) from public.quotes where company_id=ids.a) quotes,
  (select count(*) from public.profiles where company_id=ids.a) profiles from ids;
select private.expire_members();
insert into test_results select ok(
  not exists(select from public.quotes where company_id=ids.b)
  and not exists(select from public.minutes where company_id=ids.b)
  and not exists(select from public.supplier where company_id=ids.b)
  and not exists(select from public.project_folders where company_id=ids.b)
  and not exists(select from public.profiles where company_id=ids.b)
  and not exists(select from public.member_events where company_id=ids.b)
  and not exists(select from private.document_number_counters where company_id=ids.b),
  'B의 자료가 모두 삭제됨') from ids;
insert into test_results select ok(name='삭제된 공간' and purged_at is not null,'회사 기록은 이름 없이 남음')
  from public.companies where id=(select b from ids);
insert into test_results select ok(exists(select from private.member_cleanup where user_id=(select uid from actors where n=3)),
  '로그인 계정은 삭제 대기열에');
insert into test_results select ok(
  (select count(*) from public.quotes where company_id=ids.a)=before_a.quotes
  and (select count(*) from public.profiles where company_id=ids.a)=before_a.profiles,'A의 자료는 그대로') from ids, before_a;

-- 개인 계정 삭제는 2단계 인증 없이 본인 확인만 받습니다.
insert into private.rechecks(session_id,member_id,confirmed_at)
  select sid,mid,clock_timestamp() from actors where n=5;
set local role authenticated;
select pg_temp.login_as(5);
insert into test_results select is(public.close_company('검토-개인'),'ok','개인 계정 삭제');
insert into test_results select is(public.my_membership()->'company'->>'kind','personal','개인도 30일 안에 취소 가능');

reset role;
-- 새 업무 표를 영구 삭제에서 빠뜨리지 않았는지 확인합니다. 이미지 버전 기록은 파일 정리에 필요해 남깁니다.
insert into test_results select is((select coalesce(array_agg(c.table_schema||'.'||c.table_name order by 1),'{}')
  from information_schema.columns c join information_schema.tables t
    on t.table_schema=c.table_schema and t.table_name=c.table_name and t.table_type='BASE TABLE'
  where c.column_name='company_id' and c.table_schema in ('public','private')
    and c.table_name<>'supplier_image_versions'
    and position('delete from '||c.table_schema||'.'||c.table_name in
      (select prosrc from pg_proc where oid='private.purge_companies()'::regprocedure))=0),
  '{}'::text[],'공간 표는 모두 영구 삭제 대상');
insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
