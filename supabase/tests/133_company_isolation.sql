-- 두 공간의 격리를 확인합니다. 계정·자료는 새 UUID로 만들고 마지막에 전체를 되돌립니다.
-- 공간 A는 이미 있는 첫 공간, 공간 B는 이 시험에서 만듭니다. 문서번호가 겹치도록 머리말을 같게 둡니다.
begin;
set local lock_timeout = '2s';
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
create temporary table test_results(line text);
grant insert on test_results to authenticated, service_role;
select plan(101);

-- 1 A대표, 2 A회원, 3 A관리자, 4 A대기, 5 B대표, 6 B관리자, 7 B회원, 8 초대 없는 계정
create temporary table actors as
  select n, gen_random_uuid() uid, gen_random_uuid() sid, gen_random_uuid() mid, gen_random_uuid() factor
  from generate_series(1,8) n;
grant select on actors to authenticated;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
  select uid,uid::text || '@example.invalid',now(),false from actors;
insert into auth.identities(user_id,provider,provider_id,identity_data)
  select uid,'google',uid::text,jsonb_build_object('sub',uid::text) from actors;
insert into auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at)
  select factor,uid,'totp','verified',now(),now() from actors where n in (1,5,6);
insert into auth.sessions(id,user_id,aal,factor_id,created_at)
  select sid,uid,(case when n in (1,5,6) then 'aal2' else 'aal1' end)::auth.aal_level,
    case when n in (1,5,6) then factor end,clock_timestamp() from actors;
create function pg_temp.login_as(actor integer) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',uid,'session_id',sid,
    'role','authenticated','aal',case when n in (1,5,6) then 'aal2' else 'aal1' end,
    'amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,true)
  from actors where n=actor
$$;
grant execute on function pg_temp.login_as(integer) to authenticated;

create temporary table ids as select
  (select id from public.companies order by created_at,id limit 1) a, gen_random_uuid() b,
  '검토-공유 폴더 '||gen_random_uuid() folder, gen_random_uuid() tab_a, gen_random_uuid() photo,
  gen_random_uuid() image, gen_random_uuid() task,
  null::uuid pub, null::uuid draft, null::uuid trashed_quote, null::uuid quote_batch,
  null::uuid doc, null::uuid trashed_doc, null::uuid doc_batch, null::uuid link, null::text share,
  null::uuid transfer, null::uuid challenge, null::uuid folder_version,
  null::text token, null::text number, null::uuid pub_b, null::text token_b, null::text number_b,
  null::jsonb body, null::jsonb minutes_body, null::uuid plan, null::uuid b_quote, null::uuid b_batch;
grant select on ids to authenticated, service_role;
grant update on ids to authenticated;

insert into public.companies(id,name,document_prefix)
  select b,'검토-B회사',(select document_prefix from public.companies where id=a) from ids;
insert into test_results select is((select count(*) from public.supplier where company_id=(select b from ids)),
  1::bigint,'새 공간의 빈 공급자 정보');
insert into public.profiles(id,company_id,user_id,signup_name,display_name,role,status)
  select mid,case when n<=4 then a else b end,uid,'검토-신청'||n,'검토-회원'||n,
    case when n in (1,5) then 'owner' when n in (3,6) then 'admin' else 'member' end,
    case when n=4 then 'pending' else 'approved' end
  from actors cross join ids where n<8;
update public.profiles set photo_id=(select photo from ids) where id=(select mid from actors where n=2);

update ids set body=jsonb_build_object('title','검토-행사','clientName','검토-고객','venue','','eventPeriod','',
  'paymentTerms','','issueDate','2027-01-02','validDays',7,'managementRate',0,'profitRate',0,'roundingUnit',1,
  'notice','','plans',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name','기본안','items',
    jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name','가','category','분류','description','',
      'note','','excluded',false,'quantity',1,'days',1,'unitPrice',100))))),
  minutes_body=jsonb_build_object('title','검토-회의','project',folder,'writtenOn','2027-01-02','author','검토-회원2',
    'meetingDate','','startTime','','endTime','','location','','agenda','','attendees','[]'::jsonb,'memo','',
    'topics','[]'::jsonb,'tasks',jsonb_build_array(jsonb_build_object('id',task,'content','확인','assignee','',
      'due','','status','pending')),'decisions','[]'::jsonb,'unresolved','[]'::jsonb,'nextAgenda','','remarks','');
