import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, relative, resolve, sep } from 'node:path'
import type { Failure } from './errorCodes.ts'
import { isSourceFile, kitContractFile } from './technologyFolder.ts'
import type { TechnologyFolder } from './technologyFolder.ts'

type Location = { line: number; column: number }

export type AstNode = {
  type: string
  loc?: { start: Location } | null
  [key: string]: unknown
}

type Binding = {
  scope: { block: AstNode }
  path: NodePath
  kind: string
  referencePaths: NodePath[]
}

type Scope = {
  hasBinding(name: string, noGlobals?: boolean): boolean
  getBinding(name: string): Binding | undefined
}

type NodePath = {
  node: AstNode
  parent: AstNode
  parentPath: NodePath | null
  scope: Scope
  isReferencedIdentifier(): boolean
  findParent(matches: (path: NodePath) => boolean): NodePath | null
  get(key: string): NodePath
  traverse(visitors: Record<string, (path: NodePath) => void>): void
  skip(): void
}

type Babel = {
  parseSync(code: string, options: Record<string, unknown>): AstNode | null
  traverse(ast: AstNode, visitors: Record<string, (path: NodePath) => void>): void
}

const require = createRequire(import.meta.url)
const babel: Babel = require('@babel/core')

export type SourceFile = { file: string; name: string; source: string; ast: AstNode }

type Found = { file: SourceFile; node: AstNode; text: string }

export const allowedGlobals = new Set([
  'undefined',
  'NaN',
  'Infinity',
  'arguments',
  'Object',
  'Array',
  'Boolean',
  'Number',
  'BigInt',
  'String',
  'Symbol',
  'RegExp',
  'Error',
  'AggregateError',
  'EvalError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'TypeError',
  'URIError',
  'Map',
  'Set',
  'WeakMap',
  'WeakSet',
  'ArrayBuffer',
  'DataView',
  'Int8Array',
  'Uint8Array',
  'Uint8ClampedArray',
  'Int16Array',
  'Uint16Array',
  'Int32Array',
  'Uint32Array',
  'Float32Array',
  'Float64Array',
  'BigInt64Array',
  'BigUint64Array',
  'Math',
  'JSON',
  'Reflect',
  'Proxy',
  'isFinite',
  'isNaN',
  'parseFloat',
  'parseInt',
  'encodeURI',
  'encodeURIComponent',
  'decodeURI',
  'decodeURIComponent',
])

const schedulesWork = 'schedules work outside dispatch'
const evaluatesCode = 'evaluates code the checks cannot read'
const followsTheCollector = 'runs callbacks when the garbage collector decides'
const sharesMemory = 'shares memory or blocks across threads'

export const forbiddenApis: ReadonlyMap<string, string> = new Map([
  ...[
    'setTimeout',
    'setInterval',
    'setImmediate',
    'clearTimeout',
    'clearInterval',
    'clearImmediate',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'requestIdleCallback',
    'cancelIdleCallback',
    'queueMicrotask',
    'Promise',
    'MessageChannel',
    'BroadcastChannel',
    'Worker',
    'SharedWorker',
    'postMessage',
    'addEventListener',
    'removeEventListener',
    'onmessage',
    'scheduler',
  ].map((name) => [name, schedulesWork] as const),
  ...['eval', 'Function', '.constructor'].map((name) => [name, evaluatesCode] as const),
  ...['WeakRef', 'FinalizationRegistry'].map((name) => [name, followsTheCollector] as const),
  ...['Atomics', 'SharedArrayBuffer'].map((name) => [name, sharesMemory] as const),
])

type ForbiddenUse = { code: 'E-FORBIDDEN-API' | 'E-GLOBALS'; reason: string }

const randomness: ForbiddenUse = {
  code: 'E-GLOBALS',
  reason: 'reads randomness, which the harness owns',
}
const asyncIteration: ForbiddenUse = { code: 'E-FORBIDDEN-API', reason: schedulesWork }

const forbiddenMembers = new Map<string, ReadonlyMap<string, ForbiddenUse>>([
  ['Math', new Map([['random', randomness]])],
  ['Array', new Map([['fromAsync', asyncIteration]])],
])

const valueOnlyThroughMembers = new Set(['Math'])

const promiseContinuations = new Set(['then', 'catch', 'finally'])

const codeBuildingKey = 'constructor'

const continuationString = 'then'

const reflectiveReads: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ['Reflect', new Set(['get', 'getOwnPropertyDescriptor'])],
  ['Object', new Set(['getOwnPropertyDescriptor'])],
])

const prototypeReads = new Set(['getPrototypeOf'])

const declarationSources = new Set([
  'ImportDeclaration',
  'ExportNamedDeclaration',
  'ExportAllDeclaration',
  'TSImportType',
  'TSExternalModuleReference',
])

const ambientDeclarations =
  'VariableDeclaration|TSDeclareFunction|ClassDeclaration|TSModuleDeclaration|TSEnumDeclaration'

const writingCalls: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ['Object', new Set(['assign', 'defineProperty', 'defineProperties', 'setPrototypeOf'])],
  ['Reflect', new Set(['set', 'defineProperty', 'deleteProperty', 'setPrototypeOf'])],
])

const borrowingCalls = new Set(['call', 'apply'])

const maxAliasDepth = 8

const typeExpressionWrappers = new Set([
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
  'TSTypeAssertion',
  'TSInstantiationExpression',
])

const declarationStatements = new Set([
  'ImportDeclaration',
  'ExportAllDeclaration',
  'FunctionDeclaration',
  'ClassDeclaration',
  'TSTypeAliasDeclaration',
  'TSInterfaceDeclaration',
  'TSDeclareFunction',
  'TSModuleDeclaration',
  'EmptyStatement',
])

const functionNodes = new Set([
  'ArrowFunctionExpression',
  'FunctionExpression',
  'FunctionDeclaration',
  'ClassMethod',
  'ObjectMethod',
  'ClassPrivateMethod',
])

const iterationMethods = new Set([
  'map',
  'forEach',
  'reduce',
  'reduceRight',
  'filter',
  'flatMap',
  'sort',
  'fill',
  'from',
  'some',
  'every',
  'find',
])

const mutatingMethods = new Set([
  'push',
  'pop',
  'shift',
  'unshift',
  'splice',
  'sort',
  'reverse',
  'fill',
  'copyWithin',
  'set',
  'add',
  'delete',
  'clear',
  'setState',
  'setKey',
  'send',
  'dispatch',
  'setQueryData',
])

const memberNodes = new Set(['MemberExpression', 'OptionalMemberExpression'])

const callNodes = new Set(['CallExpression', 'OptionalCallExpression'])

const skippedKeys = new Set([
  'loc',
  'start',
  'end',
  'extra',
  'leadingComments',
  'trailingComments',
  'innerComments',
  'range',
])

function isNode(value: unknown): value is AstNode {
  return (
    typeof value === 'object' && value !== null && typeof Reflect.get(value, 'type') === 'string'
  )
}

function childNodes(node: AstNode): AstNode[] {
  return Object.entries(node)
    .filter(([key]) => !skippedKeys.has(key))
    .flatMap(([, value]) => (Array.isArray(value) ? value : [value]))
    .filter(isNode)
}

function nodeAt(node: AstNode, key: string): AstNode | null {
  const value = node[key]
  return isNode(value) ? value : null
}

function stringAt(node: AstNode | null, key: string): string | null {
  const value = node?.[key]
  return typeof value === 'string' ? value : null
}

function locationOf({ file, node }: Pick<Found, 'file' | 'node'>) {
  const start = node.loc?.start
  return start === undefined ? file.name : `${file.name}:${start.line}:${start.column + 1}`
}

export function parseSource(file: string, name: string, source: string): SourceFile {
  const ast = babel.parseSync(source, {
    filename: file,
    babelrc: false,
    configFile: false,
    parserOpts: { plugins: ['typescript', 'jsx'] },
  })
  if (ast === null) throw new Error('babel returned no syntax tree')
  return { file, name, source, ast }
}

export function parseDeclarations(file: string, source: string): AstNode {
  const ast = babel.parseSync(source, {
    filename: file,
    babelrc: false,
    configFile: false,
    parserOpts: { plugins: [['typescript', { dts: true }]] },
  })
  if (ast === null) throw new Error('babel returned no syntax tree')
  return ast
}

const identifierPattern = /^[A-Za-z_$][\w$]*$/

export type SourceNames = { names: Set<string>; members: Set<string> }

