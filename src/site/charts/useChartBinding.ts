import { useCallback, useEffect, useRef } from 'react'
import type { LineChartData, LineChartInstance } from './chartConfig.ts'
import { datasetIdsOf, selectIndexOn } from './chartConfig.ts'
import { registerMountedChart } from './chartRegistry.ts'

type ChartBinding = {
  chart: LineChartInstance | null
  chartId: string
  title: string
  data: LineChartData
  selectedIndex: number
}

export function useChartBinding({ chart, chartId, title, data, selectedIndex }: ChartBinding) {
  useEffect(() => {
    if (chart !== null) selectIndexOn(chart, selectedIndex)
  }, [chart, selectedIndex, data])

  useEffect(() => {
    if (chart === null) return undefined
    return registerMountedChart({ id: chartId, title, datasetIds: datasetIdsOf(chart), chart })
  }, [chart, chartId, title, data])
}

export function useIndexFeed(selectedIndex: number, onSelectIndex: (index: number) => void) {
  const latest = useRef({ selectedIndex, onSelectIndex })

  useEffect(() => {
    latest.current = { selectedIndex, onSelectIndex }
  }, [selectedIndex, onSelectIndex])

  return useCallback((index: number) => {
    if (index === latest.current.selectedIndex) return
    latest.current.selectedIndex = index
    latest.current.onSelectIndex(index)
  }, [])
}
