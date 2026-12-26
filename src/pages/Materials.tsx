import type { ReactNode } from 'react'
import { GogglesIcon, QuakeIcon, ShieldIcon, TimerIcon } from '../components/CuteIcons'
import Layout from '../components/Layout'
import { Card } from './TeacherHome'

/**
 * 教學教材：蕾蕾自己做的教學遊戲與模擬網站，集中在這裡開。
 * 都是外部網站，一律另開新分頁。要加教材，在 MATERIALS 加一筆即可。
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

export default function Materials() {
  return (
    <Layout title="教學教材" back="/">
      <p className="mb-4 px-1 text-sm leading-relaxed text-cute-mute">點按鈕會另開新分頁。</p>
      <div className="grid gap-4 md:grid-cols-2">
        {MATERIALS.map((m) => <Card key={m.href} {...m} />)}
      </div>
    </Layout>
  )
}