export function sourceNamesOf(files: readonly SourceFile[]): SourceNames {
  const names = new Set<string>()
  const members = new Set<string>()
  visit(files, () => ({
    'Identifier|JSXIdentifier'(path) {
      const name = stringAt(path.node, 'name')
      if (name !== null) names.add(name)
    },
    StringLiteral(path) {
      const value = stringAt(path.node, 'value')
      if (value !== null && identifierPattern.test(value)) names.add(value)
    },
    'MemberExpression|OptionalMemberExpression'(path) {
      const key = memberKey(path.node)
      if (key !== null) members.add(key)
    },
  }))
  return { names, members }
}

export function parseSources(
  folder: TechnologyFolder,
  files: readonly string[],
): SourceFile[] | Failure {
  const parsed: SourceFile[] = []
  for (const file of files) {
    const name = relative(folder.dir, file)
    try {
      parsed.push(parseSource(file, name, readFileSync(file, 'utf8')))
    } catch (error) {
      const reason = error instanceof Error ? error.message.split('\n')[0] : String(error)
      return { code: 'E-TYPECHECK', where: name, message: `the file does not parse: ${reason}` }
    }
  }
  return parsed
}

function visit(
  files: readonly SourceFile[],
  visitors: (file: SourceFile) => Record<string, (path: NodePath) => void>,
) {
  for (const file of files) babel.traverse(file.ast, visitors(file))
}

export function findNotImplemented(
  folder: TechnologyFolder,
  files: readonly SourceFile[],
): Failure | null {
  const pieces: Found[] = []
  visit(files, (file) => ({
    CallExpression(path) {
      const callee = nodeAt(path.node, 'callee')
      const [argument] = (path.node.arguments as AstNode[] | undefined) ?? []
      if (callee?.type !== 'Identifier' || callee.name !== 'notImplemented') return
      const piece = argument?.type === 'StringLiteral' ? stringAt(argument, 'value') : null
      pieces.push({ file, node: path.node, text: piece ?? '(unnamed)' })
    },
  }))
  if (pieces.length === 0) return null
  const names = pieces.map(({ text }) => text)
  return {
    code: 'E-NOT-IMPLEMENTED',
    where: folder.id,
    message: `${names.length} ${names.length === 1 ? 'piece still throws' : 'pieces still throw'} notImplemented(): ${names.join(', ')}`,
    details: pieces.map((piece) => `${locationOf(piece)} ${piece.text}`),
  }
}

export type ImportEdge = { file: SourceFile; node: AstNode; specifier: string | null }

function importArgument(node: AstNode): string | null {
  const argument = nodeAt(node, 'argument')
  if (argument?.type === 'StringLiteral') return stringAt(argument, 'value')
  const literal = argument?.type === 'TSLiteralType' ? nodeAt(argument, 'literal') : null
  return literal?.type === 'StringLiteral' ? stringAt(literal, 'value') : null
}

export function importsOf(files: readonly SourceFile[]): ImportEdge[] {
  const edges: ImportEdge[] = []
  visit(files, (file) => {
    const fromSource = (path: NodePath) => {
      const source = nodeAt(path.node, 'source')
      if (source !== null)
        edges.push({ file, node: path.node, specifier: stringAt(source, 'value') })
    }
    return {
      ImportDeclaration: fromSource,
      ExportNamedDeclaration: fromSource,
      ExportAllDeclaration: fromSource,
      TSImportType(path) {
        edges.push({ file, node: path.node, specifier: importArgument(path.node) })
      },
      CallExpression(path) {
        if (nodeAt(path.node, 'callee')?.type !== 'Import') return
        const [argument] = (path.node.arguments as AstNode[] | undefined) ?? []
        const specifier = argument?.type === 'StringLiteral' ? stringAt(argument, 'value') : null
        edges.push({ file, node: path.node, specifier })
      },
      ImportExpression(path) {
        const source = nodeAt(path.node, 'source')
        edges.push({
          file,
          node: path.node,
          specifier: source?.type === 'StringLiteral' ? stringAt(source, 'value') : null,
        })
      },
    }
  })
  return edges
}

export function packageNameOf(specifier: string) {
  const [first = '', second = ''] = specifier.split('/')
  return first.startsWith('@') ? `${first}/${second}` : first
}

function isRelative(specifier: string) {
  return specifier.startsWith('.') || specifier.startsWith('/')
}

export function importedPackages(edges: readonly ImportEdge[]): Set<string> {
  return new Set(
    edges
      .map(({ specifier }) => specifier)
      .filter((specifier) => specifier !== null && !isRelative(specifier))
      .map((specifier) => packageNameOf(specifier ?? '')),
  )
}

export function checkImports(
  folder: TechnologyFolder,
  edges: readonly ImportEdge[],
  packages: readonly string[],
): Failure | null {
  const allowed = 'src/kit/tech.ts, files of this folder, react and the packages in meta.packages'
  for (const edge of edges) {
    const { specifier } = edge
    if (specifier === null) {
      return {
        code: 'E-IMPORTS',
        where: locationOf(edge),
        message: 'an import with a computed path',
        expected: allowed,
      }
    }
    if (isRelative(specifier)) {
      const target = resolve(dirname(edge.file.file), specifier)
      const isOwn = target.startsWith(folder.dir + sep)
      if (target === kitContractFile || (isOwn && isSourceFile(target))) continue
      return {
        code: 'E-IMPORTS',
        where: locationOf(edge),
        message: isOwn
          ? `imports ${specifier}, which is not a TypeScript source of the folder`
          : `imports ${specifier}, outside the technology folder`,
        expected: allowed,
        actual: specifier,
      }
    }
    const name = packageNameOf(specifier)
    if (name === 'react' || packages.includes(name)) continue
    return {
      code: 'E-IMPORTS',
      where: locationOf(edge),
      message: `imports ${specifier}, a package that meta.packages does not list`,
      expected: allowed,
      actual: specifier,
    }
  }
  return null
}

function isInTypePosition(path: NodePath) {
  return (
    path.findParent(
      ({ node }) => node.type.startsWith('TS') && !typeExpressionWrappers.has(node.type),
    ) !== null
  )
}

type GlobalUse = Found & ForbiddenUse

function constantPart(node: AstNode | null): string | null {
  if (node?.type === 'NumericLiteral') return String(node.value)
  return constantString(node)
}

function templateString(node: AstNode): string | null {
  const quasis = (node.quasis as { value?: { cooked?: unknown } }[] | undefined) ?? []
  const parts = ((node.expressions as AstNode[] | undefined) ?? []).map(constantPart)
  if (parts.some((part) => part === null)) return null
  return quasis
    .map(
      ({ value }, index) =>
        `${typeof value?.cooked === 'string' ? value.cooked : ''}${parts[index] ?? ''}`,
    )
    .join('')
}

function constantString(node: AstNode | null): string | null {
  if (node === null) return null
  if (node.type === 'StringLiteral') return stringAt(node, 'value')
  if (node.type === 'TemplateLiteral') return templateString(node)
  if (typeExpressionWrappers.has(node.type)) return constantString(nodeAt(node, 'expression'))
  if (node.type !== 'BinaryExpression' || node.operator !== '+') return null
  const left = nodeAt(node, 'left')
  const right = nodeAt(node, 'right')
  if (constantString(left) === null && constantString(right) === null) return null
  const [leftPart, rightPart] = [constantPart(left), constantPart(right)]
  return leftPart === null || rightPart === null ? null : `${leftPart}${rightPart}`
}

function memberKey(member: AstNode): string | null {
  const property = nodeAt(member, 'property')
  if (property === null) return null
  if (member.computed !== true) return stringAt(property, 'name')
  return constantPart(property)
}

function propertyKey(property: AstNode): string | null {
  if (property.type === 'RestElement') return null
  const key = nodeAt(property, 'key')
  if (property.computed === true) return constantPart(key)
  return stringAt(key, 'name') ?? stringAt(key, 'value')
}

function patternKeys(pattern: AstNode): (string | null)[] {
  return ((pattern.properties as AstNode[] | undefined) ?? []).map(propertyKey)
}

function readKeysOf(path: NodePath): (string | null)[] | 'value' {
  const { node, parent } = path
  if (memberNodes.has(parent.type) && parent.object === node) return [memberKey(parent)]
  const pattern =
    parent.type === 'VariableDeclarator' && parent.init === node
      ? nodeAt(parent, 'id')
      : parent.type === 'AssignmentExpression' && parent.right === node
        ? nodeAt(parent, 'left')
        : null
  return pattern?.type === 'ObjectPattern' ? patternKeys(pattern) : 'value'
}

