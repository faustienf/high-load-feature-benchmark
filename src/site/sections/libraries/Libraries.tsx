import type { TechnologyMeta } from '../../../kit/tech.ts'
import type { PassBuild, PassEnvironment, PackageVersions } from '../../../results/passTypes.ts'
import { findTechnologyMeta } from '../../../technologies/metas.ts'
import { ranEarlierPorts } from '../../data/legacyPass.ts'
import { Marker } from '../../palette/Marker.tsx'
import type { TechnologyStyle } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { Disclosure } from '../../ui/Disclosure.tsx'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { TextLink } from '../../ui/TextLink.tsx'
import { ExternalLinkIcon } from '../../ui/sectionIcons.tsx'
import { MethodLink } from '../MethodLink.tsx'
import { TreeBranch, TreeList } from '../TreeList.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { npmPackageUrl, packagesOf } from './libraryPackages.ts'

const { id, title } = resultsSections.libraries

function buildText(build: PassBuild, environment: PassEnvironment) {
  return `React ${build.react} with the React Compiler ${build.reactCompiler ? 'on' : 'off'}, in ${environment.browser}`
}

const partHeadingLook = 'text-xs text-ink-muted'

function PassPackages({ style, versions }: { style: TechnologyStyle; versions: PackageVersions }) {
  const packages = packagesOf(versions)
  if (packages.length === 0) return <p className="text-sm text-ink-muted">No packages recorded.</p>
  return (
    <TreeList label={`${style.label} packages in this pass`} className="text-sm">
      {packages.map(({ name, version }) => (
        <TreeBranch key={name} className="flex min-h-8 flex-wrap items-center gap-x-3">
          <TextLink look="action" href={npmPackageUrl(name, version)} className="min-h-8 min-w-0">
            <span className="min-w-0 wrap-anywhere">
              {name}
              <ExternalLinkIcon className="ml-1 inline size-3 opacity-70" />
            </span>
            <span className="sr-only">on npm</span>
          </TextLink>
          <span className="shrink-0">{version}</span>
        </TreeBranch>
      ))}
    </TreeList>
  )
}

function CurrentPort({ style, meta }: { style: TechnologyStyle; meta: TechnologyMeta }) {
  return (
    <div className="space-y-0.5">
      <h4 className={partHeadingLook}>Memoization and equality</h4>
      {meta.equalityTools.length === 0 ? (
        <p className="text-sm text-ink-muted">None: plain React, no state library.</p>
      ) : (
        <TreeList
          label={`${style.label} memoization and equality tools of the current port`}
          className="text-sm"
        >
          {meta.equalityTools.map((tool) => (
            <TreeBranch key={tool.api} className="flex min-h-8 items-start">
              <TextLink look="action" href={tool.docs} className="min-w-0 py-1.5">
                <span className="min-w-0 wrap-anywhere">
                  {tool.api}
                  <ExternalLinkIcon className="ml-1 inline size-3 opacity-70" />
                </span>
                <span className="sr-only"> docs</span>
              </TextLink>
            </TreeBranch>
          ))}
        </TreeList>
      )}
      {meta.notes === undefined ? null : (
        <Disclosure
          summary={
            <span>
              Notes<span className="sr-only"> on the current {style.label} port</span>
            </span>
          }
        >
          <p className="text-sm leading-6 text-pretty text-ink-muted">{meta.notes}</p>
        </Disclosure>
      )}
    </div>
  )
}

type LibraryCardProps = {
  style: TechnologyStyle
  versions: PackageVersions
}

function LibraryCard({ style, versions }: LibraryCardProps) {
  const meta = findTechnologyMeta(style.technology)
  return (
    <li data-tech={style.technology} className="flex min-w-0">
      <Panel
        title={
          <span className="inline-flex items-center gap-2">
            <Marker slot={style} className="size-3.5 shrink-0" />
            {style.label}
          </span>
        }
        headingLevel={3}
        className="flex-1"
        bodyClassName="space-y-3 p-3"
      >
        <div className="space-y-0.5">
          <h4 className={partHeadingLook}>Packages</h4>
          <PassPackages style={style} versions={versions} />
        </div>
        {meta === undefined ? (
          <p className="text-xs text-ink-muted">No port of this library in the repository.</p>
        ) : (
          <CurrentPort style={style} meta={meta} />
        )}
      </Panel>
    </li>
  )
}

export function Libraries({ data, visibleTechnologies, palette }: SectionProps) {
  const { libraries, build, environment } = data.pass
  const isEarlierPass = ranEarlierPorts(data.pass.id)
  const shown = data.technologies.filter((technology) => visibleTechnologies.includes(technology))
  return (
    <ResultsSection
      id={id}
      title={title}
      lead={
        <>
          The exact packages each library ran with in this pass.{' '}
          <MethodLink to="fairness">All of them shared one build</MethodLink>:{' '}
          {buildText(build, environment)}.
          {isEarlierPass ? null : ' The tools and notes describe the current ports.'}
        </>
      }
    >
      {shown.length === 0 ? (
        <EmptyState title="No libraries shown" />
      ) : (
        <div className="space-y-3">
          {isEarlierPass ? (
            <p className="max-w-prose text-sm leading-6 text-ink-muted">
              The memoization and equality tools and the notes describe the current ports in this
              repository, not the earlier ports this pass ran; the next pass measures these ports.
            </p>
          ) : null}
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((technology) => (
              <LibraryCard
                key={technology}
                style={palette.of(technology)}
                versions={libraries[technology] ?? {}}
              />
            ))}
          </ul>
        </div>
      )}
    </ResultsSection>
  )
}
