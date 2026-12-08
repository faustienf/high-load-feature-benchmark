# Derived values: Jotai

Packages: `jotai@3.1.0`. Docs: <https://github.com/pmndrs/jotai/tree/v3.1.0/docs>

`createStore` makes one store per mount, passed to the jotai `Provider`. Every user, board field
and feature field is a primitive atom, and `derived.ts` has one derived atom per value. A derived
atom reads its inputs through `get`, only the ones the current run needs, and runs again only when
one of those atoms changes; when its result is `Object.is` equal to the last one, its dependents
do not run. A shared derived roster maps the user atoms to the users array. `dispatch` writes each
event through one write-only action atom, so the store recomputes and notifies once per event.

`derive.visibleIds` and `derive.topIds` build a new array on every run, which no derived atom can
keep. The docs of
[selectAtom](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/utilities/select.mdx) from
`jotai/utils` say to prefer derived atoms and to use it "only when `equalityFn` or `prevSlice` is
unavoidable", which is the case for these two lists, so each list atom is wrapped once per store
in `selectAtom` with a stable identity selector (the docs' `baseSelector`) and an `equalityFn`
that keeps the previous array when the new one has the same items. The type declarations of
`jotai@3.1.0` export no comparator, so the `equalityFn` is `shallowEqual` from `src/kit/tech.ts`,
as `docs/fairness.md` prescribes. Object results need no `equalityFn`: their fields are split
into derived atoms, as the
[performance guide](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/guides/performance.mdx#render-on-demand)
recommends ("split your data into atomic parts").

| Derived value     | Computed with                                                                  | Kept stable by                                                   | Docs for the pinned version                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `visibleIds`      | derived atom over the roster, filter, sort; followed ids under followed-only   | `selectAtom` with `shallowEqual` keeps an equal list's reference | [atom](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/atom.mdx), [selectAtom](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/utilities/select.mdx)                     |
| `visibleStats`    | derived atom over `visibleIds` and the atoms of the visible users              | a derived atom per field, numbers compared `Object.is`           | [atom](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/atom.mdx), [performance](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/guides/performance.mdx#render-on-demand) |
| `presenceCounts`  | derived atom over the roster                                                   | a derived atom per field, numbers compared `Object.is`           | [atom](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/atom.mdx), [performance](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/guides/performance.mdx#render-on-demand) |
| `totalScore`      | derived atom over the roster                                                   | a number                                                         | [atom](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/atom.mdx)                                                                                                          |
| `topIds`          | derived atom over the leaderboard flag; the roster only while it is open       | `selectAtom` with `shallowEqual` keeps an equal list's reference | [atom](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/atom.mdx), [selectAtom](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/utilities/select.mdx)                     |
| `followedOnline`  | derived atom over followed ids and the atoms of the followed users             | a number                                                         | [atom](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/atom.mdx)                                                                                                          |
| `selectedDetails` | derived atom over the selected id, its user atom and a selection-followed atom | changes on every run, so nothing is needed                       | [atom](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/atom.mdx)                                                                                                          |

Components read atoms with
[useAtomValue](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/use-atom.mdx#useatomvalue)
under the [Provider](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/provider.mdx). Cards
read one derived atom per field (name, score, presence, followed, selected), leaderboard rows the
name and score ones, and the filter bar the filter and sort atoms, so each hook gets values that
`Object.is` compares. Each side effect is a
[store.sub](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/core/store.mdx) on the data atom of
its feature; `dispose` unsubscribes them. The writes go through an
[action atom](https://github.com/pmndrs/jotai/blob/v3.1.0/docs/guides/composing-atoms.mdx#action-atoms).

## Exceptions

None.

## Expected recompute profile at 400 users, scale 1

The scenario delivers 9,066 board events. A derived atom runs once per event that changes an atom
it read. The `selectAtom` wrappers call no `derive` function: they compare the new list with the
last one and pass on only a list with other items, so `visibleStats` sees a new `visibleIds` only
when the ids or their order change:

- `visibleIds`: 8,248 score + 120 presence + 6 filter + 5 sort + 5 follow events under the
  followed-only filter = 8,384
- `visibleStats`: 3,648 score + 77 presence events on visible users + 6 filter + 5 sort + 5 follow
  events that change `visibleIds` = 3,741
- `presenceCounts`: 8,248 score + 120 presence = 8,368
- `totalScore`: 8,248 score + 120 presence = 8,368
- `topIds`: 4,159 score + 64 presence events while the leaderboard is open + 7 leaderboard = 4,230
- `followedOnline`: 819 score + 8 presence events on followed users + 30 follow = 857
- `selectedDetails`: 20 select + 36 score + 1 presence event on the selected user = 57
- Total: 8,384 + 3,741 + 8,368 + 8,368 + 4,230 + 857 + 57 = 34,005

## Checklist

- Memoization tool: derived atoms for every value; `selectAtom` with `shallowEqual` from the kit
  on the two id lists, the only results a derived atom cannot keep, since Jotai exports no
  comparator; object results are split into a derived atom per field.
- Middle layer on lists: `visibleStats` and `followedOnline` read the stable id lists and the atoms
  of the picked users, so a write to another user reaches neither.
- Duplicate subscribers: none; each value is one atom shared by its readers.
- Repeated binding calls: none; `useAtomValue` reads the store's cached value of a mounted atom in
  render and when it subscribes, so a render recomputes nothing.
- Unmount delays: none; `useAtomValue` unsubscribes in its effect cleanup, the store unmounts atoms
  nothing reads, and each mount creates its own store.
