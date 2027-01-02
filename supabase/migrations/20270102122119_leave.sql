-- Task 138: 연차 설정·입사일·일수·신청과 계산 (F118)
--
-- 연차 자료는 웹 DB에만 두고 웹과 로컬 앱이 아래 RPC로 읽고 씁니다. 회사 공간에만 있습니다.
--   회사 설정(대표, 2단계 인증): set_leave_settings · save_company_holiday · delete_company_holiday
--   입사일·일수(대표·관리자, 비어 있는 입사일은 본인도): set_hire_date · set_leave_total
--                                   · add_leave_adjustment · delete_leave_adjustment
--   신청·처리: request_leave · cancel_leave · decide_leave(대표·관리자)
--   읽기: my_leave(본인) · list_leaves(구성원 모두, 남의 사유 제외) · leave_admin(대표·관리자)
--
-- 탈퇴·삭제한 회원의 연차 기록은 이름과 함께 leave_archive로 옮겨 3년 보존한 뒤 지웁니다
-- (근로기준법 제42조, 시행령 제22조 제1항 제6호의 휴가 서류).
--
-- 일수 계산은 근로기준법 제60조(시행 2027-01-01)를 따릅니다. 2027-06-10 시행본이 더한
-- 시간 단위 분할 청구는 단위를 정할 시행령이 아직 없어 회사가 고른 가장 작은 단위로 처리합니다.

create table public.leave_settings (
  company_id uuid primary key default coalesce(private.current_company(),private.sole_company())
    references public.companies,
  approval_required boolean not null default true,
  calc_mode text not null default 'manual' check (calc_mode in ('manual','hire_date')),
  smallest_unit text not null default 'hour' check (smallest_unit in ('day','half','quarter','hour')),
  daily_hours smallint not null default 8 check (daily_hours between 1 and 8),
  updated_at timestamptz not null default clock_timestamp()
);

create table public.leave_members (
  member_id uuid primary key references public.profiles(id) on delete cascade,
  company_id uuid not null default coalesce(private.current_company(),private.sole_company())
    references public.companies,
  hire_date date not null check (hire_date between '1950-01-01' and '2100-12-31'),
  entered_by text not null check (entered_by in ('admin','self')),
  updated_at timestamptz not null default clock_timestamp()
);
create index leave_members_company on public.leave_members(company_id);

-- total은 직접 입력 방식의 그해 총 일수(1월 1일), adjust는 그 날짜가 속한 기간에 더하거나 빼는 일수입니다.
create table public.leave_grants (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null default coalesce(private.current_company(),private.sole_company())
    references public.companies,
  member_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('total','adjust')),
  applies_on date not null,
  days numeric(6,3) not null,
  memo text not null default '' check (char_length(memo)<=200),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  constraint leave_grants_days check (days between -366 and 366
    and (kind='total' and days>=0 or kind='adjust' and days<>0))
);
create unique index leave_grants_total on public.leave_grants(member_id,applies_on) where kind='total';
create index leave_grants_member on public.leave_grants(member_id,applies_on);
create index leave_grants_company on public.leave_grants(company_id);
create index leave_grants_created_by on public.leave_grants(created_by);

-- 사용 시간은 분 단위입니다. day_minutes는 신청할 때의 하루 근무시간이라,
-- 설정을 바꿔도 지난 신청의 일수(minutes/day_minutes)는 그대로입니다.
create table public.leave_requests (
  id uuid primary key,
  company_id uuid not null default coalesce(private.current_company(),private.sole_company())
    references public.companies,
  member_id uuid not null references public.profiles(id) on delete cascade,
  unit text not null check (unit in ('day','half','quarter','hour')),
  starts_on date not null,
  ends_on date not null,
  half text check (half in ('am','pm')),
  starts_at time,
  minutes integer not null check (minutes>0),
  day_minutes integer not null check (day_minutes>0),
  reason text not null default '' check (char_length(reason)<=500),
  status text not null check (status in ('pending','confirmed','rejected','cancelled')),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  constraint leave_requests_period check (ends_on>=starts_on and ends_on-starts_on<=365
    and (unit='day' or ends_on=starts_on)),
  constraint leave_requests_time check ((unit='half')=(half is not null)
    and (unit in ('quarter','hour'))=(starts_at is not null))
);
create index leave_requests_member on public.leave_requests(member_id,starts_on);
create index leave_requests_company on public.leave_requests(company_id,starts_on);
create index leave_requests_decided_by on public.leave_requests(decided_by);

-- 퇴사자의 기록. 회원 행이 지워져도 남도록 profiles를 참조하지 않습니다.
create table public.leave_archive (
  member_id uuid primary key,
  company_id uuid not null default coalesce(private.current_company(),private.sole_company())
    references public.companies,
  name text not null,
  hire_date date,
  requests jsonb not null,
  grants jsonb not null,
  accruals jsonb not null default '[]',
  left_at timestamptz not null default clock_timestamp(),
  purge_at timestamptz not null default clock_timestamp()+interval '3 years'
);
create index leave_archive_company on public.leave_archive(company_id);
alter table public.leave_archive enable row level security;
revoke all on public.leave_archive from public,anon,authenticated,service_role;
grant select,insert,delete on public.leave_archive to app_tenant;
create policy tenant_functions on public.leave_archive for all to app_tenant using (true) with check (true);
create policy company_wall on public.leave_archive as restrictive for all to authenticated,app_tenant
  using (company_id=(select private.current_company()))
  with check (company_id=(select private.current_company()));

alter table public.leave_settings enable row level security;
alter table public.leave_members enable row level security;
alter table public.leave_grants enable row level security;
alter table public.leave_requests enable row level security;
revoke all on public.leave_settings,public.leave_members,public.leave_grants,public.leave_requests
  from public,anon,authenticated,service_role;
grant select,insert,update,delete on
  public.leave_settings,public.leave_members,public.leave_grants,public.leave_requests to app_tenant;
-- 회사 휴일은 여기서부터 등록합니다. 법정 공휴일은 136의 제한 정책이 계속 막습니다.
grant insert,delete on public.holidays to app_tenant;

