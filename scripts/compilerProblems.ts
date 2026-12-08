import { createRequire } from 'node:module'
import { reactCompilerOptions } from './react-compiler-options.ts'

type CompilerEvent = { kind: string; fnName?: string | null; detail?: unknown }
type Babel = { transformSync(code: string, options: Record<string, unknown>): unknown }

const require = createRequire(import.meta.url)
const babel: Babel = require('@babel/core')
const compilerPlugin = require.resolve('babel-plugin-react-compiler')

const failureKinds = new Set(['CompileError', 'CompileDiagnostic', 'PipelineError'])
const definesComponentOrHook = /^(?:export\s+)?(?:function|const)\s+(?:[A-Z]\w*|use[A-Z]\w*)\b/m
const optOutDirective = /['"]use no memo['"]/

function describeDetail(detail: unknown) {
  if (typeof detail !== 'object' || detail === null) return String(detail)
  const reason: unknown = Reflect.get(detail, 'reason')
  return typeof reason === 'string' ? reason : JSON.stringify(detail)
}

function firstReason(error: unknown) {
  if (!(error instanceof Error)) return String(error)
  const lines = error.message.split('\n')
  return lines.find((line) => line.startsWith('Error:')) ?? lines[0] ?? error.name
}

function compile(file: string, source: string): CompilerEvent[] {
  const events: CompilerEvent[] = []
  babel.transformSync(source, {
    filename: file,
    babelrc: false,
    configFile: false,
    parserOpts: { plugins: ['typescript', 'jsx'] },
    plugins: [
      [
        compilerPlugin,
        {
          ...reactCompilerOptions,
          logger: { logEvent: (_: string, event: CompilerEvent) => events.push(event) },
        },
      ],
    ],
  })
  return events
}

export function compilerProblemsOf(file: string, source: string, allowsNoMemo: boolean): string[] {
  if (optOutDirective.test(source) && !allowsNoMemo) {
    return [`${file} opts out of the React Compiler without exceptions: ['no-memo'] in its meta`]
  }
  let events: CompilerEvent[]
  try {
    events = compile(file, source)
  } catch (error) {
    return [`${file} does not compile: ${firstReason(error)}`]
  }
  const failures = events
    .filter((event) => failureKinds.has(event.kind))
    .map(
      (event) =>
        `${file} ${event.kind} in ${event.fnName ?? 'module'}: ${describeDetail(event.detail)}`,
    )
  const isCompiled = events.some((event) => event.kind === 'CompileSuccess')
  if (definesComponentOrHook.test(source) && !isCompiled) {
    failures.push(`${file} defines a component or hook, but the React Compiler compiled none of it`)
  }
  return failures
}
