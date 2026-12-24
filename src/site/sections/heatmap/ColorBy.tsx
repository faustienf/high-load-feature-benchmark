import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { isLastFactorOn } from '../../state/scoreFactors.ts'
import { checkboxLook, labelFocusLook, toggleLook } from '../../ui/choiceLooks.ts'
import { ScrollLane } from '../../ui/ScrollLane.tsx'
import { FactorTerm } from './FactorSymbol.tsx'
import { factorLabels } from './factorText.ts'
import { colorById } from './heatmapRequest.ts'

type ColorByProps = {
  factors: readonly CurrentFactor[]
  onToggle: (factor: CurrentFactor) => void
}

function OnCount({ count }: { count: number }) {
  const isEveryFactorOn = count === shownFactors.length
  return (
    <>
      <span
        className={`ml-1.5 inline-grid min-w-4 place-items-center px-1 tabular-nums ${isEveryFactorOn ? 'bg-surface-raised text-ink-muted' : 'bg-select font-bold text-select-ink'}`}
      >
        {count}
      </span>
      <span className="sr-only"> of {shownFactors.length} factors on</span>
    </>
  )
}

export function ColorBy({ factors, onToggle }: ColorByProps) {
  return (
    <fieldset id={colorById} className="max-w-full min-w-0">
      <legend className="mb-1 text-xs text-ink-muted">
        Color by
        <OnCount count={factors.length} />
      </legend>
      <ScrollLane className="-mr-1 -ml-[7px] sm:overflow-visible sm:[mask-image:none]">
        <div className="flex w-max gap-2 p-1 sm:w-auto sm:max-w-2xl sm:flex-wrap">
          {shownFactors.map((factor) => {
            const isOn = factors.includes(factor)
            return (
              <label
                key={factor}
                className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 px-2 text-[0.8125rem] whitespace-nowrap select-none has-disabled:cursor-not-allowed sm:text-sm ${toggleLook} ${labelFocusLook}`}
              >
                <input
                  type="checkbox"
                  checked={isOn}
                  disabled={isLastFactorOn(factors, factor)}
                  aria-label={factorLabels[factor]}
                  onChange={() => onToggle(factor)}
                  className={`${checkboxLook()} focus-visible:outline-none`}
                />
                <FactorTerm factor={factor} />
              </label>
            )
          })}
        </div>
      </ScrollLane>
    </fieldset>
  )
}
