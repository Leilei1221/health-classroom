# 資料表設計（v1）

部署在共用的 Supabase 專案，因此所有物件一律加 `hc_` 前綴，且只在自己的 table 上動 RLS／GRANT。

Migration：`supabase/migrations/20260829000000_health_classroom_init.sql`

## Table 一覽（14 張 + 1 個 view）

| # | Table | 用途 |
|---|---|---|
| 1 | `hc_teachers` | 教師，PK 對應 `auth.users.id`；由 `hc_ensure_teacher()` 建檔，**不在 `hc_teacher_allowlist` 上就不建也讀不到** |
| 1b | `hc_teacher_allowlist` | 能使用教師端的帳號（email 小寫）。沒有任何 RLS policy，只有 SECURITY DEFINER 函式碰得到；加減老師改這張表，不必寫 migration |
| 2 | `hc_classes` | 授課班級（學年度＋學期＋班名），含分組設定與 `join_code`；`grade_confirmed = false` 代表年級未確認，健康模組不套 BMI 年齡別門檻；`health_enabled` 是健康模組白名單（預設 false）|
| 3 | `hc_students` | 學生名單，Excel 匯入目標；轉學休學以 `is_active` 停用而非刪除 |
| 4 | `hc_seat_assignments` | 座位登記，以 `(group_no, seat_slot)` 定位，一生一位、一位一生 |
| 5 | `hc_lessons` | 每一堂課（班級＋日期＋節次） |
| 6 | `hc_attendance_statuses` | 點名狀態字典（5 種，扣分值可調） |
| 7 | `hc_attendance` | 點名紀錄，每堂課每生一筆 |
| 8 | `hc_performance_items` | 表現項目字典，含 11 筆系統預設（`teacher_id is null`）；`requires_note` 的項目按下去會先問理由 |
| 9 | `hc_performance_records` | 上課表現，累計制、同堂課同生可多筆 |
| 10 | `hc_groups` | 分組 |
| 11 | `hc_group_members` | 組員 |
| 12 | `hc_import_batches` | Excel 匯入批次紀錄 |
| 13 | `hc_sync_log` | Google Sheets 匯出紀錄 |
| 14 | `hc_settings` | 設定，可掛教師層級或班級層級 |
| 15 | `hc_links` | 教師放給學生的外部連結（CPR 節奏、情境解謎等）。只存連結，學生端另開新分頁；`visible` 控制顯示、`sort_order` 排序、`all_classes` 為 true 代表這位老師的所有班級 |
| 16 | `hc_link_classes` | 連結與班級的對照（`all_classes = false` 時才看這張）。班級刪除時 cascade |
| 17 | `hc_materials` | 老師在「教學教材」頁自己新增的連結。只有建立的老師看得到，與 `hc_links` 分開，學生端不會出現 |
| view | `hc_student_scores` | 學生總分＝出缺席分＋表現分 |

## 分組座位

教室為分組討論桌，不是列×行格子，因此建立班級時填的是「組數」與「每組人數上限」。

| 設定 | 預設 | 說明 |
|---|---|---|
| `group_count` | 7 | 分組數；308 班為 8 組 |
| `group_capacity` | 5 | 每組人數上限 |

每組 U 字型就座：**左 2、右 2、桌子後端 1**。
`seat_slot` 為 1 起算的連續整數，落在 U 的哪一段由前端 `src/lib/seating.ts` 決定
（左側由上而下、接右側由上而下、最後一個為後端），資料庫只保證同組內不重複。

兩排擺放與教室實際佈置一致：上排 `floor(n/2)` 組、下排其餘。7 組＝上 3 下 4，8 組＝上 4 下 4。

搶位由 unique constraint `(class_id, group_no, seat_slot)` 在資料庫層擋下。

## Excel 名單匯入

`hc_import_roster(p_payload jsonb)` 依「班級」欄自動建立班級並寫入學生。

