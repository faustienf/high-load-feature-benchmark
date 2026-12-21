import { noticeLooks } from './noticeLooks.ts'
import type { NoticeTone } from './noticeLooks.ts'

export function NoticeTag({ tone }: { tone: NoticeTone }) {
  const look = noticeLooks[tone]
  return (
    <span
      aria-hidden="true"
      className={`w-[6ch] text-center text-xs leading-5 font-bold text-canvas uppercase ${look.fill}`}
    >
      {look.tag}
    </span>
  )
}
