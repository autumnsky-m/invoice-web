-- 실제 데이터와 섞이지 않도록 무작위 시험 계정과 세션만 만들고 전부 되돌린다.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
create temporary table test_results (line text);
grant insert on test_results to anon, authenticated, service_role;
create temporary table actors as
select n, gen_random_uuid() as uid, gen_random_uuid() as sid, gen_random_uuid() as mid,
  gen_random_uuid() as factor
from generate_series(1,9) n;
grant select on actors to authenticated;
insert into auth.users (id,email,email_confirmed_at,is_anonymous)
  select uid,uid::text || '@example.invalid',now(),false from actors;
insert into auth.identities (user_id,provider,provider_id,identity_data)
  select uid, 'google',uid::text,jsonb_build_object('sub',uid::text) from actors where n<>9;
insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
  select factor,uid,'totp','verified',now(),now() from actors where n in (1,2);
insert into auth.sessions (id,user_id,aal,factor_id)
  select sid,uid,(case when n in (1,2) then 'aal2' else 'aal1' end)::auth.aal_level,
    case when n in (1,2) then factor end from actors;

-- 1 대표, 2 관리자, 3~4 승인, 5~6 대기, 7 중지, 8 미신청, 9 Google 연결 없음
insert into public.profiles(id,user_id,signup_name,display_name,role,status)
  select mid,uid,'신청'||n,'테스트'||n,
    case n when 1 then 'owner' when 2 then 'admin' else 'member' end,
    case when n in (5,6) then 'pending' when n=7 then 'suspended' else 'approved' end
  from actors where n<8;
create function pg_temp.login_as(actor integer,level text default 'aal1')
returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub',uid,'session_id',sid,
    'role','authenticated','aal',level,'amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,true) from actors where n=actor
$$;

grant execute on function pg_temp.login_as(integer,text) to authenticated;
-- 가입은 초대 링크로만 합니다. 대표의 회사에 시험용 링크를 둡니다.
insert into private.invites(company_id,token,expires_at)
  select company_id,repeat('a',48),now()+interval '1 hour' from public.profiles
  where id=(select mid from actors where n=1)
  on conflict (company_id) do update set token=excluded.token,expires_at=excluded.expires_at;
