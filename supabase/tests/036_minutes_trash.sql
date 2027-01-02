-- 계정·세션·폴더·업무는 매번 새 UUID로 격리하고 마지막에 트랜잭션 전체를 되돌린다.
begin;
set local lock_timeout = '2s';
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
create temporary table test_results(line text);
grant insert on test_results to anon, authenticated;

create temporary table actors as
  select n, gen_random_uuid() uid, gen_random_uuid() sid, gen_random_uuid() mid
  from generate_series(1,4) n;
grant select on actors to authenticated;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
  select uid,uid::text || '@example.invalid',now(),false from actors;
insert into auth.identities(user_id,provider,provider_id,identity_data)
  select uid,'google',uid::text,jsonb_build_object('sub',uid::text) from actors;
insert into auth.sessions(id,user_id,aal)
  select sid,uid,'aal1'::auth.aal_level from actors;
insert into public.profiles(id,user_id,signup_name,display_name,role,status)
  select mid,uid,'검토-신청'||n,'검토-회원'||n,'member',
    case n when 3 then 'pending' when 4 then 'suspended' else 'approved' end
  from actors;
create function pg_temp.login_as(actor integer) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',uid,'session_id',sid,
    'role','authenticated','aal','aal1','amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,true)
  from actors where n=actor
$$;
grant execute on function pg_temp.login_as(integer) to authenticated;

create temporary table sample as
  select '검토-'||gen_random_uuid()||' 행사' folder,gen_random_uuid() tab_id,
    gen_random_uuid() task1,gen_random_uuid() task2,gen_random_uuid() task3,
    gen_random_uuid() trash, null::uuid doc, null::uuid other_doc, null::uuid peer,
    null::uuid duplicate, null::uuid saved_copy, null::jsonb form, null::jsonb response,
    null::jsonb before_save,null::jsonb before_duplicate,
    '{"title":"","project":"","writtenOn":"2026-12-28","author":"검토-회원1",
      "meetingDate":"","startTime":"","endTime":"","location":"","agenda":"","attendees":[],
      "memo":"","topics":[],"tasks":[],"decisions":[],"unresolved":[],"nextAgenda":"","remarks":""}'::jsonb draft;
grant select on sample to anon,authenticated;
grant update on sample to authenticated;
alter table sample add column q uuid default gen_random_uuid(), add column target jsonb,
  add column qsel jsonb, add column msel jsonb, add column allsel jsonb, add column moved timestamptz;
update sample set doc=gen_random_uuid(),other_doc=gen_random_uuid();
update sample set draft=draft||jsonb_build_object('project',folder);
update sample set form=draft||jsonb_build_object(
  'title','검토-행사 회의','project','  '||replace(folder,' ','   ')||'  ',
  'attendees',jsonb_build_array('검토-회원2'),'memo','검토-내부 메모',
  'topics','[{"title":"안내","role":"decision","note":"검토-위치",
    "titleMarks":[{"type":"bold","from":0,"to":2}],
    "subtopics":[{"title":"입구","details":[{"text":"배치도","kind":"paragraph","indent":0,
      "marks":[{"type":"link","from":0,"to":3,"href":"https://example.invalid/plan"}]}]}]}]'::jsonb,
  'tasks',jsonb_build_array(
    jsonb_build_object('id',task1,'content','입구 확인','assignee','검토-회원2','due','행사 전날','status','pending'),
    jsonb_build_object('id',task2,'content','배치도 준비','assignee','','due','','status','pending')));


select plan(39);
insert into test_results select ok(not has_function_privilege('anon','public.trashed_minutes(uuid)','execute')
  and not has_function_privilege('anon','public.list_document_trash()','execute'),'비로그인 복원 조회 차단');
insert into public.minutes(id,body,revision) select doc,(form-'tasks')||jsonb_build_object('project',folder),2 from sample;
set local role authenticated;
select pg_temp.login_as(1);
insert into test_results select is(public.create_folder(folder)->>'created','false','회의록만 있는 폴더 중복 생성 방지') from sample;
update sample set target=jsonb_build_object('kind','folder','name',folder,'version',null,'quoteIds','[]'::jsonb,
  'minutesIds',array[doc]);
insert into test_results select is(public.move_to_trash(target-'minutesIds')->>'reason','stale','구버전은 회의록 이동 불가') from sample;
insert into test_results select is(public.move_to_trash(target||jsonb_build_object('minutesIds',array[doc,doc]))->>'reason',
  'stale','중복 문서 거부') from sample;
