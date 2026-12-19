import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { fixedNumber } from '../../format/alignedFormat.ts'
import { countText } from '../../format/numberText.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import type { Palette } from '../../palette/palette.ts'
import { Meter } from '../../ui/Meter.tsx'
import { shareOfLargest } from '../../ui/meterStyle.ts'
import { HowToRead } from '../HowToRead.tsx'
import { MethodLink } from '../MethodLink.tsx'
import { ArrowLine } from './ArrowLine.tsx'
import { InternalsBlock } from './InternalsBlock.tsx'
import { barLook, missingLook, noteLook } from './internalsLooks.ts'
import { captionScalesText, noReadingText, scaleSpanText } from './internalsText.ts'
import { cardsOnlyLook, Legend, LegendItem, tableOnlyLook } from './Legend.tsx'
import type {
  MemoryAxis,
  MemoryFormat,
  MemoryRow,
  ShownValue,
  UnitFormat,
} from './memoryAfterMount.ts'
import {
  componentsPerScaleStepText,
  heapUnmeasuredNote,
  isSingleScale,
  largestKilobytesOf,
  memoryAxisOf,
  memoryAxisText,
  memoryFormatOf,
  memoryNotes,
  memoryRowSpeech,
  memoryRowsOf,
  memoryShare,
  memoryValue,
  perComponentValue,
  readingAt,
  scaleStepAdds,
} from './memoryAfterMount.ts'
import { ScaleCards } from './ScaleCards.tsx'
import { ScaleTable } from './ScaleTable.tsx'
import { ShareBar } from './ShareBar.tsx'

export function ShownValueText({ value }: { value: ShownValue }) {
  return <span className={value.isMissing ? missingLook : ''}>{value.text}</span>
}

type MemoryCellProps = {
  row: Pick<MemoryRow, 'readings'>
  scale: number
  megabytes: UnitFormat
  axis: MemoryAxis
  color: string
}

type PerComponentCellProps = {
  row: MemoryRow
  format: MemoryFormat
  largestKilobytes: number
  color: string
}

function PerComponentCell({ row, format, largestKilobytes, color }: PerComponentCellProps) {
  const kilobytes = row.kilobytesPerComponent
  return (
    <>
      <p>
        <ShownValueText value={perComponentValue(row, format)} />
      </p>
      <ShareBar
        share={kilobytes === null ? null : shareOfLargest(kilobytes, largestKilobytes)}
        color={color}
        className={barLook}
      />
    </>
  )
}

export function MemoryCell({ row, scale, megabytes, axis, color }: MemoryCellProps) {
  const reading = readingAt(row, scale)
  if (reading === null) {
    return (
      <>
        <p className={missingLook}>{noReadingText}</p>
        <ShareBar share={null} color={color} className={barLook} />
      </>
    )
  }
  return (
    <>
      <p>{megabytes.text(reading.megabytes)}</p>
      <Meter share={memoryShare(reading.megabytes, axis)} fill={color} className={barLook} />
    </>
  )
}

type MemoryHowToReadProps = {
  axis: MemoryAxis
  isMultiScale: boolean
}

function MemoryHowToRead({ axis, isMultiScale }: MemoryHowToReadProps) {
  const axisText = (
    <>
      one linear axis, from <span className="whitespace-nowrap">0 MB</span> to the round number
      above the largest median in this scenario,{' '}
      <span className="whitespace-nowrap">{memoryAxisText(axis)}</span> here
    </>
  )
  return (
    <HowToRead method="retained-heap">
      <p>
        Each value is the memory the page kept once it had started: the JS heap once the board and
        every hidden component are mounted, minus the heap before the mount, both read after a
        forced garbage collection and before the first event. Each run gives one reading, and the
        value is the median of the counted runs at that app scale. A failed reading comes out too
        low, sometimes below zero, so readings at zero or below, and readings well under the largest
        one of the same cell, are left out of the median.
      </p>
      <p>
        Each <MethodLink to="app-scales">app scale</MethodLink> adds {componentsPerScaleStepText}{' '}
        components reading {countText(scaleStepAdds.values)} values of{' '}
        {countText(scaleStepAdds.features)} features. KB per component is the slope of a straight
        line fitted through a library’s medians over the measured scales, divided by the{' '}
        {componentsPerScaleStepText} components a scale adds, so it needs readings at two scales or
        more, and a scenario with one scale shows the memory at that scale instead. It is not what
        one component costs alone: it spreads everything a scale adds over its components, the state
        of its {countText(scaleStepAdds.features)} features and the{' '}
        {countText(scaleStepAdds.values)} subscriptions included. It also holds what React keeps for
        the same components in every library, so only the differences between libraries are the
        library’s own: its atoms, stores, subscriptions and selectors. What does not grow with the
        app, such as the board, stays out of the figure.
      </p>
      {isMultiScale ? (
        <p>
          In the table every MB bar shares {axisText}. So bars grow from left to right as the app
          does and compare down a column across libraries. The per component bars share their own
          scale, the largest figure in this scenario, and so does the bar of each card on a narrow
          screen, where the MB at each scale follow it. Lower is better: less memory for the same
          app.
        </p>
      ) : (
        <p>
          Every bar, in the table and on the cards, shares {axisText}, so bars compare across
          libraries. Lower is better: less memory for the same app.
        </p>
      )}
    </HowToRead>
  )
}

