import type { DerivedName, Schedule } from '../core/types.ts'
import type { HarnessSummary } from '../harness/runner/createRunner.ts'
import type { RecomputeException } from '../kit/contractNames.ts'
import {
  buildCountReport,
  exceptionNote,
  pairMatches,
  recomputeMatches,
  timerMovedNote,
} from './countReport.ts'
import type { CountPair, CountStatus, RecomputeCheck, RecomputeCounts } from './countReport.ts'
import { formatWhole } from './format.ts'
import { RunPanel } from './RunPanel.tsx'
import type { RunPanelTone } from './runPanelFrames.ts'

function PairCell({ pair }: { pair: CountPair }) {
  const isMatch = pairMatches(pair)
  return (
    <td className={`px-1 text-right sm:px-2 ${isMatch ? '' : 'font-bold text-bad'}`}>
      {formatWhole(pair.actual)}
      {isMatch ? null : <span className="text-ink-muted"> / {formatWhole(pair.expected)}</span>}
    </td>
  )
}

function RecomputeCell({ row }: { row: RecomputeCounts }) {
  if (row.expected === null) {
    return (
      <td className="px-1 text-right sm:px-2">
        {formatWhole(row.actual)} <span className="text-ink-muted">not pinned</span>
      </td>
    )
  }
  if (!row.isLowerBound) return <PairCell pair={{ actual: row.actual, expected: row.expected }} />
  const isMatch = recomputeMatches(row)
  return (
    <td className={`px-1 text-right sm:px-2 ${isMatch ? '' : 'font-bold text-bad'}`}>
      {formatWhole(row.actual)}{' '}
      <span className="text-ink-muted">at least {formatWhole(row.expected)}</span>
    </td>
  )
}

function ZeroCell({ value }: { value: number }) {
  return (
    <td className={`px-1 text-right sm:px-2 ${value === 0 ? '' : 'font-bold text-bad'}`}>
      {formatWhole(value)}
    </td>
  )
}

const columnHeadLook =
  'bg-[linear-gradient(var(--color-line-strong),var(--color-line-strong))] bg-size-[calc(100%-0.5rem)_1px] bg-bottom bg-no-repeat px-1 font-normal sm:bg-size-[calc(100%-1rem)_1px] sm:px-2'

type StatusLook = { label: string; className: string; tone: RunPanelTone }

const statusLooks: Readonly<Record<CountStatus, StatusLook>> = {
  pass: { label: 'PASS', className: 'text-ok', tone: 'neutral' },
  fail: { label: 'FAIL', className: 'text-bad', tone: 'bad' },
  'not-pinned': { label: 'NOT PINNED', className: 'text-warn', tone: 'neutral' },
}

function expectedValueNote(recomputes: readonly RecomputeCounts[]) {
  const slash = ' A mismatch shows the expected value after the slash'
  return recomputes.some(({ isLowerBound }) => isLowerBound)
    ? `${slash}, and a value held only to its reference count shows that count after "at least".`
    : `${slash}.`
}

function recomputeNote(check: RecomputeCheck, technology: string) {
  if (check.kind === 'reference') return 'recomputes with their reference counts'
  if (check.kind === 'pinned') {
    return `recomputes with the counts pinned for this cell in src/technologies/${technology}/counts.json`
  }
  return 'recomputes are shown but not checked'
}

type CountReportProps = {
  summary: HarnessSummary
  schedule: Schedule
  scale: number
  technology: string
  exception: RecomputeException | null
  timerMovedValues: readonly DerivedName[]
  check: RecomputeCheck
  mark?: string
  className?: string
}

export function CountReport({
  summary,
  schedule,
  scale,
  technology,
  exception,
  timerMovedValues,
  check,
  mark,
  className,
}: CountReportProps) {
  const report = buildCountReport(summary, schedule, scale, check, timerMovedValues)
  const look = statusLooks[report.status]
  return (
    <RunPanel
      data-count-report={report.status}
      tone={look.tone}
      mark={mark}
      className={className}
      title={
        <>
          Count check: <span className={look.className}>{look.label}</span>
        </>
      }
    >
      <p className="max-w-prose text-xs leading-5 text-ink-muted">
        Commits are compared with the expected views over the {formatWhole(report.delivered)}{' '}
        delivered events, side effects with their reference counts and{' '}
        {recomputeNote(check, technology)}.{expectedValueNote(report.recomputes)}
        {exceptionNote(check, technology, exception, timerMovedValues)}
        {timerMovedNote(check, timerMovedValues)}
      </p>
      <div className="mt-3 grid gap-x-6 gap-y-4 text-xs leading-6 sm:text-sm lg:grid-cols-2">
        <div className="overflow-x-auto">
          <table className="w-full">
            <caption className="text-left font-bold">Commits by component</caption>
            <thead className="text-xs text-ink-muted">
              <tr>
                <th className={`text-left ${columnHeadLook}`}>Component</th>
                <th className={`text-right ${columnHeadLook}`}>Renders</th>
                <th className={`text-right ${columnHeadLook}`}>Mounts</th>
                <th className={`text-right ${columnHeadLook}`}>Wasted</th>
              </tr>
            </thead>
            <tbody>
              {report.kinds.map((row) => (
                <tr key={row.kind}>
                  <th scope="row" className="px-1 text-left font-normal sm:px-2">
                    {row.kind}
                  </th>
                  <PairCell pair={row.renders} />
                  <PairCell pair={row.mounts} />
                  <ZeroCell value={row.wastedRenders} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-4 overflow-x-auto">
          <table className="w-full">
            <caption className="text-left font-bold">Recomputes by derived value</caption>
            <thead className="text-xs text-ink-muted">
              <tr>
                <th className={`text-left ${columnHeadLook}`}>Derived value</th>
                <th className={`text-right ${columnHeadLook}`}>Recomputes</th>
              </tr>
            </thead>
            <tbody>
              {report.recomputes.map((row) => (
                <tr key={row.name}>
                  <th scope="row" className="px-1 text-left font-normal sm:px-2">
                    {row.name}
                  </th>
                  <RecomputeCell row={row} />
                </tr>
              ))}
            </tbody>
          </table>
          <table className="w-full">
            <caption className="text-left font-bold">Other checks</caption>
            <tbody>
              <tr>
                <th scope="row" className="px-1 text-left font-normal sm:px-2">
                  Side-effect runs
                </th>
                <PairCell pair={report.sideEffects} />
              </tr>
              <tr>
                <th scope="row" className="px-1 text-left font-normal sm:px-2">
                  Wasted renders
                </th>
                <ZeroCell value={report.wastedRenders} />
              </tr>
              <tr>
                <th scope="row" className="px-1 text-left font-normal sm:px-2">
                  Unattributed commits
                </th>
                <ZeroCell value={report.unattributedCommits} />
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </RunPanel>
  )
}
