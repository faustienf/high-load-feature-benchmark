import { subscriptionCount } from '../data/scaleText.ts'
import type { ChartCategory } from './chartTypes.ts'

const secondTickSteps = [1, 2, 5, 10, 15, 20, 30, 60] as const

const longestSecondTickStep = 60

const mostSecondTicks = 5

const userCountText = new Intl.NumberFormat('en-US')

export function scaleCategory(scale: number): ChartCategory {
  const subscriptions = subscriptionCount(scale)
  return {
    tick: [`Scale ${scale}`, `${subscriptions} subs`],
    compactTick: [`Scale ${scale}`, subscriptions],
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

export function secondTickStep(secondCount: number) {
  return (
    secondTickSteps.find((step) => Math.floor(secondCount / step) <= mostSecondTicks) ??
    longestSecondTickStep
  )
}

export type SecondTimeline = {
  scheduleSeconds: number
  rateAt?: (second: number) => number
}

function secondNotes(second: number, { scheduleSeconds, rateAt }: SecondTimeline) {
  if (second > scheduleSeconds) {
    return { short: 'catching up', long: 'after the schedule, catching up' }
  }
  if (rateAt === undefined) return null
  const rate = Math.round(rateAt(second))
  return { short: `${rate} events/s`, long: `${rate} score events per second` }
}

export function secondCategories(secondCount: number, timeline: SecondTimeline): ChartCategory[] {
  const step = secondTickStep(secondCount)
  return Array.from({ length: secondCount }, (_, index) => {
    const second = index + 1
    const notes = secondNotes(second, timeline)
    return {
      tick: second % step === 0 ? [`${second} s`] : [],
      label: notes === null ? `${second} s` : `${second} s · ${notes.short}`,
      title: notes === null ? `Second ${second}` : `Second ${second}, ${notes.long}`,
    }
  })
}

export function catchingUpFrom(secondCount: number, scheduleSeconds: number) {
  return scheduleSeconds < secondCount ? scheduleSeconds : undefined
}
