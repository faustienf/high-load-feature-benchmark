import { Marker } from './Marker.tsx'
import { technologyStyle } from './palette.ts'

export function LibraryName({ technology }: { technology: string }) {
  const style = technologyStyle(technology)
  return (
    <span className="inline-flex items-baseline gap-1.5 self-start whitespace-nowrap">
      <Marker slot={style} className="size-3 shrink-0 self-center" />
      <span className="font-medium">{style.label}</span>
    </span>
  )
}
