import type { ComponentProps, ReactNode } from 'react'
import type { CurrentFactor } from '../../analysis/scoringRules.ts'
import { FactorTerm } from '../sections/heatmap/FactorSymbol.tsx'
import { checkPointLook } from '../ui/choiceLooks.ts'
import { Note } from '../ui/Note.tsx'
import { Panel } from '../ui/Panel.tsx'
import { ChevronRightIcon } from '../ui/sectionIcons.tsx'
import type { MethodologySection } from './methodologySections.ts'
import { sectionLookOf } from './sectionLook.ts'

type Children = { children: ReactNode }

export const measure = 'max-w-[68ch]'

type MethodSectionProps = Children & {
  section: MethodologySection
  takeaway: ReactNode
}

export function MethodSection({ section, takeaway, children }: MethodSectionProps) {
  const titleId = `${section.id}-title`
  const look = sectionLookOf(section)
  return (
    <Panel
      as="section"
      id={section.id}
      titleId={titleId}
      title={section.title}
      mark={look.mark}
      anchor={{ id: section.id, label: section.title }}
      actions={<span className="text-xs text-ink-muted">{section.kicker}</span>}
      actionHeight="text"
    >
      <p className={`${measure} text-[0.9375rem] leading-7 text-pretty sm:text-base`}>{takeaway}</p>
      <div className="mt-5 space-y-7 sm:mt-6 sm:space-y-9">{children}</div>
    </Panel>
  )
}

export function Prose({ children }: Children) {
  return (
    <div
      className={`${measure} space-y-3 text-[0.9375rem] leading-7 text-pretty [&_strong]:font-bold`}
    >
      {children}
    </div>
  )
}

type SubSectionProps = Children & {
  id: string
  title: string
  factor?: CurrentFactor
}

export function SubSection({ id, title, factor, children }: SubSectionProps) {
  const titleId = `${id}-title`
  return (
    <section id={id} aria-labelledby={titleId} className="space-y-3">
      <h3
        id={titleId}
        className="flex items-start gap-1.5 text-sm leading-6 font-bold sm:text-base"
      >
        <a
          href={`#${id}`}
          aria-label={`Link to ${title}`}
          className="-ml-1 inline-grid min-h-6 min-w-6 shrink-0 place-items-center px-1 text-sm font-normal text-ink-muted hover:bg-surface-raised hover:text-accent"
        >
          ###
        </a>
        <span className="min-w-0 text-balance">
          {factor === undefined ? title : <FactorTerm factor={factor} name={title} />}
        </span>
      </h3>
      {children}
    </section>
  )
}

export function Var({ children }: Children) {
  return <span className="font-bold text-accent">{children}</span>
}

export function Op({ children }: Children) {
  return <span className="text-ink-muted">{children}</span>
}

type FormulaProps = Children & { label?: ReactNode }

export function Formula({ label, children }: FormulaProps) {
  return (
    <div className="max-w-xl rounded-xs border border-line bg-plate px-3 py-2 sm:px-4">
      {label === undefined ? null : <p className="text-xs leading-5 text-ink-muted">{label}</p>}
      <p className="text-sm leading-6 break-words">{children}</p>
    </div>
  )
}

type CalloutProps = Children & {
  tone?: ComponentProps<typeof Note>['tone']
  title?: string
}

export function Callout({ tone, title, children }: CalloutProps) {
  return (
    <Note tone={tone} title={title} className={measure}>
      {children}
    </Note>
  )
}

export function Bullets({ children }: Children) {
  return <ul className="list-disc space-y-1 pl-5 marker:text-ink-muted">{children}</ul>
}

type MoreProps = Children & { summary: string }

export function More({ summary, children }: MoreProps) {
  return (
    <details className={`group/more ${measure}`}>
      <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1.5 text-sm text-ink-muted select-none group-open/more:text-ink hover:text-ink [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon className="size-3.5 shrink-0 group-open/more:rotate-90" />
        {summary}
      </summary>
      <div className="mt-1 ml-1.5 space-y-2 border-l border-line-strong pl-3.5 text-sm leading-6 [&_strong]:font-bold">
        {children}
      </div>
    </details>
  )
}

type FactorChipProps = { factor: CurrentFactor; isOn: boolean }

export function FactorChip({ factor, isOn }: FactorChipProps) {
  return (
    <span
      className={`inline-flex min-h-7 items-center gap-1.5 border border-line-strong px-2 text-[0.8125rem] whitespace-nowrap ${isOn ? 'text-ink' : 'border-dashed text-ink-muted'}`}
    >
      <span aria-hidden="true" className={checkPointLook(isOn)} />
      <FactorTerm factor={factor} />
      {isOn ? null : <span className="sr-only">, off by default</span>}
    </span>
  )
}

type FactorListProps = { factors: readonly CurrentFactor[]; isStacked?: boolean }

export function FactorList({ factors, isStacked = false }: FactorListProps) {
  return (
    <span
      className={`flex flex-wrap gap-x-4 gap-y-0.5 text-[0.8125rem] leading-6 whitespace-nowrap ${isStacked ? 'sm:flex-col' : ''}`}
    >
      {factors.map((factor) => (
        <FactorTerm key={factor} factor={factor} />
      ))}
    </span>
  )
}

type StatProps = { value: ReactNode; label: string; detail?: ReactNode }

export function Stat({ value, label, detail }: StatProps) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] content-start gap-x-3">
      <dt className="text-sm leading-6 text-ink-muted">{label}</dt>
      <dd className="text-right text-base leading-6 font-bold">{value}</dd>
      {detail === undefined ? null : (
        <dd className="col-span-2 text-xs leading-5 text-ink-muted">{detail}</dd>
      )}
    </div>
  )
}

export function KeyFacts({ label, children }: Children & { label: string }) {
  return (
    <dl
      aria-label={label}
      className="grid max-w-3xl gap-x-6 gap-y-3 text-sm leading-6 sm:grid-cols-[auto_minmax(0,1fr)]"
    >
      {children}
    </dl>
  )
}

export function KeyFact({ term, children }: Children & { term: ReactNode }) {
  return (
    <div className="grid gap-x-6 sm:col-span-2 sm:grid-cols-subgrid">
      <dt className="font-bold">{term}</dt>
      <dd className="text-pretty">{children}</dd>
    </div>
  )
}