function builtInUse(name: string, path: NodePath): Omit<GlobalUse, 'file' | 'node'> | null {
  const keys = readKeysOf(path)
  if (keys === 'value') {
    if (!valueOnlyThroughMembers.has(name)) return null
    return {
      code: 'E-GLOBALS',
      text: name,
      reason: `uses ${name} as a value, not through a member`,
    }
  }
  const forbidden = forbiddenMembers.get(name)
  for (const key of keys) {
    if (key === null) {
      return {
        code: 'E-GLOBALS',
        text: `${name}[…]`,
        reason: `reads a member of ${name} through a computed key or a rest element`,
      }
    }
    const use = forbidden?.get(key)
    if (use !== undefined) return { ...use, text: `${name}.${key}` }
  }
  return null
}

function isAssignedName(path: NodePath) {
  return path.parent.type === 'AssignmentExpression' && path.parent.left === path.node
}

function isPrototypeRead(node: AstNode): boolean {
  const callee = node.type === 'CallExpression' ? nodeAt(node, 'callee') : null
  if (callee === null || !memberNodes.has(callee.type)) return false
  const owner = stringAt(nodeAt(callee, 'object'), 'name')
  const method = memberKey(callee)
  return (
    (owner === 'Object' || owner === 'Reflect') && method !== null && prototypeReads.has(method)
  )
}

function isFunctionReference(path: NodePath, node: AstNode | null): boolean {
  if (node === null) return false
  if (typeExpressionWrappers.has(node.type)) {
    return isFunctionReference(path, nodeAt(node, 'expression'))
  }
  if (functionNodes.has(node.type) || node.type === 'ClassExpression') return true
  if (isPrototypeRead(node)) return true
  const name = node.type === 'Identifier' ? stringAt(node, 'name') : null
  const declared = name === null ? undefined : path.scope.getBinding(name)?.path.node
  if (declared === undefined) return false
  if (declared.type === 'FunctionDeclaration' || declared.type === 'ClassDeclaration') return true
  const init = declared.type === 'VariableDeclarator' ? nodeAt(declared, 'init') : null
  return init !== null && (functionNodes.has(init.type) || init.type === 'ClassExpression')
}

function reflectiveRead(node: AstNode): { owner: string; method: string } | null {
  const callee = node.type === 'CallExpression' ? nodeAt(node, 'callee') : null
  if (callee === null || !memberNodes.has(callee.type)) return null
  const owner = stringAt(nodeAt(callee, 'object'), 'name')
  const method = memberKey(callee)
  if (owner === null || method === null || reflectiveReads.get(owner)?.has(method) !== true) {
    return null
  }
  return { owner, method }
}

function isStringInCode(path: NodePath) {
  return !declarationSources.has(path.parent.type) && !isInTypePosition(path)
}

function isOutermostString(path: NodePath) {
  const { parent } = path
  const isPart =
    (parent.type === 'BinaryExpression' && parent.operator === '+') ||
    parent.type === 'TemplateLiteral'
  return !isPart || constantString(parent) === null
}

function patternKeyNodes(pattern: AstNode): { node: AstNode; key: string | null }[] {
  return ((pattern.properties as AstNode[] | undefined) ?? []).map((property) => ({
    node: property,
    key: propertyKey(property),
  }))
}

function globalUses(files: readonly SourceFile[]): GlobalUse[] {
  const found: GlobalUse[] = []
  visit(files, (file) => ({
    Identifier(path) {
      const name = stringAt(path.node, 'name')
      if (name === null || isInTypePosition(path)) return
      if (!path.isReferencedIdentifier() && !isAssignedName(path)) return
      if (path.scope.hasBinding(name, true)) return
      const reason = forbiddenApis.get(name)
      const use: Omit<GlobalUse, 'file' | 'node'> | null =
        reason !== undefined
          ? { code: 'E-FORBIDDEN-API', text: name, reason }
          : !allowedGlobals.has(name)
            ? { code: 'E-GLOBALS', text: name, reason: 'reads a global the harness owns' }
            : builtInUse(name, path)
      if (use !== null) found.push({ file, node: path.node, ...use })
    },
    MetaProperty(path) {
      const text = 'import.meta'
      found.push({ file, node: path.node, code: 'E-GLOBALS', text, reason: 'reads build globals' })
    },
    'MemberExpression|OptionalMemberExpression'(path) {
      const key = memberKey(path.node)
      const isComputedOnFunction =
        key === null && isFunctionReference(path, nodeAt(path.node, 'object'))
      if (key !== codeBuildingKey && !isComputedOnFunction) return
      const text = key === null ? 'a computed key of a function' : `.${codeBuildingKey}`
      found.push({ file, node: path.node, code: 'E-FORBIDDEN-API', text, reason: evaluatesCode })
    },
    CallExpression(path) {
      const read = reflectiveRead(path.node)
      const [target, key] = (path.node.arguments as AstNode[] | undefined) ?? []
      if (read === null || key === undefined || constantPart(key) !== null) return
      if (!isFunctionReference(path, target ?? null)) return
      const text = `${read.owner}.${read.method}() with a computed key of a function`
      found.push({ file, node: path.node, code: 'E-FORBIDDEN-API', text, reason: evaluatesCode })
    },
    'StringLiteral|TemplateLiteral|BinaryExpression'(path) {
      if (constantString(path.node) !== codeBuildingKey) return
      if (!isStringInCode(path) || !isOutermostString(path)) return
      const text = `the string '${codeBuildingKey}'`
      found.push({ file, node: path.node, code: 'E-FORBIDDEN-API', text, reason: evaluatesCode })
    },
    ObjectPattern(path) {
      if (isInTypePosition(path)) return
      const property = patternKeyNodes(path.node).find(({ key }) => key === codeBuildingKey)
      if (property === undefined) return
      const text = `{ ${codeBuildingKey} }`
      found.push({
        file,
        node: property.node,
        code: 'E-FORBIDDEN-API',
        text,
        reason: evaluatesCode,
      })
    },
    [ambientDeclarations](path) {
      if (path.node.declare !== true) return
      found.push({
        file,
        node: path.node,
        code: 'E-GLOBALS',
        text: 'declare',
        reason: 'declares an ambient global instead of reading the store input',
      })
    },
  }))
  return found
}

function deferredContinuations(files: readonly SourceFile[]): Found[] {
  const found: Found[] = []
  visit(files, (file) => ({
    AwaitExpression(path) {
      found.push({ file, node: path.node, text: 'await' })
    },
    Function(path) {
      if (path.node.async === true) found.push({ file, node: path.node, text: 'an async function' })
    },
    'CallExpression|OptionalCallExpression'(path) {
      const callee = nodeAt(path.node, 'callee')
      if (callee?.type === 'Import') {
        found.push({ file, node: path.node, text: 'import()' })
        return
      }
      const method = callee !== null && memberNodes.has(callee.type) ? memberKey(callee) : null
      if (method !== null && promiseContinuations.has(method)) {
        found.push({ file, node: path.node, text: `.${method}()` })
      }
    },
    'MemberExpression|OptionalMemberExpression'(path) {
      const key = memberKey(path.node)
      if (key === null || !promiseContinuations.has(key)) return
      const isCalled = callNodes.has(path.parent.type) && path.parent.callee === path.node
      if (!isCalled) found.push({ file, node: path.node, text: `.${key}` })
    },
    ObjectPattern(path) {
      if (isInTypePosition(path)) return
      const property = patternKeyNodes(path.node).find(
        ({ key }) => key !== null && promiseContinuations.has(key),
      )
      if (property !== undefined)
        found.push({ file, node: property.node, text: `{ ${property.key} }` })
    },
    'StringLiteral|TemplateLiteral|BinaryExpression'(path) {
      if (constantString(path.node) !== continuationString) return
      if (isStringInCode(path) && isOutermostString(path)) {
        found.push({ file, node: path.node, text: `the string '${continuationString}'` })
      }
    },
    ImportExpression(path) {
      found.push({ file, node: path.node, text: 'import()' })
    },
  }))
  return found
}

export function checkForbiddenApis(files: readonly SourceFile[]): Failure | null {
  const global = globalUses(files).find(({ code }) => code === 'E-FORBIDDEN-API')
  const continuation = deferredContinuations(files)[0]
  const use =
    global ?? (continuation === undefined ? undefined : { ...continuation, reason: schedulesWork })
  if (use === undefined) return null
  return {
    code: 'E-FORBIDDEN-API',
    where: locationOf(use),
    message: `uses ${use.text}, which ${use.reason}`,
    expected: 'synchronous work in dispatch, deferred library work through the deferred input',
    actual: use.text,
  }
}

