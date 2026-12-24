import { lazy, Suspense, useState } from 'react'
import type { Palette } from '../palette/palette.ts'
import type { TechnologyFilter, TechnologySelection } from '../state/technologyFilter.ts'
import { Button } from '../ui/Button.tsx'
import { FilterIcon } from '../ui/icons.tsx'
import { LoadBoundary } from '../ui/LoadBoundary.tsx'

const FilterDialog = lazy(() => import('./FilterDialog.tsx'))

type FilterSheetProps = {
  palette: Palette
  visible: TechnologySelection
  filter: TechnologyFilter
}

export function FilterSheet({ palette, visible, filter }: FilterSheetProps) {
  const [openCount, setOpenCount] = useState(0)
  const total = palette.styles.length
  const isPartial = visible.length < total
  const shownText = `${visible.length} of ${total} shown`
  const countText = `${visible.length}/${total}`
  const visibleLabel = isPartial ? `Filter ${countText}` : 'Filter'

  return (
    <>
      <Button
        aria-haspopup="dialog"
        aria-label={`${visibleLabel} libraries, ${shownText}`}
        onClick={() => setOpenCount(openCount + 1)}
        className="min-w-11 flex-1 px-3 sm:flex-none"
      >
        <FilterIcon />
        <span className="max-[22rem]:hidden sm:max-lg:hidden">Filter</span>
        {isPartial ? (
          <>
            {' '}
            <span className="text-ink-muted">{countText}</span>
          </>
        ) : (
          <span className="hidden text-ink-muted md:inline lg:hidden">{total}</span>
        )}
      </Button>
      {openCount === 0 ? null : (
        <LoadBoundary fallback={null}>
          <Suspense fallback={null}>
            <FilterDialog
              palette={palette}
              visible={visible}
              filter={filter}
              shownText={shownText}
              openCount={openCount}
            />
          </Suspense>
        </LoadBoundary>
      )}
    </>
  )
}
