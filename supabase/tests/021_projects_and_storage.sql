-- 승인 회원 두 명과 승인 대기·이용 중지 사용자를 임시로 구성한다. 파일과 실제 계정은 만들지 않는다.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
create temporary table test_results(line text);
grant insert on test_results to anon, authenticated, service_role;
create temporary table actors as
  select n,gen_random_uuid() as uid,gen_random_uuid() as sid from generate_series(1,4) n;
grant select on actors to authenticated;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
  select uid,uid::text||'@example.invalid',now(),false from actors;
insert into auth.identities(user_id,provider,provider_id,identity_data)
  select uid,'google',uid::text,jsonb_build_object('sub',uid::text) from actors;
insert into auth.sessions(id,user_id,aal) select sid,uid,'aal1' from actors;
insert into public.profiles(user_id,signup_name,display_name,status)
  select uid,'가상'||n,'시험'||n,case n when 3 then 'pending' when 4 then 'suspended' else 'approved' end
  from actors;
create function pg_temp.login_as(actor integer) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',uid,'session_id',sid,
    'role','authenticated','aal','aal1','amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,true)
    from actors where n=actor
$$;
grant execute on function pg_temp.login_as(integer) to authenticated;
create temporary table sample as select
  gen_random_uuid() as a,gen_random_uuid() as b,gen_random_uuid() as c,
  null::uuid as batch,null::uuid as original_version,null::uuid as replacement,
  null::timestamptz as moved_at,null::jsonb as publication,
  jsonb_build_object('companyName','가상 법인','businessNumber','01-2','phone','',
    'fax','','businessType','','businessItem','','representative','','address','') as fields,
  jsonb_build_object('title','  행사　  하나  ','clientName','가상 광고주','issueDate','2026-01-01',
    'venue','','paymentTerms','','eventPeriod','','notice','','managementRate',0,'profitRate',0,
    'validDays',7,'roundingUnit',1,'plans',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),
      'name','시험안','items',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'category','나',
        'name','항목','description','','note','','excluded',false,'manualAmount',10))))) as body;
grant select,update on sample to authenticated;
grant select on sample to service_role;
select plan(90);
insert into test_results select is((select count(*) from cron.job where jobname='invoice-trash-expiry'
  and active and schedule='0 * * * *' and command='select private.expire_trash()'),1::bigint,'매시간 한 번 예약');
insert into test_results select is(private.next_document_number(
  (timestamptz '2026-12-31 14:59:59+00' at time zone 'Asia/Seoul')::date),
  'S-miles : 20261231_01','한국 시간 연말 자정 직전 번호');
insert into test_results select is(private.next_document_number(
  (timestamptz '2026-12-31 15:00:00+00' at time zone 'Asia/Seoul')::date),
  'S-miles : 20270101_01','한국 시간 연초 자정에 새 순번');
set local role anon;
insert into test_results select throws_ok('select * from public.project_folders','42501',null,'비로그인 폴더 제한');
insert into test_results select throws_ok('select * from public.list_trash()','42501',null,'비로그인 휴지통 제한');
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select throws_ok($q$select public.create_folder('시험')$q$,'42501',null,'대기 회원 생성 제한');
select pg_temp.login_as(1);
insert into test_results select throws_ok('select private.expire_trash()','42501',null,'일반 회원 만료 작업 제한');
insert into test_results select throws_ok('delete from public.trash_batches','42501',null,'휴지통 직접 삭제 차단');
insert into test_results select is(public.create_folder(E' \t ')->>'reason','failed','빈 폴더명 거부');
insert into test_results select is(public.create_folder(E'  행사 \t  하나 ')->>'name','행사 하나','폴더명 정규화');
insert into test_results select is(public.create_folder('행사 하나')->>'created','false','같은 폴더 중복 생성 방지');
update sample set original_version=(select version from public.project_folders where name='행사 하나'),
  a=public.create_quote(),b=public.create_quote(),c=public.create_quote();
