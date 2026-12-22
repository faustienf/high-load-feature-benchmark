import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { Measured, Subscript } from '../../ui/FormulaText.tsx'
import type { FactorSymbolParts } from './factorDetails.ts'
import { factorSymbols } from './factorDetails.ts'
import { factorLabels } from './factorText.ts'

function QuantitySymbol({ operator, quantity, subject }: FactorSymbolParts) {
  return (
    <span className="whitespace-nowrap">
      {operator}
      <Measured>{quantity}</Measured>
      <Subscript>{subject}</Subscript>
    </span>
  )
}

export function FactorSymbol({ factor }: { factor: CurrentFactor }) {
  return <QuantitySymbol {...factorSymbols[factor]} />
}

type FactorTermProps = {
  factor: CurrentFactor
  name?: string
  nameClassName?: string
}

export function FactorTerm({
  factor,
  name = factorLabels[factor],
  nameClassName = '',
}: FactorTermProps) {
  return (
    <span className="inline-flex min-w-0 items-baseline gap-1.5">
      <span aria-hidden="true">
        <FactorSymbol factor={factor} />
      </span>
      <span className={`min-w-0 ${nameClassName}`}>{name}</span>
    </span>
  )
}
