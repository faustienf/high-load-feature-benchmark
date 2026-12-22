import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'

const allowedRegistry = 'https://registry.npmjs.org/'
const maxFileBytes = 2_000_000
const absoluteHomePath = /(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)[\w.-]+/

const problems: string[] = []

const lockfile = readFileSync('pnpm-lock.yaml', 'utf8')
for (const url of lockfile.match(/https?:\/\/[^\s'"]+/g) ?? []) {
  if (!url.startsWith(allowedRegistry)) problems.push(`pnpm-lock.yaml points to ${url}`)
}

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => file !== '' && existsSync(file))

for (const file of files) {
  if (statSync(file).size > maxFileBytes)
    problems.push(`${file} is larger than ${maxFileBytes} bytes`)
  const content = readFileSync(file)
  if (content.includes(0)) continue
  const match = content.toString('utf8').match(absoluteHomePath)
  if (match) problems.push(`${file} contains an absolute home path: ${match[0]}`)
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`hygiene: ${files.length} files clean`)