create policy tenant_functions on public.leave_settings for all to app_tenant using (true) with check (true);
create policy tenant_functions on public.leave_members for all to app_tenant using (true) with check (true);
create policy tenant_functions on public.leave_grants for all to app_tenant using (true) with check (true);
create policy tenant_functions on public.leave_requests for all to app_tenant using (true) with check (true);

create policy company_wall on public.leave_settings as restrictive for all to authenticated,app_tenant
  using (company_id=(select private.current_company()))
  with check (company_id=(select private.current_company()));
-- 회원을 가리키는 표에는 같은 공간의 회원만 넣을 수 있습니다.
create policy company_wall on public.leave_members as restrictive for all to authenticated,app_tenant
  using (company_id=(select private.current_company()))
  with check (company_id=(select private.current_company())
    and exists(select from public.profiles p where p.id=leave_members.member_id));
create policy company_wall on public.leave_grants as restrictive for all to authenticated,app_tenant
  using (company_id=(select private.current_company()))
  with check (company_id=(select private.current_company())
    and exists(select from public.profiles p where p.id=leave_grants.member_id));
create policy company_wall on public.leave_requests as restrictive for all to authenticated,app_tenant
  using (company_id=(select private.current_company()))
  with check (company_id=(select private.current_company())
    and exists(select from public.profiles p where p.id=leave_requests.member_id));

-- 계산

-- 입사일에서 p_months개월이 지난 날. 그 달에 같은 날짜가 없으면 다음 달 1일입니다(민법 제160조).
create function private.leave_anniversary(p_hire date,p_months integer) returns date
language sql immutable set search_path='' as $$
  select case when extract(day from x.day)<extract(day from p_hire) then x.day+1 else x.day end
  from (select (p_hire+make_interval(months=>p_months))::date as day) x
$$;

-- p_on이 속한 연차 기간 [starts, ends). 직접 입력은 달력 연도, 입사일 기준은 입사일부터 1년씩이며
-- years는 그 기간이 시작할 때까지 채운 근속 연수입니다. 입사 전이거나 입사일이 없으면 행이 없습니다.
create function private.leave_period(p_mode text,p_hire date,p_on date)
returns table(starts date, ends date, years integer)
language plpgsql immutable set search_path='' as $$
begin
  if p_mode='manual' then
    starts:=make_date(extract(year from p_on)::integer,1,1);
    ends:=make_date(extract(year from p_on)::integer+1,1,1);
    return next;
    return;
  end if;
  if p_hire is null or p_on<p_hire then return; end if;
  years:=extract(year from p_on)::integer-extract(year from p_hire)::integer;
  while years>0 and private.leave_anniversary(p_hire,12*years)>p_on loop
    years:=years-1;
  end loop;
  starts:=private.leave_anniversary(p_hire,12*years);
  ends:=private.leave_anniversary(p_hire,12*(years+1));
  return next;
end $$;

-- 근로기준법 제60조: 1년 미만은 1개월마다 1일(최대 11일, 개근한 것으로 봄), 1년을 마치면 15일,
-- 3년부터 2년마다 1일을 더해 25일까지. 1년 미만의 휴가는 첫 1년이 끝나면 없어집니다.
create function private.leave_legal_days(p_hire date,p_on date) returns numeric
language sql immutable set search_path='' as $$
  select coalesce((
    select case
      when p.years=0 then (select count(*) from generate_series(1,11) m
        where private.leave_anniversary(p_hire,m)<=p_on)
      else least(25,15+(p.years-1)/2)
    end
    from private.leave_period('hire_date',p_hire,p_on) p),0)::numeric
$$;

-- 토·일, 법정 공휴일, 우리 회사 휴일을 뺀 날수. 다른 공간의 휴일은 RLS가 가립니다.
create function private.leave_workdays(p_from date,p_to date) returns integer
language sql stable set search_path='' as $$
  select count(*)::integer from generate_series(p_from::timestamp,p_to::timestamp,interval '1 day') g(day)
  where extract(isodow from g.day)<6
    and not exists(select from public.holidays h where h.day=g.day::date)
$$;

-- 기간에 부여한 일수. 입사일 기준은 p_as_of까지 생긴 법정 일수, 직접 입력은 총 일수이며 조정을 더합니다.
create function private.leave_granted(p_member uuid,p_mode text,p_hire date,p_starts date,p_ends date,
  p_as_of date) returns numeric
language sql stable set search_path='' as $$
  select case when p_mode='hire_date' then private.leave_legal_days(p_hire,p_as_of)
      else coalesce((select g.days from public.leave_grants g where g.member_id=p_member
        and g.kind='total' and g.applies_on=p_starts),0)
    end
    +coalesce((select sum(g.days) from public.leave_grants g where g.member_id=p_member
      and g.kind='adjust' and g.applies_on>=p_starts and g.applies_on<p_ends),0)
$$;

-- 휴가 날짜 순서로 누적해, 어느 날짜에서도 그때까지의 부여를 넘는지 봅니다. p_pending이면 대기도 셉니다.
-- 관리자가 넣는 일수는 소수 셋째 자리까지라 그 반올림 차이(0.0005일)는 허용합니다.
create function private.leave_over(p_member uuid,p_mode text,p_hire date,p_starts date,p_ends date,
  p_new_on date,p_new_days numeric,p_pending boolean) returns boolean
language sql stable set search_path='' as $$
  select exists(
    select from (
      select x.starts_on,sum(x.days) over (order by x.starts_on) as used
      from (
        select r.starts_on,r.minutes::numeric/r.day_minutes as days from public.leave_requests r
          where r.member_id=p_member and (r.status='confirmed' or p_pending and r.status='pending')
            and r.starts_on>=p_starts and r.starts_on<p_ends
        union all
        select p_new_on,p_new_days
      ) x
    ) y
    where y.used>private.leave_granted(p_member,p_mode,p_hire,p_starts,p_ends,y.starts_on)+0.0005)
$$;

