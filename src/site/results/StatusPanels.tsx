import type { ReactNode } from 'react'
import { Button } from '../ui/Button.tsx'
import { ResultsSection } from './ResultsSection.tsx'

export function LoadingPanel({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="rounded-sm border border-dashed border-line-strong px-4 py-10 text-center text-sm text-ink-muted"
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
    <ResultsSection id={id} title={title}>
      <p role="status" className="grid min-h-96 place-items-center text-sm text-ink-muted">
        Loading this section…
      </p>
    </ResultsSection>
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
      className="grid grid-cols-[minmax(0,1fr)] justify-items-start gap-3 rounded-sm border border-line-strong p-3 sm:p-4"
    >
      <p className="font-bold text-bad">{title}</p>
      <p className="text-sm break-words text-ink-muted">{message}</p>
      {onRetry === undefined ? action : <Button onClick={onRetry}>Try again</Button>}
    </div>
  )
}
