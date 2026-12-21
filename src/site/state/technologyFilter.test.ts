import { describe, expect, test } from 'vitest'
import {
  createTechnologyFilter,
  hiddenTechnologiesKey,
  pickedTechnologiesKey,
} from './technologyFilter.ts'
import { fakeStorage, fakeUrl } from './testing.ts'

const known = ['reatom', 'redux', 'jotai', 'zustand']

function stored(hidden: string[]) {
  return { [hiddenTechnologiesKey]: JSON.stringify(hidden) }
}

describe('the first selection', () => {
  test('shows every technology when nothing is set', () => {
    const filter = createTechnologyFilter(known, fakeUrl(), fakeStorage())
    expect(filter.getSnapshot()).toEqual(known)
  })

  test('takes a link before the stored choice, in pass order', () => {
    const filter = createTechnologyFilter(
      known,
      fakeUrl('?tech=zustand,reatom'),
      fakeStorage(stored(['reatom'])),
    )
    expect(filter.getSnapshot()).toEqual(['reatom', 'zustand'])
  })

  test('falls back to the stored hidden list without a link', () => {
    const filter = createTechnologyFilter(known, fakeUrl('?cpu=4'), fakeStorage(stored(['redux'])))
    expect(filter.getSnapshot()).toEqual(['reatom', 'jotai', 'zustand'])
  })

  test('ignores unknown ids and shows all when a link names none it knows', () => {
    expect(
      createTechnologyFilter(known, fakeUrl('?tech=mobx,jotai'), fakeStorage()).getSnapshot(),
    ).toEqual(['jotai'])
    expect(
      createTechnologyFilter(known, fakeUrl('?tech=mobx'), fakeStorage()).getSnapshot(),
    ).toEqual(known)
  })

  test('shows every technology when the libraries picked elsewhere are all missing here', () => {
    const storage = fakeStorage()
    const runPageFilter = createTechnologyFilter([...known, 'reference'], fakeUrl(), storage)
    runPageFilter.showOnly('reference')
    expect(storage.read(pickedTechnologiesKey)).toBe('["reference"]')
    expect(createTechnologyFilter(known, fakeUrl(), storage).getSnapshot()).toEqual(known)
    runPageFilter.showOnly('jotai')
    expect(createTechnologyFilter(known, fakeUrl(), storage).getSnapshot()).toEqual(['jotai'])
  })

  test('survives a stored value that is not a list', () => {
    const storage = fakeStorage({ [hiddenTechnologiesKey]: '{oops' })
    expect(createTechnologyFilter(known, fakeUrl(), storage).getSnapshot()).toEqual(known)
  })

  test('opening a link writes nothing', () => {
    const url = fakeUrl('?tech=redux')
    const storage = fakeStorage(stored(['jotai']))
    createTechnologyFilter(known, url, storage)
    expect(url.writes).toBe(0)
    expect(storage.writes).toBe(0)
  })
})

describe('changing the selection', () => {
  test('a toggle writes the link and the hidden list', () => {
    const url = fakeUrl('?cpu=4')
    const storage = fakeStorage()
    const filter = createTechnologyFilter(known, url, storage)
    filter.toggle('redux')
    expect(filter.getSnapshot()).toEqual(['reatom', 'jotai', 'zustand'])
    expect(url.search).toBe('?cpu=4&tech=reatom,jotai,zustand')
    expect(storage.read(hiddenTechnologiesKey)).toBe('["redux"]')
  })

  test('showing all removes the parameter and the hidden list', () => {
    const url = fakeUrl('?tech=redux')
    const storage = fakeStorage(stored(['jotai']))
    const filter = createTechnologyFilter(known, url, storage)
    filter.showAll()
    expect(url.search).toBe('')
    expect(storage.read(hiddenTechnologiesKey)).toBeNull()
  })

  test('showing none keeps no parameter, so a reload stays empty', () => {
    const url = fakeUrl()
    const storage = fakeStorage()
    const filter = createTechnologyFilter(known, url, storage)
    filter.showNone()
    expect(filter.getSnapshot()).toEqual([])
    expect(url.search).toBe('')
    expect(createTechnologyFilter(known, url, storage).getSnapshot()).toEqual([])
  })

  test('only and invert pick from the known technologies', () => {
    const filter = createTechnologyFilter(known, fakeUrl(), fakeStorage())
    filter.showOnly('jotai')
    expect(filter.getSnapshot()).toEqual(['jotai'])
    filter.invert()
    expect(filter.getSnapshot()).toEqual(['reatom', 'redux', 'zustand'])
  })

  test('keeps hidden ids that belong to other passes', () => {
    const storage = fakeStorage(stored(['mobx']))
    const filter = createTechnologyFilter(known, fakeUrl(), storage)
    filter.toggle('reatom')
    expect(storage.read(hiddenTechnologiesKey)).toBe('["reatom","mobx"]')
  })

  test('notifies subscribers once per real change', () => {
    const filter = createTechnologyFilter(known, fakeUrl(), fakeStorage())
    let calls = 0
    const unsubscribe = filter.subscribe(() => {
      calls += 1
    })
    filter.showAll()
    filter.toggle('jotai')
    unsubscribe()
    filter.toggle('jotai')
    expect(calls).toBe(1)
  })
})
