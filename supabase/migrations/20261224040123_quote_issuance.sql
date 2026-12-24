-- 공급자와 견적에 서로 독립된 버전을 둔다. 파일 등록은 다음 마이그레이션에서 연결한다.
create table public.supplier (
  id integer primary key default 1 check (id=1),
  business_number text not null default '' check (business_number !~ '[^0-9-]'),
  company_name text not null default '',
  representative text not null default '',
  address text not null default '',
  business_type text not null default '',
  business_item text not null default '',
  phone text not null default '' check (phone !~ '[^0-9-]'),
  fax text not null default '' check (fax !~ '[^0-9-]'),
  logo_id uuid,
  seal_id uuid,
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
insert into public.supplier default values;

create function private.supplier_revision()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := old.updated_at;
  new.revision := old.revision;
  if new is distinct from old then
    new.revision := old.revision+1;
    new.updated_at := clock_timestamp();
  end if;
  return new;
end
$$;
create trigger supplier_revision before update on public.supplier
for each row execute function private.supplier_revision();

create function private.project_name(title text)
returns text language sql immutable strict set search_path = ''
as $$
  select regexp_replace(private.trim_text(title) collate "C",
    U&'[\0009-\000d\0020\00a0\1680\2000-\200a\2028\2029\202f\205f\3000\feff]+',' ','g')
$$;

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete set null,
  title text not null default '',
  project_name text generated always as (private.project_name(title)) stored,
  alias text,
  copied_title text,
  client_name text not null default '',
  event_period text not null default '',
  venue text not null default '',
  payment_terms text not null default '',
  issue_date date not null default (now() at time zone 'Asia/Seoul')::date
    check (issue_date between date '0001-01-01' and date '9999-12-31'),
  valid_days bigint not null default 7 check (valid_days between 0 and 9007199254740991),
  management_rate numeric not null default 0 check (management_rate>=0 and management_rate<1 and management_rate=trunc(management_rate,4)),
  profit_rate numeric not null default 0.10 check (profit_rate>=0 and profit_rate<1 and profit_rate=trunc(profit_rate,4)),
  rounding_unit bigint not null default 1 check (rounding_unit between 1 and 9007199254740991),
  notice text not null default '※ 상기 견적은 행사 내용에 따라 변경될 수 있습니다.',
  status text not null default 'draft' check (status in ('draft','published')),
  document_number text unique,
  share_token text unique check (share_token ~ '^[0-9a-f]{48}$'),
  supplier_snapshot jsonb,
  supplier_image_ids jsonb,
  trash_batch_id uuid,
  revision bigint not null default 1 check (revision>0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (issue_date-date '1970-01-01'+valid_days <= date '9999-12-31'-date '1970-01-01'),
  check ((share_token is null)=(document_number is null)),
  check (status='draft' or (document_number is not null and supplier_snapshot is not null
    and jsonb_typeof(supplier_snapshot)='object' and trash_batch_id is null)),
  -- 다음 단계에서 휴지통 외래 키로 바꾼다.
  constraint quotes_before_trash check (trash_batch_id is null)
);
create index quotes_author on public.quotes(author_id);
create index quotes_recent on public.quotes(issue_date desc,id);
create index quotes_project on public.quotes(project_name);

create table public.quote_plans (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id) on delete cascade,
  name text not null default '1안' check (private.trim_text(name)<>''),
  position integer not null check (position >= 0),
  unique(quote_id,position)
);
create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.quote_plans(id) on delete cascade,
  category text not null default '',
  name text not null default '',
  description text not null default '',
  quantity numeric check (quantity between 0 and 90071992547409.91 and quantity=trunc(quantity,2)),
  days numeric check (days between 0 and 90071992547409.91 and days=trunc(days,2)),
  unit_price bigint check (unit_price between 0 and 9007199254740991),
  continues_item boolean not null default false,
  manual_amount bigint check (manual_amount between 0 and 9007199254740991),
  excluded boolean not null default false,
  note text not null default '',
  position integer not null check (position >= 0),
  unique(plan_id,position)
);

