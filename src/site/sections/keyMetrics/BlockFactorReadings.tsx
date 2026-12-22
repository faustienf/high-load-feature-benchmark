import { ReadAs } from '../../ui/FormulaText.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import { FactorSymbol } from '../heatmap/FactorSymbol.tsx'
import { endLoadWindowText } from './endLoadWindow.ts'

export function BlockFactorReadings({ durationMs }: { durationMs: number }) {
  const loadWindow = endLoadWindowText(durationMs)
  return (
    <ReadAs
      text={`UI latency is the 95th percentile of the run and main-thread load the mean of ${loadWindow}`}
    >
      <Unbroken>
        <FactorSymbol factor="uiLatency" /> = p95 of the run
      </Unbroken>{' '}
      and{' '}
      <Unbroken>
        <FactorSymbol factor="load" /> = mean of {loadWindow}
      </Unbroken>
    </ReadAs>
  )
}
