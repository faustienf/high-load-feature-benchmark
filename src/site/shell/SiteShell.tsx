import type { ReactNode } from 'react'
import { ThemeSwitch } from '../theme/ThemeSwitch.tsx'
import { PlayIcon } from '../ui/icons.tsx'

export type SitePage = 'results' | 'methodology' | 'lab'

const base = import.meta.env.BASE_URL

const links: { page: SitePage; label: string; href: string; icon?: ReactNode }[] = [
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
        className="sr-only rounded-lg bg-surface font-medium text-ink ring-1 ring-line-strong focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        <span className="block px-4 py-3">Skip to content</span>
      </a>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 pt-1 page-gutter sm:gap-x-4 sm:py-3">
          <a
            href={base}
            className="min-w-0 grow basis-0 py-1 text-[0.9375rem] font-semibold tracking-tight text-balance sm:grow-0 sm:basis-auto sm:text-base"
          >
            High-Load Feature Benchmark
          </a>
          <div className="ml-auto sm:hidden">
            <ThemeSwitch />
          </div>
          <nav aria-label="Pages" className="-ml-3 flex w-full gap-1 text-sm sm:ml-auto sm:w-auto">
            {links.map((link) => (
              <a
                key={link.page}
                href={link.href}
                aria-current={link.page === page ? 'page' : undefined}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-ink-muted hover:text-ink aria-[current=page]:bg-surface-raised aria-[current=page]:font-medium aria-[current=page]:text-ink"
              >
                {link.label}
                {link.icon}
              </a>
            ))}
          </nav>
          <div className="hidden sm:block">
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
    </div>
  )
}