select public.save_quote(a,body,1) from sample;
select public.save_quote(b,jsonb_set(jsonb_set(jsonb_set(body,'{plans,0,id}',to_jsonb(gen_random_uuid())),
  '{plans,0,items,0,id}',to_jsonb(gen_random_uuid())),'{clientName}','"다른 광고주"'),1) from sample;
insert into test_results select is((select count(*) from public.quotes where project_name='행사 하나'),2::bigint,'광고주와 무관하게 묶음');
insert into test_results select is((select public.move_to_trash(jsonb_build_object(
  'kind','folder','name','행사 하나','version',original_version,'quoteIds',array[a]))->>'reason'
  from sample),'stale','확인 후 추가된 견적 감지');
insert into test_results select is((select public.move_to_trash(jsonb_build_object(
  'kind','folder','name','행사 하나','version',original_version,'quoteIds',array[a,a]))->>'reason'
  from sample),'stale','중복 ID로 대체 불가');
insert into test_results select is((select public.move_to_trash(jsonb_build_object(
  'kind','folder','name','행사 하나','version',gen_random_uuid(),'quoteIds',array[a,b]))->>'reason'
  from sample),'stale','재생성 폴더 구분');
update sample set batch=(public.move_to_trash(jsonb_build_object(
  'kind','folder','name','행사 하나','version',original_version,'quoteIds',array[b,a]))->>'batchId')::uuid;