-- 일반 시퀀스와 달리 발행 실패 시 증가도 같이 취소된다.
create table private.document_number_counters (
  issued_on date primary key,
  last_number bigint not null check (last_number>0)
);
alter table public.supplier enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_plans enable row level security;
alter table public.quote_items enable row level security;
alter table private.document_number_counters enable row level security;
create policy counters_never_direct on private.document_number_counters
  as restrictive for all to public using (false) with check (false);
revoke all on public.supplier,public.quotes,public.quote_plans,public.quote_items,
  private.document_number_counters from public,anon,authenticated,service_role;
create policy read_supplier on public.supplier for select to authenticated
  using ((select private.is_approved_member()));
create policy read_quotes on public.quotes for select to authenticated
  using ((select private.is_approved_member()) and trash_batch_id is null);
create policy read_plans on public.quote_plans for select to authenticated
  using ((select private.is_approved_member()) and exists
    (select from public.quotes q where q.id=quote_id));
create policy read_items on public.quote_items for select to authenticated
  using ((select private.is_approved_member()) and exists
    (select from public.quote_plans p where p.id=plan_id));
grant select on public.supplier,public.quote_plans,public.quote_items to authenticated;
-- 공유 토큰은 발행한 견적 한 건을 열 때만 별도로 조회한다.
grant select(id,title,project_name,alias,copied_title,client_name,event_period,venue,payment_terms,
  issue_date,valid_days,management_rate,profit_rate,rounding_unit,notice,status,document_number,
  supplier_snapshot,supplier_image_ids,trash_batch_id,revision,created_at,updated_at)
  on public.quotes to authenticated;

-- 발행본과 하위 데이터의 변경을 함수 외에도 차단한다.
create function private.guard_quote()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op='DELETE' then
    if old.status='published' then raise check_violation using message='published_locked'; end if;
    return old;
  end if;
  if old.document_number is not null and
     (old.document_number,old.share_token) is distinct from (new.document_number,new.share_token) then
    raise check_violation using message='issued_identity_locked';
  end if;
  if old.author_id is distinct from new.author_id and
    (new.author_id is not null or exists(select from public.profiles where id=old.author_id)) then
    raise check_violation using message='author_locked';
  end if;
  if old.status='published' then
    -- 생성 열은 BEFORE 트리거에서 아직 계산되지 않는다.
    if (to_jsonb(new)-array['alias','author_id','status','revision','updated_at','project_name'])
      is distinct from (to_jsonb(old)-array['alias','author_id','status','revision','updated_at','project_name'])
      or (new.status='published' and (new.revision,new.updated_at) is distinct from (old.revision,old.updated_at))
      or (new.status='draft' and new.revision<>old.revision+1) then
      raise check_violation using message='published_locked';
    end if;
  end if;
  return new;
end
$$;
create trigger guard_quote before update or delete on public.quotes
for each row execute function private.guard_quote();

create function private.guard_quote_child()
returns trigger language plpgsql set search_path = ''
as $$
declare
  parent uuid;
  locked boolean;
begin
  if tg_table_name='quote_plans' then
    if tg_op='UPDATE' and new.quote_id<>old.quote_id then raise check_violation using message='parent_locked'; end if;
    parent := case when tg_op='DELETE' then old.quote_id else new.quote_id end;
  else
    if tg_op='UPDATE' and new.plan_id<>old.plan_id then raise check_violation using message='parent_locked'; end if;
    select quote_id into parent from public.quote_plans
      where id=case when tg_op='DELETE' then old.plan_id else new.plan_id end;
  end if;
  select status='published' into locked from public.quotes where id=parent for share;
  if locked then raise check_violation using message='published_locked'; end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end
$$;
create trigger guard_plan before insert or update or delete on public.quote_plans
for each row execute function private.guard_quote_child();
create trigger guard_item before insert or update or delete on public.quote_items
for each row execute function private.guard_quote_child();

create function private.next_document_number(p_day date)
returns text language plpgsql set search_path = ''
as $$
declare
  n text;
begin
  insert into private.document_number_counters as c(issued_on,last_number)
    values(p_day,1) on conflict (issued_on) do update set last_number=c.last_number+1
    returning last_number::text into n;
  return 'S-miles : '||to_char(p_day,'YYYYMMDD')||'_'||lpad(n,greatest(2,length(n)),'0');
