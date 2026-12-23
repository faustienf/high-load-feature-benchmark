import type { CSSProperties } from 'react'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { sharePercentText } from '../../ui/meterStyle.ts'
import type { LoadPath, LoadPathLabel, LoadPathMark } from './loadByUsers.ts'
import {
  headroomLineShares,
  headroomRulerLabels,
  headroomRulerSpeech,
  sampleLoadPathOf,
} from './loadByUsers.ts'
import { roomStatusLooks } from './roomStatusLooks.ts'
import { stripLabelLefts } from './stripLabels.ts'

const dotScaleLook = '[--dot-pitch:0.3125rem] [--dot-size:0.25rem]'

const squareSizeLook = 'size-[calc(3*var(--dot-pitch))]'

const hollowLook = 'border-[length:var(--dot-pitch)]'

const drawnLook = 'forced-color-adjust-none'

function dotShareStyle(share: number, endShare = share): CSSProperties {
  const variables: Record<string, string> = {
    '--dot-share': sharePercentText(share),
    '--dot-end': sharePercentText(endShare),
  }
  return variables
}

type PathMarkProps = { mark: LoadPathMark; color: string }

function PathMark({ mark, color }: PathMarkProps) {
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

function PathDots({ path, color }: { path: LoadPath; color: string }) {
  return (
    <span className={`relative block h-[calc(3*var(--dot-pitch))] dot-grid ${drawnLook}`}>
      <span
        className="absolute top-(--dot-pitch) dot-span h-(--dot-pitch)"
        style={{ ...dotShareStyle(path.lowestShare, path.highestShare), backgroundColor: color }}
      />
      {path.marks.map((mark) => (
        <PathMark key={mark.userCount} mark={mark} color={color} />
      ))}
    </span>
  )
}

function HeadroomGuides() {
  return headroomLineShares.map((share) => (
    <span
      key={share}
      className={`absolute inset-y-0 dot-column w-(--dot-pitch) dot-field opacity-60 [--dot-field-color:var(--color-ink-muted)] ${drawnLook}`}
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

function PathLabels({ labels }: { labels: readonly LoadPathLabel[] }) {
  const lefts = stripLabelLefts(labels.map(({ share, text }) => ({ share, ch: text.length })))
  return labels.map(({ userCount, text, status }, index) => (
    <span key={userCount} style={labelStyle(lefts[index], text)}>
      <span className="absolute -top-0.5 -bottom-0.75 dot-cover bg-surface" />
      <span
        className={`absolute top-0 left-(--label-left) whitespace-nowrap ${status === null ? '' : roomStatusLooks[status]}`}
      >
        {text}
      </span>
    </span>
  ))
}

type LoadPathStripProps = {
  path: LoadPath | null
  labels: readonly LoadPathLabel[]
  color: string
}

export function LoadPathStrip({ path, labels, color }: LoadPathStripProps) {
  return (
    <span
      aria-hidden="true"
      className={`relative block dot-width min-w-0 lg:py-1.25 ${dotScaleLook}`}
    >
      <HeadroomGuides />
      <span className="relative block h-[calc(5*var(--dot-pitch))] py-(--dot-pitch)">
        <span className={`absolute inset-0 dot-field opacity-75 ${drawnLook}`} />
        {path === null ? null : <PathDots path={path} color={color} />}
      </span>
      {labels.length === 0 ? null : (
        <span className="relative mt-0.5 mb-0.75 block h-5 text-[0.6875rem] leading-5">
          <PathLabels labels={labels} />
        </span>
      )}
    </span>
  )
}

export function HeadroomRuler({ className }: { className: string }) {
  return (
    <span className={`block ${className}`}>
      <span className={`relative block h-10 dot-width leading-4 ${dotScaleLook}`}>
        <ReadAs text={headroomRulerSpeech}>
          <span className="absolute bottom-2 left-0">0%</span>
          {headroomRulerLabels.map(({ share, loadText, roomText }) => (
            <span
              key={loadText}
              className="absolute bottom-2 dot-column flex w-(--dot-size) justify-center"
              style={dotShareStyle(share)}
            >
              <span className="text-center">
                {roomText}
                <br />
                {loadText}
              </span>
            </span>
          ))}
        </ReadAs>
      </span>
    </span>
  )
}

export function PathKeyMark({ userCounts }: { userCounts: readonly number[] }) {
  return (
    <span className={`block w-17.5 ${dotScaleLook}`}>
      <span className="block dot-width">
        <PathDots path={sampleLoadPathOf(userCounts)} color="var(--color-accent)" />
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
