import { useEffect, useRef } from 'react'
import type { MouseEvent } from 'react'
import { Sheet } from '../ui/Sheet.tsx'
import { resultsSectionLook, sectionOrder } from './resultsSections.ts'
import { revealSection } from './sectionNavigation.ts'

export type SectionsRequest = {
  sectionsOnPage: readonly string[]
}

export default function SectionsDialog({ request }: { request: SectionsRequest }) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [request])

  function goTo(event: MouseEvent<HTMLAnchorElement>, id: string) {
    event.preventDefault()
    dialogRef.current?.close()
    void revealSection(id)
  }

  return (
    <Sheet dialogRef={dialogRef} title="Sections" subtitle="Jump to a part of the results">
      <nav
        aria-label="Sections of the results"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <ol>
          {sectionOrder.map((section) => {
            const isOnPage = request.sectionsOnPage.includes(section.id)
            const look = resultsSectionLook(section.id)
            return (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  aria-disabled={isOnPage ? undefined : true}
                  onClick={(event) => goTo(event, section.id)}
                  className="flex min-h-11 items-start gap-3 px-2 py-1.5 hover:bg-surface-raised aria-disabled:pointer-events-none aria-disabled:opacity-40"
                >
                  <span
                    aria-hidden="true"
                    className={`w-5 shrink-0 text-right text-sm leading-5 font-bold ${look.text}`}
                  >
                    {look.mark}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm leading-5 font-bold">{section.title}</span>
                    <span className="block text-xs leading-5 text-ink-muted">
                      {section.summary}
                    </span>
                  </span>
                </a>
              </li>
            )
          })}
        </ol>
      </nav>
    </Sheet>
  )
}
