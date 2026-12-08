import type { HarnessSummary, RunStatus } from '../harness/runner/createRunner.ts'
import { formatFine, formatMs, formatPercent, formatWhole } from './format.ts'

type SummaryRow = { label: string; value: string }

function latencyText(summary: HarnessSummary) {
  const latency = summary.uiLatencyMs
  if (latency === null) return 'n/a'
  return `p50 ${formatMs(latency.p50)} · p95 ${formatMs(latency.p95)} · max ${formatMs(latency.max)}`
}

function mountText(summary: HarnessSummary) {
  const { mount } = summary
  if (mount === null) return 'n/a'
  const heap = mount.heapMb === null ? '' : ` · heap ${formatFine(mount.heapMb)} MB`
  return `${formatMs(mount.timeMs)}${heap}`
}

function summaryRows(summary: HarnessSummary): SummaryRow[] {
  const { delivery, totals, eventCost, environment } = summary
  return [
    {
      label: 'Delivered events',
      value: `${formatWhole(delivery.delivered)} of ${formatWhole(delivery.scheduled)}`,
    },
    { label: 'Mismatches', value: formatWhole(summary.mismatchCount) },
    { label: 'Event time, mean', value: formatMs(summary.mainThread.eventTimeMs) },
    { label: 'Board event, first 5 s', value: formatMs(eventCost.boardEventTimeMs) },
    { label: 'App event, first 5 s', value: formatMs(eventCost.appEventTimeMs) },
    { label: 'Filter and sort event', value: formatMs(eventCost.filterSortEventTimeMs) },
    { label: 'Peak load', value: formatPercent(summary.mainThread.peakLoadPercent) },
    { label: 'Max lag', value: formatMs(summary.maxLagMs) },
    { label: 'UI latency', value: latencyText(summary) },
    { label: 'Mount', value: mountText(summary) },
    { label: 'Time in derived values', value: formatMs(summary.deriveMs) },
    {
      label: 'Renders',
      value: `${formatWhole(totals.renders)} (${formatWhole(totals.wastedRenders)} wasted)`,
    },
    { label: 'Mounts after start', value: formatWhole(totals.mounts) },
    { label: 'Recomputes', value: formatWhole(totals.recomputes) },
    { label: 'Side effects', value: formatWhole(totals.sideEffects) },
    { label: 'Unattributed commits', value: formatWhole(summary.unattributedCommits) },
    { label: 'Build', value: environment.buildMode },
    { label: 'Tab was hidden', value: environment.wasHidden ? 'yes' : 'no' },
  ]
}

const statusText: Readonly<Record<RunStatus, string>> = {
  done: 'Run complete',
  failed: 'Run failed',
}

export function SummaryTable({ summary, status }: { summary: HarnessSummary; status: RunStatus }) {
  return (
    <section className="rounded-lg border border-line bg-surface p-3">
      <h2 className={`text-base font-semibold ${status === 'done' ? 'text-ok' : 'text-bad'}`}>
        {statusText[status]}
      </h2>
      <p className="text-xs text-ink-muted">Manual runs are only shown here and never saved.</p>
      <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {summaryRows(summary).map((row) => (
          <div key={row.label} className="flex justify-between gap-3 border-b border-line py-1">
            <dt className="text-ink-muted">{row.label}</dt>
            <dd className="text-right tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
      {summary.mismatches.length === 0 ? null : (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer">
            Mismatches ({formatWhole(summary.mismatchCount)})
          </summary>
          <ul className="mt-1 list-disc pl-5 break-words text-ink-muted">
            {summary.mismatches.map((mismatch, index) => (
              <li key={index}>{mismatch}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
