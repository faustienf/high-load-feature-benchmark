import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'deferred-notify',
  label: 'Deferred notify fixture',
  packages: ['@tanstack/react-query'],
  equalityTools: [
    {
      api: 'notifyManager.setScheduler',
      docs: 'https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs/framework/react/reference/variables/notifyManager.md',
    },
  ],
  notes:
    'Tells its subscribers about every event only through the TanStack Query notify manager, whose setTimeout(0) scheduler the store routes through deferred.capture.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
