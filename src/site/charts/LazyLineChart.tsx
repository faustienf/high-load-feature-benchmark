import { lazy, Suspense } from 'react'
import type { ReactNode, Ref } from 'react'
import { LoadBoundary } from '../ui/LoadBoundary.tsx'
import { useIsNearViewport } from '../ui/useIsNearViewport.ts'
import type { LineChartProps } from './chartTypes.ts'

const BenchLineChart = lazy(() => import('./BenchLineChart.tsx'))

type ChartSlotState = 'waiting' | 'loading' | 'failed'

type ChartSlotProps = {
  ref?: Ref<HTMLDivElement>
  state: ChartSlotState
  children?: ReactNode
}

function ChartSlot({ ref, state, children }: ChartSlotProps) {
  return (
    <div
      ref={ref}
      data-chart-slot={state}
      className="grid h-50 place-items-center rounded-md border border-dashed border-line text-sm text-ink-muted md:h-60"
    >
      {children}
    </div>
  )
}

const chartLoadFailure = (
  <ChartSlot state="failed">
    <p role="alert" className="max-w-60 text-center">
      The chart did not load. The Table view shows the same numbers.
    </p>
  </ChartSlot>
)

export function LazyLineChart(props: LineChartProps) {
  const { slot, isNear } = useIsNearViewport<HTMLDivElement>()
  if (!isNear) return <ChartSlot ref={slot} state="waiting" />
  return (
    <LoadBoundary fallback={chartLoadFailure}>
      <Suspense fallback={<ChartSlot state="loading">Loading the chart…</ChartSlot>}>
        <BenchLineChart {...props} />
      </Suspense>
    </LoadBoundary>
  )
}
