import { maxSeverity } from '../../../analysis/severity.ts'
import type { TechnologyStyle } from '../../palette/palette.ts'
import { ScoreText } from '../../palette/ScoreText.tsx'
import { TimedOutIcon } from '../../ui/icons.tsx'
import { FactorSymbol } from '../heatmap/FactorSymbol.tsx'
import type { AxisLabel, FactorProfile } from './factorProfile.ts'
import {
  axisLabelsOf,
  axisShareOf,
  coverageGroupsOf,
  coverageText,
  profileSummary,
  shareOfValue,
  sideColumnChars,
  timedOutText,
} from './factorProfile.ts'
import type { AxisSide, RadarFrame } from './radarGeometry.ts'
import {
  axisPoint,
  percentPosition,
  radarDotPitch,
  radarFieldPath,
  radarFrameOf,
  radarShapeOf,
  ringPath,
} from './radarGeometry.ts'

const edgeScore = 0

const ringScores = Array.from({ length: maxSeverity }, (_, index) => edgeScore + index)

const areaOpacity = 0.18
const fieldDotShare = 0.24

const tipLooks = {
  top: '-translate-x-1/2 -translate-y-full items-center pb-2 text-center',
  bottom: '-translate-x-1/2 items-center pt-2 text-center',
  right: '-translate-y-1/2 items-start pl-2 text-left',
  left: '-translate-x-full -translate-y-1/2 items-end pr-2 text-right',
} as const satisfies Readonly<Record<AxisSide, string>>

type AxisTipProps = {
  frame: RadarFrame
  label: AxisLabel
  index: number
  count: number
  profile: FactorProfile
}

function AxisTip({ frame, label, index, count, profile }: AxisTipProps) {
  const score = profile.axes[index]?.score ?? null
  return (
    <span
      className={`absolute flex w-max flex-col gap-0.5 ${tipLooks[label.side]}`}
      style={percentPosition(frame, axisPoint(index, count, 1))}
    >
      <span className="text-sm leading-5 text-ink">
        <FactorSymbol factor={label.factor} />
      </span>
      <ScoreText score={score} className="text-sm leading-5" />
    </span>
  )
}

function ProfileNotes({ profile, style }: ProfileRadarProps) {
  const coverageLines = coverageGroupsOf(profile).map(coverageText)
  const timedOut = timedOutText(profile.timedOutScales)
  if (coverageLines.length === 0 && timedOut === null) return null
  return (
    <div aria-hidden="true" className="mt-2 space-y-0.5 text-xs leading-5 text-ink-muted">
      {coverageLines.map((line) => (
        <p key={line} className="flex items-start gap-1.5">
          <span className="flex h-5 shrink-0 items-center">
            <span
              className="size-2.5 rounded-full border-2 forced-color-adjust-none"
              style={{ borderColor: style.color }}
            />
          </span>
          {line}
        </p>
      ))}
      {timedOut === null ? null : (
        <p className="flex items-start gap-1.5">
          <span className="flex h-5 shrink-0 items-center">
            <TimedOutIcon className="size-2.5 text-ink" />
          </span>
          {timedOut}
        </p>
      )}
    </div>
  )
}

type ProfileRadarProps = {
  profile: FactorProfile
  style: TechnologyStyle
}

export function ProfileRadar({ profile, style }: ProfileRadarProps) {
  const count = profile.axes.length
  const frame = radarFrameOf(count)
  const labels = axisLabelsOf(profile.axes.map((axis) => axis.factor))
  const shape = radarShapeOf(profile.axes.map((axis) => axisShareOf(axis.score)))
  const sideChars = sideColumnChars(labels)
  return (
    <div className="min-w-0">
      <div
        role="img"
        aria-label={profileSummary(style.label, profile)}
        className="mx-auto max-w-[22rem] py-13 text-xs"
        style={{ paddingInline: `calc(max(${sideChars}ch, 2.75rem) + 0.875rem)` }}
      >
        <div className="relative">
          <svg
            aria-hidden="true"
            viewBox={frame.viewBox}
            className="block h-auto w-full overflow-visible"
          >
            <path
              d={radarFieldPath(count)}
              fill="none"
              strokeLinecap="round"
              strokeWidth={radarDotPitch * fieldDotShare}
              className="stroke-line-strong/75"
            />
            {ringScores.map((ringScore) => (
              <path
                key={ringScore}
                d={ringPath(count, shareOfValue(ringScore))}
                fill="none"
                strokeLinecap="round"
                strokeWidth={ringScore === edgeScore ? 1 : 1.5}
                strokeDasharray={ringScore === edgeScore ? undefined : '0 4'}
                vectorEffect="non-scaling-stroke"
                className="stroke-line-strong"
              />
            ))}
            {shape.area === '' ? null : (
              <path
                d={shape.area}
                fill={style.color}
                fillOpacity={areaOpacity}
                className="forced-color-adjust-none"
              />
            )}
            {shape.outline === '' ? null : (
              <path
                d={shape.outline}
                fill="none"
                stroke={style.color}
                strokeWidth={1.5}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                className="forced-color-adjust-none"
              />
            )}
          </svg>
          {shape.points.map((point, index) =>
            point === null ? null : (
              <span
                key={profile.axes[index]?.factor ?? index}
                aria-hidden="true"
                className="absolute grid size-2.5 -translate-1/2 place-items-center rounded-full bg-canvas forced-color-adjust-none"
                style={percentPosition(frame, point)}
              >
                {(profile.axes[index]?.coverage ?? null) === null ? (
                  <span className="size-2 rounded-full" style={{ backgroundColor: style.color }} />
                ) : (
                  <span
                    className="size-2.5 rounded-full border-2"
                    style={{ borderColor: style.color }}
                  />
                )}
              </span>
            ),
          )}
          {labels.map((label, index) => (
            <AxisTip
              key={label.factor}
              frame={frame}
              label={label}
              index={index}
              count={count}
              profile={profile}
            />
          ))}
        </div>
      </div>
      <ProfileNotes profile={profile} style={style} />
    </div>
  )
}
