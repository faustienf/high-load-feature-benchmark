import { useState } from 'react'
import type { ReactNode } from 'react'
import type { ValueUnit } from '../../../analysis/formatValue.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import type { ChartPoints } from '../../charts/chartColumns.ts'
import type {
  ChartCategory,
  ChartSeries,
  LineChartLook,
  ValueAxis,
} from '../../charts/chartTypes.ts'
import { LineChartFigure } from '../../charts/LineChartFigure.tsx'
import { clampIndex } from '../../ui/clampIndex.ts'
import { Segmented } from '../../ui/Segmented.tsx'
import { useMediaQuery } from '../../ui/useMediaQuery.ts'
import { ViewSwitch } from '../../ui/ViewSwitch.tsx'
import { FactorTerm } from '../heatmap/FactorSymbol.tsx'
import { HowToRead } from '../HowToRead.tsx'
import type { MethodTarget } from '../MethodLink.tsx'
import { unitName } from './directionNote.ts'

export type ChartView = {
  title: string
  note: string
  axis: ValueAxis
  series: readonly ChartSeries[]
  passSeries: readonly ChartPoints[]
  howToRead: string
  look?: LineChartLook
  readoutNote?: string
  footnote?: string | null
}

export type MetricChart<Id extends string = string> = ChartView & {
  id: Id
  tab: string
  factor?: CurrentFactor
  method?: MethodTarget
  growth?: ChartView
}

export type ValueView = 'measured' | 'growth'

const growthLabel = '× first scale'

type GrowthSwitchProps = {
  title: string
  unit: ValueUnit
  view: ValueView
  onChange: (view: ValueView) => void
}

function GrowthSwitch({ title, unit, view, onChange }: GrowthSwitchProps) {
  return (
    <Segmented
      label={`${title} values`}
      size="compact"
      segmentClassName="min-w-8 px-2 max-sm:text-xs"
      options={[
        { value: 'measured', label: unitName(unit) },
        { value: 'growth', label: growthLabel },
      ]}
      value={view}
      onChange={onChange}
    />
  )
}

type FigureProps = {
  idPrefix: string
  chart: MetricChart
  categories: readonly ChartCategory[]
  selectedIndex: number
  onSelectIndex: (index: number) => void
  view: ValueView
  onViewChange: (view: ValueView) => void
  hasSideReadout?: boolean
  reservesSwitchRow?: boolean
}

export function MetricFigure({
  idPrefix,
  chart,
  categories,
  selectedIndex,
  onSelectIndex,
  view,
  onViewChange,
  hasSideReadout,
  reservesSwitchRow,
}: FigureProps) {
  const { growth } = chart
  const showsGrowth = view === 'growth' && growth !== undefined
  const shown: ChartView = showsGrowth ? growth : chart
  return (
    <LineChartFigure
      chartId={showsGrowth ? `${idPrefix}-${chart.id}-growth` : `${idPrefix}-${chart.id}`}
      title={shown.title}
      heading={
        chart.factor === undefined ? (
          chart.title
        ) : (
          <FactorTerm factor={chart.factor} name={chart.title} />
        )
      }
      note={shown.note}
      axis={shown.axis}
      categories={categories}
      series={shown.series}
      passSeries={shown.passSeries}
      look={shown.look}
      selectedIndex={selectedIndex}
      onSelectIndex={onSelectIndex}
      hasSideReadout={hasSideReadout}
      readoutNote={shown.readoutNote}
      reservesSwitchRow={reservesSwitchRow}
      viewSwitch={
        growth === undefined ? undefined : (
          <GrowthSwitch
            title={chart.title}
            unit={chart.axis.unit}
            view={view}
            onChange={onViewChange}
          />
        )
      }
    >
      {shown.footnote === null || shown.footnote === undefined ? null : (
        <p className="text-xs text-ink-muted">{shown.footnote}</p>
      )}
      <HowToRead method={chart.method}>
        <p>{shown.howToRead}</p>
      </HowToRead>
    </LineChartFigure>
  )
}

