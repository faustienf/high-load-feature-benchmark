import { Button } from './Button.tsx'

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
      className="aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-surface"
    >
      Table
    </Button>
  )
}
