import { browserTextPattern } from '../../results/environment.ts'

export type BrandVersion = { brand: string; version: string }

export type BrowserHints = {
  userAgent: string
  brands: readonly BrandVersion[] | null
  platform: string | null
  platformVersion: string | null
}

export type BrowserIdentity = { browser: string | null; os: string }

const productName = /^[A-Z][A-Za-z]*(?: [A-Z][A-Za-z]*)*$/
const genericBrand = 'Chromium'
const unknownSystem = 'Unknown system'
const firstWindowsElevenVersion = 13

const shortBrandNames: Readonly<Record<string, string>> = {
  'Google Chrome': 'Chrome',
  HeadlessChrome: 'Chrome',
  'Microsoft Edge': 'Edge',
}

const userAgentBrowsers: readonly { pattern: RegExp; name: string }[] = [
  { pattern: /\bEdg\/([\d.]+)/, name: 'Edge' },
  { pattern: /\bOPR\/([\d.]+)/, name: 'Opera' },
  { pattern: /\bFirefox\/([\d.]+)/, name: 'Firefox' },
  { pattern: /\b(?:Headless)?Chrome\/([\d.]+)/, name: 'Chrome' },
  { pattern: /\bVersion\/([\d.]+)(?: Mobile\/\w+)? Safari\//, name: 'Safari' },
]

const userAgentSystems: readonly { pattern: RegExp; system: (match: RegExpExecArray) => string }[] =
  [
    {
      pattern: /\b(?:iPhone|iPad); CPU (?:iPhone )?OS (\d+)_(\d+)/,
      system: (m) => `iOS ${m[1]}.${m[2]}`,
    },
    { pattern: /\bAndroid (\d+(?:\.\d+)*)/, system: (m) => `Android ${m[1]}` },
    { pattern: /\bCrOS\b/, system: () => 'Chrome OS' },
    { pattern: /\bMac OS X\b/, system: () => 'macOS' },
    { pattern: /\bWindows NT\b/, system: () => 'Windows' },
    { pattern: /\bLinux\b/, system: () => 'Linux' },
  ]

function trimmedVersion(version: string) {
  const [major = '', ...rest] = version.split('.').slice(0, 4)
  const isZeroTail = rest.every((part) => part === '0')
  return isZeroTail ? major : [major, ...rest].join('.')
}

function browserText(name: string, version: string) {
  const text = `${shortBrandNames[name] ?? name} ${trimmedVersion(version)}`
  return browserTextPattern.test(text) ? text : null
}

function browserFromBrands(brands: readonly BrandVersion[]) {
  const products = brands.filter((each) => productName.test(each.brand))
  const preferred = products.find((each) => each.brand !== genericBrand) ?? products[0]
  return preferred === undefined ? null : browserText(preferred.brand, preferred.version)
}

function browserFromUserAgent(userAgent: string) {
  for (const { pattern, name } of userAgentBrowsers) {
    const version = pattern.exec(userAgent)?.[1]
    if (version !== undefined) return browserText(name, version)
  }
  return null
}

function majorOf(version: string) {
  return Number(version.split('.')[0])
}

function systemFromPlatform(platform: string, version: string) {
  if (platform === 'Windows') {
    const major = majorOf(version)
    if (!Number.isFinite(major) || major === 0) return 'Windows'
    return major >= firstWindowsElevenVersion ? 'Windows 11' : 'Windows 10'
  }
  if (platform === 'Linux' || version === '') return platform
  return `${platform} ${version}`
}

function systemFromUserAgent(userAgent: string) {
  for (const { pattern, system } of userAgentSystems) {
    const match = pattern.exec(userAgent)
    if (match !== null) return system(match)
  }
  return unknownSystem
}

export function browserIdentityOf(hints: BrowserHints): BrowserIdentity {
  const fromBrands = hints.brands === null ? null : browserFromBrands(hints.brands)
  const browser = fromBrands ?? browserFromUserAgent(hints.userAgent)
  const os =
    hints.platform === null || hints.platform === ''
      ? systemFromUserAgent(hints.userAgent)
      : systemFromPlatform(hints.platform, hints.platformVersion ?? '')
  return { browser, os }
}

function isBrandList(value: unknown): value is BrandVersion[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item: unknown) =>
        typeof item === 'object' &&
        item !== null &&
        typeof Reflect.get(item, 'brand') === 'string' &&
        typeof Reflect.get(item, 'version') === 'string',
    )
  )
}

function textOrNull(value: unknown) {
  return typeof value === 'string' ? value : null
}

async function readHighEntropyHints(): Promise<Omit<BrowserHints, 'userAgent'>> {
  const data: unknown = Reflect.get(navigator, 'userAgentData')
  const read: unknown =
    typeof data === 'object' && data !== null ? Reflect.get(data, 'getHighEntropyValues') : null
  if (typeof read !== 'function') return { brands: null, platform: null, platformVersion: null }
  try {
    const values: unknown = await Reflect.apply(read, data, [
      ['fullVersionList', 'platformVersion'],
    ])
    if (typeof values !== 'object' || values === null) {
      return { brands: null, platform: null, platformVersion: null }
    }
    const brands: unknown = Reflect.get(values, 'fullVersionList')
    return {
      brands: isBrandList(brands) ? brands : null,
      platform: textOrNull(Reflect.get(values, 'platform')),
      platformVersion: textOrNull(Reflect.get(values, 'platformVersion')),
    }
  } catch {
    return { brands: null, platform: null, platformVersion: null }
  }
}

export async function readBrowserIdentity(): Promise<BrowserIdentity> {
  const hints = await readHighEntropyHints()
  return browserIdentityOf({ userAgent: navigator.userAgent, ...hints })
}
