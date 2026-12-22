import { maxSeverity } from '../../../analysis/severity.ts'
import { scoreboardFor } from '../../data/scenarioData.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { ScoreChip } from '../../palette/ScoreChip.tsx'
import { resultsSections } from '../../results/resultsSections.ts'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { useScoreFactors } from '../../state/pageState.ts'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { FactorSymbol } from '../heatmap/FactorSymbol.tsx'
import { lowerCaseFactor } from '../heatmap/factorText.ts'
import { WorstFactorFormula } from '../heatmap/WorstFactorFormula.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import type { ProfileScore } from './factorProfile.ts'
import { factorProfilesOf, factorScoresOf, profileFactors } from './factorProfile.ts'
import { ProfileRadar } from './ProfileRadar.tsx'

const { id, title } = resultsSections.factorProfile

const severityStops = Array.from({ length: maxSeverity + 1 }, (_, stop) => stop)

function OverallScore({ overall }: { overall: ProfileScore }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="text-xs text-ink-muted">
        Score
      </span>
      <ScoreChip score={overall.score} />
      {overall.coverage === null ? null : (
        <span className="sr-only">, over {overall.coverage}</span>
      )}
    </span>
  )
}

const radiusRuler = `edge ${severityStops.join(' ─ ')} center`

function RadiusRuler() {
  return (
    <p className="text-xs leading-5 whitespace-nowrap text-ink-muted">
      <span aria-hidden="true">{radiusRuler}</span>
      <span className="sr-only">
        An axis reads 0 at the edge and {maxSeverity} at the center: the fuller the hexagon, the
        better.
      </span>
    </p>
  )
}

function AxisKey() {
  return (
    <div className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <RadiusRuler />
      <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs leading-5">
        {profileFactors.map((factor) => (
          <div key={factor} className="flex items-baseline gap-1.5">
            <dt className="text-sm text-ink">
              <FactorSymbol factor={factor} />
            </dt>
            <dd className="text-ink-muted">{lowerCaseFactor(factor)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function FactorProfile({ data, visibleTechnologies, palette }: SectionProps) {
  const [factors] = useScoreFactors()
  const board = scoreboardFor(data, factors)
  const scores = factorScoresOf(data)
  const profiles = factorProfilesOf(scores, board.rows, visibleTechnologies)
  const lead = (
    <>
      <span aria-hidden="true">axis = </span>
      <span className="sr-only">Each axis is the </span>
      <MethodLink to="score">Score</MethodLink> of one factor over every scale.{' '}
      <span aria-hidden="true">The Score by each name uses </span>
      <span className="sr-only">In the Score by each name, </span>
      <WorstFactorFormula factors={factors} fit="ends" />
      {factors.length > 1 ? (
        <>
          <span aria-hidden="true"> and can top every axis</span>
          <span className="sr-only">, so it can top every axis</span>
        </>
      ) : null}
      .
    </>
  )
  return (
    <ResultsSection id={id} title={title} lead={lead}>
      {profiles.length === 0 ? (
        <EmptyState title="No Score for the libraries shown">
          None of the libraries shown has runs in this scenario.
        </EmptyState>
      ) : (
        <>
          <AxisKey />
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {profiles.map((profile) => (
              <Panel
                key={profile.technology}
                as="li"
                data-tech={profile.technology}
                title={<LibraryName technology={profile.technology} />}
                headingLevel={3}
                actions={<OverallScore overall={profile.overall} />}
                actionHeight="inline"
              >
                <ProfileRadar profile={profile} style={palette.of(profile.technology)} />
              </Panel>
            ))}
          </ul>
        </>
      )}
    </ResultsSection>
  )
}
