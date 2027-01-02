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
insert into public.project_folders(name) select folder from sample;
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

-- 역할을 바꿔도 같은 인수로 모든 공개 RPC의 직접 호출을 검사한다.
create function pg_temp.denied(label text) returns setof text language sql as $$
  select throws_ok('select public.'||rpc||' from sample','42501',null,label||' '||split_part(rpc,'(',1)||' 차단')
  from (values
    ('open_new_minutes(''{}'',draft::text)'),('duplicate_minutes(doc)'),('create_minutes_copy(form::text)'),
    ('save_minutes(doc,form::text,2)'),('set_minutes_task_status(task1,''done'',1)'),
    ('editor_minutes(doc)'),('list_minutes_rows()'),('watch_minutes(doc,tab_id)'),('leave_minutes(tab_id)')
  ) calls(rpc)
$$;
grant execute on function pg_temp.denied(text) to anon,authenticated;

select plan(80);
insert into test_results select ok((select count(*)=3 and bool_and(relrowsecurity) from pg_class
  where oid in ('public.minutes'::regclass,'public.minutes_tasks'::regclass,'private.minutes_viewers'::regclass)),
  '회의록·업무·열람 정보 모두 RLS 적용');
insert into test_results select ok(not has_table_privilege('authenticated','public.minutes','insert,update,delete,truncate')
  and not has_table_privilege('authenticated','public.minutes_tasks','insert,update,delete,truncate')
  and not has_table_privilege('authenticated','private.minutes_viewers','select,insert,update,delete,truncate'),
  '승인 회원도 직접 쓰기와 열람 정보 직접 접근 불가');
insert into test_results select ok(not has_column_privilege('authenticated','public.minutes','author_id','select')
  and not has_column_privilege('authenticated','public.minutes_tasks','status_changed_by','select'),
  '회원의 내부 식별자는 직접 읽을 수 없음');

set local role authenticated;
select pg_temp.login_as(1);
update sample set doc=public.open_new_minutes('{}',draft::text);
insert into test_results select ok(doc is not null and public.open_new_minutes('{}',draft::text)=doc,
  '본인의 빈 초안 재사용') from sample;
insert into test_results select ok((select project_name='' and revision=1 and not copied and body->>'project'=folder
  from public.minutes where id=doc),'새 초안은 프로젝트를 미리 채우되 저장 전에는 미분류') from sample;
update sample set duplicate=public.duplicate_minutes(doc);
insert into test_results select ok((select copied and project_name='' and body->>'project'=''
  from public.minutes where id=duplicate),'첫 저장 전 복제는 폴더 소속을 확정하지 않음') from sample;
insert into test_results select ok(public.open_new_minutes('{}',form::text) is null,
  '빈 초안 생성으로 본문 저장을 우회할 수 없음') from sample;
update sample set other_doc=public.open_new_minutes(array[doc],draft::text);
insert into test_results select isnt(other_doc,doc,'복구본이 있는 초안 제외') from sample;
select pg_temp.login_as(2);
update sample set peer=public.open_new_minutes('{}',(draft||'{"author":"검토-회원2"}')::text);
insert into test_results select ok(peer not in (doc,other_doc),'다른 작성자의 초안은 재사용하지 않음') from sample;
insert into test_results select is(public.watch_minutes(doc,tab_id)->>'state','active','다른 회원이 열람 시작') from sample;
select pg_temp.login_as(1);
select public.leave_minutes(tab_id) from sample;
insert into test_results select is(public.open_new_minutes('{}',draft::text),other_doc,
  '다른 회원의 열람은 해제할 수 없으며 열람 중인 초안을 제외') from sample;
reset role;
update private.minutes_viewers v set seen_at=clock_timestamp()-interval '76 seconds'
  from sample s where v.minutes_id=s.doc and v.tab_id=s.tab_id;
set local role authenticated;
insert into test_results select is(public.open_new_minutes(array[other_doc],draft::text),doc,
  '75초가 지난 열람 기록은 초안 재사용을 막지 않음') from sample;
