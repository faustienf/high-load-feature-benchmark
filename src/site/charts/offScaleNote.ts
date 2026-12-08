import { listParts, listText } from '../format/listText.ts'
import type { TechnologyStyle } from '../palette/palette.ts'
import type { LineChartProps, ValueAxis } from './chartTypes.ts'
import type { FittedRange } from './outlierRange.ts'

export type NotePart = {
  text: string
  style: TechnologyStyle | null
}

export function nameParts(styles: readonly TechnologyStyle[]): NotePart[] {
  return listParts(styles).flatMap(({ item, separator }) => [
    { text: item.label, style: item },
    ...(separator === '' ? [] : [{ text: separator, style: null }]),
  ])
}

export type OffScaleWording = {
  lead: string
  wideOnly: string
}

export function offScaleWording(
  outlierCount: number,
  highest: string,
  showsAll: boolean,
): OffScaleWording {
  const verb = outlierCount === 1 ? 'is' : 'are'
  if (showsAll) return { lead: ` ${verb} far above`, wideOnly: ' the rest' }
  return { lead: ` ${verb} above`, wideOnly: ` this range, up to ${highest}` }
}

export function offScaleSentence(labels: readonly string[], wording: OffScaleWording) {
  return `${listText(labels)}${wording.lead}${wording.wideOnly}`
}

export function highestText(
  { highest, highestIndex }: FittedRange,
  axis: ValueAxis,
  formatValueAt: LineChartProps['formatValueAt'],
) {
  const amount = formatValueAt(highestIndex, highest)
  return axis.countNoun === undefined ? amount : `${amount} ${axis.countNoun}`
}

export function offScaleAction(showsAll: boolean) {
  return showsAll ? 'Fit the rest' : 'Show all'
}
