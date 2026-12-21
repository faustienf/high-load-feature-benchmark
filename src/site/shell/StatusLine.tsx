import { authorLinks, authorName } from './projectLinks.ts'

export function StatusLine({ isPinned }: { isPinned: boolean }) {
  return (
    <footer
      data-status-line={isPinned ? 'pinned' : 'inline'}
      className={`z-20 bg-surface-raised pb-[env(safe-area-inset-bottom)] text-xs leading-6 text-ink scheme-dark ${isPinned ? 'sticky bottom-0' : ''}`}
    >
      <div className="mx-auto flex h-6 max-w-6xl items-stretch page-gutter">
        <p className="flex min-w-0 items-center gap-2 pr-2">
          <span aria-hidden="true" className="shrink-0 font-bold text-accent">
            &gt;_
          </span>
          <span className="min-w-0 truncate">
            <span className="hidden text-ink-muted sm:inline">by </span>
            <span className="font-bold text-tint-1">{authorName}</span>
          </span>
        </p>
        <nav aria-label="Author" className="ml-auto flex shrink-0 border-l border-line-strong">
          {authorLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-label={link.name}
              className="inline-flex min-w-6 items-center justify-center px-2 text-accent hover:bg-canvas hover:underline"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  )
}
