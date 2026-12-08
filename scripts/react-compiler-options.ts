export const reactCompilerOptions = {
  compilationMode: 'infer',
  panicThreshold: 'all_errors',
} as const

export const compiledSources = {
  include: /\/src\/.+\.tsx?$/,
  exclude: /\/node_modules\/|\/src\/(?:core|results|analysis)\/|\.test\.tsx?$|\.d\.ts$/,
} as const

export function isCompiledSource(path: string) {
  return compiledSources.include.test(path) && !compiledSources.exclude.test(path)
}
