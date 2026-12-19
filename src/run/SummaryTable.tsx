import type { HarnessSummary, RunStatus } from '../harness/runner/createRunner.ts'
import { formatFine, formatMs, formatPercent, formatWhole } from './format.ts'
import { RunPanel } from './RunPanel.tsx'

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

const statusTones: Readonly<Record<RunStatus, string>> = {
  done: 'text-ok',
  failed: 'text-bad',
}

export function SummaryTable({ summary, status }: { summary: HarnessSummary; status: RunStatus }) {
  return (
    <RunPanel
      title={<span className={statusTones[status]}>{statusText[status]}</span>}
      tint={status === 'done' ? 'neutral' : 'bad'}
      mark="4"
    >
      <p className="text-xs leading-5 text-ink-muted">
        Manual runs are only shown here and never saved.
      </p>
      <dl className="mt-2 grid gap-x-6 gap-y-0.5 text-sm leading-6 sm:grid-cols-2">
        {summaryRows(summary).map((row) => (
          <div key={row.label} className="flex justify-between gap-3">
            <dt className="shrink-0 text-ink-muted">{row.label}</dt>
            <dd className="min-w-0 text-right">{row.value}</dd>
          </div>
        ))}
      </dl>
      {summary.mismatches.length === 0 ? null : (
        <details className="mt-3 text-sm leading-6">
          <summary className="w-fit cursor-pointer font-bold text-bad">
            Mismatches ({formatWhole(summary.mismatchCount)})
          </summary>
          <ul className="mt-1 list-disc pl-5 break-words text-ink-muted">
            {summary.mismatches.map((mismatch, index) => (
              <li key={index}>{mismatch}</li>
            ))}
          </ul>
        </details>
      )}
    </RunPanel>
  )
}
