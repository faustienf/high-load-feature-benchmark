import { barHeightLook, dotScaleLook, dotShareStyle, drawnLook, tickLook } from './dotLooks.ts'

const keepsDotPastTickLook = '[--dot-kept:var(--dot-pitch)]'

const keepsGapBeforeTickLook = '[--dot-short:var(--dot-pitch)]'

function differenceLookOf(share: number, referenceShare: number) {
  if (share > referenceShare) return keepsDotPastTickLook
  return share < referenceShare ? keepsGapBeforeTickLook : ''
}

type DotReferenceBarProps = {
  share: number
  referenceShare: number
  color: string
}

export function DotReferenceBar({ share, referenceShare, color }: DotReferenceBarProps) {
  const isOver = share > referenceShare
  return (
    <span
      aria-hidden="true"
      className={`relative block dot-width ${dotScaleLook} ${barHeightLook} ${drawnLook} ${differenceLookOf(share, referenceShare)}`}
      style={dotShareStyle(referenceShare, share)}
    >
      <span className="absolute inset-0 dot-field" />
      <span className="absolute inset-0 dot-grid">
        {share > 0 ? <span className="absolute inset-y-0 dot-below bg-part-3" /> : null}
        {isOver ? (
          <span className="absolute inset-y-0 dot-above" style={{ backgroundColor: color }} />
        ) : null}
      </span>
      <span className={tickLook} />
    </span>
  )
}