end
$$;

-- JSON에서 정수로 변환할 때 생기는 자동 반올림을 막는다.
create function private.read_number(value jsonb, integer_only boolean, optional boolean default false)
returns numeric language plpgsql immutable set search_path = ''
as $$
declare
  n numeric;
begin
  if optional and (value is null or value='null'::jsonb) then return null; end if;
  if jsonb_typeof(value) is distinct from 'number' then
    raise invalid_parameter_value using message='invalid_number';
  end if;
  n := value::numeric;
  if n<0 or n>9007199254740991 or (integer_only and n<>trunc(n)) then
    raise invalid_parameter_value using message='invalid_number';
  end if;
  return n;
end
$$;

-- 배열의 순서를 사용하고 분류별로 처음 나타난 순서와 분류 안의 순서를 유지한다.
create function private.replace_plans(p_quote uuid, p_plans jsonb, publishing boolean)
returns void language plpgsql set search_path = ''
as $$
declare
  plan jsonb;
  row_data jsonb;
  plan_key uuid;
  plan_index integer := 0;
  item_index integer;
  previous_category text;
  previous_name text;
  category_name text;
  continued boolean;
  subtotal numeric;
  q public.quotes;
begin
  if jsonb_typeof(p_plans) is distinct from 'array' or jsonb_array_length(p_plans)=0 then
    raise invalid_parameter_value using message='invalid_plans';
  end if;
  select * into strict q from public.quotes where id=p_quote;
  delete from public.quote_plans where quote_id=p_quote;
  for plan in select value from jsonb_array_elements(p_plans) loop
    if jsonb_typeof(plan->'items') is distinct from 'array'
      or jsonb_typeof(plan->'name') is distinct from 'string'
      or (publishing and jsonb_array_length(plan->'items')=0) then
      raise invalid_parameter_value using message='invalid_plan';
    end if;
    plan_key := (plan->>'id')::uuid;
    insert into public.quote_plans(id,quote_id,name,position)
      values(plan_key,p_quote,plan->>'name',plan_index);
    plan_index := plan_index+1;
    item_index := 0;
    for row_data in select value from jsonb_array_elements(plan->'items') loop
      if exists (select from unnest(array['category','name','description','note']) k
                 where jsonb_typeof(row_data->k) is distinct from 'string')
        or jsonb_typeof(row_data->'excluded') is distinct from 'boolean'
        or (row_data ? 'continuesItem' and jsonb_typeof(row_data->'continuesItem') <> 'boolean') then
        raise invalid_parameter_value using message='invalid_item';
      end if;
      category_name := private.trim_text(row_data->>'category');
      continued := coalesce((row_data->>'continuesItem')::boolean,false);
      if (publishing and (category_name='' or private.trim_text(row_data->>'name')=''))
         or (continued and (item_index=0 or previous_category<>category_name
           or previous_name<>row_data->>'name')) then
        raise invalid_parameter_value using message='invalid_item_group';
      end if;
      previous_name := row_data->>'name';
      previous_category := category_name;
      item_index := item_index+1;
    end loop;

    insert into public.quote_items(id,plan_id,category,name,description,quantity,days,unit_price,
      continues_item,manual_amount,excluded,note,position)
    select (r->>'id')::uuid,plan_key,category,r->>'name',r->>'description',
      private.read_number(r->'quantity',false,true),private.read_number(r->'days',false,true),
      private.read_number(r->'unitPrice',true,true),coalesce((r->>'continuesItem')::boolean,false),
      private.read_number(r->'manualAmount',true,true),(r->>'excluded')::boolean,r->>'note',
      row_number() over(order by first_occurrence,ord)-1
    from (
      select r,ord,private.trim_text(r->>'category') as category,
        min(ord) over(partition by private.trim_text(r->>'category')) as first_occurrence
      from jsonb_array_elements(plan->'items') with ordinality as items(r,ord)
    ) ordered;

    -- 계산 결과는 저장하지 않고 앱의 정수 표시 한도만 검사한다.
    select coalesce(sum(coalesce(manual_amount::numeric,quantity*days*unit_price,0)),0)
      into subtotal from public.quote_items where plan_id=plan_key and not excluded;
    if round(subtotal)>9007199254740991
      or div(subtotal*(1+q.management_rate)*(1+q.profit_rate),q.rounding_unit)*q.rounding_unit>9007199254740991 then
      raise invalid_parameter_value using message='amount_overflow';
    end if;
  end loop;
