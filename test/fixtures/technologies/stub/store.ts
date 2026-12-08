import { notImplemented } from '../../../../src/kit/tech.ts'
import type { CreateStore, Derive } from '../../../../src/kit/tech.ts'

export type StubHandles = {
  readonly derive: Derive
}

export const createStubStore: CreateStore<StubHandles> = () => notImplemented('createStore')
