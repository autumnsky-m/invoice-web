-- C를 적용하기 전의 035-B 상태로 되돌린다. 공유 사본과 사용 중인 제한 기록은 삭제하지 않는다.
do $rollback$
begin
  set local lock_timeout='2s';
  lock table public.minutes_shares,private.export_windows in access exclusive mode;
  if exists(select from public.minutes_shares) or exists(
    select from private.export_windows where kind in ('minutes_pdf','minutes_word','minutes_shared_pdf')
  ) then
    raise exception '공유 사본이나 회의록 내보내기 기록이 남아 중단합니다.';
  end if;

  drop function public.share_minutes(uuid,text,bigint,uuid),
    public.unshare_minutes(uuid,uuid),
    public.minutes_export_wait(text),
    public.shared_minutes(text),
    public.shared_minutes_pdf_wait(text);
  drop function private.shared_minutes_pdf_wait(text),
    private.shared_minutes(text),
    private.minutes_export_wait(text),
    private.unshare_minutes(uuid,uuid),
    private.share_minutes(uuid,text,bigint,uuid),
    private.public_minutes(uuid);

  create or replace function private.minutes_share_info(p_id uuid,p_detail boolean)
returns jsonb language sql stable security invoker set search_path=''
as $$
  select jsonb_build_object('status','draft') ||
    case when p_detail then jsonb_build_object('share',null) else '{}'::jsonb end
$$;
  drop table public.minutes_shares;
  alter table private.export_windows drop constraint export_windows_kind_check,
    add constraint export_windows_kind_check check (kind in ('pdf','excel'));

  create or replace function private.export_wait(p_kind text,p_id uuid) returns integer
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
end $rollback$;
