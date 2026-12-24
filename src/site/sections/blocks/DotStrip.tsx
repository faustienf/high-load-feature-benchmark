import type { CSSProperties, ReactNode } from 'react'
import { DotBar } from '../../ui/DotBar.tsx'
import { dotScaleLook, dotShareStyle, drawnLook, keyColor } from '../../ui/dotLooks.ts'
import { DotReferenceBar } from '../../ui/DotReferenceBar.tsx'
import { sharePercentText } from '../../ui/shares.ts'
import type {
  StripBlock,
  StripCell,
  StripForm,
  StripGuide,
  StripLabel,
  StripMark,
  StripPath,
} from './dotStrip.ts'
import {
  sampleStripBlocksOf,
  sampleStripPathOf,
  stripBlocksOf,
  stripLabelsOf,
  stripPathOf,
} from './dotStrip.ts'
import { stripLabelFontSize, stripLabelLefts } from './stripLabels.ts'

const squareSizeLook = 'h-[calc(3*var(--dot-pitch))] w-[calc(2*var(--dot-pitch)+var(--dot-size))]'

const hollowLook = 'border-[length:var(--dot-pitch)]'

const guideDotsLook = `w-(--dot-size) dot-field opacity-60 [--dot-field-color:var(--color-ink-muted)] forced-colors:[--dot-field-color:CanvasText] ${drawnLook}`

type SquareLimit = { share: number; isReached: boolean }

type SquareMarkProps = { share: number; isHollow: boolean; color: string; limit?: SquareLimit }

function squareStyle({ share, color, limit }: SquareMarkProps): CSSProperties {
  const style: CSSProperties = { ...dotShareStyle(share), color }
  if (limit === undefined) return style
  const variables: Record<string, string> = { '--dot-limit': sharePercentText(limit.share) }
  return { ...style, ...variables }
}

function limitLook(limit: SquareLimit | undefined) {
  if (limit === undefined) return ''
  return limit.isReached ? 'dot-square-from' : 'dot-square-before'
}

export function SquareMark(props: SquareMarkProps) {
  const paintLook = props.isHollow ? `border-current bg-surface ${hollowLook}` : 'bg-current'
  return (
    <span
      className={`absolute top-0 dot-square ${limitLook(props.limit)} ${squareSizeLook} ${paintLook}`}
      style={squareStyle(props)}
    />
  )
}

function PathMark({ mark, color }: { mark: StripMark; color: string }) {
  const { share, isLast, isLost } = mark
  if (isLast || isLost) return <SquareMark share={share} isHollow={isLost} color={color} />
  return (
    <span
      className="absolute top-0 dot-column h-full w-(--dot-size)"
      style={{ ...dotShareStyle(share), backgroundColor: color }}
    />
  )
}

export const litRowsLook = `relative block h-[calc(3*var(--dot-pitch))] dot-grid ${drawnLook}`

function PathDots({ path, color }: { path: StripPath; color: string }) {
  return (
    <span className={litRowsLook}>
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

function BlockDots({ blocks, color }: { blocks: readonly StripBlock[]; color: string }) {
  return (
    <span className={litRowsLook}>
      {blocks.map(({ point, startShare, endShare }, index) => (
        <span
          key={point}
          className={`absolute inset-y-0 ${index === 0 ? 'dot-span' : 'dot-block'}`}
          style={{ ...dotShareStyle(startShare, endShare), backgroundColor: color }}
        />
      ))}
    </span>
  )
}

function StripDots({ cells, form, color }: Pick<DotStripProps, 'cells' | 'form' | 'color'>) {
  const blocks = form === 'blocks' ? stripBlocksOf(cells) : null
  if (blocks !== null) return <BlockDots blocks={blocks} color={color} />
  const path = stripPathOf(cells)
  return path === null ? null : <PathDots path={path} color={color} />
}

export function StripGuides({ shares }: { shares: readonly number[] }) {
  return shares.map((share) => (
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
  form: StripForm
  guides: readonly StripGuide[]
  color: string
}

export function DotStrip({ cells, form, guides, color }: DotStripProps) {
  const labels = stripLabelsOf(cells)
  return (
    <span
      aria-hidden="true"
      className={`relative block dot-width min-w-0 lg:py-1.25 ${dotScaleLook}`}
    >
      <span
        className={`absolute inset-x-0 top-0 h-[calc(5*var(--dot-pitch))] dot-field lg:top-1.25 ${drawnLook}`}
      />
      <StripGuides shares={guides.map(({ share }) => share)} />
      <span className="relative block h-[calc(5*var(--dot-pitch))] py-(--dot-pitch)">
        <StripDots cells={cells} form={form} color={color} />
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
  name: ReactNode
  startText: string
  guides: readonly StripGuide[]
  speech?: string
}

export function StripRuler({ name, startText, guides, speech }: StripRulerProps) {
  return (
    <span className={`relative block h-10 dot-width leading-4 ${dotScaleLook}`}>
      <span aria-hidden="true">
        <span className="absolute top-0 left-0 font-bold text-ink">{name}</span>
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

type KeyMarkProps = { points: readonly number[] }

export function StripKeyMark({ points }: KeyMarkProps) {
  return (
    <span className={`block w-17.5 ${dotScaleLook}`}>
      <span className="block dot-width">
        <PathDots path={sampleStripPathOf(points)} color={keyColor} />
      </span>
    </span>
  )
}

export function StripBlocksKeyMark({ points }: KeyMarkProps) {
  const { dotCount, blocks } = sampleStripBlocksOf(points)
  return (
    <span
      className={`block ${dotScaleLook}`}
      style={{ width: `calc(${dotCount} * var(--dot-pitch))` }}
    >
      <span className="block dot-width">
        <BlockDots blocks={blocks} color={keyColor} />
      </span>
    </span>
  )
}

export function HollowSquareKeyMark({ color = keyColor }: { color?: string }) {
  return (
    <span
      className={`dot-grid ${dotScaleLook} ${squareSizeLook} ${hollowLook} ${drawnLook}`}
      style={{ borderColor: color }}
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

export function DotBarPairKeyMark({ secondColor }: { secondColor: string }) {
  return (
    <span className="block w-10">
      <DotBar share={0.45} color={keyColor} rows="one" />
      <DotBar share={0.25} color={secondColor} rows="one" />
    </span>
  )
}

export function DotReferenceBarKeyMark() {
  return (
    <span className="block w-11.25">
      <DotReferenceBar share={0.8} referenceShare={0.5} color={keyColor} />
    </span>
  )
}
