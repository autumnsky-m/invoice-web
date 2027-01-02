-- 20270102160834_home_notifications.sql을 되돌립니다. 알림을 마지막으로 확인한 시각은 지워집니다.
begin;
drop function public.my_notifications(), public.see_notifications(uuid,timestamptz);
drop function private.my_notifications(), private.see_notifications(uuid,timestamptz);
drop index public.leave_requests_pending_company;
alter table public.profiles drop column notifications_seen_at;
notify pgrst, 'reload schema';
commit;
