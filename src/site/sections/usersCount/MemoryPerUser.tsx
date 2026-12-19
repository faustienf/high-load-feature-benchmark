import type { UserCountSweep } from '../../../analysis/userCountSweep.ts'
import { fixedNumber } from '../../format/alignedFormat.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import type { Palette } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { shareOfLargest } from '../../ui/meterStyle.ts'
import { HowToRead } from '../HowToRead.tsx'
import { ArrowLine } from '../internals/ArrowLine.tsx'
import { InternalsBlock } from '../internals/InternalsBlock.tsx'
import { barLook, noteLook } from '../internals/internalsLooks.ts'
import { noReadingText } from '../internals/internalsText.ts'
import { cardsOnlyLook, Legend, LegendItem, tableOnlyLook } from '../internals/Legend.tsx'
import type { MemoryAxis, UnitFormat } from '../internals/memoryAfterMount.ts'
import {
  heapUnmeasuredNote,
  memoryAxisOf,
  memoryAxisText,
  memoryFormatOf,
  readingAt,
} from '../internals/memoryAfterMount.ts'
import { MemoryCell, ShownValueText } from '../internals/MemoryAfterMount.tsx'
import { ScaleCards } from '../internals/ScaleCards.tsx'
import { ScaleTable } from '../internals/ScaleTable.tsx'
import { ShareBar } from '../internals/ShareBar.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { PerUserRow } from './memoryPerUser.ts'
import {
  largestKilobytesPerUserOf,
  perUserFormatOf,
  perUserNotes,
  perUserRowsOf,
  perUserSpeech,
  perUserValue,
} from './memoryPerUser.ts'
import { sweepGridOf } from './userCountGrid.ts'
import { captionUsersText, userSpanText, usersText } from './userCountText.ts'

function perUserShare(row: PerUserRow, largestKilobytes: number) {
  return row.kilobytesPerUser === null
    ? null
    : shareOfLargest(row.kilobytesPerUser, largestKilobytes)
}

function MemoryHowToRead({ axis }: { axis: MemoryAxis }) {
  return (
    <HowToRead method="retained-heap">
      <p>
        Each value is the memory the page kept once it had started: the JS heap once the board and
        every hidden component are mounted, minus the heap before the mount, both read after a
        forced garbage collection and before the first event. Each value is the median of the
        counted runs at that user count; readings at zero or below, and readings well under the
        largest one of the same cell, are left out as failed.
      </p>
      <p>
        KB per user is the slope of a straight line fitted through a library’s medians over the
        measured user counts, in KB (1 MB = 1,024 KB): the same fit as KB per component in{' '}
        {resultsSections.internals.title}, over users instead of app scales, so it needs readings at
        two user counts or more. It is not what one user’s state costs alone: at mount every user
        has a card on the board, so the figure also holds what React keeps for that card, the same
        in every library. Only the differences between libraries are the library’s own: the atoms,
        stores, subscriptions and selectors it keeps per user.
      </p>
      <p>
        In the table every MB bar shares one linear axis, from{' '}
        <span className="whitespace-nowrap">0 MB</span> to the round number above the largest median
        of any library at any user count,{' '}
        <span className="whitespace-nowrap">{memoryAxisText(axis)}</span> here, so bars grow from
        left to right as the users do and compare down a column. The per user bars share their own
        scale, the largest figure in this pass, and so does the bar of each card on a narrow screen,
        where the MB at each user count follow it. Lower is better: less memory for the same board.
      </p>
    </HowToRead>
  )
}

type PerUserCellProps = {
  row: PerUserRow
  format: UnitFormat
  largestKilobytes: number
  color: string
}

function PerUserCell({ row, format, largestKilobytes, color }: PerUserCellProps) {
  return (
    <div className="space-y-1">
      <p>
        <ShownValueText value={perUserValue(row, format)} />
      </p>
      <ShareBar share={perUserShare(row, largestKilobytes)} color={color} className={barLook} />
    </div>
  )
}

type MemoryPerUserProps = {
  sweep: UserCountSweep
  visibleTechnologies: readonly string[]
  palette: Palette
}

