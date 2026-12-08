import { sideEffectKinds } from './types.ts'
import type { BenchEvent, SideEffect, SideEffectKind } from './types.ts'

export const sideEffectsPerScale: Readonly<Record<SideEffectKind, number>> = {
  before: 8,
  after: 34,
  onSelectorChange: 9,
  onTransition: 17,
  async: 2,
}

const featureStride = 7

export function countSideEffectsPerScale() {
  return sideEffectKinds.reduce((total, kind) => total + sideEffectsPerScale[kind], 0)
}

function expandKinds(scale: number): SideEffectKind[] {
  return sideEffectKinds.flatMap((kind) =>
    Array.from({ length: sideEffectsPerScale[kind] * scale }, () => kind),
  )
}

export function createSideEffects(scale: number, featureCount: number): SideEffect[] {
  return expandKinds(scale).map((kind, id) => ({
    id,
    kind,
    featureId: (id * featureStride) % featureCount,
  }))
}

export function countRequestDonesByFeature(events: Iterable<BenchEvent>): Map<number, number> {
  const counts = new Map<number, number>()
  for (const event of events) {
    if (event.type === 'requestDone') counts.set(event.id, (counts.get(event.id) ?? 0) + 1)
  }
  return counts
}

export type SideEffectExpectation = {
  sideEffect: SideEffect
  runs: number
}

export function expectSideEffectRuns(
  sideEffects: readonly SideEffect[],
  deliveredEvents: Iterable<BenchEvent>,
): SideEffectExpectation[] {
  const donesByFeature = countRequestDonesByFeature(deliveredEvents)
  return sideEffects.map((sideEffect) => ({
    sideEffect,
    runs: donesByFeature.get(sideEffect.featureId) ?? 0,
  }))
}

export function sumExpectedRuns(expectations: readonly SideEffectExpectation[]) {
  return expectations.reduce((total, { runs }) => total + runs, 0)
}

function describeRunMismatch({ sideEffect, runs }: SideEffectExpectation, actualRuns: number) {
  const { id, kind, featureId } = sideEffect
  return `side effect ${id} of feature ${featureId} (${kind}): expected ${runs} runs, got ${actualRuns}`
}

export function listSideEffectMismatches(
  expectations: readonly SideEffectExpectation[],
  readRuns: (sideEffectId: number) => number,
): string[] {
  return expectations.flatMap((expectation) => {
    const actualRuns = readRuns(expectation.sideEffect.id)
    return actualRuns === expectation.runs ? [] : [describeRunMismatch(expectation, actualRuns)]
  })
}
