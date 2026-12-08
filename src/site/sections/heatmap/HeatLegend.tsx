import { HeatScaleKey } from '../../palette/HeatScaleKey.tsx'
import { BlockFace } from './BlockStrip.tsx'
import type { BlockLook } from './heatmapLook.ts'

const sampleLevel = 0.6

const sampleSeverity = 1

function Swatch({ look }: { look: Exclude<BlockLook, 'solid'> }) {
  return (
    <span aria-hidden="true" className="relative h-5 w-4 shrink-0 overflow-hidden rounded-[3px]">
      <BlockFace look={look} severity={sampleSeverity} level={sampleLevel} delayMs={0} />
    </span>
  )
}

export function HeatLegend({ showsLoad }: { showsLoad: boolean }) {
  return (
    <ul
      aria-label="Legend"
      className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted"
    >
      <li>
        <HeatScaleKey />
      </li>
      {showsLoad ? (
        <li className="inline-flex items-center gap-1.5">
          <Swatch look="level" />
          Line height = main-thread load
        </li>
      ) : null}
      <li className="inline-flex items-center gap-1.5">
        <Swatch look="empty" />
        No data
      </li>
      <li className="inline-flex items-center gap-1.5">
        <Swatch look="timedOut" />
        Timed out
      </li>
    </ul>
  )
}
