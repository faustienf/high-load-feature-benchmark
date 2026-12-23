import { listText } from '../../format/listText.ts'
import { countText } from '../../format/numberText.ts'

const noBreakSpace = '\u00a0'

export const captionUsersText = 'at each user count'

export function usersText(userCount: number) {
  return `${countText(userCount)}${noBreakSpace}users`
}

export function userCountsText(userCounts: readonly number[]) {
  return listText(userCounts.map(countText))
}

function inSweepOrder(userCounts: readonly number[], allUserCounts: readonly number[]) {
  return allUserCounts.filter((userCount) => userCounts.includes(userCount))
}

export function namedUserCountsText(
  userCounts: readonly number[],
  allUserCounts: readonly number[],
) {
  return `${userCountsText(inSweepOrder(userCounts, allUserCounts))}${noBreakSpace}users`
}

export function atUserCountsText(userCounts: readonly number[], allUserCounts: readonly number[]) {
  const ordered = inSweepOrder(userCounts, allUserCounts)
  if (ordered.length >= 2 && ordered.length === allUserCounts.length) return 'at every user count'
  return `at ${namedUserCountsText(ordered, allUserCounts)}`
}

export function userPathText(userCounts: readonly number[]) {
  return `${userCounts.map(countText).join(`${noBreakSpace}→${noBreakSpace}`)}${noBreakSpace}users`
}

export function userSpanText(allUserCounts: readonly number[]) {
  const first = allUserCounts[0]
  const last = allUserCounts.at(-1)
  if (first === undefined || last === undefined) return ''
  if (first === last) return usersText(first)
  return `${countText(first)}${noBreakSpace}→${noBreakSpace}${usersText(last)}`
}
