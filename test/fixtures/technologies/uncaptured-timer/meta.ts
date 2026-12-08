import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'uncaptured-timer',
  label: 'Uncaptured timer fixture',
  packages: ['@tanstack/react-query'],
  equalityTools: [
    {
      api: 'notifyManager.schedule',
      docs: 'https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/variables/notifyManager.md',
    },
  ],
  notes:
    'Tells its subscribers about every event through the TanStack Query notify manager on its default setTimeout(0), without routing it through the deferred input of the store.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
