import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Pass } from '../../src/results/passTypes.ts'
import { PassFormatError } from '../../src/results/shapeChecks.ts'
import { validatePass } from '../../src/results/validatePass.ts'
import { currentVersions, legacyPassId } from '../../src/results/versions.ts'
import { isPublishedPassFile, passFolderNameOf } from './passLocations.ts'

export type CheckOptions = {
  allowDraft: boolean
  workloadFingerprint: string
}

export type FileVerdict = {
  file: string
  pass: Pass | null
  problem: string | null
}

export const legacyPassSha256 = 'ce8f390a4370f2faf07588f6fda922e725a7ea5980e5fddefaf4cba98185a65c'

export const staleWorkloadProblem =
  'the workload (src/core, src/harness, src/kit, the runner page or its CSS) changed since this pass was measured, but currentVersions.workload in src/results/versions.ts did not: bump it'

function sha256Of(bytes: Buffer) {
  return createHash('sha256').update(bytes).digest('hex')
}

function locationProblemOf(file: string, pass: Pass) {
  if (!isPublishedPassFile(file)) return null
  const folder = passFolderNameOf(file)
  return folder === pass.id ? null : `the folder ${folder} differs from the pass id ${pass.id}`
}

function frozenLegacyProblemOf(file: string, pass: Pass, bytes: Buffer) {
  if (pass.schemaVersion !== 1 || !isPublishedPassFile(file)) return null
  const sha256 = sha256Of(bytes)
  return sha256 === legacyPassSha256
    ? null
    : `the legacy pass (${legacyPassId}) is frozen: its sha256 is ${legacyPassSha256}, this file's is ${sha256}`
}

function workloadProblemOf(pass: Pass, workloadFingerprint: string) {
  if (pass.schemaVersion !== 2 || pass.versions.workload !== currentVersions.workload) return null
  return pass.workloadFingerprint === workloadFingerprint ? null : staleWorkloadProblem
}

export function checkPassFile(file: string, options: CheckOptions): FileVerdict {
  let bytes: Buffer
  let json: unknown
  try {
    bytes = readFileSync(file)
    json = JSON.parse(bytes.toString('utf8'))
  } catch (error) {
    return { file, pass: null, problem: `not readable JSON: ${(error as Error).message}` }
  }
  try {
    const isPublished = isPublishedPassFile(file)
    const pass = validatePass(json, { allowDraft: options.allowDraft, isPublished })
    const problem =
      locationProblemOf(file, pass) ??
      frozenLegacyProblemOf(file, pass, bytes) ??
      workloadProblemOf(pass, options.workloadFingerprint)
    return { file, pass, problem }
  } catch (error) {
    if (error instanceof PassFormatError) return { file, pass: null, problem: error.message }
    throw error
  }
}

export function checkPassFiles(files: readonly string[], options: CheckOptions): FileVerdict[] {
  const fileById = new Map<string, string>()
  return files.map((file) => {
    const verdict = checkPassFile(file, options)
    if (verdict.pass === null || verdict.problem !== null) return verdict
    const earlier = fileById.get(verdict.pass.id)
    if (earlier !== undefined) {
      return { ...verdict, problem: `repeats the pass id ${verdict.pass.id} of ${earlier}` }
    }
    fileById.set(verdict.pass.id, file)
    return verdict
  })
}
