import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { cpus, hostname, release, totalmem, type, userInfo } from 'node:os'
import { frameRateHzOf, timerResolutionMsOf } from '../../src/results/environment.ts'
import { machineWordsOf } from '../../src/results/privateText.ts'
import type { MeasuredEnvironment } from '../../src/results/passTypes.ts'
import type { PageProbe } from '../../src/harness/environmentProbe.ts'

export type MachineFacts = {
  os: string
  cpuModel: string | null
  memoryGb: number | null
}

export type EnvironmentInput = {
  browserName: string
  browserVersion: string
  flags: readonly string[]
  machine: MachineFacts
  probe: PageProbe
  cpuRatios: Readonly<Record<string, number>>
}

const bytesPerGibibyte = 1024 ** 3
const osReleaseFile = '/etc/os-release'
const prettyNameLine = /^PRETTY_NAME="?([^"\n]+)"?$/m

function macVersion() {
  try {
    return execFileSync('sw_vers', ['-productVersion'], { encoding: 'utf8' }).trim()
  } catch {
    return release()
  }
}

function linuxName() {
  if (!existsSync(osReleaseFile)) return `Linux ${release()}`
  return (
    prettyNameLine.exec(readFileSync(osReleaseFile, 'utf8'))?.[1]?.trim() ?? `Linux ${release()}`
  )
}

export function osText(platform: NodeJS.Platform = process.platform) {
  if (platform === 'darwin') return `macOS ${macVersion()}`
  if (platform === 'linux') return linuxName()
  if (platform === 'win32') return `Windows ${release()}`
  return `${type()} ${release()}`
}

export function cpuModelText(model: string | undefined) {
  const collapsed = model?.replace(/\s+/g, ' ').trim() ?? ''
  return collapsed === '' ? null : collapsed
}

export function readMachineFacts(): MachineFacts {
  return {
    os: osText(),
    cpuModel: cpuModelText(cpus()[0]?.model),
    memoryGb: Math.round(totalmem() / bytesPerGibibyte),
  }
}

export function privateWordsOfThisMachine(publicFacts: readonly string[]): string[] {
  const host = hostname()
  return machineWordsOf([userInfo().username, host, host.split('.')[0] ?? host], publicFacts)
}

export function publicFactsOf(environment: MeasuredEnvironment): string[] {
  return [environment.browser, environment.os, environment.cpuModel ?? '']
}

export function measuredEnvironmentOf(input: EnvironmentInput): MeasuredEnvironment {
  const { probe, machine } = input
  return {
    browser: `${input.browserName} ${input.browserVersion}`,
    flags: [...input.flags],
    os: machine.os,
    cpuModel: machine.cpuModel,
    memoryGb: machine.memoryGb,
    viewport: probe.viewport,
    devicePixelRatio: probe.devicePixelRatio,
    crossOriginIsolated: probe.crossOriginIsolated,
    timerResolutionMs: timerResolutionMsOf(probe.timeReadings) ?? 0,
    isGcExposed: probe.isGcExposed,
    isPreciseMemoryInfo: probe.isPreciseMemoryInfo,
    rafHz: frameRateHzOf(probe.frameTimes) ?? 0,
    cpuRatios: input.cpuRatios,
  }
}
