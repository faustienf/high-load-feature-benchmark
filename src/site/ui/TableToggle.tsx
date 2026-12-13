import { Button } from './Button.tsx'
import { pressedLook } from './choiceLooks.ts'

type TableToggleProps = {
  isTable: boolean
  onToggle: () => void
}

export function TableToggle({ isTable, onToggle }: TableToggleProps) {
  return (
    <Button
      size="compact"
      aria-pressed={isTable}
      onClick={onToggle}
      className={`max-sm:px-2 max-sm:text-xs ${pressedLook}`}
    >
      Table
    </Button>
  )
}