-- 저장한 설정이 없으면 표의 기본값(승인 필요·직접 입력·1시간·8시간)을 씁니다.
create function private.leave_config() returns public.leave_settings
language plpgsql stable set search_path='' as $$
declare config public.leave_settings;
begin
  select * into config from public.leave_settings where company_id=private.current_company();
  if not found then
    config.company_id:=private.current_company();
    config.approval_required:=true;
    config.calc_mode:='manual';
    config.smallest_unit:='hour';
    config.daily_hours:=8;
  end if;
  return config;
end $$;

create function private.leave_settings_json(config public.leave_settings) returns jsonb
language sql immutable set search_path='' as $$
  select jsonb_build_object('approvalRequired',config.approval_required,'calcMode',config.calc_mode,
    'smallestUnit',config.smallest_unit,'dailyHours',config.daily_hours)
$$;

-- p_on이 속한 기간의 부여·사용·대기·남은 일수. 기간이 없으면 null입니다.
-- 1년 미만은 이미 신청한 휴가 날짜까지 생기는 일수도 부여로 봅니다.
create function private.leave_balance(p_member uuid,p_on date) returns jsonb
language plpgsql stable set search_path='' as $$
declare
  config public.leave_settings;
  hire date;
  period record;
  used numeric;
  pending numeric;
  last_booked date;
  granted numeric;
begin
  config:=private.leave_config();
  select hire_date into hire from public.leave_members where member_id=p_member;
  select * into period from private.leave_period(config.calc_mode,hire,p_on);
  if not found then return null; end if;
  select coalesce(sum(r.minutes::numeric/r.day_minutes) filter (where r.status='confirmed'),0),
      coalesce(sum(r.minutes::numeric/r.day_minutes) filter (where r.status='pending'),0),
      max(r.starts_on)
    into used,pending,last_booked
    from public.leave_requests r where r.member_id=p_member and r.status in ('pending','confirmed')
      and r.starts_on>=period.starts and r.starts_on<period.ends;
  granted:=private.leave_granted(p_member,config.calc_mode,hire,period.starts,period.ends,
    least(greatest((statement_timestamp() at time zone 'Asia/Seoul')::date,last_booked,period.starts),
      period.ends-1));
  return jsonb_build_object('startsOn',period.starts,'endsOn',period.ends-1,'granted',round(granted,3),
    'used',round(used,3),'pending',round(pending,3),'remaining',round(granted-used-pending,3));
end $$;

-- 권한

-- 회사 공간의 승인 회원을 돌려줍니다. 개인 공간에는 연차가 없습니다.
-- 읽기 함수에서도 쓰므로 행을 잠그지 않습니다.
create function private.leave_viewer() returns public.profiles
language plpgsql stable set search_path='' as $$
declare me public.profiles;
begin
  select p.* into me from public.profiles p join public.companies c on c.id=p.company_id
    where p.user_id=private.session_user_id() and p.status='approved' and c.kind='company'
      and private.company_open(p.company_id);
  if me.id is null then raise insufficient_privilege using message='access_denied'; end if;
  return me;
end $$;

-- 저장하기 전에는 회원 행을 잠급니다. owner_only는 2단계 인증한 대표만 통과합니다.
create function private.leave_writer(owner_only boolean default false) returns public.profiles
language plpgsql set search_path='' as $$
begin
  perform private.require_member(owner_only);
  return private.leave_viewer();
end $$;

-- 회사 설정

