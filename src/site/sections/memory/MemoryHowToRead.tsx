import { heapTolerance } from '../../../analysis/cellStats.ts'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { countText } from '../../format/numberText.ts'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { HowToRead } from '../HowToRead.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import { MethodLink } from '../MethodLink.tsx'
import { usersText } from '../userScaling/userCountText.ts'
import type { GridAtCpu, HeapRange, MemoryConditions, MemoryFormat } from './memoryCosts.ts'
import {
  appComponentsAt,
  atMostText,
  componentsPerScaleStepText,
  cpuDifferenceOf,
  hasAnyStepIn,
  hasFallingMedianIn,
  heapAxisOf,
  heapDifferenceDigits,
  isWithinHeapTolerance,
  kibibytesPerMebibyte,
  largestFigureOf,
  largestRunSpreadOf,
  lowestFigureOf,
  signedNumberText,
  steadyInterceptRangeOf,
  withoutFloatNoise,
} from './memoryCosts.ts'
import { cpusText, cpuText } from './memoryText.ts'

const toleranceMbText = countText(heapTolerance.minMb)

const tolerancePercentText = `${heapTolerance.percentOfLargest}%`

function SpreadSentence({ grid }: { grid: StatsByScale }) {
  const spread = largestRunSpreadOf(grid)
  if (spread === null) return null
  if (withoutFloatNoise(spread) < heapTolerance.minMb) {
    return (
      <>
        {' '}
        The heap readings kept for one library at one app scale are within{' '}
        <Unbroken>{atMostText(spread, heapDifferenceDigits)} MB</Unbroken> of each other here.
      </>
    )
  }
  return (
    <>
      {' '}
      Where the kept heap readings of one library at one app scale are{' '}
      <Unbroken>{toleranceMbText} MB</Unbroken> or more apart, their range prints under the
      library’s name.
    </>
  )
}

function ReadingParagraph({ grid, isMeasured }: { grid: StatsByScale; isMeasured: boolean }) {
  return (
    <p>
      Each median is the memory the page kept once it had started: the JS heap once the board and
      every hidden app component are mounted, minus the heap before the mount, both read after a
      forced garbage collection and before the first event. Each run gives one heap reading, and the
      median is taken over the counted runs of one library at one app scale. A failed reading comes
      out too low, sometimes below zero, so a reading at zero or below, or one more than{' '}
      <Unbroken>{toleranceMbText} MB</Unbroken> and more than {tolerancePercentText} under the
      largest reading of the same library and app scale, is left out of the median, and the library
      says so under its name.
      {isMeasured ? <SpreadSentence grid={grid} /> : null}
    </p>
  )
}

type FitParagraphProps = {
  grid: StatsByScale
  conditions: MemoryConditions
  format: MemoryFormat
}

function FitParagraph({ grid, conditions, format }: FitParagraphProps) {
  const lowest = lowestFigureOf(grid)
  return (
    <p>
      KB per component is the slope of a straight line fitted through a library’s medians over the{' '}
      <MethodLink to="app-scales">app scales</MethodLink> at {usersText(conditions.userCount)}, in
      KB (<Unbroken>1 MB = {countText(kibibytesPerMebibyte)} KB</Unbroken>), divided by the{' '}
      {componentsPerScaleStepText} components each scale adds, so it needs medians at two app scales
      or more. It spreads everything a scale step adds over those components, so it is not what one
      component costs on its own.
      {lowest === null ? null : (
        <>
          {' '}
          Every library mounts the same hidden components, so whatever all of them keep alike for
          those components, React’s own part included, can be no larger than the lowest figure here,{' '}
          <Unbroken>{format.kilobytes.text(lowest)}</Unbroken>; what a library’s bindings make React
          keep, such as hook state, is the library’s own.
        </>
      )}
    </p>
  )
}

function StepsParagraph() {
  return (
    <p>
      Steps divide what each scale step added by the same {componentsPerScaleStepText} components,
      so they read like the figure. A step is off the line when{' '}
      <ReadAs
        text={`what it added in MB misses the line’s MB per scale times the scales between by more than the largest of ${toleranceMbText} MB, ${tolerancePercentText} of that product and the spread,`}
      >
        <Unbroken>|ΔMB − slope × Δscale|</Unbroken>{' '}
        <Unbroken>&gt; max({toleranceMbText} MB,</Unbroken>{' '}
        <Unbroken>{tolerancePercentText} of |slope × Δscale|,</Unbroken>{' '}
        <Unbroken>spread),</Unbroken>
      </ReadAs>{' '}
      where slope is the line’s MB per scale and spread adds up <Unbroken>max − min</Unbroken> of
      the kept readings at its two scales. The library then gets the verdict uneven growth under its
      steps, its off steps print in bold and color, and its figure averages unequal steps. Otherwise
      the steps print muted, as their range.
    </p>
  )
}

function InterceptRange({ lowest, highest }: HeapRange) {
  const lowestText = signedNumberText(lowest, heapDifferenceDigits)
  const highestText = signedNumberText(highest, heapDifferenceDigits)
  return lowestText === highestText ? (
    <Unbroken>{lowestText} MB</Unbroken>
  ) : (
    <>
      {lowestText} to <Unbroken>{highestText} MB</Unbroken>
    </>
  )
}

