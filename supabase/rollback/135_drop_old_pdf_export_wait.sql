-- 20270102094200을 되돌립니다. 133·134를 되돌리기 전에 먼저 실행합니다.
begin;
create function private.pdf_export_wait(p_number text)
returns integer language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  select id into strict target from public.quotes where document_number=p_number
    and status='published' and trash_batch_id is null and private.company_open(company_id) for share;
  return private.export_wait('pdf',target);
exception when no_data_found or too_many_rows then return -1;
end $$;
create function public.pdf_export_wait(p_number text)
returns integer language sql security invoker set search_path='' as $$
  select private.pdf_export_wait(p_number)
$$;
revoke all on function public.pdf_export_wait(text), private.pdf_export_wait(text)
  from public, anon, authenticated, service_role;
grant execute on function public.pdf_export_wait(text), private.pdf_export_wait(text) to service_role;
commit;
