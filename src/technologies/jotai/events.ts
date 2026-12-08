import { atom } from 'jotai'
import type { BenchEvent } from '../../kit/tech.ts'
import { atomsAt } from './atoms.ts'
import type { BoardAtoms, FeatureAtoms } from './atoms.ts'

function withFollowState(followedIds: readonly number[], id: number, isFollowed: boolean) {
  const others = followedIds.filter((followedId) => followedId !== id)
  return isFollowed ? [...others, id] : others
}

export function createDispatchAtom(board: BoardAtoms, features: readonly FeatureAtoms[]) {
  return atom(null, (_get, set, event: BenchEvent) => {
    switch (event.type) {
      case 'score': {
        const { delta } = event
        return set(atomsAt(board.users, event.id).record, (user) => ({
          ...user,
          score: user.score + delta,
        }))
      }
      case 'presence': {
        const { presence, score } = event
        return set(atomsAt(board.users, event.id).record, (user) => ({ ...user, presence, score }))
      }
      case 'follow': {
        const { id, isFollowed } = event
        return set(board.followedIds, (ids) => withFollowState(ids, id, isFollowed))
      }
      case 'filter':
        return set(board.filter, event.filter)
      case 'sort':
        return set(board.sort, event.sort)
      case 'select':
        return set(board.selectedId, event.id)
      case 'leaderboard':
        return set(board.isLeaderboardOpen, event.isOpen)
      case 'clock':
        return set(board.clockSeconds, event.seconds)
      case 'unread': {
        const { delta } = event
        return set(board.unread, (unread) => unread + delta)
      }
      case 'featureCounter': {
        const { delta } = event
        return set(atomsAt(features, event.id).counter, (counter) => counter + delta)
      }
      case 'requestStart':
        return set(atomsAt(features, event.id).status, 'loading')
      case 'requestDone': {
        const feature = atomsAt(features, event.id)
        set(feature.status, 'ready')
        return set(feature.data, event.data)
      }
    }
  })
}
