import { globSync, readFileSync } from 'node:fs'
import { compilerProblemsOf } from './compilerProblems.ts'
import { isCompiledSource } from './react-compiler-options.ts'

const checkedFiles = globSync('src/**/*.{ts,tsx}').filter((file) => isCompiledSource(`/${file}`))
const noMemoException = /exceptions\s*:\s*\[[^\]]*['"]no-memo['"]/

function technologyFolderOf(file: string) {
  return /^src\/technologies\/([^/]+)\//.exec(file)?.[1]
}

function allowsNoMemo(file: string) {
  const folder = technologyFolderOf(file)
  if (folder === undefined) return false
  return noMemoException.test(readFileSync(`src/technologies/${folder}/meta.ts`, 'utf8'))
}

const problems = checkedFiles.flatMap((file) =>
  compilerProblemsOf(file, readFileSync(file, 'utf8'), allowsNoMemo(file)),
)
if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`react compiler: ${checkedFiles.length} files compile cleanly`)
