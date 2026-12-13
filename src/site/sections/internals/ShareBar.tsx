import { Meter } from '../../ui/Meter.tsx'

type ShareBarProps = {
  share: number | null
  color: string
  className: string
  track?: string
  showsAnyValue?: boolean
}

export function ShareBar({ share, color, className, track, showsAnyValue }: ShareBarProps) {
  if (share === null) return <span aria-hidden="true" className={`block hatched ${className}`} />
  return (
    <Meter
      share={share}
      fill={color}
      track={track}
      showsAnyValue={showsAnyValue}
      className={className}
    />
  )
}
