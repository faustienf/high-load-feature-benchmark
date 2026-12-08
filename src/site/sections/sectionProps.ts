import type { ReactNode } from 'react'
import type { PublishedPass } from '../data/publishedData.ts'
import type { ScenarioData } from '../data/scenarioData.ts'
import type { Palette } from '../palette/palette.ts'
import type { DatasetChoice } from '../state/datasetChoice.ts'

export type SectionProps = {
  dataset: DatasetChoice
  data: ScenarioData
  published: PublishedPass
  visibleTechnologies: readonly string[]
  palette: Palette
  cpu: number
  cpuControl: ReactNode
}