export function checkGlobals(files: readonly SourceFile[]): Failure | null {
  const use = globalUses(files).find(({ code }) => code === 'E-GLOBALS')
  if (use === undefined) return null
  return {
    code: 'E-GLOBALS',
    where: locationOf(use),
    message: `${use.reason}: ${use.text}`,
    expected:
      'only the store input (state, sideEffects, derive, runSideEffect, deferred) and plain ECMAScript built-ins',
    actual: use.text,
  }
}

type FolderFunctions = {
  isFolderCallee(callee: AstNode): string | null
}

function isFunctionValue(node: AstNode | null): boolean {
  if (node === null) return false
  if (functionNodes.has(node.type) || node.type === 'ClassExpression') return true
  if (node.type !== 'ObjectExpression') return false
  const properties = (node.properties as AstNode[] | undefined) ?? []
  return properties.some(
    (property) => property.type === 'ObjectMethod' || isFunctionValue(nodeAt(property, 'value')),
  )
}

function declaredFunctionNames(declaration: AstNode | null): string[] {
  if (declaration === null) return []
  if (declaration.type === 'FunctionDeclaration' || declaration.type === 'ClassDeclaration') {
    const name = stringAt(nodeAt(declaration, 'id'), 'name')
    return name === null ? [] : [name]
  }
  if (declaration.type !== 'VariableDeclaration') return []
  return ((declaration.declarations as AstNode[] | undefined) ?? []).flatMap((declarator) => {
    const name = stringAt(nodeAt(declarator, 'id'), 'name')
    return name !== null && isFunctionValue(nodeAt(declarator, 'init')) ? [name] : []
  })
}

function programBody(file: SourceFile): AstNode[] {
  return (nodeAt(file.ast, 'program')?.body as AstNode[] | undefined) ?? []
}

function localFunctionNames(file: SourceFile): Set<string> {
  return new Set(
    programBody(file).flatMap((statement) =>
      statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportDefaultDeclaration'
        ? declaredFunctionNames(nodeAt(statement, 'declaration'))
        : declaredFunctionNames(statement),
    ),
  )
}

function exportedFunctionNames(file: SourceFile): Set<string> {
  const local = localFunctionNames(file)
  const exported = programBody(file).flatMap((statement) => {
    if (statement.type === 'ExportDefaultDeclaration') {
      const declaration = nodeAt(statement, 'declaration')
      const name = stringAt(declaration, 'name')
      const isFunction =
        isFunctionValue(declaration) ||
        declaredFunctionNames(declaration).length > 0 ||
        (name !== null && local.has(name))
      return isFunction ? ['default'] : []
    }
    if (statement.type !== 'ExportNamedDeclaration') return []
    if (nodeAt(statement, 'source') !== null) return []
    const declared = declaredFunctionNames(nodeAt(statement, 'declaration'))
    const specifiers = ((statement.specifiers as AstNode[] | undefined) ?? []).flatMap(
      (specifier) => {
        const localName = stringAt(nodeAt(specifier, 'local'), 'name')
        const exportedName = stringAt(nodeAt(specifier, 'exported'), 'name')
        return localName !== null && exportedName !== null && local.has(localName)
          ? [exportedName]
          : []
      },
    )
    return [...declared, ...specifiers]
  })
  return new Set(exported)
}

function folderFunctionsOf(
  file: SourceFile,
  filesByPath: ReadonlyMap<string, SourceFile>,
): FolderFunctions {
  const local = localFunctionNames(file)
  const imported = new Map<string, { target: SourceFile; name: string | null }>()
  for (const statement of programBody(file)) {
    if (statement.type !== 'ImportDeclaration' || statement.importKind === 'type') continue
    const specifier = stringAt(nodeAt(statement, 'source'), 'value')
    if (specifier === null || !isRelative(specifier)) continue
    const target = filesByPath.get(resolve(dirname(file.file), specifier))
    if (target === undefined) continue
    for (const each of (statement.specifiers as AstNode[] | undefined) ?? []) {
      const localName = stringAt(nodeAt(each, 'local'), 'name')
      if (localName === null || each.importKind === 'type') continue
      const name =
        each.type === 'ImportNamespaceSpecifier'
          ? null
          : each.type === 'ImportDefaultSpecifier'
            ? 'default'
            : (stringAt(nodeAt(each, 'imported'), 'name') ??
              stringAt(nodeAt(each, 'imported'), 'value'))
      imported.set(localName, { target, name })
    }
  }
  return {
    isFolderCallee(callee) {
      const name = stringAt(rootIdentifier(callee), 'name')
      if (name === null) return null
      const member = memberNodes.has(callee.type) ? memberKey(callee) : null
      const called = member === null ? name : `${name}.${member}`
      if (local.has(name)) return called
      const source = imported.get(name)
      if (source === undefined) return null
      const exported = exportedFunctionNames(source.target)
      if (source.name !== null) return exported.has(source.name) ? called : null
      return member !== null && exported.has(member) ? called : null
    },
  }
}

function workIn(node: AstNode, folder: FolderFunctions): { node: AstNode; text: string } | null {
  if (functionNodes.has(node.type)) return null
  if (node.type === 'NewExpression') {
    const callee = nodeAt(node, 'callee')
    return { node, text: `creates new ${stringAt(callee, 'name') ?? 'object'}()` }
  }
  if (node.type === 'AwaitExpression') return { node, text: 'awaits' }
  if (node.type === 'CallExpression') {
    const callee = nodeAt(node, 'callee')
    if (callee !== null && functionNodes.has(callee.type)) {
      return { node, text: 'runs a function right away' }
    }
    const folderCallee = callee === null ? null : folder.isFolderCallee(callee)
    if (folderCallee !== null) {
      return { node, text: `calls ${folderCallee}(), a function of the folder,` }
    }
    const method = callee !== null && memberNodes.has(callee.type) ? memberKey(callee) : null
    if (method !== null && iterationMethods.has(method))
      return { node, text: `iterates with .${method}()` }
  }
  for (const child of childNodes(node)) {
    const found = workIn(child, folder)
    if (found !== null) return found
  }
  return null
}

function moduleScopeProblem(
  statement: AstNode,
  folder: FolderFunctions,
): { node: AstNode; text: string } | null {
  if (declarationStatements.has(statement.type)) return null
  if (statement.type === 'ExportNamedDeclaration') {
    const declaration = nodeAt(statement, 'declaration')
    return declaration === null ? null : moduleScopeProblem(declaration, folder)
  }
  if (statement.type === 'ExportDefaultDeclaration') {
    const declaration = nodeAt(statement, 'declaration')
    return declaration === null || declarationStatements.has(declaration.type)
      ? null
      : workIn(declaration, folder)
  }
  if (statement.type === 'VariableDeclaration') {
    if (statement.kind !== 'const') {
      return {
        node: statement,
        text: `keeps mutable state in a module-level ${String(statement.kind)}`,
      }
    }
    const declarators = (statement.declarations as AstNode[] | undefined) ?? []
    for (const declarator of declarators) {
      const init = nodeAt(declarator, 'init')
      const found = init === null ? null : workIn(init, folder)
      if (found !== null) return found
    }
    return null
  }
  return { node: statement, text: `runs a ${statement.type} at module level` }
}

function rootIdentifier(node: AstNode | null): AstNode | null {
  let current = node
  while (
    current !== null &&
    (memberNodes.has(current.type) || typeExpressionWrappers.has(current.type))
  ) {
    current = nodeAt(current, memberNodes.has(current.type) ? 'object' : 'expression')
  }
  return current?.type === 'Identifier' ? current : null
}

function mutatedTarget(node: AstNode): AstNode | null {
  if (node.type === 'AssignmentExpression') {
    const left = nodeAt(node, 'left')
    return left !== null && memberNodes.has(left.type) ? left : null
  }
  if (
    node.type === 'UpdateExpression' ||
    (node.type === 'UnaryExpression' && node.operator === 'delete')
  ) {
    const argument = nodeAt(node, 'argument')
    return argument !== null && memberNodes.has(argument.type) ? argument : null
  }
  const callee = callNodes.has(node.type) ? nodeAt(node, 'callee') : null
  if (callee === null || !memberNodes.has(callee.type)) return null
  const method = memberKey(callee)
  if (method === null) return null
  const owner = stringAt(nodeAt(callee, 'object'), 'name')
  const [first, second] = (node.arguments as AstNode[] | undefined) ?? []
  if (owner !== null && writingCalls.get(owner)?.has(method) === true) return first ?? null
  if (owner === 'Reflect' && method === 'apply') {
    return isMutatingMethod(first ?? null) ? (second ?? null) : null
  }
  if (borrowingCalls.has(method) && isMutatingMethod(nodeAt(callee, 'object'))) {
    return first ?? null
  }
  return mutatingMethods.has(method) ? nodeAt(callee, 'object') : null
}

