/// <reference types="vitest/config" />
import { resolve } from 'node:path'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { buildFactsName, buildFactsOf } from './scripts/buildFacts.ts'
import { compiledSources, reactCompilerOptions } from './scripts/react-compiler-options.ts'
import { themeBootScript } from './scripts/vite-theme-boot.ts'

const compilerPreset = reactCompilerPreset(reactCompilerOptions)

const reactCompiler = {
  ...compilerPreset,
  rolldown: {
    ...compilerPreset.rolldown,
    filter: {
      ...compilerPreset.rolldown?.filter,
      id: compiledSources,
    },
  },
}

const pages = ['index', 'methodology/index', 'run/index', 'runner/index']

export default defineConfig({
  define: {
    [buildFactsName]: JSON.stringify(buildFactsOf(import.meta.dirname)),
  },
  plugins: [
    react(),
    babel({ presets: [reactCompiler] }),
    tailwindcss(),
    themeBootScript({ path: '/runner/index.html', lightModes: ['top', 'embed', 'count'] }),
  ],
  build: {
    rolldownOptions: {
      input: Object.fromEntries(
        pages.map((page) => [page, resolve(import.meta.dirname, `${page}.html`)]),
      ),
    },
  },
  test: {
    css: { include: [/\/src\/styles\/tokens\.css/] },
    testTimeout: 20_000,
  },
})
