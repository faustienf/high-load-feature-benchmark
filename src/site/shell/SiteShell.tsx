import type { ReactNode } from 'react'
import { ThemeSwitch } from '../theme/ThemeSwitch.tsx'
import { panelFrames, panelTintAt } from '../ui/panelTint.ts'
import { PlayIcon } from '../ui/icons.tsx'
import { StatusLine } from './StatusLine.tsx'

export type SitePage = 'results' | 'methodology' | 'lab'

const base = import.meta.env.BASE_URL

type PageLink = {
  page: SitePage
  label: string
  href: string
  icon?: ReactNode
}

const links: readonly PageLink[] = [
  { page: 'results', label: 'Results', href: base },
  { page: 'methodology', label: 'Methodology', href: `${base}methodology/` },
  {
    page: 'lab',
    label: 'Run',
    href: `${base}lab/`,
    icon: <PlayIcon className="size-3.5 shrink-0" />,
  },
]

type SiteShellProps = {
  page: SitePage
  toolbar?: ReactNode
  children: ReactNode
}

export function SiteShell({ page, toolbar, children }: SiteShellProps) {
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only rounded-sm bg-canvas text-ink ring-1 ring-line-strong focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        <span className="block px-4 py-3">Skip to content</span>
      </a>
      <header className="border-b border-line-strong bg-canvas text-ink scheme-dark">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 pt-1 page-gutter sm:gap-x-4 sm:py-1">
          <a
            href={base}
            className="flex min-h-11 min-w-0 grow basis-0 items-center gap-2 text-[0.9375rem] font-bold text-balance sm:text-base md:grow-0 md:basis-auto"
          >
            <span aria-hidden="true" className={`size-2.5 shrink-0 ${panelFrames[1].fill}`} />
            <span className="min-w-0">High-Load Feature Benchmark</span>
          </a>
          <div className="ml-auto md:hidden">
            <ThemeSwitch />
          </div>
          <nav aria-label="Pages" className="flex w-full text-sm md:ml-auto md:w-auto">
            {links.map((link, index) => (
              <a
                key={link.page}
                href={link.href}
                aria-current={link.page === page ? 'page' : undefined}
                className="group inline-flex min-h-11 items-center gap-1 px-2.5 text-ink-muted hover:bg-surface-raised hover:text-ink aria-[current=page]:bg-select aria-[current=page]:font-bold aria-[current=page]:text-select-ink"
              >
                <span
                  aria-hidden="true"
                  className={`-mt-2 text-[0.6875rem] leading-4 font-bold group-aria-[current=page]:text-select-ink ${panelFrames[panelTintAt(index)].mark}`}
                >
                  {index + 1}
                </span>
                <span>{link.label}</span>
                {link.icon}
              </a>
            ))}
          </nav>
          <div className="hidden md:block">
            <ThemeSwitch />
          </div>
        </div>
      </header>
      {toolbar}
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-6xl pt-4 page-gutter pb-10 outline-none sm:pt-8 sm:pb-16"
      >
        {children}
      </main>
      <StatusLine isPinned={page !== 'lab'} />
    </div>
  )
}
