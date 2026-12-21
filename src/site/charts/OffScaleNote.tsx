import { Marker } from '../palette/Marker.tsx'
import { Button } from '../ui/Button.tsx'
import { nameParts, offScaleAction, offScaleWording } from './offScaleNote.ts'
import type { FittedRange } from './outlierRange.ts'

type OffScaleNoteProps = {
  fitted: FittedRange
  highest: string
  showsAll: boolean
  onToggle: () => void
}

function UpCue() {
  return (
    <svg
      viewBox="0 0 10 8"
      aria-hidden="true"
      className="mr-1.5 inline-block h-2 w-2.5 align-baseline text-ink-muted"
    >
      <path d="M1 7 5 2.5 9 7" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

export function OffScaleNote({ fitted, highest, showsAll, onToggle }: OffScaleNoteProps) {
  const styles = fitted.outliers.map(({ style }) => style)
  const wording = offScaleWording(styles.length, highest, showsAll)
  return (
    <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
      <p className="min-w-0">
        <UpCue />
        {nameParts(styles).map((part, position) =>
          part.style === null ? (
            <span key={`${position}-${part.text}`}>{part.text}</span>
          ) : (
            <span
              key={part.style.technology}
              className="inline-flex items-baseline gap-1.5 whitespace-nowrap text-ink"
            >
              <Marker slot={part.style} className="size-3 shrink-0 self-center" />
              {part.text}
            </span>
          ),
        )}
        {wording.lead}
        <span className="hidden sm:inline">{wording.wideOnly}</span>
      </p>
      <Button size="inline" onClick={onToggle}>
        {offScaleAction(showsAll)}
      </Button>
    </div>
  )
}
