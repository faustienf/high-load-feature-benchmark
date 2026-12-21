import { createHash } from 'node:crypto'
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const workloadLayers = ['src/core', 'src/harness', 'src/kit', 'src/runner'] as const

export const workloadPatterns = [
  ...workloadLayers.flatMap((layer) => [`${layer}/**/*.ts`, `${layer}/**/*.tsx`]),
  'src/entries/runner.tsx',
  'src/technologies/catalog.ts',
  'runner/index.html',
  'scripts/vite-theme-boot.ts',
  'vite.config.ts',
  'scripts/react-compiler-options.ts',
  'src/styles/runner.css',
  'src/styles/tokens.css',
  'src/styles/meters.css',
]

const notWorkload = /\.test\.tsx?$|\/testing\//

export function workloadFiles(root: string): string[] {
  const files = workloadPatterns.flatMap((pattern) => globSync(pattern, { cwd: root }))
  return [...new Set(files.map((file) => file.split('\\').join('/')))]
    .filter((file) => !notWorkload.test(file))
    .sort()
}

export function workloadFingerprintOf(root: string): string {
  const hash = createHash('sha256')
  for (const file of workloadFiles(root)) {
    const content = readFileSync(join(root, file))
    hash.update(`${file}\n${content.byteLength}\n`)
    hash.update(content)
  }
  return `sha256:${hash.digest('hex')}`
}
