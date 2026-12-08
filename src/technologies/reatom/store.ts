import { batch, context, wrap } from '@reatom/core'
import type { Frame } from '@reatom/core'
import type { BenchEvent, CreateStore } from '../../kit/tech.ts'
import { createBoardCells, createFeatureCells } from './cells.ts'
import type { BoardCells, FeatureCell } from './cells.ts'
import { createDerivedAtoms } from './derived.ts'
import type { DerivedAtoms } from './derived.ts'
import { createEventWriter } from './events.ts'

export type BoardHandles = {
  readonly frame: Frame
  readonly board: BoardCells
  readonly derived: DerivedAtoms
  readonly features: readonly FeatureCell[]
}

export const createBoardStore: CreateStore<BoardHandles> = (input) => {
  const frame = context.start()
  const board = createBoardCells(input.state)
  const features = createFeatureCells(input.state.features, input.sideEffects, input.runSideEffect)
  const writeEvent = createEventWriter(board, features)
  const applyAndNotify = (event: BenchEvent) => batch(() => writeEvent(event), true)
  return {
    dispatch: wrap(applyAndNotify, frame),
    handles: { frame, board, derived: createDerivedAtoms(board, input.derive), features },
  }
}
