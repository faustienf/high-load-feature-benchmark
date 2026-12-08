import { appSeed, boardSeed, createRandom } from '../random.ts'
import { createInitialState } from '../state.ts'
import type { State } from '../types.ts'

export function createSeededState(userCount: number, scale = 1): State {
  return createInitialState(createRandom(boardSeed), createRandom(appSeed), { userCount, scale })
}
