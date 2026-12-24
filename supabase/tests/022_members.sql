-- 실제 데이터와 섞이지 않도록 무작위 시험 계정과 세션만 만들고 전부 되돌린다.
begin;
do $guard$ begin
  if exists (select from public.profiles where role='owner') then
    raise exception '대표 계정이 없는 격리된 시험 DB에서만 실행하세요';
  end if;
end $guard$;
create extension if not exists pgtap with schema extensions;
set local search_path = pg_temp, extensions, public, pg_catalog;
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
insert into auth.sessions (id,user_id,aal,factor_id,created_at)
  select sid,uid,(case when n in (1,2) then 'aal2' else 'aal1' end)::auth.aal_level,
    case when n in (1,2) then factor end,clock_timestamp() from actors;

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

select plan(36);
select ok(not has_function_privilege('authenticated','public.profile_photo_path(uuid)','execute'),'회원의 파일 경로 접근 차단');
select ok(has_function_privilege('service_role','public.profile_photo_path(uuid)','execute'),'서버 전용 경로 조회');
select ok(not has_function_privilege('anon','public.member_change(text,uuid)','execute'),'비로그인 차단');
select ok(not has_function_privilege('authenticated','public.take_cleanup(uuid)','execute'),'정리 큐 접근 차단');
select pg_temp.login_as(1,'aal2');
select is(public.member_change('promote',(select mid from actors where n=3)),'recheck','재확인 필수');
create temporary table proof as select public.start_recheck() as token;
select ok(not public.confirm_recheck((select token from proof)),'같은 세션 거절');
select pg_temp.login_as(2,'aal2');
select ok(not public.confirm_recheck((select token from proof)),'다른 계정 거절');
insert into auth.sessions(id,user_id,created_at) select gen_random_uuid(),uid,clock_timestamp() from actors where n=1;
select pg_temp.login_as(1,'aal2');
select set_config('request.jwt.claims',jsonb_set(auth.jwt(),'{session_id}',to_jsonb((select s.id from auth.sessions s join actors a on a.uid=s.user_id where a.n=1 and a.sid<>s.id)))::text,true);
select ok(public.confirm_recheck((select token from proof)),'새 로그인 확인');
select ok(not public.confirm_recheck((select token from proof)),'재사용 거부');
select pg_temp.login_as(1,'aal2');
select is(public.member_change('withdraw',(select mid from actors where n=1)),'stale','대표 탈퇴 차단');
select is(public.member_change('promote',(select mid from actors where n=3)),'ok','지정');
select is(public.member_change('demote',(select mid from actors where n=3)),'ok','해제');
select is(public.member_change('requestTransfer',(select mid from actors where n=2)),'ok','이관');
select is(public.member_change('requestTransfer',(select mid from actors where n=2)),'stale','대기 한 건');
update private.transfers set requested_at=now()-interval '168 hours',expires_at=now() where status='pending';
select private.expire_members();
select is((select status from private.transfers where status='expired'),'expired','168시간 만료');
select public.member_change('requestTransfer',(select mid from actors where n=2));
select pg_temp.login_as(2);
select is(public.member_change('accept',(select id from private.transfers where status='pending')),'mfa','OTP 필수');
select pg_temp.login_as(2,'aal2');
select public.start_recheck();
update private.rechecks set confirmed_at=clock_timestamp()-interval '10 minutes' where member_id=(select mid from actors where n=2);
select is(public.member_change('accept',(select id from private.transfers where status='pending')),'recheck','10분 경계');
update private.rechecks set confirmed_at=clock_timestamp() where member_id=(select mid from actors where n=2);
select is(public.member_change('accept',(select id from private.transfers where status='pending')),'ok','수락');
select pg_temp.login_as(1,'aal2');
select ok(not private.is_owner_mfa(),'기존 세션 차단');
select pg_temp.login_as(2,'aal2');
select public.save_profile(' 새 이름 ','{}');
select is(public.my_membership()->>'signupName','신청2','가입 이름 유지');
select is(public.my_membership()->>'name','새 이름','표시 이름');
insert into public.quotes(author_id,status,document_number,share_token,supplier_snapshot)
  select mid,'published','가입자 테스트',repeat('a',48),'{}' from actors where n=7;
select is(public.member_change('remove',(select mid from actors where n=7)),'ok','중지 후 삭제');
select ok((select display_name is null and signup_name is null and user_id is null from public.profiles where id=(select mid from actors where n=7)),'익명화');
select public.review_membership((select mid from actors where n=6),'reject');
update public.profiles set rejected_at=now()-interval '720 hours',purge_at=now() where id=(select mid from actors where n=6);
select ok(not exists(select from public.member_directory() where id=(select mid from actors where n=6)),'만료 후 조회 불가');
select private.expire_members();
select ok(not exists(select from public.profiles where id=(select mid from actors where n=6)),'720시간 후 삭제');
select ok(exists(select from public.member_events where action='autoPurge' and member_id is null),'익명 처리 기록');
select ok(exists(select from private.member_cleanup where user_id=(select uid from actors where n=6)),'계정 정리 대기');
update public.profiles set withdrawn_at=now()-interval '720 hours',purge_at=now() where id=(select mid from actors where n=7);
select private.expire_members();
select ok(exists(select from public.quotes where share_token=repeat('a',48) and status='published' and author_id is null),'작성자 영구 삭제 후 발행본과 링크 유지');
select public.member_change('requestTransfer',(select mid from actors where n=1));
select is(public.member_change('cancel',(select id from private.transfers where status='pending')),'ok','요청자 취소');
select public.member_change('requestTransfer',(select mid from actors where n=1));
select pg_temp.login_as(1,'aal2');
select is(public.member_change('decline',(select id from private.transfers where status='pending')),'ok','수신자 거절');
select pg_temp.login_as(2,'aal2');
select public.member_change('requestTransfer',(select mid from actors where n=1));
select is(public.member_change('demote',(select mid from actors where n=1)),'ok','수신자 자격 해제');
select ok(not exists(select from private.transfers where status='pending'),'대기 이관 자동 취소');
select pg_temp.login_as(1,'aal2');
select is(public.member_change('withdraw',(select mid from actors where n=1)),'ok','이전 대표 본인 탈퇴');
select ok(not private.is_approved_member(),'기존 세션 업무 차단');
select private.take_cleanup(private.cleanup_ticket());
select private.finish_cleanup((select id from private.member_cleanup where user_id=(select uid from actors where n=1)));
select ok(exists(select from private.member_cleanup where user_id=(select uid from actors where n=1)),'계정 삭제 실패 시 재시도');
select ok(jsonb_array_length(private.take_cleanup(private.cleanup_ticket()))>=1,'다음 실행에서 다시 수집');
select * from finish();
rollback;
