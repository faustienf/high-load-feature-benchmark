import type { Spread } from './spread.ts'

const usersPerSlopeStep = 100

export type UserCountPoint = {
  userCount: number
  spread: Spread | null
}

export type UserCountSlope = Spread & {
  firstUserCount: number
  lastUserCount: number
}

type MeasuredPoint = { userCount: number; spread: Spread }

function isMeasuredPoint(point: UserCountPoint): point is MeasuredPoint {
  return point.spread !== null
}

export function slopeAcrossUserCounts(points: readonly UserCountPoint[]): UserCountSlope | null {
  const measured = points.filter(isMeasuredPoint)
  const first = measured.at(0)
  const last = measured.at(-1)
  if (first === undefined || last === undefined || first.userCount === last.userCount) return null
  const userSpan = last.userCount - first.userCount
  const perStep = (delta: number) => (delta / userSpan) * usersPerSlopeStep
  return {
    median: perStep(last.spread.median - first.spread.median),
    min: perStep(last.spread.min - first.spread.max),
    max: perStep(last.spread.max - first.spread.min),
    firstUserCount: first.userCount,
    lastUserCount: last.userCount,
  }
}