insert into private.rechecks(session_id,member_id,confirmed_at)
  select sid,mid,clock_timestamp() from actors where n in (1,5,6,7);

-- 안·품목 식별자는 전체에서 유일해야 하므로 견적마다 새로 만든다.
create function pg_temp.fresh_body() returns jsonb language sql as $$
  select jsonb_set(jsonb_set(body,'{plans,0,id}',to_jsonb(gen_random_uuid())),
    '{plans,0,items,0,id}',to_jsonb(gen_random_uuid())) from pg_temp.ids
$$;
grant execute on function pg_temp.fresh_body() to authenticated;
create function pg_temp.blank() returns text language sql as $$
  select (minutes_body||jsonb_build_object('title','','project','','tasks','[]'::jsonb))::text from pg_temp.ids
$$;
grant execute on function pg_temp.blank() to authenticated;

-- 공간 A의 자료
set local role authenticated;
select pg_temp.login_as(1);
insert into test_results select is(public.save_supplier(jsonb_build_object('businessNumber','','companyName',
  '검토-A상사','representative','','address','','businessType','','businessItem','','phone','','fax',''),
  (select revision from public.supplier where id=1))->>'ok','true','A 공급자 저장');
update ids set transfer=null where public.member_change('requestTransfer',(select mid from actors where n=3))<>'ok';
select pg_temp.login_as(2);
update ids set pub=public.create_quote(), draft=public.create_quote(), trashed_quote=public.create_quote();
insert into test_results select is(public.save_quote(pub,pg_temp.fresh_body(),1)->>'ok','true','A 견적 저장') from ids;
insert into test_results select is(public.publish_quote(pub,pg_temp.fresh_body(),2,
  (select revision from public.supplier where id=1))->>'ok','true','A 견적 발행') from ids;
update ids set token=public.editor_quote(pub)->>'shareToken', number=public.editor_quote(pub)->>'documentNumber';
update ids set quote_batch=(public.move_to_trash(jsonb_build_object('kind','quote','id',trashed_quote))->>'batchId')::uuid;
insert into test_results select is(public.create_folder(folder)->>'created','true','A 폴더 생성') from ids;
update ids set doc=public.open_new_minutes('{}',pg_temp.blank());
insert into test_results select is(public.save_minutes(doc,(minutes_body||jsonb_build_object('project',''))::text,1)->>'ok',
  'true','A 회의록 저장') from ids;
insert into test_results select is(public.share_minutes(doc,(minutes_body||jsonb_build_object('project',''))::text,2)->>'ok',
  'true','A 회의록 공유') from ids;
update ids set trashed_doc=public.open_new_minutes(array[doc],pg_temp.blank());
update ids set doc_batch=(public.move_to_trash(jsonb_build_object('kind','minutes','id',trashed_doc))->>'batchId')::uuid;
update ids set link=null where public.watch_quote(draft,tab_a)->>'state'<>'active';
update ids set link=null where public.watch_minutes(doc,tab_a)->>'state'<>'active';
reset role;
update ids set link=(select link_id from public.minutes_shares s where s.minutes_id=ids.doc),
  share=(select token from public.minutes_shares s where s.minutes_id=ids.doc),
  transfer=(select id from private.transfers t where t.company_id=ids.a and t.status='pending'),
  challenge=(select challenge from private.rechecks where session_id=(select sid from actors where n=1)),
  folder_version=(select version from public.project_folders f where f.company_id=ids.a and f.name=ids.folder),
  plan=(select id from public.quote_plans p where p.quote_id=ids.draft limit 1);
insert into storage.objects(bucket_id,name,metadata)
  select 'supplier-images','logo/'||image||'.png','{"mimetype":"image/png","size":100}' from ids;
insert into private.supplier_image_versions(id,slot,company_id) select image,'logo',a from ids;
insert into test_results select ok(pub is not null and quote_batch is not null and doc_batch is not null
  and link is not null and transfer is not null and folder_version is not null and token is not null,
  'A 자료 준비 완료') from ids;