select plan(96);
set local role anon;
insert into test_results select throws_ok('select id from public.profiles','42501',null,'비로그인 회원 조회 차단');
insert into test_results select throws_ok('select public.join_with_invite(repeat(''a'',48),''신청'')','42501',null,'비로그인 신청 차단');
set local role authenticated;
select pg_temp.login_as(3);
select set_config('request.jwt.claims',jsonb_set(auth.jwt(),'{amr}','[{"method":"password"}]')::text,true);
insert into test_results select throws_ok('select public.my_membership()','42501',null,'Google 계정이어도 비밀번호 세션은 차단');
select pg_temp.login_as(9);
insert into test_results select throws_ok('select public.join_with_invite(repeat(''a'',48),''미연결'')','42501',null,'Google 미연결 차단');
select pg_temp.login_as(8);
insert into test_results select is(public.my_membership(),null::jsonb,'미신청');
insert into test_results select is(public.join_with_invite(repeat('a',48),' 신청자 '),'{"status":"pending"}'::jsonb,'신청은 승인 대기');
insert into test_results select is(public.join_with_invite(repeat('a',48),'중복'),'{"status":"pending"}'::jsonb,'재신청 불변');
insert into test_results select is((select count(*) from public.team_members()),0::bigint,'승인 전에 팀원 차단');
insert into test_results select throws_ok('update public.profiles set role=''owner''','42501',null,'역할 직접 수정 차단');
select pg_temp.login_as(3);
insert into test_results select is((select count(*) from public.profiles),0::bigint,'일반 회원의 원본 회원 정보 접근 차단');
insert into test_results select is((select count(*) from public.member_events),0::bigint,'일반 회원 이력 차단');
insert into test_results select is((select count(*) from public.team_members() where is_self),1::bigint,'팀원 본인 구분');
insert into test_results select is((select count(*) from public.team_members() where name like '테스트%'),4::bigint,'승인 팀원만 표시');
select pg_temp.login_as(2,'aal2');
insert into test_results select is((select count(*) from public.member_directory()),0::bigint,'관리자도 회원 상세 조회 불가');
insert into test_results select throws_ok($q$select public.review_membership((select mid from actors where n=5),'approve')$q$,'42501',null,'일반 관리자 승인 차단');
select pg_temp.login_as(1);
insert into test_results select throws_ok($q$select public.review_membership((select mid from actors where n=5),'approve')$q$,'42501',null,'대표 1단계 승인 차단');
insert into test_results select is((select count(*) from public.member_events),0::bigint,'대표 1단계 이력 차단');
select pg_temp.login_as(1,'aal2');
insert into test_results select is((select count(*) from public.member_directory() where name='신청자'),1::bigint,'중복 신청 한 번만 생성');
insert into test_results select throws_ok($q$select public.review_membership((select mid from actors where n=2),'suspend')$q$,'22023',null,'관리자 중지 금지');
insert into test_results select throws_ok($q$select public.review_membership((select mid from actors where n=1),'suspend')$q$,'22023',null,'본인 중지 금지');
insert into test_results select is(public.review_membership((select mid from actors where n=5),'approve'),'approved','승인 성공');
insert into test_results select is(public.review_membership((select mid from actors where n=6),'reject'),'rejected','거절 성공');
insert into test_results select is(public.review_membership((select mid from actors where n=5),'suspend'),'suspended','중지 성공');
select pg_temp.login_as(5);
insert into test_results select is(public.my_membership(),'{"status":"suspended"}'::jsonb,'중지 상태만 표시');
select pg_temp.login_as(1,'aal2');
insert into test_results select is(public.review_membership((select mid from actors where n=5),'reactivate'),'approved','재활성화');
insert into test_results select is((select count(*) from public.member_events where member_id=(select mid from actors where n=5)),3::bigint,'처리 이력 보존');
insert into test_results select is((select purge_at-rejected_at from public.profiles where id=(select mid from actors where n=6)),interval '720 hours','거절 후 720시간');
select pg_temp.login_as(6);
insert into test_results select is(public.my_membership(),'{"status":"rejected"}'::jsonb,'거절 상태만 표시');
reset role;
insert into test_results select throws_ok($q$update public.profiles set role='owner' where id=(select mid from actors where n=3)$q$,'23505',null,'대표 중복 불가');
update auth.sessions set not_after=now()-interval '1 hour' where id=(select sid from actors where n=1);
set local role authenticated;
select pg_temp.login_as(1,'aal2');
insert into test_results select is((select count(*) from public.member_directory()),0::bigint,'만료된 대표 세션 차단');
reset role;
update auth.sessions set not_after=null where id=(select sid from actors where n=1);

