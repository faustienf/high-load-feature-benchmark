import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { HtmlTagDescriptor, Plugin } from 'vite'

const tokensFile = resolve(import.meta.dirname, '..', 'src', 'styles', 'tokens.css')

const pageColorToken = 'canvas'

const hexColor = '#[0-9a-fA-F]{3,8}'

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
  const declaration = new RegExp(
    `(?<![\\w-])--color-${name}\\s*:\\s*light-dark\\(\\s*(${hexColor})\\s*,\\s*(${hexColor})\\s*\\)`,
  )
  const match = css.match(declaration)
  const light = match?.[1]
  const dark = match?.[2]
  if (light === undefined || dark === undefined) {
    throw new Error(`tokens.css has no light-dark() pair of hex colors for --color-${name}`)
  }
  return { light, dark }
}

function topBarColors(page: ThemeColors): ThemeColors {
  return { light: page.dark, dark: page.dark }
}

function colorSchemeMeta(content: string): HtmlTagDescriptor {
  return { tag: 'meta', attrs: { name: 'color-scheme', content }, injectTo: 'head-prepend' }
}

function themeColorMeta(scheme: Scheme, themed: ThemeColors, content: string): HtmlTagDescriptor {
  return {
    tag: 'meta',
    attrs: {
      name: 'theme-color',
      media: `(prefers-color-scheme: ${scheme})`,
      content,
      'data-scheme': scheme,
      'data-light': themed.light,
      'data-dark': themed.dark,
    },
    injectTo: 'head',
  }
}

function sitePageTags(topBar: ThemeColors): HtmlTagDescriptor[] {
  return [
    colorSchemeMeta('light dark'),
    themeColorMeta('light', topBar, topBar.light),
    themeColorMeta('dark', topBar, topBar.dark),
    { tag: 'script', children: storedThemeBoot, injectTo: 'head' },
  ]
}

function lightPageTags(
  page: ThemeColors,
  topBar: ThemeColors,
  lightModes: readonly string[],
): HtmlTagDescriptor[] {
  return [
    colorSchemeMeta('light'),
    themeColorMeta('light', topBar, page.light),
    themeColorMeta('dark', topBar, page.light),
    { tag: 'script', children: lightPageBoot(lightModes), injectTo: 'head' },
  ]
}

export function themeBootScript(lightPage: LightPage): Plugin {
  return {
    name: 'theme-boot-script',
    transformIndexHtml: (_html, context) => {
      const page = themedToken(pageColorToken)
      const topBar = topBarColors(page)
      return context.path === lightPage.path
        ? lightPageTags(page, topBar, lightPage.lightModes)
        : sitePageTags(topBar)
    },
  }
}
