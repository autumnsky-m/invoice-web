-- Task 136: 일정·행사와 휴일
--
-- 일정 자료는 웹 DB에만 두고 웹과 로컬 앱이 아래 RPC로 읽고 씁니다.
--   list_schedule(시작,끝) · save_event(id,내용,버전) · delete_event(id,버전) · company_members()
-- 같은 공간의 승인 회원은 모두 보고, 수정·삭제는 만든 사람과 대표·관리자만 합니다.

create table public.events (
  id uuid primary key,
  company_id uuid not null default coalesce(private.current_company(),private.sole_company())
    references public.companies,
  kind text not null check (kind in ('event','meeting','outing','other')),
  title text not null check (char_length(title) between 1 and 100),
  starts_on date not null,
  ends_on date not null,
  starts_at time,
  ends_at time,
  place text not null default '' check (char_length(place)<=200),
  memo text not null default '' check (char_length(memo)<=2000),
  created_by uuid references public.profiles(id) on delete set null,
  revision bigint not null default 1,
  updated_at timestamptz not null default clock_timestamp(),
  constraint events_period check (ends_on>=starts_on and ends_on-starts_on<=365),
  -- 끝 시각은 시작 시각이 있을 때만 두고, 하루 일정이면 시작보다 빠를 수 없습니다.
  constraint events_time check (ends_at is null
    or (starts_at is not null and (ends_on>starts_on or ends_at>=starts_at)))
);
create index events_company_period on public.events(company_id,starts_on,ends_on);
create index events_created_by on public.events(created_by);

create table public.event_attendees (
  event_id uuid not null references public.events(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  primary key (event_id,member_id)
);
create index event_attendees_member on public.event_attendees(member_id);

-- company_id가 null이면 모든 공간에 보이는 법정 공휴일입니다. 회사 휴일 등록은 Task 138에서 더합니다.
create table public.holidays (
  id bigint generated always as identity primary key,
  company_id uuid references public.companies,
  day date not null,
  name text not null check (char_length(name) between 1 and 50),
  unique nulls not distinct (company_id,day,name)
);

alter table public.events enable row level security;
alter table public.event_attendees enable row level security;
alter table public.holidays enable row level security;
revoke all on public.events,public.event_attendees,public.holidays from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.events,public.event_attendees to app_tenant;
grant select on public.holidays to app_tenant;

create policy tenant_functions on public.events for all to app_tenant using (true) with check (true);
create policy tenant_functions on public.event_attendees for all to app_tenant using (true) with check (true);
create policy tenant_functions on public.holidays for all to app_tenant using (true) with check (true);

create policy company_wall on public.events as restrictive for all to authenticated,app_tenant
  using (company_id=(select private.current_company()))
  with check (company_id=(select private.current_company()));
create policy company_wall on public.event_attendees as restrictive for all to authenticated,app_tenant
  using (exists(select from public.events e where e.id=event_attendees.event_id))
  with check (exists(select from public.events e where e.id=event_attendees.event_id)
    and exists(select from public.profiles p where p.id=event_attendees.member_id));
create policy company_wall on public.holidays as restrictive for all to authenticated,app_tenant
  using (company_id is null or company_id=(select private.current_company()))
  with check (company_id=(select private.current_company()));
-- 법정 공휴일은 어느 공간에서도 바꾸거나 지우지 못합니다.
create policy legal_holiday_update on public.holidays as restrictive for update to authenticated,app_tenant
  using (company_id is not null);
create policy legal_holiday_delete on public.holidays as restrictive for delete to authenticated,app_tenant
  using (company_id is not null);

-- 회원을 영구 삭제하면 참석자에서도 빠집니다. 열어 둔 화면이 충돌로 알 수 있게 버전을 올립니다.
create function private.touch_attended_events() returns trigger
language plpgsql set search_path='' as $$
begin
  update public.events set revision=revision+1,updated_at=clock_timestamp()
    where id in (select event_id from public.event_attendees where member_id=old.id);
  return old;
end $$;
create trigger profile_events before delete on public.profiles
  for each row execute function private.touch_attended_events();

-- 참석자를 고를 때 쓰는 목록
create function private.company_members()
returns table(id uuid, name text, role text, is_self boolean)
language sql stable security definer set search_path='' as $$
  select p.id,p.display_name,p.role,p.user_id=(select private.session_user_id())
  from public.profiles p
  where (select private.is_approved_member()) and p.status='approved' and p.user_id is not null
  order by p.display_name,p.id
$$;

create function private.list_schedule(p_from date,p_to date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid;
  manager boolean;
begin
  select p.id,p.role in ('owner','admin') into actor,manager from public.profiles p
    where p.user_id=private.session_user_id() and p.status='approved'
      and private.company_open(p.company_id);
  if actor is null then raise insufficient_privilege using message='access_denied'; end if;
  if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to)
    or p_to<p_from or p_to-p_from>400 then
    raise invalid_parameter_value using message='invalid_range';
  end if;
  return jsonb_build_object(
    'events',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',e.id,'kind',e.kind,'title',e.title,'startsOn',e.starts_on,'endsOn',e.ends_on,
        'startsAt',to_char(e.starts_at,'HH24:MI'),'endsAt',to_char(e.ends_at,'HH24:MI'),
        'place',e.place,'memo',e.memo,'revision',e.revision,'updatedAt',e.updated_at,
        'createdBy',coalesce(c.display_name,'탈퇴한 회원'),
        'canEdit',manager or coalesce(e.created_by=actor,false),
        'mine',coalesce(e.created_by=actor,false) or exists(select from public.event_attendees a
          where a.event_id=e.id and a.member_id=actor),
        'attendees',(select coalesce(jsonb_agg(jsonb_build_object(
              'id',a.member_id,'name',coalesce(m.display_name,'탈퇴한 회원'))
              order by m.display_name,a.member_id),'[]'::jsonb)
            from public.event_attendees a join public.profiles m on m.id=a.member_id
            where a.event_id=e.id)
      ) order by e.starts_on,e.starts_at nulls first,e.title,e.id),'[]'::jsonb)
      from public.events e left join public.profiles c on c.id=e.created_by
      where e.starts_on<=p_to and e.ends_on>=p_from),
    'holidays',(select coalesce(jsonb_agg(jsonb_build_object(
        'day',h.day,'name',h.name,'company',h.company_id is not null)
        order by h.day,h.company_id nulls first,h.name),'[]'::jsonb)
      from public.holidays h where h.day between p_from and p_to));
