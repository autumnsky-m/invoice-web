-- T035-C. 공유 사본과 접근용 토큰을 편집 본문에서 분리한다.
set local lock_timeout='2s';

create table public.minutes_shares (
  minutes_id uuid primary key references public.minutes(id) on delete cascade,
  link_id uuid not null unique default gen_random_uuid(),
  token text not null unique check (token ~ '^[0-9a-f]{48}$'),
  public jsonb not null check (jsonb_typeof(public)='object'),
  expires_at timestamptz not null,
  updated_at timestamptz not null
);
alter table public.minutes_shares enable row level security;
revoke all on public.minutes_shares from public,anon,authenticated,service_role;
create policy internal_only on public.minutes_shares as restrictive for all to public
  using (false) with check (false);

-- src/lib/minutes/public.ts와 같은 허용 목록. 중첩 본문은 parse_minutes에서 검증한다.
create function private.public_minutes(p_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'meetingDate',m.body->'meetingDate','startTime',m.body->'startTime',
    'endTime',m.body->'endTime','location',m.body->'location',
    'agenda',m.body->'agenda','author',m.body->'author',
    'writtenOn',m.body->'writtenOn','attendees',m.body->'attendees',
    'topics',m.body->'topics','decisions',m.body->'decisions',
    'unresolved',m.body->'unresolved','nextAgenda',m.body->'nextAgenda',
    'remarks',m.body->'remarks',
    'tasks',coalesce((select jsonb_agg(jsonb_build_object(
      'content',t.content,'assignee',t.assignee,'due',t.due) order by t.position)
      from public.minutes_tasks t where t.minutes_id=m.id),'[]'::jsonb))
  from public.minutes m where m.id=p_id and m.trash_batch_id is null
$$;

-- 목록과 열람 신호에는 공유 상태만 포함한다. 공유 중인 편집기에서만 사본을 비교한다.
create or replace function private.minutes_share_info(p_id uuid,p_detail boolean)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('status',
    case when s.minutes_id is null then 'draft' when active then 'shared' else 'expired' end)
    || case when p_detail then jsonb_build_object('share',case when active then
      jsonb_build_object('linkId',s.link_id,'token',s.token,'expiresAt',s.expires_at,
        'updatedAt',s.updated_at,'public',s.public) end) else '{}'::jsonb end
  from (values(p_id)) as item(id)
  left join public.minutes_shares s on s.minutes_id=item.id
  cross join lateral (select s.expires_at > statement_timestamp() as active) as validity
$$;

