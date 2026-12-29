import { useEffect, useRef } from 'react'

/**
 * SMART 目標與行動打卡的交作業截止（蕾蕾老師 2026-12-21）。
 *
 * 原本 12/25 00:00 關閉；有學生要補交，蕾蕾老師 2026-12-29 重新開放到當晚 23:59（台灣時間）。
 * 時間一到自動關閉，115-1 學期的資料學生只能查看，不能再寫入。
 * 期末身體數值登記不受影響。
 *
 * 這是畫面這一層的擋法（按儲存時跳提醒、不送出）。真正擋住寫入的是資料庫
 * trigger hc_guard_goal_deadline（migration 20261221000000，時間在 20261229000000 延後），用伺服器時間判斷，
 * 學生改手機時間或繞過畫面都沒用。兩邊的時間與學期要一起改。
 *
 * 判斷一律在「按下去的那一刻」做，不是開頁時：頁面在截止前開著、放到截止後才按儲存，
 * 也一樣會被擋。
 */
export const GOAL_CLOSE_AT = new Date('2026-12-29T23:59:00+08:00')

/** 資料庫 trigger 拋出的錯誤代碼；前端收到它就跳同一個提醒 */
export const DEADLINE_ERROR_CODE = 'hc_goal_deadline_passed'

/**
 * 只鎖這一個學期。下學期（115-2）的新目標與打卡不受影響，
 * 不然寒假後學生一進來就全部被擋。
 */
export const GOAL_CLOSE_SEMESTER = '115-1'

/** semester 用 semesterKey() 的格式，例如 '115-1' */
export function goalClosed(semester: string, now: Date = new Date()): boolean {
  return semester === GOAL_CLOSE_SEMESTER && now.getTime() >= GOAL_CLOSE_AT.getTime()
}

export function isDeadlineError(err: unknown): boolean {
  const raw = typeof err === 'string' ? err : (err as { message?: string } | null)?.message ?? ''
  return raw.includes(DEADLINE_ERROR_CODE)
}

/** 頁面上方的常駐說明，讓學生一進來就知道現在只能看 */
export function ClosedBanner({ what }: { what: string }) {
  return (
    <div
      role="status"
      className="mx-3 mt-3 rounded-2xl border-2 border-[#B26A12] bg-[#FDF3E3] px-4 py-3.5 text-[#5C3A0A]"
    >
      <div className="text-[17px] font-bold">已經過了交作業時間</div>
      <p className="mt-1 text-sm leading-relaxed">
        {what}在 12 月 29 日晚上 11:59 關閉了，現在<strong>只能查看</strong>，不能再新增或修改。
      </p>
    </div>
  )
}

/** 學生按下儲存（或修改）時跳出的提醒 */
export function DeadlineDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const btn = useRef<HTMLButtonElement>(null)
  // onClose 每次 render 都是新函式；用 ref 接住，effect 才只在開關時跑一次
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!open) return
    btn.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A36]/50 px-5"
      onClick={onClose}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="deadline-title"
        aria-describedby="deadline-desc"
        className="w-full max-w-[360px] rounded-3xl bg-white p-6 text-center shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#FDF3E3] text-[#B26A12]">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
        </div>
        <h2 id="deadline-title" className="text-xl font-bold text-[#2B3A4A]">已經過了交作業時間</h2>
        <p id="deadline-desc" className="mt-2 text-[15px] leading-relaxed text-[#44556A]">
          SMART 目標和行動打卡在 <strong>12 月 29 日晚上 11:59</strong> 關閉了，
          現在只能查看，這次的修改不會儲存。
          <br />
          有問題請直接找老師。
        </p>
        <button
          ref={btn}
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-[#4F6F92] py-3 text-[16px] font-bold text-white"
        >
          我知道了
        </button>
      </div>
    </div>
  )
}
