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

function PairCell({ pair }: { pair: CountPair }) {
  const isMatch = pairMatches(pair)
  return (
    <td className={`px-2 py-1 text-right tabular-nums ${isMatch ? '' : 'font-semibold text-bad'}`}>
      {formatWhole(pair.actual)}
      {isMatch ? null : <span className="text-ink-muted"> / {formatWhole(pair.expected)}</span>}
    </td>
  )
}

function RecomputeCell({ row }: { row: RecomputeCounts }) {
  if (row.expected === null) {
    return (
      <td className="px-2 py-1 text-right tabular-nums">
        {formatWhole(row.actual)} <span className="text-ink-muted">not pinned</span>
      </td>
    )
  }
  if (!row.isLowerBound) return <PairCell pair={{ actual: row.actual, expected: row.expected }} />
  const isMatch = recomputeMatches(row)
  return (
    <td className={`px-2 py-1 text-right tabular-nums ${isMatch ? '' : 'font-semibold text-bad'}`}>
      {formatWhole(row.actual)}{' '}
      <span className="text-ink-muted">at least {formatWhole(row.expected)}</span>
    </td>
  )
}

function ZeroCell({ value }: { value: number }) {
  return (
    <td
      className={`px-2 py-1 text-right tabular-nums ${value === 0 ? '' : 'font-semibold text-bad'}`}
    >
      {formatWhole(value)}
    </td>
  )
}

const statusLooks: Readonly<Record<CountStatus, { label: string; className: string }>> = {
  pass: { label: 'PASS', className: 'text-ok' },
  fail: { label: 'FAIL', className: 'text-bad' },
  'not-pinned': { label: 'NOT PINNED', className: 'text-warn' },
}

function expectedValueNote(recomputes: readonly RecomputeCounts[]) {
  const slash = ' A mismatch shows the expected value after the slash'
  return recomputes.some(({ isLowerBound }) => isLowerBound)
    ? `${slash}, and a value held only to its reference shows that reference after "at least".`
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
}

export function CountReport({
  summary,
  schedule,
  scale,
  technology,
  exception,
  timerMovedValues,
  check,
}: CountReportProps) {
  const report = buildCountReport(summary, schedule, scale, check, timerMovedValues)
  const look = statusLooks[report.status]
  return (
    <section
      data-count-report={report.status}
      className="rounded-lg border border-line bg-surface p-3"
    >
      <h2 className="text-base font-semibold">
        Count check: <span className={look.className}>{look.label}</span>
      </h2>
      <p className="text-xs text-ink-muted">
        Commits are compared with the expected views over the {formatWhole(report.delivered)}{' '}
        delivered events, side effects with their reference counts and{' '}
        {recomputeNote(check, technology)}.{expectedValueNote(report.recomputes)}
        {exceptionNote(check, technology, exception, timerMovedValues)}
        {timerMovedNote(check, timerMovedValues)}
      </p>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="text-left font-medium">Commits by component</caption>
            <thead className="text-xs text-ink-muted">
              <tr>
                <th className="px-2 py-1 text-left font-normal">Component</th>
                <th className="px-2 py-1 text-right font-normal">Renders</th>
                <th className="px-2 py-1 text-right font-normal">Mounts</th>
                <th className="px-2 py-1 text-right font-normal">Wasted</th>
              </tr>
            </thead>
            <tbody>
              {report.kinds.map((row) => (
                <tr key={row.kind} className="border-t border-line">
                  <th scope="row" className="px-2 py-1 text-left font-normal">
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
          <table className="w-full text-sm">
            <caption className="text-left font-medium">Recomputes by derived value</caption>
            <thead className="text-xs text-ink-muted">
              <tr>
                <th className="px-2 py-1 text-left font-normal">Derived value</th>
                <th className="px-2 py-1 text-right font-normal">Recomputes</th>
              </tr>
            </thead>
            <tbody>
              {report.recomputes.map((row) => (
                <tr key={row.name} className="border-t border-line">
                  <th scope="row" className="px-2 py-1 text-left font-normal">
                    {row.name}
                  </th>
                  <RecomputeCell row={row} />
                </tr>
              ))}
            </tbody>
          </table>
          <table className="w-full text-sm">
            <caption className="text-left font-medium">Other checks</caption>
            <tbody>
              <tr className="border-t border-line">
                <th scope="row" className="px-2 py-1 text-left font-normal">
                  Side effect runs
                </th>
                <PairCell pair={report.sideEffects} />
              </tr>
              <tr className="border-t border-line">
                <th scope="row" className="px-2 py-1 text-left font-normal">
                  Wasted renders
                </th>
                <ZeroCell value={report.wastedRenders} />
              </tr>
              <tr className="border-t border-line">
                <th scope="row" className="px-2 py-1 text-left font-normal">
                  Unattributed commits
                </th>
                <ZeroCell value={report.unattributedCommits} />
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
