# Design system

The site (`/`, `/methodology/`, `/lab/`) is built from the tokens in `src/styles/tokens.css` and the
primitives in `src/site/ui`. Reuse them; a section adds only what is its own.

## Tokens

- **Color**: every color is a token on `@theme` in `src/styles/tokens.css`, written as
  `light-dark(light, dark)`. Themes switch through `color-scheme` (`data-theme` for a manual pick),
  so there are no `dark:` classes. `pnpm check:tokens` rejects raw colors and default palette
  classes; the only other color home is `src/site/palette/slots.ts`.
- **Surfaces and ink**: `canvas` (page), `surface` (cards), `surface-raised` (readouts, selected
  segments), `ink` and `ink-muted` (text), `line` and `line-strong` (borders), `accent` (links),
  `focus` (outlines), `ok`, `warn`, `bad` (status text), `hatch` (no data, free share).
- **Technology identity**: a palette slot is a color plus a marker (`Marker`, `SeriesKey`,
  `LibraryName` in `src/site/palette`). A technology takes the `label` and `paletteSlot` of its
  `meta.ts` through `technologyStyle`, so it looks the same under any filter, pass order or set of
  technologies; an id without a folder gets a slot no folder uses. Every chart line is solid:
  series differ by color and marker, never by dash.
- **Heat scale**: `heat-0` to `heat-4`, monotone in lightness in both themes; the number is always
  printed on a heat color with its `on-heat-*` text (`heatChipFor`, `heatChipAt`), and a blend
  (`heatFill`) never carries text. A severity prints in `SeverityChip`, a Score in `ScoreChip`
  (both in `src/site/palette`, sized by a `size` prop). `palette.test.ts` checks contrast and
  color-blind distance.

## Type and spacing

- System font, `tabular-nums` everywhere. Sizes: `text-xs` (axis notes, captions),
  `text-[0.8125rem]` (chips, mono values), `text-sm` (sections and readouts), `text-base` and
  `text-lg` (prose, leads), `text-lg sm:text-xl` (section titles); prose stays within `68ch`.
- Spacing comes from the Tailwind scale: sections `p-4 sm:p-6` with `space-y-4 sm:space-y-8`
  between them, `gap-3` inside cards. Pages keep a 16 px side gutter (`page-gutter`) and work from
  360 px wide; anything wider scrolls inside a `ScrollLane` or `DataTable` (`data-scroll-lane`).
- Numbers: one column prints one format (`src/site/format`), built from every library of the pass
  (`passSeries`, pass columns), so the filter never changes how a number prints. Ratios keep
  trailing zeros: a column or list of ratios prints through `ratioFormatter` (two decimals, more
  only where a ratio would read as ×1, `readsAsOne`, none only when every ratio reaches ×10), a
  single ratio in prose through `fixedRatioText`; a recompute count whose ratio reads as ×1 prints
  its difference instead. Exceptions: Score anchors and working terms trim zeros (`ratioText`:
  ×1.5, ×4), the heatmap readout's values, compared ratios and "vs best" labels are short forms
  while its worked steps print each value with the digits their arithmetic needs, the same in
  every step, and growth columns print through `alignedFormatter`. Severities print through
  `severityText` (one decimal, rounded like a Score: chips, blocks, verdicts) and `exactSeverity`
  (two decimals: worked steps and the severity explorer). Percents use `percentText`, lost shares
  `lostText`, dates `dateText.ts`, lists "a, b and c" (`listText`); in prose a value never wraps
  away from its unit.

## Primitives (`src/site/ui`)

| Primitive                  | Use it for                                                                      |
| -------------------------- | ------------------------------------------------------------------------------- |
| `Section`                  | every results section: title, lead, actions (the CPU switch)                    |
| `Button`                   | `main` (44 px, toolbars), `compact` (32 px), `inline` (24 px box, 36 px hit)    |
| `buttonClassName`          | the look of a `Button` on another element, such as a label around a file input  |
| `TextLink`, `Code`         | links (`inline` in running text, `action` with an icon); API names in prose     |
| `Segmented`, `ViewSwitch`  | one choice of a few; `ViewSwitch` scrolls when more than four options           |
| `Disclosure`               | long explanations; `HowToRead` wraps it with a link to the method               |
| `Readout`                  | values of the selected point, fixed height for the longest content, live region |
| `DataTable`, `TableToggle` | every table, `data-tech` on technology rows and columns; a chart's Table button |
| `ScrollLane`               | horizontal lanes of chips or switches that may not fit                          |
| `Sheet`, `EmptyState`      | dialogs (bottom sheet on phones); nothing to show, such as no library selected  |
| `LoadBoundary`             | a lazy chunk that may fail to load                                              |
| icons, `iconClass`         | stroke icons in `icons.tsx` and `sectionIcons.tsx`, `size-4` unless sized       |

Hooks: `useScrubGesture`, `useMediaQuery` (`desktopPointer` gates the lab's runs),
`useIsNearViewport`; `rovingGrid` is a helper module
(`stepInGrid`, `isGridKey`), and `clampIndex` keeps a picked index inside a list. Charts go
through `LineChartFigure` or `MetricCharts` (Table toggle, readout, off-scale note). Methodology prose uses `MethodSection`, `SubSection`, `Prose`, `Formula`,
`Callout` and `More` from `src/site/methodology/prose.tsx`.

## Interaction

- No floating tooltips. Values show in a fixed-height readout under or beside the visualization.
- A point is picked by tap or horizontal drag (`touch-action: pan-y`, so the page still scrolls)
  and by the arrow keys; `useScrubGesture` and `rovingGrid` implement both.
- Long explanations live in `<details>` (`Disclosure`, `HowToRead`, `More`); a hint is never only
  a `title` attribute.
- Tap targets are at least 24 × 24 px, toolbar controls 44 px tall; focus shows the `focus` ring.
  Exception: a heatmap block strip is one target (a tap or drag anywhere picks the block under the
  pointer, arrow keys step), so its blocks may be narrower than 24 px on desktop.
- One filter for the whole site: `/methodology/` hides hidden libraries in the diagrams, legends
  and pickers it builds from the pass (`useShownPass`); explanatory diagrams and prose stay.
- Charts take the token colors (`useChartTheme`) and repaint on a theme change without a rebuild.

## A new section

1. Add its id, title and summary to `src/site/results/resultsSections.ts`; the Sections menu and
   the hash links read it.
2. Write `src/site/sections/<name>/<Name>.tsx` taking `SectionProps`, wrapped in `Section`, and
   register it in `src/site/results/lazySections.ts`, so its chunk loads near the viewport.
3. Show only `visibleTechnologies`, style each through `palette.of`, put `data-tech` on technology
   rows, and render `EmptyState` when the filter leaves nothing.
4. Keep logic in plain `.ts` next to the component and test it there; link the method with
   `MethodLink`. `pnpm e2e:site` checks layout, axe, touch drags and the filter.
