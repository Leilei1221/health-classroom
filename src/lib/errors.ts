/** 資料庫 RPC 以 raise exception 回傳的錯誤代碼，對應成中文訊息 */
const MESSAGES: Record<string, string> = {
  invalid_code: '這個連結無效，請跟老師確認選位連結是否正確。',
  picking_closed: '老師目前尚未開放選位，請稍候。',
  invalid_student: '找不到你的資料，請跟老師確認名單。',
  student_no_mismatch: '學號後三碼不正確，請再確認一次。',
  seat_out_of_range: '這個位子不在座位圖範圍內。',
  seat_disabled: '這個位子不開放選取。',
  seat_taken: '這個位子剛剛被別人選走了，請換一個。',
  not_authenticated: '請先登入。',
  hc_students_seat_no_key: '同一個班有重複的座號。跨班課程（例如多元選修）請在匯入時勾選「座號改用流水號」。',
  hc_students_class_id_student_no_key: '這個班已經有相同學號的學生了。',
  hc_goal_deadline_passed: '已經過了交作業時間：SMART 目標和行動打卡在 12 月 29 日晚上 11:59 關閉了，現在只能查看，不能再修改。',
  hc_health_checkin_minutes_check: '「大約花多久」最多只能填 1440 分鐘（24 小時），請改成小一點的數字。',
}

/** 連線失敗時瀏覽器丟出的訊息，對學生而言毫無意義，需另外轉譯 */
const NETWORK_HINTS = ['Failed to fetch', 'NetworkError', 'Load failed', 'ERR_NETWORK', 'ERR_INTERNET']

export function friendlyError(err: unknown): string {
  const raw =
    typeof err === 'string'
      ? err
      : (err as { message?: string } | null)?.message ?? ''

  for (const [code, msg] of Object.entries(MESSAGES)) {
    if (raw.includes(code)) return msg
  }
  if (NETWORK_HINTS.some((h) => raw.includes(h))) {
    return '連不上伺服器，請確認網路連線後再試一次。'
  }
  return raw || '發生未預期的錯誤，請稍後再試。'
}
