import { useId } from 'react'
import type { MouseEvent, ReactNode, RefObject } from 'react'
import { Button } from './Button.tsx'
import { CloseIcon } from './icons.tsx'
import { Panel } from './Panel.tsx'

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
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none border-0 bg-canvas p-1 text-ink backdrop:bg-scrim sm:m-auto sm:max-w-md sm:p-2"
    >
      <Panel
        title={title}
        titleId={titleId}
        look="frame"
        actions={
          <Button
            variant="quiet"
            aria-label="Close"
            onClick={() => dialogRef.current?.close()}
            className="w-11 px-0"
          >
            <CloseIcon className="size-5" />
          </Button>
        }
        className="max-h-[calc(85dvh-0.5rem)] sm:max-h-[calc(85dvh-1rem)]"
        bodyClassName="flex min-h-0 flex-col p-0"
      >
        {subtitle === undefined ? null : (
          <p className="px-4 pt-2 text-sm text-ink-muted">{subtitle}</p>
        )}
        {children}
        {footer === undefined ? null : (
          <div className="border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </Panel>
    </dialog>
  )
}
