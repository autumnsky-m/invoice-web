-- 계정·세션·폴더·업무는 매번 새 UUID로 격리하고 마지막에 트랜잭션 전체를 되돌린다.
begin;
set local lock_timeout = '2s';
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
create temporary table test_results(line text);
grant insert on test_results to anon,authenticated,service_role;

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


-- 공개 예상값을 먼저 작성해 내부용 입력 필드가 늘어나도 예상값에는 들어가지 않게 한다.
-- 실패 메시지에도 토큰이나 문서 원문이 표시되지 않도록 공개 데이터는 참·거짓으로 비교한다.
create temporary table sample as
  select '검토-'||gen_random_uuid() folder,gen_random_uuid() task1,gen_random_uuid() task2,
    gen_random_uuid() trash,null::uuid doc,null::uuid duplicate,
    null::uuid link1,null::uuid link2,null::uuid link3,
    null::text token1,null::text token2,null::text token3,
    null::jsonb form,null::jsonb response,null::jsonb before_update,
    '{"title":"","project":"","writtenOn":"2026-12-28","author":"검토-회원1",
      "meetingDate":"","startTime":"","endTime":"","location":"","agenda":"","attendees":[],
      "memo":"","topics":[],"tasks":[],"decisions":[],"unresolved":[],"nextAgenda":"","remarks":""}'::jsonb draft,
    '{"meetingDate":"2026-12-27","startTime":"14:00","endTime":"15:20","location":"검토-회의실",
      "agenda":"행사장 안내","author":"검토-회원1","writtenOn":"2026-12-28","attendees":["검토-회원2"],
      "topics":[{"title":"안내","note":"검토-경로","role":"decision","subtopics":[{"title":"입구",
        "details":["입장 안내",{"text":"배치도","kind":"bullet","indent":1,
          "marks":[{"type":"link","from":0,"to":3,"href":"https://example.invalid/map"}]}]}]}],
      "tasks":[{"content":"입구 확인","assignee":"검토-회원2","due":"행사 전날"},
        {"content":"장소 안내","assignee":"","due":""}],
      "decisions":["일정 유지"],"unresolved":[{"issue":"입구 위치","reason":"현장 점검 전"}],
      "nextAgenda":"배치도 확인","remarks":"일정 재확인"}'::jsonb expected;
