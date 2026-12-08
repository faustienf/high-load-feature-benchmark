import type { ReactNode } from 'react'
import { machineTextOf } from '../../../results/environment.ts'
import { dataDirectory } from '../../data/publishedData.ts'
import type { PassDownload } from '../../data/publishedData.ts'
import { ArrowRightIcon } from '../../ui/icons.tsx'
import { TextLink } from '../../ui/TextLink.tsx'
import { MethodLink } from '../MethodLink.tsx'
import { DownloadIcon } from '../../ui/sectionIcons.tsx'
import { resultsSections } from '../../results/resultsSections.ts'
import type { SectionProps } from '../sectionProps.ts'
import { savedRangeText } from '../../format/dateText.ts'
import type { ScenarioDownload } from './footerFacts.ts'
import {
  environmentTally,
  fileNameOf,
  fileSizeText,
  hiddenTabText,
  highlightingText,
  memoryText,
  scenarioDetails,
  scenarioDownloads,
  scenarioTitle,
} from './footerFacts.ts'

const repositoryUrl = 'https://github.com/faustienf/state-manager-feature-benchmark'

const base = import.meta.env.BASE_URL

function dataUrl(file: string) {
  return `${base}${dataDirectory}/${file}`
}

function FooterHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-sm font-semibold text-ink">
      {children}
    </h2>
  )
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="col-span-2 grid grid-cols-subgrid">
      <dt>{term}</dt>
      <dd className="text-ink">{children}</dd>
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
    <li className="space-y-0.5">
      <div className="flex flex-wrap items-center gap-x-2">
        <TextLink look="action" href={dataUrl(download.file)} download={name} className="min-h-8">
          <DownloadIcon />
          {title}
        </TextLink>
        {isInView ? (
          <span className="rounded-full border border-line px-1.5 text-xs leading-5">in view</span>
        ) : null}
      </div>
      <p className="text-xs">
        <span className="font-mono break-all">{name}</span>
        {facts.map((fact) => (
          <span key={fact}>
            {' · '}
            <span className="whitespace-nowrap">{fact}</span>
          </span>
        ))}
      </p>
    </li>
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
    <section aria-labelledby="results-footer-downloads" className="space-y-3">
      <FooterHeading id="results-footer-downloads">Your data</FooterHeading>
      <p>
        This dataset lives in this browser only. Export it as JSON, import another one or remove it
        on the Run page.
      </p>
      <TextLink look="action" href={`${base}lab/#device`} className="min-h-8">
        Open the Run page
        <ArrowRightIcon />
      </TextLink>
    </section>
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
    <section aria-labelledby="results-footer-downloads" className="space-y-3">
      <FooterHeading id="results-footer-downloads">Download the data</FooterHeading>
      <ul className="space-y-3">
        {passDownloads.map((download) => (
          <DownloadItem
            key={download.key}
            download={download}
            title="Whole pass"
            details={['every scenario and run']}
          />
        ))}
        {scenarioFiles.map((item) => scenarioItem(item, shownKey))}
      </ul>
    </section>
  )
}

export function ResultsFooter({ dataset, data, published, visibleTechnologies }: SectionProps) {
  const { header, scenarios, downloads } = published
  const tally = environmentTally(data.results, visibleTechnologies)
  const saved = savedRangeText(scenarios)
  const passDownloads = downloads.filter((download) => download.kind === 'pass')
  const scenarioFiles = scenarioDownloads(downloads, scenarios)
  const { build, environment } = header
  return (
    <section
      id={resultsSections.footer.id}
      aria-label={resultsSections.footer.title}
      className="grid gap-8 border-t border-line pt-6 text-sm text-ink-muted md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-10"
    >
      <section aria-labelledby="results-footer-dataset" className="space-y-3">
        <FooterHeading id="results-footer-dataset">Dataset</FooterHeading>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5">
          <Fact term="Pass">
            {header.label}
            {header.id === header.harness ? null : (
              <span className="font-mono text-xs text-ink-muted"> {header.id}</span>
            )}
          </Fact>
          <Fact term="Harness">
            <span className="font-mono text-xs">{header.harness}</span>
          </Fact>
          <Fact term="Build">
            React {build.react}, {build.mode}, React Compiler {build.reactCompiler ? 'on' : 'off'}
          </Fact>
          {saved === null ? null : <Fact term="Saved">{saved}</Fact>}
          {tally.runs === 0 ? null : (
            <>
              <Fact term="Memory">{memoryText(tally)}</Fact>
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
            Memory, highlighting and the hidden tab are read from{' '}
            {tally.runs === 1 ? 'the one run' : `the ${tally.runs} runs`} with details of the
            libraries shown above.
          </p>
        )}
      </section>
      <div className="space-y-6">
        {dataset === 'device' ? (
          <DeviceDataNote />
        ) : (
          <PublishedDownloads
            passDownloads={passDownloads}
            scenarioFiles={scenarioFiles}
            shownKey={data.key}
          />
        )}
        <section aria-labelledby="results-footer-links" className="space-y-2">
          <FooterHeading id="results-footer-links">More</FooterHeading>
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
                <ArrowRightIcon />
              </TextLink>
            </li>
          </ul>
        </section>
      </div>
    </section>
  )
}
