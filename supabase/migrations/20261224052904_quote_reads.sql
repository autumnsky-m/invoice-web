-- 작성 화면은 한 시점의 본문과 버전을 읽습니다. 품목을 JSON 배열로 모아
-- Data API의 행 수 제한 때문에 긴 견적의 끝이 누락되지 않게 합니다.
create function public.editor_quote(p_id uuid)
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
  from public.quotes q where q.id=p_id and q.trash_batch_id is null
$$;

-- 목록에서는 첫 안의 계산에 필요한 값만 읽습니다. 정렬 열은 페이지 경계를 고정합니다.
create function public.list_quote_rows()
returns table(id uuid, issue_date date, created_at timestamptz, entry jsonb)
language sql stable security invoker set search_path = ''
as $$
  select q.id,q.issue_date,q.created_at,jsonb_build_object(
    'id',q.id,'documentNumber',q.document_number,'title',q.title,'status',q.status,
    'clientName',q.client_name,'issueDate',q.issue_date,'alias',q.alias,
    'isCopy',coalesce(q.document_number is null and q.copied_title=q.title,false),
    'managementRate',q.management_rate,'profitRate',q.profit_rate,'roundingUnit',q.rounding_unit,
    'items',coalesce((select jsonb_agg(jsonb_build_object('position',i.position,
      'quantity',i.quantity,'days',i.days,'unitPrice',i.unit_price,
      'manualAmount',i.manual_amount,'excluded',i.excluded) order by i.position)
      from public.quote_plans p join public.quote_items i on i.plan_id=p.id
      where p.quote_id=q.id and p.position=0),'[]'::jsonb)
  ) from public.quotes q where q.trash_batch_id is null
$$;

revoke all on function public.editor_quote(uuid),public.list_quote_rows() from public,anon,service_role;
grant execute on function public.editor_quote(uuid),public.list_quote_rows() to authenticated;