create function private.set_leave_settings(p_body jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform private.leave_writer(true);
  if jsonb_typeof(p_body->'approvalRequired') is distinct from 'boolean'
    or coalesce(p_body->>'calcMode','') not in ('manual','hire_date')
    or coalesce(p_body->>'smallestUnit','') not in ('day','half','quarter','hour')
    or coalesce(p_body->>'dailyHours','')!~'^[1-8]$' then
    return '{"ok":false,"reason":"invalid"}';
  end if;
  insert into public.leave_settings(approval_required,calc_mode,smallest_unit,daily_hours)
    values((p_body->>'approvalRequired')::boolean,p_body->>'calcMode',p_body->>'smallestUnit',
      (p_body->>'dailyHours')::smallint)
    on conflict (company_id) do update set approval_required=excluded.approval_required,
      calc_mode=excluded.calc_mode,smallest_unit=excluded.smallest_unit,
      daily_hours=excluded.daily_hours,updated_at=clock_timestamp();
  return '{"ok":true}';
end $$;

-- 이미 넣은 휴가의 일수는 휴일을 바꿔도 다시 계산하지 않습니다.
create function private.save_company_holiday(p_day date,p_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me public.profiles;
  clean_name text:=coalesce(private.trim_text(p_name),'');
begin
  me:=private.leave_writer(true);
  if p_day is null or not isfinite(p_day) or p_day not between '2000-01-01' and '2100-12-31'
    or char_length(clean_name) not between 1 and 50 then
    return '{"ok":false,"reason":"invalid"}';
  end if;
  insert into public.holidays(company_id,day,name) values(me.company_id,p_day,clean_name)
    on conflict do nothing;
  return '{"ok":true}';
end $$;

create function private.delete_company_holiday(p_id bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me public.profiles;
begin
  me:=private.leave_writer(true);
  delete from public.holidays where id=p_id and company_id=me.company_id;
  if not found then return '{"ok":false,"reason":"not_found"}'; end if;
  return '{"ok":true}';
end $$;

-- 입사일과 일수

-- 대표·관리자가 넣은 입사일은 본인이 바꿀 수 없습니다. 본인은 비어 있을 때만 넣습니다.
create function private.set_hire_date(p_member uuid,p_date date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me public.profiles;
  manager boolean;
  saved public.leave_members;
begin
  me:=private.leave_writer();
  manager:=me.role in ('owner','admin');
  if not manager and (p_member is distinct from me.id or p_date is null) then
    return '{"ok":false,"reason":"forbidden"}';
  end if;
  if p_date is not null and (not isfinite(p_date) or p_date<'1950-01-01'
    or p_date>(statement_timestamp() at time zone 'Asia/Seoul')::date+366) then
    return '{"ok":false,"reason":"invalid"}';
  end if;
  perform 1 from public.profiles where id=p_member and status='approved' and user_id is not null
    for share;
  if not found then return '{"ok":false,"reason":"not_found"}'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_member::text,138));
  if p_date is null then
    delete from public.leave_members where member_id=p_member;
    return '{"ok":true}';
  end if;
  if not manager then
    select * into saved from public.leave_members where member_id=p_member;
    if found and (saved.entered_by<>'self' or saved.hire_date<>p_date) then
      return '{"ok":false,"reason":"locked"}';
    end if;
  end if;
  insert into public.leave_members(member_id,hire_date,entered_by)
    values(p_member,p_date,case when manager then 'admin' else 'self' end)
    on conflict (member_id) do update set hire_date=excluded.hire_date,
      entered_by=excluded.entered_by,updated_at=clock_timestamp();
  return '{"ok":true}';
end $$;

create function private.set_leave_total(p_member uuid,p_year integer,p_days numeric) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me public.profiles;
  config public.leave_settings;
begin
  me:=private.leave_writer();
  if me.role not in ('owner','admin') then raise insufficient_privilege using message='access_denied'; end if;
  if p_year is null or p_year not between 2000 and 2100 or p_days is null or p_days<0 or p_days>366
    or p_days<>round(p_days,3) then
    return '{"ok":false,"reason":"invalid"}';
  end if;
  config:=private.leave_config();
  if config.calc_mode<>'manual' then return '{"ok":false,"reason":"mode"}'; end if;
  perform 1 from public.profiles where id=p_member and status='approved' and user_id is not null
    for share;
  if not found then return '{"ok":false,"reason":"not_found"}'; end if;
  insert into public.leave_grants(member_id,kind,applies_on,days,created_by)
    values(p_member,'total',make_date(p_year,1,1),p_days,me.id)
    on conflict (member_id,applies_on) where kind='total' do update set days=excluded.days,
      created_by=excluded.created_by,created_at=clock_timestamp();
  return '{"ok":true}';
end $$;

-- ID는 화면에서 만듭니다. 응답을 못 받고 다시 보내도 한 번만 더해집니다.
create function private.add_leave_adjustment(p_id uuid,p_member uuid,p_applies_on date,p_days numeric,
  p_memo text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me public.profiles;
  clean_memo text:=coalesce(private.trim_text(p_memo),'');
begin
  me:=private.leave_writer();
  if me.role not in ('owner','admin') then raise insufficient_privilege using message='access_denied'; end if;
  if p_id is null or p_applies_on is null or not isfinite(p_applies_on)
    or p_applies_on not between '2000-01-01' and '2100-12-31' or p_days is null or p_days=0
    or p_days not between -366 and 366 or p_days<>round(p_days,3) or char_length(clean_memo)>200 then
    return '{"ok":false,"reason":"invalid"}';
  end if;
  perform 1 from public.profiles where id=p_member and status='approved' and user_id is not null
    for share;
  if not found then return '{"ok":false,"reason":"not_found"}'; end if;
  insert into public.leave_grants(id,member_id,kind,applies_on,days,memo,created_by)
    values(p_id,p_member,'adjust',p_applies_on,p_days,clean_memo,me.id)
    on conflict (id) do nothing;
  if not found and not exists(select from public.leave_grants where id=p_id and member_id=p_member
    and kind='adjust' and applies_on=p_applies_on and days=p_days and memo=clean_memo) then
    return '{"ok":false,"reason":"conflict"}';
  end if;
  return '{"ok":true}';
end $$;

create function private.delete_leave_adjustment(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me public.profiles;
begin
  me:=private.leave_writer();
  if me.role not in ('owner','admin') then raise insufficient_privilege using message='access_denied'; end if;
  delete from public.leave_grants where id=p_id and kind='adjust';
  if not found then return '{"ok":false,"reason":"not_found"}'; end if;
  return '{"ok":true}';
end $$;

-- 신청과 처리

-- p_body: unit, startsOn, endsOn, half(반차), startsAt(반반차·시간), hours(시간), reason
create function private.request_leave(p_id uuid,p_body jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me public.profiles;
  config public.leave_settings;
  draft public.leave_requests;
  target public.leave_requests;
  hours integer;
  workdays integer;
  hire date;
  period record;
  invalid constant jsonb:='{"ok":false,"reason":"invalid"}';
  conflict constant jsonb:='{"ok":false,"reason":"conflict"}';
begin
  me:=private.leave_writer();
  if p_id is null or jsonb_typeof(p_body) is distinct from 'object'
    or coalesce(p_body->>'unit','') not in ('day','half','quarter','hour')
    or coalesce(p_body->>'startsOn','')!~'^\d{4}-\d{2}-\d{2}$'
    or coalesce(p_body->>'endsOn','')!~'^\d{4}-\d{2}-\d{2}$'
    or coalesce(p_body->>'half','am') not in ('am','pm')
    or coalesce(p_body->>'startsAt','00:00')!~'^([01]\d|2[0-3]):[0-5]\d$'
    or coalesce(p_body->>'hours','1')!~'^[1-8]$'
    or coalesce(jsonb_typeof(p_body->'reason') not in ('string','null'),false)
    or char_length(coalesce(p_body->>'reason',''))>500 then return invalid; end if;
  begin
    draft.unit:=p_body->>'unit';
    draft.starts_on:=(p_body->>'startsOn')::date;
    draft.ends_on:=(p_body->>'endsOn')::date;
    if draft.unit='half' then draft.half:=p_body->>'half'; end if;
    if draft.unit in ('quarter','hour') then draft.starts_at:=(p_body->>'startsAt')::time; end if;
    if draft.unit='hour' then hours:=(p_body->>'hours')::integer; end if;
    draft.reason:=coalesce(private.trim_text(p_body->>'reason'),'');
  exception when data_exception then return invalid;
  end;
  if draft.ends_on<draft.starts_on or draft.ends_on-draft.starts_on>365
    or draft.unit<>'day' and draft.ends_on<>draft.starts_on
    or draft.unit='half' and draft.half is null
    or draft.unit in ('quarter','hour') and draft.starts_at is null
    or draft.unit='hour' and hours is null then return invalid; end if;

  -- 한 사람의 신청은 차례로 처리해 겹침과 잔여를 같은 상태에서 검사합니다.
  perform pg_advisory_xact_lock(hashtextextended(me.id::text,138));
  config:=private.leave_config();
  select * into target from public.leave_requests where id=p_id;
  if found then
    -- 응답을 못 받고 다시 보낸 신청은 내용이 같으면 성공으로 봅니다.
    if target.member_id=me.id and target.status in ('pending','confirmed')
      and row(target.unit,target.starts_on,target.ends_on,target.half,target.starts_at,target.reason)
        is not distinct from
        row(draft.unit,draft.starts_on,draft.ends_on,draft.half,draft.starts_at,draft.reason)
      and (draft.unit<>'hour' or target.minutes=hours*60) then
      return jsonb_build_object('ok',true,'status',target.status);
    end if;
    return conflict;
  end if;

  if array_position(array['day','half','quarter','hour'],draft.unit)
    >array_position(array['day','half','quarter','hour'],config.smallest_unit) then
    return '{"ok":false,"reason":"unit"}';
  end if;
  if hours>config.daily_hours then return invalid; end if;
  -- 공휴일을 아직 넣지 않은 해는 일수를 틀리게 셀 수 있어 받지 않습니다.
  if exists(select from generate_series(extract(year from draft.starts_on)::integer,
      extract(year from draft.ends_on)::integer) y
    where not exists(select from public.holidays h where h.company_id is null
      and h.day between make_date(y,1,1) and make_date(y,12,31))) then
    return '{"ok":false,"reason":"no_holidays"}';
  end if;
  workdays:=private.leave_workdays(draft.starts_on,draft.ends_on);
  if workdays=0 then return '{"ok":false,"reason":"no_workday"}'; end if;
  draft.day_minutes:=config.daily_hours*60;
  draft.minutes:=case draft.unit
    when 'day' then workdays*draft.day_minutes
    when 'half' then draft.day_minutes/2
    when 'quarter' then draft.day_minutes/4
    else hours*60 end;
  if extract(epoch from draft.starts_at)+draft.minutes*60>86400 then return invalid; end if;

  select hire_date into hire from public.leave_members where member_id=me.id;
  if config.calc_mode='hire_date' and hire is null then
    return '{"ok":false,"reason":"no_hire_date"}';
  end if;
  select * into period from private.leave_period(config.calc_mode,hire,draft.starts_on);
  if not found then return '{"ok":false,"reason":"before_hire"}'; end if;
  if draft.ends_on>=period.ends then return '{"ok":false,"reason":"split_period"}'; end if;

  -- 종일 휴가는 날짜만 겹쳐도, 일부 휴가는 같은 반차·겹치는 시각·하루 초과일 때 겹칩니다.
  -- 근무 시작 시각을 정하지 않아 반차와 시각 휴가는 확실히 겹칠 때만 막습니다: 오전 반차와
  -- 12시 전에 시작하는 휴가, 오후 반차와 13시 뒤에 끝나는 휴가.
  if exists(select from public.leave_requests r
      where r.member_id=me.id and r.status in ('pending','confirmed')
        and r.starts_on<=draft.ends_on and r.ends_on>=draft.starts_on
        and (draft.unit='day' or r.unit='day' or r.half=draft.half
          or extract(epoch from r.starts_at)<extract(epoch from draft.starts_at)+draft.minutes*60
            and extract(epoch from draft.starts_at)<extract(epoch from r.starts_at)+r.minutes*60
          or r.half='am' and draft.starts_at<'12:00'
          or r.half='pm' and extract(epoch from draft.starts_at)+draft.minutes*60>13*3600
          or draft.half='am' and r.starts_at<'12:00'
          or draft.half='pm' and extract(epoch from r.starts_at)+r.minutes*60>13*3600))
    or draft.unit<>'day' and draft.minutes::numeric/draft.day_minutes+coalesce((
        select sum(r.minutes::numeric/r.day_minutes) from public.leave_requests r
          where r.member_id=me.id and r.status in ('pending','confirmed')
            and r.starts_on=draft.starts_on),0)>1.0001 then
    return '{"ok":false,"reason":"overlap"}';
  end if;
  if private.leave_over(me.id,config.calc_mode,hire,period.starts,period.ends,draft.starts_on,
    draft.minutes::numeric/draft.day_minutes,true) then return '{"ok":false,"reason":"balance"}'; end if;

  draft.status:=case when config.approval_required and me.role<>'owner' then 'pending' else 'confirmed' end;
  begin
    insert into public.leave_requests(id,member_id,unit,starts_on,ends_on,half,starts_at,minutes,
        day_minutes,reason,status)
      values(p_id,me.id,draft.unit,draft.starts_on,draft.ends_on,draft.half,draft.starts_at,
        draft.minutes,draft.day_minutes,draft.reason,draft.status);
  exception
    when unique_violation then return conflict;
    when check_violation or not_null_violation then return invalid;
  end;
  return jsonb_build_object('ok',true,'status',draft.status);
end $$;

-- 본인은 승인 대기이거나 시작 전인 휴가를, 대표·관리자는 지난 휴가도 취소합니다.
create function private.cancel_leave(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me public.profiles;
  manager boolean;
  target public.leave_requests;
begin
  me:=private.leave_writer();
  manager:=me.role in ('owner','admin');
  select * into target from public.leave_requests where id=p_id for update;
  if target.id is null then return '{"ok":false,"reason":"not_found"}'; end if;
  if target.member_id<>me.id and not manager then return '{"ok":false,"reason":"forbidden"}'; end if;
  if target.status='cancelled' then return '{"ok":true}'; end if;
  if target.status='rejected' then return '{"ok":false,"reason":"conflict"}'; end if;
  if not manager and target.status='confirmed'
    and target.starts_on<=(statement_timestamp() at time zone 'Asia/Seoul')::date then
    return '{"ok":false,"reason":"past"}';
  end if;
  update public.leave_requests set status='cancelled',decided_by=me.id,decided_at=clock_timestamp(),
    updated_at=clock_timestamp() where id=p_id;
  return '{"ok":true}';
end $$;

-- 관리자 본인의 신청은 대표나 다른 관리자가 처리합니다.
create function private.decide_leave(p_id uuid,p_approve boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me public.profiles;
  config public.leave_settings;
  target public.leave_requests;
  applicant uuid;
  hire date;
  period record;
begin
  me:=private.leave_writer();
  if me.role not in ('owner','admin') then raise insufficient_privilege using message='access_denied'; end if;
  if p_approve is null then return '{"ok":false,"reason":"invalid"}'; end if;
  select member_id into applicant from public.leave_requests where id=p_id;
  if applicant is null then return '{"ok":false,"reason":"not_found"}'; end if;
  -- 신청과 같은 잠금 순서(회원 → 신청 행)입니다.
  perform pg_advisory_xact_lock(hashtextextended(applicant::text,138));
  select * into target from public.leave_requests where id=p_id for update;
  -- 기다리는 동안 신청자가 퇴사해 기록이 옮겨졌을 수 있습니다.
  if target.id is null then return '{"ok":false,"reason":"not_found"}'; end if;
  if target.status<>'pending' then
    if target.status=(case when p_approve then 'confirmed' else 'rejected' end) then
      return '{"ok":true}';
    end if;
    return '{"ok":false,"reason":"conflict"}';
  end if;
  if applicant=me.id and me.role<>'owner' then return '{"ok":false,"reason":"self"}'; end if;
  if p_approve then
    -- 신청한 뒤 일수를 줄였을 수 있어 다시 확인합니다.
    config:=private.leave_config();
    select hire_date into hire from public.leave_members where member_id=applicant;
    select * into period from private.leave_period(config.calc_mode,hire,target.starts_on);
    if not found or private.leave_over(applicant,config.calc_mode,hire,period.starts,period.ends,
      target.starts_on,target.minutes::numeric/target.day_minutes,false) then
      return '{"ok":false,"reason":"balance"}';
    end if;
  end if;
  update public.leave_requests set status=case when p_approve then 'confirmed' else 'rejected' end,
    decided_by=me.id,decided_at=clock_timestamp(),updated_at=clock_timestamp() where id=p_id;
  return '{"ok":true}';
end $$;

-- 읽기

-- 누가 언제 쉬는지는 구성원 모두, 승인 대기와 사유는 본인과 대표·관리자만 봅니다.
create function private.list_leaves(p_from date,p_to date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  me public.profiles;
  manager boolean;
begin
  me:=private.leave_viewer();
  manager:=me.role in ('owner','admin');
  if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to)
    or p_to<p_from or p_to-p_from>400 then
    raise invalid_parameter_value using message='invalid_range';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id',r.id,'memberId',r.member_id,'name',coalesce(p.display_name,'탈퇴한 회원'),'unit',r.unit,
      'startsOn',r.starts_on,'endsOn',r.ends_on,'half',r.half,'startsAt',to_char(r.starts_at,'HH24:MI'),
      'minutes',r.minutes,'status',r.status,'mine',r.member_id=me.id,
      'reason',case when manager or r.member_id=me.id then r.reason end)
      order by r.starts_on,r.starts_at nulls first,p.display_name,r.id),'[]'::jsonb)
    from public.leave_requests r join public.profiles p on p.id=r.member_id
    where r.starts_on<=p_to and r.ends_on>=p_from
      and (r.status='confirmed' or r.status='pending' and (manager or r.member_id=me.id)));
end $$;

-- 본인의 설정·입사일·잔여와 이 기간부터의 신청 내역. p_on이 null이면 오늘입니다.
create function private.my_leave(p_on date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  me public.profiles;
  today date:=(statement_timestamp() at time zone 'Asia/Seoul')::date;
  on_day date;
  saved public.leave_members;
  balance jsonb;
begin
  me:=private.leave_viewer();
  on_day:=coalesce(p_on,today);
  if not isfinite(on_day) or on_day not between '2000-01-01' and '2100-12-31' then
    raise invalid_parameter_value using message='invalid_range';
  end if;
  select * into saved from public.leave_members where member_id=me.id;
  balance:=private.leave_balance(me.id,on_day);
  return jsonb_build_object(
    'memberId',me.id,
    'settings',private.leave_settings_json(private.leave_config()),
    'hireDate',saved.hire_date,'hireEnteredBy',saved.entered_by,'balance',balance,
    'requests',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',r.id,'unit',r.unit,'startsOn',r.starts_on,'endsOn',r.ends_on,'half',r.half,
        'startsAt',to_char(r.starts_at,'HH24:MI'),'minutes',r.minutes,'dayMinutes',r.day_minutes,
        'reason',r.reason,'status',r.status,
        'canCancel',r.status='pending' or r.status='confirmed'
          and (me.role in ('owner','admin') or r.starts_on>today))
        order by r.starts_on desc,r.starts_at desc nulls last,r.id),'[]'::jsonb)
      from public.leave_requests r where r.member_id=me.id
        and r.starts_on>=coalesce((balance->>'startsOn')::date,on_day)));