update sample set response=public.move_to_trash(target);
insert into test_results select is(response->'minutesIds',to_jsonb(array[doc]),'회의록 전용 폴더 이동') from sample;
insert into test_results select ok((select is_folder from public.trashed_minutes(doc)),'원래 폴더 안내') from sample;
insert into test_results select is(public.share_minutes(doc,form::text,3)->>'reason','not_found','휴지통에서 공유 불가') from sample;
insert into test_results select is(public.restore_trash(jsonb_build_object('batchId',response->'batchId','kind','batch',
  'count',1))->>'ok','true','회의록만 있는 폴더 복원') from sample;
reset role;
insert into public.quotes(id,title) select q,folder from sample;
insert into public.minutes_shares(minutes_id,token,public,expires_at,updated_at)
  select doc,replace(gen_random_uuid()::text,'-','')||repeat('a',16),'{}',now()+interval '1 hour',now() from sample;
set local role authenticated;
update sample set target=target||jsonb_build_object('quoteIds',array[q]);
insert into test_results select is(public.move_to_trash(target)->>'reason','shared','유효한 공유 중 폴더 이동 금지') from sample;
insert into test_results select is(public.move_to_trash(jsonb_build_object('kind','minutes','id',doc))->>'reason',
  'shared','유효한 공유 중 개별 이동 금지') from sample;
insert into test_results select ok(exists(select from public.quotes where id=q),'거부 시 견적 유지') from sample;
reset role;
update public.minutes_shares set expires_at=clock_timestamp() where minutes_id=(select doc from sample);
set local role authenticated;
update sample set response=public.move_to_trash(target);
insert into test_results select ok(response->'quoteIds'=to_jsonb(array[q])
  and response->'minutesIds'=to_jsonb(array[doc]),'공유 만료 후 혼합 이동') from sample;
update sample set trash=(response->>'batchId')::uuid;
update sample set moved=(select deleted_at from public.trash_batches where id=trash),
  qsel=jsonb_build_object('kind','quote','batchId',trash,'quoteId',q),
  msel=jsonb_build_object('kind','minutes','batchId',trash,'minutesId',doc),
  allsel=jsonb_build_object('kind','batch','batchId',trash,'count',2);
insert into test_results select ok(jsonb_array_length(quotes)=1 and jsonb_array_length(minutes)=1
  and not (minutes->0 ?| array['token','share','memo','body','tasks']) and minutes->0->>'status'='draft',
  '두 종류 목록과 내부 정보 제외') from sample,public.list_document_trash() where batch_id=trash;
insert into test_results select ok(not exists(select from public.list_trash() where batch_id=trash),
  '견적 전용 앱에서 혼합 묶음을 잘못 처리하지 않는다') from sample;
select pg_temp.login_as(4);
insert into test_results select is((select count(*) from public.trashed_minutes((select doc from sample))),0::bigint,'이용 중지 회원 제한');
select pg_temp.login_as(1);
insert into test_results select is(public.purge_trash(allsel)->>'reason','stale','회의록 확인 없는 전체 삭제 금지') from sample;
insert into test_results select is(public.restore_trash(allsel||'{"count":1}'::jsonb)->>'reason','stale','합계 건수 불일치 거부') from sample;
insert into test_results select is(public.restore_trash(qsel)->>'ok','true','견적만 복원') from sample;
insert into test_results select ok(deleted_at=moved and minutes->0->>'id'=doc::text and quotes='[]'::jsonb,
  '남은 회의록과 만료 시각 유지') from sample,public.list_document_trash() where batch_id=trash;
insert into test_results select is(public.restore_trash(msel)->>'ok','true','회의록만 복원') from sample;
insert into test_results select ok(not exists(select from public.trash_batches where id=trash),'빈 자동 묶음 정리') from sample;
reset role;
insert into test_results select ok(not exists(select from public.minutes_shares where minutes_id=doc),'복원 후 비공개') from sample;
set local role authenticated;
update sample set trash=(public.move_to_trash(target)->>'batchId')::uuid;
update sample set moved=(select deleted_at from public.trash_batches where id=trash);
insert into test_results select is(public.purge_trash(qsel||jsonb_build_object('batchId',trash))->>'ok','true','견적만 영구 삭제') from sample;
insert into test_results select ok(deleted_at=moved and minutes->0->>'id'=doc::text,'회의록과 만료 시각 보존')
  from sample,public.list_document_trash() where batch_id=trash;