function ReachParagraph({
  grid,
  conditions,
}: {
  grid: StatsByScale
  conditions: MemoryConditions
}) {
  const intercepts = steadyInterceptRangeOf(grid)
  const lastScale = grid.scales.at(-1) ?? 1
  return (
    <p>
      {intercepts === null ? null : (
        <>
          Extended back to no app components, the lines of the libraries that grow evenly reach{' '}
          <InterceptRange {...intercepts} />: what the board with its{' '}
          {usersText(conditions.userCount)} and each library keep whatever the app’s size. No run
          measured that point.{' '}
        </>
      )}
      The app scales measured say nothing about an app past scale {lastScale} (
      {countText(appComponentsAt(lastScale))} components).
    </p>
  )
}

type CpuParagraphProps = {
  grid: StatsByScale
  conditions: MemoryConditions
  otherGrids: readonly GridAtCpu[]
}

function CpuParagraph({ grid, conditions, otherGrids }: CpuParagraphProps) {
  const difference = cpuDifferenceOf(grid, otherGrids)
  return (
    <p>
      Every median here is at {cpuText(conditions.cpu)}.
      {difference === null ? null : (
        <>
          {' '}
          At {cpusText(difference.cpus)} the medians of the same app scales differ from these by{' '}
          <Unbroken>{atMostText(difference.largestMb, heapDifferenceDigits)} MB</Unbroken> at most
          {difference.largestKb === null ? null : (
            <>
              {' '}
              and the figures by{' '}
              <Unbroken>{atMostText(difference.largestKb, heapDifferenceDigits)} KB</Unbroken> at
              most
            </>
          )}
          {isWithinHeapTolerance(withoutFloatNoise(difference.largestMb))
            ? ', so the CPU slowdown does not change the memory'
            : ''}
          .
        </>
      )}
    </p>
  )
}

type FigureColumnTextProps = {
  largestFigure: number
  hasSteps: boolean
  format: MemoryFormat
}

function FigureColumnText({ largestFigure, hasSteps, format }: FigureColumnTextProps) {
  const bar =
    largestFigure <= 0 ? null : (
      <>
        its bar from 0 to the largest figure,{' '}
        <Unbroken>{format.kilobytes.text(largestFigure)}</Unbroken>
      </>
    )
  return (
    <>
      The figure stands at the end of the name line
      {bar === null ? null : <>, under it {bar}</>}
      {hasSteps ? ', then the steps' : null}.
    </>
  )
}

function StripsParagraph({ grid, format }: { grid: StatsByScale; format: MemoryFormat }) {
  const { startText, endText } = heapAxisOf(grid)
  const axis = (
    <>
      Every library has one bar on the same linear axis from {startText} to{' '}
      <Unbroken>{endText}</Unbroken>, so bars compare across libraries.
    </>
  )
  const limit = 'One dot is one step of the axis, not an exact number: the exact median stands'
  if (grid.scales.length < 2) {
    return (
      <p>
        {axis} It ends at the median. {limit} under that end. Lower is better: less memory for the
        same app.
      </p>
    )
  }
  return (
    <p>
      <FigureColumnText
        largestFigure={largestFigureOf(grid)}
        hasSteps={hasAnyStepIn(grid)}
        format={format}
      />{' '}
      {axis} It is cut into one block per app scale, and each block ends at the median of its scale.
      The first block holds the board and the library too, so it does not compare with the others;
      each later scale adds the same number of components, so between neighboring scales, from the
      second block on, equal blocks mean even growth and a longer block a step that added more. A
      scale with no median has no block: the next block holds more than one step, and a bar without
      the last scale ends early, so it does not compare with whole bars. Steps too small for two
      dots merge.
      {hasFallingMedianIn(grid)
        ? ' Blocks cannot shrink, so a library whose medians fall has a line with a mark at each median instead, a square at the last scale.'
        : null}{' '}
      {limit} under the end of its block, moved aside where two would touch; if one falls as the app
      grows or is missing, every median names its app scale. Lower is better: less memory for the
      same app.
    </p>
  )
}

type MemoryHowToReadProps = {
  grid: StatsByScale
  conditions: MemoryConditions
  otherGrids: readonly GridAtCpu[]
  format: MemoryFormat
  isMeasured: boolean
}

export function MemoryHowToRead({
  grid,
  conditions,
  otherGrids,
  format,
  isMeasured,
}: MemoryHowToReadProps) {
  if (!isMeasured) {
    return (
      <HowToRead method="retained-heap">
        <ReadingParagraph grid={grid} isMeasured={false} />
        <p>Every median here is at {cpuText(conditions.cpu)}.</p>
      </HowToRead>
    )
  }
  const isMultiScale = grid.scales.length > 1
  const scaleCount = grid.scales.length
  return (
    <HowToRead method="retained-heap">
      <ReadingParagraph grid={grid} isMeasured />
      {isMultiScale ? <FitParagraph grid={grid} conditions={conditions} format={format} /> : null}
      {scaleCount > 2 && hasAnyStepIn(grid) ? <StepsParagraph /> : null}
      {isMultiScale ? <ReachParagraph grid={grid} conditions={conditions} /> : null}
      <CpuParagraph grid={grid} conditions={conditions} otherGrids={otherGrids} />
      <StripsParagraph grid={grid} format={format} />
    </HowToRead>
  )
}
