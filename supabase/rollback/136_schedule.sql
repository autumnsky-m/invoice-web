-- 20270102095002_schedule.sql을 되돌립니다. 등록한 일정과 휴일은 지워집니다.
begin;
drop function public.company_members(), public.list_schedule(date,date),
  public.save_event(uuid,jsonb,bigint), public.delete_event(uuid,bigint);
drop trigger profile_events on public.profiles;
drop function private.touch_attended_events();
drop function private.company_members(), private.list_schedule(date,date),
  private.save_event(uuid,jsonb,bigint), private.delete_event(uuid,bigint);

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

drop table public.event_attendees, public.events, public.holidays;
notify pgrst, 'reload schema';
commit;
