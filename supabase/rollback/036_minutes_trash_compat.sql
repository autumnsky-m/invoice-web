-- 회의록을 사용하는 앱이 없을 때만 직전 상태로 복귀한다.
begin;
set local lock_timeout='2s';
lock table public.minutes in share mode;
do $$ begin
  if exists(select from public.minutes) then raise exception 'minutes exist'; end if;
end $$;
drop function public.list_document_trash();
create or replace function public.list_trash()
returns table(batch_id uuid,folder_name text,manual boolean,deleted_at timestamptz,
  actor text,server_now timestamptz,quotes jsonb,minutes jsonb)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_trash() $$;
commit;
