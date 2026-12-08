import type { ReactNode } from 'react'
import { Button } from '../ui/Button.tsx'
import { Section } from '../ui/Section.tsx'

export function LoadingPanel({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="rounded-xl border border-line bg-surface px-4 py-10 text-center text-sm text-ink-muted"
    >
      {label}…
    </div>
  )
}

type SectionPlaceholderProps = {
  id: string
  title: string
}

export function SectionPlaceholder({ id, title }: SectionPlaceholderProps) {
  return (
    <Section id={id} title={title}>
      <p role="status" className="grid min-h-96 place-items-center text-sm text-ink-muted">
        Loading this section…
      </p>
    </Section>
  )
}

type ErrorPanelProps = {
  title: string
  message: string
} & ({ onRetry: () => void; action?: never } | { onRetry?: never; action: ReactNode })

export function ErrorPanel({ title, message, onRetry, action }: ErrorPanelProps) {
  return (
    <div
      role="alert"
      className="grid justify-items-start gap-3 rounded-xl border border-line bg-surface p-4 sm:p-6"
    >
      <p className="font-semibold text-bad">{title}</p>
      <p className="text-sm break-words text-ink-muted">{message}</p>
      {onRetry === undefined ? action : <Button onClick={onRetry}>Try again</Button>}
    </div>
  )
}
