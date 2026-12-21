import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const sourceDirectory = join(root, 'src')
const checkedFile = /\.(?:tsx?|css)$/
const colorHomes = new Set(['src/styles/tokens.css', 'src/site/palette/slots.ts'])
const isTestOnly = (file: string) => /\.test\.tsx?$/.test(file) || file.includes('/testing/')

const defaultPaletteNames = [
  'black',
  'white',
  'slate',
  'gray',
  'zinc',
  'neutral',
  'stone',
  'taupe',
  'mauve',
  'mist',
  'olive',
  'red',
  'orange',
  'amber',
  'yellow',
  'lime',
  'green',
  'emerald',
  'teal',
  'cyan',
  'sky',
  'blue',
  'indigo',
  'violet',
  'purple',
  'fuchsia',
  'pink',
  'rose',
]

const colorUtilities = [
  'bg',
  'text',
  'border(?:-[xytrblse])?',
  'divide',
  'outline',
  'ring(?:-offset)?',
  'inset-ring',
  'shadow',
  'inset-shadow',
  'drop-shadow',
  'text-shadow',
  'fill',
  'stroke',
  'accent',
  'caret',
  'decoration',
  'placeholder',
  'from',
  'via',
  'to',
]

const defaultPaletteClass = new RegExp(
  `(?:^|[\\s"'\`:!])(?:${colorUtilities.join('|')})-(?:${defaultPaletteNames.join('|')})(?:-\\d{2,3})?(?:\\/\\d+)?(?![\\w-])`,
  'm',
)

const rules = [
  {
    pattern: /(?:^|[\s"'`])dark:/m,
    message: 'uses a dark: variant; themes come from light-dark() tokens',
  },
  {
    pattern: defaultPaletteClass,
    message: 'uses a Tailwind default palette color; colors come from the tokens',
  },
  { pattern: /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i, message: 'has a raw hex color' },
  { pattern: /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/, message: 'has a raw color function' },
]

function filesUnder(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return filesUnder(path)
    return checkedFile.test(entry.name) ? [path] : []
  })
}

const problems = filesUnder(sourceDirectory).flatMap((path) => {
  const file = relative(root, path)
  if (colorHomes.has(file) || isTestOnly(file)) return []
  const source = readFileSync(path, 'utf8')
  return rules.flatMap(({ pattern, message }) => {
    const match = source.match(pattern)
    if (match?.index === undefined) return []
    const line = source.slice(0, match.index).split('\n').length
    return [`${file}:${line} ${message}`]
  })
})

const lightScopeFile = 'src/styles/runner.css'

function themedTokenNames(css: string) {
  return Array.from(css.matchAll(/(--color-[\w-]+):\s*light-dark\(/g), ([, name]) => name)
}

function lightScopeProblems() {
  const tokens = readFileSync(join(root, 'src/styles/tokens.css'), 'utf8')
  const lightScope = readFileSync(join(root, lightScopeFile), 'utf8')
  return themedTokenNames(tokens)
    .filter((name) => !lightScope.includes(`${name}: --theme(${name} inline);`))
    .map((name) => `${lightScopeFile} does not redeclare ${name} for the light board scope`)
}

problems.push(...lightScopeProblems())

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(
  'tokens: no dark: variants or raw colors outside the token files, the light board scope is complete',
)
