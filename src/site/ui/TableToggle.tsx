import { Button } from './Button.tsx'
import { pressedLook } from './choiceLooks.ts'

type TableToggleProps = {
  isTable: boolean
  onToggle: () => void
}

export function TableToggle({ isTable, onToggle }: TableToggleProps) {
  return (
    <Button
      variant="quiet"
      size="compact"
      aria-pressed={isTable}
      onClick={onToggle}
      className={`px-2 text-xs ${pressedLook}`}
    >
      Table
    </Button>
  )
}
