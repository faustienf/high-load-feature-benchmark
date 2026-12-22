import { countText } from '../format/numberText.ts'
import { ReadAs } from './FormulaText.tsx'
import { rampBars } from './rampBars.ts'

type RateRampProps = {
  startRate: number
  endRate: number
  unit?: string
}

export function RateRamp({ startRate, endRate, unit }: RateRampProps) {
  const bars = rampBars(startRate, endRate)
  const start = countText(startRate)
  const end = countText(endRate)
  const unitText = unit === undefined ? '' : ` ${unit}`
  if (bars === null) return `${start}${unitText}`
  return (
    <ReadAs text={`${start} to ${end}${unitText}, in a straight line`}>
      <span className="whitespace-nowrap">
        {start}
        <span className="mx-[0.25em] font-normal text-ink-muted">{bars}</span>
        {end}
      </span>
      {unit === undefined ? null : (
        <>
          {' '}
          <span className="whitespace-nowrap">{unit}</span>
        </>
      )}
    </ReadAs>
  )
}