-- A의 모든 행. B가 무엇을 해도 그대로여야 한다.
create function pg_temp.snapshot_a() returns jsonb language sql as $$
  with a as (select a id from pg_temp.ids),
  q as (select * from public.quotes where company_id=(select id from a)),
  m as (select * from public.minutes where company_id=(select id from a)),
  p as (select * from public.profiles where company_id=(select id from a))
  select jsonb_build_object(
    'company',(select to_jsonb(c) from public.companies c where c.id=(select id from a)),
    'profiles',(select jsonb_agg(to_jsonb(p) order by p.id) from p),
    'events',(select jsonb_agg(to_jsonb(e) order by e.id) from public.member_events e where e.company_id=(select id from a)),
    'supplier',(select jsonb_agg(to_jsonb(s)) from public.supplier s where s.company_id=(select id from a)),
    'quotes',(select jsonb_agg(to_jsonb(q) order by q.id) from q),
    'plans',(select jsonb_agg(to_jsonb(x) order by x.id) from public.quote_plans x where x.quote_id in (select id from q)),
    'items',(select jsonb_agg(to_jsonb(i) order by i.id) from public.quote_items i join public.quote_plans x
      on x.id=i.plan_id where x.quote_id in (select id from q)),
    'minutes',(select jsonb_agg(to_jsonb(m) order by m.id) from m),
    'tasks',(select jsonb_agg(to_jsonb(t) order by t.id) from public.minutes_tasks t where t.minutes_id in (select id from m)),
    'shares',(select jsonb_agg(to_jsonb(s)) from public.minutes_shares s where s.minutes_id in (select id from m)),
    'folders',(select jsonb_agg(to_jsonb(f) order by f.name) from public.project_folders f where f.company_id=(select id from a)),
    'trash',(select jsonb_agg(to_jsonb(t) order by t.id) from public.trash_batches t where t.company_id=(select id from a)),
    'counters',(select jsonb_agg(to_jsonb(c) order by c.issued_on) from private.document_number_counters c where c.company_id=(select id from a)),
    'images',(select jsonb_agg(to_jsonb(v) order by v.id) from private.supplier_image_versions v where v.company_id=(select id from a)),
    'transfers',(select jsonb_agg(to_jsonb(t) order by t.id) from private.transfers t where t.company_id=(select id from a)),
    'rechecks',(select jsonb_agg(to_jsonb(r) order by r.session_id) from private.rechecks r where r.member_id in (select id from p)),
    'quoteViewers',(select jsonb_agg(to_jsonb(v) order by v.tab_id) from private.quote_viewers v where v.quote_id in (select id from q)),
    'minutesViewers',(select jsonb_agg(to_jsonb(v) order by v.tab_id) from private.minutes_viewers v where v.minutes_id in (select id from m)))
$$;
create temporary table before_a as select pg_temp.snapshot_a() data;

-- 공간 B의 대표가 읽기
set local role authenticated;
select pg_temp.login_as(5);
insert into test_results select is((select count(*) from public.companies),1::bigint,'자기 공간만 조회');
insert into test_results select is((select count(*) from public.supplier),1::bigint,'공급자 정보는 자기 것 하나');
insert into test_results select is((select count(*) from public.profiles),3::bigint,'회원 표는 자기 공간만');
insert into test_results select is((select count(*) from public.quotes),0::bigint,'견적 표에 A 없음');
insert into test_results select is((select count(*) from public.quote_plans),0::bigint,'안 표에 A 없음');
insert into test_results select is((select count(*) from public.quote_items),0::bigint,'품목 표에 A 없음');
insert into test_results select is((select count(*) from public.minutes),0::bigint,'회의록 표에 A 없음');
insert into test_results select is((select count(*) from public.minutes_tasks),0::bigint,'업무 표에 A 없음');
insert into test_results select is((select count(*) from public.project_folders),0::bigint,'폴더 표에 A 없음');
insert into test_results select is((select count(*) from public.trash_batches),0::bigint,'휴지통 표에 A 없음');
insert into test_results select is((select count(*) from public.member_events),0::bigint,'회원 이력에 A 없음');
insert into test_results select is((select count(*) from public.member_directory()),3::bigint,'관리자 명단은 자기 공간만');
insert into test_results select is((select count(*) from public.team_members()),3::bigint,'팀원은 자기 공간만');
insert into test_results select is(public.account_state()->>'transfer',null,'A의 이관 안 보임');
insert into test_results select is(public.my_membership()->>'id',(select mid::text from actors where n=5),'자기 회원 정보');
insert into test_results select is(public.join_with_invite(repeat('0',48),'검토-다시')->>'role','owner','기존 회원의 재신청은 변화 없음');
insert into test_results select is(public.editor_quote(pub),null,'A 견적 열기 불가') from ids;
insert into test_results select is(public.editor_minutes(doc),null,'A 회의록 열기 불가') from ids;
insert into test_results select is(public.published_token(pub),null,'A 고객 링크 조회 불가') from ids;
insert into test_results select is((select count(*) from public.trashed_quote(trashed_quote)),0::bigint,'A 휴지통 견적 안내 없음') from ids;
insert into test_results select is((select count(*) from public.trashed_minutes(trashed_doc)),0::bigint,'A 휴지통 회의록 안내 없음') from ids;
insert into test_results select is((select count(*) from public.list_quote_rows()),0::bigint,'견적 목록에 A 없음');
insert into test_results select is((select count(*) from public.list_minutes_rows()),0::bigint,'회의록 목록에 A 없음');
insert into test_results select is((select count(*) from public.list_trash()),0::bigint,'휴지통 목록에 A 없음');
insert into test_results select is((select count(*) from public.list_document_trash()),0::bigint,'문서 휴지통에 A 없음');
insert into test_results select is(public.profile_photo_visible(photo),false,'A 프로필 사진 불가') from ids;

