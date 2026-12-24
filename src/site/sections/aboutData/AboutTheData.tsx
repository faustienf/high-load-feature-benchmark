import type { ReactNode } from 'react'
import { machineTextOf } from '../../../results/environment.ts'
import { dataDirectory } from '../../data/publishedData.ts'
import type { PassDownload } from '../../data/publishedData.ts'
import { ArrowRightIcon } from '../../ui/icons.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { TextLink } from '../../ui/TextLink.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import { MethodLink } from '../MethodLink.tsx'
import { TreeBranch, TreeList } from '../TreeList.tsx'
import { DownloadIcon, ExternalLinkIcon } from '../../ui/sectionIcons.tsx'
import { resultsSections } from '../../results/resultsSections.ts'
import type { SectionProps } from '../sectionProps.ts'
import { savedRangeText } from '../../format/dateText.ts'
import { repositoryUrl } from '../../shell/projectLinks.ts'
import type { ScenarioDownload } from './dataFacts.ts'
import {
  detailsRunsText,
  environmentTally,
  fileNameOf,
  fileSizeText,
  harnessText,
  hiddenTabText,
  highlightingText,
  heapReadingsText,
  scenarioDetails,
  scenarioDownloads,
  scenarioTitle,
} from './dataFacts.ts'

const base = import.meta.env.BASE_URL

const { id, title } = resultsSections.aboutData

function dataUrl(file: string) {
  return `${base}${dataDirectory}/${file}`
}

type AboutBlockProps = {
  titleId: string
  title: string
  bodyClassName: string
  children: ReactNode
}

function AboutBlock({ titleId, title: blockTitle, bodyClassName, children }: AboutBlockProps) {
  return (
    <Panel
      as="section"
      titleId={titleId}
      title={blockTitle}
      headingLevel={3}
      bodyClassName={bodyClassName}
    >
      {children}
    </Panel>
  )
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="sm:col-span-2 sm:grid sm:grid-cols-subgrid">
      <dt className="inline pr-2 sm:block sm:pr-0">
        {term}
        <span aria-hidden="true">:</span>
      </dt>
      <dd className="inline text-ink sm:block">{children}</dd>
    </div>
  )
}

type DownloadItemProps = {
  download: PassDownload
  title: string
  details: readonly string[]
  isInView?: boolean
}

function DownloadItem({ download, title, details, isInView = false }: DownloadItemProps) {
  const name = fileNameOf(download.file)
  const facts = [fileSizeText(download.bytes), ...details]
  return (
    <TreeBranch className="pb-2 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-2">
        <TextLink look="action" href={dataUrl(download.file)} download={name} className="min-h-8">
          <DownloadIcon />
          {title}
        </TextLink>
        {isInView ? (
          <span className="bg-select px-1 text-xs leading-5 font-bold text-select-ink">
            in view
          </span>
        ) : null}
      </div>
      <p className="text-xs">
        <span className="break-all">{name}</span>
        {facts.map((fact) => (
          <span key={fact}>
            {' '}
            <Unbroken>· {fact}</Unbroken>
          </span>
        ))}
      </p>
    </TreeBranch>
  )
}

function scenarioItem({ download, entry }: ScenarioDownload, shownKey: string) {
  return (
    <DownloadItem
      key={download.key}
      download={download}
      title={entry === null ? download.key : scenarioTitle(entry)}
      details={entry === null ? [] : scenarioDetails(entry)}
      isInView={download.key === shownKey}
    />
  )
}

function DeviceDataNote() {
  return (
    <AboutBlock titleId={`${id}-downloads`} title="Your data" bodyClassName="space-y-2 p-3">
      <p>
        This dataset lives in this browser only. Export it as JSON, import another one or remove it
        on the Run page.
      </p>
      <TextLink look="action" href={`${base}run/#device`} className="min-h-8">
        Open the Run page
        <ArrowRightIcon />
      </TextLink>
    </AboutBlock>
  )
}

function PublishedDownloads({
  passDownloads,
  scenarioFiles,
  shownKey,
}: {
  passDownloads: readonly PassDownload[]
  scenarioFiles: readonly ScenarioDownload[]
  shownKey: string
}) {
  return (
    <AboutBlock titleId={`${id}-downloads`} title="Download the data" bodyClassName="p-3">
      <TreeList>
        {passDownloads.map((download) => (
          <DownloadItem
            key={download.key}
            download={download}
            title="Whole pass"
            details={['every scenario and run']}
          />
        ))}
        {scenarioFiles.map((item) => scenarioItem(item, shownKey))}
      </TreeList>
    </AboutBlock>
  )
}

export function AboutTheData({ dataset, data, published, visibleTechnologies }: SectionProps) {
  const { header, scenarios, downloads } = published
  const tally = environmentTally(data.results, visibleTechnologies)
  const saved = savedRangeText(scenarios)
  const passDownloads = downloads.filter((download) => download.kind === 'pass')
  const scenarioFiles = scenarioDownloads(downloads, scenarios)
  const { build, environment } = header
  return (
    <ResultsSection id={id} title={title}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 text-sm text-ink-muted md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start">
        <AboutBlock titleId={`${id}-dataset`} title="Dataset" bodyClassName="space-y-3 p-3">
          <dl className="grid grid-cols-[minmax(0,1fr)] gap-y-0.5 leading-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-3">
            <Fact term="Pass">
              {header.label}
              <span className="text-xs text-ink-muted"> {header.id}</span>
            </Fact>
            <Fact term="Harness">{harnessText(header.harness)}</Fact>
            <Fact term="Build">
              React {build.react}, {build.mode}, React Compiler {build.reactCompiler ? 'on' : 'off'}
            </Fact>
            {saved === null ? null : <Fact term="Saved">{saved}</Fact>}
            {tally.runs === 0 ? null : (
              <>
                <Fact term="Heap readings">{heapReadingsText(tally)}</Fact>
                <Fact term="Highlighting">{highlightingText(tally)}</Fact>
                <Fact term="Hidden tab">{hiddenTabText(tally)}</Fact>
              </>
            )}
            <Fact term="Browser">{environment.browser}</Fact>
            <Fact term="System">{environment.os}</Fact>
            <Fact term="Machine">{machineTextOf(environment)}</Fact>
          </dl>
          {tally.runs === 0 ? null : (
            <p className="text-xs">
              The Heap readings, Highlighting and Hidden tab facts come from the details run of each
              cell of the libraries shown at{' '}
              <Unbroken>{detailsRunsText(tally, data.scenario)}.</Unbroken>
            </p>
          )}
        </AboutBlock>
        <div className="space-y-3">
          {dataset === 'device' ? (
            <DeviceDataNote />
          ) : (
            <PublishedDownloads
              passDownloads={passDownloads}
              scenarioFiles={scenarioFiles}
              shownKey={data.key}
            />
          )}
          <AboutBlock titleId={`${id}-links`} title="More" bodyClassName="p-3">
            <ul>
              <li>
                <MethodLink look="more" className="min-h-8">
                  How it is measured
                </MethodLink>
              </li>
              <li>
                <MethodLink to="limitations" look="more" className="min-h-8">
                  Limitations
                </MethodLink>
              </li>
              <li>
                <TextLink look="action" href={repositoryUrl} className="min-h-8">
                  Source code on GitHub
                  <ExternalLinkIcon className="size-3 opacity-70" />
                </TextLink>
              </li>
            </ul>
          </AboutBlock>
        </div>
      </div>
    </ResultsSection>
  )
}