update sample set moved_at=(select deleted_at from public.trash_batches where id=sample.batch);
insert into test_results select is((select count(*) from public.quotes where project_name='행사 하나'),0::bigint,'프로젝트에서 제외');
insert into test_results select is((select count(*) from public.quote_items where id=(select (body#>>'{plans,0,items,0,id}')::uuid from sample)),0::bigint,'하위 품목도 제외');
insert into test_results select is((select public.duplicate_quote(a) from sample),null::uuid,'복제 제한');
insert into test_results select is((select public.save_quote(a,body,3)->>'reason' from sample),'not_found','저장 제한');
insert into test_results select is((select public.publish_quote(a,body,3,1)->>'reason' from sample),'not_found','발행 제한');
insert into test_results select ok((select not public.set_quote_alias(a,'테스트') from sample),'별칭 변경 제한');
insert into test_results select is((select jsonb_array_length(quotes) from public.list_trash()
  where batch_id=(select batch from sample) and actor='시험1'),2,'이동 시점 묶음과 처리자 표시');
insert into test_results select ok((select is_folder from public.trashed_quote((select a from sample))),'직접 열 때 폴더 안내');
select pg_temp.login_as(4);
insert into test_results select is((select count(*) from public.list_trash()),0::bigint,'중지 회원 목록 차단');
insert into test_results select throws_ok($q$select public.restore_trash('{}')$q$,'42501',null,'중지 회원 복원 차단');
select pg_temp.login_as(2);
insert into test_results select is((select public.restore_trash(jsonb_build_object(
  'kind','quote','batchId',batch,'quoteId',c))->>'reason' from sample),'stale','다른 견적 지정 거절');
insert into test_results select is((select public.restore_trash(jsonb_build_object(
  'kind','quote','batchId',batch,'quoteId',a))->>'ok' from sample),'true','다른 승인 회원도 개별 복원');
insert into test_results select is((select revision from public.quotes where id=(select a from sample)),4::bigint,'이동과 복원마다 버전 증가');
insert into test_results select is((select deleted_at from public.trash_batches where id=(select batch from sample)),
  (select moved_at from sample),'부분 복원 후 만료 시각 유지');
insert into test_results select is((select public.purge_trash(jsonb_build_object(
  'kind','batch','batchId',batch,'count',2))->>'reason' from sample),'stale','확인 후 바뀐 개수 감지');
insert into test_results select is((select public.purge_trash(jsonb_build_object(
  'kind','quote','batchId',batch,'quoteId',b))->>'ok' from sample),'true','나머지 한 건 영구 삭제');
insert into test_results select is((select jsonb_array_length(quotes) from public.list_trash()
  where batch_id=(select batch from sample)),0,'직접 만든 빈 폴더 유지');
insert into test_results select is(public.create_folder('행사 하나')->>'created','false','현재 자동 폴더 중복 방지');
update sample set replacement=(public.move_to_trash(jsonb_build_object(
  'kind','folder','name','행사 하나','version',null,'quoteIds',array[a]))->>'batchId')::uuid;
select public.create_folder('행사 하나');
update sample set original_version=(select version from public.project_folders where name='행사 하나');
select public.restore_trash(jsonb_build_object('kind','batch','batchId',batch,'count',0)) from sample;
insert into test_results select is((select version from public.project_folders where name='행사 하나'),
  (select original_version from sample),'빈 폴더 병합 시 새 폴더 버전 보존');
select public.restore_trash(jsonb_build_object('kind','quote','batchId',replacement,'quoteId',a)) from sample;
insert into test_results select is((select count(*) from public.trash_batches where id=(select replacement from sample)),
  0::bigint,'마지막 견적 복원 시 자동 묶음 제거');
insert into test_results select is((select count(*) from public.quotes where project_name='행사 하나'),1::bigint,'동일명 폴더 복원 후 합침');
update sample set batch=(public.move_to_trash(jsonb_build_object('kind','quote','id',c))->>'batchId')::uuid;
select public.restore_trash(jsonb_build_object('kind','batch','batchId',batch,'count',1)) from sample;
insert into test_results select is((select project_name from public.quotes where id=(select c from sample)),'','미분류 복원');
update sample set batch=(public.move_to_trash(jsonb_build_object('kind','quote','id',c))->>'batchId')::uuid;
insert into test_results select is((select public.purge_trash(jsonb_build_object(
  'kind','batch','batchId',batch,'count',0))->>'reason' from sample),'stale','빈 폴더와 개별 견적 구분');
insert into test_results select is((select public.purge_trash(jsonb_build_object(
  'kind','quote','batchId',replacement,'quoteId',a))->>'reason' from sample),'stale','종료한 묶음 요청 재사용 금지');
reset role;
update public.trash_batches set deleted_at=statement_timestamp()-interval '720 hours'+interval '1 second'
  where id=(select batch from sample);
insert into test_results select is(private.expire_trash(),0::bigint,'720시간 직전에는 정리하지 않음');
set local role authenticated;
insert into test_results select is((select count(*) from public.list_trash() where batch_id=(select batch from sample)),1::bigint,'만료 전 조회');
reset role;
update public.trash_batches set deleted_at=statement_timestamp()-interval '720 hours'
  where id=(select batch from sample);
set local role authenticated;
insert into test_results select is((select count(*) from public.trash_batches where id=(select batch from sample)),0::bigint,'720시간부터 RLS 차단');
insert into test_results select is((select count(*) from public.trashed_quote((select c from sample))),0::bigint,'만료 후 복원 안내 차단');
insert into test_results select is((select count(*) from public.list_trash() where batch_id=(select batch from sample)),0::bigint,'예약 작업 전 목록 차단');
insert into test_results select is((select public.restore_trash(jsonb_build_object(
  'kind','batch','batchId',batch,'count',1))->>'reason' from sample),'stale','만료 후 복원 차단');
reset role;
insert into test_results select is(private.expire_trash(),1::bigint,'만료 즉시 일괄 정리');
insert into test_results select is(private.expire_trash(),0::bigint,'반복 정리 안전');
insert into test_results select is((select count(*) from public.quotes where id in (select c from sample union all select b from sample)),0::bigint,'영구 삭제와 자동 삭제');
insert into test_results select is((select count(*) from public.quote_plans where quote_id=(select c from sample)),0::bigint,'삭제 시 하위 안 정리');

-- 저장 공간과 공급자 저장 함수
insert into test_results select is((select count(*) from storage.buckets where id in ('supplier-images','profile-photos')
  and not public and file_size_limit=5242880),2::bigint,'비공개 5MiB 버킷 두 개');
insert into test_results select is((select allowed_mime_types from storage.buckets where id='supplier-images'),
  array['image/png'],'공급자 이미지는 서버가 정규화한 PNG');
insert into test_results select ok((select not ('image/svg+xml'=any(allowed_mime_types)) and 'image/webp'=any(allowed_mime_types)
  from storage.buckets where id='profile-photos'),'프로필 이미지 형식 제한');
insert into test_results select is((select count(*) from pg_policies where schemaname='storage'
  and policyname in ('invoice_private_files','invoice_private_buckets') and permissive='RESTRICTIVE'
  and roles @> array['anon','authenticated']::name[]),2::bigint,'버킷과 객체에 제한 정책 적용');
insert into test_results select ok((select bool_and(relrowsecurity) from pg_class where relnamespace='storage'::regnamespace
  and relname in ('objects','buckets')),'저장소 RLS 적용');
set local role anon;
insert into test_results select is((select count(*) from storage.buckets where id in ('supplier-images','profile-photos')),0::bigint,'비로그인 버킷 조회 차단');
insert into test_results select throws_ok($q$select public.save_supplier('{}',1)$q$,'42501',null,'비로그인 공급자 수정 차단');
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select throws_ok('select public.save_supplier(fields,1) from sample','42501',null,'미승인 공급자 수정 차단');
insert into test_results select is((select count(*) from storage.buckets where id in ('supplier-images','profile-photos')),0::bigint,'미승인 버킷 조회 차단');
select pg_temp.login_as(4);
insert into test_results select throws_ok('select public.save_supplier(fields,1) from sample','42501',null,'중지 회원 공급자 수정 차단');
select pg_temp.login_as(1);
insert into test_results select throws_ok('select * from private.supplier_image_versions','42501',null,'버전 직접 조회 제한');
insert into test_results select throws_ok('select * from public.unused_supplier_images()','42501',null,'사용자 정리 목록 접근 차단');
insert into test_results select is((select public.save_supplier(fields,1)->>'revision' from sample),'2','승인 회원의 공급자 저장');
insert into test_results select is((select public.save_supplier(fields,2)->>'revision' from sample),'2','같은 정보는 버전 유지');
insert into test_results select is((select public.save_supplier(fields,1)->>'reason' from sample),'supplier_conflict','이전 공급자 덮어쓰기 방지');
insert into test_results select is((select public.save_supplier(fields-'fax',2)->>'reason' from sample),'invalid','누락된 칸 거절');
insert into test_results select is((select public.save_supplier(fields||'{"phone":"01a"}',2)->>'reason' from sample),'invalid','숫자와 하이픈만 허용');
insert into test_results select is((select public.save_supplier(fields||'{"companyName":"실패"}',2,
  jsonb_build_object('logo',gen_random_uuid()))->>'reason' from sample),'invalid','없는 이미지 거절');
insert into test_results select is((select company_name from public.supplier),'가상 법인','이미지 오류 후 텍스트 보존');
insert into test_results select is((select public.save_supplier(fields,2,'{"unknown":null}')->>'reason' from sample),'invalid','미지정 이미지 종류 차단');
reset role;
-- 파일 업로드와 무관하게 DB의 버전 보존과 발행본 고정을 시험한다.
update public.supplier set logo_id=gen_random_uuid(),seal_id=gen_random_uuid();
set local role authenticated;
insert into test_results select is((select public.save_supplier(fields||'{"address":"시험 주소"}',3)->>'revision' from sample),'4','이미지를 생략하고 텍스트만 수정');
insert into test_results select ok((select logo_id is not null and seal_id is not null from public.supplier),'이미지 두 개 유지');
insert into test_results select is((select public.publish_quote(a,body,6,3)->>'reason' from sample),'supplier_conflict','공급자 변경 후 발행 차단');
update sample set publication=public.publish_quote(a,body,6,4);
insert into test_results select is((select publication->>'revision' from sample),'7','공급자 재확인 후 발행');
insert into test_results select is((select public.move_to_trash(jsonb_build_object('kind','quote','id',a))->>'reason'
  from sample),'published','발행 중 개별 이동 차단');
insert into test_results select is((select public.move_to_trash(jsonb_build_object('kind','folder','name','행사 하나',
  'version',original_version,'quoteIds',array[a]))->>'reason' from sample),'published','발행 중 폴더 이동 차단');
insert into test_results select is((select public.save_supplier(fields,4,'{"seal":null}')->>'revision' from sample),'5','도장만 제거');
insert into test_results select ok((select logo_id is not null and seal_id is null from public.supplier),'로고 유지');
set local role service_role;
insert into test_results select ok((select public.customer_quote(publication->>'shareToken')#>>'{supplierImageIds,seal}' is not null from sample),'발행 당시 도장 유지');
set local role authenticated;
select public.unpublish_quote(a,7) from sample;
update sample set batch=(public.move_to_trash(jsonb_build_object('kind','quote','id',a))->>'batchId')::uuid;
insert into test_results select ok((select not (quotes->0 ?| array['shareToken','authorId','supplierImageIds','supplierSnapshot'])
  from public.list_trash() where batch_id=(select batch from sample)),'목록에서 비공개 정보 제외');
insert into test_results select is((select quotes#>>'{0,items,0,manualAmount}' from public.list_trash()
  where batch_id=(select batch from sample)),'10','첫 안의 계산 입력 유지');
select public.restore_trash(jsonb_build_object('kind','batch','batchId',batch,'count',1)) from sample;
insert into test_results select is((select public.publish_quote(a,body,10,5)->>'documentNumber' from sample),
  (select publication->>'documentNumber' from sample),'복원 후 재발행 번호 유지');
insert into test_results select is((select public.published_token(a) from sample),(select publication->>'shareToken' from sample),'복원 후 재발행 링크 유지');
select public.unpublish_quote(a,11) from sample;
update sample set batch=(public.move_to_trash(jsonb_build_object('kind','quote','id',a))->>'batchId')::uuid;
reset role;
create temporary table saved_counter as select * from private.document_number_counters;
update public.trash_batches set deleted_at=statement_timestamp()-interval '721 hours' where id=(select batch from sample);
insert into test_results select is(private.expire_trash(),1::bigint,'발행 취소본 만료 정리');
insert into test_results select is_empty('select * from saved_counter except select * from private.document_number_counters','순번 보존');
insert into test_results select is((select count(*) from public.quote_items where id=(select (body#>>'{plans,0,items,0,id}')::uuid from sample)),
  0::bigint,'만료 하위 품목 정리');
-- 폴더 전체를 지울 때 이전 확인창, 이미 복원한 견적과 새로 만든 동명 폴더를 보호한다.
set local role authenticated;
select pg_temp.login_as(1);
update sample set a=public.create_quote();
select public.save_quote(a,body,1) from sample;
update sample set b=public.duplicate_quote(a);
update sample set batch=(public.move_to_trash(jsonb_build_object(
  'kind','folder','name','행사 하나','version',original_version,'quoteIds',array[a,b]))->>'batchId')::uuid;
select public.create_folder('행사 하나');
update sample set replacement=(select version from public.project_folders where name='행사 하나');
select public.restore_trash(jsonb_build_object('kind','quote','batchId',batch,'quoteId',b)) from sample;
insert into test_results select is((select public.purge_trash(jsonb_build_object(
  'kind','batch','batchId',batch,'count',1))->>'ok' from sample),'true','폴더 단위 영구 삭제');
insert into test_results select is((select public.purge_trash(jsonb_build_object(
  'kind','batch','batchId',batch,'count',1))->>'reason' from sample),'stale','반복 영구 삭제 차단');
insert into test_results select is((select version from public.project_folders where name='행사 하나'),
  (select replacement from sample),'새로 만든 동명 폴더는 유지');
reset role;
insert into test_results select is((select count(*) from public.quotes where id=(select b from sample)
  and trash_batch_id is null),1::bigint,'이미 복원한 견적은 유지');
insert into test_results select is((select count(*) from public.quotes where id=(select a from sample)),
  0::bigint,'해당 묶음에 남은 견적만 영구 삭제');
reset role;
insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
