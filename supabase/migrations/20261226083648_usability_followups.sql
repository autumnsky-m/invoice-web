-- 사용성 검토의 남은 항목: 표시 이름 길이, 별칭 덮어쓰기, 쌓이는 빈 견적.
-- 기존 함수 create_quote·set_quote_alias는 그대로 둔다.
alter table public.profiles add constraint profiles_name_length
  check (char_length(display_name) <= 30 and char_length(signup_name) <= 30);

-- 화면이 알고 있던 별칭과 다르면 덮어쓰지 않고 현재 값을 돌려준다.
create function private.change_quote_alias(p_id uuid,p_alias text,p_expected text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  current_alias text;
  next_alias text := coalesce(private.trim_text(p_alias),'');
begin
  perform private.require_member();
  select coalesce(alias,'') into current_alias from public.quotes
    where id=p_id and trash_batch_id is null for update;
  if not found then return jsonb_build_object('ok',false,'reason','not_found'); end if;
  -- 이미 같은 값이면 덮어쓰는 것이 없으므로 충돌로 보지 않는다.
  if current_alias is distinct from coalesce(private.trim_text(p_expected),'')
    and current_alias is distinct from next_alias then
    return jsonb_build_object('ok',false,'reason','alias_conflict','alias',current_alias);
  end if;
  update public.quotes set alias=nullif(next_alias,'') where id=p_id;
  return jsonb_build_object('ok',true);
end
$$;

-- 손대지 않은 빈 견적이 있으면 다시 쓴다.
-- 누가 열어 둔 것과 호출한 브라우저에 저장 안 한 입력이 남은 것은 건너뛴다.
create function private.open_new_quote(p_exclude uuid[])
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.require_member();
  blank_id uuid;
begin
  select q.id into blank_id from public.quotes q
    where q.author_id=actor and q.status='draft' and q.revision=1
      and q.trash_batch_id is null and q.document_number is null
      and q.alias is null and q.copied_title is null
      and q.title='' and q.client_name='' and q.event_period=''
      and q.venue='' and q.payment_terms=''
      and q.id <> all(coalesce(p_exclude,'{}'::uuid[]))
      and not exists(select from public.quote_plans p
        join public.quote_items i on i.plan_id=p.id where p.quote_id=q.id)
      and not exists(select from private.quote_viewers v where v.quote_id=q.id
        and v.seen_at>clock_timestamp()-interval '75 seconds')
    order by q.created_at desc
    limit 1
    for update of q skip locked;
  if blank_id is null then return private.new_quote(null); end if;
  -- 새로 만든 것처럼 작성일과 목록 순서를 지금으로 맞춘다.
  -- 버전과 수정 시각은 다른 기기에 남은 복구본의 기준이므로 그대로 둔다.
  update public.quotes set issue_date=(now() at time zone 'Asia/Seoul')::date,
    created_at=now() where id=blank_id;
  return blank_id;
end
$$;

create function public.change_quote_alias(p_id uuid,p_alias text,p_expected text)
returns jsonb language sql security invoker set search_path = ''
as $$ select private.change_quote_alias(p_id,p_alias,p_expected) $$;
create function public.open_new_quote(p_exclude uuid[])
returns uuid language sql security invoker set search_path = ''
as $$ select private.open_new_quote(p_exclude) $$;

revoke all on function private.change_quote_alias(uuid,text,text),private.open_new_quote(uuid[]),
  public.change_quote_alias(uuid,text,text),public.open_new_quote(uuid[])
  from public,anon,authenticated,service_role;
grant execute on function private.change_quote_alias(uuid,text,text),private.open_new_quote(uuid[]),
  public.change_quote_alias(uuid,text,text),public.open_new_quote(uuid[]) to authenticated;
