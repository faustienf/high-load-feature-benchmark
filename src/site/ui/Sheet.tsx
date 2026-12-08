import { useId } from 'react'
import type { MouseEvent, ReactNode, RefObject } from 'react'
import { Button } from './Button.tsx'
import { CloseIcon } from './icons.tsx'

type SheetProps = {
  dialogRef: RefObject<HTMLDialogElement | null>
  title: string
  subtitle?: ReactNode
  footer?: ReactNode
  children: ReactNode
}

function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
  if (event.target === event.currentTarget) event.currentTarget.close()
}

export function Sheet({ dialogRef, title, subtitle, footer, children }: SheetProps) {
  const titleId = useId()
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClick={closeOnBackdrop}
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-2xl border border-line bg-surface p-0 text-ink backdrop:bg-scrim sm:m-auto sm:max-w-md sm:rounded-xl"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center gap-3 border-b border-line py-2 pr-2 pl-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-semibold">
              {title}
            </h2>
            {subtitle === undefined ? null : <p className="text-sm text-ink-muted">{subtitle}</p>}
          </div>
          <Button
            variant="quiet"
            aria-label="Close"
            onClick={() => dialogRef.current?.close()}
            className="w-11 px-0"
          >
            <CloseIcon className="size-5" />
          </Button>
        </div>
        {children}
        {footer === undefined ? null : (
          <div className="border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  )
}
