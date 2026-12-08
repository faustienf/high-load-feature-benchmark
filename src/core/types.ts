export const presences = ['available', 'away', 'offline'] as const
export type Presence = (typeof presences)[number]

export type PresenceFilter = 'all' | Exclude<Presence, 'offline'>

export type SortKey = 'score' | 'name'

export type FeatureStatus = 'idle' | 'loading' | 'ready'

export const sideEffectKinds = [
  'before',
  'after',
  'onSelectorChange',
  'onTransition',
  'async',
] as const
export type SideEffectKind = (typeof sideEffectKinds)[number]

const visibleListDerivedNames = ['visibleIds', 'visibleStats'] as const
const userTotalDerivedNames = ['presenceCounts', 'totalScore'] as const

export const derivedNames = [
  ...visibleListDerivedNames,
  ...userTotalDerivedNames,
  'topIds',
  'followedOnline',
  'selectedDetails',
] as const
export type DerivedName = (typeof derivedNames)[number]

const metricKinds = ['presenceCounts', 'totalScore', 'followedOnline', 'visibleStats'] as const
const listKinds = ['filterBar', 'grid', 'card'] as const
const asideKinds = ['leaderboard', 'leaderboardRow', 'selected'] as const
const tickerKinds = ['badge', 'clock'] as const

export const boardComponentKinds = [
  'board',
  ...metricKinds,
  ...listKinds,
  ...asideKinds,
  ...tickerKinds,
] as const

export const componentKinds = [...boardComponentKinds, 'appComponent'] as const
export type ComponentKind = (typeof componentKinds)[number]

export type User = {
  id: number
  name: string
  presence: Presence
  score: number
}

export type Filter = {
  presence: PresenceFilter
  minScore: number
  isFollowedOnly: boolean
}

export type Feature = {
  id: number
  counter: number
  status: FeatureStatus
  data: number
}

export type SideEffect = {
  id: number
  kind: SideEffectKind
  featureId: number
}

export type BoardData = {
  users: User[]
  followedIds: number[]
}

export type BoardControls = {
  filter: Filter
  sort: SortKey
  selectedId: number
  isLeaderboardOpen: boolean
}

export type TickerData = {
  clockSeconds: number
  unread: number
}

export type State = BoardData & BoardControls & TickerData & { features: Feature[] }

export type EventPayloads = {
  score: { id: number; delta: number }
  presence: { id: number; presence: Presence; score: number }
  follow: { id: number; isFollowed: boolean }
  filter: { filter: Filter }
  sort: { sort: SortKey }
  select: { id: number }
  leaderboard: { isOpen: boolean }
  clock: { seconds: number }
  unread: { delta: number }
  featureCounter: { id: number; delta: number }
  requestStart: { id: number }
  requestDone: { id: number; data: number }
}

export type EventType = keyof EventPayloads

const isAppEventType: Readonly<Record<EventType, boolean>> = {
  score: false,
  presence: false,
  follow: false,
  filter: false,
  sort: false,
  select: false,
  leaderboard: false,
  clock: false,
  unread: false,
  featureCounter: true,
  requestStart: true,
  requestDone: true,
}

function isEventType(name: string): name is EventType {
  return Object.hasOwn(isAppEventType, name)
}

export const eventTypes: readonly EventType[] = Object.keys(isAppEventType).filter(isEventType)

export const appEventTypes = eventTypes.filter((type) => isAppEventType[type])

export type BenchEventOf<Type extends EventType> = {
  [Key in Type]: { type: Key } & EventPayloads[Key]
}[Type]

export type BenchEvent = BenchEventOf<EventType>

type Timed<Fields> = { atMs: number } & Fields

export type ScheduledEvent = Timed<{ event: BenchEvent; touches: DerivedName[] }>

export type Checkpoint = Timed<{ eventIndex: number; state: State }>

export type Schedule = {
  initialState: State
  finalState: State
  events: ScheduledEvent[]
  checkpoints: Checkpoint[]
  unreadAtMs: number[]
  sideEffects: SideEffect[]
}

export type Scenario = {
  userCount: number
  scale: number
  warmupMs: number
  durationMs: number
  startScoreRate: number
  endScoreRate: number
  cpuSlowdown: number
}

export type PresenceCounts = Record<Presence, number>

export type VisibleStats = {
  count: number
  averageScore: number
}

export type SelectedDetails = User & { isFollowed: boolean }

export type CardView = SelectedDetails & { isSelected: boolean }

export type LeaderboardRowView = Pick<User, 'id' | 'name' | 'score'> & { rank: number }

export type AppComponentNumberRead = 'bucketA' | 'dataC' | 'bucketD'
export type AppComponentStatusRead = 'statusB' | 'statusE'
export type AppComponentRead = AppComponentNumberRead | AppComponentStatusRead

export type AppComponentView = { id: number } & Record<AppComponentNumberRead, number> &
  Record<AppComponentStatusRead, FeatureStatus>

type ValueView = { value: number }

type MetricViews = {
  presenceCounts: PresenceCounts
  totalScore: ValueView
  followedOnline: ValueView
  visibleStats: VisibleStats
}

type ListViews = {
  filterBar: Filter & { sort: SortKey }
  grid: readonly number[]
  card: CardView
}

type AsideViews = {
  leaderboard: readonly number[]
  leaderboardRow: LeaderboardRowView
  selected: SelectedDetails | null
}

type TickerViews = {
  badge: { unread: number }
  clock: { seconds: number }
}

export type Views = { board: null; appComponent: AppComponentView } & MetricViews &
  ListViews &
  AsideViews &
  TickerViews