end
$$;

-- 잠금 순서는 작업 회원, 견적, 공급자, 날짜별 순번이다.
create function private.write_quote(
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

create function private.unpublish_quote(p_id uuid,p_revision bigint)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  q public.quotes;
begin
  perform private.require_member();
  update public.quotes set status='draft',revision=revision+1,updated_at=clock_timestamp()
    where id=p_id and status='published' and revision=p_revision and trash_batch_id is null
    returning * into q;
  if not found then return jsonb_build_object('ok',false,'reason','quote_conflict'); end if;
  return jsonb_build_object('ok',true,'revision',q.revision,'updatedAt',q.updated_at);
end
$$;

create function private.set_quote_alias(p_id uuid,p_alias text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member();
  update public.quotes set alias=nullif(private.trim_text(p_alias),'')
    where id=p_id and trash_batch_id is null;
  return found;
end
$$;

create function private.new_quote(p_source uuid)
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
      payment_terms,valid_days,management_rate,profit_rate,rounding_unit,notice)
      values(actor,q.title,q.title,q.client_name,q.event_period,q.venue,q.payment_terms,
        q.valid_days,q.management_rate,q.profit_rate,q.rounding_unit,q.notice) returning id into new_id;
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

create function private.published_token(p_id uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select share_token from public.quotes where id=p_id and status='published'
    and trash_batch_id is null and (select private.is_approved_member())
$$;

-- 서버가 계산과 이미지 조회에 필요한 항목만 받는다. 고객 응답은 앱에서 한 번 더 추린다.
create function private.customer_quote(p_token text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'documentNumber',q.document_number,'title',q.title,'clientName',q.client_name,
    'eventPeriod',q.event_period,'venue',q.venue,'paymentTerms',q.payment_terms,
    'issueDate',q.issue_date,'validDays',q.valid_days,'managementRate',q.management_rate,
    'profitRate',q.profit_rate,'roundingUnit',q.rounding_unit,'notice',q.notice,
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

create function public.create_quote()
returns uuid language sql security invoker set search_path = ''
as $$ select private.new_quote(null) $$;
create function public.duplicate_quote(p_source uuid)
returns uuid language sql strict security invoker set search_path = ''
as $$ select private.new_quote(p_source) $$;
create function public.save_quote(p_id uuid,p_body jsonb,p_revision bigint)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.write_quote(p_id,p_body,p_revision,false,null) $$;
create function public.publish_quote(p_id uuid,p_body jsonb,p_revision bigint,p_supplier_revision bigint)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.write_quote(p_id,p_body,p_revision,true,p_supplier_revision) $$;
create function public.unpublish_quote(p_id uuid,p_revision bigint)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.unpublish_quote(p_id,p_revision) $$;
create function public.set_quote_alias(p_id uuid,p_alias text)
returns boolean language sql security invoker set search_path = ''
as $$ select private.set_quote_alias(p_id,p_alias) $$;
create function public.published_token(p_id uuid)
returns text language sql stable security invoker set search_path = ''
as $$ select private.published_token(p_id) $$;
create function public.customer_quote(p_token text)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.customer_quote(p_token) $$;

grant execute on function private.new_quote(uuid), private.write_quote(uuid,jsonb,bigint,boolean,bigint),
  private.unpublish_quote(uuid,bigint),private.set_quote_alias(uuid,text),private.published_token(uuid),
  public.create_quote(),public.duplicate_quote(uuid),public.save_quote(uuid,jsonb,bigint),
  public.publish_quote(uuid,jsonb,bigint,bigint),public.unpublish_quote(uuid,bigint),
  public.set_quote_alias(uuid,text),public.published_token(uuid) to authenticated;
grant execute on function private.customer_quote(text),public.customer_quote(text) to service_role;
