import type { ReactNode } from 'react'
import { CaveatIcon, InfoIcon } from './icons.tsx'

const noteLooks = {
  info: { box: 'border-accent/40 bg-accent-soft', tone: 'text-accent', label: 'Note' },
  caveat: { box: 'border-warn/40 bg-warn-soft', tone: 'text-warn', label: 'Caveat' },
} as const

type NoteProps = {
  tone?: keyof typeof noteLooks
  title?: ReactNode
  label?: string
  className?: string
  children: ReactNode
}

export function Note({ tone = 'info', title, label, className, children }: NoteProps) {
  const look = noteLooks[tone]
  const iconClass = `mt-1 size-4 shrink-0 ${look.tone}`
  return (
    <div
      role="note"
      aria-label={label ?? (typeof title === 'string' ? title : look.label)}
      className={`flex gap-2.5 rounded-sm border px-3 py-2 text-sm leading-6 sm:gap-3 sm:px-4 ${look.box} ${className ?? ''}`}
    >
      {tone === 'info' ? <InfoIcon className={iconClass} /> : <CaveatIcon className={iconClass} />}
      <div className="min-w-0 space-y-1">
        {title === undefined ? null : <p className={`font-bold ${look.tone}`}>{title}</p>}
        {children}
      </div>
    </div>
  )
}
