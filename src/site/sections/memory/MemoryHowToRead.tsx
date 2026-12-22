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
  heapDifferenceDigits,
  isWithinHeapTolerance,
  kibibytesPerMebibyte,
  largestFigureOf,
  largestMedianOf,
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
      A cell whose kept heap readings are <Unbroken>{toleranceMbText} MB</Unbroken> or more apart
      prints their range under its median.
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
      largest reading of the same library and app scale, is left out of the median; a cell that lost
      one says so under its median.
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
  if (largestFigure <= 0) return hasSteps ? 'the figure and the steps' : 'the figure'
  const bar = (
    <>
      its bar from 0 to the largest figure,{' '}
      <Unbroken>{format.kilobytes.text(largestFigure)}</Unbroken>
    </>
  )
  return hasSteps ? <>the figure, {bar}, and the steps</> : <>the figure and {bar}</>
}

function BarsParagraph({ grid, format }: { grid: StatsByScale; format: MemoryFormat }) {
  const largestMedian = <Unbroken>{format.megabytes.text(largestMedianOf(grid))}</Unbroken>
  if (grid.scales.length < 2) {
    return (
      <p>
        Every bar, in the table and on the cards, shares one axis, from 0 to the largest median,{' '}
        {largestMedian}, so bars compare across libraries. Lower is better: less memory for the same
        app.
      </p>
    )
  }
  const hasSteps = hasAnyStepIn(grid)
  return (
    <p>
      In the table the first column gives{' '}
      <FigureColumnText largestFigure={largestFigureOf(grid)} hasSteps={hasSteps} format={format} />
      ; the MB bars of the Scale columns share one axis, from 0 to the largest median of any library
      at any app scale, {largestMedian}, so they grow from left to right as the app does and compare
      down a column. On a narrow screen a card shows the figure and its bar, then the medians
      {hasSteps ? ' and the steps' : ''}. Lower is better: less memory for the same app.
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
      <BarsParagraph grid={grid} format={format} />
    </HowToRead>
  )
}