end $$;

-- 새 일정은 버전 0, 수정은 읽은 버전을 보냅니다. 다른 사람이 먼저 고쳤으면 conflict.
create function private.save_event(p_id uuid,p_body jsonb,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=private.require_member();
  target public.events;
  draft public.events;
  people uuid[];
  saved_revision bigint;
  saved_at timestamptz;
  invalid constant jsonb:='{"ok":false,"reason":"invalid"}';
  conflict constant jsonb:='{"ok":false,"reason":"conflict"}';
begin
  if p_id is null or jsonb_typeof(p_body->'attendeeIds') is distinct from 'array' then return invalid; end if;
  if jsonb_array_length(p_body->'attendeeIds')>100
    or jsonb_typeof(p_body->'title') is distinct from 'string'
    or coalesce(jsonb_typeof(p_body->'place') not in ('string','null'),false)
    or coalesce(jsonb_typeof(p_body->'memo') not in ('string','null'),false)
    or coalesce(p_body->>'startsOn','')!~'^\d{4}-\d{2}-\d{2}$'
    or coalesce(p_body->>'endsOn','')!~'^\d{4}-\d{2}-\d{2}$'
    or coalesce(p_body->>'startsAt','00:00')!~'^([01]\d|2[0-3]):[0-5]\d$'
    or coalesce(p_body->>'endsAt','00:00')!~'^([01]\d|2[0-3]):[0-5]\d$' then return invalid; end if;
  begin
    draft.kind:=p_body->>'kind';
    draft.title:=coalesce(private.trim_text(p_body->>'title'),'');
    draft.starts_on:=(p_body->>'startsOn')::date;
    draft.ends_on:=(p_body->>'endsOn')::date;
    draft.starts_at:=(p_body->>'startsAt')::time;
    draft.ends_at:=(p_body->>'endsAt')::time;
    draft.place:=coalesce(private.trim_text(p_body->>'place'),'');
    draft.memo:=coalesce(p_body->>'memo','');
    select coalesce(array_agg(distinct v::uuid order by v::uuid),'{}') into people
      from jsonb_array_elements_text(p_body->'attendeeIds') as items(v);
  exception when data_exception then return invalid;
  end;

  -- 같은 일정의 저장은 차례로 처리해, 다시 보낸 새 일정이 충돌로 보이지 않게 합니다.
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,136));
  -- 참석자 상태가 저장 중에 바뀌지 않게 잠급니다. 회원 삭제와 같은 순서(회원 → 일정)입니다.
  perform 1 from public.profiles where id=any(people) order by id for share;
  select * into target from public.events where id=p_id for update;
  if coalesce(p_revision,0)=0 then
    if target.id is not null then
      -- 응답을 못 받고 다시 보낸 새 일정은 내용이 같으면 성공으로 봅니다.
      if target.created_by=actor and target.revision=1
        and row(target.kind,target.title,target.starts_on,target.ends_on,target.starts_at,target.ends_at,
          target.place,target.memo) is not distinct from row(draft.kind,draft.title,draft.starts_on,
          draft.ends_on,draft.starts_at,draft.ends_at,draft.place,draft.memo)
        and people=(select coalesce(array_agg(member_id order by member_id),'{}')
          from public.event_attendees where event_id=p_id) then
        return jsonb_build_object('ok',true,'revision',target.revision,'updatedAt',target.updated_at);
      end if;
      return conflict;
    end if;
  else
    if target.id is null then return '{"ok":false,"reason":"not_found"}'; end if;
    if target.created_by is distinct from actor and not exists(
      select from public.profiles where id=actor and role in ('owner','admin')) then
      return '{"ok":false,"reason":"forbidden"}';
    end if;
    if target.revision<>p_revision then return conflict; end if;
  end if;

  -- 새로 넣는 참석자는 이 공간의 승인 회원이어야 합니다. 이미 있던 탈퇴 회원은 남길 수 있습니다.
  if exists(select from unnest(people) as chosen(member)
    where not exists(select from public.profiles p
        where p.id=chosen.member and p.status='approved' and p.user_id is not null)
      and not exists(select from public.event_attendees a
        where a.event_id=p_id and a.member_id=chosen.member)) then return invalid; end if;

  begin
    if target.id is null then
      insert into public.events(id,kind,title,starts_on,ends_on,starts_at,ends_at,place,memo,created_by)
        values(p_id,draft.kind,draft.title,draft.starts_on,draft.ends_on,draft.starts_at,draft.ends_at,
          draft.place,draft.memo,actor)
        returning revision,updated_at into saved_revision,saved_at;
    else
      update public.events set kind=draft.kind,title=draft.title,starts_on=draft.starts_on,
          ends_on=draft.ends_on,starts_at=draft.starts_at,ends_at=draft.ends_at,place=draft.place,
          memo=draft.memo,revision=revision+1,updated_at=clock_timestamp()
        where id=p_id returning revision,updated_at into saved_revision,saved_at;
      delete from public.event_attendees where event_id=p_id and member_id<>all(people);
    end if;
    insert into public.event_attendees(event_id,member_id) select p_id,unnest(people)
      on conflict do nothing;
  exception
    when unique_violation then return conflict;
    when check_violation or not_null_violation then return invalid;
  end;
  return jsonb_build_object('ok',true,'revision',saved_revision,'updatedAt',saved_at);
