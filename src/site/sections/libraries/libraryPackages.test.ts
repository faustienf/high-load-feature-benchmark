import { describe, expect, it } from 'vitest'
import { npmPackageUrl, packagesOf } from './libraryPackages.ts'

describe('packagesOf', () => {
  it('lists the packages in the order of the pass', () => {
    expect(packagesOf({ '@reatom/core': '1001.3.0', '@reatom/react': '1001.0.1' })).toEqual([
      { name: '@reatom/core', version: '1001.3.0' },
      { name: '@reatom/react', version: '1001.0.1' },
    ])
  })
})

describe('npmPackageUrl', () => {
  it('links the exact version of a plain package', () => {
    expect(npmPackageUrl('zustand', '5.1.0')).toBe('https://www.npmjs.com/package/zustand/v/5.1.0')
  })

  it('keeps the scope of a scoped package readable', () => {
    expect(npmPackageUrl('@tanstack/react-query', '5.106.1')).toBe(
      'https://www.npmjs.com/package/@tanstack/react-query/v/5.106.1',
    )
  })
})
