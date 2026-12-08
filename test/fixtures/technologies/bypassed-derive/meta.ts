import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'bypassed-derive',
  label: 'Bypassed derive fixture',
  packages: [],
  equalityTools: [],
  notes: 'Sums the total score by hand instead of through derive.totalScore.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