insert into test_results select is(public.purge_trash(msel||jsonb_build_object('batchId',trash))->>'ok','true','회의록 개별 삭제') from sample;
reset role;
insert into public.quotes(id,title) select q,folder from sample;
insert into public.minutes(id,body,revision) select doc,(form-'tasks')||jsonb_build_object('project',folder),2 from sample;
set local role authenticated;
update sample set trash=(public.move_to_trash(target)->>'batchId')::uuid;
insert into test_results select is(public.restore_trash(msel||jsonb_build_object('batchId',trash))->>'ok',
  'true','혼합 묶음에서 회의록 먼저 복원') from sample;
insert into test_results select ok(exists(select from public.trashed_quote(q)),'남은 견적 보존') from sample;
select public.restore_trash(qsel||jsonb_build_object('batchId',trash)) from sample;
update sample set trash=(public.move_to_trash(target)->>'batchId')::uuid;
insert into test_results select is(public.purge_trash(allsel||jsonb_build_object('batchId',trash,'minutesIds',array[doc]))->>'ok',
  'true','두 종류 확인 후 전체 삭제') from sample;
reset role;
insert into public.project_folders(name) select folder from sample;
insert into public.minutes(id,body) select other_doc,draft-'tasks' from sample;
set local role authenticated;
update sample set response=public.move_to_trash(jsonb_build_object('kind','minutes','id',other_doc));
insert into test_results select ok(not exists(select from public.list_trash() where batch_id=(response->>'batchId')::uuid),
  '견적 전용 앱에 단독 회의록을 반환하지 않는다') from sample;
insert into test_results select ok(exists(select from public.list_document_trash() where batch_id=(response->>'batchId')::uuid),
  '새 화면에는 단독 회의록을 반환한다') from sample;
insert into test_results select is(public.restore_trash(jsonb_build_object('kind','minutes','batchId',response->'batchId',
  'minutesId',other_doc))->>'ok','true','개별 초안 복원') from sample;
insert into test_results select is((select project_name from public.minutes where id=other_doc),'','초안 프로젝트 미확정 유지') from sample;
reset role;
update public.minutes set body=(form-'tasks')||jsonb_build_object('project',folder) from sample where id=other_doc;
set local role authenticated;
update sample set target=target||jsonb_build_object('quoteIds','[]'::jsonb,'minutesIds',array[other_doc],
  'version',(select version from public.project_folders where name=folder));
update sample set trash=(public.move_to_trash(target)->>'batchId')::uuid;
insert into test_results select is(public.restore_trash(jsonb_build_object('kind','minutes','minutesId',other_doc,
  'batchId',trash))->>'ok','true','수동 폴더에서 개별 복원') from sample;
insert into test_results select ok(exists(select from public.trash_batches where id=trash and manual),'빈 수동 폴더 유지') from sample;
insert into test_results select is(public.restore_trash(jsonb_build_object('kind','batch','count',0,'batchId',trash))->>'ok',
  'true','빈 수동 폴더 복원') from sample;
update sample set trash=(public.move_to_trash(jsonb_build_object('kind','minutes','id',other_doc))->>'batchId')::uuid;
reset role;
update public.trash_batches set deleted_at=statement_timestamp()-interval '720 hours' where id=(select trash from sample);
set local role authenticated;
insert into test_results select ok(not exists(select from public.trashed_minutes(other_doc))
  and not exists(select from public.list_document_trash() where batch_id=trash),'720시간 후 조회 차단') from sample;
insert into test_results select is(public.restore_trash(jsonb_build_object('kind','batch','count',1,'batchId',trash))->>'reason',
  'stale','720시간 후 복원 차단') from sample;
reset role;
-- 실제 휴지통 항목이 있으면 예약 함수 실행 시험은 격리한 DB에서만 한다.
do $$ begin
  if exists(select from public.trash_batches where id<>(select trash from sample)) then
    raise exception 'run in isolated db'; end if;
end $$;
insert into test_results select is(private.expire_trash(),1::bigint,'예약 함수로 만료 묶음 정리');
insert into test_results select ok(not exists(select from public.minutes where id=other_doc),'만료 시 회의록 정리') from sample;
insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
