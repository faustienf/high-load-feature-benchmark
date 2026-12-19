import type { ReactNode } from 'react'
import { CaveatIcon } from '../../ui/icons.tsx'
import { CheckIcon } from '../../ui/sectionIcons.tsx'

type CheckLineProps = {
  isOk: boolean
  label: string
  children: ReactNode
}

export function CheckLine({ isOk, label, children }: CheckLineProps) {
  return (
    <p className={`flex items-start gap-2 text-sm ${isOk ? 'text-ink-muted' : 'text-ink'}`}>
      {isOk ? (
        <CheckIcon className="mt-1 size-3 shrink-0" />
      ) : (
        <CaveatIcon className="mt-0.5 size-4 shrink-0 text-bad" />
      )}
      <span>
        {label}: {children}
      </span>
    </p>
  )
}
