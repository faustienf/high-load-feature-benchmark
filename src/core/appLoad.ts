import { itemAt } from './itemAt.ts'
import type { Random } from './random.ts'
import { recordFromKeys } from './recordFromKeys.ts'
import { countSideEffectsPerScale } from './sideEffects.ts'
import type { AppComponentRead, AppComponentView, Feature } from './types.ts'

export const appPerScale = {
  features: 150,
  components: 1300,
} as const

export const appRatesPerScale = {
  featureCounter: 75,
  requestStart: 5,
} as const

export const requestDurationMs = 300
export const featureBucketSize = 10

const maxInitialCounter = 99

const readOrder = [
  'bucketA',
  'statusB',
  'dataC',
  'bucketD',
  'statusE',
] as const satisfies readonly AppComponentRead[]

export const readsPerComponent = readOrder.length

export type AppSize = {
  features: number
  components: number
  subscriptions: number
  sideEffects: number
}

export type AppComponentReads = Readonly<Record<AppComponentRead, number>>

export function getAppSize(scale: number): AppSize {
  const components = appPerScale.components * scale
  return {
    features: appPerScale.features * scale,
    components,
    subscriptions: components * readsPerComponent,
    sideEffects: countSideEffectsPerScale() * scale,
  }
}

export function createFeatures(random: Random, count: number): Feature[] {
  return Array.from({ length: count }, (_, id) => ({
    id,
    counter: random.int(0, maxInitialCounter),
    status: 'idle',
    data: 0,
  }))
}

export function getFeatureBucket(counter: number) {
  return Math.floor(counter / featureBucketSize)
}

export function getAppComponentReads(componentId: number, featureCount: number): AppComponentReads {
  const firstRead = componentId * readsPerComponent
  return recordFromKeys(readOrder, (_, offset) => (firstRead + offset) % featureCount)
}

export function computeAppComponentView(
  componentId: number,
  features: readonly Feature[],
): AppComponentView {
  const reads = getAppComponentReads(componentId, features.length)
  const featureFor = (read: AppComponentRead) => itemAt(features, reads[read])
  return {
    id: componentId,
    bucketA: getFeatureBucket(featureFor('bucketA').counter),
    statusB: featureFor('statusB').status,
    dataC: featureFor('dataC').data,
    bucketD: getFeatureBucket(featureFor('bucketD').counter),
    statusE: featureFor('statusE').status,
  }
}