end $$;

create function private.delete_event(p_id uuid,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=private.require_member();
  target public.events;
begin
  select * into target from public.events where id=p_id for update;
  if target.id is null then return '{"ok":false,"reason":"not_found"}'; end if;
  if target.created_by is distinct from actor and not exists(
    select from public.profiles where id=actor and role in ('owner','admin')) then
    return '{"ok":false,"reason":"forbidden"}';
  end if;
  if target.revision is distinct from p_revision then return '{"ok":false,"reason":"conflict"}'; end if;
  delete from public.events where id=p_id;
  return '{"ok":true}';
end $$;

create function public.company_members()
returns table(id uuid, name text, role text, is_self boolean)
language sql stable security invoker set search_path='' as $$ select * from private.company_members() $$;
create function public.list_schedule(p_from date,p_to date)
returns jsonb language sql stable security invoker set search_path=''
as $$ select private.list_schedule(p_from,p_to) $$;
create function public.save_event(p_id uuid,p_body jsonb,p_revision bigint)
returns jsonb language sql security invoker set search_path=''
as $$ select private.save_event(p_id,p_body,p_revision) $$;
create function public.delete_event(p_id uuid,p_revision bigint)
returns jsonb language sql security invoker set search_path=''
as $$ select private.delete_event(p_id,p_revision) $$;

revoke all on function
  private.company_members(),private.list_schedule(date,date),
  private.save_event(uuid,jsonb,bigint),private.delete_event(uuid,bigint),
  public.company_members(),public.list_schedule(date,date),
  public.save_event(uuid,jsonb,bigint),public.delete_event(uuid,bigint)
  from public,anon,authenticated,service_role;
grant execute on function
  private.company_members(),private.list_schedule(date,date),
  private.save_event(uuid,jsonb,bigint),private.delete_event(uuid,bigint),
  public.company_members(),public.list_schedule(date,date),
  public.save_event(uuid,jsonb,bigint),public.delete_event(uuid,bigint)
  to authenticated;

grant create on schema private to app_tenant;
alter function private.company_members() owner to app_tenant;
alter function private.list_schedule(date,date) owner to app_tenant;
alter function private.save_event(uuid,jsonb,bigint) owner to app_tenant;
alter function private.delete_event(uuid,bigint) owner to app_tenant;
revoke create on schema private from app_tenant;

-- 2027년 법정 공휴일: 우주항공청 「2027년 월력요항」(2026-06-29 발표).
-- 다음 해 월력요항이 나오면(매년 6월쯤) 새 마이그레이션으로 더합니다.
insert into public.holidays(day,name) values
  ('2027-01-01','신정'),
  ('2027-02-06','설날 연휴'),('2027-02-07','설날'),('2027-02-08','설날 연휴'),
  ('2027-02-09','대체공휴일(설날)'),
  ('2027-03-01','3·1절'),
  ('2027-05-01','노동절'),('2027-05-03','대체공휴일(노동절)'),
  ('2027-05-05','어린이날'),
  ('2027-05-13','부처님오신날'),
  ('2027-06-06','현충일'),
  ('2027-07-17','제헌절'),('2027-07-19','대체공휴일(제헌절)'),
  ('2027-08-15','광복절'),('2027-08-16','대체공휴일(광복절)'),
  ('2027-09-14','추석 연휴'),('2027-09-15','추석'),('2027-09-16','추석 연휴'),
  ('2027-10-03','개천절'),('2027-10-04','대체공휴일(개천절)'),
  ('2027-10-09','한글날'),('2027-10-11','대체공휴일(한글날)'),
  ('2027-12-25','기독탄신일'),('2027-12-27','대체공휴일(기독탄신일)');

-- 공간 영구 삭제에 일정과 회사 휴일을 더합니다(참석자는 일정과 함께 지워짐).
create or replace function private.purge_companies() returns void
language plpgsql set search_path='' as $$
declare space uuid;
begin
  for space in select id from public.companies where purge_at<=clock_timestamp() and purged_at is null
    order by purge_at for update skip locked loop
   -- 한 공간의 삭제가 실패해도 다른 공간과 회원 만료는 계속합니다.
   begin
    -- 로그인 계정과 사진은 회원 탈퇴와 같은 대기열로 지웁니다.
    insert into private.member_cleanup(user_id,path)
      select user_id, id::text||'/'||photo_id::text||'.webp' from public.profiles
        where company_id=space and (user_id is not null or photo_id is not null)
      on conflict do nothing;
    delete from private.logins where user_id in (select user_id from public.profiles where company_id=space);
    -- 발행한 견적은 삭제 잠금이 있어 먼저 풉니다.
    update public.quotes set status='draft', revision=revision+1 where company_id=space and status='published';
    delete from public.quotes where company_id=space;
    delete from public.minutes where company_id=space;
    delete from public.trash_batches where company_id=space;
    delete from public.project_folders where company_id=space;
    delete from public.supplier where company_id=space;
    delete from public.events where company_id=space;
    delete from public.holidays where company_id=space;
    delete from private.document_number_counters where company_id=space;
    delete from private.transfers where company_id=space;
    delete from private.invites where company_id=space;
    delete from public.member_events where company_id=space;
    delete from public.profiles where company_id=space;
    -- 이미지 버전 기록이 남아야 예약 정리가 파일을 지웁니다. 공간은 이름을 지운 빈 기록만 남깁니다.
    update public.companies set name='삭제된 공간', document_prefix='', purged_at=clock_timestamp()
      where id=space;
   exception when others then
    raise warning 'purge_companies % failed: %', space, sqlerrm;
   end;
  end loop;
end $$;

notify pgrst, 'reload schema';
