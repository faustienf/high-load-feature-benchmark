import type { Chart, ChartArea, Plugin, Scale } from 'chart.js'

export type WhiskerPoint = {
  x: number
  y: number | null
  min: number | null
  max: number | null
}

export type CursorPluginOptions = {
  color: string
}

const whiskerWidth = 1.5
const whiskerAlpha = 0.6
const whiskerDodgePx = 2.5

function isWhiskerPoint(value: unknown): value is WhiskerPoint {
  return typeof value === 'object' && value !== null && 'min' in value && 'max' in value
}

export function clampToAxis(value: number, scale: Pick<Scale, 'min' | 'max' | 'type'>) {
  const floor = scale.type === 'logarithmic' && value <= 0 ? scale.min : value
  return Math.min(Math.max(floor, scale.min), scale.max)
}

export function dodgeOffset(position: number, count: number) {
  return (position - (count - 1) / 2) * whiskerDodgePx
}

function clipTo(context: CanvasRenderingContext2D, area: ChartArea) {
  context.beginPath()
  context.rect(area.left, area.top, area.right - area.left, area.bottom - area.top)
  context.clip()
}

function drawWhiskers(chart: Chart<'line'>, datasetIndex: number, yScale: Scale, offset: number) {
  const dataset = chart.data.datasets[datasetIndex]
  const { borderColor } = dataset ?? {}
  if (dataset === undefined || typeof borderColor !== 'string') return
  const elements = chart.getDatasetMeta(datasetIndex).data
  const { ctx } = chart
  ctx.strokeStyle = borderColor
  dataset.data.forEach((point, index) => {
    const element = elements[index]
    if (!isWhiskerPoint(point) || element === undefined) return
    if (point.min === null || point.max === null || point.min === point.max) return
    const x = element.x + offset
    ctx.beginPath()
    ctx.moveTo(x, yScale.getPixelForValue(clampToAxis(point.min, yScale)))
    ctx.lineTo(x, yScale.getPixelForValue(clampToAxis(point.max, yScale)))
    ctx.stroke()
  })
}

export const whiskerPlugin: Plugin<'line'> = {
  id: 'benchWhiskers',
  beforeDatasetsDraw(chart) {
    const yScale = chart.scales.y
    if (yScale === undefined) return
    const { ctx } = chart
    ctx.save()
    clipTo(ctx, chart.chartArea)
    ctx.lineWidth = whiskerWidth
    ctx.lineCap = 'butt'
    ctx.globalAlpha = whiskerAlpha
    const visible = chart.data.datasets.flatMap((_, datasetIndex) =>
      chart.isDatasetVisible(datasetIndex) ? [datasetIndex] : [],
    )
    visible.forEach((datasetIndex, position) => {
      drawWhiskers(chart, datasetIndex, yScale, dodgeOffset(position, visible.length))
    })
    ctx.restore()
  },
}

export const cursorPlugin: Plugin<'line', CursorPluginOptions> = {
  id: 'benchCursor',
  beforeDatasetsDraw(chart, _args, options) {
    const [active] = chart.getActiveElements()
    const xScale = chart.scales.x
    if (active === undefined || xScale === undefined) return
    const x = Math.round(xScale.getPixelForValue(active.index)) + 0.5
    const { ctx, chartArea } = chart
    ctx.save()
    ctx.strokeStyle = options.color
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, chartArea.top)
    ctx.lineTo(x, chartArea.bottom)
    ctx.stroke()
    ctx.restore()
  },
}

export type ReferencePluginOptions = {
  value: number | null
  label: string
  lineColor: string
  textColor: string
  fontSize: number
}

export type TrailingBandOptions = {
  from: number | null
  color: string
}

const referenceLabelGapPx = 4

