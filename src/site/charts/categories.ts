import { subscriptionCount } from '../data/scaleText.ts'
import type { ChartCategory } from './chartTypes.ts'

export function scaleCategory(scale: number): ChartCategory {
  const subscriptions = subscriptionCount(scale)
  return {
    tick: [`Scale ${scale}`, `${subscriptions} subs`],
    compactTick: [`S${scale}`, subscriptions],
    label: `Scale ${scale} · ${subscriptions} subs`,
    title: `Scale ${scale} · ${subscriptions} subscriptions`,
  }
}

export function scaleCategories(scales: readonly number[]) {
  return scales.map(scaleCategory)
}
