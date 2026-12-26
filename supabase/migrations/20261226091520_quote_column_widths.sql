-- 품목 표의 열 너비. 내역을 뺀 6열을 7열 폭의 1/1000로 저장한다. 값이 없으면 화면별 기본 너비를 쓴다.
-- 최소값은 앱의 lib/quote/item-columns.ts와 같다.
create function private.valid_column_widths(value jsonb)
returns boolean language plpgsql immutable set search_path = ''
as $$
declare
  column_name text;
  minimum integer;
  width numeric;
  total numeric := 0;
begin
  if value is null then return true; end if;
  if jsonb_typeof(value) <> 'object' then return false; end if;
  if (select count(*) from jsonb_object_keys(value)) <> 6 then return false; end if;
  for column_name,minimum in select * from (values ('name',70),('quantity',50),('days',50),
    ('unitPrice',120),('amount',130),('note',70)) as limits loop
    if jsonb_typeof(value->column_name) is distinct from 'number' then return false; end if;
    width := (value->>column_name)::numeric;
    if width<>trunc(width) or width<minimum then return false; end if;
    total := total+width;
  end loop;
  -- 내역 칸은 200 이상 남긴다.
  return total<=800;
end
$$;
revoke all on function private.valid_column_widths(jsonb) from public,anon,authenticated,service_role;

alter table public.quotes add column column_widths jsonb
  constraint quotes_column_widths check (private.valid_column_widths(column_widths));
grant select(column_widths) on public.quotes to authenticated;