export const referencePlugin: Plugin<'line', ReferencePluginOptions> = {
  id: 'benchReference',
  beforeDatasetsDraw(chart, _args, options) {
    const yScale = chart.scales.y
    if (options.value === null || yScale === undefined) return
    if (options.value < yScale.min || options.value > yScale.max) return
    const y = Math.round(yScale.getPixelForValue(options.value)) + 0.5
    const { ctx, chartArea } = chart
    ctx.save()
    ctx.strokeStyle = options.lineColor
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(chartArea.left, y)
    ctx.lineTo(chartArea.right, y)
    ctx.stroke()
    if (options.label !== '') {
      ctx.fillStyle = options.textColor
      ctx.font = `${options.fontSize}px ${getComputedStyle(chart.canvas).fontFamily}`
      ctx.textBaseline = 'bottom'
      ctx.fillText(options.label, chartArea.left + referenceLabelGapPx, y - referenceLabelGapPx / 2)
    }
    ctx.restore()
  },
}

export const trailingBandPlugin: Plugin<'line', TrailingBandOptions> = {
  id: 'benchTrailingBand',
  beforeDatasetsDraw(chart, _args, options) {
    const xScale = chart.scales.x
    if (options.from === null || xScale === undefined) return
    const { ctx, chartArea } = chart
    const start = xScale.getPixelForValue(options.from - 0.5)
    const left = Math.max(chartArea.left, start)
    if (left >= chartArea.right) return
    ctx.save()
    ctx.fillStyle = options.color
    ctx.fillRect(left, chartArea.top, chartArea.right - left, chartArea.bottom - chartArea.top)
    ctx.restore()
  },
}

export type OffScaleOptions = {
  outline: string
}

type OffScaleCue = {
  x: number
  color: string
}

const cueSquarePx = 6
const cueSpacingPx = 1
const cueSquareDropPx = 2
const cueChevronRisePx = 3
const cueChevronWidth = 1.5

function offScaleCues(chart: Chart<'line'>, top: number) {
  const byIndex = new Map<number, OffScaleCue[]>()
  chart.data.datasets.forEach((dataset, datasetIndex) => {
    const color = dataset.borderColor
    if (!chart.isDatasetVisible(datasetIndex) || typeof color !== 'string') return
    const elements = chart.getDatasetMeta(datasetIndex).data
    dataset.data.forEach((point, index) => {
      const element = elements[index]
      if (!isWhiskerPoint(point) || point.y === null || point.y <= top) return
      if (element === undefined) return
      byIndex.set(index, [...(byIndex.get(index) ?? []), { x: element.x, color }])
    })
  })
  return [...byIndex.values()]
}

function drawSquare(context: CanvasRenderingContext2D, x: number, top: number) {
  const half = cueSquarePx / 2
  context.beginPath()
  context.rect(x - half, top + cueSquareDropPx, cueSquarePx, cueSquarePx)
  context.fill()
  context.stroke()
}

function axisTextColor(chart: Chart<'line'>) {
  const color = chart.options.scales?.y?.ticks?.color
  return typeof color === 'string' ? color : null
}

function drawChevron(context: CanvasRenderingContext2D, x: number, top: number) {
  const half = cueSquarePx / 2
  context.beginPath()
  context.moveTo(x - half, top)
  context.lineTo(x, top - cueChevronRisePx)
  context.lineTo(x + half, top)
  context.stroke()
}

export const offScalePlugin: Plugin<'line', OffScaleOptions> = {
  id: 'benchOffScale',
  afterDatasetsDraw(chart, _args, options) {
    const yScale = chart.scales.y
    const count = chart.data.labels?.length ?? 0
    if (yScale === undefined || count === 0) return
    const cues = offScaleCues(chart, yScale.max)
    if (cues.length === 0) return
    const { ctx, chartArea } = chart
    const top = Math.round(chartArea.top)
    const cueColor = axisTextColor(chart)
    ctx.save()
    ctx.lineJoin = 'round'
    cues.forEach((column) => {
      const xs = column.map(({ x }, position) =>
        Math.round(x + (position - (column.length - 1) / 2) * (cueSquarePx + cueSpacingPx)),
      )
      ctx.strokeStyle = options.outline
      ctx.lineWidth = 1
      column.forEach(({ color }, position) => {
        ctx.fillStyle = color
        drawSquare(ctx, xs[position] ?? 0, top)
      })
      if (cueColor === null) return
      ctx.strokeStyle = cueColor
      ctx.lineWidth = cueChevronWidth
      xs.forEach((x) => drawChevron(ctx, x, top))
    })
    ctx.restore()
  },
}
