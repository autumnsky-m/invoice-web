-- T035-B 직후에만 사용한다. C가 적용되었으면 C부터 되돌린다.
-- 사전 검사가 실패하면 아래 명령이 따로 실행되지 않도록 한 블록에 넣는다.
do $$
begin
  if to_regclass('public.minutes_shares') is not null then
    raise exception '공유 기능을 먼저 되돌려야 합니다.';
  end if;
  lock table public.minutes,public.minutes_tasks,private.minutes_viewers in access exclusive mode;
  if exists(select from public.minutes) or exists(select from public.minutes_tasks)
    or exists(select from private.minutes_viewers) then
    raise exception '회의록 자료가 있어 중단합니다. 자료 보존과 복구 방법을 먼저 확인하세요.';
  end if;

  drop function
    public.open_new_minutes(uuid[],text),
    public.duplicate_minutes(uuid),
    public.create_minutes_copy(text),
    public.save_minutes(uuid,text,bigint),
    public.set_minutes_task_status(uuid,text,bigint),
    public.editor_minutes(uuid),
    public.list_minutes_rows(),
    public.watch_minutes(uuid,uuid),
    public.leave_minutes(uuid);
  drop function
    private.open_new_minutes(uuid[],text),
    private.duplicate_minutes(uuid),
    private.create_minutes_copy(text),
    private.save_minutes(uuid,text,bigint),
    private.set_minutes_task_status(uuid,text,bigint),
    private.editor_minutes(uuid),
    private.list_minutes_rows(),
    private.watch_minutes(uuid,uuid),
    private.leave_minutes(uuid);
  drop function
    private.minutes_share_info(uuid,boolean),
    private.minutes_task_rows(uuid,boolean),
    private.parse_minutes(text,boolean),
    private.minutes_topics_valid(jsonb),
    private.minutes_marks_valid(jsonb);
  drop table private.minutes_viewers,public.minutes_tasks,public.minutes;
end $$;
