import { useRef } from 'react'
import type { MouseEvent } from 'react'
import { Panel } from '../../ui/Panel.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { currentRowLook } from '../../ui/choiceLooks.ts'
import { SectionsIcon } from '../../ui/icons.tsx'
import { ChevronRightIcon } from '../../ui/sectionIcons.tsx'
import type { MethodologySection } from '../methodologySections.ts'
import { methodologyOrder } from '../methodologySections.ts'
import { sectionLookOf } from '../sectionLook.ts'
import { jumpToSection } from './sectionJump.ts'
import { useActiveSection } from './useActiveSection.ts'

const sectionIds = methodologyOrder.map((section) => section.id)

function SectionNumber({ section }: { section: MethodologySection }) {
  const look = sectionLookOf(section)
  return (
    <span
      aria-hidden="true"
      className={`w-[2ch] shrink-0 text-right text-xs font-bold text-ink-muted tabular-nums group-aria-[current=location]/row:text-select-ink`}
    >
      {look.mark}
    </span>
  )
}

export function SectionsSidebar() {
  const activeId = useActiveSection(sectionIds)
  return (
    <nav
      aria-label="On this page"
      className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain pb-4"
    >
      <Panel title="On this page" titleAs="hidden" size="caption" bodyClassName="p-1">
        <ol className="space-y-px">
          {methodologyOrder.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                aria-current={section.id === activeId ? 'location' : undefined}
                className={`group/row flex min-h-8 items-baseline gap-2 px-2 py-1.5 text-sm leading-5 text-ink-muted hover:bg-surface-raised hover:text-ink ${currentRowLook}`}
              >
                <SectionNumber section={section} />
                <span className="min-w-0">{section.title}</span>
              </a>
            </li>
          ))}
        </ol>
      </Panel>
    </nav>
  )
}

export function SectionsBar() {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const activeId = useActiveSection(sectionIds)
  const active = methodologyOrder.find((section) => section.id === activeId)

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
          className="control-frame flex min-h-11 w-full items-center gap-2 fill-inset px-2.5 text-left text-sm hover:bg-surface-raised hover:[--frame-color:var(--color-ink-muted)]"
        >
          <SectionsIcon className="size-4 shrink-0" />
          <span className={`font-bold ${active === undefined ? '' : 'max-sm:sr-only'}`}>
            Sections
          </span>
          {active === undefined ? null : (
            <span className="min-w-0 flex-1 truncate text-ink sm:text-ink-muted">
              <span className="sr-only">, now reading </span>
              <span aria-hidden="true" className="max-sm:hidden">
                ·{' '}
              </span>
              {sectionLookOf(active).mark} {active.title}
            </span>
          )}
          <ChevronRightIcon className="ml-auto size-3.5 shrink-0 rotate-90 text-ink-muted" />
        </button>
      </div>
      <Sheet dialogRef={dialogRef} title="Sections" subtitle="Jump to a part of the methodology">
        <nav
          aria-label="Sections of the methodology"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <ol>
            {methodologyOrder.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  aria-current={section.id === activeId ? 'location' : undefined}
                  onClick={(event) => pick(event, section.id)}
                  className={`group/row flex min-h-11 items-baseline gap-3 px-2 py-1.5 hover:bg-surface-raised ${currentRowLook}`}
                >
                  <SectionNumber section={section} />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold">{section.title}</span>
                    <span className="block text-xs font-normal text-ink-muted group-aria-[current=location]/row:text-select-ink">
                      {section.summary}
                    </span>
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
