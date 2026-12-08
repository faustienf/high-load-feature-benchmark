import type { CSSProperties, KeyboardEvent, MouseEvent } from 'react'
import { maxSeverity } from '../../../analysis/severity.ts'
import type { ScoreCell } from '../../../analysis/scoreboard.ts'
import { heatChipAt, heatFill } from '../../palette/heat.ts'
import { clampIndex } from '../../ui/clampIndex.ts'
import { TimedOutIcon } from '../../ui/icons.tsx'
import { useScrubGesture } from '../../ui/useScrubGesture.ts'
import type { BlockAddress } from './heatmapRequest.ts'
import { isSameBlock } from './heatmapSelection.ts'
import type { BlockFaceLook } from './heatmapLook.ts'
import { blockDomId, blockFaceOf } from './heatmapLook.ts'

function LoadLevel({ level, delayMs }: Pick<BlockFaceLook, 'level' | 'delayMs'>) {
  const style = { '--level': level, transitionDelay: `${delayMs}ms` } as CSSProperties
  return (
    <span
      className="absolute inset-0 translate-y-[calc((1-var(--level))*100%)] border-t-2 border-ink shadow-[0_-1px_0_var(--color-surface),inset_0_1px_0_var(--color-surface)] motion-safe:transition-[translate] motion-safe:duration-500 motion-safe:ease-out motion-safe:starting:translate-y-full"
      style={style}
    />
  )
}

export function BlockFace({ look, severity, level, delayMs }: BlockFaceLook) {
  if (look === 'timedOut') {
    return (
      <span className="absolute inset-0 grid place-items-center" style={heatChipAt(maxSeverity)}>
        <TimedOutIcon />
      </span>
    )
  }
  if (look === 'empty') {
    return (
      <span className="absolute inset-0 rounded-[inherit] hatched ring-1 ring-line ring-inset" />
    )
  }
  const shown = severity ?? 0
  return (
    <span
      className="absolute inset-0 motion-safe:transition-colors motion-safe:duration-500"
      style={{ backgroundColor: heatFill(shown), transitionDelay: `${delayMs}ms` }}
    >
      {look === 'level' ? <LoadLevel level={level} delayMs={delayMs} /> : null}
    </span>
  )
}

export type StripPick = (address: BlockAddress) => void

type BlockStripProps = {
  idPrefix: string
  technology: string
  scale: number
  stripLabel: string
  cell: ScoreCell | null
  blockCount: number
  selected: BlockAddress | null
  showsLoad: boolean
  labelOf: (blockIndex: number) => string
  onPick: StripPick
  onDragChange: (isDragging: boolean) => void
  onStepKey: (event: KeyboardEvent<HTMLButtonElement>, from: BlockAddress) => void
}

export function BlockStrip({
  idPrefix,
  technology,
  scale,
  stripLabel,
  cell,
  blockCount,
  selected,
  showsLoad,
  labelOf,
  onPick,
  onDragChange,
  onStepKey,
}: BlockStripProps) {
  const addresses = Array.from({ length: blockCount }, (_, blockIndex) => ({
    technology,
    scale,
    blockIndex,
  }))

  function pickAt(event: MouseEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    if (bounds.width === 0) return
    const share = (event.clientX - bounds.left) / bounds.width
    const blockIndex = clampIndex(Math.floor(share * blockCount), blockCount)
    const address = { technology, scale, blockIndex }
    if (!isSameBlock(selected, address)) onPick(address)
  }

  const scrubHandlers = useScrubGesture<HTMLDivElement>({
    onScrub: pickAt,
    onScrubbingChange: onDragChange,
    mouseScrubsOnPress: true,
    capturesPointer: true,
  })

  return (
    <div
      role="group"
      aria-label={stripLabel}
      className="grid touch-pan-y gap-0.5 select-none"
      style={{ gridTemplateColumns: `repeat(${blockCount}, minmax(0, 1fr))` }}
      onClick={(event) => {
        if (event.target === event.currentTarget) pickAt(event)
      }}
      {...scrubHandlers}
    >
      {addresses.map((address) => {
        const isSelected = isSameBlock(selected, address)
        return (
          <button
            key={address.blockIndex}
            id={blockDomId(idPrefix, address)}
            type="button"
            tabIndex={isSelected ? 0 : -1}
            aria-pressed={isSelected}
            aria-label={labelOf(address.blockIndex)}
            onClick={() => {
              if (!isSelected) onPick(address)
            }}
            onKeyDown={(event) => onStepKey(event, address)}
            className="relative h-8 min-w-0 cursor-pointer overflow-hidden rounded-[3px] aria-pressed:z-1 aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-1 aria-pressed:ring-offset-surface"
          >
            <BlockFace {...blockFaceOf(cell, address.blockIndex, showsLoad)} />
          </button>
        )
      })}
    </div>
  )
}
