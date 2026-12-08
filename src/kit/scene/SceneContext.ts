import { createContext, useContext } from 'react'
import type { AppSize } from '../../core/appLoad.ts'
import type { SceneMeasure } from '../../harness/measure.ts'
import type { SceneComponents } from './sceneComponents.ts'

export type SceneValue = {
  measure: SceneMeasure
  components: SceneComponents
  app: AppSize
}

export const SceneContext = createContext<SceneValue | null>(null)
SceneContext.displayName = 'Scene'

export function useScene(): SceneValue {
  const scene = useContext(SceneContext)
  if (scene === null) throw new Error('a tracked component rendered outside SceneRoot')
  return scene
}