select public.watch_minutes(doc,tab_id) from sample;
select public.leave_minutes(tab_id) from sample;
insert into test_results select is(public.open_new_minutes(array[other_doc],draft::text),doc,
  '본인이 탭을 닫으면 바로 재사용') from sample;

-- 한도 검사는 JSON을 해석하기 전에 전송된 UTF-8 바이트 수를 기준으로 한다.
insert into test_results select is(public.save_minutes(doc,bad,1)->>'reason','invalid',label)
from sample cross join lateral (values
  ('깨진 JSON','{'),
  ('공백뿐인 회의명',(form||jsonb_build_object('title',E' \t　\n'))::text),
  ('작성일 누락',(form-'writtenOn')::text),
  ('존재하지 않는 날짜',(form||'{"writtenOn":"2026-02-30"}')::text),
  ('없는 프로젝트',(form||jsonb_build_object('project','검토-'||gen_random_uuid()))::text),
  ('문단에 허용하지 않은 필드',jsonb_set(form,'{topics,0,subtopics,0,details,0,memo}','"내부 정보"')::text),
  ('허용하지 않은 링크 형식',jsonb_set(form,'{topics,0,subtopics,0,details,0,marks,0,href}',
    '"ftp://example.invalid/plan"')::text),
  ('메모 15만 자 초과',(form||jsonb_build_object('memo',repeat('가',150001)))::text),
  ('800KiB보다 1바이트 초과',form::text||repeat(' ',819201-octet_length(form::text))),
  ('업무 ID 중복',jsonb_set(form,'{tasks,1,id}',to_jsonb(task1))::text)
) bad_input(label,bad);
insert into test_results select ok((select revision=1 and body->>'title'='' from public.minutes where id=doc)
  and not exists(select from public.minutes_tasks where minutes_id=doc),'잘못된 입력은 빈 초안과 버전을 유지') from sample;
update sample set response=public.save_minutes(doc,payload||repeat(' ',819200-octet_length(payload)),1)
  from (select (form||jsonb_build_object('memo',repeat('가',150000)))::text payload from sample) boundary;
insert into test_results select ok(response @> '{"ok":true,"revision":2}' and response ? 'updatedAt'
  and jsonb_array_length(response->'tasks')=2,'메모 15만 자와 전체 800KiB 경계에서 저장 성공') from sample;
insert into test_results select ok((select project_name=folder and not (body ? 'tasks') and length(body->>'memo')=150000
  from public.minutes where id=doc),'프로젝트 공백 정리, 메모 원문 보존, 업무 별도 저장') from sample;
