import { describe, expect, it } from 'vitest'
import passJson from '../../../results/passes/legacy-poc/pass.json' with { type: 'json' }
import { loadPass } from '../../results/loadPass.ts'
import { deviceViewOf } from './deviceView.ts'
import { headerOf, publishPasses } from './publishPasses.ts'

const pass = loadPass(passJson)

describe('device view', () => {
  it('lists the scenarios like the published data, with their results inline and no downloads', () => {
    const view = deviceViewOf(pass)
    const [published] = publishPasses([pass]).index.passes
    expect(view.header).toEqual(headerOf(pass))
    expect(view.downloads).toEqual([])
    expect(view.scenarios.map(({ key }) => key)).toEqual(published?.scenarios.map(({ key }) => key))
    view.scenarios.forEach((entry, index) => {
      expect(entry.file).toBe(`device/legacy-poc/${entry.key}.json`)
      expect(entry.results).toBe(pass.scenarios[index])
      expect(entry.runsPerCell).toBe(published?.scenarios[index]?.runsPerCell)
      expect(entry.scales).toEqual(published?.scenarios[index]?.scales)
    })
  })
})
