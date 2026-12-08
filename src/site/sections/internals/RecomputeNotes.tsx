import { useId } from 'react'
import type { ReactNode } from 'react'
import type { PassScenario } from '../../../results/passTypes.ts'
import type { ExtraBreakdown, ExtraCause, GuardCalls } from '../../data/recomputeNotes.ts'
import {
  breakdownAddsUp,
  breakdownRatioOf,
  breakdownTotalText,
  callsRatioText,
  extraBreakdowns,
  extraCauses,
  guardCallsOf,
  isWorkedOutRun,
  narrowedSelectEstimates,
  shareOfReference,
  shareText,
  workedOutRun,
} from '../../data/recomputeNotes.ts'
import { ranEarlierPorts } from '../../data/legacyPass.ts'
import { Code } from '../../ui/Code.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { DetailsColumn } from './internalsData.ts'
import { derivedLabels } from './internalsText.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { countText } from '../../format/numberText.ts'

const causeLabels: Readonly<Record<ExtraCause, string>> = {
  duplicateSubscriber: `${derivedLabels.visibleIds.toLowerCase()} read by two subscribers`,
  noInputMemo: 'no input memoization',
  reactRechecks: 'extra selector calls by React',
}

const causeLooks: Readonly<Record<ExtraCause, string>> = {
  duplicateSubscriber: 'bg-part-1',
  noInputMemo: 'bg-part-2',
  reactRechecks: 'bg-part-3',
}

const referenceLook = 'bg-ink'

const widestRatio = Math.max(...Object.values(extraBreakdowns).map(breakdownRatioOf))

const workedOutCpuText = `CPU ×${workedOutRun.cpuSlowdown}`

const topUsersText = derivedLabels.topIds.toLowerCase()

function causesOf(breakdown: ExtraBreakdown) {
  return extraCauses.filter((cause) => breakdown[cause] > 0)
}

function Swatch({ look }: { look: string }) {
  return <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-xs ${look}`} />
}

type BreakdownNoteProps = { breakdown: ExtraBreakdown; isShownRun: boolean }

function BreakdownNote({ breakdown, isShownRun }: BreakdownNoteProps) {
  const causes = causesOf(breakdown)
  const total = breakdownRatioOf(breakdown)
  const relation = breakdownAddsUp(breakdown) ? '=' : '≈'
  return (
    <div className="space-y-1.5">
      <p>
        {isShownRun ? null : `At ${workedOutCpuText}: `}
        <span className="font-semibold">{breakdownTotalText(breakdown)}</span> {relation}{' '}
        {['1', ...causes.map((cause) => shareText(breakdown[cause]))].join(' + ')}
      </p>
      <div aria-hidden="true" className="max-w-md">
        <div
          className="flex h-2.5 gap-0.5 overflow-hidden rounded-full"
          style={{ width: `${(total / widestRatio) * 100}%` }}
        >
          <span className={referenceLook} style={{ flex: '1 1 0' }} />
          {causes.map((cause) => (
            <span
              key={cause}
              className={causeLooks[cause]}
              style={{ flex: `${shareOfReference(breakdown[cause])} 1 0` }}
            />
          ))}
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted">
        <li className="inline-flex items-center gap-1.5">
          <Swatch look={referenceLook} />1 reference
        </li>
        {causes.map((cause) => (
          <li key={cause} className="inline-flex items-center gap-1.5">
            <Swatch look={causeLooks[cause]} />
            {shareText(breakdown[cause])} {causeLabels[cause]}
          </li>
        ))}
      </ul>
    </div>
  )
}

function EstimateNote({ estimate, isShownRun }: { estimate: number; isShownRun: boolean }) {
  return (
    <p>
      <span className="font-semibold">Upper bound:</span> the port does not narrow{' '}
      <Code>select</Code> per query; with <Code>select</Code> per query it would be about{' '}
      {callsRatioText(estimate)}
      {isShownRun ? '' : ` at ${workedOutCpuText}`} (estimate).
    </p>
  )
}

function GuardNote({ guard }: { guard: GuardCalls }) {
  return (
    <p>
      {derivedLabels.topIds} while the leaderboard is closed: {countText(guard.closedLeaderboard)}{' '}
      of the {countText(guard.extra)} extra calls.
    </p>
  )
}

type Note = {
  technology: string
  lines: ReactNode[]
  isWorkedOut: boolean
  hasGuard: boolean
}

function noteOf(column: DetailsColumn, isShownRun: boolean): Note | null {
  const { technology, summary } = column
  const lines: ReactNode[] = []
  const breakdown = extraBreakdowns[technology]
  if (breakdown !== undefined) {
    lines.push(<BreakdownNote key="breakdown" breakdown={breakdown} isShownRun={isShownRun} />)
  }
  const estimate = narrowedSelectEstimates[technology]
  if (estimate !== undefined) {
    lines.push(<EstimateNote key="estimate" estimate={estimate} isShownRun={isShownRun} />)
  }
  const guard = guardCallsOf(technology, summary)
  if (guard !== null) lines.push(<GuardNote key="guard" guard={guard} />)
  if (lines.length === 0) return null
  return {
    technology,
    lines,
    isWorkedOut: breakdown !== undefined || estimate !== undefined,
    hasGuard: guard !== null,
  }
}

type RecomputeNotesProps = {
  columns: readonly DetailsColumn[]
  passId: string
  scenario: Pick<PassScenario, 'userCount' | 'cpuSlowdown'>
}

export function RecomputeNotes({ columns, passId, scenario }: RecomputeNotesProps) {
  const titleId = useId()
  if (!ranEarlierPorts(passId)) return null
  const isShownRun = isWorkedOutRun(scenario)
  const notes = columns.flatMap((column) => noteOf(column, isShownRun) ?? [])
  if (notes.length === 0) return null
  return (
    <section aria-labelledby={titleId} className="max-w-2xl space-y-2">
      <h4 id={titleId} className="text-sm font-semibold">
        Behind the counts
      </h4>
      <ul className="divide-y divide-line rounded-lg border border-line text-sm">
        {notes.map((note) => (
          <li
            key={note.technology}
            data-tech={note.technology}
            className="grid gap-1 px-3 py-2.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3"
          >
            <LibraryName technology={note.technology} />
            <div className="min-w-0 space-y-1.5 text-pretty">{note.lines}</div>
          </li>
        ))}
      </ul>
      <div className="space-y-1 text-xs text-ink-muted">
        {notes.some((note) => note.hasGuard) ? (
          <p>
            While the leaderboard is closed, the legacy pass still counts each {topUsersText} call,
            though it is an O(1) guard that returns an empty list.
          </p>
        ) : null}
        {notes.some((note) => note.isWorkedOut) ? (
          <p>
            Breakdowns and the estimate are worked out from the schedule and the port source for{' '}
            {countText(workedOutRun.userCount)} users at CPU ×{workedOutRun.cpuSlowdown}, not
            measured separately.
          </p>
        ) : null}
        <p>
          <MethodLink to="recomputes">Which memoization tools the ports use</MethodLink>
        </p>
      </div>
    </section>
  )
}
