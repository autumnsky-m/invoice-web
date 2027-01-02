-- T036-2. 폴더 이름과 이동 시의 문서 집합을 함께 검증한다.
set local lock_timeout='2s';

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
  if not exists (select from public.quotes where project_name=folder and trash_batch_id is null)
    and not exists (select from public.minutes where project_name=folder and trash_batch_id is null) then
    insert into public.project_folders(name) values(folder) on conflict(name) do nothing;
    created := found;
  end if;
  return jsonb_build_object('ok',true,'created',created,'name',folder);
end
$$;

-- 확인창에 표시한 폴더 버전과 두 종류의 문서 ID 집합이 모두 일치해야 한다.
create or replace function private.move_to_trash(p_target jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.require_member();
  stale constant jsonb := '{"ok":false,"reason":"stale"}';
  folder text;
  folder_version uuid;
  confirmed uuid[] := '{}';
  confirmed_minutes uuid[] := '{}';
  selected uuid[];
  selected_minutes uuid[];
  has_published boolean;
  batch uuid;
  single_id uuid;
begin
  if p_target->>'kind'='folder' then
    folder := private.project_name(p_target->>'name');
    if coalesce(folder,'')='' or jsonb_typeof(p_target->'name') is distinct from 'string'
      or jsonb_typeof(p_target->'quoteIds') is distinct from 'array' or not p_target ? 'version'
      or (p_target ? 'minutesIds' and jsonb_typeof(p_target->'minutesIds') is distinct from 'array')
    then return stale; end if;
    perform private.lock_folder(folder);
    select version into folder_version from public.project_folders where name=folder for update;
    if folder_version is distinct from (p_target->>'version')::uuid then return stale; end if;
    confirmed := array(select value::uuid from jsonb_array_elements_text(p_target->'quoteIds') order by 1);
    -- 기존 견적 전용 클라이언트는 회의록을 확인하지 않았다.
    confirmed_minutes := array(select value::uuid from jsonb_array_elements_text(p_target->'minutesIds') order by 1);
  elsif p_target->>'kind' in ('quote','minutes') then
    single_id := (p_target->>'id')::uuid;
    if single_id is null then return stale; end if;
    if p_target->>'kind'='quote' then confirmed := array[single_id];
    else confirmed_minutes := array[single_id]; end if;
  else
    return stale;
  end if;

  -- 021-1의 저장·발행과 동일한 견적 행 잠금. 기다린 뒤 발행 상태를 다시 판정한다.
  select coalesce(array_agg(id order by id),'{}'::uuid[]),bool_or(status='published')
    into selected,has_published
  from (select id,status from public.quotes
    where trash_batch_id is null and ((p_target->>'kind'='quote' and id=single_id) or project_name=folder)
    order by id for update) locked;
  if has_published then return '{"ok":false,"reason":"published"}'::jsonb; end if;
  -- 공유·저장 함수도 부모 행부터 잠근다. 기다린 후의 공유 상태로 판단한다.
  selected_minutes := array(select id from public.minutes
    where trash_batch_id is null and ((p_target->>'kind'='minutes' and id=single_id) or project_name=folder)
    order by id for update);
  if exists(select from public.minutes_shares where minutes_id=any(selected_minutes)
      and expires_at>clock_timestamp()) then return '{"ok":false,"reason":"shared"}'::jsonb; end if;
  if confirmed is distinct from selected or confirmed_minutes is distinct from selected_minutes
    or (cardinality(selected)+cardinality(selected_minutes)=0 and folder_version is null)
    then return stale; end if;

  insert into public.trash_batches(folder_name,manual,deleted_by)
    values(folder,folder_version is not null,actor) returning id into batch;
  if folder_version is not null then
    delete from public.project_folders where version=folder_version;
  end if;
  update public.quotes set trash_batch_id=batch,revision=revision+1,updated_at=clock_timestamp()
    where id=any(selected);
  delete from public.minutes_shares where minutes_id=any(selected_minutes);
  delete from private.minutes_viewers where minutes_id=any(selected_minutes);
  -- 미저장 초안에 미리 채운 폴더가 복원 시 확정되지 않게 한다.
  update public.minutes set trash_batch_id=batch,revision=revision+1,updated_at=clock_timestamp(),
    body=case when revision=1 and not copied then jsonb_set(body,'{project}','""') else body end
    where id=any(selected_minutes);
  return jsonb_build_object('ok',true,'batchId',batch,'quoteIds',selected,'minutesIds',selected_minutes);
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
  selected_minutes uuid[];
  item uuid;
  minutes_item uuid;
  total integer;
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
  elsif p_selection->>'kind'='minutes' then
    whole := false;
    minutes_item := (p_selection->>'minutesId')::uuid;
  else
    return stale;
  end if;
  selected := array(select id from public.quotes
    where trash_batch_id=batch.id and (whole or id=item) order by id for update);
  selected_minutes := array(select id from public.minutes
    where trash_batch_id=batch.id and (whole or id=minutes_item) order by id for update);
  total := cardinality(selected)+cardinality(selected_minutes);
  -- 이전 화면에서 확인한 견적 수와 우연히 같은 개수의 다른 문서를 지우지 않는다.
  if whole and not p_restore then
    if jsonb_typeof(coalesce(p_selection->'minutesIds','[]')) is distinct from 'array' then return stale; end if;
    if selected_minutes is distinct from array(select value::uuid
        from jsonb_array_elements_text(p_selection->'minutesIds') order by 1) then return stale; end if;
  end if;
  if (whole and total <> (p_selection->'count')::numeric)
    or (not whole and total<>1)
    or batch.deleted_at <= clock_timestamp()-interval '720 hours' then return stale; end if;

  if p_restore then
    if whole and batch.manual then
      insert into public.project_folders(name,version) values(batch.folder_name,batch.id)
        on conflict(name) do nothing;
    end if;
    update public.quotes set trash_batch_id=null,revision=revision+1,updated_at=clock_timestamp()
      where id=any(selected) and trash_batch_id=batch.id;
    update public.minutes set trash_batch_id=null,revision=revision+1,updated_at=clock_timestamp()
      where id=any(selected_minutes) and trash_batch_id=batch.id;
  elsif not whole then
    delete from public.minutes where id=minutes_item and trash_batch_id=batch.id;
    delete from public.quotes where id=item and trash_batch_id=batch.id;
  end if;
  -- 전체 영구 삭제는 해당 이동 기록에 아직 남은 문서만 외래 키로 정리한다.
  if whole or (not batch.manual and not exists
    (select from public.quotes where trash_batch_id=batch.id)
    and not exists(select from public.minutes where trash_batch_id=batch.id)) then
    delete from public.trash_batches where id=batch.id;
  end if;
  return jsonb_build_object('ok',true,'batchId',batch.id,'quoteIds',selected,'minutesIds',selected_minutes);
exception when invalid_text_representation then return stale;
end
$$;

-- 반환 열이 추가되어 호출자부터 제거하고, 기존 열은 순서와 이름을 그대로 유지한다.
drop function public.list_trash();
drop function private.list_trash();
create function private.list_trash()
returns table(batch_id uuid,folder_name text,manual boolean,deleted_at timestamptz,
  actor text,server_now timestamptz,quotes jsonb,minutes jsonb)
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
    ),'[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',d.id,'isCopy',d.copied,'title',d.body->>'title','project',d.project_name,
        'meetingDate',d.body->>'meetingDate','startTime',d.body->>'startTime',
        'endTime',d.body->>'endTime','author',d.body->>'author',
        'writtenOn',d.body->>'writtenOn','status','draft'
      ) order by d.body->>'writtenOn' desc,d.id)
      from public.minutes d where d.trash_batch_id=b.id
    ),'[]'::jsonb)
  from public.trash_batches b left join public.profiles m on m.id=b.deleted_by and m.status<>'withdrawn'
  where (select private.is_approved_member()) and b.deleted_at > statement_timestamp()-interval '720 hours'
  order by b.deleted_at desc,b.id
$$;

create function public.list_trash()
returns table(batch_id uuid,folder_name text,manual boolean,deleted_at timestamptz,
  actor text,server_now timestamptz,quotes jsonb,minutes jsonb)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_trash() $$;

create function private.trashed_minutes(p_id uuid)
returns table(batch_id uuid,is_folder boolean)
language sql stable security definer set search_path = ''
as $$
  select b.id,b.folder_name is not null from public.minutes q
    join public.trash_batches b on b.id=q.trash_batch_id
    where (select private.is_approved_member()) and q.id=p_id
      and b.deleted_at > statement_timestamp()-interval '720 hours'
$$;
create function public.trashed_minutes(p_id uuid)
returns table(batch_id uuid,is_folder boolean)
language sql stable security invoker set search_path = ''
as $$ select * from private.trashed_minutes(p_id) $$;

revoke all on function private.list_trash(),public.list_trash() from public,anon,authenticated,service_role;
grant execute on function private.list_trash(),public.list_trash() to authenticated;
revoke all on function private.trashed_minutes(uuid),public.trashed_minutes(uuid)
  from public,anon,authenticated,service_role;
grant execute on function private.trashed_minutes(uuid),public.trashed_minutes(uuid) to authenticated;