function isMutatingMethod(node: AstNode | null) {
  const method = node !== null && memberNodes.has(node.type) ? memberKey(node) : null
  return method !== null && mutatingMethods.has(method)
}

function aliasSource(binding: Binding): NodePath | null {
  const declarator = binding.path
  if (declarator.node.type !== 'VariableDeclarator') return null
  if (nodeAt(declarator.node, 'init') !== null) return declarator.get('init')
  const declaration = declarator.parentPath
  const loop = declaration?.parentPath
  const isLoopItem =
    (loop?.node.type === 'ForOfStatement' || loop?.node.type === 'ForInStatement') &&
    loop.node.left === declaration?.node
  return isLoopItem ? (loop?.get('right') ?? null) : null
}

const aliasBranches: Readonly<Record<string, readonly string[]>> = {
  MemberExpression: ['object'],
  OptionalMemberExpression: ['object'],
  ConditionalExpression: ['consequent', 'alternate'],
  LogicalExpression: ['left', 'right'],
  AssignmentExpression: ['right'],
  ...Object.fromEntries([...typeExpressionWrappers].map((type) => [type, ['expression']])),
}

function returnedValues(path: NodePath): NodePath[] {
  if (nodeAt(path.node, 'body')?.type !== 'BlockStatement') return [path.get('body')]
  const returned: NodePath[] = []
  path.traverse({
    ReturnStatement(statement) {
      if (nodeAt(statement.node, 'argument') !== null) returned.push(statement.get('argument'))
    },
    Function(inner) {
      inner.skip()
    },
  })
  return returned
}

function calledFunction(path: NodePath): NodePath | null {
  const callee = nodeAt(path.node, 'callee')
  const name = callee?.type === 'Identifier' ? stringAt(callee, 'name') : null
  const binding = name === null ? undefined : path.scope.getBinding(name)
  if (binding === undefined) return null
  if (binding.path.node.type === 'FunctionDeclaration') return binding.path
  const init =
    binding.path.node.type === 'VariableDeclarator' ? nodeAt(binding.path.node, 'init') : null
  return init !== null && functionNodes.has(init.type) ? binding.path.get('init') : null
}

function aliasRoots(path: NodePath | null, depth: number): NodePath[] {
  if (path === null || depth > maxAliasDepth) return []
  const { node } = path
  if (node.type === 'Identifier') return [path]
  if (node.type === 'SequenceExpression') {
    const expressions = (node.expressions as AstNode[] | undefined) ?? []
    return aliasRoots(path.get(`expressions.${expressions.length - 1}`), depth + 1)
  }
  if (node.type === 'CallExpression') {
    const called = calledFunction(path)
    return called === null
      ? []
      : returnedValues(called).flatMap((each) => aliasRoots(each, depth + 1))
  }
  return (aliasBranches[node.type] ?? []).flatMap((key) =>
    nodeAt(node, key) === null ? [] : aliasRoots(path.get(key), depth + 1),
  )
}

function moduleBindingOf(path: NodePath, depth = 0): string | null {
  const name = stringAt(path.node, 'name')
  const binding = name === null ? undefined : path.scope.getBinding(name)
  if (binding === undefined) return null
  if (binding.scope.block.type === 'Program') return name
  if (depth >= maxAliasDepth) return null
  for (const root of aliasRoots(aliasSource(binding), depth + 1)) {
    const moduleName = moduleBindingOf(root, depth + 1)
    if (moduleName !== null) return moduleName
  }
  return null
}

function writtenTarget(path: NodePath): NodePath | null {
  const target = mutatedTarget(path.node)
  if (target === null) return null
  const { node } = path
  if (node.type === 'AssignmentExpression') return path.get('left')
  if (node.type === 'UpdateExpression' || node.type === 'UnaryExpression') {
    return path.get('argument')
  }
  const callee = path.get('callee')
  if (target === nodeAt(callee.node, 'object')) return callee.get('object')
  const index = ((node.arguments as AstNode[] | undefined) ?? []).indexOf(target)
  return index === -1 ? null : path.get(`arguments.${index}`)
}

function moduleStateWrites(files: readonly SourceFile[]): Found[] {
  const found: Found[] = []
  visit(files, (file) => {
    const write = (path: NodePath) => {
      const [written] = aliasRoots(writtenTarget(path), 0).flatMap((root) => {
        const name = stringAt(root.node, 'name')
        const moduleName = moduleBindingOf(root)
        return name === null || moduleName === null ? [] : [{ name, moduleName }]
      })
      if (written === undefined) return
      const { name, moduleName } = written
      const through = moduleName === name ? '' : ` through ${name}`
      found.push({
        file,
        node: path.node,
        text: `writes to the module-level ${moduleName}${through}`,
      })
    }
    return {
      AssignmentExpression: write,
      UpdateExpression: write,
      UnaryExpression: write,
      'CallExpression|OptionalCallExpression': write,
    }
  })
  return found
}

export function checkModuleScope(files: readonly SourceFile[]): Failure | null {
  const [write] = moduleStateWrites(files)
  if (write !== undefined) {
    return {
      code: 'E-MODULE-SCOPE',
      where: locationOf(write),
      message: `the code ${write.text}, so its state outlives a mount`,
      expected: 'state created inside createStore',
      actual: write.text,
    }
  }
  const filesByPath = new Map(files.map((file) => [file.file, file]))
  for (const file of files) {
    const folder = folderFunctionsOf(file, filesByPath)
    for (const statement of programBody(file)) {
      const problem = moduleScopeProblem(statement, folder)
      if (problem === null) continue
      return {
        code: 'E-MODULE-SCOPE',
        where: locationOf({ file, node: problem.node }),
        message: `the module ${problem.text} when it is imported`,
        expected:
          'imports, functions, types, library definitions and constant definitions at module level',
        actual: problem.text,
      }
    }
  }
  return null
}

export const sharedComparatorName = 'shallowEqual'

type ComparatorImports = { names: ReadonlySet<string>; namespaces: ReadonlySet<string> }

function isKitContractSource(file: SourceFile, statement: AstNode) {
  const specifier = stringAt(nodeAt(statement, 'source'), 'value')
  return (
    specifier !== null &&
    isRelative(specifier) &&
    resolve(dirname(file.file), specifier) === kitContractFile
  )
}

function importedNameOf(specifier: AstNode) {
  const imported = nodeAt(specifier, 'imported')
  return stringAt(imported, 'name') ?? stringAt(imported, 'value')
}

function comparatorImportsOf(file: SourceFile): ComparatorImports {
  const names = new Set<string>()
  const namespaces = new Set<string>()
  for (const statement of programBody(file)) {
    if (statement.type !== 'ImportDeclaration' || statement.importKind === 'type') continue
    if (!isKitContractSource(file, statement)) continue
    for (const specifier of (statement.specifiers as AstNode[] | undefined) ?? []) {
      const local = stringAt(nodeAt(specifier, 'local'), 'name')
      if (local === null || specifier.importKind === 'type') continue
      if (specifier.type === 'ImportNamespaceSpecifier') namespaces.add(local)
      else if (importedNameOf(specifier) === sharedComparatorName) names.add(local)
    }
  }
  return { names, namespaces }
}

function reExportsComparator(file: SourceFile, statement: AstNode) {
  if (statement.type === 'ExportAllDeclaration') return isKitContractSource(file, statement)
  if (statement.type !== 'ExportNamedDeclaration' || !isKitContractSource(file, statement)) {
    return false
  }
  return ((statement.specifiers as AstNode[] | undefined) ?? []).some(
    (specifier) => stringAt(nodeAt(specifier, 'local'), 'name') === sharedComparatorName,
  )
}

function outsideTypeWrappers(path: NodePath): NodePath {
  let current = path
  while (current.parentPath !== null && typeExpressionWrappers.has(current.parent.type)) {
    current = current.parentPath
  }
  return current
}

const importSpecifierTypes = new Set([
  'ImportSpecifier',
  'ImportDefaultSpecifier',
  'ImportNamespaceSpecifier',
])

const borrowingMembers = new Set([...borrowingCalls, 'bind'])

type ComparatorSlots = { folder: FolderFunctions; packages: readonly string[] }

function withoutTypeWrappers(node: AstNode | null): AstNode | null {
  let current = node
  while (current !== null && typeExpressionWrappers.has(current.type)) {
    current = nodeAt(current, 'expression')
  }
  return current
}

