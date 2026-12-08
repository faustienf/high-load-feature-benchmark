import type { ReactNode } from 'react'
import type { CurrentFactor } from '../../analysis/scoringRules.ts'
import { heatGradient } from '../palette/heat.ts'
import { factorChipLabels } from '../sections/heatmap/factorDetails.ts'
import { factorLabels } from '../sections/heatmap/factorText.ts'
import { InfoIcon } from '../ui/icons.tsx'
import { ChevronRightIcon } from '../ui/sectionIcons.tsx'
import type { MethodologySection } from './methodologySections.ts'
import { methodologyOrder } from './methodologySections.ts'

type Children = { children: ReactNode }

export const measure = 'max-w-[68ch]'

type MethodSectionProps = Children & {
  section: MethodologySection
  takeaway: ReactNode
}

function sectionNumber(section: MethodologySection) {
  return String(methodologyOrder.indexOf(section) + 1).padStart(2, '0')
}

export function MethodSection({ section, takeaway, children }: MethodSectionProps) {
  const titleId = `${section.id}-title`
  return (
    <section
      id={section.id}
      aria-labelledby={titleId}
      className="rounded-xl border border-line bg-surface px-4 py-5 sm:p-6 lg:p-8"
    >
      <header className="space-y-2">
        <p className="flex items-baseline gap-2 text-xs font-medium tracking-wide text-ink-muted uppercase">
          <span className="font-mono text-accent">{sectionNumber(section)}</span>
          <span aria-hidden="true" className="h-px w-6 self-center bg-line-strong" />
          <span>{section.kicker}</span>
        </p>
        <h2 id={titleId} className="text-xl font-semibold tracking-tight text-balance sm:text-2xl">
          {section.title}
        </h2>
        <p className={`${measure} text-[1.0625rem] leading-relaxed text-pretty sm:text-lg`}>
          {takeaway}
        </p>
      </header>
      <div className="mt-6 space-y-8 sm:mt-8 sm:space-y-10">{children}</div>
    </section>
  )
}

export function Prose({ children }: Children) {
  return (
    <div
      className={`${measure} space-y-3 text-[0.9375rem] leading-relaxed text-pretty sm:text-base [&_strong]:font-semibold`}
    >
      {children}
    </div>
  )
}

type SubSectionProps = Children & {
  id: string
  title: string
}

export function SubSection({ id, title, children }: SubSectionProps) {
  const titleId = `${id}-title`
  return (
    <section id={id} aria-labelledby={titleId} className="space-y-3">
      <h3
        id={titleId}
        className="flex items-baseline gap-1 text-base font-semibold tracking-tight text-balance sm:text-lg"
      >
        <span>{title}</span>
        <a
          href={`#${id}`}
          aria-label={`Link to ${title}`}
          className="inline-grid min-h-6 min-w-6 place-items-center rounded text-sm font-normal text-ink-muted hover:text-accent"
        >
          #
        </a>
      </h3>
      {children}
    </section>
  )
}

export function Var({ children }: Children) {
  return <span className="font-semibold text-accent">{children}</span>
}

export function Op({ children }: Children) {
  return <span className="text-ink-muted">{children}</span>
}

type FormulaProps = Children & { label?: ReactNode }

export function Formula({ label, children }: FormulaProps) {
  return (
    <div className="max-w-xl rounded-lg border border-line bg-surface-raised px-3 py-2.5 sm:px-4">
      {label === undefined ? null : <p className="text-xs text-ink-muted">{label}</p>}
      <p className="font-mono text-[0.8125rem] leading-6 break-words sm:text-sm">{children}</p>
    </div>
  )
}

function CaveatIcon({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10 3.25 17.5 16.5h-15Z" />
      <path d="M10 8.5v3.75M10 14.25v.01" />
    </svg>
  )
}

const calloutLooks = {
  note: { surface: 'bg-accent-soft ring-accent/20', icon: 'text-accent', label: 'Note' },
  caveat: { surface: 'bg-warn-soft ring-warn/25', icon: 'text-warn', label: 'Caveat' },
} as const

type CalloutProps = Children & {
  tone?: keyof typeof calloutLooks
  title?: string
}

export function Callout({ tone = 'note', title, children }: CalloutProps) {
  const look = calloutLooks[tone]
  const iconClass = `mt-0.5 size-4 shrink-0 ${look.icon}`
  return (
    <div
      role="note"
      aria-label={title ?? look.label}
      className={`flex ${measure} gap-2.5 rounded-lg px-3 py-2.5 text-sm leading-6 ring-1 ring-inset sm:gap-3 sm:px-4 ${look.surface}`}
    >
      {tone === 'note' ? <InfoIcon className={iconClass} /> : <CaveatIcon className={iconClass} />}
      <div className="min-w-0 space-y-1.5">
        {title === undefined ? null : <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  )
}

export function Bullets({ children }: Children) {
  return <ul className="list-disc space-y-1.5 pl-5 marker:text-ink-muted">{children}</ul>
}

type MoreProps = Children & { summary: string }

export function More({ summary, children }: MoreProps) {
  return (
    <details className={`group/more ${measure}`}>
      <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-ink-muted select-none hover:text-ink [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon className="size-3.5 shrink-0 group-open/more:rotate-90 motion-safe:transition-transform" />
        {summary}
      </summary>
      <div className="mt-2 space-y-2 border-l-2 border-line pl-3 text-sm leading-6 [&_strong]:font-semibold">
        {children}
      </div>
    </details>
  )
}

type FactorChipProps = { factor: CurrentFactor; isOn: boolean; isLong?: boolean }

export function FactorChip({ factor, isOn, isLong = false }: FactorChipProps) {
  return (
    <span
      className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 text-[0.8125rem] whitespace-nowrap ${isOn ? 'border-line-strong bg-surface-raised text-ink' : 'border-dashed border-line-strong text-ink-muted'}`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-3.5 shrink-0 rounded-sm ring-1 ring-ink/15 ring-inset ${isOn ? '' : 'hatched'}`}
        style={isOn ? { backgroundImage: heatGradient } : undefined}
      />
      {isLong ? factorLabels[factor] : factorChipLabels[factor]}
      {isOn ? null : <span className="sr-only">, off by default</span>}
    </span>
  )
}

type StatProps = { value: ReactNode; label: string; detail?: ReactNode }

export function Stat({ value, label, detail }: StatProps) {
  return (
    <div className="flex min-w-0 flex-col rounded-lg border border-line bg-surface px-3 py-2.5 sm:px-4 sm:py-3">
      <dt className="order-2 text-[0.8125rem] leading-5 font-medium">{label}</dt>
      <dd className="order-1 text-2xl leading-tight font-semibold tracking-tight tabular-nums sm:text-[1.75rem]">
        {value}
      </dd>
      {detail === undefined ? null : (
        <dd className="order-3 text-xs leading-5 text-ink-muted">{detail}</dd>
      )}
    </div>
  )
}

export function KeyFacts({ label, children }: Children & { label: string }) {
  return (
    <dl
      aria-label={label}
      className="grid max-w-3xl gap-x-6 gap-y-2 text-sm leading-6 sm:grid-cols-[auto_minmax(0,1fr)]"
    >
      {children}
    </dl>
  )
}

export function KeyFact({ term, children }: Children & { term: ReactNode }) {
  return (
    <div className="grid gap-x-6 border-t border-line pt-2 sm:col-span-2 sm:grid-cols-subgrid">
      <dt className="font-semibold">{term}</dt>
      <dd className="text-pretty">{children}</dd>
    </div>
  )
}
