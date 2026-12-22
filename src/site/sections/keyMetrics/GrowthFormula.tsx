import { Measured, ReadAs, Subscript } from '../../ui/FormulaText.tsx'

export function GrowthFormula() {
  return (
    <ReadAs text="each median divided by the library’s median at its own first measured scale">
      <span className="whitespace-nowrap">
        <Measured>m</Measured> ÷ <Measured>m</Measured>
        <Subscript>first</Subscript>
      </span>
    </ReadAs>
  )
}
