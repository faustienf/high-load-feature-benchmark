import { useEffect } from 'react'
import type { ReactNode } from 'react'
import type { BenchEvent, Scenario, Schedule } from '../../core/types.ts'
import type { Measure } from '../../harness/measure.ts'
import { createRunner } from '../../harness/runner/createRunner.ts'
import type { Runner, RunnerOptions } from '../../harness/runner/createRunner.ts'

export type SceneRunnerOptions = Pick<
  RunnerOptions,
  | 'host'
  | 'pacing'
  | 'hasDeadline'
  | 'validate'
  | 'readEnvironment'
  | 'onMounted'
  | 'onStarted'
  | 'onSample'
  | 'onFinishing'
  | 'onDone'
> & {
  onRunnerCreated?(runner: Runner): void
}

type RunHostProps = {
  options: SceneRunnerOptions
  measure: Measure
  scenario: Scenario
  schedule: Schedule
  dispatch(event: BenchEvent): void
  children: ReactNode
}

export function RunHost({
  options,
  measure,
  scenario,
  schedule,
  dispatch,
  children,
}: RunHostProps) {
  useEffect(() => {
    const { onRunnerCreated, ...runnerOptions } = options
    const runner = createRunner({ ...runnerOptions, measure, scenario, schedule, dispatch })
    onRunnerCreated?.(runner)
    return () => runner.stop()
  }, [options, measure, scenario, schedule, dispatch])

  return children
}
