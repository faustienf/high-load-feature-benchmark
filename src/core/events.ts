import { computeVisibleIds } from './derive.ts'
import { itemAt } from './itemAt.ts'
import type { Random } from './random.ts'
import type { StreamName } from './ticks.ts'
import type { BenchEvent, Filter, Presence, PresenceFilter, State, User } from './types.ts'
import { isOnline } from './users.ts'

const maxScoreDelta = 40
const maxCounterDelta = 3
const negativeBelow = 0.5
const awayWhenLeavingBelow = 0.55
const comebackScore = { min: 50, max: 800 }

function filterOf(presence: PresenceFilter, minScore = 0, isFollowedOnly = false): Filter {
  return { presence, minScore, isFollowedOnly }
}

export const filterCycle: readonly Readonly<Filter>[] = [
  filterOf('available'),
  filterOf('all', 500),
  filterOf('all', 0, true),
  filterOf('away'),
  filterOf('available', 200),
]

export type DrawContext = {
  random: Random
  state: State
  index: number
}

type EventDraw = (context: DrawContext) => BenchEvent | null

function drawIndex(random: Random, length: number) {
  return random.int(0, length - 1)
}

function drawSignedDelta(random: Random, maxMagnitude: number) {
  const magnitude = random.int(1, maxMagnitude)
  return random.fraction() < negativeBelow ? -magnitude : magnitude
}

function drawDeltaKeepingNonNegative(random: Random, current: number, maxMagnitude: number) {
  const delta = drawSignedDelta(random, maxMagnitude)
  return current + delta < 0 ? -delta : delta
}

function drawItem<Item>(random: Random, items: readonly Item[]): Item | undefined {
  return items[drawIndex(random, items.length)]
}

function findFromIndex<Item>(
  items: readonly Item[],
  start: number,
  accept: (item: Item) => boolean,
) {
  for (let step = 0; step < items.length; step += 1) {
    const item = itemAt(items, (start + step) % items.length)
    if (accept(item)) return item
  }
  return undefined
}

function drawNextPresence(random: Random, current: Presence): Presence {
  if (current !== 'available') return 'available'
  return random.fraction() < awayWhenLeavingBelow ? 'away' : 'offline'
}

function drawScoreAfterPresence(random: Random, user: User, presence: Presence) {
  if (presence === 'offline') return 0
  if (user.score !== 0) return user.score
  return random.int(comebackScore.min, comebackScore.max)
}

const drawScore: EventDraw = ({ random, state: { users } }) => {
  const user = findFromIndex(users, drawIndex(random, users.length), isOnline)
  if (user === undefined) return null
  return {
    type: 'score',
    id: user.id,
    delta: drawDeltaKeepingNonNegative(random, user.score, maxScoreDelta),
  }
}

const drawPresenceChange: EventDraw = ({ random, state: { users } }) => {
  const user = drawItem(random, users)
  if (user === undefined) return null
  const presence = drawNextPresence(random, user.presence)
  const score = drawScoreAfterPresence(random, user, presence)
  return { type: 'presence', id: user.id, presence, score }
}

const drawFollow: EventDraw = ({ random, state }) => {
  const id = drawIndex(random, state.users.length)
  return { type: 'follow', id, isFollowed: !state.followedIds.includes(id) }
}

const drawSelect: EventDraw = ({ random, state }) => {
  const visibleIds = computeVisibleIds(state.users, () => state.followedIds, state)
  const candidates = visibleIds.filter((id) => id !== state.selectedId)
  if (candidates.length === 0) {
    return { type: 'select', id: (state.selectedId + 1) % state.users.length }
  }
  return { type: 'select', id: random.pick(candidates) }
}

const drawFeatureCounter: EventDraw = ({ random, state: { features } }) => {
  const feature = drawItem(random, features)
  if (feature === undefined) return null
  const delta = drawDeltaKeepingNonNegative(random, feature.counter, maxCounterDelta)
  return { type: 'featureCounter', id: feature.id, delta }
}

const drawRequestStart: EventDraw = ({ random, state: { features } }) => {
  const start = drawIndex(random, features.length)
  const idle = findFromIndex(features, start, (feature) => feature.status !== 'loading')
  return idle === undefined ? null : { type: 'requestStart', id: idle.id }
}

const streamDraws: Readonly<Record<StreamName, EventDraw>> = {
  score: drawScore,
  presence: drawPresenceChange,
  follow: drawFollow,
  filter: ({ index }) => ({
    type: 'filter',
    filter: { ...itemAt(filterCycle, index % filterCycle.length) },
  }),
  sort: ({ state }) => ({ type: 'sort', sort: state.sort === 'score' ? 'name' : 'score' }),
  select: drawSelect,
  leaderboard: ({ state }) => ({ type: 'leaderboard', isOpen: !state.isLeaderboardOpen }),
  clock: ({ state }) => ({ type: 'clock', seconds: state.clockSeconds + 1 }),
  unread: () => ({ type: 'unread', delta: 1 }),
  featureCounter: drawFeatureCounter,
  requestStart: drawRequestStart,
}

export function drawStreamEvent(stream: StreamName, context: DrawContext): BenchEvent | null {
  return streamDraws[stream](context)
}