-- 견적 표본에는 현재 프로젝트의 실제 고객 정보와 파일을 사용하지 않는다.
create temporary table sample(id uuid, body jsonb, supplier_version bigint, published jsonb, copy_id uuid);
grant select,insert,update on sample to authenticated;
grant select on sample to service_role;
set local role anon;
insert into test_results select throws_ok('select id from public.quotes','42501',null,'비로그인 조회 차단');
insert into test_results select throws_ok('select public.create_quote()','42501',null,'비로그인 생성 차단');
insert into test_results select throws_ok($q$select public.customer_quote('test')$q$,'42501',null,'익명 고객 함수 직접 호출 차단');
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select throws_ok('select * from private.document_number_counters','42501',null,'순번 조회 차단');
insert into test_results select throws_ok('update private.document_number_counters set last_number=1','42501',null,'순번 변경 차단');
insert into test_results select throws_ok('select private.next_document_number(current_date)','42501',null,'순번 함수 직접 실행 차단');
insert into test_results select throws_ok('select share_token from public.quotes','42501',null,'공유 토큰 목록 조회 차단');
insert into test_results select throws_ok('update public.supplier set company_name=''test''','42501',null,'공급자 직접 수정 차단');
insert into test_results select throws_ok('delete from public.quote_items','42501',null,'품목 직접 삭제 차단');
insert into test_results select throws_ok('update public.quotes set status=''published''','42501',null,'직접 발행 차단');
insert into test_results select throws_ok($q$select public.customer_quote('test')$q$,'42501',null,'회원의 고객 함수 직접 호출 차단');
insert into sample(id,body,supplier_version) select public.create_quote(),jsonb_build_object(
  'title',E'  가상\t  행사　갑 ','clientName','시험','venue','','eventPeriod','','paymentTerms','',
  'issueDate','2026-01-01','validDays',7,'managementRate',0.0123,'profitRate',0.1,'roundingUnit',1,'notice','',
  'plans',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name','기본안',
    'items',jsonb_build_array(
      jsonb_build_object('id',gen_random_uuid(),'name','가','category','분류','description','내역1','note','',
        'excluded',false,'quantity',1.25,'days',2,'unitPrice',100),
      jsonb_build_object('id',gen_random_uuid(),'name','가','category','분류','description','내역2','note','',
        'excluded',false,'continuesItem',true,'manualAmount',0),
      jsonb_build_object('id',gen_random_uuid(),'name','나','category','추가','description','','note','',
        'excluded',true,'manualAmount',500)
    )))
),revision from public.supplier;
insert into test_results select is((select count(*) from public.quote_plans where quote_id=(select id from sample)),1::bigint,'새 견적의 첫 안 생성');
insert into test_results select is((select public.save_quote(id,body,1)->>'revision' from sample),'2','일괄 저장 및 버전 증가');
insert into test_results select is((select project_name from public.quotes where id=(select id from sample)),'가상 행사 갑','공백 정규화');
insert into test_results select is((select public.save_quote(id,jsonb_set(body,'{validDays}','9007199254740991'),2)->>'reason' from sample),'invalid','표시할 수 없는 만료일 차단');
insert into test_results select is((select public.save_quote(id,jsonb_set(body,'{title}','""'),2)->>'reason' from sample),'invalid','빈 필수 항목 거절');
insert into test_results select is((select public.save_quote(id,jsonb_set(body,'{plans,0,items,0,quantity}','0.001'),2)->>'reason' from sample),'invalid','수량 정밀도 검사');
insert into test_results select is((select public.save_quote(id,jsonb_set(body,'{plans,0,items,0,unitPrice}','0.1'),2)->>'reason' from sample),'invalid','단가 소수 반올림 방지');
insert into test_results select is((select public.save_quote(id,jsonb_set(body,'{plans,0,items,1,name}','"다"'),2)->>'reason' from sample),'invalid','잘못된 내역 연결 거절');
insert into test_results select is((select public.save_quote(id,jsonb_set(body,'{plans,0,items,0,unitPrice}','9007199254740991'),2)->>'reason' from sample),'invalid','계산 한도 초과 거절');
select pg_temp.login_as(4);
insert into test_results select is((select count(*) from public.quote_items i join public.quote_plans p on p.id=i.plan_id where p.quote_id=(select id from sample)),3::bigint,'다른 승인 회원 조회와 오류 후 보존');
insert into test_results select is((select public.save_quote(id,body,1)->>'reason' from sample),'quote_conflict','오래된 화면 저장 차단');
insert into test_results select is((select public.publish_quote(id,body,1,supplier_version)->>'reason' from sample),'quote_conflict','오래된 화면 발행 차단');
select pg_temp.login_as(1,'aal2');
insert into test_results select is(public.review_membership((select mid from actors where n=4),'suspend'),'suspended','활성 계정 중지');
select pg_temp.login_as(4);
insert into test_results select is((select count(*) from public.quotes),0::bigint,'기존 세션에 즉시 중지 반영');
insert into test_results select throws_ok('select public.set_quote_alias(id,''별칭'') from sample','42501',null,'중지 후 별칭 수정 차단');
select pg_temp.login_as(1,'aal2');
select public.review_membership((select mid from actors where n=4),'reactivate');
select pg_temp.login_as(8);
insert into test_results select is((select count(*) from public.quotes),0::bigint,'대기 중 견적 차단');
insert into test_results select is((select count(*) from public.quote_items),0::bigint,'대기 중 품목 차단');
insert into test_results select throws_ok('select public.create_quote()','42501',null,'대기 중 생성 차단');
select pg_temp.login_as(6);
insert into test_results select is((select count(*) from public.supplier),0::bigint,'거절 회원 공급자 차단');
select pg_temp.login_as(7);
insert into test_results select is((select count(*) from public.quote_plans),0::bigint,'중지 회원 안 차단');
insert into test_results select throws_ok('select public.save_quote(id,body,2) from sample','42501',null,'중지 회원 저장 차단');
reset role;
update public.supplier set company_name='';
update sample set supplier_version=(select revision from public.supplier);
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select is((select public.publish_quote(id,body,2,supplier_version)->>'reason' from sample),'missing_supplier','법인명 필요');
reset role;
update public.supplier set company_name='시험 법인';
update sample set supplier_version=(select revision from public.supplier);
update public.supplier set seal_id=gen_random_uuid();
set local role authenticated;
insert into test_results select is((select public.publish_quote(id,body,2,supplier_version)->>'reason' from sample),'supplier_conflict','도장 변경 후 확인 필요');
update sample set supplier_version=(select revision from public.supplier);
insert into test_results select is((select public.publish_quote(id,jsonb_set(body,'{plans,0,items}','[]'),2,supplier_version)->>'reason' from sample),'invalid','빈 안 발행 차단');
reset role;

