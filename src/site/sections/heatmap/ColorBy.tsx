import { scoringRules } from '../../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { isLastFactorOn } from '../../state/scoreFactors.ts'
import { CheckIcon } from '../../ui/sectionIcons.tsx'
import { ScrollLane } from '../../ui/ScrollLane.tsx'
import { factorChipLabels } from './factorDetails.ts'
import { factorLabels } from './factorText.ts'
import { colorById } from './heatmapRequest.ts'

type ColorByProps = {
  factors: readonly CurrentFactor[]
  onToggle: (factor: CurrentFactor) => void
}

export function ColorBy({ factors, onToggle }: ColorByProps) {
  return (
    <fieldset id={colorById} className="max-w-full min-w-0">
      <legend className="mb-1 text-xs font-medium text-ink-muted">Color by</legend>
      <ScrollLane className="-mx-1">
        <div className="flex w-max gap-1.5 p-1">
          {scoringRules.factors.map((factor) => {
            const isOn = factors.includes(factor)
            return (
              <label
                key={factor}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border border-dashed border-line-strong px-3 text-[0.8125rem] whitespace-nowrap text-ink-muted select-none has-checked:border-solid has-checked:border-ink-muted has-checked:bg-surface-raised has-checked:pl-2 has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus has-disabled:cursor-not-allowed sm:text-sm"
              >
                <input
                  type="checkbox"
                  checked={isOn}
                  disabled={isLastFactorOn(factors, factor)}
                  aria-label={factorLabels[factor]}
                  onChange={() => onToggle(factor)}
                  className="sr-only"
                />
                {isOn ? <CheckIcon /> : null}
                {factorChipLabels[factor]}
              </label>
            )
          })}
        </div>
      </ScrollLane>
    </fieldset>
  )
}
