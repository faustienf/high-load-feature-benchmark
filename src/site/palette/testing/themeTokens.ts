import tokensCss from '../../../styles/tokens.css?raw'

export type Theme = 'light' | 'dark'

export const themes: readonly Theme[] = ['light', 'dark']

type ThemedColor = Readonly<Record<Theme, string>>

const themedToken = /--color-([\w-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/gi

const sharedToken = /--color-([\w-]+):\s*(#[0-9a-f]{6});/gi

function readThemedTokens(css: string) {
  const tokens = new Map<string, ThemedColor>()
  for (const [, name, light, dark] of css.matchAll(themedToken)) {
    if (name !== undefined && light !== undefined && dark !== undefined) {
      tokens.set(name, { light, dark })
    }
  }
  for (const [, name, color] of css.matchAll(sharedToken)) {
    if (name !== undefined && color !== undefined) tokens.set(name, { light: color, dark: color })
  }
  return tokens
}

const tokens = readThemedTokens(tokensCss)

export function themedColor(name: string): ThemedColor {
  const color = tokens.get(name)
  if (color === undefined) throw new Error(`tokens.css has no hex color --color-${name}`)
  return color
}
