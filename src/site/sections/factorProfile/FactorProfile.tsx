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
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import type { ProfileScore } from './factorProfile.ts'
import { factorProfilesOf, factorScoresOf, profileFactors } from './factorProfile.ts'
import { ProfileRadar } from './ProfileRadar.tsx'

const { id, title } = resultsSections.factorProfile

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

function AxisKey() {
  return (
    <dl className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs leading-5">
      {profileFactors.map((factor) => (
        <div key={factor} className="flex items-baseline gap-1.5">
          <dt className="text-sm text-ink">
            <FactorSymbol factor={factor} />
          </dt>
          <dd className="text-ink-muted">{lowerCaseFactor(factor)}</dd>
        </div>
      ))}
    </dl>
  )
}

export function FactorProfile({ data, visibleTechnologies, palette, cpuControl }: SectionProps) {
  const [factors] = useScoreFactors()
  const board = scoreboardFor(data, factors)
  const scores = factorScoresOf(data)
  const profiles = factorProfilesOf(scores, board.rows, visibleTechnologies)
  const lead = (
    <>
      Each axis is the <MethodLink to="score">Score</MethodLink> counted with that factor alone: t
      is a time, Δt a delay and % a share. 0 is best and reaches the edge, 4 is worst and sits at
      the center: the fuller the hexagon, the better. The Score by each name counts the factors
      picked in Color by and takes the worst one in each block, so it can be higher than every axis.
    </>
  )
  return (
    <ResultsSection id={id} title={title} lead={lead} actions={cpuControl}>
      {profiles.length === 0 ? (
        <EmptyState title="No Score for the libraries shown">
          None of the selected libraries has runs in this scenario.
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
