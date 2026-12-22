import type { CellStats } from '../../../analysis/cellStats.ts'
import { headroomLoadLimits } from '../../../analysis/headroom.ts'
import { fullDeliveryPercent } from '../../../analysis/scoreboard.ts'
import type { LimitLines } from '../../charts/chartTypes.ts'
import { bandRooms, roomRatioText, roomRuleText } from '../../data/headroomBands.ts'
import { listText } from '../../format/listText.ts'
import type { Palette } from '../../palette/palette.ts'

const { large, medium, small, minimal } = headroomLoadLimits

const largestRoom = roomRatioText(large)

export const headroomLimitLines: LimitLines = {
  lines: [
    { value: large, label: bandRooms.large },
    { value: medium, label: roomRatioText(medium) },
    { value: small, label: roomRatioText(small) },
    { value: minimal, label: roomRatioText(minimal) },
  ],
  summary: `Headroom lines: ${bandRooms.large} up to ${large}% load, ${bandRooms.medium} up to ${medium}%, ${bandRooms.small} up to ${small}%, ${bandRooms.minimal} under ${minimal}%, ${bandRooms.saturated} from ${minimal}%; a point that lost events has ${bandRooms.saturated} at any load.`,
}

export const headroomHowToRead = `Each dashed headroom line is labeled with the room left under it, ${roomRuleText}: ${bandRooms.large} up to ${large}% load, ${bandRooms.medium} up to ${medium}%, ${bandRooms.small} up to ${small}% and ${bandRooms.minimal} under ${minimal}%. From ${minimal}% a point has ${bandRooms.saturated}: events wait in a queue and UI latency grows. The headroom lines read load alone: a point that lost events has ${bandRooms.saturated}, whatever headroom line it sits under. Room ${largestRoom} does not prove the library would cope with a ${largestRoom} slower device; that was not measured.`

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
  return `${listText(labels)} lost events below ${minimal}% load; a point that lost events has ${bandRooms.saturated}, whatever headroom line it sits under.`
}
