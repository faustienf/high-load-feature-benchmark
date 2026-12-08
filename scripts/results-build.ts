import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { loadPass } from '../src/results/loadPass.ts'
import { validatePass } from '../src/results/validatePass.ts'
import type { Pass } from '../src/results/passTypes.ts'
import { passFileName, publishPasses } from '../src/site/data/publishPasses.ts'
import type { DataIndex } from '../src/site/data/publishedData.ts'
import { dataDirectory, indexFile } from '../src/site/data/publishedData.ts'
import { strayEntriesOf } from './results/passLocations.ts'

const root = resolve(import.meta.dirname, '..')
const passesDirectory = join(root, 'results', 'passes')
const outputDirectory = join(root, 'public', dataDirectory)

function requireNoStrays() {
  const strays = strayEntriesOf(passesDirectory)
  if (strays.length === 0) return
  const lines = strays.map(({ path, problem }) => `${relative(root, path)}: ${problem}`)
  throw new Error(lines.join('\n'))
}

function passFolders() {
  if (!existsSync(passesDirectory)) return []
  return readdirSync(passesDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort()
}

function readPass(folder: string): Pass {
  const file = join(passesDirectory, folder, 'pass.json')
  try {
    return validatePass(JSON.parse(readFileSync(file, 'utf8')), {
      allowDraft: false,
      isPublished: true,
    })
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`results/passes/${folder}/pass.json: ${reason}`, { cause: error })
  }
}

function writeJson(relativePath: string, json: string) {
  const file = join(outputDirectory, relativePath)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, json)
  return { relativePath, json }
}

function readBack(
  writtenByPath: ReadonlyMap<string, string>,
  path: string,
  read: (json: unknown) => unknown,
) {
  const json = writtenByPath.get(path)
  if (json === undefined) throw new Error(`${path} was not written`)
  try {
    read(JSON.parse(json))
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`${dataDirectory}/${path} does not read back: ${reason}`, { cause: error })
  }
}

function requireStrictReadBack(index: DataIndex, writtenByPath: ReadonlyMap<string, string>) {
  for (const { header, scenarios, downloads } of index.passes) {
    for (const entry of scenarios) {
      readBack(writtenByPath, entry.file, (results) =>
        loadPass({ ...header, scenarios: [results] }),
      )
    }
    readBack(writtenByPath, `${header.id}/${passFileName}`, loadPass)
    for (const download of downloads) {
      const json = writtenByPath.get(download.file)
      if (json === undefined || Buffer.byteLength(json) !== download.bytes) {
        throw new Error(`${dataDirectory}/${download.file} does not match its download size`)
      }
    }
  }
}

function formatKilobytes(json: string) {
  return `${(Buffer.byteLength(json) / 1024).toFixed(1)} kB`
}

try {
  requireNoStrays()
  const passes = passFolders().map(readPass)
  const { index, files } = publishPasses(passes)
  rmSync(outputDirectory, { recursive: true, force: true })
  const written = [
    writeJson(indexFile, JSON.stringify(index)),
    ...files.map((file) => writeJson(file.path, file.json)),
  ]
  requireStrictReadBack(index, new Map(written.map((file) => [file.relativePath, file.json])))
  for (const { relativePath, json } of written) {
    console.log(`results: ${dataDirectory}/${relativePath} ${formatKilobytes(json)}`)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
