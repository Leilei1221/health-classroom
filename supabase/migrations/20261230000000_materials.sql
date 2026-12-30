-- 教學教材頁：老師自己貼網址新增的教材卡片
--
-- 蕾蕾 12/30：「給我一個可以貼連結的地方，我按新增之後就會自己掛在上面。」
--
-- 為什麼不共用 hc_links：hc_links 是「放給學生看」的，hc_my_links() 會把
-- visible 的列送到學生端。教材頁只給老師用，混在同一張表，只要一個欄位
-- 設錯就會出現在學生入口。分開放就沒有這條路。
--
-- 誰看得到：老師只碰得到自己建的（而且要在教師白名單上）；學生與未登入的人讀不到。
--
-- 還原：drop table if exists public.hc_materials;（新增的教材會一起消失）

create table if not exists public.hc_materials (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null references public.hc_teachers(id) on delete cascade,
  title       text not null check (length(btrim(title)) between 1 and 60),
  url         text not null check (url ~* '^https://[^[:space:]]+$' and length(url) <= 500),
  description text check (description is null or length(description) <= 120),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.hc_materials is
  '教師在「教學教材」頁自己新增的外部連結。只給老師自己看，學生端不會出現';

drop trigger if exists hc_materials_touch on public.hc_materials;
create trigger hc_materials_touch before update on public.hc_materials
  for each row execute function public.hc_touch_updated_at();

create index if not exists hc_materials_teacher_idx on public.hc_materials (teacher_id, created_at);

alter table public.hc_materials enable row level security;

drop policy if exists hc_materials_owner on public.hc_materials;
create policy hc_materials_owner on public.hc_materials
  for all to authenticated
  using (teacher_id = auth.uid() and public.hc_is_allowed_teacher())
  with check (teacher_id = auth.uid() and public.hc_is_allowed_teacher());

-- 新表會自動授權給 anon，一律收掉；authenticated 靠上面的 RLS 限制
revoke all on public.hc_materials from anon;
