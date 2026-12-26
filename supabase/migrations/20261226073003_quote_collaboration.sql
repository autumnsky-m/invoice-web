-- 함께 쓰는 화면에 필요한 값만 둔다: 지금 열어 둔 회원과 마지막으로 버전을 바꾼 회원.
-- 견적 테이블과 발행본 보호 규칙은 바꾸지 않는다.
create table private.quote_viewers (
  quote_id uuid not null references public.quotes(id) on delete cascade,
  tab_id uuid not null,
  member_id uuid not null references public.profiles(id) on delete cascade,
  seen_at timestamptz not null default clock_timestamp(),
  primary key (quote_id,tab_id)
);
create index quote_viewers_member on private.quote_viewers(member_id);

create table private.quote_changes (
  quote_id uuid primary key references public.quotes(id) on delete cascade,
  member_id uuid references public.profiles(id) on delete set null,
  revision bigint not null
);
create index quote_changes_member on private.quote_changes(member_id);

alter table private.quote_viewers enable row level security;
alter table private.quote_changes enable row level security;
create policy internal_only on private.quote_viewers as restrictive for all to public
  using (false) with check (false);
create policy internal_only on private.quote_changes as restrictive for all to public
  using (false) with check (false);
revoke all on private.quote_viewers,private.quote_changes
  from public,anon,authenticated,service_role;

-- 저장·발행·발행 취소·휴지통 이동은 모두 revision을 올리므로 그때의 회원을 남긴다.
-- 별칭 변경은 revision을 올리지 않는다.
create function private.record_quote_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into private.quote_changes(quote_id,member_id,revision)
    values(new.id,(select id from public.profiles where user_id=auth.uid()),new.revision)
    on conflict (quote_id) do update set member_id=excluded.member_id,revision=excluded.revision;
  return null;
end
$$;
create trigger record_quote_change after update of revision on public.quotes
for each row when (old.revision is distinct from new.revision)
execute function private.record_quote_change();

-- 열어 둔 작성 화면이 주기적으로 부른다. 자신을 알리고 저장된 버전과 함께 보는 회원을 받는다.
-- 뒤에 있는 탭은 브라우저가 호출을 1분 간격까지 늦추므로 75초 동안은 열어 둔 것으로 본다.
create function private.watch_quote(p_id uuid,p_tab uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.require_member();
  q record;
  changed_by jsonb;
begin
  select revision,status,trash_batch_id into q from public.quotes where id=p_id;
  if not found then return jsonb_build_object('state','gone'); end if;

  select jsonb_build_object('name',coalesce(p.display_name,'탈퇴한 회원'),'isSelf',p.id=actor)
    into changed_by
    from private.quote_changes c join public.profiles p on p.id=c.member_id
    where c.quote_id=p_id and c.revision=q.revision;

  if q.trash_batch_id is not null then
    delete from private.quote_viewers where quote_id=p_id and tab_id=p_tab and member_id=actor;
    return jsonb_build_object('state','trash','changedBy',changed_by);
  end if;

  delete from private.quote_viewers
    where quote_id=p_id and seen_at<clock_timestamp()-interval '75 seconds';
  insert into private.quote_viewers(quote_id,tab_id,member_id) values(p_id,p_tab,actor)
    on conflict (quote_id,tab_id) do update
    set member_id=excluded.member_id,seen_at=clock_timestamp();

  -- 프로필 식별자는 내보내지 않고 화면 목록을 구분할 값만 만든다.
  return jsonb_build_object('state','active','revision',q.revision,'status',q.status,
    'changedBy',changed_by,
    'viewers',coalesce((select jsonb_agg(jsonb_build_object(
        'key',md5(p.id::text),'name',p.display_name,'photoId',p.photo_id)
        order by p.display_name,p.id)
      from public.profiles p where p.status='approved' and p.id<>actor
        and p.id in (select v.member_id from private.quote_viewers v where v.quote_id=p_id)),
      '[]'::jsonb));
end
$$;

create function private.leave_quote(p_tab uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.require_member();
begin
  delete from private.quote_viewers where tab_id=p_tab and member_id=actor;
end
$$;

-- 저장이 막힌 화면의 입력을 원본을 건드리지 않고 새 견적으로 남긴다.
-- 저장에 실패하면 새 견적도 만들지 않는다.
create function private.create_quote_copy(p_body jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  begin
    new_id := private.new_quote(null);
    if private.write_quote(new_id,p_body,1,false,null)->>'ok' is distinct from 'true' then
      raise exception using message='invalid_copy';
    end if;
  exception when raise_exception then
    return jsonb_build_object('ok',false,'reason','invalid');
  end;
  -- 목록에서 복제본으로 구별한다.
  update public.quotes set copied_title=title where id=new_id;
  return jsonb_build_object('ok',true,'id',new_id);
end
$$;

create function public.watch_quote(p_id uuid,p_tab uuid)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.watch_quote(p_id,p_tab) $$;
create function public.leave_quote(p_tab uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.leave_quote(p_tab) $$;
create function public.create_quote_copy(p_body jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.create_quote_copy(p_body) $$;

revoke all on function private.record_quote_change(),private.watch_quote(uuid,uuid),
  private.leave_quote(uuid),private.create_quote_copy(jsonb),public.watch_quote(uuid,uuid),
  public.leave_quote(uuid),public.create_quote_copy(jsonb)
  from public,anon,authenticated,service_role;
grant execute on function private.watch_quote(uuid,uuid),private.leave_quote(uuid),
  private.create_quote_copy(jsonb),public.watch_quote(uuid,uuid),public.leave_quote(uuid),
  public.create_quote_copy(jsonb) to authenticated;

select cron.schedule('invoice-quote-viewer-cleanup','*/30 * * * *',
  $$delete from private.quote_viewers where seen_at<now()-interval '75 seconds'$$);
