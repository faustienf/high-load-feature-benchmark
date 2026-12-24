import type { KeyboardEvent, MouseEvent } from 'react'
import { maxSeverity } from '../../../analysis/severity.ts'
import type { ScoreCell } from '../../../analysis/scoreboard.ts'
import { heatBarStyle, heatChipAt, heatFieldStyle, heatMarkVar } from '../../palette/heat.ts'
import { clampIndex } from '../../ui/clampIndex.ts'
import { TimedOutIcon } from '../../ui/icons.tsx'
import { useScrubGesture } from '../../ui/useScrubGesture.ts'
import type { BlockAddress } from './heatmapRequest.ts'
import { isSameBlock } from './heatmapSelection.ts'
import type { BlockFaceLook } from './heatmapLook.ts'
import { blockDomId, blockFaceOf, stripRowCount } from './heatmapLook.ts'

const faceRings = {
  selected: 'ring-2 ring-ink ring-offset-1 ring-offset-canvas',
  pickable:
    'group-hover/block:ring-1 group-hover/block:ring-ink-muted group-hover/block:ring-offset-1 group-hover/block:ring-offset-canvas',
  none: '',
} as const

type BlockFaceProps = BlockFaceLook & {
  rowCount: number
  ring?: keyof typeof faceRings
}

function BlockFill({ look, severity, rowCount }: BlockFaceProps) {
  if (look === 'timedOut') {
    return (
      <span
        className="absolute inset-0 grid place-items-center"
        style={{ ...heatChipAt(maxSeverity), backgroundColor: heatMarkVar(maxSeverity) }}
      >
        <TimedOutIcon />
      </span>
    )
  }
  if (look === 'empty') {
    return <span className="absolute inset-0 hatched ring-1 ring-line ring-inset" />
  }
  return (
    <span className="absolute inset-0 dot-grid" style={heatFieldStyle}>
      <span className="absolute inset-x-0 bottom-0" style={heatBarStyle(severity ?? 0, rowCount)} />
    </span>
  )
}

export function BlockFace({ ring = 'none', ...fill }: BlockFaceProps) {
  return (
    <span className="absolute inset-0 flex justify-center">
      <span
        className={`relative h-full dot-width bg-canvas forced-color-adjust-none group-focus-visible/block:outline-2 group-focus-visible/block:outline-offset-4 group-focus-visible/block:outline-focus ${faceRings[ring]}`}
      >
        <BlockFill {...fill} />
      </span>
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
      className="grid touch-pan-y gap-1 select-none lg:gap-0.5"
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
            className="group/block relative h-10 min-w-0 cursor-pointer outline-none aria-pressed:z-1"
          >
            <BlockFace
              {...blockFaceOf(cell, address.blockIndex)}
              rowCount={stripRowCount}
              ring={isSelected ? 'selected' : 'pickable'}
            />
          </button>
        )
      })}
    </div>
  )
}