-- A의 ID로 바꾸기
insert into test_results select is(public.save_quote(draft,pg_temp.fresh_body(),1)->>'reason','not_found','A 견적 저장 불가') from ids;
insert into test_results select is(public.publish_quote(draft,pg_temp.fresh_body(),1,1)->>'reason','not_found','A 견적 발행 불가') from ids;
insert into test_results select is(public.unpublish_quote(pub,3)->>'reason','quote_conflict','A 발행 취소 불가') from ids;
insert into test_results select is(public.set_quote_alias(draft,'검토'),false,'A 별칭 지정 불가') from ids;
insert into test_results select is(public.change_quote_alias(draft,'검토','')->>'reason','not_found','A 별칭 변경 불가') from ids;
insert into test_results select is(public.duplicate_quote(pub),null,'A 견적 복제 불가') from ids;
insert into test_results select is(public.duplicate_minutes(doc),null,'A 회의록 복제 불가') from ids;
insert into test_results select is(public.save_minutes(doc,minutes_body::text,3)->>'reason','not_found','A 회의록 저장 불가') from ids;
insert into test_results select is(public.share_minutes(doc,minutes_body::text,3,link)->>'reason','not_found','A 회의록 공유 불가') from ids;
insert into test_results select is(public.unshare_minutes(doc,link)->>'reason','not_found','A 공유 중지 불가') from ids;
insert into test_results select is(public.set_minutes_task_status(task,'done',1)->>'reason','not_found','A 업무 상태 변경 불가') from ids;
insert into test_results select is(public.watch_quote(draft,gen_random_uuid())->>'state','gone','A 견적 열람 신호 불가') from ids;
insert into test_results select is(public.watch_minutes(doc,gen_random_uuid())->>'state','gone','A 회의록 열람 신호 불가') from ids;
select public.leave_quote(tab_a), public.leave_minutes(tab_a) from ids;
insert into test_results select is(public.move_to_trash(jsonb_build_object('kind','quote','id',draft))->>'reason',
  'stale','A 견적 휴지통 이동 불가') from ids;
insert into test_results select is(public.move_to_trash(jsonb_build_object('kind','minutes','id',doc))->>'reason',
  'stale','A 회의록 휴지통 이동 불가') from ids;
insert into test_results select is(public.move_to_trash(jsonb_build_object('kind','folder','name',folder,
  'version',folder_version,'quoteIds','[]'::jsonb,'minutesIds','[]'::jsonb))->>'reason','stale','A 폴더 이동 불가') from ids;
insert into test_results select is(public.restore_trash(jsonb_build_object('batchId',quote_batch,'kind','batch','count',1))->>'reason',
  'stale','A 휴지통 복원 불가') from ids;
insert into test_results select is(public.purge_trash(jsonb_build_object('batchId',doc_batch,'kind','batch','count',1,
  'minutesIds',jsonb_build_array(trashed_doc)))->>'reason','stale','A 휴지통 영구 삭제 불가') from ids;
insert into test_results select is(public.member_change(action,(select mid from actors where n=target)),'stale',
  'A 회원 변경 불가: '||action)
  from (values ('promote',2),('demote',3),('requestTransfer',3),('remove',2),('purge',2),('withdraw',2)) v(action,target);