grant select on sample to anon,authenticated,service_role;
grant update on sample to authenticated;
insert into public.project_folders(name) select folder from sample;
update sample set form=expected||jsonb_build_object(
  'title','검토-비공개 회의명','project',folder,'memo','검토-비공개 메모',
  'tasks',jsonb_build_array(
    (expected#>'{tasks,0}')||jsonb_build_object('id',task1,'status','pending'),
    (expected#>'{tasks,1}')||jsonb_build_object('id',task2,'status','inProgress')));

create function pg_temp.denied(label text) returns setof text language sql as $$
  select throws_ok('select public.'||rpc||' from sample','42501',null,label||' '||split_part(rpc,'(',1)||' 차단')
  from (values ('share_minutes(doc,form::text,2,link1)'),('unshare_minutes(doc,link1)'),
    ('minutes_export_wait(''word'')')) calls(rpc)
$$;
grant execute on function pg_temp.denied(text) to anon,authenticated;

select plan(61);
insert into test_results select ok((select relrowsecurity from pg_class where oid='public.minutes_shares'::regclass)
  and not has_table_privilege('authenticated','public.minutes_shares','insert,update,delete,truncate')
  and not has_function_privilege('authenticated','private.public_minutes(uuid)','execute'),
  '공유본 RLS 적용, 회원의 직접 변경과 내부 함수 실행 차단');
set local role authenticated;
select pg_temp.login_as(1);
update sample set doc=public.open_new_minutes('{}',draft::text);
insert into test_results select is(public.share_minutes(doc,(form-'writtenOn')::text,1,null)->>'reason',
  'invalid','첫 공유 저장 실패') from sample;
insert into test_results select ok(public.editor_minutes(doc) @> '{"status":"draft","revision":1,"share":null}',
  '저장 실패 후 빈 초안 유지') from sample;
update sample set response=public.share_minutes(doc,form::text,1);
update sample set link1=(response#>>'{share,linkId}')::uuid,token1=response#>>'{share,token}';
insert into test_results select ok(response @> '{"ok":true,"revision":2,"status":"shared"}'
  and link1 is not null and token1 ~ '^[0-9a-f]{48}$' and (response->'share') ? 'updatedAt'
  and response#>'{share,public}'=expected,'저장과 공유 동시 성공, 허용한 중첩 필드와 업무 순서 보존') from sample;
insert into test_results select ok((response#>>'{share,expiresAt}')::timestamptz-interval '720 hours'
  between transaction_timestamp() and clock_timestamp(),'첫 공유 성공 후 720시간 유효') from sample;
insert into test_results select ok((public.editor_minutes(doc)->'share')=(response->'share')
  and public.editor_minutes(doc)->>'status'='shared','편집기에서 유효한 공유본과 기한 조회') from sample;
insert into test_results select ok((select entry->>'status'='shared'
  and not (entry ?| array['share','token','linkId','public','expiresAt']) and position(token1 in entry::text)=0
  from public.list_minutes_rows() where id=doc),'목록에는 공유 상태만 표시') from sample;
update sample set duplicate=public.duplicate_minutes(doc);
insert into test_results select ok(public.editor_minutes(duplicate) @> '{"status":"draft","share":null}',
  '공유 중인 문서를 복제해도 공유본·링크는 복제하지 않음') from sample;

-- 유효한 공유본이 있는 상태로 계정별 차단을 확인한다.
insert into test_results select throws_ok('select token from public.minutes_shares','42501',null,'회원 직접 조회 차단');
insert into test_results select throws_ok('select public.shared_minutes(token1) from sample',
  '42501',null,'회원의 서버 전용 공개 조회 차단');
insert into test_results select throws_ok('select public.shared_minutes_pdf_wait(token1) from sample',
  '42501',null,'회원의 공개 PDF 한도 직접 사용 차단');
select pg_temp.login_as(3);
insert into test_results select * from pg_temp.denied('승인 대기');
select pg_temp.login_as(4);
insert into test_results select * from pg_temp.denied('이용 중지');
reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
insert into test_results select * from pg_temp.denied('비로그인');
insert into test_results select throws_ok('select token from public.minutes_shares','42501',null,'비로그인 직접 조회 차단');
insert into test_results select throws_ok('select public.shared_minutes(token1) from sample',
  '42501',null,'비로그인 서버 전용 공개 조회 차단');
insert into test_results select throws_ok('select public.shared_minutes_pdf_wait(token1) from sample',
  '42501',null,'비로그인 공개 PDF 한도 직접 사용 차단');

set local role service_role;
insert into test_results select ok(public.shared_minutes(token1)=expected,
  '외부 공개본은 허용 목록과 정확히 일치하고 회의명·프로젝트·메모·업무 ID·상태를 제외') from sample;
insert into test_results select ok(public.shared_minutes('bad') is null and public.shared_minutes_pdf_wait('bad')=-1,
  '잘못된 토큰으로 문서·PDF 조회 불가');
insert into test_results select is(count(*) filter (where public.shared_minutes_pdf_wait(token1)=0),20::bigint,
  '링크별 공개 PDF 20회 허용') from sample cross join generate_series(1,20);
insert into test_results select ok(public.shared_minutes_pdf_wait(token1) between 1 and 60,
  '공개 PDF 21회째는 재시도 시간 반환') from sample;
reset role;
insert into test_results select ok((select cardinality(hits)=20 from private.export_windows
  where kind='minutes_shared_pdf' and subject_id=link1),'공개 PDF 한도는 문서 ID와 별개인 링크 ID 기준') from sample;

-- 두 갱신 요청이 같은 트랜잭션 시각을 써도 기한 연장을 검출하도록 만료 시각을 당긴다.
update public.minutes_shares set expires_at=clock_timestamp()+interval '1 hour'
  where minutes_id=(select doc from sample);
set local role authenticated;
select pg_temp.login_as(2);
select public.set_minutes_task_status(task1,'done',1) from sample;
select pg_temp.login_as(1);
update sample set form=form||'{"location":"검토-새 회의실","memo":"검토-수정한 내부 메모"}';
update sample set response=public.save_minutes(doc,form::text,2);
update sample set before_update=public.editor_minutes(doc);
insert into test_results select ok(response @> '{"ok":true,"revision":3}'
  and before_update#>>'{body,location}'='검토-새 회의실' and before_update#>'{share,public}'=expected,
  '진행 상태 변경과 본문 저장은 공개본과 별개') from sample;

-- 충돌과 검증 오류, 다른 문서의 업무 ID를 섞어 쓰기 도중 발생한 오류까지 구분한다.
insert into test_results select is(public.share_minutes(doc,form::text,2,link1)->>'reason','conflict',
  '오래된 본문 버전으로 공유 갱신 거부') from sample;
insert into test_results select is(public.share_minutes(doc,form::text,3,null)->>'reason','share_changed',
  '공유 중 신규 링크 발급 거부') from sample;
insert into test_results select is(public.share_minutes(doc,form::text,3,gen_random_uuid())->>'reason','share_changed',
  '다른 링크의 갱신 거부') from sample;
insert into test_results select is(public.unshare_minutes(doc,gen_random_uuid())->>'reason','share_changed',
  '다른 링크의 중지 거부') from sample;
insert into test_results select is(public.share_minutes(doc,
  jsonb_set(form,'{topics,0,subtopics,0,details,1,memo}','"검토-내부"')::text,3,link1)->>'reason','invalid',
  '중첩 허용 목록을 벗어난 문단 공유 거부') from sample;
insert into test_results select is(public.share_minutes(doc,
  jsonb_set(form||'{"title":"검토-실패"}','{tasks,1,id}',public.editor_minutes(duplicate)#>'{body,tasks,0,id}')::text,
  3,link1)->>'reason','invalid','저장 중 다른 회의록의 업무 ID를 발견하면 공유 취소') from sample;
insert into test_results select ok(public.editor_minutes(doc)=before_update,
  '실패 후 본문·버전·공유본·링크·만료 시각 그대로 유지') from sample;
set local role service_role;
insert into test_results select ok(public.shared_minutes(token1)=expected,
  '실패 후 외부에서도 기존 공개본 유지') from sample;

set local role authenticated;
update sample set response=public.share_minutes(doc,form::text,3,link1),
  expected=expected||'{"location":"검토-새 회의실"}';
insert into test_results select ok(response @> '{"ok":true,"revision":4,"status":"shared"}'
  and response#>>'{share,token}'=token1 and (response#>>'{share,linkId}')::uuid=link1
  and response#>>'{share,expiresAt}'=before_update#>>'{share,expiresAt}'
  and response#>'{share,public}'=expected,'공유 갱신은 같은 링크와 기한을 유지하고 내용만 반영') from sample;
set local role service_role;
insert into test_results select ok(public.shared_minutes(token1)=expected and public.shared_minutes_pdf_wait(token1)>0,
  '기존 링크로 수정본 열람 가능, PDF 한도 유지') from sample;
reset role;
update private.export_windows set hits=array_fill(clock_timestamp()-interval '60 seconds',array[20])
  where kind='minutes_shared_pdf' and subject_id=(select link1 from sample);
set local role service_role;
insert into test_results select is(public.shared_minutes_pdf_wait(token1),0,'공개 PDF 60초 경계에서 다시 허용') from sample;

-- 회원 파일 종류별 한도는 독립적이고 회원 간에 공유하지 않는다.
set local role authenticated;
select pg_temp.login_as(1);
insert into test_results select is(public.minutes_export_wait('other'),-1,'미지원 파일 형식 차단');
insert into test_results select is(count(*) filter (where public.minutes_export_wait('word')=0),10::bigint,
  '회원 Word 10회 허용') from generate_series(1,10);
insert into test_results select ok(public.minutes_export_wait('word') between 1 and 60,
  'Word 11회째는 재시도 시간 반환');
insert into test_results select is(count(*) filter (where public.minutes_export_wait('pdf')=0),10::bigint,
  '회원 PDF는 Word와 별도로 10회 허용') from generate_series(1,10);
insert into test_results select ok(public.minutes_export_wait('pdf') between 1 and 60,
  '회원 PDF 11회째는 재시도 시간 반환');
select pg_temp.login_as(2);
insert into test_results select ok(public.minutes_export_wait('word')=0 and public.minutes_export_wait('pdf')=0,
  '다른 회원의 Word·PDF 한도는 독립적');
reset role;
update private.export_windows set hits=array_fill(clock_timestamp()-interval '60 seconds',array[10])
  where kind in ('minutes_word','minutes_pdf') and subject_id=(select mid from actors where n=1);
set local role authenticated;
select pg_temp.login_as(1);
insert into test_results select ok(public.minutes_export_wait('word')=0 and public.minutes_export_wait('pdf')=0,
  '회원 Word·PDF도 60초가 지나면 다시 허용');

-- 중지 후 재공유한다. 첫 번째 링크는 계속 닫혀 있어야 한다.
update sample set response=public.unshare_minutes(doc,link1);
insert into test_results select ok(response @> '{"ok":true}'
  and public.editor_minutes(doc) @> '{"status":"draft","share":null,"revision":4}'
  and (select entry->>'status'='draft' from public.list_minutes_rows() where id=doc),
  '공유 중지 후 편집기와 목록은 초안 상태, 본문 버전 유지') from sample;
reset role;
insert into test_results select ok(not exists(select from public.minutes_shares where minutes_id=doc),
  '중지한 문서의 공유 행 제거') from sample;
set local role service_role;
insert into test_results select ok(public.shared_minutes(token1) is null and public.shared_minutes_pdf_wait(token1)=-1,
  '중지 시 기존 링크 웹·PDF 모두 차단') from sample;
set local role authenticated;
update sample set response=public.share_minutes(doc,form::text,4,null);
update sample set link2=(response#>>'{share,linkId}')::uuid,token2=response#>>'{share,token}';
insert into test_results select ok(response @> '{"ok":true,"revision":5}' and link2<>link1 and token2<>token1
  and (response#>>'{share,expiresAt}')::timestamptz-interval '720 hours'
    between transaction_timestamp() and clock_timestamp(),'중지 후 재공유는 새 링크와 새 기한 발급') from sample;
insert into test_results select is(public.unshare_minutes(doc,link1)->>'reason','share_changed',
  '이전 링크로 새 공유를 중지할 수 없음') from sample;
set local role service_role;
insert into test_results select ok(public.shared_minutes(token1) is null and public.shared_minutes_pdf_wait(token1)=-1
  and public.shared_minutes(token2)=expected and public.shared_minutes_pdf_wait(token2)=0,
  '중지 후 재공유해도 기존 링크 차단, 새 링크만 사용 가능') from sample;

-- 만료된 공개본은 상태 확인에만 사용한다.
reset role;
update public.minutes_shares set expires_at=transaction_timestamp()-interval '1 second'
  where minutes_id=(select doc from sample);
set local role authenticated;
insert into test_results select ok(public.editor_minutes(doc) @> '{"status":"expired","share":null}'
  and (select entry->>'status'='expired' from public.list_minutes_rows() where id=doc),
  '만료 시 편집기·목록에 만료 표시, 공유 상세 숨김') from sample;
insert into test_results select is(public.share_minutes(doc,form::text,5,link2)->>'reason','share_changed',
  '만료된 링크를 갱신해 다시 살릴 수 없음') from sample;
set local role service_role;
insert into test_results select ok(public.shared_minutes(token2) is null and public.shared_minutes_pdf_wait(token2)=-1,
  '만료 시 이전 웹·PDF 모두 차단') from sample;
set local role authenticated;
update sample set response=public.share_minutes(doc,form::text,5,null);
update sample set link3=(response#>>'{share,linkId}')::uuid,token3=response#>>'{share,token}';
insert into test_results select ok(response @> '{"ok":true,"revision":6}'
  and link3 not in (link1,link2) and token3 not in (token1,token2)
  and (response#>>'{share,expiresAt}')::timestamptz-interval '720 hours'
    between transaction_timestamp() and clock_timestamp(),'만료 후 재공유는 새 링크와 새 기한 발급') from sample;
set local role service_role;
insert into test_results select ok(public.shared_minutes(token2) is null and public.shared_minutes_pdf_wait(token2)=-1
  and public.shared_minutes(token3)=expected and public.shared_minutes_pdf_wait(token3)=0,
  '만료 후 재공유해도 기존 링크 차단, 새 링크만 사용 가능') from sample;

-- 비정상적으로 휴지통의 문서에 공유 행이 남아 있어도 외부에서는 열 수 없다.
reset role;
insert into public.trash_batches(id) select trash from sample;
update public.minutes m set trash_batch_id=s.trash from sample s where m.id=s.doc;
set local role service_role;
insert into test_results select ok(public.shared_minutes(token3) is null and public.shared_minutes_pdf_wait(token3)=-1,
  '휴지통에서는 웹·PDF 모두 차단') from sample;
set local role authenticated;
insert into test_results select is(public.share_minutes(doc,form::text,6,link3)->>'reason','not_found',
  '휴지통 문서 공유 거부') from sample;
insert into test_results select is(public.unshare_minutes(doc,link3)->>'reason','not_found',
  '휴지통 문서 공유 변경 거부') from sample;
reset role;
insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