-- 순번을 증가시킨 뒤에 오류를 일으켜 본문과 순번을 함께 되돌리는지 확인한다.
create temporary table counter_before as select * from private.document_number_counters;
create function pg_temp.fail_publish() returns trigger language plpgsql as $$
begin
  raise check_violation using message='test_rollback';
end
$$;
create trigger test_rollback after update of status on public.quotes
  for each row when (new.status='published') execute function pg_temp.fail_publish();
set local role authenticated;
insert into test_results select is((select public.publish_quote(id,jsonb_set(body,'{title}','"실패"'),2,supplier_version)->>'reason' from sample),'invalid','발행 도중 실패');
reset role;
drop trigger test_rollback on public.quotes;
insert into test_results select is_empty('select * from private.document_number_counters except select * from counter_before','순번 롤백');
insert into test_results select ok((select q.title=s.body->>'title' and q.revision=2 and q.share_token is null
  from public.quotes q join sample s on q.id=s.id),'본문 및 토큰 롤백');
insert into test_results select is(private.next_document_number(date '2096-02-01'),'S-miles : 20960201_01','최초 순번');
update private.document_number_counters set last_number=99 where issued_on=date '2096-02-01';
insert into test_results select is(private.next_document_number(date '2096-02-01'),'S-miles : 20960201_100','100번째 순번');
set local time zone 'America/Los_Angeles';
set local role authenticated;
update sample set published=public.publish_quote(id,body,2,supplier_version);
insert into test_results select is((select published->>'revision' from sample),'3','발행 성공');
insert into test_results select ok((select published->>'documentNumber' like
  'S-miles : '||to_char(clock_timestamp() at time zone 'Asia/Seoul','YYYYMMDD')||'\_%' from sample),'한국 날짜로 발행');
