import type { CSSProperties } from 'react'
import { sharePercentText } from '../../ui/meterStyle.ts'
import type { SampleGrowth, StripCell, StripGuide, StripLabel } from './dotStrip.ts'
import type { StripMark, StripPath } from './dotStrip.ts'
import { sampleStripPathOf, stripLabelsOf, stripPathOf } from './dotStrip.ts'
import { stripLabelFontSize, stripLabelLefts } from './stripLabels.ts'

const dotScaleLook = '[--dot-pitch:0.3125rem] [--dot-size:0.25rem]'

const squareSizeLook = 'size-[calc(3*var(--dot-pitch))]'

const hollowLook = 'border-[length:var(--dot-pitch)]'

const drawnLook = 'forced-color-adjust-none'

const guideDotsLook = `w-(--dot-pitch) dot-field opacity-60 [--dot-field-color:var(--color-ink-muted)] ${drawnLook}`

function dotShareStyle(share: number, endShare = share): CSSProperties {
  const variables: Record<string, string> = {
    '--dot-share': sharePercentText(share),
    '--dot-end': sharePercentText(endShare),
  }
  return variables
}

function PathMark({ mark, color }: { mark: StripMark; color: string }) {
  const { share, isLast, isLost } = mark
  const style = dotShareStyle(share)
  if (isLost) {
    return (
      <span
        className={`absolute top-0 dot-square bg-surface ${squareSizeLook} ${hollowLook}`}
        style={{ ...style, borderColor: color }}
      />
    )
  }
  return (
    <span
      className={`absolute top-0 ${isLast ? `dot-square ${squareSizeLook}` : 'dot-column h-full w-(--dot-pitch)'}`}
      style={{ ...style, backgroundColor: color }}
    />
  )
}

function PathDots({ path, color }: { path: StripPath; color: string }) {
  return (
    <span className={`relative block h-[calc(3*var(--dot-pitch))] dot-grid ${drawnLook}`}>
      <span
        className="absolute top-(--dot-pitch) dot-span h-(--dot-pitch)"
        style={{ ...dotShareStyle(path.lowestShare, path.highestShare), backgroundColor: color }}
      />
      {path.marks.map((mark) => (
        <PathMark key={mark.point} mark={mark} color={color} />
      ))}
    </span>
  )
}

function StripGuides({ guides }: { guides: readonly StripGuide[] }) {
  return guides.map(({ share }) => (
    <span
      key={share}
      className={`absolute inset-y-0 dot-column ${guideDotsLook}`}
      style={dotShareStyle(share)}
    />
  ))
}

function labelStyle(left: string | undefined, text: string): CSSProperties {
  const variables: Record<string, string> = {
    '--label-left': left ?? '0px',
    '--label-width': `${text.length}ch`,
  }
  return variables
}

function PathLabels({ labels }: { labels: readonly StripLabel[] }) {
  const sizes = labels.map(({ share, text }) => ({ share, ch: text.length }))
  const lefts = stripLabelLefts(sizes)
  return (
    <span className="absolute inset-0 leading-5" style={{ fontSize: stripLabelFontSize(sizes) }}>
      {labels.map(({ point, text, look }, index) => (
        <span key={point} style={labelStyle(lefts[index], text)}>
          <span className="absolute -top-0.5 -bottom-0.75 dot-cover bg-surface" />
          <span className={`absolute top-0 left-(--label-left) whitespace-nowrap ${look}`}>
            {text}
          </span>
        </span>
      ))}
    </span>
  )
}

type DotStripProps = {
  cells: readonly StripCell[]
  guides: readonly StripGuide[]
  color: string
}

export function DotStrip({ cells, guides, color }: DotStripProps) {
  const path = stripPathOf(cells)
  const labels = stripLabelsOf(cells)
  return (
    <span
      aria-hidden="true"
      className={`relative block dot-width min-w-0 lg:py-1.25 ${dotScaleLook}`}
    >
      <StripGuides guides={guides} />
      <span className="relative block h-[calc(5*var(--dot-pitch))] py-(--dot-pitch)">
        <span className={`absolute inset-0 dot-field opacity-75 ${drawnLook}`} />
        {path === null ? null : <PathDots path={path} color={color} />}
      </span>
      {labels.length === 0 ? null : (
        <span className="@container relative mt-0.5 mb-0.75 block h-5">
          <PathLabels labels={labels} />
        </span>
      )}
    </span>
  )
}

export type StripRulerProps = {
  startText: string
  guides: readonly StripGuide[]
  speech?: string
}

export function StripRuler({ startText, guides, speech }: StripRulerProps) {
  return (
    <span className={`relative block h-10 dot-width leading-4 ${dotScaleLook}`}>
      <span aria-hidden="true">
        <span className="absolute bottom-2 left-0">{startText}</span>
        {guides.map(({ share, lines }) => (
          <span
            key={share}
            className="absolute bottom-2 dot-column flex w-(--dot-size) justify-center"
            style={dotShareStyle(share)}
          >
            <span className="text-center whitespace-nowrap">
              {lines.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
      {speech === undefined ? null : <span className="sr-only">{speech}</span>}
    </span>
  )
}

type DotBarProps = {
  share: number | null
  color: string
}

const barHeightLook = 'h-[calc(2*var(--dot-pitch))]'

export function DotBar({ share, color }: DotBarProps) {
  if (share === null) {
    return <span aria-hidden="true" className={`block hatched ${dotScaleLook} ${barHeightLook}`} />
  }
  return (
    <span
      aria-hidden="true"
      className={`relative block dot-width ${dotScaleLook} ${barHeightLook} ${drawnLook}`}
    >
      <span className="absolute inset-0 dot-field opacity-75" />
      {share > 0 ? (
        <span className="absolute inset-0 dot-grid">
          <span
            className="absolute inset-y-0 dot-span"
            style={{ ...dotShareStyle(0, share), backgroundColor: color }}
          />
        </span>
      ) : null}
    </span>
  )
}

const keyColor = 'var(--color-accent)'

type StripKeyMarkProps = {
  points: readonly number[]
  growth: SampleGrowth
}

export function StripKeyMark({ points, growth }: StripKeyMarkProps) {
  return (
    <span className={`block ${points.length === 1 ? 'w-3.75' : 'w-17.5'} ${dotScaleLook}`}>
      <span className="block dot-width">
        <PathDots path={sampleStripPathOf(points, growth)} color={keyColor} />
      </span>
    </span>
  )
}

export function HollowSquareKeyMark() {
  return (
    <span
      className={`border-accent dot-grid ${dotScaleLook} ${squareSizeLook} ${hollowLook} ${drawnLook}`}
    />
  )
}

export function GuideKeyMark() {
  return <span className={`h-[calc(3*var(--dot-pitch))] ${dotScaleLook} ${guideDotsLook}`} />
}

export function DotBarKeyMark() {
  return (
    <span className="block w-10">
      <DotBar share={0.45} color={keyColor} />
    </span>
  )
}
