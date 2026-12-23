import { barHeightLook, dotScaleLook, dotShareStyle, drawnLook } from './dotLooks.ts'

const rowHeightLooks = {
  one: 'h-(--dot-pitch)',
  two: barHeightLook,
}

type DotBarProps = {
  share: number | null
  color: string
  rows?: keyof typeof rowHeightLooks
}

export function DotBar({ share, color, rows = 'two' }: DotBarProps) {
  const heightLook = rowHeightLooks[rows]
  if (share === null) {
    return <span aria-hidden="true" className={`block hatched ${dotScaleLook} ${heightLook}`} />
  }
  return (
    <span
      aria-hidden="true"
      className={`relative block dot-width ${dotScaleLook} ${heightLook} ${drawnLook}`}
    >
      <span className="absolute inset-0 dot-field" />
      {share > 0 ? (
        <span className="absolute inset-0 dot-grid">
          <span
            className="absolute inset-y-0 dot-span"
            style={{ ...dotShareStyle(0, share), backgroundColor: color }}
          />
        </span>
      ) : null}
    </span>
  )
}
