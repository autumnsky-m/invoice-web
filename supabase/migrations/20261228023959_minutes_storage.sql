-- T035-B. 문서에 기록한 이름과 로그인 회원의 연결을 분리한다.
-- 첫 저장 전 선택한 폴더는 본문에만 보관한다. 복제본에는 저장으로 확정된 소속만 전달한다.
set local lock_timeout='2s';
create table public.minutes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete set null,
  copied boolean not null default false,
  body jsonb not null check (jsonb_typeof(body)='object' and not (body ? 'tasks')),
  revision bigint not null default 1 check (revision>0),
  project_name text generated always as (
    case when revision=1 and not copied then '' else private.project_name(body->>'project') end
  ) stored not null,
  trash_batch_id uuid references public.trash_batches(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index minutes_author on public.minutes(author_id,created_at desc);
create index minutes_project on public.minutes(project_name) where trash_batch_id is null;
create index minutes_trash_batch on public.minutes(trash_batch_id);

create table public.minutes_tasks (
  id uuid primary key default gen_random_uuid(),
  minutes_id uuid not null references public.minutes(id) on delete cascade,
  position integer not null check (position>=0),
  content text not null check (char_length(content)<=2000),
  assignee text not null check (char_length(assignee)<=100),
  due text not null,
  status text not null check (status in ('pending','inProgress','done')),
  status_version bigint not null default 1 check (status_version>0),
  status_changed_by uuid references public.profiles(id) on delete set null,
  status_changed_at timestamptz,
  -- 기존 업무 두 건의 순서를 한 문장에서 교환할 수 있어야 한다.
  unique(minutes_id,position) deferrable initially immediate
);
create index minutes_tasks_status_actor on public.minutes_tasks(status_changed_by);

create table private.minutes_viewers (
  minutes_id uuid not null references public.minutes(id) on delete cascade,
  tab_id uuid not null,
  member_id uuid not null references public.profiles(id) on delete cascade,
  seen_at timestamptz not null default clock_timestamp(),
  primary key (member_id,tab_id)
);
create index minutes_viewers_recent on private.minutes_viewers(minutes_id,seen_at);

alter table public.minutes enable row level security;
alter table public.minutes_tasks enable row level security;
alter table private.minutes_viewers enable row level security;
revoke all on public.minutes,public.minutes_tasks,private.minutes_viewers
  from public,anon,authenticated,service_role;

create policy read_minutes on public.minutes for select to authenticated
  using ((select private.is_approved_member()) and trash_batch_id is null);
create policy read_minutes_tasks on public.minutes_tasks for select to authenticated
  using ((select private.is_approved_member()) and exists
    (select from public.minutes m where m.id=minutes_id and m.trash_batch_id is null));
create policy internal_only on private.minutes_viewers as restrictive for all to public
  using (false) with check (false);

grant select(id,project_name,copied,body,revision,trash_batch_id,created_at,updated_at)
  on public.minutes to authenticated;
grant select(id,minutes_id,position,content,assignee,due,status,status_version,status_changed_at)
  on public.minutes_tasks to authenticated;

-- 제목, 소제목, 세부 문단에서 같은 서식 규칙을 사용한다.
create function private.minutes_marks_valid(p_marks jsonb)
returns boolean language plpgsql immutable security invoker set search_path=''
as $$
declare mark jsonb;
begin
  if p_marks is null then return true; end if;
  if jsonb_typeof(p_marks)<>'array' then return false; end if;
  for mark in select value from jsonb_array_elements(p_marks) loop
    if jsonb_typeof(mark)<>'object'
      or mark-array['type','from','to','href']<>'{}'::jsonb
      or jsonb_typeof(mark->'type') is distinct from 'string'
      or mark->>'type' not in ('bold','italic','strike','highlight','code','link')
      or jsonb_typeof(mark->'from') is distinct from 'number'
      or jsonb_typeof(mark->'to') is distinct from 'number'
      or mark->>'from' !~ '^[0-9]+$' or mark->>'to' !~ '^[0-9]+$'
      or (mark->>'from')::numeric >= (mark->>'to')::numeric
      or (mark->>'to')::numeric > 9007199254740991
      or (mark->>'type'='link' and not (mark ? 'href'))
      or (mark ? 'href' and (
        jsonb_typeof(mark->'href')<>'string' or char_length(mark->>'href')>2000
        or (mark->>'href') !~* '^(https?://|mailto:)[^[:space:]]+$'
      ))
    then return false; end if;
  end loop;
  return true;
end $$;

-- 공유본에 들어갈 중첩 객체도 키를 제한한다. 새 필드를 추가할 때는
-- src/lib/validations/minutes.ts와 공개 데이터 허용 목록을 함께 검토한다.
create function private.minutes_topics_valid(p_topics jsonb)
returns boolean language plpgsql immutable security invoker set search_path=''
as $$
declare topic jsonb; subtopic jsonb; detail jsonb;
begin
  for topic in select value from jsonb_array_elements(p_topics) loop
    if jsonb_typeof(topic)<>'object'
      or topic-array['title','titleMarks','indent','role','note','subtopics']<>'{}'::jsonb
      or jsonb_typeof(topic->'title') is distinct from 'string' or char_length(topic->>'title')>300
      or jsonb_typeof(topic->'note') is distinct from 'string' or char_length(topic->>'note')>10000
      or jsonb_typeof(topic->'role') is distinct from 'string'
      or topic->>'role' not in ('','background','evidence','example','proposal','concern',
                                'response','decision','pending','reference')
      or (topic ? 'indent' and topic->'indent' not in ('0','1','2'))
      or not private.minutes_marks_valid(topic->'titleMarks')
      or jsonb_typeof(topic->'subtopics') is distinct from 'array'
    then return false; end if;
    for subtopic in select value from jsonb_array_elements(topic->'subtopics') loop
      if jsonb_typeof(subtopic)<>'object'
        or subtopic-array['title','titleMarks','indent','details']<>'{}'::jsonb
        or jsonb_typeof(subtopic->'title') is distinct from 'string'
        or char_length(subtopic->>'title')>300
        or (subtopic ? 'indent' and subtopic->'indent' not in ('0','1','2'))
        or not private.minutes_marks_valid(subtopic->'titleMarks')
        or jsonb_typeof(subtopic->'details') is distinct from 'array'
      then return false; end if;
      for detail in select value from jsonb_array_elements(subtopic->'details') loop
        if jsonb_typeof(detail)='string' then
          if char_length(detail #>> '{}')>10000 then return false; end if;
        elsif jsonb_typeof(detail)<>'object'
          or detail-array['text','kind','indent','checked','marks']<>'{}'::jsonb
          or jsonb_typeof(detail->'text') is distinct from 'string'
          or char_length(detail->>'text')>10000
          or jsonb_typeof(detail->'kind') is distinct from 'string'
          or detail->>'kind' not in ('paragraph','bullet','minor','number','check','quote','code','divider')
          or not (detail ? 'indent') or detail->'indent' not in ('0','1','2')
          or (detail ? 'checked' and jsonb_typeof(detail->'checked')<>'boolean')
          or not private.minutes_marks_valid(detail->'marks')
        then return false; end if;
      end loop;
    end loop;
  end loop;
  return true;
end $$;

-- JSONB는 원문의 공백과 키 순서를 바꾸므로 변환 전에 전송 바이트 수를 잰다.
create function private.parse_minutes(p_body text,p_blank boolean)
returns jsonb language plpgsql security invoker set search_path=''
as $$
declare
  doc jsonb;
  strings constant text[] := array['title','project','author','writtenOn','meetingDate',
    'startTime','endTime','location','agenda','memo','nextAgenda','remarks'];
  arrays constant text[] := array['attendees','topics','tasks','decisions','unresolved'];
  folder text;
begin
  if p_body is null or octet_length(p_body)>819200 then return null; end if;
  if p_body is not json object with unique keys then return null; end if;
  doc := p_body::jsonb;
  if jsonb_typeof(doc)<>'object' or doc-(strings || arrays)<>'{}'::jsonb
    or exists(select from unnest(strings) k where jsonb_typeof(doc->k) is distinct from 'string')
    or exists(select from unnest(arrays) k where jsonb_typeof(doc->k) is distinct from 'array')
    or char_length(doc->>'memo')>150000 or char_length(doc->>'title')>100
    or char_length(doc->>'author')>100 or char_length(doc->>'location')>200
    or char_length(doc->>'agenda')>2000 or char_length(doc->>'nextAgenda')>5000
    or char_length(doc->>'remarks')>5000
  then return null; end if;

  if p_blank then
    if exists(select from unnest(strings) k where k not in ('project','author','writtenOn') and doc->>k<>'')
      or exists(select from unnest(arrays) k where doc->k<>'[]'::jsonb)
    then return null; end if;
  elsif private.trim_text(doc->>'title')='' or doc->>'writtenOn'='' then
    return null;
  end if;
  if exists(select from unnest(array[doc->>'writtenOn',doc->>'meetingDate']) d
      where d<>'' and d !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
    or exists(select from unnest(array[doc->>'startTime',doc->>'endTime']) t
      where t<>'' and t !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
  then return null; end if;
  -- 달마다 다른 일수와 윤년까지 확인한다.
  perform nullif(doc->>'writtenOn','')::date, nullif(doc->>'meetingDate','')::date;

  if exists(select from jsonb_array_elements(doc->'attendees') a
      where jsonb_typeof(a)<>'string' or char_length(a #>> '{}')>100)
    or exists(select from jsonb_array_elements(doc->'decisions') d
      where jsonb_typeof(d)<>'string' or char_length(d #>> '{}')>2000)
    or exists(select from jsonb_array_elements(doc->'unresolved') u
      where jsonb_typeof(u)<>'object' or u-array['issue','reason']<>'{}'::jsonb
        or jsonb_typeof(u->'issue') is distinct from 'string'
        or jsonb_typeof(u->'reason') is distinct from 'string'
        or char_length(u->>'issue')+char_length(u->>'reason')>2000)
    or not private.minutes_topics_valid(doc->'topics')
  then return null; end if;

  if exists(select from jsonb_array_elements(doc->'tasks') t
      where jsonb_typeof(t)<>'object' or t-array['id','content','assignee','due','status']<>'{}'::jsonb
        or jsonb_typeof(t->'id') is distinct from 'string'
        or t->>'id' !~* '^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$'
        or jsonb_typeof(t->'content') is distinct from 'string' or char_length(t->>'content')>2000
        or jsonb_typeof(t->'assignee') is distinct from 'string' or char_length(t->>'assignee')>100
        or jsonb_typeof(t->'due') is distinct from 'string'
        or jsonb_typeof(t->'status') is distinct from 'string'
        or t->>'status' not in ('pending','inProgress','done'))
    or exists(select from jsonb_array_elements(doc->'tasks') t
      group by (t->>'id')::uuid having count(*)>1)
  then return null; end if;

  folder := private.project_name(doc->>'project');
  if folder<>'' and not (
    exists(select from public.project_folders f where f.name=folder)
    or exists(select from public.quotes q where q.project_name=folder and q.trash_batch_id is null)
    or exists(select from public.minutes m where m.project_name=folder and m.trash_batch_id is null)
  ) then return null; end if;
  return jsonb_set(doc,'{project}',to_jsonb(folder));
exception when data_exception then
  return null;
end $$;

-- 쓰기 순서는 회원 → 회의록 → 업무다. 상태만 바꾸는 요청도 부모 행을 먼저 확인한다.
create function private.open_new_minutes(p_exclude uuid[],p_body text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  actor uuid := private.require_member();
  doc jsonb := private.parse_minutes(p_body,true);
  blank_id uuid;
begin
  if doc is null then return null; end if;
  select m.id into blank_id from public.minutes m
    where m.author_id=actor and m.revision=1 and not m.copied and m.trash_batch_id is null
      and m.id <> all(coalesce(p_exclude,'{}'::uuid[]))
      and not exists(select from private.minutes_viewers v where v.minutes_id=m.id
        and v.seen_at>clock_timestamp()-interval '75 seconds')
    order by m.created_at desc,m.id limit 1 for update of m skip locked;
  -- 조회와 행 잠금 사이에 다른 사용자가 보기 시작했을 수 있다.
  if blank_id is not null and not exists(select from private.minutes_viewers v
    where v.minutes_id=blank_id and v.seen_at>clock_timestamp()-interval '75 seconds')
  then
    update public.minutes set body=doc-'tasks',created_at=now() where id=blank_id;
  else
    insert into public.minutes(author_id,body) values(actor,doc-'tasks') returning id into blank_id;
  end if;
  return blank_id;
end $$;

create function private.duplicate_minutes(p_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  actor uuid := private.require_member();
  source_body jsonb;
  new_id uuid;
begin
  select jsonb_set(m.body,'{project}',to_jsonb(m.project_name)) into source_body from public.minutes m
    where m.id=p_id and m.trash_batch_id is null for share;
  if not found then return null; end if;
  insert into public.minutes(author_id,copied,body) values(actor,true,source_body)
    returning id into new_id;
  insert into public.minutes_tasks(minutes_id,position,content,assignee,due,status)
    select new_id,t.position,t.content,t.assignee,t.due,t.status
      from public.minutes_tasks t where t.minutes_id=p_id;
  return new_id;
end $$;

-- 충돌한 입력에서 독립 문서를 만들 때도 복제 전의 업무 ID를 재사용하지 않는다.
create function private.create_minutes_copy(p_body text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  actor uuid := private.require_member();
  doc jsonb := private.parse_minutes(p_body,false);
  new_id uuid;
begin
  if doc is null then return '{"ok":false,"reason":"invalid"}'::jsonb; end if;
  insert into public.minutes(author_id,copied,body) values(actor,true,doc-'tasks')
    returning id into new_id;
  insert into public.minutes_tasks(minutes_id,position,content,assignee,due,status)
    select new_id,n-1,t->>'content',t->>'assignee',t->>'due',t->>'status'
    from jsonb_array_elements(doc->'tasks') with ordinality a(t,n);
  return jsonb_build_object('ok',true,'id',new_id);
end $$;

-- 편집 폼에는 업무 본문만, 저장 직후에는 상태 버전도 함께 돌려준다.
create function private.minutes_task_rows(p_id uuid,p_versions boolean)
returns jsonb language sql stable security invoker set search_path=''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',t.id,'content',t.content,'assignee',t.assignee,'due',t.due,'status',t.status)
    || case when p_versions then jsonb_build_object('version',t.status_version)
            else '{}'::jsonb end order by t.position),'[]'::jsonb)
  from public.minutes_tasks t where t.minutes_id=p_id
$$;

create function private.save_minutes(p_id uuid,p_body text,p_revision bigint)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  doc jsonb;
  current_revision bigint;
  saved_at timestamptz;
  written integer;
begin
  perform private.require_member();
  select revision into current_revision from public.minutes
    where id=p_id and trash_batch_id is null for update;
  if not found then return '{"ok":false,"reason":"not_found"}'::jsonb; end if;
  if current_revision is distinct from p_revision then
    return '{"ok":false,"reason":"conflict"}'::jsonb;
  end if;
  doc := private.parse_minutes(p_body,false);
  if doc is null then return '{"ok":false,"reason":"invalid"}'::jsonb; end if;

  begin
    update public.minutes set body=doc-'tasks',revision=revision+1,updated_at=clock_timestamp()
      where id=p_id returning revision,updated_at into current_revision,saved_at;
    delete from public.minutes_tasks old_task where old_task.minutes_id=p_id
      and not exists(select from jsonb_array_elements(doc->'tasks') t
        where (t->>'id')::uuid=old_task.id);

    -- 새 업무만 입력 상태를 사용한다. 남아 있는 업무의 진행 상태와 버전은 보존한다.
    insert into public.minutes_tasks as existing(id,minutes_id,position,content,assignee,due,status)
      select (t->>'id')::uuid,p_id,n-1,t->>'content',t->>'assignee',t->>'due',t->>'status'
      from jsonb_array_elements(doc->'tasks') with ordinality a(t,n)
      order by (t->>'id')::uuid
      on conflict(id) do update
        set position=excluded.position,content=excluded.content,assignee=excluded.assignee,due=excluded.due
        where existing.minutes_id=excluded.minutes_id;
    get diagnostics written = row_count;
    -- 다른 회의록의 업무에 걸린 경우 앞의 본문 변경과 삭제까지 취소한다.
    if written<>jsonb_array_length(doc->'tasks') then
      raise invalid_parameter_value using message='invalid_minutes_task';
    end if;
  exception when data_exception or integrity_constraint_violation then
    return '{"ok":false,"reason":"invalid"}'::jsonb;
  end;
  return jsonb_build_object('ok',true,'revision',current_revision,'updatedAt',saved_at,
    'tasks',private.minutes_task_rows(p_id,true));
end $$;

create function private.set_minutes_task_status(p_task uuid,p_status text,p_version bigint)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  actor uuid := private.require_member();
  parent_id uuid;
  next_version bigint;
begin
  if p_status is null or p_status not in ('pending','inProgress','done') then
    return '{"ok":false,"reason":"invalid"}'::jsonb;
  end if;
  select m.id into parent_id from public.minutes m
    join public.minutes_tasks t on t.minutes_id=m.id
    where t.id=p_task and m.trash_batch_id is null for share of m;
  if not found then return '{"ok":false,"reason":"not_found"}'::jsonb; end if;
  update public.minutes_tasks set status=p_status,status_version=status_version+1,
    status_changed_by=actor,status_changed_at=clock_timestamp()
    where id=p_task and minutes_id=parent_id and status_version=p_version
    returning status_version into next_version;
  if not found then
    if not exists(select from public.minutes_tasks where id=p_task and minutes_id=parent_id) then
      return '{"ok":false,"reason":"not_found"}'::jsonb;
    end if;
    return '{"ok":false,"reason":"conflict"}'::jsonb;
  end if;
  return jsonb_build_object('ok',true,'status',p_status,'version',next_version);
end $$;

-- 공유 단계에서 이 함수만 교체한다. 목록에는 공유 토큰과 공개 사본을 보내지 않는다.
create function private.minutes_share_info(p_id uuid,p_detail boolean)
returns jsonb language sql stable security invoker set search_path=''
as $$
  select jsonb_build_object('status','draft') ||
    case when p_detail then jsonb_build_object('share',null) else '{}'::jsonb end
$$;

create function private.editor_minutes(p_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
begin
  perform private.require_member();
  return (select jsonb_build_object(
      'id',m.id,'isCopy',m.copied,'revision',m.revision,'createdAt',m.created_at,'updatedAt',m.updated_at,
      'body',m.body || jsonb_build_object('tasks',private.minutes_task_rows(m.id,false)),
      'taskVersions',coalesce((select jsonb_object_agg(t.id,t.status_version)
        from public.minutes_tasks t where t.minutes_id=m.id),'{}'::jsonb)
    ) || private.minutes_share_info(m.id,true)
    from public.minutes m where m.id=p_id and m.trash_batch_id is null);
end $$;

create function private.list_minutes_rows()
returns table(id uuid,written_on date,created_at timestamptz,entry jsonb)
language plpgsql security definer set search_path=''
as $$
begin
  perform private.require_member();
  return query
    select m.id,nullif(m.body->>'writtenOn','')::date,m.created_at,jsonb_build_object(
      'id',m.id,'isCopy',m.copied,'title',m.body->>'title','project',m.project_name,
      'meetingDate',m.body->>'meetingDate','startTime',m.body->>'startTime',
      'endTime',m.body->>'endTime','author',m.body->>'author','writtenOn',m.body->>'writtenOn'
    ) || private.minutes_share_info(m.id,false)
    from public.minutes m where m.trash_batch_id is null;
end $$;

create function private.watch_minutes(p_id uuid,p_tab uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  actor uuid := private.require_member();
  doc record;
begin
  select m.revision,m.trash_batch_id into doc from public.minutes m where m.id=p_id for share;
  if not found or p_tab is null then return '{"state":"gone"}'::jsonb; end if;
  if doc.trash_batch_id is not null then
    delete from private.minutes_viewers where member_id=actor and tab_id=p_tab and minutes_id=p_id;
    return '{"state":"trash"}'::jsonb;
  end if;
  delete from private.minutes_viewers where minutes_id=p_id
    and seen_at<=clock_timestamp()-interval '75 seconds';
  insert into private.minutes_viewers(minutes_id,tab_id,member_id) values(p_id,p_tab,actor)
    on conflict(member_id,tab_id) do update set minutes_id=excluded.minutes_id,seen_at=clock_timestamp();
  return jsonb_build_object('state','active','revision',doc.revision,'viewers',coalesce((
    select jsonb_agg(jsonb_build_object('key',md5(p.id::text),'name',p.display_name,'photoId',p.photo_id)
      order by p.display_name,p.id)
    from public.profiles p where p.status='approved' and p.id<>actor
      and exists(select from private.minutes_viewers v where v.minutes_id=p_id and v.member_id=p.id
        and v.seen_at>clock_timestamp()-interval '75 seconds')
  ),'[]'::jsonb)) || private.minutes_share_info(p_id,false);
end $$;

create function private.leave_minutes(p_tab uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid := private.require_member();
begin
  delete from private.minutes_viewers where tab_id=p_tab and member_id=actor;
end $$;

-- API 스키마에는 invoker만 두고 실제 쓰기는 회원 권한을 확인한 함수로 제한한다.
create function public.open_new_minutes(p_exclude uuid[],p_body text)
returns uuid
language sql security invoker set search_path=''
as $$ select private.open_new_minutes(p_exclude,p_body) $$;
create function public.duplicate_minutes(p_id uuid)
returns uuid
language sql security invoker set search_path=''
as $$ select private.duplicate_minutes(p_id) $$;
create function public.create_minutes_copy(p_body text)
returns jsonb
language sql security invoker set search_path=''
as $$ select private.create_minutes_copy(p_body) $$;
create function public.save_minutes(p_id uuid,p_body text,p_revision bigint)
returns jsonb
language sql security invoker set search_path=''
as $$ select private.save_minutes(p_id,p_body,p_revision) $$;
create function public.set_minutes_task_status(p_task uuid,p_status text,p_version bigint)
returns jsonb
language sql security invoker set search_path=''
as $$ select private.set_minutes_task_status(p_task,p_status,p_version) $$;
create function public.editor_minutes(p_id uuid)
returns jsonb
language sql security invoker set search_path=''
as $$ select private.editor_minutes(p_id) $$;
create function public.list_minutes_rows()
returns table(id uuid,written_on date,created_at timestamptz,entry jsonb)
language sql security invoker set search_path=''
as $$ select * from private.list_minutes_rows() $$;
create function public.watch_minutes(p_id uuid,p_tab uuid)
returns jsonb
language sql security invoker set search_path=''
as $$ select private.watch_minutes(p_id,p_tab) $$;
create function public.leave_minutes(p_tab uuid)
returns void
language sql security invoker set search_path=''
as $$ select private.leave_minutes(p_tab) $$;

revoke all on function
  private.minutes_marks_valid(jsonb),
  private.minutes_topics_valid(jsonb),
  private.parse_minutes(text,boolean),
  private.minutes_task_rows(uuid,boolean),
  private.minutes_share_info(uuid,boolean),
  private.open_new_minutes(uuid[],text),public.open_new_minutes(uuid[],text),
  private.duplicate_minutes(uuid),public.duplicate_minutes(uuid),
  private.create_minutes_copy(text),public.create_minutes_copy(text),
  private.save_minutes(uuid,text,bigint),public.save_minutes(uuid,text,bigint),
  private.set_minutes_task_status(uuid,text,bigint),public.set_minutes_task_status(uuid,text,bigint),
  private.editor_minutes(uuid),public.editor_minutes(uuid),
  private.list_minutes_rows(),public.list_minutes_rows(),
  private.watch_minutes(uuid,uuid),public.watch_minutes(uuid,uuid),
  private.leave_minutes(uuid),public.leave_minutes(uuid)
  from public,anon,authenticated,service_role;
grant execute on function
  private.open_new_minutes(uuid[],text),public.open_new_minutes(uuid[],text),
  private.duplicate_minutes(uuid),public.duplicate_minutes(uuid),
  private.create_minutes_copy(text),public.create_minutes_copy(text),
  private.save_minutes(uuid,text,bigint),public.save_minutes(uuid,text,bigint),
  private.set_minutes_task_status(uuid,text,bigint),public.set_minutes_task_status(uuid,text,bigint),
  private.editor_minutes(uuid),public.editor_minutes(uuid),
  private.list_minutes_rows(),public.list_minutes_rows(),
  private.watch_minutes(uuid,uuid),public.watch_minutes(uuid,uuid),
  private.leave_minutes(uuid),public.leave_minutes(uuid)
  to authenticated;
