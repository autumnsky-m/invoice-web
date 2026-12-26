-- 실제 데이터와 섞이지 않도록 무작위 시험 계정과 세션만 만들고 전부 되돌린다.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
create temporary table test_results (line text);
grant insert on test_results to authenticated;
create temporary table actors as
select n, gen_random_uuid() as uid, gen_random_uuid() as sid, gen_random_uuid() as mid
from generate_series(1,2) n;
grant select on actors to authenticated;
insert into auth.users (id,email,email_confirmed_at,is_anonymous)
  select uid,uid::text || '@example.invalid',now(),false from actors;
insert into auth.identities (user_id,provider,provider_id,identity_data)
  select uid,'google',uid::text,jsonb_build_object('sub',uid::text) from actors;
insert into auth.sessions (id,user_id,aal) select sid,uid,'aal1'::auth.aal_level from actors;
insert into public.profiles(id,user_id,signup_name,display_name,role,status)
  select mid,uid,'신청'||n,'시험'||n,'member','approved' from actors;
create function pg_temp.login_as(actor integer)
returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub',uid,'session_id',sid,
    'role','authenticated','aal','aal1','amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,true)
  from actors where n=actor
$$;
grant execute on function pg_temp.login_as(integer) to authenticated;
create temporary table made (label text primary key, id uuid);
grant select,insert on made to authenticated;
select plan(23);

set local role authenticated;
select pg_temp.login_as(1);
insert into made select 'first', public.open_new_quote('{}');
insert into test_results select is(public.open_new_quote('{}'),(select id from made where label='first'),'빈 견적 다시 사용');
insert into made select 'excluded', public.open_new_quote(array[(select id from made where label='first')]);
insert into test_results select isnt((select id from made where label='excluded'),(select id from made where label='first'),'복구본이 있는 견적 제외');
select pg_temp.login_as(2);
insert into made select 'other', public.open_new_quote('{}');
insert into test_results select ok((select id from made where label='other') not in
  (select id from made where label in ('first','excluded')),'다른 회원의 빈 견적은 쓰지 않음');

select pg_temp.login_as(1);
select public.watch_quote((select id from made where label='first'),gen_random_uuid());
select public.watch_quote((select id from made where label='excluded'),gen_random_uuid());
insert into made select 'unwatched', public.open_new_quote('{}');
insert into test_results select ok((select id from made where label='unwatched') not in
  (select id from made where label in ('first','excluded')),'열어 둔 견적 제외');

-- 별칭: 알고 있던 값과 같을 때만 바꾼다.
insert into test_results select is(public.change_quote_alias((select id from made where label='unwatched'),' 제안 ',''),
  '{"ok":true}'::jsonb,'별칭 저장');
insert into test_results select is((select alias from public.quotes where id=(select id from made where label='unwatched')),
  '제안','앞뒤 공백 제거');
insert into test_results select is(public.change_quote_alias((select id from made where label='unwatched'),'덮어쓰기',''),
  '{"ok":false,"reason":"alias_conflict","alias":"제안"}'::jsonb,'오래된 값으로는 덮지 않음');
insert into test_results select is(public.change_quote_alias((select id from made where label='unwatched'),'제안',''),
  '{"ok":true}'::jsonb,'같은 값은 충돌이 아님');
insert into test_results select is(public.change_quote_alias((select id from made where label='unwatched'),'',' 제안 '),
  '{"ok":true}'::jsonb,'별칭 비우기');
insert into test_results select is(public.change_quote_alias(gen_random_uuid(),'x',''),
  '{"ok":false,"reason":"not_found"}'::jsonb,'없는 견적');
insert into test_results select is((select revision from public.quotes where id=(select id from made where label='unwatched')),
  1::bigint,'별칭은 본문 버전 유지');

-- 별칭이 있거나 저장한 적이 있는 견적은 빈 견적이 아니다.
select public.change_quote_alias((select id from made where label='unwatched'),'메모','');
insert into made select 'after_alias', public.open_new_quote('{}');
insert into test_results select isnt((select id from made where label='after_alias'),
  (select id from made where label='unwatched'),'별칭 있는 견적 제외');
reset role;
update public.quotes set revision=2 where id=(select id from made where label='after_alias');
set local role authenticated;
insert into test_results select isnt(public.open_new_quote('{}'),(select id from made where label='after_alias'),
  '저장한 견적 제외');

-- 휴지통·복제본·품목이 있는 견적은 빈 견적이 아니다.
insert into made select 'trashed', public.open_new_quote('{}');
select public.move_to_trash(jsonb_build_object('kind','quote','id',(select id from made where label='trashed')));
insert into made select 'copied', public.open_new_quote('{}');
insert into test_results select isnt((select id from made where label='copied'),
  (select id from made where label='trashed'),'휴지통의 견적 제외');
reset role;
update public.quotes set copied_title='원본' where id=(select id from made where label='copied');
set local role authenticated;
insert into made select 'filled', public.open_new_quote('{}');
insert into test_results select isnt((select id from made where label='filled'),
  (select id from made where label='copied'),'복제본 제외');
reset role;
insert into public.quote_items(plan_id,position)
  select id,0 from public.quote_plans where quote_id=(select id from made where label='filled');
set local role authenticated;
insert into made select 'kept', public.open_new_quote('{}');
insert into test_results select isnt((select id from made where label='kept'),
  (select id from made where label='filled'),'품목이 있는 견적 제외');

-- 오래 둔 빈 견적을 다시 열면 작성일만 오늘이 되고 복구본의 기준인 수정 시각은 남는다.
reset role;
update public.quotes set issue_date='2020-01-01',created_at='2020-01-01Z',updated_at='2020-01-01Z'
  where id=(select id from made where label='kept');
set local role authenticated;
insert into test_results select is(public.open_new_quote('{}'),
  (select id from made where label='kept'),'오래 둔 빈 견적 다시 사용');
reset role;
insert into test_results select is((select updated_at from public.quotes where id=(select id from made where label='kept')),
  '2020-01-01Z'::timestamptz,'수정 시각 유지');
insert into test_results select is((select issue_date from public.quotes where id=(select id from made where label='kept')),
  (now() at time zone 'Asia/Seoul')::date,'작성일은 오늘');

-- 이름 길이
insert into test_results select throws_ok(
  $q$update public.profiles set display_name=repeat('가',31) where id=(select mid from actors where n=1)$q$,
  '23514',null,'표시 이름 31자 거절');
insert into test_results select lives_ok(
  $q$update public.profiles set display_name=repeat('가',30) where id=(select mid from actors where n=1)$q$,
  '표시 이름 30자 허용');
insert into test_results select ok(not has_function_privilege('anon','public.open_new_quote(uuid[])','execute'),
  '익명 새 견적 차단');
insert into test_results select ok(not has_function_privilege('anon','public.change_quote_alias(uuid,text,text)','execute'),
  '익명 별칭 차단');
insert into test_results select * from finish();
select count(*) filter (where line like 'ok %') as passed,
  coalesce(jsonb_agg(line) filter (where line not like 'ok %'),'[]') as failures
from test_results;
rollback;
