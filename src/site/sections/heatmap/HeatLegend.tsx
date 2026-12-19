import { HeatScaleKey } from '../../palette/HeatScaleKey.tsx'
import { BlockFace } from './BlockStrip.tsx'
import { emptyPipLook, samplePipLook, unreadPipLook } from './factorPipLooks.ts'
import { FactorSymbol } from './FactorSymbol.tsx'
import { factorLabels } from './factorText.ts'
import type { BlockLook, LegendNeeds } from './heatmapLook.ts'
import { shownFactors } from '../../data/factorOrder.ts'

const sampleSeverity = 1

const swatchRowCount = 5

function Swatch({ look }: { look: Exclude<BlockLook, 'solid'> }) {
  return (
    <span aria-hidden="true" className="relative h-5 w-4 shrink-0 overflow-hidden">
      <BlockFace look={look} severity={sampleSeverity} rowCount={swatchRowCount} />
    </span>
  )
}

export function HeatLegend({ hasEmpty, hasTimedOut, hasUnread, hasOff }: LegendNeeds) {
  return (
    <ul
      aria-label="Legend"
      className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted"
    >
      <li>
        <HeatScaleKey />
      </li>
      {hasEmpty ? (
        <li className="inline-flex items-center gap-1.5">
          <Swatch look="empty" />
          No data
        </li>
      ) : null}
      {hasTimedOut ? (
        <li className="inline-flex items-center gap-1.5">
          <Swatch look="timedOut" />
          Timed out
        </li>
      ) : null}
      <li className="flex basis-full flex-wrap items-center gap-x-3 gap-y-1">
        <span>One square per factor:</span>
        {shownFactors.map((factor) => (
          <span key={factor} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={samplePipLook} />
            <span aria-hidden="true" className="text-ink">
              <FactorSymbol factor={factor} />
            </span>
            <span className="sr-only">{factorLabels[factor]}</span>
          </span>
        ))}
        {hasUnread ? (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={unreadPipLook} />
            not timed: its events were lost
          </span>
        ) : null}
        {hasOff ? (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={emptyPipLook} />
            off in Color by
          </span>
        ) : null}
      </li>
    </ul>
  )
}
