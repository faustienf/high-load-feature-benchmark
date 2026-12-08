import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'unhandled-event',
  label: 'Unhandled event fixture',
  packages: [],
  equalityTools: [],
  notes: 'Throws on the unread event type.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
