import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import type { FactorScale } from '../../../analysis/severity.ts'
import { maxSeverity } from '../../../analysis/severity.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { heatChipAt } from '../../palette/heat.ts'
import { amountFormatter } from '../../sections/heatmap/factorAmounts.ts'
import type { ScaleUse } from '../../sections/heatmap/factorScales.ts'
import { factorScaleUses, limitsGrowWithCpu } from '../../sections/heatmap/factorScales.ts'
import { factorLabels } from '../../sections/heatmap/factorText.ts'
import { emulatedCpuSlowdown } from '../facts/harnessFacts.ts'
import { TitleRule } from '../../ui/TitleRule.tsx'
import { FactorList } from '../prose.tsx'

const severityStops = Array.from({ length: maxSeverity + 1 }, (_, stop) => stop)

const anchorSubscripts = ['₀', '₁', '₂', '₃', '₄'] as const

function AnchorName({ stop }: { stop: number }) {
  return <span className="whitespace-nowrap">a{anchorSubscripts[stop]}</span>
}

const baseCpuSlowdown = 1

type AnchorRow = { key: string; label: string | null; use: ScaleUse }

type AnchorGroup = {
  key: string
  title: string
  scale: FactorScale
  factors: readonly CurrentFactor[]
  rows: readonly AnchorRow[]
}

function interpolationText({ interpolation }: FactorScale) {
  return interpolation === 'logarithmic' ? 'log scale' : 'linear'
}

function anchorsKey(scale: FactorScale) {
  return `${scale.interpolation}:${scale.anchors.join('/')}`
}

function rangeText({ scale, unit }: ScaleUse) {
  const format = amountFormatter(unit, scale.anchors)
  const [first, , , , last] = scale.anchors
  return `${format(first)} to ${format(last)}`
}

function ratioGroups(): AnchorGroup[] {
  const groups = new Map<string, { scale: FactorScale; use: ScaleUse; factors: CurrentFactor[] }>()
  for (const factor of shownFactors) {
    for (const use of factorScaleUses(factor, baseCpuSlowdown)) {
      if (use.role === 'limit') continue
      const key = anchorsKey(use.scale)
      const group = groups.get(key) ?? { scale: use.scale, use, factors: [] }
      group.factors.push(factor)
      groups.set(key, group)
    }
  }
  return [...groups.entries()].map(([key, group]) => ({
    key,
    title: groups.size === 1 ? 'Ratios' : `Ratios, ${rangeText(group.use)}`,
    scale: group.scale,
    factors: group.factors,
    rows: [{ key, label: null, use: group.use }],
  }))
}

function limitRowsOf(factor: CurrentFactor): AnchorRow[] {
  const cpuSlowdowns = limitsGrowWithCpu(factor)
    ? [baseCpuSlowdown, emulatedCpuSlowdown]
    : [baseCpuSlowdown]
  return cpuSlowdowns.flatMap((cpuSlowdown) =>
    factorScaleUses(factor, cpuSlowdown)
      .filter((use) => use.role === 'limit')
      .map((use) => ({
        key: `${factor}-${cpuSlowdown}`,
        label: cpuSlowdowns.length > 1 ? `At CPU ×${cpuSlowdown}` : null,
        use,
      })),
  )
}

function limitGroups(): AnchorGroup[] {
  return shownFactors.flatMap((factor) => {
    const rows = limitRowsOf(factor)
    const [first] = rows
    if (first === undefined) return []
    return [
      {
        key: factor,
        title: `${factorLabels[factor]} limit`,
        scale: first.use.scale,
        factors: [],
        rows,
      },
    ]
  })
}

const ratioAnchorGroups = ratioGroups()

const anchorGroups = [...ratioAnchorGroups, ...limitGroups()]

function AnchorCells({ use }: { use: ScaleUse }) {
  const { anchors } = use.scale
  const format = amountFormatter(use.unit, anchors)
  return (
    <tr>
      {anchors.map((anchor, stop) => (
        <td
          key={anchor}
          className="h-7 px-1 text-center text-[0.6875rem] font-bold whitespace-nowrap min-[400px]:text-xs sm:text-[0.8125rem]"
          style={heatChipAt(stop)}
        >
          {format(anchor)}
        </td>
      ))}
    </tr>
  )
}

function RowLabel({ text }: { text: string }) {
  return (
    <tr>
      <th
        scope="row"
        colSpan={severityStops.length}
        className="pt-1.5 pb-0.5 text-left text-xs font-normal text-ink-muted"
      >
        {text}
      </th>
    </tr>
  )
}

function GroupRows({ group }: { group: AnchorGroup }) {
  return (
    <tbody>
      <tr>
        <th
          scope="rowgroup"
          colSpan={severityStops.length}
          className="pt-4 pb-1.5 text-left align-bottom font-normal"
        >
          <span className="flex items-baseline gap-x-2">
            <span className="min-w-0 font-bold">{group.title}</span>
            <span className="shrink-0 text-xs text-ink-muted">
              {interpolationText(group.scale)}
            </span>
            <TitleRule />
          </span>
          {group.factors.length === 0 ? null : (
            <span className="mt-1 block">
              <FactorList factors={group.factors} />
            </span>
          )}
        </th>
      </tr>
      {group.rows.flatMap((row) => [
        row.label === null ? null : <RowLabel key={`${row.key}-label`} text={row.label} />,
        <AnchorCells key={row.key} use={row.use} />,
      ])}
    </tbody>
  )
}

export function AnchorTable() {
  return (
    <table className="w-full max-w-xl table-fixed border-separate border-spacing-x-1 border-spacing-y-0 text-sm">
      <caption className="pb-1 text-left text-xs text-ink-muted">
        <span aria-hidden="true">
          <span className="whitespace-nowrap">
            value v ≤ <AnchorName stop={0} /> → 0
          </span>{' '}
          ·{' '}
          <span className="whitespace-nowrap">
            v ≥ <AnchorName stop={maxSeverity} /> → {maxSeverity}
          </span>
        </span>
        <span className="sr-only">
          The value at which a factor reaches each severity: at or below the first anchor 0, at or
          above the last {maxSeverity}
        </span>
        {ratioAnchorGroups.length === 1 ? '; every ratio shares one set of anchors.' : null}
      </caption>
      <thead>
        <tr>
          {severityStops.map((stop) => (
            <th
              key={stop}
              scope="col"
              className="pb-0.5 text-center text-xs font-normal whitespace-nowrap text-ink-muted"
            >
              <span aria-hidden="true">
                <AnchorName stop={stop} /> → {stop}
              </span>
              <span className="sr-only">Severity {stop}</span>
            </th>
          ))}
        </tr>
      </thead>
      {anchorGroups.map((group) => (
        <GroupRows key={group.key} group={group} />
      ))}
    </table>
  )
}
