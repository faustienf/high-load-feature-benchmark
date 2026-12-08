import { browserTextPattern } from './environment.ts'
import type { Pass } from './passTypes.ts'
import { PassFormatError, childPath } from './shapeChecks.ts'

const homePath =
  /\/(?:Users|home|root)\b|\b[A-Za-z]:\\(?:Users|Documents and Settings)\b|(?:^|[\s"'=(:])~\//i
const networkPath = /\\\\[\w.$-]+\\[\w.$-]/
const hostName =
  /\blocalhost\b|\b[\w-]+\.(?:local|lan|internal|intranet|corp|home)\b|\b[a-z][a-z\d+.-]*:\/\//i
const ipv4Address = /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/
const domainName =
  /\b(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.){2,}[a-z]{2,24}\b|\b[a-z\d](?:[a-z\d-]*[a-z\d])?\.(?:com|net|org|io|dev|app|cloud|co|me|ai|info|biz)\b/i
const ipv6Address =
  /(?<![\w:])(?:(?:[\da-f]{1,4}:){7}[\da-f]{1,4}|(?:[\da-f]{1,4}:){1,6}:(?:[\da-f]{1,4}(?::[\da-f]{1,4}){0,5})?|::(?:[\da-f]{1,4}(?::[\da-f]{1,4}){0,6}))(?![\w:])/i
const browserPath = /\.environment\.browser$/
const shortestMachineWord = 3

function isBrowserVersion(value: string, path: string) {
  return browserPath.test(path) && browserTextPattern.test(value)
}

function hasAddress(value: string, path: string) {
  if (ipv6Address.test(value)) return true
  return ipv4Address.test(value) && !isBrowserVersion(value, path)
}

function problemOf(value: string, path: string) {
  if (homePath.test(value)) return 'contains an absolute home path'
  if (networkPath.test(value)) return 'contains a network path'
  if (hostName.test(value) || domainName.test(value) || hasAddress(value, path)) {
    return 'contains a host name, an address or a URL'
  }
  return null
}

export function requireNoPrivateText(json: unknown, path: string) {
  const visit = (value: unknown, at: string) => {
    if (typeof value === 'string') {
      const problem = problemOf(value, at)
      if (problem !== null) throw new PassFormatError(at, problem)
      return
    }
    if (typeof value !== 'object' || value === null) return
    if (Array.isArray(value)) {
      value.forEach((item: unknown, index) => visit(item, childPath(at, index)))
      return
    }
    for (const [key, item] of Object.entries(value)) {
      const keyPath = childPath(at, key)
      const problem = problemOf(key, keyPath)
      if (problem !== null) throw new PassFormatError(keyPath, `key ${problem}`)
      visit(item, keyPath)
    }
  }
  visit(json, path)
}

function escapeForPattern(word: string) {
  return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function wholeWordPattern(word: string) {
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeForPattern(word)}(?![\\p{L}\\p{N}])`, 'iu')
}

export function hasWholeWord(text: string, word: string) {
  return wholeWordPattern(word).test(text)
}

export function machineWordsOf(names: readonly string[], publicFacts: readonly string[]): string[] {
  const words = names
    .map((name) => name.trim().toLowerCase())
    .filter((word) => word.length >= shortestMachineWord)
  return [...new Set(words)].filter((word) => !publicFacts.some((fact) => hasWholeWord(fact, word)))
}

type FreeText = { path: string; text: string }

function freeTextOf(pass: Pass, rootPath: string): FreeText[] {
  const environmentPath = childPath(rootPath, 'environment')
  const environmentTexts =
    pass.schemaVersion === 1
      ? [pass.environment.browser, pass.environment.os, pass.environment.machine]
      : [pass.environment.browser, pass.environment.os, pass.environment.cpuModel]
  const environmentKeys =
    pass.schemaVersion === 1 ? ['browser', 'os', 'machine'] : ['browser', 'os', 'cpuModel']
  const texts: FreeText[] = [
    { path: childPath(rootPath, 'label'), text: pass.label },
    { path: childPath(rootPath, 'note'), text: pass.note },
    ...environmentKeys.flatMap((key, index) => {
      const text = environmentTexts[index]
      return typeof text === 'string' ? [{ path: childPath(environmentPath, key), text }] : []
    }),
  ]
  pass.scenarios.forEach(({ resultsByScale }, scenarioIndex) => {
    const resultsPath = childPath(
      childPath(childPath(rootPath, 'scenarios'), scenarioIndex),
      'resultsByScale',
    )
    for (const [scale, cells] of Object.entries(resultsByScale)) {
      for (const [technology, cell] of Object.entries(cells)) {
        const runsPath = childPath(childPath(childPath(resultsPath, scale), technology), 'runs')
        cell.runs.forEach((run, runIndex) => {
          const runPath = childPath(runsPath, runIndex)
          run.mismatches.forEach((text, index) =>
            texts.push({ path: childPath(childPath(runPath, 'mismatches'), index), text }),
          )
          const detailsPath = childPath(childPath(runPath, 'details'), 'summary')
          run.details?.summary.mismatches.forEach((text, index) =>
            texts.push({ path: childPath(childPath(detailsPath, 'mismatches'), index), text }),
          )
        })
      }
    }
  })
  return texts
}

export function requireNoMachineWords(pass: Pass, words: readonly string[], rootPath = 'pass') {
  if (words.length === 0) return
  for (const { path, text } of freeTextOf(pass, rootPath)) {
    if (words.some((word) => hasWholeWord(text, word))) {
      throw new PassFormatError(path, 'contains the user or host name of this machine')
    }
  }
}
