import { subscriptionCount } from '../data/scaleText.ts'
import type { ChartCategory } from './chartTypes.ts'

const userCountText = new Intl.NumberFormat('en-US')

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

export function userCountCategory(userCount: number): ChartCategory {
  const count = userCountText.format(userCount)
  const users = `${count} users`
  return { tick: [users], compactTick: [count], label: users, title: users }
}

export function userCountCategories(userCounts: readonly number[]) {
  return userCounts.map(userCountCategory)
}
