import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { HtmlTagDescriptor, Plugin } from 'vite'

const tokensFile = resolve(import.meta.dirname, '..', 'src', 'styles', 'tokens.css')

const themeColorToken = 'surface'

const storedThemeBoot = `try {
  const theme = localStorage.getItem('theme')
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.content = meta.dataset[theme]
    }
  }
} catch {}`

function lightPageBoot(lightModes: readonly string[]) {
  return `try {
  const mode = new URLSearchParams(location.search).getAll('mode').at(-1)
  if (!${JSON.stringify(lightModes)}.includes(mode)) {
    delete document.documentElement.dataset.theme
    document.querySelector('meta[name="color-scheme"]').content = 'light dark'
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.content = meta.dataset[meta.dataset.scheme]
    }
    ${storedThemeBoot.replaceAll('\n', '\n    ')}
  }
} catch {}`
}

type Scheme = 'light' | 'dark'

type ThemeColors = Record<Scheme, string>

export type LightPage = {
  path: string
  lightModes: readonly string[]
}

function themedToken(name: string): ThemeColors {
  const css = readFileSync(tokensFile, 'utf8')
  const match = css.match(new RegExp(`--color-${name}:\\s*light-dark\\(([^,]+),\\s*([^)]+)\\)`))
  const light = match?.[1]?.trim()
  const dark = match?.[2]?.trim()
  if (light === undefined || dark === undefined) {
    throw new Error(`tokens.css has no light-dark() value for --color-${name}`)
  }
  return { light, dark }
}

function colorSchemeMeta(content: string): HtmlTagDescriptor {
  return { tag: 'meta', attrs: { name: 'color-scheme', content }, injectTo: 'head-prepend' }
}

function themeColorMeta(scheme: Scheme, colors: ThemeColors, shown: Scheme): HtmlTagDescriptor {
  return {
    tag: 'meta',
    attrs: {
      name: 'theme-color',
      media: `(prefers-color-scheme: ${scheme})`,
      content: colors[shown],
      'data-scheme': scheme,
      'data-light': colors.light,
      'data-dark': colors.dark,
    },
    injectTo: 'head',
  }
}

function sitePageTags(colors: ThemeColors): HtmlTagDescriptor[] {
  return [
    colorSchemeMeta('light dark'),
    themeColorMeta('light', colors, 'light'),
    themeColorMeta('dark', colors, 'dark'),
    { tag: 'script', children: storedThemeBoot, injectTo: 'head' },
  ]
}

function lightPageTags(colors: ThemeColors, lightModes: readonly string[]): HtmlTagDescriptor[] {
  return [
    colorSchemeMeta('light'),
    themeColorMeta('light', colors, 'light'),
    themeColorMeta('dark', colors, 'light'),
    { tag: 'script', children: lightPageBoot(lightModes), injectTo: 'head' },
  ]
}

export function themeBootScript(lightPage: LightPage): Plugin {
  return {
    name: 'theme-boot-script',
    transformIndexHtml: (_html, context) => {
      const colors = themedToken(themeColorToken)
      return context.path === lightPage.path
        ? lightPageTags(colors, lightPage.lightModes)
        : sitePageTags(colors)
    },
  }
}
