import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { packageNameOf, parseDeclarations } from './sourceChecks.ts'
import type { AstNode } from './sourceChecks.ts'
import { repoRoot } from './technologyFolder.ts'

const declarationFilePattern = /\.d\.[cm]?ts$/

const namedDeclarations = new Set([
  'TSDeclareFunction',
  'FunctionDeclaration',
  'ClassDeclaration',
  'TSInterfaceDeclaration',
  'TSTypeAliasDeclaration',
  'TSEnumDeclaration',
  'TSModuleDeclaration',
])

const memberDeclarations = new Set([
  'TSPropertySignature',
  'TSMethodSignature',
  'TSDeclareMethod',
  'ClassMethod',
  'ClassProperty',
  'ClassAccessorProperty',
])

const skippedKeys = new Set(['loc', 'start', 'end', 'extra', 'leadingComments', 'trailingComments'])

type DeclaredExports = {
  names: string[]
  reExportedPackages: string[]
  importedPackages: string[]
  members: string[]
}

export type DeclaredApi = { exports: ReadonlySet<string>; members: ReadonlySet<string> }

const apiByPackageDir = new Map<string, DeclaredApi>()

function nameOf(node: unknown): string | null {
  if (typeof node !== 'object' || node === null) return null
  const name: unknown = Reflect.get(node, 'name') ?? Reflect.get(node, 'value')
  return typeof name === 'string' ? name : null
}

function statementsOf(node: unknown): AstNode[] {
  if (typeof node !== 'object' || node === null) return []
  const body: unknown = Reflect.get(node, 'body')
  return Array.isArray(body) ? (body as AstNode[]) : []
}

function declarationNames(declaration: AstNode | null | undefined): string[] {
  if (declaration === null || declaration === undefined) return []
  const names =
    declaration.type === 'VariableDeclaration'
      ? ((declaration.declarations as AstNode[] | undefined) ?? []).map(({ id }) => nameOf(id))
      : namedDeclarations.has(declaration.type)
        ? [nameOf(declaration.id)]
        : []
  return names.filter((name) => name !== null)
}

function isAmbientModule(statement: AstNode) {
  const id = statement.id
  return (
    statement.type === 'TSModuleDeclaration' &&
    typeof id === 'object' &&
    id !== null &&
    Reflect.get(id, 'type') === 'StringLiteral'
  )
}

function isNode(value: unknown): value is AstNode {
  return (
    typeof value === 'object' && value !== null && typeof Reflect.get(value, 'type') === 'string'
  )
}

function memberNamesIn(node: AstNode, members: string[]) {
  if (memberDeclarations.has(node.type) && node.computed !== true) {
    const name = nameOf(node.key)
    if (name !== null) members.push(name)
  }
  for (const [key, value] of Object.entries(node)) {
    if (skippedKeys.has(key)) continue
    for (const child of Array.isArray(value) ? value : [value]) {
      if (isNode(child)) memberNamesIn(child, members)
    }
  }
}

function packageSourceOf(statement: AstNode) {
  const source = nameOf(statement.source)
  return source === null || /^[./]/.test(source) ? null : packageNameOf(source)
}

function exportsOfStatements(statements: readonly AstNode[]): Omit<DeclaredExports, 'members'> {
  const names: string[] = []
  const reExportedPackages: string[] = []
  const importedPackages: string[] = []
  for (const statement of statements) {
    const packageSource = packageSourceOf(statement)
    if (isAmbientModule(statement)) {
      const inner = exportsOfStatements(statementsOf(statement.body))
      names.push(...inner.names)
      reExportedPackages.push(...inner.reExportedPackages)
      importedPackages.push(...inner.importedPackages)
    } else if (statement.type === 'ImportDeclaration') {
      if (packageSource !== null) importedPackages.push(packageSource)
    } else if (statement.type === 'ExportNamedDeclaration') {
      if (packageSource !== null) importedPackages.push(packageSource)
      const specifiers = (statement.specifiers as AstNode[] | undefined) ?? []
      names.push(...declarationNames(statement.declaration as AstNode | null))
      for (const { exported } of specifiers) {
        const name = nameOf(exported)
        if (name !== null) names.push(name)
      }
    } else if (statement.type === 'ExportAllDeclaration') {
      const exported = nameOf(statement.exported)
      if (exported !== null) names.push(exported)
      else if (packageSource !== null) reExportedPackages.push(packageSource)
    }
  }
  return { names, reExportedPackages, importedPackages }
}

function declarationFilesUnder(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter(
      (file) => declarationFilePattern.test(file) && !file.split(sep).includes('node_modules'),
    )
    .map((file) => join(dir, file))
}

function installedPackageDir(name: string, from: string): string | null {
  const candidate = join(from, 'node_modules', name)
  if (existsSync(join(candidate, 'package.json'))) return realpathSync(candidate)
  const parent = dirname(from)
  return parent === from ? null : installedPackageDir(name, parent)
}

function declaredApiOfFile(file: string): DeclaredExports {
  try {
    const { program } = parseDeclarations(file, readFileSync(file, 'utf8'))
    const members: string[] = []
    if (isNode(program)) memberNamesIn(program, members)
    return { ...exportsOfStatements(statementsOf(program)), members }
  } catch {
    return { names: [], reExportedPackages: [], importedPackages: [], members: [] }
  }
}

type CollectedApi = { exports: Set<string>; members: Set<string> }

function packageDirsOf(names: readonly string[], from: string): string[] {
  return names.flatMap((name) => {
    const dir = installedPackageDir(name, from)
    return dir === null ? [] : [dir]
  })
}

function collectApi(
  packageDir: string,
  api: CollectedApi,
  visited: Set<string>,
  importedDirs: Set<string>,
) {
  if (visited.has(packageDir)) return
  visited.add(packageDir)
  for (const file of declarationFilesUnder(packageDir)) {
    const declared = declaredApiOfFile(file)
    for (const name of declared.names) api.exports.add(name)
    for (const name of declared.members) api.members.add(name)
    for (const dir of packageDirsOf(declared.reExportedPackages, packageDir)) {
      collectApi(dir, api, visited, importedDirs)
    }
    for (const dir of packageDirsOf(declared.importedPackages, packageDir)) importedDirs.add(dir)
  }
}

function collectMembers(packageDir: string, api: CollectedApi, visited: Set<string>) {
  if (visited.has(packageDir)) return
  visited.add(packageDir)
  for (const file of declarationFilesUnder(packageDir)) {
    const declared = declaredApiOfFile(file)
    for (const name of declared.members) api.members.add(name)
    const packages = [...declared.reExportedPackages, ...declared.importedPackages]
    for (const dir of packageDirsOf(packages, packageDir)) collectMembers(dir, api, visited)
  }
}

export function declaredApiOf(name: string): DeclaredApi {
  const packageDir = installedPackageDir(name, repoRoot)
  if (packageDir === null) return { exports: new Set(), members: new Set() }
  const cached = apiByPackageDir.get(packageDir)
  if (cached !== undefined) return cached
  const api = { exports: new Set<string>(), members: new Set<string>() }
  const visited = new Set<string>()
  const importedDirs = new Set<string>()
  collectApi(packageDir, api, visited, importedDirs)
  for (const dir of importedDirs) collectMembers(dir, api, visited)
  apiByPackageDir.set(packageDir, api)
  return api
}