function TabLabel({ tab, factor }: Pick<MetricChart, 'tab' | 'factor'>) {
  if (factor === undefined) return tab
  return <FactorTerm factor={factor} name={tab} nameClassName="sr-only" />
}

function useChosenIndex(count: number) {
  const lastIndex = count - 1
  const [choice, setChoice] = useState<{ index: number | null; from: number }>({
    index: null,
    from: lastIndex,
  })
  if (choice.from !== lastIndex) setChoice({ index: null, from: lastIndex })
  const chosen = choice.from === lastIndex ? choice.index : null
  const select = (index: number) => setChoice({ index, from: lastIndex })
  return [clampIndex(chosen ?? lastIndex, count), select] as const
}

type MetricTabsProps<Id extends string> = {
  idPrefix: string
  switchLabel: string
  charts: readonly MetricChart<Id>[]
  categories: readonly ChartCategory[]
  hasSideReadout?: boolean
  leadOf?: (id: Id) => ReactNode
}

export function MetricTabs<Id extends string>({
  idPrefix,
  switchLabel,
  charts,
  categories,
  hasSideReadout = false,
  leadOf,
}: MetricTabsProps<Id>) {
  const [chosenId, setChosenId] = useState<Id | null>(null)
  const [selectedIndex, setSelectedIndex] = useChosenIndex(categories.length)
  const [views, setViews] = useState<Partial<Record<Id, ValueView>>>({})
  const chart = charts.find((candidate) => candidate.id === chosenId) ?? charts[0]
  if (chart === undefined) return null
  const lead = leadOf === undefined ? null : leadOf(chart.id)
  return (
    <div className="space-y-3">
      <ViewSwitch
        label={switchLabel}
        options={charts.map((candidate) => ({
          value: candidate.id,
          label: <TabLabel tab={candidate.tab} factor={candidate.factor} />,
        }))}
        value={chart.id}
        onChange={setChosenId}
      />
      {lead}
      <MetricFigure
        idPrefix={idPrefix}
        chart={chart}
        categories={categories}
        selectedIndex={selectedIndex}
        onSelectIndex={setSelectedIndex}
        view={views[chart.id] ?? 'measured'}
        onViewChange={(view) => setViews({ ...views, [chart.id]: view })}
        hasSideReadout={hasSideReadout}
      />
    </div>
  )
}

type GridCardProps = {
  idPrefix: string
  chart: MetricChart
  categories: readonly ChartCategory[]
  reservesSwitchRow: boolean
}

function GridCard({ idPrefix, chart, categories, reservesSwitchRow }: GridCardProps) {
  const [selectedIndex, setSelectedIndex] = useChosenIndex(categories.length)
  const [view, setView] = useState<ValueView>('measured')
  return (
    <MetricFigure
      idPrefix={idPrefix}
      chart={chart}
      categories={categories}
      selectedIndex={selectedIndex}
      onSelectIndex={setSelectedIndex}
      view={view}
      onViewChange={setView}
      reservesSwitchRow={reservesSwitchRow}
    />
  )
}

function rowPartnerOf<Chart>(charts: readonly Chart[], index: number) {
  return charts[index % 2 === 0 ? index + 1 : index - 1]
}

type MetricChartsProps<Id extends string> = {
  idPrefix: string
  switchLabel: string
  charts: readonly MetricChart<Id>[]
  categories: readonly ChartCategory[]
}

export function MetricCharts<Id extends string>(props: MetricChartsProps<Id>) {
  const isTwoColumns = useMediaQuery('twoColumns')
  if (!isTwoColumns) return <MetricTabs {...props} />
  const { idPrefix, charts, categories } = props
  return (
    <div className="grid grid-cols-2 gap-3">
      {charts.map((chart, index) => (
        <GridCard
          key={chart.id}
          idPrefix={idPrefix}
          chart={chart}
          categories={categories}
          reservesSwitchRow={
            chart.growth === undefined && rowPartnerOf(charts, index)?.growth !== undefined
          }
        />
      ))}
    </div>
  )
}
