import type { HeadroomBand } from '../../../analysis/headroom.ts'
import { TimedOutIcon } from '../../ui/icons.tsx'
import { SaturatedIcon } from '../../ui/sectionIcons.tsx'
import { bandChipStyle, bandTexts } from './headroomBands.ts'

type BandGlyphProps = {
  band: HeadroomBand
  isTimedOut: boolean
  className?: string
}

export function BandGlyph({ band, isTimedOut, className }: BandGlyphProps) {
  if (isTimedOut) return <TimedOutIcon className={className ?? 'size-3 shrink-0'} />
  return band === 'saturated' ? <SaturatedIcon className={className} /> : null
}

type BandChipProps = {
  band: HeadroomBand
  isTimedOut?: boolean
  text?: 'short' | 'label'
}

export function BandChip({ band, isTimedOut = false, text = 'label' }: BandChipProps) {
  return (
    <span
      className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs font-semibold whitespace-nowrap ring-1 ring-ink/15 ring-inset"
      style={bandChipStyle(band)}
    >
      <BandGlyph band={band} isTimedOut={isTimedOut} />
      {bandTexts[band][text]}
    </span>
  )
}

export function UncertainMark() {
  return (
    <span className="inline-grid h-5 min-w-5 place-items-center rounded-sm px-1 text-xs font-semibold text-ink ring-1 ring-line-strong ring-inset">
      <span aria-hidden="true">≈</span>
      <span className="sr-only">runs span two bands</span>
    </span>
  )
}

export function SingleRunMark() {
  return (
    <span className="inline-grid h-5 place-items-center rounded-sm px-1 text-[0.6875rem] font-medium whitespace-nowrap text-ink ring-1 ring-line-strong ring-inset">
      1 run
    </span>
  )
}
