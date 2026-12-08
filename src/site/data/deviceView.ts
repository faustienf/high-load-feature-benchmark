import type { Pass } from '../../results/passTypes.ts'
import type { PublishedPass } from './publishedData.ts'
import { headerOf, scenarioEntryOf } from './publishPasses.ts'

export const deviceFolder = 'device'

export function deviceViewOf(pass: Pass): PublishedPass {
  return {
    header: headerOf(pass),
    scenarios: pass.scenarios.map((results) => {
      const entry = scenarioEntryOf(pass, results)
      return { ...entry, file: `${deviceFolder}/${pass.id}/${entry.key}.json`, results }
    }),
    downloads: [],
  }
}
