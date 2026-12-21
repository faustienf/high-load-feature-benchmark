import { getAppSize } from '../core/appLoad.ts'
import type { Schedule } from '../core/types.ts'
import { buildModeOf } from '../harness/environment.ts'
import type { Measure } from '../harness/measure.ts'
import type { PinnedCounts } from '../harness/pinnedCounts.ts'
import type { BenchMessageBody, BenchState, RunErrorCode } from '../harness/protocol.ts'
import { setBenchState } from '../harness/messenger.ts'
import { runStatusOf } from '../harness/runner/createRunner.ts'
import type { Runner } from '../harness/runner/createRunner.ts'
import { createViewValidator } from '../harness/validateViews.ts'
import type { SceneRunnerOptions } from '../kit/scene/SceneRoot.tsx'
import type { TechnologyBindings, TechnologyMeta } from '../kit/tech.ts'
import type { RunnerPageParams } from './params.ts'
import { createProgressStore } from './progressStore.ts'
import type { ProgressStore } from './progressStore.ts'

export type RunSession = {
  readonly params: RunnerPageParams
  readonly meta: TechnologyMeta
  readonly bindings: TechnologyBindings
  readonly pinnedCounts: PinnedCounts | null
  readonly measure: Measure
  readonly schedule: Schedule
  readonly progress: ProgressStore
  readonly runner: SceneRunnerOptions
  beginMount(): void
  reportFailure(reason: string): void
  reportRenderError(error: unknown): void
}

type SessionInput = Pick<
  RunSession,
  'params' | 'meta' | 'bindings' | 'pinnedCounts' | 'measure' | 'schedule'
> & {
  host: SceneRunnerOptions['host']
  post(body: BenchMessageBody): void
}

export function describeError(error: unknown) {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error)
}

export function createRunSession(input: SessionInput): RunSession {
  const { params, measure, post } = input
  const isManual = params.mode === 'manual'
  const progress = createProgressStore(isManual && !params.autostart ? 'idle' : 'loading')
  let activeRunner: Runner | null = null
  let isSettled = false

  function enter(state: BenchState) {
    setBenchState(state)
    progress.update({ state })
  }

  function failSetup(code: RunErrorCode, message: string) {
    if (isSettled) return
    isSettled = true
    post({ type: 'error', code, message })
    progress.update({ failure: { code, message } })
    enter('failed')
  }

  const runner: SceneRunnerOptions = {
    host: input.host,
    pacing: params.pacing,
    hasDeadline: params.hasDeadline,
    validate: createViewValidator(measure, params.scenario.scale),
    readEnvironment: () => ({ buildMode: buildModeOf() }),
    onRunnerCreated(created) {
      activeRunner = created
    },
    onMounted(mount) {
      post({
        type: 'ready',
        scenario: params.scenario,
        app: getAppSize(params.scenario.scale),
        mount,
      })
      enter('warming')
    },
    onStarted() {
      enter('running')
    },
    onSample(sample) {
      post({ type: 'sample', sample })
      if (isManual) progress.update({ sample })
    },
    onFinishing() {
      enter('finishing')
    },
    onDone(summary) {
      if (isSettled) return
      isSettled = true
      const status = runStatusOf(summary)
      post({ type: 'done', status, summary })
      progress.update({ summary, status })
      enter(status)
    },
  }

  return {
    params,
    meta: input.meta,
    bindings: input.bindings,
    pinnedCounts: input.pinnedCounts,
    measure,
    schedule: input.schedule,
    progress,
    runner,
    beginMount() {
      enter('mounting')
    },
    reportFailure(reason) {
      if (activeRunner !== null && !isSettled) activeRunner.fail(reason)
      else failSetup('uncaught-error', reason)
    },
    reportRenderError(error) {
      activeRunner?.stop()
      failSetup('render-error', describeError(error))
    },
  }
}