end $$;

-- 대표·관리자의 설정, 직원별 현황, 승인 대기, 회사 휴일, 퇴사자 기록
create function private.leave_admin(p_on date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  me public.profiles;
  on_day date;
begin
  me:=private.leave_viewer();
  if me.role not in ('owner','admin') then raise insufficient_privilege using message='access_denied'; end if;
  on_day:=coalesce(p_on,(statement_timestamp() at time zone 'Asia/Seoul')::date);
  if not isfinite(on_day) or on_day not between '2000-01-01' and '2100-12-31' then
    raise invalid_parameter_value using message='invalid_range';
  end if;
  return jsonb_build_object(
    'settings',private.leave_settings_json(private.leave_config()),
    'members',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'name',p.display_name,'role',p.role,
        'hireDate',m.hire_date,'hireEnteredBy',m.entered_by,'balance',b.value,
        'total',(select g.days from public.leave_grants g where g.member_id=p.id and g.kind='total'
          and g.applies_on=(b.value->>'startsOn')::date),
        'adjustments',(select coalesce(jsonb_agg(jsonb_build_object(
              'id',g.id,'appliesOn',g.applies_on,'days',g.days,'memo',g.memo)
              order by g.applies_on,g.created_at),'[]'::jsonb)
            from public.leave_grants g where g.member_id=p.id and g.kind='adjust'
              and g.applies_on between (b.value->>'startsOn')::date and (b.value->>'endsOn')::date))
        order by p.display_name,p.id),'[]'::jsonb)
      from public.profiles p
        left join public.leave_members m on m.member_id=p.id
        cross join lateral (select private.leave_balance(p.id,on_day) as value) b
      where p.status='approved' and p.user_id is not null),
    'pending',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',r.id,'memberId',r.member_id,'name',coalesce(p.display_name,'탈퇴한 회원'),'unit',r.unit,
        'startsOn',r.starts_on,'endsOn',r.ends_on,'half',r.half,'startsAt',to_char(r.starts_at,'HH24:MI'),
        'minutes',r.minutes,'dayMinutes',r.day_minutes,'reason',r.reason)
        order by r.starts_on,r.created_at,r.id),'[]'::jsonb)
      from public.leave_requests r join public.profiles p on p.id=r.member_id
      where r.status='pending'),
    'holidays',(select coalesce(jsonb_agg(jsonb_build_object('id',h.id,'day',h.day,'name',h.name)
        order by h.day,h.name),'[]'::jsonb)
      from public.holidays h where h.company_id=me.company_id),
    'former',(select coalesce(jsonb_agg(jsonb_build_object(
        'id',a.member_id,'name',a.name,'hireDate',a.hire_date,
        'leftOn',(a.left_at at time zone 'Asia/Seoul')::date,
        'purgeOn',(a.purge_at at time zone 'Asia/Seoul')::date,
        'requests',a.requests,'grants',a.grants,'accruals',a.accruals)
        order by a.left_at desc,a.name,a.member_id),'[]'::jsonb)
      from public.leave_archive a));
