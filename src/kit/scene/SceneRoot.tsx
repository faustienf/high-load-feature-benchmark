import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { getAppSize } from '../../core/appLoad.ts'
import type { BenchEvent, Scenario, Schedule } from '../../core/types.ts'
import type { Measure } from '../../harness/measure.ts'
import type { OpenedStore, TechnologyBindings } from '../tech.ts'
import { installHooks } from './activeHooks.ts'
import { RunHost } from './RunHost.tsx'
import type { SceneRunnerOptions } from './RunHost.tsx'
import { sceneComponentsFor } from './sceneComponents.ts'
import { SceneContext } from './SceneContext.ts'
import type { SceneValue } from './SceneContext.ts'

export type { SceneRunnerOptions } from './RunHost.tsx'

export type SceneRootProps = {
  bindings: TechnologyBindings
  measure: Measure
  scenario: Scenario
  schedule: Schedule
  runner?: SceneRunnerOptions
  onOpened?(scene: { dispatch(event: BenchEvent): void }): void
}

type OpenedScene = {
  store: OpenedStore
  value: SceneValue
}

function openScene({ bindings, measure, scenario, schedule }: SceneRootProps): OpenedScene {
  installHooks(bindings.hooks)
  const components = sceneComponentsFor(bindings.wrapComponent)
  const app = getAppSize(scenario.scale)
  const state = structuredClone(schedule.initialState)
  measure.markMountStart()
  const store = bindings.open({
    state,
    sideEffects: schedule.sideEffects,
    derive: measure.derive,
    runSideEffect: (sideEffect) => measure.runSideEffect(sideEffect),
    deferred: measure.deferred,
  })
  return { store, value: { measure, components, app } }
}

export function SceneRoot(props: SceneRootProps): ReactNode {
  const { measure, scenario, schedule, runner, onOpened } = props
  const [scene] = useState(() => openScene(props))
  const { store, value } = scene
  const RootBoard = value.components.board

  useEffect(() => {
    onOpened?.({ dispatch: store.dispatch })
  }, [onOpened, store])

  useEffect(() => () => store.dispose(), [store])

  const board = <RootBoard />
  return (
    <SceneContext.Provider value={value}>
      {store.provide(
        runner === undefined ? (
          board
        ) : (
          <RunHost
            options={runner}
            measure={measure}
            scenario={scenario}
            schedule={schedule}
            dispatch={store.dispatch}
          >
            {board}
          </RunHost>
        ),
      )}
    </SceneContext.Provider>
  )
}
