import { useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import type { Pass } from '../../results/passTypes.ts'
import { readPassFile, removeDeviceDataset, saveDevicePass } from '../data/deviceDataset.ts'
import type { DeviceStorage } from '../data/deviceDataset.ts'
import { showDevicePass, useDeviceDataset } from '../data/deviceDatasetState.ts'
import { browserShortText } from '../data/environmentText.ts'
import { LibraryName } from '../palette/LibraryName.tsx'
import { deviceResultsPath } from '../state/datasetChoice.ts'
import { Button } from '../ui/Button.tsx'
import { buttonClassName } from '../ui/buttonLooks.ts'
import { ArrowRightIcon, UploadIcon } from '../ui/icons.tsx'
import { DownloadIcon } from '../ui/sectionIcons.tsx'
import { Section } from '../ui/Section.tsx'
import { TextLink } from '../ui/TextLink.tsx'
import { datasetFactsOf, runsText } from './datasetFacts.ts'
import { downloadPass } from './passFile.ts'

const base = import.meta.env.BASE_URL

type ImportOutcome =
  | { kind: 'imported'; measuredIn: string; runs: string; storage: DeviceStorage }
  | { kind: 'rejected'; message: string }
  | { kind: 'removed' }

const blockedStorageText =
  'This browser blocks site storage, so these results stay in this tab only and are gone when you close it.'

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-0.5 sm:col-span-2 sm:grid-cols-subgrid">
      <dt className="text-ink-muted">{term}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

function DatasetSummary({ pass }: { pass: Pass }) {
  const facts = datasetFactsOf(pass)
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
      <Fact term="Pass">
        {pass.label}
        <span className="block font-mono text-xs text-ink-muted">{pass.id}</span>
      </Fact>
      {facts.saved === null ? null : <Fact term="Measured">{facts.saved}</Fact>}
      <Fact term="Runs">{runsText(facts)}</Fact>
      <Fact term="Libraries">
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          {facts.technologies.map((technology) => (
            <LibraryName key={technology} technology={technology} />
          ))}
        </span>
      </Fact>
      <Fact term="Scenarios">
        <span className="grid gap-0.5">
          {facts.scenarios.map((text) => (
            <span key={text}>{text}</span>
          ))}
        </span>
      </Fact>
      <Fact term="Browser">
        {pass.environment.browser}, {pass.environment.os}
      </Fact>
      <Fact term="Build">{facts.build}</Fact>
    </dl>
  )
}

type ImportButtonProps = {
  isDisabled: boolean
  onFile: (file: File) => void
}

function ImportButton({ isDisabled, onFile }: ImportButtonProps) {
  function pick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (file !== undefined) onFile(file)
  }

  return (
    <label
      className={`${buttonClassName('outline', 'main')} cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus has-disabled:cursor-not-allowed has-disabled:opacity-40`}
    >
      <UploadIcon />
      Import JSON
      <input
        type="file"
        accept="application/json,.json"
        className="sr-only"
        disabled={isDisabled}
        onChange={pick}
      />
    </label>
  )
}

function OutcomeNotice({ outcome }: { outcome: ImportOutcome }) {
  switch (outcome.kind) {
    case 'imported':
      return (
        <p role="status" className="text-sm">
          Imported {outcome.runs}, measured in {outcome.measuredIn}. The import replaced the results
          of this device.
          {outcome.storage === 'tab' ? ' It stays in this tab only.' : ''}
        </p>
      )
    case 'rejected':
      return (
        <p role="alert" className="text-sm break-words text-bad">
          This file was not imported: {outcome.message}
        </p>
      )
    case 'removed':
      return (
        <p role="status" className="text-sm">
          The results of this device are removed from this browser.
        </p>
      )
  }
}

type RemoveControlProps = {
  isDisabled: boolean
  onRemove: () => void
}

function RemoveControl({ isDisabled, onRemove }: RemoveControlProps) {
  const [isConfirming, setIsConfirming] = useState(false)
  if (!isConfirming) {
    return (
      <Button variant="quiet" disabled={isDisabled} onClick={() => setIsConfirming(true)}>
        Remove
      </Button>
    )
  }
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      Remove the saved results?
      <Button
        variant="solid"
        disabled={isDisabled}
        onClick={() => {
          setIsConfirming(false)
          onRemove()
        }}
      >
        Remove
      </Button>
      <Button variant="quiet" onClick={() => setIsConfirming(false)}>
        Keep
      </Button>
    </span>
  )
}

type DeviceSectionProps = {
  isBusy: boolean
  canRun: boolean
}

export function DeviceSection({ isBusy, canRun }: DeviceSectionProps) {
  const device = useDeviceDataset()
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null)
  const pass = device.status === 'ready' ? device.pass : null
  const storage = device.status === 'ready' ? device.storage : 'browser'

  async function importFile(file: File) {
    try {
      const imported = readPassFile(await file.text())
      const savedIn = await saveDevicePass(imported)
      showDevicePass(imported, savedIn)
      const { environment } = imported
      setOutcome({
        kind: 'imported',
        measuredIn: `${browserShortText(environment)} on ${environment.os}`,
        runs: runsText(datasetFactsOf(imported)),
        storage: savedIn,
      })
    } catch (error) {
      setOutcome({ kind: 'rejected', message: messageOf(error) })
    }
  }

  async function remove() {
    await removeDeviceDataset()
    showDevicePass(null, storage)
    setOutcome({ kind: 'removed' })
  }

  return (
    <Section
      id="device"
      title="This device"
      lead="Your results, kept in this browser only. The results page shows them instead of the published pass when you pick This device."
    >
      <div className="space-y-4">
        {device.status === 'loading' ? (
          <p role="status" className="text-sm text-ink-muted">
            Reading the saved results…
          </p>
        ) : null}
        {device.status === 'error' ? (
          <div role="alert" className="grid justify-items-start gap-2 text-sm">
            <p className="font-medium text-bad">
              The saved results do not pass the check of this version of the site.
            </p>
            <p className="break-words text-ink-muted">{device.message}</p>
            <p className="text-ink-muted">Remove them, or import a file to replace them.</p>
          </div>
        ) : null}
        {device.status === 'ready' && pass === null ? (
          <p className="max-w-prose text-sm text-ink-muted">
            {canRun
              ? 'Nothing is saved yet. Finish a queue above, or import a file you exported before.'
              : 'Nothing is saved yet. Import a file you exported from this page on a desktop browser.'}
          </p>
        ) : null}
        {device.status === 'ready' && storage === 'tab' ? (
          <p role="note" className="max-w-prose text-sm text-warn">
            {blockedStorageText}
          </p>
        ) : null}
        {pass === null ? null : <DatasetSummary pass={pass} />}
        <div className="flex flex-wrap items-center gap-2">
          {pass === null ? null : (
            <>
              <TextLink look="action" href={deviceResultsPath(base)} className="min-h-11 pr-2">
                See them on the results page
                <ArrowRightIcon />
              </TextLink>
              <Button onClick={() => downloadPass(pass)}>
                <DownloadIcon className="size-4 shrink-0" />
                Export JSON
              </Button>
            </>
          )}
          <ImportButton isDisabled={isBusy} onFile={(file) => void importFile(file)} />
          {pass === null && device.status !== 'error' ? null : (
            <RemoveControl isDisabled={isBusy} onRemove={() => void remove()} />
          )}
        </div>
        {outcome === null ? null : <OutcomeNotice outcome={outcome} />}
      </div>
    </Section>
  )
}
