import { useState } from 'react'
import { isCountedAtRealtimeOnly, recomputeExceptionOf } from '../kit/contractNames.ts'
import { SceneRoot } from '../kit/scene/SceneRoot.tsx'
import { BoardScaler } from './BoardScaler.tsx'
import type { HarnessSummary } from '../harness/runner/createRunner.ts'
import { CountReport } from './CountReport.tsx'
import { chooseRecomputeCheck } from './countReport.ts'
import type { RecomputeCheck } from './countReport.ts'
import { FailurePanel } from './FailurePanel.tsx'
import { formatWhole } from './format.ts'
import { useProgressValue } from './progressStore.ts'
import { RunErrorBoundary } from './RunErrorBoundary.tsx'
import type { RunSession } from './runSession.ts'
import { StatusBar } from './StatusBar.tsx'
import { SummaryTable } from './SummaryTable.tsx'

type SessionProps = { session: RunSession }

function recomputeCheckOf(session: RunSession, summary: HarnessSummary): RecomputeCheck {
  return chooseRecomputeCheck({
    isHeldToReference: recomputeExceptionOf(session.meta.exceptions) === null,
    isCountedAtRealtimeOnly: isCountedAtRealtimeOnly(session.meta.exceptions),
    pinned: session.pinnedCounts,
    scenario: session.params.scenario,
    pacing: session.params.pacing,
    buildMode: summary.environment.buildMode === 'production' ? 'production' : 'development',
    delivery: summary.delivery,
  })
}

function RunScene({ session }: SessionProps) {
  return (
    <RunErrorBoundary onError={session.reportRenderError}>
      <BoardScaler>
        <SceneRoot
          bindings={session.bindings}
          measure={session.measure}
          scenario={session.params.scenario}
          schedule={session.schedule}
          runner={session.runner}
        />
      </BoardScaler>
    </RunErrorBoundary>
  )
}

function CountReportWhenDone({ session }: SessionProps) {
  const summary = useProgressValue(session.progress, (progress) => progress.summary)
  if (summary === null) return null
  return (
    <CountReport
      summary={summary}
      schedule={session.schedule}
      scale={session.params.scenario.scale}
      technology={session.meta.id}
      exception={recomputeExceptionOf(session.meta.exceptions)}
      check={recomputeCheckOf(session, summary)}
    />
  )
}

function FailureWhenSetupFails({ session }: SessionProps) {
  const failure = useProgressValue(session.progress, (progress) => progress.failure)
  if (failure === null) return null
  return <FailurePanel title={`The run failed (${failure.code})`} message={failure.message} />
}

function ResultsWhenDone({ session }: SessionProps) {
  const summary = useProgressValue(session.progress, (progress) => progress.summary)
  const status = useProgressValue(session.progress, (progress) => progress.status)
  if (summary === null || status === null) return null
  return (
    <>
      <SummaryTable summary={summary} status={status} />
      <CountReport
        summary={summary}
        schedule={session.schedule}
        scale={session.params.scenario.scale}
        technology={session.meta.id}
        exception={recomputeExceptionOf(session.meta.exceptions)}
        check={recomputeCheckOf(session, summary)}
      />
    </>
  )
}

function MeasuredRun({ session }: SessionProps) {
  return (
    <main className="flex flex-col gap-4 p-4">
      <RunScene session={session} />
      {session.params.mode === 'count' ? <CountReportWhenDone session={session} /> : null}
    </main>
  )
}

function scenarioLine({ params }: RunSession) {
  const { userCount, scale, durationMs, startScoreRate, endScoreRate, cpuSlowdown } =
    params.scenario
  const parts = [
    `${formatWhole(userCount)} users`,
    `app scale ${scale}`,
    `${formatWhole(durationMs / 1000)} s`,
    `score events ${formatWhole(startScoreRate)}→${formatWhole(endScoreRate)} per second`,
  ]
  if (cpuSlowdown > 1) parts.push(`CPU ×${cpuSlowdown}`)
  return parts.join(' · ')
}

function restartUrl() {
  const url = new URL(window.location.href)
  url.searchParams.set('autostart', '1')
  return url.toString()
}

function rememberHighlight(isOn: boolean) {
  const url = new URL(window.location.href)
  url.searchParams.set('highlight', isOn ? '1' : '0')
  window.history.replaceState(null, '', url)
}

function ManualRun({ session }: SessionProps) {
  const [isStarted, setIsStarted] = useState(session.params.autostart)
  const [isHighlighting, setIsHighlighting] = useState(session.params.highlight)

  function start() {
    session.beginMount()
    setIsStarted(true)
  }

  function toggleHighlight(isOn: boolean) {
    session.measure.setHighlighting(isOn)
    rememberHighlight(isOn)
    setIsHighlighting(isOn)
  }

  return (
    <div className="mx-auto flex max-w-[1012px] flex-col gap-4 px-4 py-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-ink-muted">Manual run</p>
          <h1 className="text-xl font-semibold">{session.meta.label}</h1>
          <p className="text-sm text-ink-muted">{scenarioLine(session)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-accent"
              checked={isHighlighting}
              disabled={isStarted}
              onChange={(event) => toggleHighlight(event.currentTarget.checked)}
            />
            Highlight renders
          </label>
          {isStarted ? (
            <a
              href={restartUrl()}
              className="rounded-md border border-line-strong px-4 py-2 text-sm font-medium hover:bg-surface-raised"
            >
              Restart
            </a>
          ) : (
            <button
              type="button"
              onClick={start}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-surface hover:opacity-90"
            >
              Start
            </button>
          )}
        </div>
      </header>
      <StatusBar progress={session.progress} seconds={session.params.scenario.durationMs / 1000} />
      <FailureWhenSetupFails session={session} />
      {isStarted ? (
        <RunScene session={session} />
      ) : (
        <p className="rounded-lg border border-dashed border-line-strong p-6 text-sm text-ink-muted">
          Start mounts the board, warms up for a second and plays the scenario. Green flashes mark
          renders that changed what a component shows, red flashes mark wasted renders.
        </p>
      )}
      <ResultsWhenDone session={session} />
    </div>
  )
}

export function RunApp({ session }: SessionProps) {
  return session.params.mode === 'manual' ? (
    <ManualRun session={session} />
  ) : (
    <MeasuredRun session={session} />
  )
}
