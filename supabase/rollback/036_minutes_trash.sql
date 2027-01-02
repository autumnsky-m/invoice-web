-- T036-2 이전 함수 복원. 사용 중인 회의록이 있는 경우 이전 동작으로 되돌리지 않는다.
begin;
set local lock_timeout='2s';
lock table public.minutes in share mode;
do $$ begin
  if exists(select from public.minutes) then raise exception 'minutes exist'; end if;
end $$;
drop function public.trashed_minutes(uuid);
drop function private.trashed_minutes(uuid);
create or replace function private.create_folder(p_name text)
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
create or replace function private.move_to_trash(p_target jsonb)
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

create or replace function private.resolve_trash(p_selection jsonb,p_restore boolean)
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

drop function public.list_trash();
drop function private.list_trash();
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

create function public.list_trash()
returns table(batch_id uuid,folder_name text,manual boolean,deleted_at timestamptz,
  actor text,server_now timestamptz,quotes jsonb)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_trash() $$;

revoke all on function private.list_trash(),public.list_trash() from public,anon,authenticated,service_role;
grant execute on function private.list_trash(),public.list_trash() to authenticated;
commit;
