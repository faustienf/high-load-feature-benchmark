import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export type StrayEntryFixture = {
  entry: string
  place: (passesDir: string) => string
  problem: string
}

export const keptPassFolder = 'legacy-poc'

function writeText(file: string, text: string) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
  return file
}

export const strayEntryFixtures: readonly StrayEntryFixture[] = [
  {
    entry: 'a loose file',
    place: (passesDir) => writeText(join(passesDir, 'loose.json'), '{}\n'),
    problem: 'not a pass folder',
  },
  {
    entry: 'a folder without pass.json',
    place: (passesDir) => {
      const folder = join(passesDir, 'empty')
      mkdirSync(folder)
      return folder
    },
    problem: 'no pass.json in this folder',
  },
  {
    entry: 'a file next to pass.json',
    place: (passesDir) => writeText(join(passesDir, keptPassFolder, 'notes.md'), 'notes\n'),
    problem: 'not pass.json',
  },
  {
    entry: 'a pass one folder deeper, as pnpm bench --out results/passes/sub would write it',
    place: (passesDir) => {
      writeText(join(passesDir, 'sub', 'nested-pass', 'pass.json'), '{}\n')
      return join(passesDir, 'sub')
    },
    problem: 'no pass.json in this folder',
  },
  {
    entry: 'a link to a pass folder',
    place: (passesDir) => {
      const link = join(passesDir, 'linked')
      symlinkSync(join(passesDir, keptPassFolder), link)
      return link
    },
    problem: 'not a pass folder',
  },
]

export function placeSetAsideEntries(passesDir: string) {
  writeText(join(passesDir, '.staging-nested', 'pass.json'), '{}\n')
  writeText(join(passesDir, '.rejected', 'rejected.json'), '{}\n')
  writeText(join(passesDir, '.DS_Store'), '')
  writeText(join(passesDir, keptPassFolder, '.DS_Store'), '')
}
