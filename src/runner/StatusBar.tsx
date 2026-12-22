import type { BenchState } from '../harness/protocol.ts'
import type { LiveSample } from '../harness/runner/createRunner.ts'
import { BlockMeter } from './BlockMeter.tsx'
import { formatMs, formatPercent, formatWhole, noReading } from './format.ts'
import { useProgressValue } from './progressStore.ts'
import type { ProgressStore } from './progressStore.ts'
import { RunPanel } from './RunPanel.tsx'

const stateLabels: Readonly<Record<BenchState, string>> = {
  idle: 'Ready to start',
  loading: 'Loading',
  mounting: 'Mounting the app',
  warming: 'Warming up',
  running: 'Running',
  finishing: 'Finishing',
  done: 'Done',
  failed: 'Failed',
}

const stateTones: Readonly<Record<BenchState, string>> = {
  idle: 'text-ink',
  loading: 'text-ink',
  mounting: 'text-ink',
  warming: 'text-ink',
  running: 'text-ink',
  finishing: 'text-ink',
  done: 'text-ink',
  failed: 'text-bad',
}

const progressFill = 'var(--color-accent)'

const loadFill = 'var(--color-ink)'

function readingText(sample: LiveSample | null, read: (sample: LiveSample) => string) {
  return sample === null ? noReading : read(sample)
}

function readingValueLook(value: string) {
  return value === noReading ? 'text-ink-muted' : 'font-bold'
}

function Reading({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className={`text-right ${readingValueLook(value)}`}>{value}</dd>
    </div>
  )
}

type MeteredReadingProps = {
  label: string
  value: string
  share: number
  fill: string
  className?: string
}

function MeteredReading({ label, value, share, fill, className = '' }: MeteredReadingProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center gap-3">
        <BlockMeter share={share} fill={fill} className="h-2 min-w-0 flex-1" />
        <span className={`shrink-0 ${readingValueLook(value)}`}>{value}</span>
      </dd>
    </div>
  )
}

type ProgressProps = { progress: ProgressStore; seconds: number }

export function LiveReadings({ progress, seconds }: ProgressProps) {
  const sample = useProgressValue(progress, (current) => current.sample)
  return (
    <RunPanel title="Readings" mark="2">
      <dl className="grid gap-x-6 gap-y-0.5 text-sm leading-6 sm:grid-cols-2 lg:grid-cols-4">
        <MeteredReading
          label="Progress"
          value={readingText(
            sample,
            (live) => `${formatWhole(live.second)}/${formatWhole(seconds)} s`,
          )}
          share={sample === null ? 0 : sample.second / seconds}
          fill={progressFill}
          className="sm:col-span-2 lg:col-span-4"
        />
        <Reading label="Events/s" value={readingText(sample, (live) => formatWhole(live.events))} />
        <Reading
          label="Renders/s"
          value={readingText(sample, (live) => formatWhole(live.renders))}
        />
        <Reading
          label="Recomputes/s"
          value={readingText(sample, (live) => formatWhole(live.recomputes))}
        />
        <Reading
          label="Time per event"
          value={readingText(sample, (live) => formatMs(live.eventTimeMs))}
        />
        <MeteredReading
          label="Load"
          value={readingText(sample, (live) => formatPercent(live.loadPercent))}
          share={sample === null ? 0 : sample.loadPercent / 100}
          fill={loadFill}
        />
        <Reading label="Wait" value={readingText(sample, (live) => formatMs(live.lagMs))} />
        <Reading label="Queued" value={readingText(sample, (live) => formatWhole(live.backlog))} />
        <Reading
          label="UI latency"
          value={readingText(sample, (live) => formatMs(live.uiLatencyMs))}
        />
      </dl>
    </RunPanel>
  )
}

type StatusBarProps = ProgressProps & { mode: string; technology: string }

const fieldLook = 'border-l border-line px-2'

export function StatusBar({ progress, seconds, mode, technology }: StatusBarProps) {
  const state = useProgressValue(progress, (current) => current.state)
  const sample = useProgressValue(progress, (current) => current.sample)
  return (
    <footer className="sticky bottom-0 z-20 border-t border-line bg-canvas pb-[env(safe-area-inset-bottom)] text-xs leading-6 text-ink">
      <div className="mx-auto flex h-6 max-w-[1046px] items-stretch px-4">
        <span className="shrink-0 pr-2 font-bold text-ink-muted uppercase">{mode}</span>
        <span className={`hidden shrink-0 sm:block ${fieldLook}`}>
          <span className="text-ink-muted">tech</span> {technology}
        </span>
        <p role="status" className="flex min-w-0">
          <span className={`min-w-0 truncate ${fieldLook}`}>
            <span className="text-ink-muted">state</span>{' '}
            <span className={`font-bold ${stateTones[state]}`}>{stateLabels[state]}</span>
          </span>
          {sample === null ? null : (
            <span className={`shrink-0 ${fieldLook}`}>
              <span className="text-ink-muted">second</span> {sample.second} of {seconds}
            </span>
          )}
        </p>
        <span className={`ml-auto hidden shrink-0 items-center gap-2 pr-0 sm:flex ${fieldLook}`}>
          <span className="text-ink-muted">load</span>
          <BlockMeter
            share={sample === null ? 0 : sample.loadPercent / 100}
            fill={loadFill}
            className="h-2 w-16"
          />
          <span className={`w-[6ch] text-right ${sample === null ? 'text-ink-muted' : ''}`}>
            {readingText(sample, (live) => formatPercent(live.loadPercent))}
          </span>
        </span>
      </div>
    </footer>
  )
}
