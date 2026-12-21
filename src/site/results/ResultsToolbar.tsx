import type { ReactNode } from 'react'
import type { Palette } from '../palette/palette.ts'
import type { TechnologyFilter, TechnologySelection } from '../state/technologyFilter.ts'
import { FilterSheet } from './FilterSheet.tsx'
import { SectionsSheet } from './SectionsSheet.tsx'
import { TechnologyChips } from './TechnologyChips.tsx'

type ToolbarFrameProps = {
  isPhoneHidden?: boolean
  children: ReactNode
}

export function ToolbarFrame({ isPhoneHidden = false, children }: ToolbarFrameProps) {
  return (
    <div
      role="region"
      aria-label="Page tools"
      className={`sticky top-0 z-20 border-b border-line-strong bg-surface ${isPhoneHidden ? 'hidden md:block' : ''}`}
    >
      <div className="mx-auto flex max-w-6xl items-center gap-2 py-0.5 page-gutter sm:gap-3">
        {children}
      </div>
    </div>
  )
}

type ResultsToolsProps = {
  palette: Palette
  filter: TechnologyFilter
  visible: TechnologySelection
}

export function ResultsTools({ palette, filter, visible }: ResultsToolsProps) {
  return (
    <>
      <SectionsSheet />
      <TechnologyChips palette={palette} visible={visible} onToggle={filter.toggle} />
      <FilterSheet palette={palette} visible={visible} filter={filter} />
    </>
  )
}
