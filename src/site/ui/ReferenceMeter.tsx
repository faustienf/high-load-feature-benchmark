import { Meter } from './Meter.tsx'
import { meterTickStyle } from './meterStyle.ts'

type ReferenceMeterProps = {
  share: number
  referenceShare: number
  fill: string
  className: string
  isOnPlate?: boolean
}

export function ReferenceMeter({
  share,
  referenceShare,
  fill,
  className,
  isOnPlate = false,
}: ReferenceMeterProps) {
  return (
    <Meter share={share} referenceShare={referenceShare} fill={fill} className={className}>
      <span
        className={`absolute -inset-y-1 meter-tick w-0.5 -translate-x-1/2 bg-ink ring-2 ${isOnPlate ? 'ring-chart-surface' : 'ring-surface'}`}
        style={meterTickStyle(referenceShare)}
      />
    </Meter>
  )
}
