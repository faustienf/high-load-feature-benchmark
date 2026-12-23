import type { ExtraBreakdown, ExtraCause } from '../../data/recomputeNotes.ts'
import {
  breakdownAddsUp,
  breakdownRatioOf,
  breakdownTotalText,
  callsRatioText,
  extraBreakdowns,
  extraCauses,
  shareOfReference,
  shareText,
  workedOutRun,
} from '../../data/recomputeNotes.ts'
import { Code } from '../../ui/Code.tsx'
import { barHeightLook, dotScaleLook, drawnLook } from '../../ui/dotLooks.ts'
import { sharePercentText } from '../../ui/shares.ts'
import { MethodLink } from '../MethodLink.tsx'
import { countText } from '../../format/numberText.ts'
import { derivedLabels } from '../blocks/blockText.ts'
import type { RecomputeNote } from './recomputeNote.ts'

const causeLabels: Readonly<Record<ExtraCause, string>> = {
  duplicateSubscriber: `${derivedLabels.visibleIds.toLowerCase()} read twice`,
  noInputMemo: 'no input memo',
  reactRechecks: 'React rechecks',
}

const causeFills: Readonly<Record<ExtraCause, string>> = {
  duplicateSubscriber: 'var(--color-part-1)',
  noInputMemo: 'var(--color-part-2)',
  reactRechecks: 'var(--color-part-3)',
}

const referenceFill = 'var(--color-part-reference)'

const widestRatio = Math.max(...Object.values(extraBreakdowns).map(breakdownRatioOf))

const workedOutAt = `${countText(workedOutRun.userCount)} users, CPU ×${workedOutRun.cpuSlowdown}`

const workedOutPrefix = `Worked out at ${workedOutAt}: `

const workedOutSuffix = ` (at ${workedOutAt})`

function causesOf(breakdown: ExtraBreakdown) {
  return extraCauses.filter((cause) => breakdown[cause] > 0)
}

function Swatch({ fill }: { fill: string }) {
  return (
    <span
      aria-hidden="true"
      className={`size-[calc(2*var(--dot-pitch))] shrink-0 dot-grid ${dotScaleLook} ${drawnLook}`}
      style={{ backgroundColor: fill }}
    />
  )
}

type BarPart = {
  fill: string
  weight: number
}

function partStyle(fill: string, start: number, end: number, index: number, gaps: number) {
  const variables: Record<string, string> = {
    '--part-start': String(start),
    '--part-end': String(end),
    '--part-index': String(index),
    '--part-gaps': String(gaps),
  }
  return { ...variables, backgroundColor: fill }
}

function partStylesOf(parts: readonly BarPart[]) {
  const total = parts.reduce((sum, { weight }) => sum + weight, 0)
  const last = parts.length - 1
  let start = 0
  return parts.map(({ fill, weight }, index) => {
    const end = index === last ? 1 : start + weight / total
    const style = partStyle(fill, start, end, index, last)
    start = end
    return { fill, style }
  })
}

function BreakdownBar({ parts, share }: { parts: readonly BarPart[]; share: number }) {
  return (
    <div aria-hidden="true" className="max-w-md">
      <div className={dotScaleLook} style={{ width: sharePercentText(share) }}>
        <span className={`relative block dot-width dot-grid ${barHeightLook} ${drawnLook}`}>
          {partStylesOf(parts).map(({ fill, style }) => (
            <span key={fill} className="dot-part" style={style} />
          ))}
        </span>
      </div>
    </div>
  )
}

type BreakdownNoteProps = { breakdown: ExtraBreakdown; isShownRun: boolean }

function BreakdownNote({ breakdown, isShownRun }: BreakdownNoteProps) {
  const causes = causesOf(breakdown)
  const total = breakdownRatioOf(breakdown)
  const relation = breakdownAddsUp(breakdown) ? '=' : '≈'
  return (
    <div className="space-y-1.5">
      <p>
        {isShownRun ? null : <span className="text-ink-muted">{workedOutPrefix}</span>}
        <span className="whitespace-nowrap">
          <span className="font-bold">{breakdownTotalText(breakdown)}</span> {relation}{' '}
          {['1', ...causes.map((cause) => shareText(breakdown[cause]))].join(' + ')}
        </span>
      </p>
      <BreakdownBar
        share={total / widestRatio}
        parts={[
          { fill: referenceFill, weight: 1 },
          ...causes.map((cause) => ({
            fill: causeFills[cause],
            weight: shareOfReference(breakdown[cause]),
          })),
        ]}
      />
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted">
        <li className="inline-flex items-center gap-1.5">
          <Swatch fill={referenceFill} />1 reference
        </li>
        {causes.map((cause) => (
          <li key={cause} className="inline-flex items-center gap-1.5">
            <Swatch fill={causeFills[cause]} />
            {shareText(breakdown[cause])} {causeLabels[cause]}
          </li>
        ))}
      </ul>
    </div>
  )
}

function EstimateNote({ estimate, isShownRun }: { estimate: number; isShownRun: boolean }) {
  return (
    <p className="text-ink-muted">
      <span className="font-bold text-ink">Upper bound:</span> with <Code>select</Code> per query,
      about {callsRatioText(estimate)}
      {isShownRun ? '' : workedOutSuffix}.
    </p>
  )
}

export function RecomputeNotes({ note }: { note: RecomputeNote }) {
  const { breakdown, estimate, guardText, isShownRun } = note
  return (
    <div className="max-w-2xl space-y-1.5 text-sm text-pretty">
      {breakdown === null ? null : <BreakdownNote breakdown={breakdown} isShownRun={isShownRun} />}
      {estimate === null ? null : <EstimateNote estimate={estimate} isShownRun={isShownRun} />}
      {guardText === null ? null : <p className="text-ink-muted">{guardText}</p>}
    </div>
  )
}

export function MemoizationLink() {
  return (
    <p className="text-xs leading-5">
      <MethodLink to="recomputes" look="more">
        How each port memoizes
      </MethodLink>
    </p>
  )
}