insert into test_results select ok((select public.published_token(id) ~ '^[0-9a-f]{48}$' from sample),'공유 토큰 형식');
insert into test_results select is((select public.publish_quote(id,body,2,supplier_version)->>'reason' from sample),'quote_conflict','중복 발행 불가');
insert into test_results select is((select public.save_quote(id,body,3)->>'reason' from sample),'quote_conflict','발행 상태 저장 차단');
insert into test_results select ok((select public.set_quote_alias(id,'운영용') from sample),'발행 중 별칭 수정');
insert into test_results select is((select revision from public.quotes where id=(select id from sample)),3::bigint,'별칭은 본문 버전 유지');
update sample set copy_id=public.duplicate_quote(id);
insert into test_results select ok((select status='draft' and alias is null and document_number is null and supplier_snapshot is null
  from public.quotes where id=(select copy_id from sample)),'복제본의 발행 정보 및 별칭 초기화');
reset role;
insert into test_results select throws_ok($q$update public.quotes set title='변경' where id=(select id from sample)$q$,'23514','published_locked','본문 변경 트리거');
insert into test_results select throws_ok('delete from public.quotes where id=(select id from sample)','23514','published_locked','발행본 삭제 트리거');
insert into test_results select throws_ok('delete from public.quote_plans where quote_id=(select id from sample)','23514','published_locked','안 삭제 트리거');
insert into test_results select throws_ok($q$update public.quote_items set note='변경' where plan_id in (select id from public.quote_plans where quote_id=(select id from sample))$q$,'23514','published_locked','품목 변경 트리거');
update public.supplier set company_name='새 시험 법인',seal_id=null;
set local role service_role;
insert into test_results select throws_ok('select id from public.quotes','42501',null,'비밀 키도 테이블 직접 접근 금지');
insert into test_results select is(public.customer_quote('bad'),null::jsonb,'잘못된 토큰');
insert into test_results select is((select public.customer_quote(published->>'shareToken')#>>'{supplierSnapshot,companyName}' from sample),'시험 법인','공급자 사본 유지');
insert into test_results select is((select public.customer_quote(published->>'shareToken')#>>'{plans,0,items,1,manualAmount}' from sample),'0','수동 금액 0원 유지');
insert into test_results select ok((select not (public.customer_quote(published->>'shareToken') ?|
  array['id','alias','shareToken','authorId','projectName','copiedTitle']) from sample),'고객 내부 정보 제외');
set local role authenticated;
select pg_temp.login_as(4);
insert into test_results select is((select public.unpublish_quote(id,3)->>'revision' from sample),'4','타 승인 회원 발행 취소');
set local role service_role;
insert into test_results select is((select public.customer_quote(published->>'shareToken') from sample),null::jsonb,'취소 후 고객 조회 차단');
set local role authenticated;
update sample set supplier_version=(select revision from public.supplier);
insert into test_results select is((select public.publish_quote(id,body,4,supplier_version)->>'documentNumber' from sample),
  (select published->>'documentNumber' from sample),'재발행 번호 보존');
insert into test_results select is((select public.published_token(id) from sample),(select published->>'shareToken' from sample),'재발행 링크 보존');
insert into test_results select is((select supplier_snapshot->>'companyName' from public.quotes where id=(select id from sample)),'새 시험 법인','재발행 시 공급자 갱신');
insert into test_results select is((select public.unpublish_quote(id,3)->>'reason' from sample),'quote_conflict','오래된 화면에서 재발행본 취소 금지');
reset role;
insert into test_results select ok(not exists (
  select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','private') and
    (has_function_privilege('anon',p.oid,'execute') or (n.nspname='public' and p.prosecdef))
),'익명 함수 호출과 공개 권한 상승 함수 없음');
insert into test_results select ok(not exists (
  select from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','private') and c.relkind='r' and
    (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE'))
),'전체 테이블 RLS 적용 및 기본 쓰기 차단');
delete from public.profiles where id=(select mid from actors where n=3);
insert into test_results select ok((select author_id is null and status='published' from public.quotes where id=(select id from sample)),'작성자 삭제 후 발행본 보존');
reset role;
insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
