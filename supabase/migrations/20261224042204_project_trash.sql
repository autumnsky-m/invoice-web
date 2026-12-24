-- 직접 만든 폴더만 보관한다. 자동 폴더는 활성 견적의 project_name으로 구한다.
create table public.project_folders (
  name text primary key check (name <> '' and name = private.project_name(name)),
  version uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table public.trash_batches (
  id uuid primary key default gen_random_uuid(),
  folder_name text check (folder_name <> '' and folder_name = private.project_name(folder_name)),
  manual boolean not null default false check (not manual or folder_name is not null),
  deleted_by uuid references public.profiles(id) on delete set null,
  deleted_at timestamptz not null default clock_timestamp()
);
create index trash_batches_expiry on public.trash_batches(deleted_at);
create index trash_batches_actor on public.trash_batches(deleted_by);
alter table public.quotes drop constraint quotes_before_trash,
  add constraint quotes_trash_batch_fk foreign key(trash_batch_id)
    references public.trash_batches(id) on delete cascade;
create index quotes_trash_batch on public.quotes(trash_batch_id);

alter table public.project_folders enable row level security;
alter table public.trash_batches enable row level security;
revoke all on public.project_folders, public.trash_batches from public, anon, authenticated, service_role;
create policy read_folders on public.project_folders for select to authenticated
  using ((select private.is_approved_member()));
create policy read_unexpired_trash on public.trash_batches for select to authenticated
  using ((select private.is_approved_member()) and deleted_at > statement_timestamp() - interval '720 hours');
grant select on public.project_folders to authenticated;
grant select(id,folder_name,manual,deleted_at) on public.trash_batches to authenticated;

-- 이름이 같은 폴더에 한해서 생성·전체 이동·복원을 직렬화한다.
create function private.lock_folder(p_name text)
returns void language sql strict set search_path = ''
as $$ select pg_advisory_xact_lock(hashtextextended(p_name, 2102)) $$;

create function private.create_folder(p_name text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  folder text := private.project_name(p_name);
  created boolean := false;
begin
  perform private.require_member();
  if coalesce(folder,'')='' then return '{"ok":false,"reason":"failed"}'::jsonb; end if;
  perform private.lock_folder(folder);
  if not exists (select from public.quotes where project_name=folder and trash_batch_id is null) then
    insert into public.project_folders(name) values(folder) on conflict(name) do nothing;
    created := found;
  end if;
  return jsonb_build_object('ok',true,'created',created,'name',folder);
end
$$;

-- 확인창에 표시한 폴더 버전과 견적 ID 집합이 모두 일치해야 한다.
create function private.move_to_trash(p_target jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.require_member();
  stale constant jsonb := '{"ok":false,"reason":"stale"}';
  folder text;
  folder_version uuid;
  confirmed uuid[];
  selected uuid[];
  has_published boolean;
  batch uuid;
  single_id uuid;
begin
  if p_target->>'kind'='folder' then
    folder := private.project_name(p_target->>'name');
    if coalesce(folder,'')='' or jsonb_typeof(p_target->'name') is distinct from 'string'
      or jsonb_typeof(p_target->'quoteIds') is distinct from 'array' or not p_target ? 'version'
    then return stale; end if;
    perform private.lock_folder(folder);
    select version into folder_version from public.project_folders where name=folder for update;
    if folder_version is distinct from (p_target->>'version')::uuid then return stale; end if;
    confirmed := array(select value::uuid from jsonb_array_elements_text(p_target->'quoteIds') order by 1);
  elsif p_target->>'kind'='quote' then
    single_id := (p_target->>'id')::uuid;
    if single_id is null then return stale; end if;
    confirmed := array[single_id];
  else
    return stale;
  end if;

  -- 021-1의 저장·발행과 동일한 견적 행 잠금. 기다린 뒤 발행 상태를 다시 판정한다.
  select coalesce(array_agg(id order by id),'{}'::uuid[]),bool_or(status='published')
    into selected,has_published
  from (select id,status from public.quotes
    where trash_batch_id is null and (id=single_id or project_name=folder)
    order by id for update) locked;
  if has_published then return '{"ok":false,"reason":"published"}'::jsonb; end if;
  if confirmed is distinct from selected or (cardinality(selected)=0 and folder_version is null)
    then return stale; end if;

  insert into public.trash_batches(folder_name,manual,deleted_by)
    values(folder,folder_version is not null,actor) returning id into batch;
  if folder_version is not null then
    delete from public.project_folders where version=folder_version;
  end if;
  update public.quotes set trash_batch_id=batch,revision=revision+1,updated_at=clock_timestamp()
    where id=any(selected);
  return jsonb_build_object('ok',true,'batchId',batch,'quoteIds',selected);
exception when invalid_text_representation then return stale;
end
$$;

create function private.resolve_trash(p_selection jsonb,p_restore boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  stale constant jsonb := '{"ok":false,"reason":"stale"}';
  batch public.trash_batches;
  whole boolean;
  selected uuid[];
  item uuid;
begin
  perform private.require_member();
  if p_restore is null then return stale; end if;
  select * into batch from public.trash_batches where id=(p_selection->>'batchId')::uuid for update;
  if not found or batch.deleted_at <= clock_timestamp()-interval '720 hours' then return stale; end if;
  if p_selection->>'kind'='batch' then
    whole := true;
    if jsonb_typeof(p_selection->'count') is distinct from 'number' then return stale; end if;
    if p_restore and batch.manual then perform private.lock_folder(batch.folder_name); end if;
  elsif p_selection->>'kind'='quote' then
    whole := false;
    item := (p_selection->>'quoteId')::uuid;
  else
    return stale;
  end if;
  selected := array(select id from public.quotes
    where trash_batch_id=batch.id and (whole or id=item) order by id for update);
  if (whole and cardinality(selected) <> (p_selection->'count')::numeric)
    or (not whole and cardinality(selected)<>1)
    or batch.deleted_at <= clock_timestamp()-interval '720 hours' then return stale; end if;

  if p_restore then
    if whole and batch.manual then
      insert into public.project_folders(name,version) values(batch.folder_name,batch.id)
        on conflict(name) do nothing;
    end if;
    update public.quotes set trash_batch_id=null,revision=revision+1,updated_at=clock_timestamp()
      where id=any(selected) and trash_batch_id=batch.id;
  elsif not whole then
    delete from public.quotes where id=item and trash_batch_id=batch.id;
  end if;
  -- 전체 영구 삭제는 해당 이동 기록에 아직 남은 견적만 외래 키로 정리한다.
  if whole or (not batch.manual and not exists
    (select from public.quotes where trash_batch_id=batch.id)) then
    delete from public.trash_batches where id=batch.id;
  end if;
  return jsonb_build_object('ok',true,'batchId',batch.id,'quoteIds',selected);
exception when invalid_text_representation then return stale;
end
$$;

-- 휴지통은 일반 조회 정책을 열지 않고 첫 안의 합계 계산 입력과 목록용 정보만 읽는다.
create function private.list_trash()
returns table(batch_id uuid,folder_name text,manual boolean,deleted_at timestamptz,
  actor text,server_now timestamptz,quotes jsonb)
language sql stable security definer set search_path = ''
as $$
  select b.id,b.folder_name,b.manual,b.deleted_at,coalesce(m.display_name,'탈퇴한 회원'),
    statement_timestamp(),coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',q.id,'documentNumber',q.document_number,'title',q.title,'status',q.status,
        'clientName',q.client_name,'issueDate',q.issue_date,'alias',q.alias,'isCopy',q.copied_title is not null,
        'managementRate',q.management_rate,'profitRate',q.profit_rate,'roundingUnit',q.rounding_unit,
        'items',coalesce((select jsonb_agg(jsonb_build_object('position',i.position,'quantity',i.quantity,
          'days',i.days,'unitPrice',i.unit_price,'manualAmount',i.manual_amount,'excluded',i.excluded)
          order by i.position) from public.quote_plans p join public.quote_items i on i.plan_id=p.id
          where p.quote_id=q.id and p.position=0),'[]'::jsonb)
      ) order by q.issue_date desc,q.id) from public.quotes q where q.trash_batch_id=b.id
    ),'[]'::jsonb)
  from public.trash_batches b left join public.profiles m on m.id=b.deleted_by and m.status<>'withdrawn'
  where (select private.is_approved_member()) and b.deleted_at > statement_timestamp()-interval '720 hours'
  order by b.deleted_at desc,b.id