-- 본문, 업무, 공유본을 한 번에 반영한다. 같은 문서의 모든 변경은 부모 행부터 잠근다.
create function private.share_minutes(p_id uuid,p_body text,p_revision bigint,p_link uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  active_link uuid;
  previous_expiry timestamptz;
  saved jsonb;
  snapshot jsonb;
  publication_time timestamptz;
begin
  perform private.require_member();
  perform 1 from public.minutes where id=p_id and trash_batch_id is null for update;
  if not found then return '{"ok":false,"reason":"not_found"}'; end if;
  select link_id,expires_at into active_link,previous_expiry from public.minutes_shares
    where minutes_id=p_id and expires_at>clock_timestamp();
  if p_link is distinct from active_link then
    return '{"ok":false,"reason":"share_changed"}';
  end if;

  saved := private.save_minutes(p_id,p_body,p_revision);
  if saved->>'ok' is distinct from 'true' then return saved; end if;
  snapshot := private.public_minutes(p_id);
  publication_time := clock_timestamp();
  if p_link is null then
    insert into public.minutes_shares(minutes_id,token,public,updated_at,expires_at)
      values(p_id,encode(extensions.gen_random_bytes(24),'hex'),snapshot,
        publication_time,publication_time+interval '720 hours')
      on conflict(minutes_id) do update set link_id=excluded.link_id, token=excluded.token,
        public=excluded.public,updated_at=excluded.updated_at,expires_at=excluded.expires_at;
  else
    -- 본문을 저장하는 사이 만료되면 위 저장까지 취소한다.
    if previous_expiry<=publication_time then raise sqlstate 'P3501'; end if;
    update public.minutes_shares set public=snapshot,updated_at=publication_time
      where minutes_id=p_id and link_id=p_link;
    if not found then raise sqlstate 'P3501'; end if;
  end if;
  return saved || private.minutes_share_info(p_id,true);
exception when sqlstate 'P3501' then
  return '{"ok":false,"reason":"share_changed"}';
end $$;

create function private.unshare_minutes(p_id uuid,p_link uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform private.require_member();
  perform 1 from public.minutes where id=p_id and trash_batch_id is null for update;
  if not found then return '{"ok":false,"reason":"not_found"}'; end if;
  delete from public.minutes_shares
    where minutes_id=p_id and link_id=p_link and expires_at>clock_timestamp();
  if not found then return '{"ok":false,"reason":"share_changed"}'; end if;
  return '{"ok":true}';
end $$;

create function private.shared_minutes(p_token text)
returns jsonb language sql security definer set search_path='' as $$
  select s.public from public.minutes_shares s
  join public.minutes m on m.id=s.minutes_id
  where s.token=p_token and m.trash_batch_id is null and s.expires_at>clock_timestamp()
$$;

create function private.minutes_export_wait(p_format text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.require_member();
begin
  if p_format is null or p_format not in ('word','pdf') then return -1; end if;
  return private.export_wait('minutes_'||p_format,actor);
end $$;

create function private.shared_minutes_pdf_wait(p_token text)
returns integer language plpgsql security definer set search_path='' as $$
declare
  doc uuid;
  target uuid;
  deadline timestamptz;
  wait_seconds integer;
begin
  -- 공유 갱신·중지와 같은 순서로 부모 행을 잠근 뒤 현재 링크를 다시 읽는다.
  select m.id into doc from public.minutes m join public.minutes_shares s on s.minutes_id=m.id
    where s.token=p_token and m.trash_batch_id is null and s.expires_at>clock_timestamp()
    for share of m;
  if not found then return -1; end if;
  select link_id,expires_at into target,deadline from public.minutes_shares
    where minutes_id=doc and token=p_token and expires_at>clock_timestamp() for share;
  if not found then return -1; end if;
  wait_seconds := private.export_wait('minutes_shared_pdf',target);
  if clock_timestamp()>=deadline then raise sqlstate 'P3502'; end if;
  return wait_seconds;
exception when sqlstate 'P3502' then
  -- 한도 기록 잠금을 기다리는 동안 만료됐다면 추가한 기록도 취소한다.
  return -1;
end $$;

-- 최초 공유에서는 호출자가 기존 링크 ID를 생략할 수 있다.
create function public.share_minutes(p_id uuid,p_body text,p_revision bigint,p_link uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.share_minutes(p_id,p_body,p_revision,p_link)
$$;
create function public.unshare_minutes(p_id uuid,p_link uuid)
returns jsonb language sql security invoker set search_path='' as $$
  select private.unshare_minutes(p_id,p_link)
$$;
create function public.shared_minutes(p_token text)
returns jsonb language sql security invoker set search_path='' as $$
  select private.shared_minutes(p_token)
$$;
create function public.minutes_export_wait(p_format text)
returns integer language sql security invoker set search_path='' as $$
  select private.minutes_export_wait(p_format)
$$;
create function public.shared_minutes_pdf_wait(p_token text)
returns integer language sql security invoker set search_path='' as $$
  select private.shared_minutes_pdf_wait(p_token)
$$;

revoke all on function
  private.public_minutes(uuid),private.minutes_share_info(uuid,boolean),
  private.share_minutes(uuid,text,bigint,uuid),public.share_minutes(uuid,text,bigint,uuid),
  private.unshare_minutes(uuid,uuid),public.unshare_minutes(uuid,uuid),
  private.minutes_export_wait(text),public.minutes_export_wait(text),
  private.shared_minutes(text),public.shared_minutes(text),
  private.shared_minutes_pdf_wait(text),public.shared_minutes_pdf_wait(text)
  from public,anon,authenticated,service_role;
grant execute on function
  private.share_minutes(uuid,text,bigint,uuid),public.share_minutes(uuid,text,bigint,uuid),
  private.unshare_minutes(uuid,uuid),public.unshare_minutes(uuid,uuid),
  private.minutes_export_wait(text),public.minutes_export_wait(text) to authenticated;
grant execute on function
  private.shared_minutes(text),public.shared_minutes(text),
  private.shared_minutes_pdf_wait(text),public.shared_minutes_pdf_wait(text) to service_role;

-- 기존 견적의 한도를 유지하며 회의록 파일 유형별로 별도 계산한다.
create or replace function private.export_wait(p_kind text,p_id uuid) returns integer
language plpgsql set search_path='' as $$
declare
  recent timestamptz[];
  checked_at timestamptz;
  capacity integer := case when p_kind in ('pdf','minutes_shared_pdf') then 20 else 10 end;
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

-- 기존 내보내기 테이블 잠금은 맨 마지막에 짧게 유지한다.
alter table private.export_windows
  drop constraint export_windows_kind_check,
  add constraint export_windows_kind_check check
    (kind in ('pdf','excel','minutes_word','minutes_pdf','minutes_shared_pdf'));