function calleeText(node: AstNode | null): string | null {
  const callee = withoutTypeWrappers(node)
  if (callee === null) return null
  if (callee.type === 'Identifier') return stringAt(callee, 'name')
  if (!memberNodes.has(callee.type)) return null
  const owner = calleeText(nodeAt(callee, 'object'))
  return owner === null ? null : `${owner}.${memberKey(callee) ?? '[]'}`
}

function isPackageImport(binding: Binding, packages: readonly string[]) {
  const { node, parent } = binding.path
  if (!importSpecifierTypes.has(node.type) || node.importKind === 'type') return false
  const specifier = stringAt(nodeAt(parent, 'source'), 'value')
  return (
    parent.importKind !== 'type' &&
    specifier !== null &&
    !isRelative(specifier) &&
    packages.includes(packageNameOf(specifier))
  )
}

function calleeProblem(node: AstNode | null, scope: Scope, slots: ComparatorSlots): string | null {
  const callee = withoutTypeWrappers(node)
  if (callee === null) return 'passes to a function the checks cannot read'
  if (functionNodes.has(callee.type) || callee.type === 'ClassExpression') {
    return 'passes to a function expression'
  }
  const folderCallee = slots.folder.isFolderCallee(callee)
  if (folderCallee !== null) return `passes to ${folderCallee}(), a function of the folder,`
  const called = calleeText(callee)
  const name = stringAt(rootIdentifier(callee), 'name')
  if (called === null || name === null) return 'passes to a function an expression returns'
  const member = memberNodes.has(callee.type) ? memberKey(callee) : null
  if (member !== null && borrowingMembers.has(member)) {
    return `passes to ${called}(), which borrows a function instead of calling a library tool,`
  }
  const binding = scope.getBinding(name)
  if (binding === undefined) return `passes to ${called}(), a global the folder does not import,`
  return isPackageImport(binding, slots.packages)
    ? null
    : `passes to ${called}(), which is not imported from a package in meta.packages,`
}

function valueSlotProblem(path: NodePath, slots: ComparatorSlots): string | null {
  const current = outsideTypeWrappers(path)
  const { node, parent, parentPath } = current
  if (callNodes.has(parent.type) || parent.type === 'NewExpression') {
    if (parent.callee === node) return 'calls'
    return calleeProblem(nodeAt(parent, 'callee'), current.scope, slots)
  }
  if (parent.type === 'AssignmentExpression' && parent.right === node) {
    const left = nodeAt(parent, 'left')
    return parent.operator === '=' && left !== null && memberNodes.has(left.type)
      ? null
      : 'assigns to a variable'
  }
  if (parent.type === 'ObjectProperty' && parent.value === node && parentPath !== null) {
    const object = parentPath.parentPath
    return object === null ? 'keeps in an object' : valueSlotProblem(object, slots)
  }
  return 'keeps or reads instead of passing to a library tool'
}

function comparatorUses(files: readonly SourceFile[], packages: readonly string[]): Found[] {
  const filesByPath = new Map(files.map((file) => [file.file, file]))
  const found: Found[] = []
  for (const file of files) {
    for (const statement of programBody(file)) {
      if (reExportsComparator(file, statement)) {
        found.push({ file, node: statement, text: 're-exports' })
      }
    }
  }
  visit(files, (file) => {
    const { names, namespaces } = comparatorImportsOf(file)
    const slots = { folder: folderFunctionsOf(file, filesByPath), packages }
    const isImportOf = (path: NodePath, name: string, type: string) =>
      path.scope.getBinding(name)?.path.node.type === type
    const report = (path: NodePath) => {
      const problem = valueSlotProblem(path, slots)
      if (problem !== null) found.push({ file, node: path.node, text: problem })
    }
    return {
      Identifier(path) {
        const name = stringAt(path.node, 'name')
        if (name === null || !names.has(name) || isInTypePosition(path)) return
        if (!path.isReferencedIdentifier() || !isImportOf(path, name, 'ImportSpecifier')) return
        report(path)
      },
      'MemberExpression|OptionalMemberExpression'(path) {
        const owner = stringAt(nodeAt(path.node, 'object'), 'name')
        if (owner === null || !namespaces.has(owner) || isInTypePosition(path)) return
        if (!isImportOf(path, owner, 'ImportNamespaceSpecifier')) return
        if (memberKey(path.node) === sharedComparatorName) report(path)
      },
      ObjectPattern(path) {
        const init = path.parent.type === 'VariableDeclarator' ? nodeAt(path.parent, 'init') : null
        const owner = stringAt(init, 'name')
        if (owner === null || !namespaces.has(owner)) return
        const picked = patternKeyNodes(path.node).find(
          ({ key }) => key === null || key === sharedComparatorName,
        )
        if (picked !== undefined) found.push({ file, node: picked.node, text: 'destructures' })
      },
    }
  })
  return found
}

export function checkComparatorUse(
  files: readonly SourceFile[],
  packages: readonly string[],
): Failure | null {
  const [use] = comparatorUses(files, packages)
  if (use === undefined) return null
  return {
    code: 'E-COMPARATOR',
    where: locationOf(use),
    message: `the code ${use.text} the shared comparator ${sharedComparatorName} of the kit, which a port only passes into the comparator slot of a library tool`,
    expected: `${sharedComparatorName} as an argument or an option of a function imported from a package in meta.packages, or an assignment such as store.eq = ${sharedComparatorName}`,
    actual: use.text,
  }
}

const literalNodes = new Set(['ObjectExpression', 'ArrayExpression'])

const valueBranches: Readonly<Record<string, readonly string[]>> = {
  ConditionalExpression: ['consequent', 'alternate'],
  LogicalExpression: ['left', 'right'],
  AssignmentExpression: ['right'],
}

type SharedLiteral = { file: SourceFile; node: AstNode; name: string }

type LiteralWalk = {
  file: SourceFile
  through: string | null
  isFrozen: boolean
  isCopied: boolean
  depth: number
  seen: Set<AstNode>
}

type FolderModules = {
  programs: ReadonlyMap<SourceFile, NodePath>
  filesByPath: ReadonlyMap<string, SourceFile>
}

type LiteralItem = { path: NodePath; isSpread: boolean }

function isModuleLevel(path: NodePath) {
  return path.findParent(({ node }) => functionNodes.has(node.type)) === null
}

function isFreezeCall(path: NodePath) {
  if (path.node.type !== 'CallExpression') return false
  const callee = withoutTypeWrappers(nodeAt(path.node, 'callee'))
  return (
    callee !== null &&
    memberNodes.has(callee.type) &&
    stringAt(nodeAt(callee, 'object'), 'name') === 'Object' &&
    memberKey(callee) === 'freeze' &&
    !path.scope.hasBinding('Object', true)
  )
}

function literalContents(path: NodePath): LiteralItem[] {
  const key = path.node.type === 'ObjectExpression' ? 'properties' : 'elements'
  const items = (path.node[key] as (AstNode | null)[] | undefined) ?? []
  return items.flatMap((item, index): LiteralItem[] => {
    if (item === null || item.type === 'ObjectMethod') return []
    const itemPath = path.get(`${key}.${index}`)
    if (item.type === 'SpreadElement') return [{ path: itemPath.get('argument'), isSpread: true }]
    if (item.type === 'ObjectProperty') return [{ path: itemPath.get('value'), isSpread: false }]
    return [{ path: itemPath, isSpread: false }]
  })
}

type Located = { path: NodePath; file: SourceFile }

type ExportTarget = { file: SourceFile; binding: Binding } | { file: SourceFile; value: NodePath }

type Container = Located | { namespace: SourceFile }

function folderFileAt(file: SourceFile, specifier: string | null, modules: FolderModules) {
  return specifier === null || !isRelative(specifier)
    ? undefined
    : modules.filesByPath.get(resolve(dirname(file.file), specifier))
}

function exportedNameOf(specifier: AstNode) {
  const exported = nodeAt(specifier, 'exported')
  return stringAt(exported, 'name') ?? stringAt(exported, 'value')
}

function declaredNamesOf(declaration: AstNode | null): string[] {
  if (declaration === null) return []
  const ids =
    declaration.type === 'VariableDeclaration'
      ? ((declaration.declarations as AstNode[] | undefined) ?? []).map((each) =>
          nodeAt(each, 'id'),
        )
      : [nodeAt(declaration, 'id')]
  return ids.flatMap((id) => {
    const name = stringAt(id, 'name')
    return name === null ? [] : [name]
  })
}

