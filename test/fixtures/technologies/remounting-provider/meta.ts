import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'remounting-provider',
  label: 'Remounting provider fixture',
  packages: [],
  equalityTools: [],
  notes: 'Its Provider remounts the whole board whenever the leaderboard opens or closes.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
