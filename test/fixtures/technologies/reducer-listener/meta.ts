import { defineTechnology } from '../../../../src/kit/tech.ts'

export default defineTechnology({
  id: 'reducer-listener',
  label: 'Reducer listener fixture',
  packages: [],
  equalityTools: [],
  notes:
    'The sound store read through a hook that re-renders only by a useReducer dispatch from a store listener, so React renders every update at default priority on a task of its own scheduler.',
  exceptions: ['no-input-memo'],
  paletteSlot: 9,
})