export function MemoryPerUser({ sweep, visibleTechnologies, palette }: MemoryPerUserProps) {
  const nameOf = (technology: string) => palette.of(technology).label
  const colorOf = (technology: string) => palette.of(technology).color
  const grid = sweepGridOf(sweep)
  const userCounts = grid.scales
  const axis = memoryAxisOf(grid)
  const unmeasured = heapUnmeasuredNote(grid)
  const lead = (
    <>
      The <MethodLink to="retained-heap">retained heap</MethodLink> after mount at each user count
      and what each user adds to it;{' '}
      <MethodLink to="repeats">medians of the counted runs</MethodLink>.
    </>
  )
  if (unmeasured !== null) {
    return (
      <InternalsBlock title="Memory per user" lead={lead}>
        <p className={noteLook}>{unmeasured}</p>
        <MemoryHowToRead axis={axis} />
      </InternalsBlock>
    )
  }
  const rows = perUserRowsOf(grid, visibleTechnologies)
  const megabytes = memoryFormatOf(grid).megabytes
  const perUser = perUserFormatOf(grid)
  const largestKilobytes = largestKilobytesPerUserOf(grid)
  const notes = perUserNotes(rows, grid, nameOf, visibleTechnologies)
  const caption = `Memory per library: MB after mount ${captionUsersText} and KB per user`
  return (
    <InternalsBlock title="Memory per user" lead={lead}>
      {rows.length === 0 ? null : (
        <>
          <Legend>
            <LegendItem className={tableOnlyLook}>MB bars: 0 to {memoryAxisText(axis)}</LegendItem>
            <LegendItem>per user bars: 0 to {perUser.text(largestKilobytes)}</LegendItem>
            <LegendItem className={cardsOnlyLook}>MB at {userSpanText(userCounts)}</LegendItem>
            <LegendItem>lower is better ↓</LegendItem>
          </Legend>
          <ScaleTable
            caption={caption}
            scales={userCounts}
            rows={rows}
            rowKey={({ technology }) => technology}
            rowTechnology={({ technology }) => technology}
            nameHeader="Library"
            columnHeader={usersText}
            nameCell={({ technology }) => <LibraryName technology={technology} />}
            scaleCell={(row, userCount) => (
              <MemoryCell
                row={row}
                scale={userCount}
                megabytes={megabytes}
                axis={axis}
                color={colorOf(row.technology)}
              />
            )}
            summary={{
              header: 'per user',
              align: 'end',
              cell: (row) => (
                <PerUserCell
                  row={row}
                  format={perUser}
                  largestKilobytes={largestKilobytes}
                  color={colorOf(row.technology)}
                />
              ),
            }}
          />
          <ScaleCards
            caption={caption}
            rows={rows}
            rowKey={({ technology }) => technology}
            rowTechnology={({ technology }) => technology}
            name={({ technology }) => <LibraryName technology={technology} />}
            headline={(row) => (
              <>
                <span aria-hidden="true">
                  <ShownValueText value={perUserValue(row, perUser)} />
                </span>
                <span className="sr-only">{perUserSpeech(row, perUser, megabytes)}</span>
              </>
            )}
            visual={(row) => (
              <ShareBar
                share={perUserShare(row, largestKilobytes)}
                color={colorOf(row.technology)}
                className={barLook}
              />
            )}
            body={(row) => (
              <div aria-hidden="true">
                <ArrowLine
                  parts={userCounts.map((userCount) => {
                    const reading = readingAt(row, userCount)
                    return {
                      scale: userCount,
                      value:
                        reading === null
                          ? null
                          : {
                              number: fixedNumber(reading.megabytes, megabytes.digits),
                              unit: 'MB',
                            },
                    }
                  })}
                  missingText={noReadingText}
                  pointText={usersText}
                />
              </div>
            )}
          />
        </>
      )}
      {notes.length === 0 && rows.length > 0 ? null : (
        <div className={noteLook}>
          {rows.length === 0 ? <p>No library shown has a memory reading.</p> : null}
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      <MemoryHowToRead axis={axis} />
    </InternalsBlock>
  )
}
