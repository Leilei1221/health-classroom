export type AttendanceCode = 'present' | 'late' | 'absent' | 'leave' | 'official'

export interface Teacher {
  id: string
  email: string
  display_name: string
  role: 'teacher' | 'admin'
}

export interface ClassRow {
  id: string
  teacher_id: string
  academic_year: number
  semester: number
  name: string
  grade: number | null
  group_count: number
  group_capacity: number
  /** 個別組別的人數上限覆寫，鍵為組號字串，例：{"6": 6} */
  group_capacity_overrides: Record<string, number>
  /** false = 年級未確認（多元選修混年級、或還沒查），不套年齡別門檻 */
  grade_confirmed: boolean
  /** 健康模組白名單。false 的班看不到健康登記與自我檢測 */
  health_enabled: boolean
  join_code: string
  seat_picking_open: boolean
  seat_picking_require_student_no: boolean
  is_active: boolean
}

export interface Student {
  id: string
  class_id: string
  student_no: string
  seat_no: number | null
  name: string
  gender: 'M' | 'F' | 'X' | null
  note: string
  is_active: boolean
}

export interface SeatAssignment {
  id: string
  class_id: string
  student_id: string
  group_no: number
  seat_slot: number
  assigned_by: 'student' | 'teacher'
}

export interface Lesson {
  id: string
  class_id: string
  lesson_date: string
  period: number
  topic: string
  note: string
}

export interface AttendanceStatus {
  code: AttendanceCode
  label: string
  default_points: number
  requires_note: boolean
  sort_order: number
  is_active: boolean
}

export interface AttendanceRow {
  id: string
  lesson_id: string
  student_id: string
  status: AttendanceCode
  points: number
  note: string
}

export interface PerformanceItem {
  id: string
  teacher_id: string | null
  code: string
  label: string
  default_points: number
  category: string
  sort_order: number
  is_active: boolean
  /** 按下去要先讓老師填一行理由（「其他」就是靠這個） */
  requires_note: boolean
}

export interface PerformanceRecord {
  id: string
  lesson_id: string
  student_id: string
  item_id: string | null
  label: string
  points: number
  reason: string
  created_at: string
}

export interface StudentScore {
  student_id: string
  class_id: string
  student_no: string
  seat_no: number | null
  name: string
  attendance_points: number
  performance_points: number
  total_points: number
  late_count: number
  absent_count: number
  performance_record_count: number
}

/** 學生選位頁（免登入）由 hc_seat_picking_info RPC 回傳的結構 */
export interface SeatPickingInfo {
  class: {
    id: string
    name: string
    group_count: number
    group_capacity: number
    group_capacity_overrides: Record<string, number>
    require_student_no: boolean
  }
  students: { id: string; seat_no: number | null; name: string }[]
  occupied: { group_no: number; seat_slot: number; student_id: string }[]
}

/** Excel 名單匯入的一列 */
export interface RosterRow {
  class_name: string
  seat_no: string
  student_no: string
  name: string
}

export interface ImportResult {
  batch_id: string
  classes: { class_id: string; name: string; created: boolean; group_count: number; group_capacity: number }[]
  classes_created: number
  inserted: number
  updated: number
}

/* ---------------------------------------------------------------- 健康管理 */

/** hc_my_student_profile() 回傳的學生本人資料 */
export interface StudentProfile {
  student_id: string
  class_id: string
  class_name: string
  academic_year: number
  semester: number
  student_no: string
  seat_no: number | null
  name: string
  email: string
}

export type MeasurementRound = 'initial' | 'mid' | 'final'

export interface HealthMeasurement {
  id: string
  student_email: string
  semester: string          // 例：'115-1'
  measured_at: string
  round: MeasurementRound

  machine_no: string | null
  height_cm: number | null
  weight_kg: number | null
  body_fat_pct: number | null
  visceral_fat: number | null
  bmr_kcal: number | null
  body_age: number | null
  waist_cm: number | null
  hip_cm: number | null
  sbp: number | null
  dbp: number | null
  pulse: number | null
  spo2: number | null

  subcut_whole: number | null
  subcut_trunk: number | null
  subcut_arms: number | null
  subcut_legs: number | null
  muscle_whole: number | null
  muscle_trunk: number | null
  muscle_arms: number | null
  muscle_legs: number | null
}

/** 生活型態三燈區的題號分布（題號 1 起算） */
export interface LifestyleZones {
  green: number[]
  yellow: number[]
  red: number[]
}