$$;

-- 직접 연 견적의 복원 안내용. 만료되었거나 볼 수 없으면 결과가 없다.
create function private.trashed_quote(p_id uuid)
returns table(batch_id uuid,is_folder boolean)
language sql stable security definer set search_path = ''
as $$
  select b.id,b.folder_name is not null from public.quotes q
    join public.trash_batches b on b.id=q.trash_batch_id
    where (select private.is_approved_member()) and q.id=p_id
      and b.deleted_at > statement_timestamp()-interval '720 hours'
$$;

create function public.create_folder(p_name text)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.create_folder(p_name) $$;
create function public.move_to_trash(p_target jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.move_to_trash(p_target) $$;
create function public.restore_trash(p_selection jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.resolve_trash(p_selection,true) $$;
create function public.purge_trash(p_selection jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.resolve_trash(p_selection,false) $$;
create function public.list_trash()
returns table(batch_id uuid,folder_name text,manual boolean,deleted_at timestamptz,
  actor text,server_now timestamptz,quotes jsonb)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_trash() $$;
create function public.trashed_quote(p_id uuid)
returns table(batch_id uuid,is_folder boolean)
language sql stable security invoker set search_path = ''
as $$ select * from private.trashed_quote(p_id) $$;

grant execute on function private.create_folder(text),private.move_to_trash(jsonb),
  private.resolve_trash(jsonb,boolean),private.list_trash(),private.trashed_quote(uuid),
  public.create_folder(text),public.move_to_trash(jsonb),public.restore_trash(jsonb),
  public.purge_trash(jsonb),public.list_trash(),public.trashed_quote(uuid) to authenticated;

-- 예약 실행이 늦어져도 조회·복원은 720시간에 닫힌다. 예약 작업은 잠긴 묶음을 다음 회차에 처리한다.
create function private.expire_trash()
returns bigint language sql set search_path = ''
as $$
  with expired as (
    select id from public.trash_batches where deleted_at <= statement_timestamp()-interval '720 hours'
    order by deleted_at,id for update skip locked
  ), removed as (
    delete from public.trash_batches b using expired e where b.id=e.id returning b.id
  )
  select count(*) from removed
$$;
revoke all on function private.expire_trash() from public,anon,authenticated,service_role;
create extension if not exists pg_cron;
select cron.schedule('invoice-trash-expiry','0 * * * *','select private.expire_trash()');