- 欄位：**班級、座號、學號、姓名**（座號可缺），第一列為標題列；支援 .xlsx 與 .csv
- 同一個 `(class_id, student_no)` 視為同一位學生，重複匯入為更新而非新增
- 每個班級可有各自的組數，因此 308 可設 8 組而其餘維持 7 組
- 刻意使用 **SECURITY INVOKER**：以呼叫的教師身分執行，RLS 照常生效，
  教師只能建立／修改自己的班級；`anon` 無執行權限
- 每次匯入寫一筆 `hc_import_batches`，含新增／更新筆數與各班摘要

## 點名狀態

| code | 標籤 | 扣分 | 備註 |
|---|---|---|---|
| `present` | 出席 | 0 | 預設 |
| `late` | 遲到 | -2 | |
| `absent` | 曠課 | -5 | |
| `leave` | 請假 | 0 | |
| `official` | 公假 | 0 | 需填備註 |

字典可調整；`hc_attendance.points` 存記錄當下的快照，日後改扣分值不會回頭改動歷史成績。
`hc_performance_records.label` 同理。

## 學生選位（免登入）

學生不需帳號。老師開啟選位後，學生掃 QR → 選自己名字 → 點空位。

安全模型：`anon` 角色對**所有** `hc_` table 都被 `REVOKE`，只被授權執行三個
`SECURITY DEFINER` RPC，全部要求正確的 `join_code`：

- `hc_seat_picking_info(code)` — 取得班級分組設定、學生清單、已佔用座位
- `hc_claim_seat(code, student_id, group_no, seat_slot, student_no?)` — 選位／改位
- `hc_release_seat(code, student_id)` — 放棄座位

> **【2026-09-27】這句話一度不成立，已修回。**
> 七張表（`hc_students`、`hc_classes`、`hc_attendance`、`hc_attendance_statuses`、
> `hc_lessons`、`hc_performance_records`、`hc_seat_assignments`）上有名為
> `gas_anon_read`、條件寫死 `true` 的 anon SELECT policy，加上對應的 SELECT 權限，
> 未登入者實測讀得到 201 筆學生名單與 1207 筆出缺席。
> 那幾條是早期版本的殘留——GAS 同步用的是 service_role key，選位走
> SECURITY DEFINER 函式，兩邊都不需要它。
> 已於 `20260927010000_close_anon_reads.sql` 全部移除。
>
> ⚠️ **在 public schema 建新表時記得 `revoke all ... from anon, authenticated`**：
> Supabase 有預設授權，新表一建好這兩個角色就有整套權限。只靠「RLS 沒有 policy」
> 是擋得住，但下一個人加一條 policy 就破了。

`join_code` 為 `gen_random_bytes(9)` 的 base64（約 72 bits），無法暴力猜測。
未開放選位（`seat_picking_open = false`）時 RPC 一律拒絕，等於老師手上的開關。
`seat_picking_require_student_no` 開啟後需再輸入學號後三碼，預設關閉。

## RLS

- 教師只看得到自己的班級；跨班讀、寫、改一律擋下。
- 所有掛 `class_id` 的表走 `hc_owns_class()`；掛 `lesson_id` 的表再往上查一層。
- `hc_is_admin()` / `hc_owns_class()` 為 `SECURITY DEFINER`，避免 policy 遞迴。
  兩者對 PUBLIC 與 anon 收回 EXECUTE，只授權給 `authenticated`。
  注意 policy 運算式是以「呼叫者的角色」執行的，所以 authenticated 的明確授權
  不可省略；另外 Supabase 的 default privileges 會自動把新函式授權給 anon，
  僅對 PUBLIC 收回並不足夠，必須對 anon 另外 revoke。

## 健康管理模組

與座位／點名完全分離的另一套流程：**學生要用學校 Google 帳號登入**，
資料以 RLS 保護。座位登記與點名維持原本的 join_code 免登入流程，兩者並存。

### `hc_students.email`

由學號生成的 generated column：`'s' || student_no || '@hlhs.hlc.edu.tw'`

用 generated column 而非一般欄位，是因為這個欄位是 RLS 判斷「這是不是你」的依據，
一旦與學號產生落差就是隱私問題。

