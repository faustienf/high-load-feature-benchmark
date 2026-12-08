import { getAppSize } from '../../core/appLoad.ts'

const compactNumber = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

export function compactCount(value: number) {
  return compactNumber.format(value)
}

export function subscriptionCount(scale: number) {
  return compactCount(getAppSize(scale).subscriptions)
}

export function subscriptionsText(scale: number) {
  return `${subscriptionCount(scale)} subscriptions`
}

export function subscriptionsShortText(scale: number) {
  return `${subscriptionCount(scale)} subs`
}
