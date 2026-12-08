import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const sourceDir = '.agents/skills'
const mirrorDir = '.claude/skills'
const skillFile = 'SKILL.md'
const isCheck = process.argv.includes('--check')

const skillNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const maxNameLength = 64
const maxDescriptionLength = 1024
const frontMatterKeys = ['name', 'description']

const listSkills = (dir: string) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : []

const readSkill = (dir: string, name: string) => {
  const file = join(dir, name, skillFile)
  return existsSync(file) ? readFileSync(file, 'utf8') : null
}

function frontMatterOf(source: string): Map<string, string> | null {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(source)
  if (match === null) return null
  const fields = new Map<string, string>()
  for (const line of (match[1] ?? '').split('\n')) {
    const separator = line.indexOf(': ')
    if (separator <= 0) return null
    fields.set(line.slice(0, separator), line.slice(separator + 2).trim())
  }
  return fields
}

function frontMatterProblems(name: string, source: string): string[] {
  const where = `${sourceDir}/${name}/${skillFile}`
  const fields = frontMatterOf(source)
  if (fields === null) return [`${where} needs front-matter with one "key: value" per line`]
  const problems: string[] = []
  const keys = [...fields.keys()]
  if (keys.join() !== frontMatterKeys.join()) {
    problems.push(`${where} front-matter holds ${keys.join(', ')}; allowed: name, description`)
  }
  const skillName = fields.get('name') ?? ''
  if (skillName !== name || !skillNamePattern.test(name) || name.length > maxNameLength) {
    problems.push(`${where} name must equal its folder in lowercase words joined by hyphens`)
  }
  const description = fields.get('description') ?? ''
  if (description.length === 0 || description.length > maxDescriptionLength) {
    problems.push(`${where} description must hold 1 to ${maxDescriptionLength} characters`)
  }
  return problems
}

function extraFiles(name: string) {
  return readdirSync(join(sourceDir, name)).filter((file) => file !== skillFile)
}

const sourceSkills = listSkills(sourceDir)
const drift: string[] = []
const invalid: string[] = []

for (const name of sourceSkills) {
  const source = readSkill(sourceDir, name)
  if (source === null) {
    drift.push(`${sourceDir}/${name} has no ${skillFile}`)
    continue
  }
  invalid.push(...frontMatterProblems(name, source))
  for (const file of extraFiles(name)) {
    invalid.push(`${sourceDir}/${name}/${file}: a skill holds only ${skillFile}`)
  }
  if (readSkill(mirrorDir, name) === source) continue
  drift.push(`${mirrorDir}/${name}/${skillFile} is out of date`)
  if (!isCheck) {
    mkdirSync(join(mirrorDir, name), { recursive: true })
    writeFileSync(join(mirrorDir, name, skillFile), source)
  }
}

for (const name of listSkills(mirrorDir)) {
  if (sourceSkills.includes(name)) continue
  drift.push(`${mirrorDir}/${name} has no source in ${sourceDir}`)
  if (!isCheck) rmSync(join(mirrorDir, name), { recursive: true })
}

if (invalid.length > 0) {
  console.error(invalid.join('\n'))
  process.exit(1)
}
if (isCheck && drift.length > 0) {
  console.error(`${drift.join('\n')}\nEdit ${sourceDir}, then run pnpm skills:sync`)
  process.exit(1)
}
console.log(
  isCheck ? `skills: ${sourceSkills.length} in sync` : `skills: ${drift.length} mirror updates`,
)
