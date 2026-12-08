export type BuildMode = 'production' | 'development'

export function buildModeOf(): BuildMode {
  return import.meta.env.PROD ? 'production' : 'development'
}
