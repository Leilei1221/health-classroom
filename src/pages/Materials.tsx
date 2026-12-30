import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../auth'
import { BookIcon, GogglesIcon, QuakeIcon, ShieldIcon, TimerIcon } from '../components/CuteIcons'
import Layout from '../components/Layout'
import { Button, ErrorBox, Field, Spinner, inputClass } from '../components/ui'
import { createMaterial, deleteMaterial, listMaterials, updateMaterial } from '../lib/api'
import { friendlyError } from '../lib/errors'
import type { MaterialRow } from '../lib/types'
import { Card } from './TeacherHome'

/**
 * 教學教材：蕾蕾自己做的教學遊戲與模擬網站，集中在這裡開。
 * 都是外部網站，一律另開新分頁。
 * MATERIALS 是寫在程式裡的四張；其他由老師在頁面上貼網址新增，存在 hc_materials。
 *
 * 這一頁只給老師用；要讓學生入口也出現連結，請用「學生端內容管理」。
 */
const MATERIALS: { title: string; desc: string; href: string; icon: ReactNode; tone: string; cta: string }[] = [
  {
    title: '急救王國',
    desc: '基礎急救的教學遊戲，學生版入口。',
    href: 'https://leilei1221.github.io/first-aid-kingdom',
    icon: <ShieldIcon />,
    tone: 'bg-cute-lavender',
    cta: '開啟急救王國 ↗',
  },
  {
    title: '急救王國・透視解謎版',
    desc: '用 Meta Quest 3 眼鏡的瀏覽器玩的急救關卡；電腦可以用滑鼠預覽。',
    href: 'https://leilei1221.github.io/first-aid-kingdom-xr/',
    icon: <GogglesIcon />,
    tone: 'bg-cute-blue',
    cta: '開啟透視解謎版 ↗',
  },
  {
    title: '搖晃 60 秒',
    desc: '旅館房間地震的短篇防災遊戲。用 Quest 3 眼鏡玩，也可以在螢幕上預覽。',
    href: 'https://leilei1221.github.io/shake-60/',
    icon: <QuakeIcon />,
    tone: 'bg-cute-green',
    cta: '開啟搖晃 60 秒 ↗',
  },
  {
    title: '生存倒數－北車事件',
    desc: 'TECC 情境模擬。電腦、平板、手機或 Quest 眼鏡都能操作，建議戴耳機。',
    href: 'https://leilei1221.github.io/tecc-game/',
    icon: <TimerIcon />,
    tone: 'bg-cute-pink',
    cta: '開啟生存倒數 ↗',
  },
]

const TONES = ['bg-cute-peach', 'bg-cute-yellow', 'bg-cute-green', 'bg-cute-blue', 'bg-cute-lavender', 'bg-cute-pink']

type Draft = { url: string; title: string; description: string }
const EMPTY: Draft = { url: '', title: '', description: '' }

/** 補上漏掉的 https://；不是合法的 https 網址就回 null（資料庫也只收 https） */
function parseUrl(input: string): URL | null {
  const raw = input.trim()
  if (!raw || /\s/.test(raw)) return null
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`)
    return u.protocol === 'https:' && u.hostname.includes('.') ? u : null
  } catch {
    return null
  }
}

export default function Materials() {
  const { teacher } = useAuth()
  const [rows, setRows] = useState<MaterialRow[] | null>(null)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    listMaterials()
      .then(setRows)
      .catch((e) => { setRows([]); setError(friendlyError(e)) })
  }, [])

  const reset = () => { setDraft(EMPTY); setEditingId(null) }

  async function save(e: FormEvent) {
    e.preventDefault()
    setError(''); setNotice('')
    const u = parseUrl(draft.url)
    if (!u) { setError('請貼上完整的網址，要以 https:// 開頭，中間不能有空白'); return }
    if (u.href.length > 500) { setError('網址太長了（最多 500 個字）'); return }
    if (!teacher) { setError('找不到教師身分，請重新登入'); return }
    const body = {
      url: u.href,
      // 名稱沒填就先用網站名稱，之後按「編輯」可以改
      title: draft.title.trim() || u.hostname.replace(/^www\./, '').slice(0, 60),
      description: draft.description.trim() || null,
    }
    setBusy(true)
    try {
      if (editingId) {
        const row = await updateMaterial(editingId, body)
        setRows((rs) => (rs ?? []).map((r) => (r.id === row.id ? row : r)))
        setNotice(`已更新「${row.title}」`)
      } else {
        const row = await createMaterial({ ...body, teacher_id: teacher.id })
        setRows((rs) => [...(rs ?? []), row])
        setNotice(`已新增「${row.title}」，在最下面`)
      }
      reset()
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  function startEdit(m: MaterialRow) {
    setEditingId(m.id)
    setDraft({ url: m.url, title: m.title, description: m.description ?? '' })
    setError(''); setNotice('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function remove(m: MaterialRow) {
    if (!confirm(`確定要刪掉「${m.title}」這張教材卡片嗎？\n\n原本的網站不受影響。`)) return
    setError(''); setNotice('')
    try {
      await deleteMaterial(m.id)
      setRows((rs) => (rs ?? []).filter((r) => r.id !== m.id))
      if (editingId === m.id) reset()
    } catch (e) {
      setError(friendlyError(e))
    }
  }

  return (
    <Layout title="教學教材" back="/">
      <form onSubmit={save} className="cute-card mb-5 space-y-3 rounded-3xl p-4">
        <Field label={editingId ? '修改教材網址' : '貼上教材網址'}>
          <input
            className={inputClass}
            inputMode="url"
            autoCapitalize="none"
            maxLength={500}
            placeholder="https://…"
            value={draft.url}
            onChange={(e) => setDraft({ ...draft, url: e.target.value })}
          />
        </Field>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="名稱（選填）">
            <input
              className={inputClass}
              maxLength={60}
              placeholder="沒填就先用網站名稱"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </Field>
          <Field label="說明（選填）">
            <input
              className={inputClass}
              maxLength={120}
              placeholder="一行字，提醒自己這是什麼"
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={busy || !draft.url.trim()}>
            {busy ? '儲存中…' : editingId ? '儲存修改' : '新增'}
          </Button>
          {editingId && <Button variant="ghost" onClick={reset} disabled={busy}>取消</Button>}
          <span role="status" className="text-sm font-bold text-cute-ink">{notice}</span>
        </div>
        {error && <ErrorBox message={error} />}
      </form>

      <p className="mb-4 px-1 text-sm leading-relaxed text-cute-mute">
        點按鈕會另開新分頁。這一頁只有老師看得到，學生端不會出現。
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {MATERIALS.map((m) => <Card key={m.href} {...m} />)}
        {rows?.map((m, i) => (
          <Card
            key={m.id}
            title={m.title}
            desc={m.description ?? new URL(m.url).hostname}
            icon={<BookIcon />}
            tone={TONES[i % TONES.length]}
            href={m.url}
            cta="開啟教材 ↗"
            foot={
              <div className="flex gap-1">
                <Button variant="ghost" onClick={() => startEdit(m)}>編輯</Button>
                <Button variant="ghost" onClick={() => void remove(m)}>刪除</Button>
              </div>
            }
          />
        ))}
      </div>
      {rows === null && <Spinner />}
    </Layout>
  )
}