**刻意不加唯一約束**：`hc_students` 是每學期每班一列，同一位學生下學期會再有一列，
email 本來就會重複。加了唯一約束，下學期匯入名單會整批失敗。

### 資料表

| Table | 用途 |
|---|---|
| `hc_health_measurement` | 身體量測，`unique (student_email, semester, round)`，round 為 initial/mid/final |
| `hc_health_selfcheck` | 課本自我檢測，`unique (student_email, semester)`，含 `needs_followup` 與 `risk_level` 0–3（送出時算好寫入，不是查詢時現算）、`risk_reviewed` 等處理紀錄欄位（只能經 `hc_health_risk_review()` 改，由 `hc_guard_risk` trigger 強制）、`risk_l3_count`（第 20 題答是的次數，≥2 教師端標「重複觸發」）；`answered_at` 是學生作答時間，`updated_at` 含教師標記 |
| `hc_health_goal` | SMART 目標作業，`unique (student_email, semester, goal_no)`；目前前端使用 `goal_no = 1` 收本學期 SMART 目標、AI 提問與 WSQ 反思，保留 1–3 供未來拆成多目標 |
| `hc_health_scale_tally` | 班級層級的逐題勾選人數。匿名、不綁個人；每人每份量表只計第一次送出。不含 BSRS-5 ★題（走紙本）與情緒檢視表第 20 題 |
| `hc_health_tally_done` | 「這個人這份量表已經計過了」。只記有沒有，不記內容；沒有任何 RLS policy，只有 SECURITY DEFINER 函式碰得到 |

表名沿用專案的 `hc_` 前綴（規格書寫 `health_measurement`）；此 Supabase 專案與
其他應用共用，前綴是避免撞名的既定約定。

### RLS

| 角色 | 權限 |
|---|---|
| 學生 | 只能讀寫 `auth.jwt() ->> 'email'` 等於自己 email 的列，且該 email 必須在學生名單上 |
| 教師 | 只能**讀**自己任教班級學生的資料，不能修改或刪除 |
| anon | 完全無權限 |

寫入時多一道 `hc_is_known_student_email()` 檢查，非名單上的帳號（例如校外 gmail）
即使登入也無法建立資料列。

兩個判定函式皆為 `SECURITY DEFINER`（學生對 `hc_students` / `hc_classes` 沒有讀取權限，
必須由函式代為判斷），且僅授權給 `authenticated`。

## 驗證

本 migration 已在本機 PostgreSQL 16 實際跑過並通過：

- 選位流程 13 個案例（含搶位、停用座位、超出範圍、改位、學號驗證、放棄座位）
- RLS 隔離：跨教師讀取、UPDATE、INSERT 全數被擋
- `anon` 讀 table 被拒、但可正常呼叫選位 RPC
- 14 張表全數啟用 RLS

### 線上驗證（正式專案 fcstpyiggvhduaztwlrf）

migration 套用後以 `anon` 角色實測，六項全數被擋：

| 探測 | 結果 |
|---|---|
| 讀 `hc_students` / `hc_classes` | permission denied for table |
| 讀 `hc_student_scores` | permission denied for view |
| 呼叫 `hc_ensure_teacher` / `hc_is_admin` | permission denied for function |
| 猜 `join_code` | invalid_code |

Supabase security advisor：**0 個 ERROR**。剩餘 WARN 為選位 RPC 對 anon 開放，
屬本系統的刻意設計。

### 健康管理模組（正式專案實測）

| 情境 | 結果 |
|---|---|
| 學生寫入自己的量測 | 成功 |
| 學生冒用其他學生 email 寫入 | 被 RLS 擋下 |
| 校外 gmail 帳號寫入 | 被 RLS 擋下 |
| 學生讀取他人資料 | 讀到 0 筆 |
| 授課教師讀自己班學生 | 讀得到 |
| 非授課教師讀該學生 | 讀到 0 筆 |
| 教師修改／刪除學生健康資料 | `UPDATE 0` / `DELETE 0` |
| anon 讀健康資料表、呼叫判定函式 | permission denied |
| 既有 anon 選位流程 | 不受影響，照常運作 |