insert into test_results select is(public.member_change(action,transfer),'stale','A 이관 처리 불가: '||action)
  from ids cross join (values ('accept'),('cancel'),('decline')) v(action);
insert into test_results select throws_ok(format('select public.review_membership(%L,''approve'')',
  (select mid from actors where n=4)),'22023',null,'A 가입 승인 불가');
insert into test_results select is(public.confirm_recheck(challenge),false,'A 재확인 요청 사용 불가') from ids;
insert into test_results select is(public.save_supplier(jsonb_build_object('businessNumber','','companyName','검토-B상사',
  'representative','','address','','businessType','','businessItem','','phone','','fax',''),
  (select revision from public.supplier where id=1),jsonb_build_object('logo',image))->>'reason',
  'invalid','A의 직인·로고 가져오기 불가') from ids;
insert into test_results select is(public.save_supplier(jsonb_build_object('businessNumber','','companyName','검토-B상사',
  'representative','','address','','businessType','','businessItem','','phone','','fax',''),
  (select revision from public.supplier where id=1))->>'ok','true','B 공급자 저장');

-- 인자가 없거나 자기 것을 만드는 함수
select public.record_login(), public.start_recheck(), public.excel_export_wait(), public.minutes_export_wait('word'),
  public.save_profile('검토-회원5','{}');
reset role;
insert into private.rechecks(session_id,member_id,confirmed_at)
  select sid,mid,clock_timestamp() from actors where n=5
  on conflict(session_id) do update set confirmed_at=excluded.confirmed_at;
set local role authenticated;
select pg_temp.login_as(7);
update ids set pub_b=public.create_quote();
insert into test_results select is(public.save_quote(pub_b,pg_temp.fresh_body(),1)->>'ok','true','B 견적 저장') from ids;
insert into test_results select is(public.publish_quote(pub_b,pg_temp.fresh_body(),2,
  (select revision from public.supplier where id=1))->>'ok','true','B 견적 발행') from ids;
update ids set token_b=public.editor_quote(pub_b)->>'shareToken', number_b=public.editor_quote(pub_b)->>'documentNumber';
insert into test_results select is(number_b,number,'문서번호 순번은 공간마다 따로') from ids;
insert into test_results select is(public.create_folder(folder)->>'created','true','같은 이름의 폴더를 따로 생성') from ids;
insert into test_results select ok(public.open_new_quote('{}')<>draft,'A의 빈 견적을 재사용하지 않음') from ids;
insert into test_results select ok(public.open_new_minutes('{}',pg_temp.blank())<>doc,
  'A의 회의록을 재사용하지 않음') from ids;
insert into test_results select is(public.create_quote_copy(pg_temp.fresh_body())->>'ok','true','B 견적 사본');
insert into test_results select is(public.create_minutes_copy((minutes_body||jsonb_build_object('project','','tasks','[]'::jsonb))::text)->>'ok',
  'true','B 회의록 사본') from ids;
insert into test_results select is(public.save_quote(public.create_quote(),
  jsonb_set(pg_temp.fresh_body(),'{plans,0,id}',to_jsonb(plan)),1)->>'reason','invalid','A의 안 ID를 B 견적에 넣기 불가') from ids;
insert into test_results select is(public.save_minutes((public.create_minutes_copy(
    (minutes_body||jsonb_build_object('project','','tasks','[]'::jsonb))::text)->>'id')::uuid,
  (minutes_body||jsonb_build_object('project',''))::text,1)->>'reason','invalid','A의 업무 ID를 B 회의록에 넣기 불가') from ids;
reset role;
insert into test_results select is(pg_temp.snapshot_a(),(select data from before_a),'B의 모든 시도 뒤에도 A 자료는 그대로');

-- 로그인 없는 링크
set local role service_role;
insert into test_results select is(public.customer_quote(token)->'supplierSnapshot'->>'companyName','검토-A상사',
  'A 고객 링크는 A의 공급자') from ids;
insert into test_results select is(public.customer_quote(token_b)->'supplierSnapshot'->>'companyName','검토-B상사',
  'B 고객 링크는 B의 공급자') from ids;
insert into test_results select is(public.quote_pdf_wait(token),0,'토큰으로 PDF 제한 확인') from ids;
insert into test_results select ok(public.shared_minutes(share) is not null,'A 회의록 공유 링크') from ids;
insert into test_results select is(public.shared_minutes_pdf_wait(share),0,'A 공유 회의록 PDF 제한') from ids;
reset role;

