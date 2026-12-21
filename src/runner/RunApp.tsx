import { useState } from 'react'
import type { Scenario } from '../core/types.ts'
import { recomputeExceptionOf, timerMovedValuesOf } from '../kit/contractNames.ts'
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
import { restartLinkLook, startButtonLook } from './runButtonLooks.ts'
import { highlightCheckboxLook } from './runChoiceLooks.ts'
import { RunPanel } from './RunPanel.tsx'
import type { RunSession } from './runSession.ts'
import { LiveReadings, StatusBar } from './StatusBar.tsx'
import { SummaryTable } from './SummaryTable.tsx'

type SessionProps = { session: RunSession }

function recomputeCheckOf(session: RunSession, summary: HarnessSummary): RecomputeCheck {
  return chooseRecomputeCheck({
    isHeldToReference: recomputeExceptionOf(session.meta.exceptions) === null,
    pinned: session.pinnedCounts,
    scenario: session.params.scenario,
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
      timerMovedValues={timerMovedValuesOf(session.meta)}
      check={recomputeCheckOf(session, summary)}
      className="max-w-[980px]"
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
        timerMovedValues={timerMovedValuesOf(session.meta)}
        check={recomputeCheckOf(session, summary)}
        mark="5"
      />
    </>
  )
}

function MeasuredRun({ session }: SessionProps) {
  return (
    <main className="flex flex-col gap-4 bg-canvas p-4">
      <RunScene session={session} />
      {session.params.mode === 'count' ? <CountReportWhenDone session={session} /> : null}
    </main>
  )
}

function ScenarioPair({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 sm:justify-start sm:gap-2">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-bold">{value}</dd>
    </div>
  )
}

function ScenarioPairs({ scenario }: { scenario: Scenario }) {
  const { userCount, scale, durationMs, startScoreRate, endScoreRate, cpuSlowdown } = scenario
  return (
    <dl className="grid w-full min-w-0 gap-y-0.5 text-sm leading-6 sm:flex sm:w-auto sm:flex-wrap sm:gap-x-5">
      <ScenarioPair label="Users" value={formatWhole(userCount)} />
      <ScenarioPair label="App scale" value={formatWhole(scale)} />
      <ScenarioPair label="Duration" value={`${formatWhole(durationMs / 1000)} s`} />
      <ScenarioPair
        label="Rate"
        value={`${formatWhole(startScoreRate)}→${formatWhole(endScoreRate)} score events/s`}
      />
      <ScenarioPair label="CPU" value={`×${formatWhole(cpuSlowdown)}`} />
    </dl>
  )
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
  const seconds = session.params.scenario.durationMs / 1000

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
    <div className="flex min-h-dvh flex-col">
      <div className="border-b border-line-strong bg-canvas text-ink scheme-dark">
        <div className="mx-auto max-w-[1046px] p-4">
          <RunPanel
            as="header"
            headingLevel={1}
            tint={1}
            mark="1"
            title={session.meta.label}
            actions="Manual run"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <ScenarioPairs scenario={session.params.scenario} />
              <div className="flex w-full items-center justify-between gap-4 sm:ml-auto sm:w-auto">
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm has-disabled:cursor-not-allowed has-disabled:text-ink-muted">
                  <input
                    type="checkbox"
                    className={highlightCheckboxLook}
                    checked={isHighlighting}
                    disabled={isStarted}
                    onChange={(event) => toggleHighlight(event.currentTarget.checked)}
                  />
                  Highlight renders
                </label>
                {isStarted ? (
                  <a href={restartUrl()} className={restartLinkLook}>
                    Restart
                  </a>
                ) : (
                  <button type="button" onClick={start} className={startButtonLook}>
                    Start
                  </button>
                )}
              </div>
            </div>
          </RunPanel>
        </div>
      </div>
      <main className="mx-auto flex w-full max-w-[1046px] flex-1 flex-col gap-3 px-4 py-4">
        <LiveReadings progress={session.progress} seconds={seconds} />
        <FailureWhenSetupFails session={session} />
        <RunPanel title="App under test" tint="neutral" mark="3">
          {isStarted ? (
            <RunScene session={session} />
          ) : (
            <p className="rounded-sm border border-dashed border-line-strong p-4 text-sm leading-6 text-ink-muted sm:p-6">
              Start mounts the app, warms up for a second and plays the scenario. Green flashes mark
              renders that changed what a component shows, red flashes mark wasted renders.
            </p>
          )}
        </RunPanel>
        <ResultsWhenDone session={session} />
      </main>
      <StatusBar
        progress={session.progress}
        seconds={seconds}
        mode={session.params.mode}
        technology={session.meta.id}
      />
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
