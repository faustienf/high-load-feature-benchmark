import { listText } from '../../format/listText.ts'
import type { Palette } from '../../palette/palette.ts'
import type { DetailsColumn } from './internalsData.ts'
import { conditionsGroups } from './runConditions.ts'

type RunConditionsProps = {
  columns: readonly DetailsColumn[]
  palette: Palette
  scale: number
}

function namesOf(technologies: readonly string[], palette: Palette) {
  return listText(technologies.map((technology) => palette.of(technology).label))
}

export function RunConditions({ columns, palette, scale }: RunConditionsProps) {
  const groups = conditionsGroups(columns)
  const [onlyGroup] = groups
  if (groups.length === 1 && onlyGroup !== undefined) {
    return (
      <p className="max-w-prose text-sm text-ink-muted">
        At scale {scale} every library shown ran with {onlyGroup.text}.
      </p>
    )
  }
  return (
    <div className="space-y-1 text-sm text-ink-muted">
      <p>At scale {scale} the libraries ran with:</p>
      <ul className="list-disc space-y-1 pl-5">
        {groups.map((group) => (
          <li key={group.text}>
            <span className="font-medium text-ink">{namesOf(group.technologies, palette)}:</span>{' '}
            {group.text}
          </li>
        ))}
      </ul>
    </div>
  )
}
