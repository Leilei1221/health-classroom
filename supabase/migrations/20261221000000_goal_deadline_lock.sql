-- SMART 目標與行動打卡：115-1 學期 12 月 25 日起關閉，學生只能查看（蕾蕾老師 2026-12-21）
--
-- 前端（src/health/deadline.tsx）按儲存時就會跳提醒、不送出；這一層是真正的鎖：
-- 用伺服器時間判斷，學生改手機時間或繞過畫面直接打 API 都寫不進去。
--
-- 範圍：
--   * 只擋 115-1 學期的列（新列看 NEW.semester，改／刪看 OLD.semester）。
--     下學期 115-2 的新目標與打卡不受影響。
--   * 只擋從網站進來的寫入（current_user 是 authenticated 或 anon，也就是 PostgREST）。
--     老師在 Supabase 後台或 SQL 以 postgres／service_role 做的維護不受影響。
--   * 讀取（SELECT）不受影響：學生與老師都照常查得到。
--   * 老師批改寫的是 hc_health_goal_review，不在這三張表，不受影響。
--   * 期末身體數值登記（hc_health_measurement）不受影響。
--
-- 錯誤訊息固定是 hc_goal_deadline_passed，前端認這個字串跳同一個提醒。
--
-- 還原：
--   drop trigger if exists hc_goal_deadline on public.hc_health_goal;
--   drop trigger if exists hc_goal_deadline on public.hc_health_checkin;
--   drop trigger if exists hc_goal_deadline on public.hc_health_checkin_week;
--   drop function if exists public.hc_guard_goal_deadline();

create or replace function public.hc_guard_goal_deadline()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  close_at  constant timestamptz := '2026-12-25 00:00:00+08';
  locked    constant text        := '115-1';
  row_sem   text;
begin
  if current_user not in ('authenticated', 'anon') then
    return coalesce(new, old);
  end if;

  if now() < close_at then
    return coalesce(new, old);
  end if;

  if tg_op in ('UPDATE', 'DELETE') and old.semester = locked then
    raise exception 'hc_goal_deadline_passed' using errcode = 'P0001',
      hint = 'SMART 目標與行動打卡已於 12 月 25 日關閉，只能查看';
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    row_sem := new.semester;
    if row_sem = locked then
      raise exception 'hc_goal_deadline_passed' using errcode = 'P0001',
        hint = 'SMART 目標與行動打卡已於 12 月 25 日關閉，只能查看';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function public.hc_guard_goal_deadline() from public, anon, authenticated;

drop trigger if exists hc_goal_deadline on public.hc_health_goal;
create trigger hc_goal_deadline
  before insert or update or delete on public.hc_health_goal
  for each row execute function public.hc_guard_goal_deadline();

drop trigger if exists hc_goal_deadline on public.hc_health_checkin;
create trigger hc_goal_deadline
  before insert or update or delete on public.hc_health_checkin
  for each row execute function public.hc_guard_goal_deadline();

drop trigger if exists hc_goal_deadline on public.hc_health_checkin_week;
create trigger hc_goal_deadline
  before insert or update or delete on public.hc_health_checkin_week
  for each row execute function public.hc_guard_goal_deadline();
