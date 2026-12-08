import { defineTechnology } from '../../kit/tech.ts'

const docs = 'https://github.com/TanStack/query/blob/@tanstack/react-query@5.108.4/docs'

export default defineTechnology({
  id: 'tanstack-query',
  label: 'TanStack Query',
  packages: ['@tanstack/react-query'],
  homepage:
    'https://github.com/TanStack/query/tree/@tanstack/react-query@5.108.4/docs/framework/react',
  equalityTools: [
    { api: 'select', docs: `${docs}/framework/react/guides/render-optimizations.md#select` },
    {
      api: 'structuralSharing',
      docs: `${docs}/framework/react/guides/render-optimizations.md#structural-sharing`,
    },
    {
      api: 'useQueries combine',
      docs: `${docs}/framework/react/reference/functions/useQueries.md`,
    },
    {
      api: 'tracked properties, notifyOnChangeProps',
      docs: `${docs}/framework/react/guides/render-optimizations.md#tracked-properties`,
    },
  ],
  notes:
    'One QueryClient per mount: one query holds the board (users, followed ids, filter, sort, selection, leaderboard flag), and the clock, the unread count and each feature have their own queries, all written with setQueryData. Every hook reads the cache through useQuery or useQueries with a select per query, so an observer notifies only when its own slice changes, and structural sharing keeps every slice and result stable. Each derived value is a useQueries combine over one board slice, so the select is the middle layer and the combine reruns only when that slice changes; the followed and visible users are such slices. Observers never share results, so the grid and the stats each compute the visible ids, and the stats select, whose input is the whole board, reruns them on every board write. Because each slice is fixed, the grid also reruns the visible ids on follow events outside the followed-only filter, and the top ids rerun on user events while the leaderboard is closed. Notifications reach React on the notifyManager schedule, whose callbacks the store wraps with the harness capture and hands to the default scheduler of the library, restored on dispose.',
  exceptions: ['fixed-inputs'],
  paletteSlot: 6,
})
