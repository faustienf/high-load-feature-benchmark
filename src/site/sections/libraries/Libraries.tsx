import type { TechnologyMeta } from '../../../kit/tech.ts'
import type { PassBuild, PassEnvironment, PackageVersions } from '../../../results/passTypes.ts'
import { findTechnologyMeta } from '../../../technologies/metas.ts'
import { ranEarlierPorts } from '../../data/legacyPass.ts'
import { Marker } from '../../palette/Marker.tsx'
import type { TechnologyStyle } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { Disclosure } from '../../ui/Disclosure.tsx'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { Section } from '../../ui/Section.tsx'
import { TextLink } from '../../ui/TextLink.tsx'
import { ExternalLinkIcon } from '../../ui/sectionIcons.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { npmPackageUrl, packagesOf } from './libraryPackages.ts'

const { id, title } = resultsSections.libraries

function buildText(build: PassBuild, environment: PassEnvironment) {
  return `React ${build.react} with the React Compiler ${build.reactCompiler ? 'on' : 'off'}, in ${environment.browser}`
}

const partHeadingLook = 'text-xs font-medium text-ink-muted'

function PassPackages({ style, versions }: { style: TechnologyStyle; versions: PackageVersions }) {
  const packages = packagesOf(versions)
  if (packages.length === 0) return <p className="text-sm text-ink-muted">No packages recorded.</p>
  return (
    <ul aria-label={`${style.label} packages in this pass`} className="text-sm">
      {packages.map(({ name, version }) => (
        <li key={name} className="flex min-h-8 items-center justify-between gap-3">
          <TextLink
            look="action"
            href={npmPackageUrl(name, version)}
            className="min-h-8 min-w-0 font-mono text-[0.8125rem]"
          >
            <span className="min-w-0 wrap-anywhere">
              {name}
              <ExternalLinkIcon className="ml-1 inline size-3 opacity-70" />
            </span>
            <span className="sr-only">on npm</span>
          </TextLink>
          <span className="shrink-0 font-mono text-[0.8125rem]">{version}</span>
        </li>
      ))}
    </ul>
  )
}

function CurrentPort({ style, meta }: { style: TechnologyStyle; meta: TechnologyMeta }) {
  return (
    <div className="space-y-1.5 border-t border-line pt-3">
      <h4 className={partHeadingLook}>Equality tools of the current port</h4>
      {meta.equalityTools.length === 0 ? (
        <p className="text-sm text-ink-muted">None: plain React, no state library.</p>
      ) : (
        <ul aria-label={`${style.label} equality tools of the current port`} className="text-sm">
          {meta.equalityTools.map((tool) => (
            <li key={tool.api} className="flex min-h-8 items-center py-0.5">
              <TextLink look="action" href={tool.docs} className="min-w-0">
                <span className="min-w-0 wrap-anywhere">
                  {tool.api}
                  <ExternalLinkIcon className="ml-1 inline size-3 opacity-70" />
                </span>
                <span className="sr-only"> docs</span>
              </TextLink>
            </li>
          ))}
        </ul>
      )}
      {meta.notes === undefined ? null : (
        <Disclosure summary="Notes on the current port">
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
    <li
      data-tech={style.technology}
      className="flex min-w-0 flex-col gap-3 rounded-lg border border-line p-4"
    >
      <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight">
        <Marker slot={style} className="size-4 shrink-0" />
        {style.label}
      </h3>
      <div className="space-y-0.5">
        <h4 className={partHeadingLook}>Packages in this pass</h4>
        <PassPackages style={style} versions={versions} />
      </div>
      {meta === undefined ? (
        <p className="border-t border-line pt-3 text-xs text-ink-muted">
          No port of this library in the repository.
        </p>
      ) : (
        <CurrentPort style={style} meta={meta} />
      )}
    </li>
  )
}

export function Libraries({ data, visibleTechnologies, palette }: SectionProps) {
  const { libraries, build, environment } = data.pass
  const shown = data.technologies.filter((technology) => visibleTechnologies.includes(technology))
  return (
    <Section
      id={id}
      title={title}
      lead={
        <>
          The exact packages each library ran with in this pass.{' '}
          <MethodLink to="fairness">All of them shared one build</MethodLink>:{' '}
          {buildText(build, environment)}.
        </>
      }
    >
      {shown.length === 0 ? (
        <EmptyState title="No libraries selected" />
      ) : (
        <div className="space-y-3">
          {ranEarlierPorts(data.pass.id) ? (
            <p className="max-w-prose text-sm text-ink-muted">
              The equality tools and notes describe the current ports in this repository, not the
              earlier ports this pass ran; the next pass measures these ports.
            </p>
          ) : null}
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
    </Section>
  )
}
