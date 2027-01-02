-- 배포 중인 견적 전용 앱은 회의록이 든 묶음을 인식할 수 없다.
set local lock_timeout='2s';

create or replace function public.list_trash()
returns table(batch_id uuid,folder_name text,manual boolean,deleted_at timestamptz,
  actor text,server_now timestamptz,quotes jsonb,minutes jsonb)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_trash() where minutes = '[]'::jsonb $$;

-- 새 화면에서만 두 종류를 함께 조회한다. 회원 및 만료 검사는 같은 내부 함수에 둔다.
create function public.list_document_trash()
returns table(batch_id uuid,folder_name text,manual boolean,deleted_at timestamptz,
  actor text,server_now timestamptz,quotes jsonb,minutes jsonb)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_trash() $$;
revoke all on function public.list_document_trash() from public,anon,authenticated,service_role;
grant execute on function public.list_document_trash() to authenticated;
