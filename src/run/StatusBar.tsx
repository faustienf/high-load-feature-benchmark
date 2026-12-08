import type { BenchState } from '../harness/protocol.ts'
import { formatMs, formatPercent, formatWhole } from './format.ts'
import { useProgressValue } from './progressStore.ts'
import type { ProgressStore } from './progressStore.ts'

const stateLabels: Readonly<Record<BenchState, string>> = {
  idle: 'Ready to start',
  loading: 'Loading',
  mounting: 'Mounting the board',
  warming: 'Warming up',
  running: 'Running',
  finishing: 'Finishing',
  done: 'Done',
  failed: 'Failed',
}

function Reading({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

export function StatusBar({ progress, seconds }: { progress: ProgressStore; seconds: number }) {
  const state = useProgressValue(progress, (current) => current.state)
  const sample = useProgressValue(progress, (current) => current.sample)
  return (
    <section aria-live="polite" className="rounded-lg border border-line bg-surface p-3">
      <p className="text-sm font-semibold">
        {stateLabels[state]}
        {sample === null ? null : (
          <span className="font-normal text-ink-muted">
            {' '}
            · second {sample.second} of {seconds}
          </span>
        )}
      </p>
      {sample === null ? null : (
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4 lg:grid-cols-8">
          <Reading label="Events / s" value={formatWhole(sample.events)} />
          <Reading label="Renders / s" value={formatWhole(sample.renders)} />
          <Reading label="Recomputes / s" value={formatWhole(sample.recomputes)} />
          <Reading label="Event time" value={formatMs(sample.eventTimeMs)} />
          <Reading label="Load" value={formatPercent(sample.loadPercent)} />
          <Reading label="Lag" value={formatMs(sample.lagMs)} />
          <Reading label="Backlog" value={formatWhole(sample.backlog)} />
          <Reading label="UI latency" value={formatMs(sample.uiLatencyMs)} />
        </dl>
      )}
    </section>
  )
}
