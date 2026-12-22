import type { HarnessSummary, RunStatus } from '../harness/runner/createRunner.ts'
import {
  formatFine,
  formatMegabytes,
  formatMs,
  formatPercent,
  formatWhole,
  noReading,
} from './format.ts'
import { RunPanel } from './RunPanel.tsx'

type SummaryRow = { label: string; value: string }

function unbreakable(text: string) {
  return text.replaceAll(' ', '\u00a0')
}

function latencyText(summary: HarnessSummary) {
  const latency = summary.uiLatencyMs
  if (latency === null) return noReading
  return [
    `median ${formatMs(latency.p50)}`,
    `p95 ${formatMs(latency.p95)}`,
    `max ${formatMs(latency.max)}`,
  ]
    .map(unbreakable)
    .join(' · ')
}

function summaryRows(summary: HarnessSummary): SummaryRow[] {
  const { delivery, totals, eventCost, environment, mount } = summary
  const lostEvents = delivery.scheduled - delivery.delivered
  const costWindow = `first ${formatFine(eventCost.windowMs / 1000)} s`
  return [
    {
      label: 'Lost events',
      value: `${formatWhole(lostEvents)} of ${formatWhole(delivery.scheduled)}`,
    },
    { label: 'Mismatches', value: formatWhole(summary.mismatchCount) },
    { label: 'Time per event, whole run', value: formatMs(summary.mainThread.eventTimeMs) },
    { label: `Event time (${costWindow})`, value: formatMs(eventCost.boardEventTimeMs) },
    { label: `Feature event time (${costWindow})`, value: formatMs(eventCost.appEventTimeMs) },
    { label: 'Filter & sort', value: formatMs(eventCost.filterSortEventTimeMs) },
    { label: 'Peak load', value: formatPercent(summary.mainThread.peakLoadPercent) },
    { label: 'Longest wait', value: formatMs(summary.maxLagMs) },
    { label: 'UI latency', value: latencyText(summary) },
    { label: 'Mount time', value: formatMs(mount?.timeMs ?? null) },
    { label: 'Retained heap', value: formatMegabytes(mount?.heapMb ?? null) },
    { label: 'Derive time', value: formatMs(summary.deriveMs) },
    {
      label: 'Renders',
      value: `${formatWhole(totals.renders)} (${formatWhole(totals.wastedRenders)} wasted)`,
    },
    { label: 'Mounts after start', value: formatWhole(totals.mounts) },
    { label: 'Recomputes', value: formatWhole(totals.recomputes) },
    { label: 'Side-effect runs', value: formatWhole(totals.sideEffects) },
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
  done: '',
  failed: 'text-bad',
}

export function SummaryTable({ summary, status }: { summary: HarnessSummary; status: RunStatus }) {
  return (
    <RunPanel
      title={<span className={statusTones[status]}>{statusText[status]}</span>}
      tone={status === 'done' ? 'neutral' : 'bad'}
      mark="4"
    >
      <p className="text-xs leading-5 text-ink-muted">
        Manual runs are only shown here and never saved.
      </p>
      <dl className="mt-2 grid gap-x-6 gap-y-0.5 text-sm leading-6 sm:grid-cols-2">
        {summaryRows(summary).map((row) => (
          <div key={row.label} className="flex flex-wrap justify-between gap-x-3">
            <dt className="shrink-0 text-ink-muted">{row.label}</dt>
            <dd className="ml-auto min-w-0 text-right">{row.value}</dd>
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