create or replace function private.write_quote(
  p_id uuid, p_body jsonb, p_revision bigint, publishing boolean, p_supplier_revision bigint
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  q public.quotes;
  s public.supplier;
  snapshot jsonb;
  images jsonb;
begin
  perform private.require_member();
  select * into q from public.quotes where id=p_id and trash_batch_id is null for update;
  if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
  if q.revision is distinct from p_revision or q.status<>'draft' then
    return jsonb_build_object('ok',false,'reason','quote_conflict');
  end if;
  if publishing then
    select * into strict s from public.supplier where id=1 for share;
    if s.revision is distinct from p_supplier_revision then
      return jsonb_build_object('ok',false,'reason','supplier_conflict');
    end if;
    if private.trim_text(s.company_name)='' then
      return jsonb_build_object('ok',false,'reason','missing_supplier');
    end if;
    snapshot := jsonb_build_object('businessNumber',s.business_number,'companyName',s.company_name,
      'representative',s.representative,'address',s.address,'businessType',s.business_type,
      'businessItem',s.business_item,'phone',s.phone,'fax',s.fax);
    images := jsonb_build_object('logo',s.logo_id,'seal',s.seal_id);
  end if;
  if exists (select from unnest(array['title','clientName','eventPeriod','venue','paymentTerms','issueDate','notice']) k
             where jsonb_typeof(p_body->k) is distinct from 'string')
    or private.trim_text(p_body->>'title')='' or private.trim_text(p_body->>'clientName')=''
    or (p_body->>'issueDate') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise invalid_parameter_value using message='invalid_overview';
  end if;

  update public.quotes set title=p_body->>'title',client_name=p_body->>'clientName',
    event_period=p_body->>'eventPeriod',venue=p_body->>'venue',payment_terms=p_body->>'paymentTerms',
    issue_date=(p_body->>'issueDate')::date,notice=p_body->>'notice',
    valid_days=private.read_number(p_body->'validDays',true),
    management_rate=private.read_number(p_body->'managementRate',false),
    profit_rate=private.read_number(p_body->'profitRate',false),
    rounding_unit=private.read_number(p_body->'roundingUnit',true),
    -- 키가 없는 저장은 기존 너비를 그대로 둔다.
    column_widths=case when p_body ? 'columnWidths' then nullif(p_body->'columnWidths','null'::jsonb)
      else column_widths end,
    revision=revision+1,updated_at=clock_timestamp()
  where id=p_id returning * into q;
  perform private.replace_plans(p_id,p_body->'plans',publishing);
  if publishing then
    update public.quotes set status='published',supplier_snapshot=snapshot,supplier_image_ids=images,
      document_number=coalesce(document_number,private.next_document_number((clock_timestamp() at time zone 'Asia/Seoul')::date)),
      share_token=coalesce(share_token,encode(extensions.gen_random_bytes(24),'hex'))
    where id=p_id returning * into q;
    return jsonb_build_object('ok',true,'revision',q.revision,'updatedAt',q.updated_at,
      'documentNumber',q.document_number,'shareToken',q.share_token);
  end if;
  return jsonb_build_object('ok',true,'revision',q.revision,'updatedAt',q.updated_at);
exception when data_exception or integrity_constraint_violation then
  -- 예외 블록 진입 시 본문, 안, 품목, 순번이 모두 원상복구된다.
  return jsonb_build_object('ok',false,'reason','invalid');
end
$$;

create or replace function private.new_quote(p_source uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.require_member();
  q public.quotes;
  plan public.quote_plans;
  new_id uuid;
  new_plan uuid;
begin
  if p_source is null then
    insert into public.quotes(author_id) values(actor) returning id into new_id;
    insert into public.quote_plans(quote_id,position) values(new_id,0);
  else
    select * into q from public.quotes where id=p_source and trash_batch_id is null for share;
    if not found then return null; end if;
    insert into public.quotes(author_id,title,copied_title,client_name,event_period,venue,
      payment_terms,valid_days,management_rate,profit_rate,rounding_unit,notice,column_widths)
      values(actor,q.title,q.title,q.client_name,q.event_period,q.venue,q.payment_terms,
        q.valid_days,q.management_rate,q.profit_rate,q.rounding_unit,q.notice,q.column_widths)
      returning id into new_id;
    for plan in select * from public.quote_plans where quote_id=p_source order by position loop
      insert into public.quote_plans(quote_id,name,position) values(new_id,plan.name,plan.position)
        returning id into new_plan;
      insert into public.quote_items(plan_id,category,name,description,quantity,days,unit_price,
        continues_item,manual_amount,excluded,note,position)
        select new_plan,category,name,description,quantity,days,unit_price,continues_item,
          manual_amount,excluded,note,position from public.quote_items where plan_id=plan.id;
    end loop;
  end if;
  return new_id;
end
$$;

create or replace function public.editor_quote(p_id uuid)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'id',q.id,'title',q.title,'alias',q.alias,'clientName',q.client_name,
    'eventPeriod',q.event_period,'venue',q.venue,'paymentTerms',q.payment_terms,
    'issueDate',q.issue_date,'validDays',q.valid_days,'managementRate',q.management_rate,
    'profitRate',q.profit_rate,'roundingUnit',q.rounding_unit,'notice',q.notice,
    'status',q.status,'documentNumber',q.document_number,'revision',q.revision,
    'shareToken',case when q.status='published' then public.published_token(q.id) end,
    'supplierSnapshot',q.supplier_snapshot,'supplierImageIds',q.supplier_image_ids,
    'createdAt',q.created_at,'updatedAt',q.updated_at,
    'plans',(select jsonb_agg(jsonb_build_object(
      'id',p.id,'name',p.name,'position',p.position,
      'items',coalesce((select jsonb_agg(jsonb_build_object(
        'id',i.id,'category',i.category,'name',i.name,'description',i.description,
        'quantity',i.quantity,'days',i.days,'unitPrice',i.unit_price,'position',i.position,
        'manualAmount',i.manual_amount,'continuesItem',i.continues_item,
        'excluded',i.excluded,'note',i.note) order by i.position)
        from public.quote_items i where i.plan_id=p.id),'[]'::jsonb)
    ) order by p.position) from public.quote_plans p where p.quote_id=q.id)
  ) || case when q.copied_title is null then '{}'::jsonb else jsonb_build_object('copiedTitle',q.copied_title) end
    || case when q.column_widths is null then '{}'::jsonb else jsonb_build_object('columnWidths',q.column_widths) end
  from public.quotes q where q.id=p_id and q.trash_batch_id is null
$$;

create or replace function private.customer_quote(p_token text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'documentNumber',q.document_number,'title',q.title,'clientName',q.client_name,
    'eventPeriod',q.event_period,'venue',q.venue,'paymentTerms',q.payment_terms,
    'issueDate',q.issue_date,'validDays',q.valid_days,'managementRate',q.management_rate,
    'profitRate',q.profit_rate,'roundingUnit',q.rounding_unit,'notice',q.notice,
    'columnWidths',q.column_widths,
    'supplierSnapshot',q.supplier_snapshot,'supplierImageIds',q.supplier_image_ids,
    'plans',(select jsonb_agg(jsonb_build_object(
      'name',p.name,'items',(select jsonb_agg(jsonb_build_object(
        'category',i.category,'name',i.name,'description',i.description,
        'quantity',i.quantity,'days',i.days,'unitPrice',i.unit_price,
        'manualAmount',i.manual_amount,'continuesItem',i.continues_item,
        'excluded',i.excluded,'note',i.note) order by i.position)
        from public.quote_items i where i.plan_id=p.id)
    ) order by p.position) from public.quote_plans p where p.quote_id=q.id)
  )
  from public.quotes q
  where current_setting('role')='service_role' and p_token ~ '^[0-9a-f]{48}$'
    and q.share_token=p_token and q.status='published' and q.trash_batch_id is null
$$;
