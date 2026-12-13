import { listText } from '../../format/listText.ts'
import { severityText } from '../../format/severityText.ts'
import { heatChipFor } from '../../palette/heat.ts'
import { lowerCaseFactor } from './factorText.ts'
import { emptyPipLook, scoredPipLook, unreadPipLook } from './factorPipLooks.ts'
import type { FactorPip } from './heatmapLook.ts'

function pipLookOf(pip: FactorPip) {
  switch (pip.state) {
    case 'scored':
      return scoredPipLook
    case 'unread':
      return unreadPipLook
    case 'off':
    case 'unjudged':
      return emptyPipLook
  }
}

function pipText(pip: FactorPip) {
  const name = lowerCaseFactor(pip.factor)
  switch (pip.state) {
    case 'scored':
      return `${name} ${severityText(pip.severity)}`
    case 'unread':
      return `${name} not timed`
    case 'unjudged':
      return `${name} not scored`
    case 'off':
      return `${name} off`
  }
}

export function FactorPips({ pips }: { pips: readonly FactorPip[] }) {
  if (pips.length === 0) return null
  return (
    <span className="inline-flex shrink-0">
      <span aria-hidden="true" className="flex gap-0.5">
        {pips.map((pip) => (
          <span
            key={pip.factor}
            className={pipLookOf(pip)}
            style={
              pip.state === 'scored'
                ? { backgroundColor: heatChipFor(severityText(pip.severity)).backgroundColor }
                : undefined
            }
          />
        ))}
      </span>
      <span className="sr-only">, by factor: {listText(pips.map(pipText))}</span>
    </span>
  )
}
