import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildModeOf } from './environment.ts'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('build mode', () => {
  it('is development outside a production bundle', () => {
    vi.stubEnv('PROD', false)
    expect(buildModeOf()).toBe('development')
  })

  it('is production in a production bundle', () => {
    vi.stubEnv('PROD', true)
    expect(buildModeOf()).toBe('production')
  })
})