-- 가입: 초대 없이는 어디에도 신청할 수 없다.
set local role authenticated;
select pg_temp.login_as(8);
insert into test_results select throws_ok($q$select public.join_with_invite(repeat('0',48),'검토-외부')$q$,'22023','invalid_invite','초대 없는 가입 차단');
-- B 안에서의 이관과 본인 탈퇴
select pg_temp.login_as(5);
insert into test_results select is(public.member_change('requestTransfer',(select mid from actors where n=6)),
  'ok','A에 이관이 진행 중이어도 B는 따로 요청');
select pg_temp.login_as(7);
insert into test_results select is(public.member_change('withdraw',(select mid from actors where n=7)),'ok','B 회원 본인 탈퇴');
reset role;
insert into test_results select is((select count(*) from public.member_events where company_id=(select b from ids)
  and action='withdraw'),1::bigint,'탈퇴 이력은 B에 남음');
insert into test_results select throws_ok(format('update public.profiles set role=''owner'' where id=%L',
  (select mid from actors where n=6)),'23505',null,'대표는 공간마다 한 명');
insert into test_results select throws_ok($q$insert into public.project_folders(name) values('검토-공간 없음')$q$,
  '23502',null,'공간을 정하지 못하면 저장 실패');

-- 예약 작업은 로그인이 없어도 공간마다 처리한다.
update private.transfers set requested_at=requested_at-interval '200 hours',expires_at=expires_at-interval '200 hours'
  where status='pending';
update public.profiles set withdrawn_at=withdrawn_at-interval '800 hours',purge_at=purge_at-interval '800 hours'
  where id=(select mid from actors where n=7);
select set_config('request.jwt.claims','',true);
select private.expire_members();
insert into test_results select is((select count(*) from private.transfers t, ids
  where t.company_id in (ids.a,ids.b) and t.status='expired'),2::bigint,'두 공간의 이관 만료');
insert into test_results select ok(not exists(select from public.member_events e join public.profiles p on p.id=e.member_id
  where e.company_id<>p.company_id),'이력의 공간은 대상 회원의 공간');

insert into test_results select ok(not exists(select from public.profiles where id=(select mid from actors where n=7))
  and exists(select from public.member_events where company_id=(select b from ids) and action='autoPurge'),
  'B의 탈퇴 회원 자동 삭제');

-- 공간이 둘일 때의 휴지통 복원·영구 삭제와 이관 수락
set local role authenticated;
select pg_temp.login_as(5);
update ids set b_quote=public.create_quote();
update ids set b_batch=(public.move_to_trash(jsonb_build_object('kind','quote','id',b_quote))->>'batchId')::uuid;
insert into test_results select is(public.restore_trash(jsonb_build_object('batchId',b_batch,'kind','batch','count',1))->>'ok',
  'true','B 휴지통 복원') from ids;
update ids set b_batch=(public.move_to_trash(jsonb_build_object('kind','quote','id',b_quote))->>'batchId')::uuid;
insert into test_results select is(public.purge_trash(jsonb_build_object('batchId',b_batch,'kind','batch','count',1,
  'minutesIds','[]'::jsonb))->>'ok','true','B 휴지통 영구 삭제') from ids;
insert into test_results select is(public.member_change('requestTransfer',(select mid from actors where n=6)),
  'ok','B 이관 다시 요청');
select pg_temp.login_as(6);
insert into test_results select is(public.member_change('accept',(public.account_state()->'transfer'->>'id')::uuid),
  'ok','B 이관 수락');
reset role;
insert into test_results select is((select string_agg(display_name,',' order by display_name) from public.profiles
  where role='owner' and id in (select mid from actors)),'검토-회원1,검토-회원6','대표는 B에서만 바뀜');

