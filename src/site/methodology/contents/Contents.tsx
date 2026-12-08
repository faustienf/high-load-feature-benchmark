import { useRef } from 'react'
import type { MouseEvent } from 'react'
import { Sheet } from '../../ui/Sheet.tsx'
import { SectionsIcon } from '../../ui/icons.tsx'
import { ChevronRightIcon } from '../../ui/sectionIcons.tsx'
import { methodologyOrder } from '../methodologySections.ts'
import { jumpToSection } from './sectionJump.ts'
import { useActiveSection } from './useActiveSection.ts'

const sectionIds = methodologyOrder.map((section) => section.id)

function SectionNumber({ index }: { index: number }) {
  return (
    <span aria-hidden="true" className="w-5 shrink-0 font-mono text-xs text-ink-muted">
      {String(index + 1).padStart(2, '0')}
    </span>
  )
}

export function ContentsSidebar() {
  const activeId = useActiveSection(sectionIds)
  return (
    <nav
      aria-label="On this page"
      className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain pb-4"
    >
      <p className="mb-2 px-3 text-xs font-semibold tracking-wide text-ink-muted uppercase">
        On this page
      </p>
      <ol className="space-y-0.5 border-l border-line">
        {methodologyOrder.map((section, index) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              aria-current={section.id === activeId ? 'location' : undefined}
              className="relative -ml-px flex min-h-8 items-baseline gap-2 border-l-2 border-transparent py-1.5 pr-2 pl-3 text-sm leading-5 text-ink-muted hover:text-ink aria-[current=location]:border-accent aria-[current=location]:font-medium aria-[current=location]:text-ink"
            >
              <SectionNumber index={index} />
              <span className="min-w-0">{section.title}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

export function ContentsBar() {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const activeId = useActiveSection(sectionIds)
  const activeIndex = methodologyOrder.findIndex((section) => section.id === activeId)
  const active = methodologyOrder[activeIndex]

  function pick(event: MouseEvent<HTMLAnchorElement>, id: string) {
    event.preventDefault()
    dialogRef.current?.close()
    requestAnimationFrame(() => jumpToSection(id))
  }

  return (
    <div
      role="region"
      aria-label="Page tools"
      className="sticky top-0 z-20 border-b border-line bg-surface lg:hidden"
    >
      <div className="mx-auto max-w-6xl py-0.5 page-gutter">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => dialogRef.current?.showModal()}
          className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-surface-raised"
        >
          <SectionsIcon className="size-4 shrink-0" />
          <span className="font-medium">Contents</span>
          {active === undefined ? null : (
            <span className="min-w-0 flex-1 truncate text-ink-muted">
              <span className="sr-only">, now reading </span>
              <span aria-hidden="true">· </span>
              {activeIndex + 1}. {active.title}
            </span>
          )}
          <ChevronRightIcon className="ml-auto size-3.5 shrink-0 rotate-90 text-ink-muted" />
        </button>
      </div>
      <Sheet dialogRef={dialogRef} title="Contents" subtitle="Jump to a part of the method">
        <nav
          aria-label="Sections of the method"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <ol>
            {methodologyOrder.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  aria-current={section.id === activeId ? 'location' : undefined}
                  onClick={(event) => pick(event, section.id)}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-surface-raised aria-[current=location]:bg-surface-raised"
                >
                  <SectionNumber index={index} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{section.title}</span>
                    <span className="block text-xs text-ink-muted">{section.summary}</span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </Sheet>
    </div>
  )
}