/** 我的餐盤送出的結果，存成 hc_health_selfcheck.plate jsonb */
export interface PlateResult {
  grain: number
  prot: number
  milk: number
  veg: number
  fruit: number
  fat: number
  /** 喝水量 c.c.，含糖飲料不計入 */
  water: number
  /** 含糖飲料 c.c. */
  sugar: number
  kcalTarget: number
  /** 實際總熱量，官方公布值優先 */
  kcal: number
  /** 通過幾條判定 */
  matched: number
  /** 判定總條數（六大類＋喝水＋三大營養素比例）*/
  total: number
  /** 吃了什麼，讓學生回頭看得到，也保留教學討論的素材 */
  items: { name: string; n: number }[]
}

export interface HealthSelfcheck {
  id: string
  student_email: string
  semester: string          // 例：'115-1'

  lifestyle: LifestyleZones | null
  h85210: Record<string, boolean>
  diet_type: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | null
  sleep_isi: number | null
  mood_scale: number | null
  stress_level: number | null
  depression: number | null
  /** 第 20 題「我想要消失不見」；一旦為 true 就不再回復為 false */
  depression_critical: boolean
  plate: PlateResult | null
  needs_followup: boolean

  /** 0-3，送出時算好寫入。判定規則見 src/health/riskLevel.ts */
  risk_level: number
  /** 情緒自我檢視表第 20 題答「是」的次數；≥2 教師端標「重複觸發」 */
  risk_l3_count: number
  risk_flagged_at: string | null
  risk_reviewed: boolean
  risk_reviewed_at: string | null
  risk_outcome: string | null
  risk_note: string | null

  /** 學生最後一次送出作答的時間；教師標記已聯繫不會動它 */
  answered_at: string | null
  created_at: string
  updated_at: string
}

export interface HealthGoal {
  id: string
  student_email: string
  semester: string
  goal_no: number

  selected_options: { id: string; label: string; domain: string }[]
  direction: string
  s_action: string
  m_method: string
  frequency: string
  target_per_week: number
  confidence: number

  why: string | null
  people: string | null
  place: string | null
  resources: string | null
  reward: string | null
  week1: string | null
  week2: string | null
  week3: string | null
  week4: string | null

  ai_prompt: string | null
  ai_ask: string | null
  ai_useful: string | null
  ai_changed: string | null
  wsq_watch: string | null
  wsq_summary: string | null
  wsq_question: string | null

  confirmed: boolean
  status: 'draft' | 'active' | 'done' | 'dropped'
  submitted_at: string | null
  created_at: string
  updated_at: string
}

export type HealthGoalReviewStatus = 'reviewed' | 'revise' | 'approved'

export interface HealthGoalReview {
  id: string
  goal_id: string
  student_email: string
  semester: string
  status: HealthGoalReviewStatus
  feedback: string | null
  reviewer_email: string
  reviewed_at: string
  created_at: string
  updated_at: string
}

export type HealthCheckinStatus = 'done' | 'partial' | 'rest'

export interface HealthCheckin {
  id: string
  goal_id: string
  student_email: string
  semester: string
  week_no: number
  day_no: number
  check_date: string
  status: HealthCheckinStatus
  action_done: string | null
  minutes: number | null
  note: string | null
  evidence_note: string | null
  encouragement: string | null
  created_at: string
  updated_at: string
}

export interface HealthCheckinWeek {
  id: string
  goal_id: string
  student_email: string
  semester: string
  week_no: number
  week_start_date: string | null
  created_at: string
  updated_at: string
}

/* ---------------------------------------------------------------- 課程活動連結 */

/**
 * 教師放給學生的外部連結（CPR 節奏、情境解謎等）。
 * 教師端看得到全部欄位；學生端走 hc_my_links()，只拿得到 StudentLink。
 */
export interface LinkRow {
  id: string
  teacher_id: string
  title: string
  url: string
  description: string | null
  visible: boolean
  sort_order: number
  /** true＝這位老師的所有班級都看得到；false＝看 hc_link_classes */
  all_classes: boolean
  created_at: string
  updated_at: string
}

/** hc_my_links() 回傳的欄位。刻意不含 teacher_id／visible／all_classes */
export interface StudentLink {
  id: string
  title: string
  url: string
  description: string | null
  sort_order: number
}

/** 老師在「教學教材」頁自己新增的連結。與 hc_links 分開，學生端不會出現 */
export interface MaterialRow {
  id: string
  teacher_id: string
  title: string
  url: string
  description: string | null
  created_at: string
  updated_at: string
}