-- 구조 검사: 함수와 표가 늘 때 빠뜨리면 실패한다.
insert into test_results select is((select coalesce(string_agg(proname,',' order by proname),'') from pg_proc
  where pronamespace='public'::regnamespace and proname<>all(array[
    'account_state','change_quote_alias','confirm_recheck','create_folder','create_minutes_copy',
    'create_quote','create_quote_copy','customer_quote','duplicate_minutes','duplicate_quote','editor_minutes',
    'editor_quote','excel_export_wait','leave_minutes','leave_quote','list_document_trash','list_minutes_rows',
    'list_quote_rows','list_trash','member_change','member_directory','minutes_export_wait','move_to_trash',
    'my_membership','open_new_minutes','open_new_quote','profile_photo_visible','publish_quote',
    'published_token','purge_trash','quote_pdf_wait','record_login','restore_trash','review_membership',
    'save_minutes','save_profile','save_quote','save_supplier','set_minutes_task_status','set_quote_alias',
    'share_minutes','shared_minutes','shared_minutes_pdf_wait','start_recheck','team_members','trashed_minutes',
    'trashed_quote','unpublish_quote','unshare_minutes','watch_minutes','watch_quote',
    -- 서버·예약 작업 전용: 회원의 공간과 무관한 정리 작업
    'cleanup_ticket','finish_cleanup','take_cleanup','profile_photo_path','unused_supplier_images',
    -- 가입·초대·공간 삭제: 134_workspaces.sql에서 확인
    'close_company','create_invite','create_workspace','invite_preview','invite_state','join_with_invite',
    'leave_closed_company','restore_company','revoke_invite',
    -- 알림: 140_notifications.sql에서 확인
    'my_notifications','see_notifications',
    -- 일정: 136_schedule.sql에서 확인
    'company_members','delete_event','list_schedule','save_event',
    -- 연차: 138_leave.sql에서 확인
    'add_leave_adjustment','cancel_leave','decide_leave','delete_company_holiday','delete_leave',
    'delete_leave_adjustment',
    'leave_admin','list_leaves','my_leave','request_leave','save_company_holiday','set_hire_date',
    'set_leave_settings','set_leave_total'])),
  '','모든 public 함수를 이 시험에서 확인');
insert into test_results select is((select coalesce(string_agg(proname,',' order by proname),'') from pg_proc
  where pronamespace='private'::regnamespace and prosecdef and pg_get_userbyid(proowner)<>'app_tenant'
  and proname<>all(array[
    -- 본인 확인·가입
    'session_user_id','current_company','sole_company','is_approved_member','is_owner_mfa','my_membership',
    'account_state','start_recheck','confirm_recheck','rechecked','record_login','company_open',
    'create_workspace','invite_preview','join_with_invite','close_company','restore_company','leave_closed_company',
    -- auth·storage를 읽으며 공간이나 본인으로 직접 거름
    'member_directory','save_profile','supplier_image','record_quote_change',
    -- 로그인 없는 링크(토큰)와 서버 정리 작업
    'customer_quote','shared_minutes','shared_minutes_pdf_wait','quote_pdf_wait',
    'profile_photo_path','unused_supplier_images','cleanup_ticket','take_cleanup','finish_cleanup'])),
  '','definer 함수는 app_tenant 소유이거나 예외 목록');
insert into test_results select ok(not rolsuper and not rolbypassrls and not rolcanlogin,'전용 역할은 RLS를 받음')
  from pg_roles where rolname='app_tenant';
insert into test_results select ok(not has_function_privilege('app_tenant','private.customer_quote(text)','execute')
  and not has_function_privilege('app_tenant','private.take_cleanup(uuid)','execute')
  and not has_function_privilege('app_tenant','private.expire_members()','execute'),'전용 역할은 서버 전용 함수를 못 부름');
insert into test_results select is((select coalesce(string_agg(c.oid::regclass::text,','),'')
  from pg_class c join pg_attribute x on x.attrelid=c.oid and x.attname='company_id' and not x.attisdropped
  where c.relkind='r' and c.relnamespace in ('public'::regnamespace,'private'::regnamespace)
    and not exists(select from pg_policy p where p.polrelid=c.oid and p.polname='company_wall' and not p.polpermissive)),
  '','공간 열이 있는 표에는 제한 정책');
insert into test_results select is((select coalesce(string_agg(c.oid::regclass::text,','),'') from pg_class c
  where c.relkind='r' and c.relnamespace in ('public'::regnamespace,'private'::regnamespace)
    and has_table_privilege('app_tenant',c.oid,'select')
    -- 회원·본인 단위로만 쓰는 표
    and c.relname not in ('companies','rechecks','logins','member_cleanup','export_windows')
    and not exists(select from pg_policy p where p.polrelid=c.oid and p.polname='company_wall' and not p.polpermissive)),
  '','전용 역할이 읽는 업무 표에는 제한 정책');

insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