end $$;

-- 퇴사자 기록 옮기기

-- 탈퇴 처리는 이름을 바로 비우므로 그 전에 옮깁니다. 회원을 바꾸는 함수(app_tenant, 예약 작업)의
-- 권한으로 실행됩니다.
create function private.archive_leave() returns trigger
language plpgsql set search_path='' as $$
declare
  hire date;
  today date:=(statement_timestamp() at time zone 'Asia/Seoul')::date;
begin
  -- 진행 중인 승인·취소·조정 삭제가 끝나기를 기다린 뒤 그 결과를 옮깁니다.
  perform 1 from public.leave_requests where member_id=old.id for update;
  perform 1 from public.leave_grants where member_id=old.id for update;
  select hire_date into hire from public.leave_members where member_id=old.id;
  if hire is not null
    or exists(select from public.leave_grants where member_id=old.id)
    or exists(select from public.leave_requests where member_id=old.id) then
    insert into public.leave_archive(member_id,company_id,name,hire_date,requests,grants,accruals)
    select old.id,old.company_id,coalesce(old.display_name,old.signup_name,'이름 없음'),
      hire,
      (select coalesce(jsonb_agg(jsonb_build_object('unit',r.unit,'startsOn',r.starts_on,
          'endsOn',r.ends_on,'half',r.half,'startsAt',to_char(r.starts_at,'HH24:MI'),
          'minutes',r.minutes,'dayMinutes',r.day_minutes,'reason',r.reason,'status',r.status,
          'decidedAt',r.decided_at,'createdAt',r.created_at)
          order by r.starts_on,r.created_at,r.id),'[]'::jsonb)
        from public.leave_requests r where r.member_id=old.id),
      (select coalesce(jsonb_agg(jsonb_build_object('kind',g.kind,'appliesOn',g.applies_on,
          'days',g.days,'memo',g.memo) order by g.applies_on,g.created_at,g.id),'[]'::jsonb)
        from public.leave_grants g where g.member_id=old.id),
      -- 입사일 기준은 부여 일수를 저장하지 않으므로 기간별 법정 일수를 함께 남깁니다.
      (select coalesce(jsonb_agg(jsonb_build_object('startsOn',p.starts,'endsOn',p.ends-1,
          'days',private.leave_legal_days(hire,least(today,p.ends-1))) order by p.starts),'[]'::jsonb)
        from generate_series(0,(today-hire)/365) n
        cross join lateral (select private.leave_anniversary(hire,12*n) as starts,
          private.leave_anniversary(hire,12*(n+1)) as ends) p
        where p.starts<=today and exists(select from public.leave_settings s
          where s.company_id=old.company_id and s.calc_mode='hire_date'));
    delete from public.leave_requests where member_id=old.id;
    delete from public.leave_grants where member_id=old.id;
    delete from public.leave_members where member_id=old.id;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
