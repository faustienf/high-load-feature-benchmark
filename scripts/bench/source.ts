import { execFileSync } from 'node:child_process'
import type { PassSource } from '../../src/results/passTypes.ts'

export type TreeState = {
  commit: string | null
  isDirty: boolean
}

export type SourceDecision = { source: PassSource } | { refusal: string }

function git(root: string, args: readonly string[]) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
}

function readCommit(root: string) {
  try {
    const commit = git(root, ['rev-parse', '--verify', '--quiet', 'HEAD']).trim()
    return commit === '' ? null : commit
  } catch {
    return null
  }
}

const outsideCheckout: TreeState = { commit: null, isDirty: true }

export function readTreeState(root: string): TreeState {
  try {
    return {
      commit: readCommit(root),
      isDirty: git(root, ['status', '--porcelain', '--untracked-files=normal']).trim() !== '',
    }
  } catch {
    return outsideCheckout
  }
}

export function isSameTree(before: TreeState, after: TreeState) {
  return before.commit === after.commit && before.isDirty === after.isDirty
}

export function buildSourceOf(root: string): PassSource {
  const tree = readTreeState(root)
  return { commit: tree.commit, isDraft: tree.commit === null || tree.isDirty }
}

export function decideSource(tree: TreeState, allowDirty: boolean): SourceDecision {
  if (allowDirty) return { source: { commit: tree.commit, isDraft: true } }
  if (tree.commit === null) {
    return {
      refusal:
        'the tree has no commit: commit first, or pass --allow-dirty for a draft that is never published',
    }
  }
  if (tree.isDirty) {
    return {
      refusal:
        'the tree has uncommitted changes: commit or stash them, or pass --allow-dirty for a draft that is never published',
    }
  }
  return { source: { commit: tree.commit, isDraft: false } }
}