function defaultExportTarget(program: NodePath, index: number, file: SourceFile) {
  const path = program.get(`body.${index}.declaration`)
  const { node } = path
  const name = stringAt(node.type === 'Identifier' ? node : nodeAt(node, 'id'), 'name')
  const binding = name === null ? undefined : program.scope.getBinding(name)
  if (binding !== undefined) return { file, binding }
  return declarationStatements.has(node.type) ? null : { file, value: path }
}

function exportTarget(
  file: SourceFile,
  name: string,
  modules: FolderModules,
  depth: number,
): ExportTarget | null {
  const program = modules.programs.get(file)
  if (program === undefined || depth > maxAliasDepth) return null
  const body = (program.node.body as AstNode[] | undefined) ?? []
  const bindingOf = (local: string | null) => {
    const binding = local === null ? undefined : program.scope.getBinding(local)
    return binding === undefined ? null : { file, binding }
  }
  for (const [index, statement] of body.entries()) {
    if (statement.type === 'ExportDefaultDeclaration' && name === 'default') {
      return defaultExportTarget(program, index, file)
    }
    if (statement.type !== 'ExportNamedDeclaration' || statement.exportKind === 'type') continue
    const specifiers = (statement.specifiers as AstNode[] | undefined) ?? []
    const specifier = specifiers.find((each) => exportedNameOf(each) === name)
    if (specifier === undefined) {
      if (declaredNamesOf(nodeAt(statement, 'declaration')).includes(name)) return bindingOf(name)
      continue
    }
    if (specifier.type !== 'ExportSpecifier' || specifier.exportKind === 'type') return null
    const local = nodeAt(specifier, 'local')
    const localName = stringAt(local, 'name') ?? stringAt(local, 'value')
    const source = stringAt(nodeAt(statement, 'source'), 'value')
    if (source === null) return bindingOf(localName)
    const target = folderFileAt(file, source, modules)
    return target === undefined || localName === null
      ? null
      : exportTarget(target, localName, modules, depth + 1)
  }
  if (name === 'default') return null
  for (const statement of body) {
    const isExportAll =
      statement.type === 'ExportAllDeclaration' &&
      statement.exportKind !== 'type' &&
      nodeAt(statement, 'exported') === null
    if (!isExportAll) continue
    const target = folderFileAt(file, stringAt(nodeAt(statement, 'source'), 'value'), modules)
    const found = target === undefined ? null : exportTarget(target, name, modules, depth + 1)
    if (found !== null) return found
  }
  return null
}

function importTarget(
  binding: Binding,
  file: SourceFile,
  modules: FolderModules,
  depth: number,
): ExportTarget | null {
  const { node, parent } = binding.path
  const isValueImport =
    (node.type === 'ImportSpecifier' || node.type === 'ImportDefaultSpecifier') &&
    node.importKind !== 'type' &&
    parent.importKind !== 'type'
  if (!isValueImport) return null
  const target = folderFileAt(file, stringAt(nodeAt(parent, 'source'), 'value'), modules)
  const name = node.type === 'ImportDefaultSpecifier' ? 'default' : importedNameOf(node)
  return target === undefined || name === null
    ? null
    : exportTarget(target, name, modules, depth + 1)
}

function namespaceFileOf(binding: Binding, file: SourceFile, modules: FolderModules) {
  const { node, parent } = binding.path
  return node.type === 'ImportNamespaceSpecifier' && parent.importKind !== 'type'
    ? folderFileAt(file, stringAt(nodeAt(parent, 'source'), 'value'), modules)
    : undefined
}

function definitionOf(
  binding: Binding,
  file: SourceFile,
  modules: FolderModules,
  depth = 0,
): { binding: Binding; file: SourceFile } | null {
  if (depth > maxAliasDepth) return null
  const imported = importTarget(binding, file, modules, depth)
  if (imported === null) return { binding, file }
  return 'binding' in imported
    ? definitionOf(imported.binding, imported.file, modules, depth + 1)
    : null
}

function targetValue(
  target: ExportTarget | null,
  modules: FolderModules,
  depth: number,
): Located | null {
  if (target === null) return null
  return 'value' in target
    ? { path: target.value, file: target.file }
    : declaredValue(target.binding, target.file, modules, depth + 1)
}

function declaredValue(
  binding: Binding,
  file: SourceFile,
  modules: FolderModules,
  depth = 0,
): Located | null {
  if (depth > maxAliasDepth) return null
  const { node, parent } = binding.path
  if (node.type === 'VariableDeclarator') {
    const isConstName = parent.kind === 'const' && nodeAt(node, 'id')?.type === 'Identifier'
    return isConstName && nodeAt(node, 'init') !== null
      ? { path: binding.path.get('init'), file }
      : null
  }
  return targetValue(importTarget(binding, file, modules, depth), modules, depth)
}

function functionOf(binding: Binding): NodePath | null {
  const { node } = binding.path
  if (node.type === 'FunctionDeclaration') return binding.path
  const init = node.type === 'VariableDeclarator' ? nodeAt(node, 'init') : null
  return init !== null && functionNodes.has(init.type) ? binding.path.get('init') : null
}

function calledFolderFunction(
  call: NodePath,
  file: SourceFile,
  modules: FolderModules,
): Located | null {
  const callee = withoutTypeWrappers(nodeAt(call.node, 'callee'))
  const name = callee?.type === 'Identifier' ? stringAt(callee, 'name') : null
  const binding = name === null ? undefined : call.scope.getBinding(name)
  const definition = binding === undefined ? null : definitionOf(binding, file, modules)
  const path = definition === null ? null : functionOf(definition.binding)
  return path === null || definition === null ? null : { path, file: definition.file }
}

function ownBindingOf(fn: NodePath): Binding | undefined {
  const holder = fn.parentPath
  const name =
    fn.node.type === 'FunctionDeclaration'
      ? stringAt(nodeAt(fn.node, 'id'), 'name')
      : holder?.node.type === 'VariableDeclarator' && holder.node.init === fn.node
        ? stringAt(nodeAt(holder.node, 'id'), 'name')
        : null
  return name === null ? undefined : holder?.scope.getBinding(name)
}

function referencesOf(own: Binding, file: SourceFile, modules: FolderModules): Located[] {
  const references = own.referencePaths.map((path) => ({ path, file }))
  for (const [other, program] of modules.programs) {
    for (const statement of programBody(other)) {
      if (statement.type !== 'ImportDeclaration') continue
      for (const specifier of (statement.specifiers as AstNode[] | undefined) ?? []) {
        const local = stringAt(nodeAt(specifier, 'local'), 'name')
        const binding = local === null ? undefined : program.scope.getBinding(local)
        const definition = binding === undefined ? null : definitionOf(binding, other, modules)
        if (binding === undefined || definition?.binding.path.node !== own.path.node) continue
        references.push(...binding.referencePaths.map((path) => ({ path, file: other })))
      }
    }
  }
  return references
}

function callArgumentsAt(
  fn: NodePath,
  index: number,
  file: SourceFile,
  modules: FolderModules,
): Located[] {
  const own = ownBindingOf(fn)
  if (own === undefined) return []
  return referencesOf(own, file, modules).flatMap(({ path, file: callFile }) => {
    const call = path.parentPath
    const isCall =
      call !== null && (callNodes.has(call.node.type) || call.node.type === 'NewExpression')
    if (!isCall || call.node.callee !== path.node) return []
    const values = (call.node.arguments as AstNode[] | undefined) ?? []
    const isSpreadBefore = values.slice(0, index + 1).some(({ type }) => type === 'SpreadElement')
    return index < values.length && !isSpreadBefore
      ? [{ path: call.get(`arguments.${index}`), file: callFile }]
      : []
  })
}

function parameterValues(binding: Binding, file: SourceFile, modules: FolderModules): Located[] {
  const parameter = binding.path
  const fn = parameter.parentPath
  if (fn === null || !functionNodes.has(fn.node.type)) return []
  const index = ((fn.node.params as AstNode[] | undefined) ?? []).indexOf(parameter.node)
  const isDefault =
    parameter.node.type === 'AssignmentPattern' &&
    nodeAt(parameter.node, 'left')?.type === 'Identifier'
  if (index === -1 || (parameter.node.type !== 'Identifier' && !isDefault)) return []
  const defaults = isDefault ? [{ path: parameter.get('right'), file }] : []
  return [...defaults, ...callArgumentsAt(fn, index, file, modules)]
}

