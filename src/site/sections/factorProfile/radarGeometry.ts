export const radarRadius = 100

const centeredTolerance = 1e-9

export const radarDotPitch = 5

export type RadarPoint = {
  x: number
  y: number
}

export type RadarFrame = {
  minX: number
  minY: number
  width: number
  height: number
  viewBox: string
}

export type AxisSide = 'top' | 'right' | 'bottom' | 'left'

export type RadarShape = {
  area: string
  outline: string
  points: ReadonlyArray<RadarPoint | null>
}

function coordinate(value: number) {
  const rounded = Number(value.toFixed(2))
  return Object.is(rounded, -0) ? 0 : rounded
}

function axisAngle(index: number, count: number) {
  return -Math.PI / 2 + (2 * Math.PI * index) / count
}

export function axisPoint(index: number, count: number, share: number): RadarPoint {
  const angle = axisAngle(index, count)
  return {
    x: coordinate(radarRadius * share * Math.cos(angle)),
    y: coordinate(radarRadius * share * Math.sin(angle)),
  }
}

function tipsOf(count: number) {
  return Array.from({ length: count }, (_, index) => axisPoint(index, count, 1))
}

export function radarFrameOf(count: number): RadarFrame {
  const tips = tipsOf(count)
  const xs = tips.map((tip) => tip.x)
  const ys = tips.map((tip) => tip.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const width = Math.max(...xs) - minX
  const height = Math.max(...ys) - minY
  return { minX, minY, width, height, viewBox: `${minX} ${minY} ${width} ${height}` }
}

export function percentPosition(frame: RadarFrame, point: RadarPoint) {
  return {
    left: `${coordinate(((point.x - frame.minX) / frame.width) * 100)}%`,
    top: `${coordinate(((point.y - frame.minY) / frame.height) * 100)}%`,
  }
}

export function axisSideOf(index: number, count: number): AxisSide {
  const tip = axisPoint(index, count, 1)
  if (Math.abs(tip.x) > centeredTolerance) return tip.x > 0 ? 'right' : 'left'
  return tip.y < 0 ? 'top' : 'bottom'
}

function pathThrough(points: readonly RadarPoint[]) {
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`).join(' ')
}

function wedgeThrough(points: readonly RadarPoint[]) {
  return ['M0 0', ...points.map((point) => `L${point.x} ${point.y}`), 'Z'].join(' ')
}

export function ringPath(count: number, share: number) {
  const corners = Array.from({ length: count }, (_, index) => axisPoint(index, count, share))
  return `${pathThrough(corners)} Z`
}

function ringShareOf({ x, y }: RadarPoint, count: number) {
  const apothem = radarRadius * Math.cos(Math.PI / count)
  const heights = Array.from({ length: count }, (_, index) => {
    const angle = axisAngle(index + 0.5, count)
    return x * Math.cos(angle) + y * Math.sin(angle)
  })
  return Math.max(...heights) / apothem
}

export function radarFieldPath(count: number) {
  const reach = Math.floor(radarRadius / radarDotPitch)
  const steps = Array.from({ length: 2 * reach + 1 }, (_, index) => (index - reach) * radarDotPitch)
  const insideShare = 1 - radarDotPitch / 2 / radarRadius
  return steps
    .flatMap((y) => steps.map((x) => ({ x, y })))
    .filter((dot) => ringShareOf(dot, count) <= insideShare)
    .map(({ x, y }) => `M${x} ${y}h0.01`)
    .join('')
}

function runsOf(points: ReadonlyArray<RadarPoint | null>): RadarPoint[][] {
  const count = points.length
  const start = points.findIndex(
    (point, index) => point !== null && points[(index - 1 + count) % count] === null,
  )
  if (start === -1) return []
  const runs: RadarPoint[][] = []
  let run: RadarPoint[] = []
  for (let step = 0; step < count; step += 1) {
    const point = points[(start + step) % count] ?? null
    if (point === null) {
      if (run.length > 0) runs.push(run)
      run = []
    } else {
      run.push(point)
    }
  }
  if (run.length > 0) runs.push(run)
  return runs
}

export function radarShapeOf(shares: ReadonlyArray<number | null>): RadarShape {
  const count = shares.length
  const points = shares.map((share, index) =>
    share === null ? null : axisPoint(index, count, share),
  )
  const present = points.filter((point): point is RadarPoint => point !== null)
  if (present.length === count && count > 0) {
    const closed = `${pathThrough(present)} Z`
    return { area: closed, outline: closed, points }
  }
  const runs = runsOf(points).filter((run) => run.length > 1)
  return {
    area: runs.map(wedgeThrough).join(' '),
    outline: runs.map(pathThrough).join(' '),
    points,
  }
}