type MemoryAfterMountProps = {
  grid: StatsByScale
  visibleTechnologies: readonly string[]
  palette: Palette
}

export function MemoryAfterMount({ grid, visibleTechnologies, palette }: MemoryAfterMountProps) {
  const nameOf = (technology: string) => palette.of(technology).label
  const isOneScale = isSingleScale(grid)
  const scales = grid.scales
  const [onlyScale] = scales
  const unmeasured = heapUnmeasuredNote(grid)
  const axis = memoryAxisOf(grid)
  const lead = (
    <>
      The <MethodLink to="retained-heap">retained heap</MethodLink> after mount, before the first
      event; <MethodLink to="repeats">medians of the counted runs</MethodLink>.
    </>
  )
  if (unmeasured !== null) {
    return (
      <InternalsBlock title="Memory after mount" lead={lead}>
        <p className={noteLook}>{unmeasured}</p>
        <MemoryHowToRead axis={axis} isMultiScale={!isOneScale} />
      </InternalsBlock>
    )
  }
  const rows = memoryRowsOf(grid, visibleTechnologies)
  const format = memoryFormatOf(grid)
  const largestKilobytes = largestKilobytesOf(grid)
  const notes = memoryNotes(rows, grid, nameOf, visibleTechnologies)
  const caption = isOneScale
    ? `Memory after mount per library ${captionScalesText(scales)}, in MB`
    : `Memory after mount per library: MB ${captionScalesText(scales)} and KB per component`
  const colorOf = (technology: string) => palette.of(technology).color
  return (
    <InternalsBlock title="Memory after mount" lead={lead}>
      {rows.length === 0 ? null : (
        <>
          <Legend>
            <LegendItem className={isOneScale ? '' : tableOnlyLook}>
              MB bars: 0 to {memoryAxisText(axis)}
            </LegendItem>
            {isOneScale ? null : (
              <>
                <LegendItem>
                  per component bars: 0 to {format.perComponent.text(largestKilobytes)}
                </LegendItem>
                <LegendItem className={cardsOnlyLook}>MB at {scaleSpanText(scales)}</LegendItem>
              </>
            )}
            <LegendItem>lower is better ↓</LegendItem>
          </Legend>
          <ScaleTable
            caption={caption}
            scales={scales}
            rows={rows}
            rowKey={({ technology }) => technology}
            rowTechnology={({ technology }) => technology}
            nameHeader="Library"
            nameCell={({ technology }) => <LibraryName technology={technology} />}
            scaleCell={(row, scale) => (
              <MemoryCell
                row={row}
                scale={scale}
                megabytes={format.megabytes}
                axis={axis}
                color={colorOf(row.technology)}
              />
            )}
            summary={
              isOneScale
                ? undefined
                : {
                    header: 'per component',
                    align: 'end',
                    cell: (row) => (
                      <div className="space-y-1">
                        <PerComponentCell
                          row={row}
                          format={format}
                          largestKilobytes={largestKilobytes}
                          color={colorOf(row.technology)}
                        />
                      </div>
                    ),
                  }
            }
          />
          <ScaleCards
            caption={caption}
            rows={rows}
            rowKey={({ technology }) => technology}
            rowTechnology={({ technology }) => technology}
            name={({ technology }) => <LibraryName technology={technology} />}
            headline={(row) => (
              <>
                <span aria-hidden="true" className="font-bold">
                  <ShownValueText value={memoryValue(row, grid, format)} />
                </span>
                <span className="sr-only">{memoryRowSpeech(row, grid, format)}</span>
              </>
            )}
            visual={(row) => {
              const megabytes = onlyScale === undefined ? null : readingAt(row, onlyScale)
              const share = isOneScale
                ? megabytes === null
                  ? null
                  : memoryShare(megabytes.megabytes, axis)
                : row.kilobytesPerComponent === null
                  ? null
                  : shareOfLargest(row.kilobytesPerComponent, largestKilobytes)
              return <ShareBar share={share} color={colorOf(row.technology)} className={barLook} />
            }}
            body={(row) =>
              isOneScale ? null : (
                <div aria-hidden="true">
                  <ArrowLine
                    parts={scales.map((scale) => {
                      const reading = readingAt(row, scale)
                      return {
                        scale,
                        value:
                          reading === null
                            ? null
                            : {
                                number: fixedNumber(reading.megabytes, format.megabytes.digits),
                                unit: 'MB',
                              },
                      }
                    })}
                    missingText={noReadingText}
                  />
                </div>
              )
            }
          />
        </>
      )}
      {notes.length === 0 && rows.length > 0 ? null : (
        <div className={noteLook}>
          {rows.length === 0 ? <p>No library shown has runs in this scenario.</p> : null}
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      <MemoryHowToRead axis={axis} isMultiScale={!isOneScale} />
    </InternalsBlock>
  )
}
