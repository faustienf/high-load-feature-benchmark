import type { CellStats } from '../../../analysis/cellStats.ts'
import { headroomLoadLimits } from '../../../analysis/headroom.ts'
import { fullDeliveryPercent } from '../../../analysis/scoreboard.ts'
import type { LimitLines } from '../../charts/chartTypes.ts'
import { bandRooms, roomFormulaText, roomRatioText } from '../../data/headroomBands.ts'
import { listText } from '../../format/listText.ts'
import type { Palette } from '../../palette/palette.ts'

const { large, medium, small, minimal } = headroomLoadLimits

const largestRoom = roomRatioText(large)

export const headroomLimitLines: LimitLines = {
  lines: [
    { value: large, label: `${large}% ${roomRatioText(large)}` },
    { value: medium, label: `${medium}% ${roomRatioText(medium)}` },
    { value: small, label: `${small}% ${roomRatioText(small)}` },
    { value: minimal, label: `${minimal}% ${roomRatioText(minimal)}` },
  ],
  summary: `Headroom lines: ${bandRooms.large} up to ${large}% load, ${bandRooms.medium} up to ${medium}%, ${bandRooms.small} up to ${small}%, ${bandRooms.minimal} under ${minimal}%, ${bandRooms.saturated} from ${minimal}%; with lost events, ${bandRooms.saturated} at any load.`,
}

export const largestRoomFormula = roomFormulaText(large)

export const headroomLineReading = `Under this line the work could grow ${largestRoom} or more before the main thread is full. From ${minimal}% there is ${bandRooms.saturated}: events wait in a queue and UI latency grows.`

export const headroomLinesLimit = `The headroom lines read load alone: with lost events there is ${bandRooms.saturated} at any load. Room ${largestRoom} is not a promise for a ${largestRoom} slower device; that was not measured.`

export type TechnologyCells = {
  technology: string
  cells: readonly (CellStats | null)[]
}

function lostEventsWithRoomLeft(stats: CellStats | null) {
  return (
    stats !== null &&
    stats.endLoadPercent !== null &&
    stats.endLoadPercent.median < minimal &&
    stats.deliveredPercent.median < fullDeliveryPercent
  )
}

export function lostEventsRoomNote(rows: readonly TechnologyCells[], palette: Palette) {
  const labels = rows
    .filter((row) => row.cells.some(lostEventsWithRoomLeft))
    .map((row) => palette.of(row.technology).label)
  if (labels.length === 0) return null
  return `${listText(labels)} lost events below ${minimal}% load: ${bandRooms.saturated} there, whatever headroom line the column stays under.`
}
