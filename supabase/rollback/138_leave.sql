-- 20270102122119_leave.sql을 되돌립니다. 연차 설정·입사일·일수·신청과 퇴사자 보존 기록까지
-- 지워지므로, 실제 자료가 있으면 먼저 백업합니다. 등록한 회사 휴일은 holidays 표에 남습니다.
begin;
select cron.unschedule('invoice-leave-archive-expiry');
drop trigger leave_archive_withdraw on public.profiles;
drop trigger leave_archive_delete on public.profiles;
drop function private.archive_leave();
drop function public.set_leave_settings(jsonb), public.save_company_holiday(date,text),
  public.delete_company_holiday(bigint), public.set_hire_date(uuid,date),
  public.set_leave_total(uuid,integer,numeric),
  public.add_leave_adjustment(uuid,uuid,date,numeric,text), public.delete_leave_adjustment(uuid),
  public.request_leave(uuid,jsonb), public.cancel_leave(uuid), public.decide_leave(uuid,boolean),
  public.list_leaves(date,date), public.my_leave(date), public.leave_admin(date);
drop function private.set_leave_settings(jsonb), private.save_company_holiday(date,text),
  private.delete_company_holiday(bigint), private.set_hire_date(uuid,date),
  private.set_leave_total(uuid,integer,numeric),
  private.add_leave_adjustment(uuid,uuid,date,numeric,text), private.delete_leave_adjustment(uuid),
  private.request_leave(uuid,jsonb), private.cancel_leave(uuid), private.decide_leave(uuid,boolean),
  private.list_leaves(date,date), private.my_leave(date), private.leave_admin(date);
drop function private.leave_writer(boolean), private.leave_viewer(), private.leave_balance(uuid,date),
  private.leave_settings_json(public.leave_settings), private.leave_config(),
  private.leave_over(uuid,text,date,date,date,date,numeric,boolean),
  private.leave_granted(uuid,text,date,date,date,date), private.leave_workdays(date,date),
  private.leave_legal_days(date,date), private.leave_period(text,date,date),
  private.leave_anniversary(date,integer);
revoke insert, delete on public.holidays from app_tenant;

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
    delete from public.events where company_id=space;
    delete from public.holidays where company_id=space;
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

drop table public.leave_archive, public.leave_requests, public.leave_grants, public.leave_members,
  public.leave_settings;
notify pgrst, 'reload schema';
commit;
