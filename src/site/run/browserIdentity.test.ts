import { describe, expect, it } from 'vitest'
import { emptyRunPassOf } from '../../../test/fixtures/passes/runPass.ts'
import { validateRunPass } from '../../results/validatePass.ts'
import { browserIdentityOf } from './browserIdentity.ts'
import type { BrowserHints } from './browserIdentity.ts'

const macChrome =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36'
const macFirefox =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Gecko/20100101 Firefox/146.0'
const macSafari =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15'
const linuxChrome = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/158.0.0.0'
const windowsChrome =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36'
const androidChrome =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36'
const iphoneSafari =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'

function hints(overrides: Partial<BrowserHints>): BrowserHints {
  return { userAgent: macChrome, brands: null, platform: null, platformVersion: null, ...overrides }
}

const fullChromeHints = hints({
  brands: [
    { brand: 'Not.A/Brand', version: '99.0.0.0' },
    { brand: 'Chromium', version: '158.0.7599.12' },
    { brand: 'Google Chrome', version: '158.0.7599.12' },
  ],
  platform: 'macOS',
  platformVersion: '26.7.1',
})
const headlessHints = hints({ brands: [{ brand: 'HeadlessChrome', version: '158.0.1.2' }] })
const edgeHints = hints({
  brands: [
    { brand: 'Microsoft Edge', version: '157.0.1.0' },
    { brand: 'Chromium', version: '157.0.1.0' },
  ],
})
const chromiumHints = hints({ brands: [{ brand: 'Chromium', version: '150.0.1.0' }] })
const reducedVersionHints = hints({
  brands: [{ brand: 'Google Chrome', version: '158.0.0.0' }],
  platform: 'Windows',
  platformVersion: '19.0.0',
})

const hintsTheRunPageMayRead: readonly BrowserHints[] = [
  fullChromeHints,
  headlessHints,
  edgeHints,
  chromiumHints,
  reducedVersionHints,
  hints({}),
  hints({ userAgent: macFirefox }),
  hints({ userAgent: macSafari }),
  hints({ userAgent: linuxChrome }),
  hints({ userAgent: windowsChrome }),
  hints({ userAgent: androidChrome }),
  hints({ userAgent: iphoneSafari }),
  hints({ platform: 'Windows', platformVersion: '10.0.0' }),
  hints({ platform: 'Linux', platformVersion: '6.8.0' }),
]

describe('browser identity', () => {
  it('names the product brand with its full version and skips the placeholder brands', () => {
    expect(browserIdentityOf(fullChromeHints)).toEqual({
      browser: 'Chrome 158.0.7599.12',
      os: 'macOS 26.7.1',
    })
  })

  it('shortens the headless and Edge brands and falls back to Chromium', () => {
    expect(browserIdentityOf(headlessHints).browser).toBe('Chrome 158.0.1.2')
    expect(browserIdentityOf(edgeHints).browser).toBe('Edge 157.0.1.0')
    expect(browserIdentityOf(chromiumHints).browser).toBe('Chromium 150.0.1.0')
  })

  it('reads the browser from the user agent when the brands are missing', () => {
    expect(browserIdentityOf(hints({ userAgent: macFirefox }))).toEqual({
      browser: 'Firefox 146',
      os: 'macOS',
    })
    expect(browserIdentityOf(hints({ userAgent: macSafari })).browser).toBe('Safari 26.1')
    expect(browserIdentityOf(hints({ userAgent: 'Something/1.0' })).browser).toBeNull()
  })

  it('keeps only the major version when the rest of it is zeros, as a reduced user agent has', () => {
    expect(browserIdentityOf(hints({})).browser).toBe('Chrome 158')
    expect(browserIdentityOf(reducedVersionHints).browser).toBe('Chrome 158')
    expect(browserIdentityOf(hints({ userAgent: androidChrome }))).toEqual({
      browser: 'Chrome 158',
      os: 'Android 10',
    })
  })

  it('names Windows 11 and 10 by the platform version and keeps a bare Linux', () => {
    expect(browserIdentityOf(hints({ platform: 'Windows', platformVersion: '19.0.0' })).os).toBe(
      'Windows 11',
    )
    expect(browserIdentityOf(hints({ platform: 'Windows', platformVersion: '10.0.0' })).os).toBe(
      'Windows 10',
    )
    expect(browserIdentityOf(hints({ platform: 'Windows', platformVersion: '0.3.0' })).os).toBe(
      'Windows',
    )
    expect(browserIdentityOf(hints({ platform: 'Linux', platformVersion: '6.8.0' })).os).toBe(
      'Linux',
    )
    expect(browserIdentityOf(hints({ userAgent: linuxChrome })).os).toBe('Linux')
  })

  it('gives every browser it names a text the Run page pass check accepts', () => {
    for (const each of hintsTheRunPageMayRead) {
      const { browser, os } = browserIdentityOf(each)
      if (browser === null) throw new Error(`no browser read from ${each.userAgent}`)
      expect(() => validateRunPass(emptyRunPassOf({ browser, os })), browser).not.toThrow()
    }
  })
})
