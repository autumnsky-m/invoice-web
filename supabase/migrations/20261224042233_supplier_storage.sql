-- 업로드 원본은 5MiB까지 허용한다. 서버에서 검증·재인코딩한 파일만 비공개 경로에 올린다.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values
 ('supplier-images','supplier-images',false,5242880,array['image/png']),
 ('profile-photos','profile-photos',false,5242880,array['image/png','image/jpeg','image/webp']);

-- 이후 다른 버킷을 위한 허용 정책이 추가되어도 두 버킷은 서버에서만 접근한다.
create policy invoice_private_files on storage.objects as restrictive for all to anon,authenticated
  using (bucket_id not in ('supplier-images','profile-photos'))
  with check (bucket_id not in ('supplier-images','profile-photos'));
create policy invoice_private_buckets on storage.buckets as restrictive for all to anon,authenticated
  using (id not in ('supplier-images','profile-photos'))
  with check (id not in ('supplier-images','profile-photos'));

-- 한 번 사용한 경로는 재등록하지 않는다. 실제 파일 삭제는 Storage API에서만 한다.
create table private.supplier_image_versions (
  id uuid primary key,
  slot text not null check (slot in ('logo','seal')),
  created_at timestamptz not null default now()
);
alter table private.supplier_image_versions enable row level security;
revoke all on private.supplier_image_versions from public,anon,authenticated,service_role;
create policy no_direct_image_versions on private.supplier_image_versions
  as restrictive for all to public using (false) with check (false);

-- 생략은 유지, null은 삭제, 새 UUID는 서버가 올린 새 PNG 버전이다.
create function private.supplier_image(p_slot text,p_current uuid,p_changes jsonb)
returns uuid language plpgsql set search_path = ''
as $$
declare
  next_id uuid;
begin
  if not (p_changes ? p_slot) then return p_current; end if;
  if p_changes->p_slot = 'null'::jsonb then return null; end if;
  next_id := (p_changes->>p_slot)::uuid;
  if next_id=p_current then return p_current; end if;
  if not exists (
    select from storage.objects o where o.bucket_id='supplier-images'
    and o.name=p_slot||'/'||next_id::text||'.png'
    and o.owner is null and coalesce(o.owner_id,'')=''
    and o.archived_at is null and not coalesce(o.is_delete_marker,false)
    and o.metadata->>'mimetype'='image/png' and (o.metadata->>'size')::bigint between 1 and 5242880
  ) then raise invalid_parameter_value using message='invalid_image'; end if;
  insert into private.supplier_image_versions(id,slot) values(next_id,p_slot);
  return next_id;
end
$$;

create function private.save_supplier(p_fields jsonb,p_revision bigint,p_images jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  s public.supplier;
  keys constant text[] := array['businessNumber','companyName','representative','address',
    'businessType','businessItem','phone','fax'];
begin
  perform private.require_member();
  select * into strict s from public.supplier where id=1 for update;
  if s.revision is distinct from p_revision then
    return '{"ok":false,"reason":"supplier_conflict"}'::jsonb;
  end if;
  if jsonb_typeof(p_fields) is distinct from 'object' or (p_fields-keys) <> '{}'::jsonb
    or exists(select from unnest(keys) k where jsonb_typeof(p_fields->k) is distinct from 'string')
    or jsonb_typeof(p_images) is distinct from 'object'
    or (p_images-array['logo','seal']) <> '{}'::jsonb then
    return '{"ok":false,"reason":"invalid"}'::jsonb;
  end if;
  update public.supplier set
    business_number=p_fields->>'businessNumber',company_name=p_fields->>'companyName',
    representative=p_fields->>'representative',address=p_fields->>'address',
    business_type=p_fields->>'businessType',business_item=p_fields->>'businessItem',
    phone=p_fields->>'phone',fax=p_fields->>'fax',
    logo_id=private.supplier_image('logo',s.logo_id,p_images),
    seal_id=private.supplier_image('seal',s.seal_id,p_images)
    where id=1 returning * into s;
  return jsonb_build_object('ok',true,'revision',s.revision,'updatedAt',s.updated_at);
exception when data_exception or integrity_constraint_violation then
  return '{"ok":false,"reason":"invalid"}'::jsonb;
end
$$;

-- 현재 공급자와 발행 사본(발행 취소·휴지통 포함)이 참조하지 않는 버전만 정리할 수 있다.
-- 미등록 업로드는 목록에 넣지 않는다. 한 번 제외된 버전은 새 발행본에 다시 붙일 수 없다.
create function private.unused_supplier_images()
returns table (path text) language sql stable security definer set search_path = ''
as $$
  select o.name from private.supplier_image_versions v
    join storage.objects o on o.bucket_id='supplier-images' and o.name=v.slot||'/'||v.id::text||'.png'
  where current_setting('role')='service_role' and o.archived_at is null
    and not coalesce(o.is_delete_marker,false)
    and not exists (select from public.supplier s where v.id in (s.logo_id,s.seal_id))
    and not exists (select from public.quotes q where q.supplier_image_ids->>v.slot=v.id::text)
  order by v.created_at,v.id
$$;

create function public.save_supplier(p_fields jsonb,p_revision bigint,p_images jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.save_supplier(p_fields,p_revision,p_images) $$;
create function public.unused_supplier_images()
returns table(path text) language sql stable security invoker set search_path = ''
as $$ select * from private.unused_supplier_images() $$;
revoke execute on function private.supplier_image(text,uuid,jsonb),private.save_supplier(jsonb,bigint,jsonb),
  public.save_supplier(jsonb,bigint,jsonb),private.unused_supplier_images(),public.unused_supplier_images()
  from public,anon,authenticated,service_role;
grant execute on function private.save_supplier(jsonb,bigint,jsonb),public.save_supplier(jsonb,bigint,jsonb)
  to authenticated;
grant execute on function private.unused_supplier_images(),public.unused_supplier_images() to service_role;
