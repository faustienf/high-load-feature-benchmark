import type { LineChartInstance } from './chartConfig.ts'

export type MountedChart = {
  id: string
  title: string
  datasetIds: readonly string[]
  chart: LineChartInstance
}

declare global {
  interface Window {
    __benchCharts?: Map<string, MountedChart>
  }
}

function mountedCharts() {
  window.__benchCharts ??= new Map()
  return window.__benchCharts
}

export function registerMountedChart(chart: MountedChart) {
  const charts = mountedCharts()
  charts.set(chart.id, chart)
  return () => {
    if (charts.get(chart.id) === chart) charts.delete(chart.id)
  }
}
