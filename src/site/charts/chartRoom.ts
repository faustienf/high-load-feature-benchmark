const roomyRem = 27
const plotHeightsPx = { narrow: 208, roomy: 264 } as const

const widestAxisLabelRem = 4.6
const groupGapRem = 0.8
const labelGapRem = 0.375

const charPerRem = 0.6
const valueTextRem = 0.75
const nameTextRem = 0.6875
const nameMarkerRem = 0.75

export const longestValueText = 8

export type ChartRoom = {
  plotHeight: number
  hasGroupLabels: boolean
}

function longestWord(label: string) {
  return Math.max(...label.split(' ').map((word) => word.length))
}

function groupLabelRem(name: string) {
  return Math.max(
    longestValueText * charPerRem * valueTextRem,
    longestWord(name) * charPerRem * nameTextRem + nameMarkerRem,
  )
}

export function chartRoomOf(bodyRem: number, names: readonly string[]): ChartRoom {
  if (bodyRem < roomyRem) return { plotHeight: plotHeightsPx.narrow, hasGroupLabels: false }
  const groupStepRem = (bodyRem - widestAxisLabelRem + groupGapRem) / Math.max(names.length, 1)
  const namesBeforeAnother = names.slice(0, -1)
  return {
    plotHeight: plotHeightsPx.roomy,
    hasGroupLabels: namesBeforeAnother.every(
      (name) => groupLabelRem(name) + labelGapRem <= groupStepRem,
    ),
  }
}
