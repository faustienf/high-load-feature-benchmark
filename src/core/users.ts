import { byAscending } from './byAscending.ts'
import type { Random } from './random.ts'
import type { Presence, User } from './types.ts'

const nameSyllables = 'ka mi ra lu na te so vi el an ri sa do ly ve zo'.split(' ')
const minSyllables = 2
const maxSyllables = 3
const maxInitialScore = 3000
const availableBelow = 0.55
const awayBelow = 0.65

export const followedCount = 24

export function isOnline(user: User) {
  return user.presence !== 'offline'
}

function capitalize(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1)
}

function drawName(random: Random) {
  const syllableCount = random.int(minSyllables, maxSyllables)
  let name = ''
  for (let syllable = 0; syllable < syllableCount; syllable += 1) {
    name += random.pick(nameSyllables)
  }
  return capitalize(name)
}

function drawPresence(random: Random): Presence {
  const roll = random.fraction()
  if (roll < availableBelow) return 'available'
  if (roll < awayBelow) return 'away'
  return 'offline'
}

function drawInitialScore(random: Random, presence: Presence) {
  if (presence === 'offline') return 0
  return Math.round(random.fraction() ** 2 * maxInitialScore)
}

function drawUser(random: Random, id: number): User {
  const presence = drawPresence(random)
  const name = drawName(random)
  const score = drawInitialScore(random, presence)
  return { id, name, score, presence }
}

export function createUsers(random: Random, count: number): User[] {
  const users: User[] = []
  for (let id = 0; id < count; id += 1) users.push(drawUser(random, id))
  return users
}

export function createFollowedIds(random: Random, userCount: number): number[] {
  const target = Math.min(followedCount, userCount)
  const ids = new Set<number>()
  while (ids.size < target) ids.add(random.int(0, userCount - 1))
  return [...ids].sort(byAscending)
}