function containerOf(
  path: NodePath,
  file: SourceFile,
  modules: FolderModules,
  depth: number,
): Container | null {
  if (depth > maxAliasDepth) return null
  const { node } = path
  const inner = (value: Located | null) =>
    value === null ? null : containerOf(value.path, value.file, modules, depth + 1)
  if (typeExpressionWrappers.has(node.type)) return inner({ path: path.get('expression'), file })
  if (isFreezeCall(path)) {
    const isEmpty = ((node.arguments as AstNode[] | undefined) ?? []).length === 0
    return isEmpty ? null : inner({ path: path.get('arguments.0'), file })
  }
  if (node.type === 'ObjectExpression') return { path, file }
  if (memberNodes.has(node.type)) return inner(memberValue(path, file, modules, depth + 1))
  const name = node.type === 'Identifier' ? stringAt(node, 'name') : null
  const binding = name === null ? undefined : path.scope.getBinding(name)
  if (binding === undefined) return null
  const namespace = namespaceFileOf(binding, file, modules)
  if (namespace !== undefined) return { namespace }
  return inner(declaredValue(binding, file, modules, depth + 1))
}

function propertyIn(
  container: Located,
  key: string,
  modules: FolderModules,
  depth: number,
): Located | null {
  const properties = (container.path.node.properties as AstNode[] | undefined) ?? []
  for (let index = properties.length - 1; index >= 0; index -= 1) {
    const property = properties[index]
    const propertyPath = container.path.get(`properties.${index}`)
    if (property?.type === 'ObjectProperty' && propertyKey(property) === key) {
      return { path: propertyPath.get('value'), file: container.file }
    }
    if (property?.type !== 'SpreadElement') continue
    const spread = containerOf(propertyPath.get('argument'), container.file, modules, depth + 1)
    const found =
      spread === null || 'namespace' in spread ? null : propertyIn(spread, key, modules, depth + 1)
    if (found !== null) return found
  }
  return null
}

function memberValue(
  path: NodePath,
  file: SourceFile,
  modules: FolderModules,
  depth: number,
): Located | null {
  const key = memberKey(path.node)
  const container = key === null ? null : containerOf(path.get('object'), file, modules, depth + 1)
  if (key === null || container === null) return null
  if ('namespace' in container) {
    return targetValue(exportTarget(container.namespace, key, modules, depth + 1), modules, depth)
  }
  return propertyIn(container, key, modules, depth + 1)
}

function sharedLiteralIn(
  path: NodePath,
  walk: LiteralWalk,
  modules: FolderModules,
): SharedLiteral | null {
  if (walk.depth > maxAliasDepth) return null
  const { node } = path
  const next = { ...walk, depth: walk.depth + 1 }
  const follow = (values: readonly Located[], through = walk.through) => {
    for (const value of values) {
      const found = sharedLiteralIn(value.path, { ...next, file: value.file, through }, modules)
      if (found !== null) return found
    }
    return null
  }
  if (typeExpressionWrappers.has(node.type)) {
    return sharedLiteralIn(path.get('expression'), next, modules)
  }
  if (isFreezeCall(path)) {
    const isEmpty = ((node.arguments as AstNode[] | undefined) ?? []).length === 0
    return isEmpty
      ? null
      : sharedLiteralIn(path.get('arguments.0'), { ...next, isFrozen: true }, modules)
  }
  if (node.type === 'Identifier') {
    const name = stringAt(node, 'name')
    const binding = name === null ? undefined : path.scope.getBinding(name)
    if (binding === undefined || walk.seen.has(binding.path.node)) return null
    walk.seen.add(binding.path.node)
    if (binding.kind === 'param') return follow(parameterValues(binding, walk.file, modules))
    const declared = declaredValue(binding, walk.file, modules)
    return declared === null ? null : follow([declared], name)
  }
  if (memberNodes.has(node.type)) {
    const value = memberValue(path, walk.file, modules, walk.depth)
    return value === null ? null : follow([value], calleeText(node) ?? walk.through)
  }
  if (callNodes.has(node.type)) {
    const called = calledFolderFunction(path, walk.file, modules)
    if (called === null) return null
    return follow(returnedValues(called.path).map((value) => ({ path: value, file: called.file })))
  }
  if (node.type === 'SequenceExpression') {
    const count = ((node.expressions as AstNode[] | undefined) ?? []).length
    return count === 0 ? null : sharedLiteralIn(path.get(`expressions.${count - 1}`), next, modules)
  }
  for (const key of valueBranches[node.type] ?? []) {
    const found = sharedLiteralIn(path.get(key), next, modules)
    if (found !== null) return found
  }
  if (!literalNodes.has(node.type)) return null
  if (walk.through !== null && !walk.isFrozen && !walk.isCopied && isModuleLevel(path)) {
    return { file: walk.file, node, name: walk.through }
  }
  for (const item of literalContents(path)) {
    const inner = { ...next, isFrozen: false, isCopied: item.isSpread }
    const found = sharedLiteralIn(item.path, inner, modules)
    if (found !== null) return found
  }
  return null
}

function packageSpecifierOf(
  path: NodePath,
  file: SourceFile,
  packages: readonly string[],
  modules: FolderModules,
  depth = 0,
): string | null {
  if (depth > maxAliasDepth) return null
  const { node } = path
  const step = (key: string) =>
    packageSpecifierOf(path.get(key), file, packages, modules, depth + 1)
  if (typeExpressionWrappers.has(node.type)) return step('expression')
  if (memberNodes.has(node.type)) return step('object')
  if (callNodes.has(node.type) || node.type === 'NewExpression') return step('callee')
  const name = node.type === 'Identifier' ? stringAt(node, 'name') : null
  const binding = name === null ? undefined : path.scope.getBinding(name)
  if (binding === undefined) return null
  if (isPackageImport(binding, packages)) {
    return stringAt(nodeAt(binding.path.parent, 'source'), 'value')
  }
  const declared = declaredValue(binding, file, modules)
  return declared === null
    ? null
    : packageSpecifierOf(declared.path, declared.file, packages, modules, depth + 1)
}

function packageCallee(
  path: NodePath,
  file: SourceFile,
  packages: readonly string[],
  modules: FolderModules,
) {
  const specifier = packageSpecifierOf(path.get('callee'), file, packages, modules)
  if (specifier === null) return null
  const callee = withoutTypeWrappers(nodeAt(path.node, 'callee'))
  const member = callee !== null && memberNodes.has(callee.type) ? memberKey(callee) : null
  return { called: calleeText(callee) ?? member ?? specifier, specifier }
}

type LiteralHandedOver = SharedLiteral & { call: Found; called: string; specifier: string }

function folderModulesOf(files: readonly SourceFile[]): FolderModules {
  const programs = new Map<SourceFile, NodePath>()
  visit(files, (file) => ({
    Program(path) {
      programs.set(file, path)
      path.skip()
    },
  }))
  return { programs, filesByPath: new Map(files.map((file) => [file.file, file])) }
}

function literalsHandedToPackages(
  files: readonly SourceFile[],
  packages: readonly string[],
): LiteralHandedOver[] {
  const modules = folderModulesOf(files)
  const found: LiteralHandedOver[] = []
  visit(files, (file) => ({
    'CallExpression|OptionalCallExpression|NewExpression'(path) {
      const callee = packageCallee(path, file, packages, modules)
      if (callee === null) return
      const count = ((path.node.arguments as AstNode[] | undefined) ?? []).length
      for (let index = 0; index < count; index += 1) {
        const argument = path.get(`arguments.${index}`)
        const isSpread = argument.node.type === 'SpreadElement'
        const walk = { file, through: null, isFrozen: false, isCopied: isSpread, depth: 0 }
        const literal = sharedLiteralIn(
          isSpread ? argument.get('argument') : argument,
          { ...walk, seen: new Set<AstNode>() },
          modules,
        )
        if (literal === null) continue
        found.push({ ...literal, ...callee, call: { file, node: path.node, text: callee.called } })
        return
      }
    },
  }))
  return found
}

export function checkModuleLiteralArguments(
  files: readonly SourceFile[],
  packages: readonly string[],
): Failure | null {
  const [literal] = literalsHandedToPackages(files, packages)
  if (literal === undefined) return null
  const kind = literal.node.type === 'ArrayExpression' ? 'array' : 'object'
  const handed = `hands the module-level ${kind} ${literal.name} to ${literal.called}()`
  return {
    code: 'E-MODULE-SCOPE',
    where: locationOf(literal),
    message: `the code ${handed} from ${literal.specifier} at ${locationOf(literal.call)}; a library may write into what it is handed, so that state outlives a mount`,
    expected:
      'the literal written inline in the call or created inside createStore or the hook, or wrapped in Object.freeze with every object and array literal inside it',
    actual: handed,
  }
}
