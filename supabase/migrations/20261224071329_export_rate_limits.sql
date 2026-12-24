-- 최근 60초 동안 실제 렌더링을 시작한 시각만 보관한다. 공유 토큰과 이메일은 저장하지 않는다.
create table private.export_windows (
  kind text not null check (kind in ('pdf','excel')),
  subject_id uuid not null,
  hits timestamptz[] not null default '{}',
  primary key (kind,subject_id)
);
alter table private.export_windows enable row level security;
revoke all on private.export_windows from public,anon,authenticated,service_role;
create policy internal_only on private.export_windows as restrictive for all to public
  using (false) with check (false);

-- 같은 링크 또는 같은 회원의 요청을 직렬화한다. 대기 시간은 남은 초를 올림한다.
create function private.export_wait(p_kind text,p_id uuid) returns integer
language plpgsql set search_path='' as $$
declare
  recent timestamptz[];
  checked_at timestamptz;
  capacity integer := case p_kind when 'pdf' then 20 else 10 end;
begin
  -- 정리 작업이 만료된 행을 지운 경우에만 다시 확보한다.
  loop
    insert into private.export_windows(kind,subject_id) values(p_kind,p_id)
      on conflict(kind,subject_id) do nothing;
    select hits into recent from private.export_windows
      where kind=p_kind and subject_id=p_id for update;
    exit when found;
  end loop;
  checked_at := clock_timestamp();
  recent := array(select hit from unnest(recent) as hit
    where hit > checked_at - interval '60 seconds' order by hit);
  if cardinality(recent)>=capacity then
    return greatest(1,ceil(extract(epoch from (recent[1]+interval '60 seconds'-checked_at)))::integer);
  end if;
  update private.export_windows set hits=array_append(recent,checked_at)
    where kind=p_kind and subject_id=p_id;
  return 0;
end $$;

-- Excel은 현재 승인된 회원 본인의 한도만 사용한다.
create function private.excel_export_wait() returns integer
language sql security definer set search_path='' as $$
  select private.export_wait('excel',private.require_member())
$$;
create function public.excel_export_wait() returns integer
language sql security invoker set search_path='' as $$
  select private.excel_export_wait()
$$;

-- PDF는 서버가 발행본에서 읽은 문서번호로만 확인한다. 발행 취소와 겹치면 -1을 돌려준다.
create function private.pdf_export_wait(p_number text) returns integer
language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  select id into target from public.quotes where document_number=p_number
    and status='published' and trash_batch_id is null for share;
  if not found then return -1; end if;
  return private.export_wait('pdf',target);
end $$;
create function public.pdf_export_wait(p_number text) returns integer
language sql security invoker set search_path='' as $$
  select private.pdf_export_wait(p_number)
$$;
revoke execute on function private.export_wait(text,uuid),
  private.excel_export_wait(),public.excel_export_wait(),
  private.pdf_export_wait(text),public.pdf_export_wait(text)
  from public,anon,authenticated,service_role;
grant execute on function private.excel_export_wait(),public.excel_export_wait() to authenticated;
grant execute on function private.pdf_export_wait(text),public.pdf_export_wait(text) to service_role;

select cron.schedule('invoice-export-window-cleanup','*/5 * * * *',
  $$delete from private.export_windows where hits[cardinality(hits)] <= now()-interval '60 seconds'$$);
