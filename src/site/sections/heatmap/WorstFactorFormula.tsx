import { Fragment } from 'react'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { FactorSymbol } from './FactorSymbol.tsx'
import type { FactorListFit, ListedFactor } from './factorText.ts'
import { listedFactors, worstFactorText } from './factorText.ts'

type WorstFactorFormulaProps = {
  factors: readonly CurrentFactor[]
  fit: FactorListFit
}

const unbrokenTailLength = 2

function ListedSymbols({ listed }: { listed: readonly ListedFactor[] }) {
  return listed.map(({ factor, separator }) => (
    <Fragment key={factor}>
      <FactorSymbol factor={factor} />
      {separator}
    </Fragment>
  ))
}

export function WorstFactorFormula({ factors, fit }: WorstFactorFormulaProps) {
  const listed = listedFactors(factors, fit)
  if (listed.length === 0) return null
  const head = listed.slice(0, -unbrokenTailLength)
  const tail = listed.slice(-unbrokenTailLength)
  return (
    <>
      <span aria-hidden="true">
        block&nbsp;=&nbsp;
        {listed.length === 1 ? (
          <ListedSymbols listed={listed} />
        ) : (
          <>
            max(
            <ListedSymbols listed={head} />
            <span className="whitespace-nowrap">
              <ListedSymbols listed={tail} />)
            </span>
          </>
        )}
      </span>
      <span className="sr-only">{worstFactorText(factors)}</span>
    </>
  )
}
