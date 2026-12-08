import { describe, expect, it } from 'vitest'
import manifest from '../../package.json' with { type: 'json' }
import { technologyHookNames } from '../kit/contractNames.ts'
import { findTechnology, technologyCatalog } from './catalog.ts'

const folders = Object.keys(import.meta.glob('./*/meta.ts')).map((path) => path.split('/')[1])

const hookNames = technologyHookNames

const exactVersion = /^\d+\.\d+\.\d+$/

const dependencies: Readonly<Record<string, string>> = manifest.dependencies

describe('technology catalog', () => {
  it('has one entry per technology folder, named after the folder', () => {
    expect(technologyCatalog.map((entry) => entry.meta.id).toSorted()).toEqual(folders.toSorted())
    expect(folders.length).toBeGreaterThan(1)
  })

  it('keeps ids unique', () => {
    const ids = technologyCatalog.map((entry) => entry.meta.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('describes every technology with a label, packages and equality tools', () => {
    for (const { meta } of technologyCatalog) {
      expect(meta.label.length, meta.id).toBeGreaterThan(0)
      expect(Array.isArray(meta.packages), meta.id).toBe(true)
      expect(Array.isArray(meta.equalityTools), meta.id).toBe(true)
      for (const tool of meta.equalityTools) {
        expect(tool.api.length, meta.id).toBeGreaterThan(0)
        expect(tool.docs, `${meta.id} ${tool.api}`).toMatch(/^https:\/\//)
      }
    }
  })

  it('pins every package a technology lists as an exact runtime dependency', () => {
    for (const { meta } of technologyCatalog) {
      for (const name of meta.packages) {
        expect(dependencies[name], `${meta.id} ${name}`).toMatch(exactVersion)
      }
    }
  })

  it('loads the bindings of every technology with all fifteen hooks', async () => {
    for (const entry of technologyCatalog) {
      const bindings = await entry.loadBindings()
      expect(Object.keys(bindings.hooks).sort(), entry.meta.id).toEqual([...hookNames].sort())
      for (const name of hookNames) {
        expect(typeof Reflect.get(bindings.hooks, name), `${entry.meta.id} ${name}`).toBe(
          'function',
        )
      }
      expect(typeof bindings.open, entry.meta.id).toBe('function')
    }
  })

  it('finds a technology by id and nothing for an unknown id', () => {
    expect(findTechnology('reference')?.meta.packages).toEqual([])
    for (const { meta } of technologyCatalog) expect(findTechnology(meta.id)?.meta).toBe(meta)
    expect(findTechnology('missing')).toBeUndefined()
  })
})
