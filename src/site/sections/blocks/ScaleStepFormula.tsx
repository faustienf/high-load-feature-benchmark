import { Fragment } from 'react'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { scaleStepAddedTexts, scaleStepSpoken } from './scaleStep.ts'
import { Unbroken } from './Unbroken.tsx'

export function ScaleStepFormula() {
  const [first, ...others] = scaleStepAddedTexts
  return (
    <ReadAs text={scaleStepSpoken}>
      <Unbroken>+1 scale → {first}</Unbroken>
      {others.map((added) => (
        <Fragment key={added}>
          , <Unbroken>{added}</Unbroken>
        </Fragment>
      ))}
    </ReadAs>
  )
}
