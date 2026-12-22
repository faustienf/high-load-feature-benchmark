import { Meter } from './Meter.tsx'
import { meterStyle, meterTickStyle, valueFill } from './meterStyle.ts'

const referenceFill = 'var(--color-part-3)'

type ReferenceMeterProps = {
  share: number
  referenceShare: number
  fill?: string
  className: string
  isOnPlate?: boolean
}

export function ReferenceMeter({
  share,
  referenceShare,
  fill = valueFill,
  className,
  isOnPlate = false,
}: ReferenceMeterProps) {
  return (
    <Meter share={share} referenceShare={referenceShare} fill={fill} className={className}>
      <span
        className="absolute inset-0 meter-blocks"
        style={meterStyle({
          share: Math.min(share, referenceShare),
          referenceShare,
          fill: referenceFill,
          track: 'transparent',
        })}
      />
      <span
        className={`absolute -inset-y-1 meter-tick w-0.5 -translate-x-1/2 bg-ink ring-2 ${isOnPlate ? 'ring-chart-surface' : 'ring-surface'}`}
        style={meterTickStyle(referenceShare)}
      />
    </Meter>
  )
}
