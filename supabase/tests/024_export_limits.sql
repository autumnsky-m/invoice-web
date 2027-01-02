-- 임의 계정과 가상 문서 한 건만 사용하고 전부 되돌린다.
begin;
create temporary table actors as
select n, gen_random_uuid() as uid, gen_random_uuid() as sid, gen_random_uuid() as mid,
  gen_random_uuid() as factor
from generate_series(1,2) n;
grant select on actors to authenticated;
insert into auth.users (id,email,email_confirmed_at,is_anonymous)
  select uid,uid::text || '@example.invalid',now(),false from actors;
insert into auth.identities (user_id,provider,provider_id,identity_data)
  select uid, 'google',uid::text,jsonb_build_object('sub',uid::text) from actors ;
insert into auth.sessions (id,user_id,created_at) select sid,uid,clock_timestamp() from actors;


insert into public.profiles(id,user_id,signup_name,display_name,role,status)
select mid,uid,'가상','가상','member','approved' from actors;
create function pg_temp.login_as(actor integer,level text default 'aal1')
returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub',uid,'session_id',sid,
    'role','authenticated','aal',level,'amr',jsonb_build_array(jsonb_build_object('method','oauth')))::text,true) from actors where n=actor
$$;

grant execute on function pg_temp.login_as(integer,text) to authenticated;
create temporary table example as
  select id,num,replace(gen_random_uuid()::text,'-','')||substr(num,1,8)||substr(num,1,8) token
  from (select gen_random_uuid() id,gen_random_uuid()::text num) source;
grant select on example to service_role;
insert into public.quotes(id,document_number,share_token,status,supplier_snapshot)
 select id,num,token,'published','{}' from example;

set local role authenticated;
select pg_temp.login_as(1);
do $$
begin
  for n in 1..10 loop
    if public.excel_export_wait() is distinct from 0 then raise exception 'excel slot'; end if;
  end loop;
  if not coalesce(public.excel_export_wait() between 1 and 60,false) then raise exception 'excel limit'; end if;
  if has_function_privilege('authenticated','public.quote_pdf_wait(text)','execute')
    or has_table_privilege('authenticated','private.export_windows','select')
    or has_function_privilege('anon','public.excel_export_wait()','execute')
    then raise exception 'unexpected grant'; end if;
end $$;
select pg_temp.login_as(2);
do $$ begin
  if public.excel_export_wait() is distinct from 0 then raise exception 'other member'; end if;
end $$;
set local role service_role;
do $$
declare doc text:=(select token from example);
begin
  for n in 1..20 loop
    if public.quote_pdf_wait(doc) is distinct from 0 then raise exception 'pdf slot'; end if;
  end loop;
  if not coalesce(public.quote_pdf_wait(doc) between 1 and 60,false) then raise exception 'pdf limit'; end if;
  if public.quote_pdf_wait(doc||'-missing') is distinct from -1 then raise exception 'missing document'; end if;
end $$;
reset role;
update private.export_windows set hits=array_fill(clock_timestamp()-interval '60 seconds',array[20])
 where kind='pdf' and subject_id=(select id from example);
set local role service_role;
do $$ begin
  if public.quote_pdf_wait((select token from example)) is distinct from 0 then raise exception 'boundary'; end if;
end $$;
reset role;
select 'ok' as result;
rollback;