revoke all on function private.archive_leave() from public,anon,authenticated,service_role;
create trigger leave_archive_withdraw before update of status on public.profiles
  for each row when (old.status<>'withdrawn' and new.status='withdrawn')
  execute function private.archive_leave();
create trigger leave_archive_delete before delete on public.profiles
  for each row execute function private.archive_leave();

-- 보존 기한이 지난 기록은 매일(한국 시간 03:30) 지웁니다.
select cron.schedule('invoice-leave-archive-expiry','30 18 * * *',
  'delete from public.leave_archive where purge_at<=clock_timestamp()');

create function public.set_leave_settings(p_body jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select private.set_leave_settings(p_body) $$;
create function public.save_company_holiday(p_day date,p_name text) returns jsonb
language sql security invoker set search_path='' as $$ select private.save_company_holiday(p_day,p_name) $$;
create function public.delete_company_holiday(p_id bigint) returns jsonb
language sql security invoker set search_path='' as $$ select private.delete_company_holiday(p_id) $$;
-- p_date를 빼면 지웁니다(대표·관리자).
create function public.set_hire_date(p_member uuid,p_date date default null) returns jsonb
language sql security invoker set search_path='' as $$ select private.set_hire_date(p_member,p_date) $$;
create function public.set_leave_total(p_member uuid,p_year integer,p_days numeric) returns jsonb
language sql security invoker set search_path=''
as $$ select private.set_leave_total(p_member,p_year,p_days) $$;
create function public.add_leave_adjustment(p_id uuid,p_member uuid,p_applies_on date,p_days numeric,
  p_memo text) returns jsonb
language sql security invoker set search_path=''
as $$ select private.add_leave_adjustment(p_id,p_member,p_applies_on,p_days,p_memo) $$;
create function public.delete_leave_adjustment(p_id uuid) returns jsonb
language sql security invoker set search_path='' as $$ select private.delete_leave_adjustment(p_id) $$;
create function public.request_leave(p_id uuid,p_body jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select private.request_leave(p_id,p_body) $$;
create function public.cancel_leave(p_id uuid) returns jsonb
language sql security invoker set search_path='' as $$ select private.cancel_leave(p_id) $$;
create function public.decide_leave(p_id uuid,p_approve boolean) returns jsonb
language sql security invoker set search_path='' as $$ select private.decide_leave(p_id,p_approve) $$;
create function public.list_leaves(p_from date,p_to date) returns jsonb
language sql stable security invoker set search_path='' as $$ select private.list_leaves(p_from,p_to) $$;
create function public.my_leave(p_on date default null) returns jsonb
language sql stable security invoker set search_path='' as $$ select private.my_leave(p_on) $$;
create function public.leave_admin(p_on date default null) returns jsonb
language sql stable security invoker set search_path='' as $$ select private.leave_admin(p_on) $$;

revoke all on function
  private.leave_anniversary(date,integer),private.leave_period(text,date,date),
  private.leave_legal_days(date,date),private.leave_workdays(date,date),
  private.leave_granted(uuid,text,date,date,date,date),
  private.leave_over(uuid,text,date,date,date,date,numeric,boolean),private.leave_config(),
  private.leave_settings_json(public.leave_settings),private.leave_balance(uuid,date),
  private.leave_viewer(),private.leave_writer(boolean),
  private.set_leave_settings(jsonb),private.save_company_holiday(date,text),
  private.delete_company_holiday(bigint),private.set_hire_date(uuid,date),
  private.set_leave_total(uuid,integer,numeric),
  private.add_leave_adjustment(uuid,uuid,date,numeric,text),private.delete_leave_adjustment(uuid),
  private.request_leave(uuid,jsonb),private.cancel_leave(uuid),private.decide_leave(uuid,boolean),
  private.list_leaves(date,date),private.my_leave(date),private.leave_admin(date),
  public.set_leave_settings(jsonb),public.save_company_holiday(date,text),
  public.delete_company_holiday(bigint),public.set_hire_date(uuid,date),
  public.set_leave_total(uuid,integer,numeric),
  public.add_leave_adjustment(uuid,uuid,date,numeric,text),public.delete_leave_adjustment(uuid),
  public.request_leave(uuid,jsonb),public.cancel_leave(uuid),public.decide_leave(uuid,boolean),
  public.list_leaves(date,date),public.my_leave(date),public.leave_admin(date)
  from public,anon,authenticated,service_role;
grant execute on function
  private.leave_anniversary(date,integer),private.leave_period(text,date,date),
  private.leave_legal_days(date,date),private.leave_workdays(date,date),
  private.leave_granted(uuid,text,date,date,date,date),
  private.leave_over(uuid,text,date,date,date,date,numeric,boolean),private.leave_config(),
  private.leave_settings_json(public.leave_settings),private.leave_balance(uuid,date),
  private.leave_viewer(),private.leave_writer(boolean)
  to app_tenant;
grant execute on function
  private.set_leave_settings(jsonb),private.save_company_holiday(date,text),
  private.delete_company_holiday(bigint),private.set_hire_date(uuid,date),
  private.set_leave_total(uuid,integer,numeric),
  private.add_leave_adjustment(uuid,uuid,date,numeric,text),private.delete_leave_adjustment(uuid),
  private.request_leave(uuid,jsonb),private.cancel_leave(uuid),private.decide_leave(uuid,boolean),
  private.list_leaves(date,date),private.my_leave(date),private.leave_admin(date),
  public.set_leave_settings(jsonb),public.save_company_holiday(date,text),
  public.delete_company_holiday(bigint),public.set_hire_date(uuid,date),
  public.set_leave_total(uuid,integer,numeric),
  public.add_leave_adjustment(uuid,uuid,date,numeric,text),public.delete_leave_adjustment(uuid),
  public.request_leave(uuid,jsonb),public.cancel_leave(uuid),public.decide_leave(uuid,boolean),
  public.list_leaves(date,date),public.my_leave(date),public.leave_admin(date)
  to authenticated;

grant create on schema private to app_tenant;
alter function private.set_leave_settings(jsonb) owner to app_tenant;
alter function private.save_company_holiday(date,text) owner to app_tenant;
alter function private.delete_company_holiday(bigint) owner to app_tenant;
alter function private.set_hire_date(uuid,date) owner to app_tenant;
alter function private.set_leave_total(uuid,integer,numeric) owner to app_tenant;
alter function private.add_leave_adjustment(uuid,uuid,date,numeric,text) owner to app_tenant;
alter function private.delete_leave_adjustment(uuid) owner to app_tenant;
alter function private.request_leave(uuid,jsonb) owner to app_tenant;
alter function private.cancel_leave(uuid) owner to app_tenant;
alter function private.decide_leave(uuid,boolean) owner to app_tenant;
alter function private.list_leaves(date,date) owner to app_tenant;
alter function private.my_leave(date) owner to app_tenant;
alter function private.leave_admin(date) owner to app_tenant;
revoke create on schema private from app_tenant;

-- 공간 영구 삭제에 연차 자료를 더합니다.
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
    delete from public.leave_requests where company_id=space;
    delete from public.leave_grants where company_id=space;
    delete from public.leave_members where company_id=space;
    delete from public.leave_settings where company_id=space;
    -- 공간을 삭제하면 퇴사자의 보존 기록도 함께 지웁니다.
    delete from public.leave_archive where company_id=space;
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
