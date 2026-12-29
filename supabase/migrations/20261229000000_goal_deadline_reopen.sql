-- SMART 目標與行動打卡：重新開放補交，到 2026-12-29 23:59（台灣時間）自動關閉（蕾蕾老師 2026-12-29）
--
-- 只換函式裡的截止時間與提示文字，判斷邏輯、範圍與三個 trigger 都不變
-- （見 20261221000000_goal_deadline_lock.sql）。前端 src/health/deadline.tsx 的時間同步修改。
--
-- 要立刻關閉：把 close_at 改回 '2026-12-25 00:00:00+08' 再執行一次。

create or replace function public.hc_guard_goal_deadline()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  close_at  constant timestamptz := '2026-12-29 23:59:00+08';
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
      hint = 'SMART 目標與行動打卡已於 12 月 29 日晚上 11:59 關閉，只能查看';
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    row_sem := new.semester;
    if row_sem = locked then
      raise exception 'hc_goal_deadline_passed' using errcode = 'P0001',
        hint = 'SMART 目標與行動打卡已於 12 月 29 日晚上 11:59 關閉，只能查看';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function public.hc_guard_goal_deadline() from public, anon, authenticated;
