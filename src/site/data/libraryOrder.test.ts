import { expect, it } from 'vitest'
import { technologyMetas } from '../../technologies/metas.ts'
import { inLibraryOrder } from './libraryOrder.ts'

const published = ['reatom', 'redux', 'jotai', 'nanostores', 'zustand', 'xstate', 'tanstack-query']

it('keeps the two violets, Reatom and Redux Toolkit, apart in the pass and in the catalog', () => {
  const catalog = technologyMetas.map(({ id }) => id)
  for (const ids of [published, catalog]) {
    const shown = inLibraryOrder(ids)
    expect(shown).toHaveLength(ids.length)
    expect(Math.abs(shown.indexOf('reatom') - shown.indexOf('redux'))).toBeGreaterThan(1)
  }
})

it('puts a library without a place after the others, in the order given', () => {
  expect(inLibraryOrder(['valtio', 'redux', 'mobx', 'reatom'])).toEqual([
    'reatom',
    'redux',
    'valtio',
    'mobx',
  ])
})