insert into test_results select ok((public.editor_minutes(doc)#>'{body,tasks}')=form->'tasks'
  and (public.editor_minutes(doc)->'taskVersions'->>task1::text)='1','편집기 조회는 업무와 초기 상태 버전을 복원') from sample;
insert into test_results select ok((public.editor_minutes(doc)#>'{body,topics}')=form->'topics',
  '서식·링크가 있는 주제·소주제와 문단 보존') from sample;
insert into test_results select ok((select entry->>'title'='검토-행사 회의' and written_on='2026-12-28'::date
  and not (entry ?| array['body','memo','tasks','topics','share','token']) from public.list_minutes_rows() where id=doc),
  '목록은 본문·메모·공유 링크를 제외한 요약만 반환') from sample;

-- 가상 문서와 업무가 실제로 있는 상태에서 권한을 검사한다.
reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
insert into test_results select throws_ok('select id from public.minutes','42501',null,'비로그인 회의록 조회 차단');
insert into test_results select throws_ok('select id from public.minutes_tasks','42501',null,'비로그인 업무 조회 차단');
insert into test_results select * from pg_temp.denied('비로그인');
set local role authenticated;
select pg_temp.login_as(3);
insert into test_results select ok(not exists(select from public.minutes where id=doc)
  and not exists(select from public.minutes_tasks where minutes_id=doc),'승인 대기 회원은 두 테이블 모두 조회 불가') from sample;
insert into test_results select * from pg_temp.denied('승인 대기');
select pg_temp.login_as(4);
insert into test_results select ok(not exists(select from public.minutes where id=doc)
  and not exists(select from public.minutes_tasks where minutes_id=doc),'이용 중지 회원은 두 테이블 모두 조회 불가') from sample;
insert into test_results select * from pg_temp.denied('이용 중지');

-- 한 회원이 상태를 바꾸고, 다른 회원은 예전 상태가 들어 있는 본문을 저장한다.
select pg_temp.login_as(2);
insert into test_results select is(public.set_minutes_task_status(task1,'unknown',1)->>'reason','invalid',
  '정의하지 않은 업무 상태 거부') from sample;
update sample set response=public.set_minutes_task_status(task1,'inProgress',1);
insert into test_results select ok(response @> '{"ok":true,"status":"inProgress","version":2}',
  '팀원이 업무 진행 상태 변경') from sample;
insert into test_results select is(public.set_minutes_task_status(task1,'done',1)->>'reason','conflict',
  '오래된 상태 버전의 변경 거부') from sample;
insert into test_results select ok((select status='inProgress' and status_version=2 from public.minutes_tasks where id=task1)
  and (select revision=2 from public.minutes where id=doc),'업무 상태만 바꾸면 본문 버전 유지') from sample;
select pg_temp.login_as(1);
insert into test_results select is(public.save_minutes(doc,form::text,1)->>'reason','conflict',
  '오래된 본문 저장 거부') from sample;
update sample set form=jsonb_set(form,'{tasks}',jsonb_build_array(
    jsonb_set(form->'tasks'->1,'{id}',to_jsonb(task3)),
    jsonb_set(form->'tasks'->0,'{content}','"입구 재확인"')));
update sample set response=public.save_minutes(doc,form::text,2);
insert into test_results select ok(response @> '{"ok":true,"revision":3}'
  and response#>>'{tasks,0,id}'=task3::text and response#>>'{tasks,1,id}'=task1::text
  and response#>>'{tasks,1,status}'='inProgress' and response#>>'{tasks,1,version}'='2',
  '업무 순서와 내용 변경 후 다른 팀원의 상태와 버전이 응답에 반영') from sample;
insert into test_results select ok((select status='inProgress' and status_version=2 and content='입구 재확인'
  from public.minutes_tasks where id=task1) and not exists(select from public.minutes_tasks where id=task2)
  and (select count(*)=2 from public.minutes_tasks where minutes_id=doc),'기존 상태 보존, 누락 업무만 삭제, 새 업무 추가') from sample;
insert into test_results select is(public.set_minutes_task_status(task2,'done',1)->>'reason','not_found',
  '삭제된 업무는 상태를 바꿀 수 없음') from sample;

-- 복제된 문서와 충돌 복구본은 원본의 업무 ID를 재사용할 수 없다.
update sample set duplicate=public.duplicate_minutes(doc);
insert into test_results select ok(duplicate<>doc and (select copied and project_name=folder from public.minutes where id=duplicate)
  and (select count(*)=2 and bool_and(id not in (task1,task3)) and bool_or(status='inProgress')
    from public.minutes_tasks where minutes_id=duplicate),'복제 시 폴더·진행 상태 유지, 문서와 업무 ID 새로 발급') from sample;
update sample set before_save=public.editor_minutes(duplicate);
update sample set response=public.save_minutes(duplicate,jsonb_set(before_save->'body','{tasks}',
  jsonb_build_array(before_save#>'{body,tasks,1}',before_save#>'{body,tasks,0}'))::text,1);
insert into test_results select ok(response @> '{"ok":true,"revision":2}'
  and response#>>'{tasks,0,id}'=before_save#>>'{body,tasks,1,id}'
  and response#>>'{tasks,1,id}'=before_save#>>'{body,tasks,0,id}',
  '기존 업무 두 개의 순서만 교환 가능') from sample;
update sample set response=public.create_minutes_copy((form||'{"title":"검토-복구본"}')::text);
update sample set saved_copy=(response->>'id')::uuid;
insert into test_results select ok(response @> '{"ok":true}' and saved_copy not in (doc,duplicate)
  and (select body->>'title'='검토-복구본' from public.minutes where id=saved_copy)
  and (select count(*)=2 and bool_and(id not in (task1,task3)) from public.minutes_tasks where minutes_id=saved_copy)
  and (select body->>'title'='검토-행사 회의' from public.minutes where id=doc),
  '충돌한 입력을 새 문서로 저장하고 원본 보존') from sample;

-- 첫 업무를 수정하고 두 번째 업무에 다른 회의록의 ID를 넣어 전체 롤백을 검사한다.
update sample set before_save=public.editor_minutes(doc),before_duplicate=public.editor_minutes(duplicate);
update sample set response=public.save_minutes(doc,
  jsonb_set(jsonb_set(form||'{"title":"검토-저장 실패"}','{tasks,0,content}','"저장되면 안 되는 내용"'),
    '{tasks,1,id}',before_duplicate#>'{body,tasks,0,id}')::text,3);
insert into test_results select is(response->>'reason','invalid','다른 회의록의 업무 ID는 저장 거절') from sample;
insert into test_results select ok(public.editor_minutes(doc)=before_save
  and public.editor_minutes(duplicate)=before_duplicate,'저장 중 실패하면 본문·업무·버전과 상대 문서 모두 원상 유지') from sample;

-- 휴지통 이동은 036-2에서 연결하므로 가상 묶음 하나에만 직접 연결한다.
reset role;
insert into public.trash_batches(id) select trash from sample;
update public.minutes m set trash_batch_id=s.trash from sample s where m.id in (s.duplicate,s.other_doc);
set local role authenticated;
insert into test_results select ok(not exists(select from public.minutes where id=duplicate)
  and not exists(select from public.minutes_tasks where minutes_id=duplicate)
  and not exists(select from public.list_minutes_rows() where id=duplicate)
  and public.editor_minutes(duplicate) is null,'휴지통의 문서와 업무는 직접 조회·목록·편집기에서 제외') from sample;
insert into test_results select is(public.save_minutes(duplicate,form::text,1)->>'reason','not_found',
  '휴지통의 문서는 저장 불가') from sample;
insert into test_results select is(public.set_minutes_task_status((before_duplicate#>>'{body,tasks,0,id}')::uuid,'done',1)->>'reason',
  'not_found','휴지통 업무는 상태 변경 불가') from sample;
insert into test_results select ok(public.duplicate_minutes(duplicate) is null
  and public.watch_minutes(duplicate,tab_id)->>'state'='trash','휴지통의 문서는 복제·열람 불가') from sample;
insert into test_results select ok(public.open_new_minutes('{}',draft::text) not in (doc,duplicate,saved_copy,other_doc,peer),
  '이미 저장한 문서, 복구본, 휴지통 초안은 재사용하지 않음') from sample;

-- 이번 트랜잭션에서 만든 회원만 삭제한다. 개인 계정과 문서에 기재한 이름은 별개다.
select public.watch_minutes(doc,tab_id) from sample;
reset role;
insert into test_results select ok((select author_id=(select mid from actors where n=1) from public.minutes where id=doc)
  and (select status_changed_by=(select mid from actors where n=2) from public.minutes_tasks where id=task1)
  and exists(select from private.minutes_viewers v where v.minutes_id=s.doc and v.tab_id=s.tab_id),
  '삭제 전 작성자·상태 변경자와 열람 정보 연결') from sample s;
delete from public.profiles where id in (select mid from actors where n in (1,2));
insert into test_results select ok((select author_id is null and body->>'author'='검토-회원1'
    and body#>>'{attendees,0}'='검토-회원2' from public.minutes where id=doc)
  and (select status_changed_by is null and assignee='검토-회원2' and status='inProgress'
    from public.minutes_tasks where id=task1)
  and not exists(select from private.minutes_viewers v where v.minutes_id=s.doc and v.tab_id=s.tab_id),
  '회원 삭제 후 계정 연결과 열람 정보만 제거하고 문서의 이름·업무 상태 유지') from sample s;
insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
