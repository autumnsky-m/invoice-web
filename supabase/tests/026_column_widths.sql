-- 실제 데이터와 섞이지 않도록 무작위 시험 계정과 세션만 만들고 전부 되돌린다.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
create temporary table test_results (line text);
grant insert on test_results to authenticated, service_role;
create temporary table actors as
select 1 as n, gen_random_uuid() as uid, gen_random_uuid() as sid, gen_random_uuid() as mid;
grant select on actors to authenticated;
insert into auth.users (id,email,email_confirmed_at,is_anonymous)
  select uid,uid::text || '@example.invalid',now(),false from actors;
insert into auth.identities (user_id,provider,provider_id,identity_data)
  select uid,'google',uid::text,jsonb_build_object('sub',uid::text) from actors;
insert into auth.sessions (id,user_id,aal) select sid,uid,'aal1'::auth.aal_level from actors;
insert into public.profiles(id,user_id,signup_name,display_name,role,status)
  select mid,uid,'신청','시험','member','approved' from actors;
select set_config('request.jwt.claims', jsonb_build_object('sub',uid,'session_id',sid,
  'role','authenticated','aal','aal1','amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,true)
from actors;
update public.supplier set company_name='시험 공급자' where id=1;

-- 저장할 본문. widths를 넘기지 않으면 columnWidths 키가 없다.
create function pg_temp.body(widths jsonb default null)
returns jsonb language sql as $$
  select jsonb_build_object('title','시험','clientName','광고주','eventPeriod','','venue','',
    'paymentTerms','','issueDate','2026-12-26','notice','','validDays',7,'managementRate',0,
    'profitRate',0,'roundingUnit',1,'plans',jsonb_build_array(jsonb_build_object(
      'id',gen_random_uuid(),'name','1안','items',jsonb_build_array(jsonb_build_object(
        'id',gen_random_uuid(),'category','인건비','name','PM','description','','quantity',1,
        'days',1,'unitPrice',1000,'excluded',false,'note','')))))
    || case when widths is null then '{}'::jsonb else jsonb_build_object('columnWidths',widths) end
$$;
create temporary table widths as select
  '{"name":150,"quantity":60,"days":60,"unitPrice":150,"amount":160,"note":100}'::jsonb as value;
create temporary table made (label text primary key, id uuid);
grant select on widths to authenticated, service_role;
grant select,insert on made to authenticated, service_role;
grant execute on function pg_temp.body(jsonb) to authenticated;
select plan(15);

set local role authenticated;
insert into made select 'quote', public.open_new_quote('{}');
insert into test_results select is(
  public.save_quote((select id from made where label='quote'),pg_temp.body((select value from widths)),1)->>'ok',
  'true','너비와 함께 저장');
insert into test_results select is((select column_widths from public.quotes where id=(select id from made where label='quote')),
  (select value from widths),'승인 회원이 너비를 읽음');
insert into test_results select is(public.editor_quote((select id from made where label='quote'))->'columnWidths',
  (select value from widths),'작성 화면 조회에 포함');

select public.save_quote((select id from made where label='quote'),pg_temp.body(),2);
insert into test_results select is((select column_widths from public.quotes where id=(select id from made where label='quote')),
  (select value from widths),'키가 없는 저장은 너비 유지');

insert into test_results select is(
  public.save_quote((select id from made where label='quote'),
    pg_temp.body((select value||'{"amount":100}'::jsonb from widths)),3)->>'reason',
  'invalid','최소값보다 좁은 금액 거절');
insert into test_results select is(
  public.save_quote((select id from made where label='quote'),
    pg_temp.body((select value||'{"name":500}'::jsonb from widths)),3)->>'reason',
  'invalid','내역이 좁아지는 너비 거절');
insert into test_results select is(
  public.save_quote((select id from made where label='quote'),
    pg_temp.body((select value||'{"description":200}'::jsonb from widths)),3)->>'reason',
  'invalid','모르는 열 거절');

insert into made select 'duplicate', public.duplicate_quote((select id from made where label='quote'));
insert into test_results select is((select column_widths from public.quotes where id=(select id from made where label='duplicate')),
  (select value from widths),'복제할 때 너비 복사');
insert into made select 'copy',
  (public.create_quote_copy(pg_temp.body((select value from widths)))->>'id')::uuid;
insert into test_results select is((select column_widths from public.quotes where id=(select id from made where label='copy')),
  (select value from widths),'새 견적으로 저장할 때 너비 유지');

select public.save_quote((select id from made where label='duplicate'),pg_temp.body('null'::jsonb),1);
insert into test_results select ok((select column_widths is null from public.quotes where id=(select id from made where label='duplicate')),
  '초기화하면 비움');
insert into test_results select ok(not public.editor_quote((select id from made where label='duplicate')) ? 'columnWidths',
  '값이 없으면 키를 넣지 않음');

insert into test_results select is(
  public.publish_quote((select id from made where label='quote'),pg_temp.body((select value from widths)),3,
    (select revision from public.supplier where id=1))->>'ok',
  'true','너비와 함께 발행');

reset role;
insert into test_results select throws_ok(
  $q$update public.quotes set column_widths=null where id=(select id from made where label='quote')$q$,
  '23514',null,'발행본의 너비 잠금');
create temporary table token as
  select share_token from public.quotes where id=(select id from made where label='quote');
grant select on token to service_role;
set local role service_role;
insert into test_results select is(public.customer_quote((select share_token from token))->'columnWidths',
  (select value from widths),'고객 조회에 포함');
reset role;
insert into test_results select ok(not has_function_privilege('authenticated','private.valid_column_widths(jsonb)','execute'),
  '검사 함수는 직접 실행 불가');
insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
