import { batch } from 'nanostores'
import type { BenchEvent } from '../../kit/tech.ts'
import { storesAt } from './stores.ts'
import type { BoardStores, FeatureStores } from './stores.ts'

function withFollowState(followedIds: readonly number[], id: number, isFollowed: boolean) {
  const others = followedIds.filter((followedId) => followedId !== id)
  return isFollowed ? [...others, id] : others
}

export function applyEvent(
  board: BoardStores,
  features: readonly FeatureStores[],
  event: BenchEvent,
) {
  switch (event.type) {
    case 'score': {
      const { record } = storesAt(board.users, event.id)
      return record.setKey('score', record.get().score + event.delta)
    }
    case 'presence': {
      const { record } = storesAt(board.users, event.id)
      const { presence, score } = event
      return batch(() => {
        record.setKey('presence', presence)
        record.setKey('score', score)
      })
    }
    case 'follow': {
      const { followedIds } = board
      return followedIds.set(withFollowState(followedIds.get(), event.id, event.isFollowed))
    }
    case 'filter':
      return board.filter.set(event.filter)
    case 'sort':
      return board.sort.set(event.sort)
    case 'select':
      return board.selectedId.set(event.id)
    case 'leaderboard':
      return board.isLeaderboardOpen.set(event.isOpen)
    case 'clock':
      return board.clockSeconds.set(event.seconds)
    case 'unread':
      return board.unread.set(board.unread.get() + event.delta)
    case 'featureCounter': {
      const { counter } = storesAt(features, event.id)
      return counter.set(counter.get() + event.delta)
    }
    case 'requestStart':
      return storesAt(features, event.id).status.set('loading')
    case 'requestDone': {
      const feature = storesAt(features, event.id)
      feature.status.set('ready')
      return feature.data.set(event.data)
    }
  }
}
