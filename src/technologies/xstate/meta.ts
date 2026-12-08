import { defineTechnology } from '../../kit/tech.ts'

export default defineTechnology({
  id: 'xstate',
  label: 'XState',
  packages: ['xstate', '@xstate/react'],
  homepage:
    'https://github.com/statelyai/docs/tree/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs',
  equalityTools: [
    {
      api: 'useSelector compare',
      docs: 'https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#useselectoractorref-selector-compare-getsnapshot',
    },
    {
      api: 'shallowEqual',
      docs: 'https://github.com/statelyai/docs/blob/7adff9bdb8ea880e4cce91e91ddc5dad6a8a6f1e/content/docs/xstate-react.mdx#shallow-comparison',
    },
  ],
  notes:
    'A board machine and a feature machine built with setup().createMachine; each run creates one board actor and one actor per feature with createActor, and dispatch sends every scenario event to the actor it belongs to, where a named assign action applies it. Components read the actors with useSelector from @xstate/react, and every derived value is computed in the selector of the component that shows it, created once per run; shallowEqual from @xstate/react is the compare function of every list and object result. XState has no input memoization, so each subscribed selector runs once per board snapshot, and the grid and the visible stats both compute the visible ids. The requestDone transition emits an event, and each side effect listens to its feature actor with actor.on.',
  exceptions: ['no-input-memo'],
  paletteSlot: 5,
})
