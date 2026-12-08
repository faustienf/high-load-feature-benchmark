import { Button } from '../ui/Button.tsx'
import { nameParts, offScaleAction, offScaleWording } from './offScaleNote.ts'
import type { FittedRange } from './outlierRange.ts'

type OffScaleNoteProps = {
  fitted: FittedRange
  highest: string
  showsAll: boolean
  onToggle: () => void
}

function UpCue({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 10 8" aria-hidden="true" className="mr-1 inline-block h-2 w-2.5">
      <path d="M5 .5 9.5 7.5h-9Z" fill={color} />
    </svg>
  )
}

export function OffScaleNote({ fitted, highest, showsAll, onToggle }: OffScaleNoteProps) {
  const styles = fitted.outliers.map(({ style }) => style)
  const wording = offScaleWording(styles.length, highest, showsAll)
  return (
    <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
      <p className="min-w-0">
        {nameParts(styles).map((part, position) =>
          part.style === null ? (
            <span key={`${position}-${part.text}`}>{part.text}</span>
          ) : (
            <span key={part.style.technology} className="whitespace-nowrap text-ink">
              <UpCue color={part.style.color} />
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
