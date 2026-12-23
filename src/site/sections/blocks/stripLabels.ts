import { sharePercentText } from '../../ui/meterStyle.ts'

export type StripLabelSize = {
  share: number
  ch: number
}

const gapCh = 1

const labelFontRem = 0.6875

const chPerFontSize = 0.62

export function stripLabelFontSize(labels: readonly StripLabelSize[]) {
  const totalCh = labels.reduce((sum, { ch }) => sum + ch + gapCh, -gapCh)
  const widest = 100 / (Math.max(1, totalCh) * chPerFontSize)
  return `min(${labelFontRem}rem, ${widest.toFixed(2)}cqi)`
}

function centerOf({ share }: StripLabelSize) {
  return sharePercentText(share)
}

function middleOf(left: StripLabelSize, right: StripLabelSize) {
  return sharePercentText((left.share + right.share) / 2)
}

function preferredLeftOf(labels: readonly StripLabelSize[], index: number) {
  const label = labels[index]
  if (label === undefined) return '0px'
  const previous = labels[index - 1]
  const next = labels[index + 1]
  const lowest = previous === undefined ? '0px' : `${middleOf(previous, label)} + ${gapCh / 2}ch`
  const highest =
    next === undefined
      ? `100% - ${label.ch}ch`
      : `${middleOf(label, next)} - ${label.ch + gapCh / 2}ch`
  return `min(max(${centerOf(label)} - ${label.ch / 2}ch, ${lowest}), ${highest})`
}

export function stripLabelLefts(labels: readonly StripLabelSize[]): string[] {
  const pushedRight: string[] = []
  labels.forEach((_, index) => {
    const previous = labels[index - 1]
    const lowest =
      previous === undefined ? '0px' : `${pushedRight[index - 1]} + ${previous.ch + gapCh}ch`
    pushedRight.push(`max(${preferredLeftOf(labels, index)}, ${lowest})`)
  })
  const lefts: string[] = []
  for (let index = labels.length - 1; index >= 0; index -= 1) {
    const ch = labels[index]?.ch ?? 0
    const highest = index === labels.length - 1 ? `100% - ${ch}ch` : `${lefts[0]} - ${ch + gapCh}ch`
    lefts.unshift(`min(${pushedRight[index]}, ${highest})`)
  }
  return lefts
}
