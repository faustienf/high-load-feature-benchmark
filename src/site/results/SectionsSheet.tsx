import { lazy, Suspense, useState } from 'react'
import { Button } from '../ui/Button.tsx'
import { SectionsIcon } from '../ui/icons.tsx'
import { LoadBoundary } from '../ui/LoadBoundary.tsx'
import type { SectionsRequest } from './SectionsDialog.tsx'
import { sectionOrder } from './resultsSections.ts'

const SectionsDialog = lazy(() => import('./SectionsDialog.tsx'))

function sectionsOnPage() {
  return sectionOrder.flatMap((section) =>
    document.getElementById(section.id) === null ? [] : [section.id],
  )
}

export function SectionsSheet() {
  const [request, setRequest] = useState<SectionsRequest | null>(null)
  return (
    <>
      <Button
        aria-haspopup="dialog"
        aria-label="Sections"
        onClick={() => setRequest({ sectionsOnPage: sectionsOnPage() })}
        className="-ml-[3px] min-w-11 px-3"
      >
        <SectionsIcon />
        <span className="hidden lg:inline">Sections</span>
      </Button>
      {request === null ? null : (
        <LoadBoundary fallback={null}>
          <Suspense fallback={null}>
            <SectionsDialog request={request} />
          </Suspense>
        </LoadBoundary>
      )}
    </>
  )
}
