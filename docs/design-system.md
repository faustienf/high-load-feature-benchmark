# Design system

Two looks share one token file. The site (`/`, `/methodology/`, `/run/`) and the runner page chrome
are the console, a quiet terminal session in three colors: a near-black that is never pure black
(the page in dark, the text in light), gray, and one blue. Monospace, few lines and almost no
rounding, a section drawn by one hairline with its title set into the border and the boxes inside it
drawn by no line at all, a block cursor after each page title, a status line at the bottom, square
outlined controls, a blue select fill for the chosen item, dense readouts, bars of dots, and a dot
matrix for the heatmap, the ramp chart and the Key metrics charts. The normal, expected state stays
quiet and muted; only a deviation is bold or takes a status color. The board in `src/kit/views` is
the app under test: a light product UI with its own fixed palette and font. A reader tells at a
glance which pixels are the benchmark and which are the app being measured. Reuse the primitives in
`src/site/ui`; a section adds only what is its own.

## Tokens

- **Color home**: every color is a token on `@theme` in `src/styles/tokens.css`; the only other
  home is `src/site/palette/slots.ts`. `pnpm check:tokens` rejects raw colors, `dark:` and default
  palette classes, and wants every `light-dark()` token redeclared in the `[data-light-scope]`
  block of `src/styles/runner.css`. Name tokens by role, never by hue (`bg-green` is rejected).
- **Site and runner chrome**: `light-dark(light, dark)` values; themes switch through `color-scheme`
  (`data-theme` for a manual pick). A token that is the same in both themes is a plain value
  (`on-heat-*`) and needs no light-scope redeclaration.
  - `canvas` and `surface` are one color: the page and every box share it (light gray `#f4f4f6`
    in light, near-black `#111215` in dark), so a title set into a border sits on one color. Boxes
    have no fill; `surface` names what a box shows behind its content (a sticky table column, a
    ring gap, the sticky toolbar) and stays equal to `canvas`.
  - `plate` is an inner fill inside a box body, never under a title: readouts and `Formula`
    (white in light, `#17191d`, one step up from the page, in dark). `chart-surface` is the same
    color as `plate` in both themes: it is one of the two grounds the slot colors are checked
    against (the other is the page), and a `Readout` takes it with a `line` hairline and
    `rounded-xs` corners. The dot charts and the factor radar stand on the page.
  - `surface-raised` is a step off the page (`#e8e9ec` in light, `#1e2025` in dark): hover (a
    table row under the pointer included), inline `Code`, the `Note` fill (`Code` inside a note
    takes `surface`), the Run window title bar and, at 60%, the top of the header wash.
  - `select` and `select-ink` are the select fill: a soft blue (light `#d8e4ff`, dark `#17325e`)
    under bold `select-ink` text (8.3:1 in light, 10.4:1 in dark). It marks the one chosen item
    (States below) and `::selection`. Every text on the fill takes `select-ink`, tinted digits
    included, so the chosen item reads as one.
  - `accent` is the only accent: blue, `#0a4dff` in light and `#6aa8ff` in dark, 5.4:1 and 7.7:1
    against the page, which is also the contrast of `canvas` text on it. Blue means chosen, current
    or clickable: links, the last column of the brand mark inside its link, the current tab's
    underline, a current row's bar, what a picked option lights in a diagram, the picked second of
    the ramp chart, the picked scale's name and mark in Key metrics, the solid button, a CPU
    slowdown other than ×1 and progress (the bar of the Run page queue and the meters of the runner
    page). One more job, for values that belong to no single library: the marks of a results legend
    (the dot key marks of `DotStrip.tsx`, the picked dots of the Key metrics sample) and the extra
    work in the methodology recompute figure (`keyColor` in `src/site/ui/dotLooks.ts`). The icon and
    title of an `info` note take it too, and `focus` outlines are the same blue. Titles, formula
    terms, checked boxes, static diagram boxes and decoration are `ink` or `ink-muted`.
  - `ink` (`#141519` in light, `#ededf0` in dark, 16.6:1 and 16:1 on the page) and `ink-muted`
    (`#494c54`, `#a6a9b0`: 7.8:1 and 8:1 on the page, at least 6.9:1 on `surface-raised`, so leads
    and prose set in it stay easy to read in monospace) (text, labels; marks, digits and idle
    control text are `ink-muted`), `line` (hairlines, plate borders, the meter tracks of the runner
    page, the header, toolbar and status line rules), `line-strong` (every box frame, control
    outlines, the column rules of tables, the field dots, ticks and axis of the dot charts), `ok`,
    `warn`, `bad` (the text and icons of a real status, at least 5.2:1 on the page and 4.7:1 on
    `surface-raised`), `part-1` to `part-3` (the grays of a recompute breakdown bar, 3.1:1 or more
    on the page: `part-3` is its reference recompute, as in a `DotReferenceBar` up to its tick, and
    the causes are stronger, `ink`, `part-1` and `part-2`; `part-3` is also the foot of the dot
    gradients of the ramp chart and Key metrics, and the gray rings of Key metrics), `hatch` (no
    data), `scrim` (the `Sheet` backdrop).
- **Top bar**: the site header follows the theme: `canvas` under a faint vertical wash
  (`bg-linear-to-b from-surface-raised/60 to-canvas`, the one decorative gradient of the site)
  and a `line` rule below; there is no dark band. It holds the brand link (`BrandMark`,
  the favicon's nine dots without its tile, 14 px, before the name), the page tabs and the theme switch, and no shell prompt. Tabs are `ink-muted`
  with a small muted digit; the current tab (`aria-current="page"`) is bold `ink` over a 2 px
  `accent` underline (an inset shadow), its digit still muted, and takes no fill. The manual
  runner page's header is the same: `canvas` with a `line` rule below its header `RunPanel`. The
  `theme-color` metas (`scripts/vite-theme-boot.ts`) take the `canvas` of each scheme, so mobile
  browser chrome matches the page; the runner page's measured modes (`top`, `embed`, `count`) keep
  the light `canvas` in both themes.
- **Favicon** (`public/favicon.svg`, every page): the ramp in nine dots on a `canvas` tile of the
  dark theme, in both themes: columns of one, two and three dots, gray, `ink` and `accent`, over the
  small dots of the field. Three columns, because at 16 px each dot is 3 px wide with a 1 px gap,
  and the dots keep 2.5 px to the edge of the tile.
- **No tints**: there is no section color cycle and no `tint-*` or `frame-*` token. Every box
  frame is neutral `line-strong`; the one box a diagram focuses on takes `ink-muted` (`Panel`
  `look="focus"`), a diagram box lit by a picked option `accent` (`EventLife`), and only the runner
  page's failed Count check, a failure and the Run failed summary take `bad` (`RunPanel` `tone`); a
  passed check stays neutral. Section marks, menu numbers and tab digits are `ink-muted`, the
  current tab's digit too. Wayfinding comes from the mark and the
  title, never from a hue, so every color on the page means something: a library slot, a heat
  stop, a status, or blue for what is chosen,
  current or clickable and for a value of no single library.
- **Board**: `board-*` tokens are single fixed values, the same in every theme and mode. Only
  `src/kit/views` and `src/kit/highlight.ts` use them; site and runner chrome code never does, and
  the board uses no site token (see "The board" below). The board uses only `board-*` tokens, so the
  light scope `src/runner/BoardScaler.tsx` puts around it keeps only `color-scheme: light` (a light
  grid scrollbar on a dark runner page) and the redeclarations the token check requires.
- **Library identity**: a palette slot is a color, taken from `label` and `paletteSlot` of
  `meta.ts` through `technologyStyle`. Every library is drawn with the same mark, an 8 px filled
  square in its slot color (a block cell): `Marker` alone (`src/site/palette/Marker.tsx`: filter
  chips, readouts, chart groups) and `LibraryName` (`src/site/palette/LibraryName.tsx`: the square
  before the label). In a chart
  the slot color is the fill of the dots or the shape, and libraries differ by color, place and
  name, never by the shape of a dot. The slots are a categorical set, apart from the
  three colors of the chrome: a library known by a hue of its own site keeps it (slot 0 is
  Reatom's violet, slot 1 Redux Toolkit's, slot 6 TanStack Query's orange). The two violets meet when a reader hides the
  libraries between them, so Reatom's is deep, saturated and closer to blue and Redux Toolkit's pale and lighter, at least 14 OKLab ΔE apart for every reader. The
  reference is a brown (slot 7), which stands off TanStack Query and Zustand in the Run page list.
  Every slot stays at least 10 OKLab ΔE from `accent` in both themes (`palette.test.ts`), so a
  series never reads as a selection. Every slot reaches 3:1 on the page and on `chart-surface` in
  both themes (`palette.test.ts`); on a light `surface-raised` hover some fall to 2.7:1, and the
  name beside the square carries the identity there.
- **Heat scale**: `heat-0` to `heat-4` are soft terminal hues, the same in both themes (the dark set
  a touch lighter): 0 fine is a mint green, then lime, amber, coral orange, and 4 worst is a rose
  pink (light `#6dd9aa` `#c1e565` `#f4b039` `#f7854f` `#ec5b7d`, dark `#7ce2b0` `#d3f08b` `#f6c35a`
  `#ff935e` `#f56a89`). Every stop carries the one near-black `on-heat-*` text (`#0d0e0f`, a plain
  value in both themes; a heat color never takes light text) at 5.8:1 or more (the pink is the
  lowest), and the worst stop reaches 3:1 on `chart-surface`. The order reads from the hue walk, the
  printed number and the bar height together; lightness is not monotone: lime is the lightest stop
  and each stop after it is darker. Green and pink differ by at least 0.13 OKLab L, lime and amber
  by at least 0.05 (amber is `heat-2`, kept off yellow for this), so the two stay apart for deutan
  and protan readers. A value is drawn in whole stops (`heatVar`, `heatStopOf`): a severity takes
  the stop of its printed value, so a bar and the chip under it agree. A number on a heat color uses
  its `on-heat-*` text (`heatChipFor`, `heatChipAt`): a severity prints in `SeverityChip`, a Score
  in `ScoreChip`. These are fills under a number. A heat color drawn as a bare mark, with no text on
  it (the dots of a bar, a factor dash, a severity track), is `heat-mark-0` to `heat-mark-4`
  (`heatMarkVar`, `heatMarkFor`): the same colors in dark, deeper ones in light (`#02ad89` `#70a100`
  `#e6a100` `#f16c32` `#e0295e`), because 3 px of a soft fill disappear on the page. Every mark
  reaches 2:1 on `canvas` (amber is the lowest, the others 2.6:1 or more), and any two marks stay
  apart for deutan and protan readers, not only neighbors, which a dash needs: it has no height and
  no number. A swatch that keys a band of fills keeps the fill color. Heat cells, chips and bars are
  flat stop colors, never a gradient. A continuous ramp runs only along a severity axis and never
  carries text: `SeverityBar` in `src/site/methodology/diagrams` (the severity explorer and gauge
  tracks), a bar of dots whose color changes between two columns (`severityBands`).
  `palette.test.ts` checks contrast and color-blind distance.
- **Heat bars**: a severity as a dot-matrix bar, from `src/site/palette/heat.ts`. Round 3 px dots on
  a 4 px pitch, like the ramp chart and Key metrics, stand on a field of small `heat-field` dots at
  the same pitch (`heatFieldStyle`), with no baseline. The grid comes from two utilities in
  `src/styles/site.css`: `dot-width` sizes the face to whole columns (its width rounded down to a
  multiple of 0.25 rem plus one gap, minus that trailing gap, so the face ends on a dot), centered
  in the block, and `dot-grid` masks everything to the round dots, so every block of a strip shows
  the same whole number of dot columns and no column is cut or followed by a stray gap.
  `heatBarStyle(severity, rowCount)` lights 1 + round(severity / 4 × (rowCount − 1)) rows in the
  flat mark color, so 0 still shows a floor row and 4 fills the track. Heatmap blocks
  (`src/site/sections/heatmap/BlockStrip.tsx`) are `h-10` buttons, 10 rows, 2 px apart (`gap-0.5`),
  4 px below `lg` (`gap-1`), so the ring of a block never covers the dots of its neighbor. The rings
  sit on the dotted face, not the button, so they stand the same distance from the dots on both
  sides: the selected block takes `ring-2 ring-ink` with a 1 px `canvas` offset, hover a 1 px
  `ink-muted` ring with the same offset, keyboard focus an outline 4 px out; never a lit track. The
  bar fills the block's dot columns; main-thread load is read in the block readout, not drawn.
  `HeatScaleKey` ("fine 0 1 2 3 4 worst", the At a glance key) prints each stop as a numbered chip
  in its color; `ScoreWalkthrough` puts the same dot bar (`h-6`) over each block
  (`dot-width dot-grid`). A cell with no reading is hatched; a timed-out cell is a solid
  `heat-mark-4` block with the clock icon, the pink of a measured 4; both take the same face width
  as the dots. The heatmap legend lists "No reading" and "Timed out" only when a cell on screen
  shows them (`legendNeedsOf`).
- **Factor dashes**: every measured heatmap cell shows `FactorPips`, six 8 × 3 px dashes 2 px
  apart in the shown factor order (`src/site/sections/heatmap/factorPipLooks.ts`), after its
  Score on wide screens and on their own line under the strip on phones. Dashes are small so the
  bars lead, but every one keeps its color, good ones included: a dash takes the mark color of
  that factor's Score alone at that scale (the radar axis, per scale: `factorPipsOf`). A factor
  with no reading in any block (event time when not every event of the first seconds was
  delivered, filter & sort when no change was) is a dash hatched in `ink-muted` at a 3 px pitch
  (`hatched` with `--hatch-color` and `--hatch-pitch`); a factor off in Color by, or read but not
  scored, is a plain gray dash (`line-strong`), the same size as the others. The legend's second
  line gives the formula, "dash = Σ(factor × seconds) ÷ Σ seconds" after three dashes in the colors
  0, 2 and 4 (below `sm` they stand in for the word "dash"), then the order as one sample dash per
  factor symbol, three to a row below `sm`, the plain gray one for a factor that is off, and names
  the hatched and gray dashes only when a cell shows them. The first line also keys the Score: on
  wide screens with two scales or more its two looks, "[0.5] this scale" and a chip "every scale",
  taken from the first row that has both (`scoreSampleOf`), below `lg` only "[0.7] this scale", the
  first Score of the scale on screen (`scaleScoreSampleOf`). Color by prints the number of factors
  on beside its label (`ColorBy.tsx`): a muted `surface-raised` count when all six are on, a bold
  select fill when some are off, spoken "4 of 6 factors on". Screen readers get one sentence per
  cell ("by factor: event time not timed, main-thread load 1.2, …"). The cell's last line wraps, so
  the share of lost events drops to its own line, right-aligned, when the cell is narrow.
- **Heat chips**: every number or label on a heat color is one look, a square cell in the flat
  stop color with bold near-black `on-heat-*` text and no ring, border or rounding: `SeverityChip`
  and `ScoreChip`
  (`src/site/palette/SeverityChip.tsx`, `src/site/palette/ScoreChip.tsx`), and the methodology
  anchor table and headroom bands (`AnchorTable.tsx`, `HeadroomBands.tsx` in
  `src/site/methodology/diagrams`). An empty chip is an outlined square (`ring-line-strong`).
- **Heat numbers**: where chips would crowd, a heat value prints as bold text in square brackets,
  number and brackets in its `heat-ink-*` color, with no chip (the brackets are `aria-hidden`;
  `ScoreText` in `src/site/palette/ScoreText.tsx`, `heatInkFor` in `heat.ts`): the per-cell Score of
  the heatmap, next to the factor squares and the share of lost events, and the axis Scores of the
  factor radar, while the Score of a row or a library keeps its `ScoreChip`. The brackets say
  nothing about scope, so the text beside them does ("this scale", "over every scale"). `heat-ink-*`
  is the heat stop itself in dark and a darker shade of it in light, each at 5.3:1 or more on
  `canvas`; a missing Score prints a muted "[–]". The "18% lost" note of a heatmap strip
  (`CellIssueBadge.tsx`) takes the `heat-ink-*` of its own severity, the color of the lost events
  dash (`factorSeverityOf`), also while Lost events is off in Color by. "timed out", a real 4, takes
  `heat-ink-4`, not `bad`: a red would clash with the pink bars and numbers beside it.
- **Factor radar**: the Factor profile section (`src/site/sections/factorProfile`) draws one hexagon
  per library in inline SVG. Each axis is a Score factor, clockwise from the top in the shown factor
  order, and its value the library's Score counted with that factor alone. The geometry is inverted:
  Score 0 reaches the outer ring and 4 sits at the center, so the fuller the hexagon, the better. It
  stands on the page, with no plate: the hexagon holds the dot field of the dot charts
  (`radarFieldPath`), the outer ring (0) is a `line-strong` hairline and the rings for 3, 2 and 1
  are dotted `line-strong`, without spokes. The shape is the slot color, a flat fill at 0.18 opacity
  under a 1.5 px non-scaling stroke, never dots, with a round point at each vertex (an 8 px slot dot
  in a 1 px `canvas` ring). Each tip prints the factor symbol in `ink` over its Score as a
  `ScoreText`, in a gutter sized from the longest side symbol, so no label meets another from 360 px
  up; a key of the six symbols and names sits above the grid. A factor with no Score leaves a gap in
  the shape and a muted "[–]", never a 0. A Score over fewer scales than the scenario has draws a
  hollow point (a 10 px ring with a 2 px slot border), and a line under the radar, after the same
  ring in the same slot color, names it with the At a glance note ("2 of 4 scales: event time and
  filter & sort"); the tips have no room for that note at 360 and 640 px. A library with a timed-out
  cell keeps 4 on every axis there and gets a line under the radar with `TimedOutIcon`, in `ink`
  ("every run timed out at scale 4"). Those lines are `aria-hidden`: the radar is one `role="img"`
  named with the six values, each coverage note in brackets and the timed-out scales. Its box is an
  open `Panel` titled with the `LibraryName`, the overall `ScoreChip` right after the name
  (`actionPlace="title"`): at the far end of the row it would touch the name of the next column. No
  word stands beside the chip, since the lead says what "the Score by each name" is; it never sits
  in the center of the radar, where it would cover the points of a Score near 4. That Score follows
  Color by (`useScoreFactors`, `scoreboardFor`) like At a glance and the heatmap, while the axes
  stay one factor each, and its own coverage is read out after the chip.
- **Ramp chart** (`RampChart.tsx`, `RampDots.tsx`, `rampDots.ts` in
  `src/site/methodology/diagrams`): the events of each second as a dot matrix in inline SVG, on the
  page with no plate. A dot row is 25 events in a second and the chart is 40 rows high at every app
  scale; a second is 2, 3 or 4 dot columns of one height (container under 26 rem, under 44 rem,
  wider). That height is the rounded total, and a group with any event shows at least one dot
  (`dotColumnOf`).
  - Groups differ by dot, not by hue, bottom up: feature events are small `ink-muted` dots, other
    board events `ink-muted` rings, score events full dots on a vertical gradient from `part-3` to
    `ink`, brighter toward the top and never under 3:1. The empty field behind is tiny
    `line-strong` dots at 75%.
  - The picked second is the one blue thing: its dots, a dotted guide above the column, a round
    14 px handle under the axis, its time centered under the handle (outside the slider, so the
    focus ring never crosses it) and its filter phase. A checkpoint is a round `ink` mark under the
    axis with a dotted `ink-muted` guide. Guides cross the axis and end at their mark.
  - The two measured windows are thin `ink-muted` outlines with an `ink` label above, never a fill.
    Ticks are dashed `line-strong` lines behind the dots; ticks and outlines sit on the gap between
    dots, so no line cuts one. Below `sm` the last axis label drops its unit.
- **Dot columns** (`DotChart.tsx`, `DotColumns.tsx`, `PointColumn.tsx`, `DotFrame.tsx`,
  `PointedDots.tsx`, `PointedCaption.tsx`, `dotLayout.ts` in `src/site/charts`): the Key metrics
  charts, inline SVG in the look of the ramp chart, on the page with no plate. A library is a group
  of columns, one per app scale from left to right, each 1 to 8 dots wide at a pitch of about 6.4
  px, with 2 dots or more between groups (`groupLayoutOf`). One library alone fills the plot (up to
  28 dots per scale). The plot is 208 px high, 264 px from a card of 27 rem. `chartRoomOf`
  (`chartRoom.ts`) takes this from the card, never from the plot, and the rows are spread over that
  height, so the two charts of a row share their base line.
  - Filled dots reach the median of the counted runs and rings go on to the highest run; the lowest
    run is only in the readout and the Table. A value above zero has at least one dot, zero is one
    row of small dots, and a scale with no reading leaves its column empty.
  - A row of dots is a step of the axis, not an exact number, and on a log axis the height of a
    column is not proportional to its value. So the exact value always stands near the chart, and
    every How to read ends with this limit (`DotStepLimit`).
  - The picked scale is in the slot color in every group. The other scales are gray: dots on a
    vertical gradient from `part-3` to `ink-muted`, so a low, good value stays at 3:1 or more, a
    zero in `ink-muted`, rings in `part-3`. Under the axis each scale has a 2 px dash of one length,
    `line-strong`, the picked one `accent`: the column already shows the pick, so the mark stays quiet. A dash takes 70% of
    its column, 16 px at most, and dashes never touch.
  - The pointed dot is the other blue thing (`pointedReadingOf`): hovering, or a tap or a drag of a
    finger, turns the dots of that row of the column `accent`, and a dotted guide runs from them to
    the axis, where the level stands in bold `accent` in place of a tick within 14 px. The level is
    exact at the top filled dot (the median) and the top ring (the highest run); at any other dot it
    is the step of the axis after `≈`, in two digits, or in more where two would be off by half a
    step, so that no step reads lower than the step below it. A second guide goes from the top of
    the column to a caption over the plot: library, scale, `●` median, `○` highest run when it
    prints differently. Both guides run under the columns, so no blue dot lands on the data of
    another library, and nothing blue catches the pointer: a dot that goes from under a mouse would
    swallow its leave. The caption has its own line above the plot, so it covers no dots; it moves
    left to stay in the card and cuts the library name, never the scale. Hovering never picks a
    scale. A mouse that leaves the plot takes all of it away, a finger leaves it until the next
    press outside the chart. It is `aria-hidden`: the readout and the Table hold the medians and the
    runs.
  - The axis covers every value the dots show, the medians and the highest runs (`axisRangeOf`):
    nothing is cut or left out, and a lowest run, which no dot shows, takes no room. Times take a log
    axis; shares a linear one from 0.
  - The y labels stand at the right, in a gutter as wide as the longest one or the longest level the
    pointer can read (`axisLabelChars`, `pointedLevelTexts`), so nothing shifts on hover.
    Ticks are dashed `line-strong` lines behind the dots; headroom lines are dotted
    `ink-muted` lines over them (`MarkLine`). A tick under 14 px from such a line is left out, and the
    lowest tick draws no line of its own: its label stands at the axis line.
  - In a card of 27 rem or wider, when every name and value fits its group with a gap to the next
    (`hasGroupLabels` of `chartRoomOf`: seven libraries from about 32 rem), the picked value and the
    library name stand under each group (`GroupLabels`), the picked scale at the right of the axis
    note, and the readout is for screen readers only. In a group of 120 px or wider the value stands
    under the picked mark. The unit is chosen once per chart (`shownColumns` in
    `shownValueText.ts`): when the highest run at any scale is over 8 characters in ms, or a whole
    scale prints in seconds, every value from 1 s up prints in seconds, in the caption, the readout
    and the chart description alike. The Table keeps the exact format of its own columns ("21,729
    ms").
  - Otherwise the readout list is visible and names the groups, under a compact "Scale 1 2 3 4"
    switch: there a column can be 6 px wide, too narrow for a finger.
  - A legend or a How to read shows the dots it speaks of: `DotSample` and `MarkLineSample`
    (`DotSample.tsx`) paint them as the chart does, and `ColumnsReading`
    (`src/site/sections/metricCharts`) sets a small group before its meaning (flat, climbing, no
    column, zero).
- **Result blocks** (`src/site/sections/blocks`): the grammar Memory, Recomputes, Internals and
  User scaling share: exact numbers, with the picture carrying the comparison, read like the
  methodology recompute figure. Every block shows every measured app scale (in User scaling, every
  user count) at once, with no scale switch. A block is `ResultsBlock`: a `Panel` `section` with
  an `h3` title and a one-sentence lead, open inside its framed section (a title row, no lines,
  no body padding). Recomputes and Internals put one muted
  `text-xs` run conditions line under their section lead (`RunConditions`,
  `conditionsAcrossScales`: the build, what each app scale adds as a
  formula, "+1 scale → +1,300 hidden components, …" (`ScaleStepFormula`, from `getAppSize`), each
  environment note with the library and scales it covers).
  - **Little text**: the picture says it, so there are no takeaway sentences. A block lead is one
    short sentence (what is measured, with `MethodLink`s to the reference count or the details
    run it reads);
    everything else a reader needs to read the picture is a `Legend` (`Legend.tsx`: an
    `aria-label="Key"` list of `LegendItem`s, each a mark (swatch, glyph or bold sample), then a
    formula or at most three words, `text-xs` `ink-muted`, `gap-1.5` inside an item and `gap-x-4`
    between items, wrapping between items, and inside an item only when it is wider than the line;
    `tableOnlyLook` and `cardsOnlyLook` keep an item to one layout). Explanations live in the
    collapsed How to read. Notes under a block only say what is missing, excluded, loose or off
    the axis, in one short line each.
  - **Formulas and mini marks**: a description or a legend shows the computation inline, as a
    formula in the one notation below next to a mini visual drawn with the primitive the figure
    itself uses, and the pair replaces words: it never adds a sentence or a paragraph. A
    conditional item shows only when its case occurs (the Recomputes `=`, the methodology `+k`).
    - Operators: `÷` for every division, a spaced `×` for a product (`× 30 s`), `−` (U+2212) for a
      minus. `/` only joins a printed pair of counts, `a / b` = recomputes / reference
      (`countsOverReferenceText`). `·` only separates items, never inside a sentence or a formula.
    - Ratios: a ratio prints as `×n` with no space (`ratioText`, `fixedRatioText`), and a formula
      leads with it: `×n = a ÷ b`, `×r = v ÷ best`, growth `×n = t₁,₆₀₀ ÷ t₁₀₀`.
      The step-by-step working of the heatmap readout is the one exception: each step ends with
      its result (`10 ms ÷ 7 ms (Nano Stores) = ×1.43`), so the next step starts from it. The room
      under a headroom line is `room ×n ≈ 100% ÷ line` (`roomRuleText`, `roomFormulaText` in
      `src/site/data/headroomBands.ts`). A bar is `x ÷ largest`, printed with the real largest
      value (`ms ÷ 6.27 ms`, `+n ÷ 6.81`), never as a range.
    - Letters: `a` recomputes and `b` reference count (Recomputes only), `v` a value, named once
      where it first appears ("value v"), `aₖ` anchor k, `k` a severity index, and the factor
      symbols, which inside `max()` or `min()` stand for that factor's severity. No other letters;
      seconds are written out. A measured letter is italic (`Measured`), a name or data subscript
      uses `Subscript` (both `src/site/ui/FormulaText.tsx`) with numbers through `countText`;
      Unicode subscripts only for fixed indices (`a₀`…`a₄`, `aₖ₊₁`, the Life of one event stages
      `t₁`…`t₈`). A moment is a named time (`MomentTime`: `Δt_UI = t_commit(N) − t_due(N)`). The
      block variable is lowercase `block` everywhere.
    - Aggregates: `max(…)` the worst one counts (`block = max(t_mount … %lost)`,
      `WorstFactorFormula` in `src/site/sections/heatmap/WorstFactorFormula.tsx`, every symbol
      with `fit="every"` where there is room; `fit="ends"` prints first `…` last only while all six
      factors are on, else every symbol too, so the dots never span a factor that is off; one factor
      with no `max()`, the last two symbols and the bracket kept together), `min(…)` the milder one
      counts (load and UI latency; the block readout prints `min(limit→0.0, ×1.4 vs best→0.6)`, each
      judgment with its severity, unspaced to fit 360 px), `Score = Σ(block × seconds) ÷ Σ seconds`
      word for word, `median(…)` over the counted runs.
    - Arrows and ranges: `→` maps an input to its result (`aₖ → k`, `v ≥ a₄ → 4`, `100 → 1,600
users`), `─` joins positions on a ruler (`edge 0 ─ 1 ─ 2 ─ 3 ─ 4 center`), an en dash a
      range (`16 ms–2 s`), `├─●─┤` the min · median · max key, its dot placed to scale where it
      prints real values (`spreadBarText`), `├──┼──┤` a range that crosses a line. A rate that rises
      or falls in a line is `50 ▁▂▃▄▅▆▇█ 500` (`RateRamp`); such block glyphs join into one slab, so
      a word says what they show ("flat ▃▃▃▃").
    - Marks: the mark is the only bold ink (`LegendSample`: `+n`, `×n`, `├─●─┤`); formula terms stay
      `ink-muted` and no text in a formula is blue (in a methodology `Formula` box a `Var` is bold
      `ink` and an `Op` `ink-muted`, `src/site/methodology/prose.tsx`). A bar or share is
      `DotBarKeyMark`, a bar with a reference tick `DotReferenceBarKeyMark`, a line `GuideKeyMark`
      (the dot key marks, Dot strip below), a severity a flat `heatChipAt(k)` chip; never a library
      color. ASCII only where no primitive draws the encoding (a ruler such as `┊ 33 ×3 ┊ 50 ×2 ┊ 80
×1.25 ┊ 95 ×1`, a ramp, a range), at most about 24 characters in the line's own `text-xs`
      `ink-muted`, no color.
    - Breaks: a formula breaks only between its terms, never inside a ratio, a bracket or a value
      and its unit: `Unbroken` (`src/site/sections/blocks/Unbroken.tsx`) or a no-break space
      (`÷ Σ seconds`, `median(delivered ÷ scheduled)`; `unbrokenTerms` for a worked step built as
      text). A new line starts with its operator or arrow (`→ Score = …`, `= 2.39`), never ends on
      it; on a narrow line a rule and its formula
      stack rather than leave a `·` at a line end.
    - Screen readers: the formula and the mark are `aria-hidden` and one `sr-only` sentence says
      them in words (`ReadAs`), without a stray period before visible text that follows.
  - **Quiet normal state**: the expected state carries no emphasis, so the eye lands on the few
    problems, but it stays readable: a good value or a zero prints in plain `ink`, never bold,
    colored or grayed out. A value that matches the reference prints `=`, a zero extra `0`, a wait
    under `noticeableDelayMs` no verdict at all, and a check that passed a plain line with a check
    icon. Bold and the `ok`, `warn`, `bad` colors are for deviations only: a ratio or a difference
    in recomputes, fewer recomputes than the reference, stalled, fell behind, a failed check, a
    missing reading. Legends and lost-event lines are muted.
  - **One grid** (`ScaleTable`): from `lg` (64 rem) Feature events and Longest wait are each a
    fixed-layout `DataTable` as wide as the block (`max(100%, …)`): the row header 10 rem, so the
    two line up, and the "Scale N" columns sharing the rest, at least 8 rem each, so bars and strips
    take the room there is; more scales than fit scroll in the table lane. There is no column after
    the scales. With one app scale the Scale column takes the free width up to 28 rem. The row
    header cell wraps, so it can hold a second line (the Longest wait verdict). Bars and formats
    come from the whole pass, never from the shown rows, so the library filter changes neither a
    digit nor a bar length. Each how-to-read names what the table shows and what the cards show, and
    drops its cross-scale sentences when the scenario has one scale.
  - **Cards** (`ScaleCards`): below `lg`, where four scale columns do not fit, the rows of a
    `ScaleTable` are cards, one column below `sm` and two from `sm`, parted by spacing with no rule:
    the name, an optional headline (a problem verdict, always on its own line under the name, so it
    never ends next to the neighbor card), then the per-scale values as one `ArrowLine` ("11 → 12 →
    20 → 26 ms", the unit once when shared, wrapping only after an arrow, an `sr-only` sentence per
    scale). Every row and card names its library in `data-tech` (`rowTechnology`). Both layouts are
    in the DOM, one `display: none`.
  - **Dot strip** (`DotStrip.tsx`, `dotStrip.ts`, `StripList.tsx`): one value that moves over a
    sweep, drawn as one strip per library: Main-thread load and Event time over the user counts,
    Heap per component over the app scales. Three strips in a row look alike, so each says what it
    measures and takes the form of its question: a value that moves is a line whose length is the
    move (`path`), an amount that piles up is a bar of blocks from 0 (`blocks`). A strip fits a
    median that grows with the sweep; a value that jumps from point to point, such as the longest
    wait of one run, keeps one column per point with one mark in each (Longest wait below), because
    a line would show a trend that is not there.
    - **Marks**: the dot grid of the heat bars (`dot-width` and `dot-grid`) one step larger, 4 px
      dots at a 5 px pitch, between the heat bars and Key metrics (`--dot-pitch` and `--dot-size`;
      without them the utilities keep the 3 px and 4 px of the heat bars). A field of tiny
      `line-strong` dots is five rows high; on it in the slot color stand a tick three dots high at
      each point of the sweep but the last, a square of 3 × 3 dots at the last, and a line one dot
      thick from the lowest reading to the highest (`stripPathOf`). A point that lost events takes a
      square with an empty middle, the last or not; one with no reading has no mark, so a filled
      square is always the last point. `dot-column`, `dot-square` and `dot-span` in
      `src/styles/site.css` round a share to the columns, so no dot is cut. The axis is the value,
      never the sweep: the points of the sweep are the same for every library.
    - **Blocks** (`stripBlocksOf`): the bar runs from 0 to the last reading, three dots high, cut
      into one block per point of the sweep with one empty column between them (`dot-block`), each
      ending at the reading of its point. A step with no room for the gap keeps its end column and
      loses the gap, so the bar always reaches the last reading. A block cannot shrink, so a library
      whose value falls along the sweep gets the line with marks instead, and the key then shows
      that line too.
    - **Axis** (`stripAxis.ts`): one for the block, from the whole pass, never from the shown rows.
      `linearAxisOf` runs from 0 to a round step at or over the largest value; `doublingAxisOf` is a
      log scale between powers of two, each guide ×2 the one before it (more over a wide range,
      `factorText`; at least one guide), so the length of a line is a ratio. The guides are columns
      of small `ink-muted` dots (`dot-field`) through all rows, over the field and under the colored
      dots, so a card shows every line even where a value covers it, under one ruler (`StripRuler`),
      which opens with the symbol of what it measures in bold `ink`: the factor symbol
      (%<sub>load</sub>, t<sub>event</sub>), or the unit with a subscript where no factor has one
      (MB<sub>heap</sub>).
    - **Values**: each prints at 11 px, the smallest text of the site, centered under its mark, the
      unit on the last one only (`stripLabelsOf`), on a `surface` patch of whole dots (`dot-cover`),
      so no guide crosses a digit. Close labels part evenly from the middle between their marks,
      stay 1 ch apart and never leave the strip (`stripLabelLefts` in `stripLabels.ts`, plain CSS
      `min()` and `max()` over `%` and `ch`, no measuring), so 360 px needs no other form; when a
      reader’s larger text makes the labels wider than the strip, they shrink to it
      (`stripLabelFontSize`). When a value falls along the sweep or a point has none, the ticks no
      longer tell the points, and every label names its own (`400: 10`).
    - **List** (`StripList`): one `ul` on every width, not a table and cards. From `lg` a row is a
      grid of the name cell (13.5 rem) and the strip under a header with the ruler; the heights in
      the name cell add up to multiples of 5 px, so the guides of a row stay on the grid of its
      strip. Below `lg` the same item is a card, one column below `sm` and two from `sm`, with the
      strip under the name, and the key prints the ruler (`stripAxisText`). The strip is
      `aria-hidden` and one `sr-only` sentence reads the values by point.
    - **Key**: `StripKeyMark` draws the same strip in `accent` before the points in the order of its
      marks ("100 → 400 → 1,600 users"), `StripBlocksKeyMark` equal blocks before the scales,
      `HollowSquareKeyMark` a point that lost events, `GuideKeyMark` a guide.
    - **Dot bar** (`src/site/ui/DotBar.tsx`, `DotReferenceBar.tsx`, `dotLooks.ts`): the one bar of
      the site, a share from 0 on the same grid, two dots high, like a column of Key metrics
      (`rows="one"` for one row of a pair), at least one dot for a value over 0; hatched without a
      reading. `DotBarKeyMark` is its key and `DotBarPairKeyMark` the key of a pair, one row in
      `accent` over one in the color of the second row. `DotReferenceBar` is the same bar with a
      count next to the one it should be: `part-3` gray up to a tick at the reference, its color past
      it. The tick is a column of `ink` dots, one dot taller than the bar at each end, in a column of
      its own, so the bar keeps its whole dots; a value above its reference always has a dot past the
      tick and one below stops a dot short of it (`dot-below`, `dot-above`).
      `DotReferenceBarKeyMark` is its key.
  - **Lost events**: a square of dots with an empty middle marks a run that lost events, on the
    strips and in every key (`HollowSquareKeyMark`, `accent` in a legend); `LostKey` prints it
    before a muted line in the slot color on a Recomputes per board event card, where it names the
    scales once ("lost events at scales 2–4") instead of marking every value. When every library of
    the pass lost events at every scale (`isLostEverywhere`, over the measured runs, so the library
    filter never changes it), one `LostKey` line under the legend says so ("lost events in every
    library at every scale") and the cards and the legend carry no lost mark. The empty middle of a
    mark on a strip is filled with `surface`, so no guide shows through it.
- **Recomputes** (`src/site/sections/recomputes`): after Memory and before Internals on the page.
  It reads the CPU slowdown picked in the toolbar. Under a one-sentence section lead and the run
  conditions line sits one `ResultsBlock`, Recomputes per board event. `Recomputes` builds the
  details runs of every scale (`detailsByScale`, shown and measured).
- Recomputes per board event (`RecomputesPerBoardEvent.tsx`, `recomputesText.ts`): no table and no
  disclosure; one library card per row at every width, each derived value shown at once, cards split
  by a `line` rule (`divide-y`, 20 px above and below) so a short card never merges with its
  neighbor. A card is an `li` with `data-tech`. Its summary: the `LibraryName` and, right after it
  from `lg` and at the right edge below `lg`, the extra recomputes per board event pooled over the
  row's runs at every scale (`pooledExtraPerBoardEvent`, bold, a plain `0` when there is none, bold
  `warn` when negative; a value that would print as ±0.00 gains digits), a `DotBar` of that figure
  in the slot color on the largest one of the pass, then the change, recomputes ÷ reference.
  `changeSummaryOf` prints the change of a row (a card's total or one value) by one rule, with one
  ratio format for the pass: a plain `=` (spoken "equal to the reference") when the recomputes equal
  the reference, a bold ratio when more, bold `warn` when fewer. A row whose every change is under
  `smallChangeBelow` (1%) of its reference prints in recomputes instead ("+25 recomputes", spoken
  "25 recomputes more than the reference"); in a row with a bigger change at some scale, a change
  whose ratio would print as ×1.00 prints in recomputes and the rest as ratios, so no ratio gains
  digits ("×1.13 → ×1.06 → +3 recomputes → +2 recomputes"). Rows collapse by verdict, not by
  identical counts, over the scales that have a run: when every run prints the same change the card
  says it once, "×2.82 at every scale" ("in every run" when a scale has no run, which a note under
  the cards names), followed by the counts `actual / reference` in `ink-muted` only when those
  repeat too; when the runs differ but stay on one side of the reference within `steadySpreadBelow`
  (×1.1 from the lowest to the highest, in recomputes as in ratios), one range ("×2.70–×2.87 across
  scales", "+20 to +21 recomputes"); otherwise an `ArrowLine` reads the changes from the first scale
  to the last ("×2.28 → ×1.41 → = → =", `–` for no run, "+25 → +22 → +17 → +11 recomputes" with the
  unit once when every change is in recomputes, an `sr-only` sentence per scale). A run that lost
  events shrinks its recomputes and reference count together, so a lost row whose ratio holds still
  collapses; its lost scales are said once, on a `LostKey` line in the slot color. A library whose
  seven values all match the reference wherever it ran keeps its place in the list with an empty
  bar: its name and a plain `0`, the `DotBar` with no dot filled (left out when no library of the
  pass has an extra recompute), then one line, "= in every value at every scale". Otherwise the
  values that differ from the reference follow, the most extra recomputes per board event first,
  each read like the methodology recompute figure: the label, a `DotReferenceBar` of the recomputes
  per delivered board event in the run at the first scale with a run (`valueBarOf`), with the tick
  at the reference per board event, so a run that lost events draws as long as one that did not and
  the bars compare across cards; then `actual / reference` in `ink-muted` when the counts repeat at
  every scale, the change when it prints once or as a range (with an `sr-only` "at every scale" or
  "across scales"), and the value's own extra recomputes per board event, which add up to the card's
  figure. A change that differs more by scale prints as an arrow line under the bar instead. Every
  value bar of the pass shares one scale, the largest recomputes or reference count per board event
  of the runs drawn (`largestBarOf`), so a bar keeps its length under the library filter. The
  columns have fixed widths in `ch` (the longest label, and `valueColumnsOf`: the longest repeated
  counts, change or range and extra texts of the pass), so every bar of every card starts and ends
  at the same x and the counts, the change and the extra each line up; a scenario where no value
  repeats its counts drops the counts column. The value list is a `@container`: from 35 rem one row,
  label · bar · counts · change · extra; below it the label, the change or range (`text-xs`) and the
  extra on one row (the label of an arrow row runs over the empty change cell; beside a change a
  label may take 4 px of the 8 px gap before it wraps, so it holds one line at 360 px and never
  meets the change), then the bar, with the counts (`text-xs`) beside it when the pass has a counts
  column and alone at full width when it has none, so every value bar of the pass keeps one track at
  every width; an arrow line comes last. The values that match the reference share one `ink` line,
  "= Visible stats, Presence counts and Total score", with an `sr-only` "Equal to the reference at
  every scale". Under the summary sit the library's recompute notes (after the values below `lg`;
  `recomputeNoteOf` in `recomputeNote.ts`, drawn by `RecomputeNotes`, each one short line: the
  breakdown "Worked out at 400 users, CPU ×1: ×2.82 = 1 + 0.27 + 0.87 + 0.68" with its stacked bar
  and a legend of short cause names, the estimate "This count is an upper bound: with `select` per
  query, about ×1.37", and the closed-leaderboard guards, "4,145 of the 4,170 extra recomputes are
  O(1) guards at every scale", or their share when it differs by scale, both ends with the same
  digits, "98.1–99.4% … at every scale"); what those notes rest on (the legacy pass counting each
  guard as a recompute, breakdowns worked out from the port source) is in the how-to-read, only when
  a shown card has such a note. The missing-run notes (`missingRunNotes`: "has no runs at scale 3"
  apart from "saved no details run at scale 3"), the value-bar scale of a library without a run at
  the first scale and "How each port memoizes" (`MemoizationLink`) sit once under the cards. From
  `lg` a card is two columns, the summary and its notes (20 rem, 24 rem from `xl`) beside the
  values, so the cards stack in one column and their bars line up; below `lg` the values follow the
  summary, the card capped at 42 rem. The legend: `+n` "extra recomputes per board event", `×n`
  "recomputes ÷ reference" (when counts show, `a / b` "recomputes / reference count" first and `×n`
  "a ÷ b", so the legend keeps one line at `xl`), `DotBarKeyMark` "+n ÷ the largest",
  `DotReferenceBarKeyMark` "recomputes at scale 1, tick at reference" (the first scale of the
  scenario, "recomputes, tick at reference count" with one scale; when a card has values off the
  reference), `=` "no extra recompute", and the hollow mark when a run lost events.
- **Internals** (`src/site/sections/internals`): three blocks (Feature events, Longest wait,
  Checks) under a one-sentence section lead and the run conditions line. It reads the CPU
  slowdown picked in the toolbar. `Internals` builds the per-scale statistics
  (`buildStatsByScale`) and the details runs of every scale (`detailsByScale`, shown and measured)
  once.
  - Feature events (`FeatureEvents.tsx`, `featureEvents.ts`): the feature event time, the time of
    one feature event (a feature counter changing, a feature request starting or finishing: state in
    the same store that the board does not show), next to the library's own Event time, the time of
    one board event, both medians of the counted runs at each scale (`statsByScale`), the Event time
    being the one of Key metrics. Each cell is two lines: both values in `text-xs`, the feature
    value at the right in `ink` after a 2 px gray tick (`ColorTick`), the board value in `ink-muted`
    at the left after a tick in the slot color, both with the unit (a feature reading first in the
    DOM, `flex-row-reverse`, wrapping the board value under it when the column is narrow; `sr-only`
    "feature event time:" and "event time:"), then a pair of `DotBar` rows at the full cell width,
    one dot high each, the slot-colored board row over the gray feature row (`ink-muted`), in the
    order of the values. Every bar of the block shares one scale, the largest median of the pass at
    any scale (`largestEventMs`), with no reference tick; a non-zero median draws at least one dot,
    so a short bar never reads as an empty one. Each scale column prints through
    `featureEventsColumn`, the Event time column of Key metrics at that scale with the feature
    medians added, so a value prints the digits of Key metrics. Cards: two arrow lines, each after a
    2 px tick, gray for features and the slot color for the board. A missing median is "no reading";
    a cell with neither reading prints it once over one hatched bar the height of the pair. The
    legend: the gray tick "feature event time", an `accent` one "event time" and, for the table
    only, the pair of bars `ms ÷ 6.27 ms`, the largest median (`largestEventText`), its mark drawn
    like a cell: `accent` for the library color over the gray feature row (`DotBarPairKeyMark`);
    cards, which have no bars, get the scales instead. Notes: runs ×2 (`looseSpreadFrom`) or more
    apart in feature event time per scale with their ranges, missing readings and missing runs with
    their scales. Not rendered when no cell of the pass has a feature reading.
  - Longest wait (`LongestWait.tsx`, `longestWait.ts`): the longest time an event waited between its
    planned time and its delivery, from one run per library and scale (the details run). Each cell
    is one line: a log strip 1 ms to 100 s (`waitAxis`, the same at every scale and CPU slowdown) on
    the dot grid (`WaitTrack`): a field three dots high, a column of small `ink-muted` dots at each
    decade (`StripGuides`), a column of full `ink-muted` dots at `noticeableDelayMs`, and a square
    of 3 × 3 dots in the slot color (`SquareMark`), filled when the run delivered every event and
    with an empty middle when it lost events, clamped at the axis ends. A dot is about a fifth to a
    third of a decade, so the mark is a place and the value beside it the reading, but the square
    never sits on the wrong side of the 100 ms column: a wait under it ends before the column
    (`dot-square-before`), a wait at or over it starts on the column or past it (`dot-square-from`);
    then the value through one pass column (`longestWaitColumn`) in a fixed `ch` width (the longest
    wait text of the pass), bold `warn` for a stalled run (every event delivered but one waited
    `noticeableDelayMs` or more) and bold `bad` for one that fell behind (lost events). A verdict
    names problems only, once per row, under the library name in the row header (`text-xs`):
    "stalled at 1, fell behind at 2–4" (`problemRunsOf`, grouped by status, `compactScaleText` with
    an `sr-only` "scale"; a card has no scale headers, so there the first phrase prints the word,
    "stalled at scale 1, fell behind at 2–4"), or the bare verdict when it holds at every scale; a
    row with every wait under 100 ms has none. The legend explains the words that print, not their
    absence. When every library of the pass has the same verdict at every scale (`sharedProblemOf`
    over the measured runs, so the library filter never changes it), it is said once above the table
    ("fell behind in every library at every scale") and the rows carry none. Cards: the verdict as
    the headline in the same looks, then the strip with the row's longest wait at any scale over the
    full card width, so the 100 ms column stands at one place on every card, and under it the waits
    as an arrow line, problem values in their status look. The scale is a ruler (`WaitRuler`): one
    row of the strip, same field and columns, under a row of labels that start at their columns
    (`waitRulerLabels`, "1 ms", "10", "100", "1 s", "10 s"), so no label covers another. In the
    table it is the column header, on the same axis as the strips under it; a strip narrower than 14
    rem labels only 1 ms and 100. Cards have no header, so there it is a legend item, 14 rem wide,
    with "100 s" after it. The legend: the unit of the pass column (`ms` or `s`) "max(dispatch −
    due)", the column of full dots "noticeable", the column of small ones "10 ms, 1 s, 10 s" (table
    only), "stalled: 100 ms or more" when a shown row has a stalled run, the hollow mark "fell
    behind: lost events" when a run lost events, then on cards, with two scales or more, a filled
    square "longest of the scales" (when a shown card has one) and "scales 1 → 2 → 3 → 4", and last
    "lower is better". Every "100 ms" and axis text prints from those constants; a note names a wait
    beyond the axis.
  - Checks, last: no per-component render table, since the count gate pins every component's
    renders, mounts and wasted renders to the reference, so libraries that delivered every event
    can only agree and a lower count only mirrors lost events. Three lines (`CheckLine`: a label,
    "Renders", "Views" or "Side effects", then one short clause; a passed check is a quiet
    confirmation, a muted `CheckIcon` before a muted line; a failed one stands out, a `CaveatIcon`
    in `bad` before a line in `ink`), each over every scale, comparing within a scale and naming
    the library and scales where something differs: `RenderCheck` (`renderAgreement.ts`: `ok`
    when, at every scale, the libraries that delivered every event agree and none wasted a render),
    `ViewsCheck` (the `ok` line when the views matched the state, otherwise a boxed disclosure per
    library that differed, its mismatches grouped by scale) and `SideEffectsCheck`
    (`sideEffectRuns.ts`: `ok` when every run ran its side effects exactly as often as its own
    delivered events needed; otherwise it names each library and scale that ran more or fewer). A
    passed line is one clause and leaves lost events to Recomputes per board event and Longest
    wait: "the
    same per component wherever every event was delivered, none wasted", "none wasted; not
    compared, as no library delivered every event at any scale", "matched the state in every
    library" (the library's name when one is shown), "exactly as often as the delivered events
    needed at every scale". The block lead qualifies the rule: for the same delivered events.
- **User scaling** (`src/site/sections/userScaling`; old `#users-count` links land on it through
  `movedSectionIds`): the result-block grammar over user counts instead of app scales, read from
  the sweep at app scale 1, CPU ×1 (`buildUserCountSweep` in
  `src/analysis/userCountSweep.ts`: each cell's statistics and its headroom cell, `headroomAt` in
  `src/analysis/scaleVerdicts.ts`, the golden-tested band of the scale verdicts, so a user count
  whose every run timed out stays). It ignores the toolbar's CPU pick and draws no charts: under
  the section lead a muted conditions line (at 400 users these are the runs Key metrics shows at
  scale 1, CPU ×1, and the Score reads no other user count), one muted note per visible library
  with no runs at a user count (said once for the section; a library with none leaves every block)
  and one per visible library whose every run timed out (it leaves the time block), then two
  `ResultsBlock`s titled with their factor term (`FactorTerm`: %<sub>load</sub> Main-thread load,
  t<sub>event</sub> Event time, the names of the Key metrics charts they extend), whose
  values are spoken "at 1,600 users"; both are lists of dot strips. Every format, axis and shared
  verdict comes from the whole sweep, so the library filter changes neither a digit nor a strip.
  - Main-thread load (`LoadByUsers.tsx`, `loadByUsers.ts`), the main signal: the median end load of
    the counted runs at every user count on a linear 0–100% strip (`loadStripCellsOf`), a hollow
    square where the median of the counted runs lost events. The guides are the headroom lines at
    `headroomLoadLimits` (33, 50, 80, 95%), and the ruler prints the room of each over its load, the
    first with the word that names the row, "room ×3" (`headroomGuides`). The axis ends at 100%, so
    the how-to-read warns that a short line at the right end is not slow growth.
    - **Status**: `roomStatusOf` on the headroom cell, in the looks of `roomStatusLooks`: plain with
      room left (up to 80%), bold `warn` "almost no room" under 95%, bold `bad` "no room" from 95%,
      "fell behind" when the median of the counted runs lost events and "timed out" when no run
      finished. The verdict sits under the name as in Longest wait ("fell behind at 1,600 users",
      the bare word when it holds at every user count with a cell), on a card as the headline, and
      is said once above the list when every library of the pass shares it (`loadBlockOf` reads the
      whole pass). Only where a user count deviates, a `text-xs` line under the verdict names the
      share lost in bold `bad` ("5% lost") and a UI latency p95 of `noticeableDelayMs` or more in
      bold `warn` ("p95 4,486 ms"), after its user count unless the verdict just named that one
      alone (`loadDeviationsOf`). A note names each cell whose runs fall on both sides of a headroom
      line (`isBandUncertain`).
  - Event time (`EventTimeByUsers.tsx`, `eventTimeByUsers.ts`): the board event time at each user
    count on a doubling axis of the pass (`eventAxisOf`), so with a reading at both ends and times
    that never fall a line is as long as its growth wherever it stands, and two libraries that grow
    alike have lines of one length; ×16, the growth of the users, spans four gaps between guides.
    Every column of digits goes through `alignedColumn` over the pass like the Event time column of
    Key metrics (so 400 users prints its scale 1 digits). The growth, the time at the last user
    count ÷ the time at the first, through one `ratioFormatter`, stands at the end of the name line
    under a header that reads "Library" and "growth" over the user span (right after the name on
    cards in two columns, where the end of the line is next to the neighbor card), bold `warn` only
    when a time grows faster than the users. Under it a dot bar runs from 0 to the ratio of the user
    counts (×16), the one thing the line does not show: how close the growth comes to that of the
    users (`growthShare`). The how-to-read says that a distance on a log scale is a ratio, not a
    number of milliseconds.
- **Memory** (`src/site/sections/memory`): the retained heap after mount in one `ResultsBlock`,
  "Heap per component", after User scaling and before Recomputes. It reads the CPU slowdown
  picked in the toolbar (its texts name it through `cpuText`, which keeps "CPU ×4" on one line)
  and the scenario shown (`buildStatsByScale`); other slowdowns load through
  `useScenarioList` only for the How to read comparison and the uneven-growth note, silently while
  loading or on error. Under the section lead a muted conditions line gives the users on the board,
  the CPU, that no Score factor reads the heap and what each app scale adds (`ScaleStepFormula`).
  A list of dot strips: the medians over the app scales on one linear axis of the pass
  (`heapAxisOf`). They are drawn as blocks, because the heap piles up: each block is what one more
  scale added, and as each scale adds the same components, equal blocks between neighboring scales,
  from the second on, are even growth. The first block holds the board and the library too, so the
  how-to-read says not to compare it with the others, nor a bar that ends early for want of a last
  median. The header puts "Library" at the start and "per component" over a muted "fit over scales
  1–4" at the end. The name cell gives the name with the figure at the end of its line, or right
  after the name on cards in two columns, as in Event time (the least-squares slope of the medians
  over the scales × 1024 ÷ the components a scale adds, `getAppSize`; plain, bold `warn` with a true
  minus only when negative), the figure as a dot bar on the largest figure of the pass, then, with
  three or more medians, the steps, each scale step's KB per component, normalized over a gap, and
  under them "uneven growth" in bold `warn` (warn marks a deviation from the fit, not a fault). A
  step is off the fit when it misses slope × Δscale by more than `heapTolerance.minMb`,
  `heapTolerance.percentOfLargest`% of that and the two cells' run spreads together; a steady row
  prints one muted range ("steps 10.5–10.7 KB", "every step 10.2 KB"), an uneven row an `ArrowLine`
  with the off steps in bold `warn`. Only for a deviating scale bold `warn` lines follow: "scale 2:
  1 run left out", or "scale 2: runs a–b MB" when its kept readings are `heapTolerance.minMb` or
  more apart (`rowDeviationTexts`). With one app scale there is no figure, so the name stands alone
  and the bar is one block. The fitted intercept is never printed per row: the How to read gives the
  range of the lines that grow evenly (a positive slope, no off step) as fitted, not measured. All
  print through `withoutFloatNoise` (12 significant digits), so .x5 fits round the same way; "at
  most" bounds round up. Notes say what is missing (one scale, one median, a figure over some
  scales, no reading, no runs), excluded (`heapExclusionNote`), a negative figure, and whether an
  uneven library is uneven at the other slowdowns too; with no heap reading at all only
  `heapUnmeasuredNote`. The How to read covers the reading and exclusion rule, the fit and what it
  spreads, the bound on what all libraries share (the lowest figure), the steps rule, the intercept
  range and the limit past the last scale, the CPU comparison (figures refitted over the app scales
  both slowdowns share), and the strips.

- **Library order**: the site lists libraries in one order everywhere, whatever the order in the pass:
  Reatom, Zustand, Jotai, Nano Stores, Redux Toolkit, XState, TanStack Query (`inLibraryOrder` in
  `src/site/data/libraryOrder.ts`), so the two violets, Reatom and Redux Toolkit, never touch in a
  full list. A library without a place there follows in the order given. The Run page picker uses it
  too, but its queue runs the libraries in catalog order.
- **Factor order**: the site always lists the six factors in one order, from building the
  board to losing events: mount time, filter & sort, event time, UI latency, main-thread load,
  lost events (`shownFactors` and `inShownOrder` in `src/site/data/factorOrder.ts`). Color by,
  the factor squares and their key, the block readout, the formula list, the radar axes and key,
  every factor list in prose (`factorList`), the `?factors=` link, the methodology chips, pickers
  and anchor groups and the Key metrics charts (one per factor at every CPU slowdown: mount time,
  filter & sort, event time, UI latency p95, main-thread load, lost events) follow it. `scoringRules.factors` in
  `src/analysis` keeps the rule order, which breaks ties for the one `decidingFactor` of a block;
  the site never lists in it. The block readout names no winner of a tie: every factor that prints
  the severity of the block is bold, and the last line counts them ("Block 4.0, set by 3 factors");
  in a block that prints 0.0 none is bold. `ScoreWalkthrough` outlines by the same rule
  (`decidesBlock`).
- **Factor symbols**: every factor has one symbol, written like a physical quantity: an italic
  letter for what is measured, upright signs (`Δ`, `%`) and an upright subscript for where. `t` is a
  time, `Δt` a delay, `%` a share: t<sub>mount</sub> mount time, t<sub>filter</sub> filter & sort,
  t<sub>event</sub> event time, Δt<sub>UI</sub> UI latency, %<sub>load</sub> main-thread load,
  %<sub>lost</sub> lost events (`factorSymbols` in `src/site/sections/heatmap/factorDetails.ts`).
  There is no other short name. `FactorSymbol` draws it, the subscript at 0.75 em lifted off the
  baseline without changing the line height; `FactorTerm` puts the full name, or the `name` it is
  given (a chart title), after it and hides the symbol from assistive technology. Where there is
  room a factor shows as a term (Color by, the factor chips and pickers in the methodology, the
  block readout, the formula list, the User scaling block titles, and every methodology place that
  names a factor: the measurement subsection titles through `SubSection` `factor`, their key facts,
  the metric and run timeline links) and a Key metrics chart title as the symbol before the chart's
  own title, where there is not as the symbol alone with the name kept for screen readers
  (`max-sm:sr-only`, `max-[25rem]:sr-only`, `sr-only`): the radar axes, the score walkthrough rows,
  the two-judgment switch below `sm` and the Key metrics tabs, which keep the chart title. In a
  formula the symbol stands alone, as the quantity it names (the Life of one event readout
  `t_event = t₈ − t₃`, `block = max(…)`).

## Type and spacing

- `font-mono` on `body`: a system monospace stack, no package and no web font; `font-board` (system
  sans) only on the board. Monospace system fonts ship 400 and 700 only: build hierarchy with
  `font-bold`, color and size, never `font-medium` or `font-semibold`, and no `tracking-tight`.
- Sizes: page title `text-2xl sm:text-3xl font-bold`; section titles small bold labels,
  `text-[0.8125rem]` UPPERCASE with `tracking-[0.08em]` in `ink`, box titles bold `text-sm`
  `ink`, captions bold UPPERCASE letter-spaced `text-xs` `ink-muted` (all drawn by `Panel`; the
  runner page's `RunPanel` `h2` matches the section title); prose `text-[0.9375rem] leading-7`
  within `68ch`; readouts and controls `text-sm`; axis notes and captions `text-xs`. Titles are
  written in sentence case; section and caption titles show in capitals only through
  `uppercase`. `tabular-nums` everywhere.
- A framed `Panel` pads its body `p-3 sm:p-4` (section) or `p-3` (box, caption); an open one adds
  no padding. Corners are `rounded-xs` (2 px) on frames (`Panel`, `RunPanel`) and plates
  (readouts, `Formula`, notes, disclosures, empty states). Everything else is
  square: chips, heat cells, controls and their outlines, tabs, menu rows, select fills,
  checkboxes and inline code. The round shapes are the radio mark (`radioLook`), the
  dots of the heat bars, the dots and rings of Key metrics, the points of the factor
  radar, and the ramp chart's dots, swatches, checkpoint marks and handle. `src/site` and `src/runner` use no
  `rounded-sm`, `rounded-md` or `rounded-lg` (the board keeps its own).
- No shadows (the `Sheet` backdrop aside) other than 1 to 2 px rules drawn as lines: the toolbar
  rule, the current tab's underline, a current row's `accent` bar and the rule after a sticky
  table column while rows scroll under it. No gradient on heat cells, Score chips, heat bars or
  meters. The one decorative gradient is the header wash; every other gradient is a drawing tool
  (meter cells, the heat dot field, the `dot-grid` mask, table column rules, hatching, scroll fades),
  a continuous severity ramp (Heat scale above) or the gray one of the ramp chart's score dots and of
  the Key metrics columns not picked. No blur, no transitions, no animation (the block cursor does not blink).
- Pages keep a 16 px side gutter (`page-gutter`) and work from 360 px wide; anything wider scrolls
  inside a `ScrollLane` or `DataTable` (`data-scroll-lane`). Never add horizontal chrome around the
  heatmap strips or the Run page frame.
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
  `lostText`; a % column prints a value just inside 0% or 100% with a tenth, rounded like
  `lostText` near 0 and down near 100, so it never prints as either end. Dates use `dateText.ts`,
  lists "a, b and c" (`listText`); in prose a value never wraps away from its unit.

## Console chrome

One idea, applied everywhere the chrome is drawn: the site is a quiet terminal session. The pieces
live in `src/styles/console.css` (the `control-frame`, `fill-inset` and `block-cursor` utilities,
imported by `src/styles/site.css`), `src/styles/site.css` (site base rules and utilities such as
`dot-grid`, `dot-width` and `hatched`), `src/site/shell` and `src/site/ui`.

- **Block cursor**: every page title is a `PageTitle` (`src/site/ui/PageTitle.tsx`): the `h1`
  ends in an empty `aria-hidden` span with the `block-cursor` utility (one cell, 0.6 em by
  1.05 em, `ink-muted` through `--cursor-color`), static. It adds no text to the heading.
- **Toolbar**: the results page keeps its page tools in a sticky bar under the header
  (`ToolbarFrame` in `src/site/results/ResultsToolbar.tsx`, a `region` named Page tools): `surface`,
  with a 1 px `line` rule below drawn as an outset shadow, so the bar keeps its height. It holds the
  Sections button, the library chips, Filter, the CPU switch and, from `lg`, the dataset switch
  (below that it is the first row of the page), last, so it stays on the page edge when a dataset
  without a choice of slowdowns drops the CPU switch. Below `sm` the lane has no room for one whole
  chip, so the chips are hidden and the Filter button takes their place, with its word ("Filter 6/7"
  when some are hidden; under 22 rem the icon alone). From `md` to `lg` the Filter icon carries the
  number of libraries, because the chips may end without a cut one that hints at the rest. The one
  CPU switch of the site (`CpuSwitch` in `src/site/results/CpuSwitch.tsx`) is a `Segmented` "CPU ×1
  ×4" named CPU slowdown, not rendered when the pass has one slowdown. It picks the scenario every
  results section reads (`?cpu=`, `src/site/state/cpuSlowdown.ts`); no section carries a CPU switch
  of its own (`SectionProps` has no CPU control), and User scaling reads its CPU ×1 sweep whatever
  is picked. At the default ×1 the switch is quiet: a muted prefix, the checked option a select
  fill. Any other slowdown is a deviation and says so: `Segmented` `tone="strong"` draws the group
  outline in `accent`, the prefix in bold `accent` and the checked option as a solid `bg-accent`
  with bold `canvas` text, and the rule under the toolbar becomes a 2 px `accent` line, so a slowed
  page reads as slowed at any scroll position. Nothing else uses the strong tone. Methodology
  diagrams keep their own CPU and scale switches, which are figure controls in the default tone, not
  page state.
- **Status line**: a bar at the bottom of every site page (`StatusLine` in
  `src/site/shell/StatusLine.tsx`), a `footer` on `canvas` with a `line` rule on top and no band,
  `h-6 text-xs`: a prompt mark (`>_` in bold `ink-muted`, `aria-hidden`), the author ("by" in
  `ink-muted`, from `sm` up, and the name in bold `ink`) and at the right the author links
  (github, twitter, telegram) in `ink-muted`, `accent` and underlined on hover, in a `nav` named
  Author, each at least 24 px wide. It repeats no page name: the top bar has it. Names
  and addresses live in `src/site/shell/projectLinks.ts`, which About the data also reads for
  the repository link. It is `sticky bottom-0` on results and methodology
  (`data-status-line="pinned"` adds `scroll-padding-bottom`), and in flow at the end of the Run
  page, where the run frame fills the window. It is static, so the Run page stays still during runs.
  The runner page has its own `StatusBar` (`src/runner/StatusBar.tsx`) in the same look (`canvas`,
  a `line` rule on top), in manual mode only, sticky at the bottom: a muted bold MANUAL tag,
  `tech <id>` from `sm` up, the run's state (Done in `ok`, Failed in `bad`) and second, and a
  small load meter at the right from `sm` up. Unlike the site's line it keeps a `role="status"`
  part (the state and the second), not `aria-hidden`, because it is the only place that shows
  them. The panel above it is `LiveReadings` in the same file, titled "Readings": a full-width
  progress meter row and the eight readings. The top, embed and count modes have no bar and stay
  static.
- **Run window**: the Run page plays each run in a terminal window (`RunWindow` in
  `src/site/run/RunWindow.tsx`), the one dark scope left on the site in both themes: a
  `scheme-dark` root, square, with a 1 px `line-strong` outline and a 36 px (`h-9`)
  `surface-raised` title bar showing the run address (truncated, the full address in
  `title`, empty between runs) and the frame size at the right. The frame area is
  `scheme-light bg-canvas`, the measured page's color, so an empty frame does not flash dark.
  `runWindowChromePx` = 36 + 2 × 1 = 38; with the 88 px status row budget in
  `src/site/run/QueueSection.tsx` the frame is 674 px tall at an 800 px window.
- **Control frames**: a control is a square outline drawn by the `control-frame` utility: one
  `::after` layer with an empty `content`, inset by `--frame-inset` (default 0) and a full 1 px
  border, with no ticks and no rounding. Variables: `--frame-color` (default `line-strong`),
  `--frame-style` (`solid` or `dashed`) and `--frame-inset`. Uses: the `outline` `Button` (hover fills `surface-raised` and turns the frame
  `ink-muted`; the methodology metric links and the run timeline's "Measured here" links take it
  through `buttonClassName`), `Segmented` (one outline around the group, inset 3 px top and
  bottom so it is as tall as the framed buttons beside it, the checked option a select fill
  inside), the single-choice chips (`ChoiceChips`, `LibraryPicker`), the methodology
  Sections button, and `toggleLook` (off: a dashed `line-strong` frame, muted text; on: a solid
  `line-strong` frame, bold ink, no fill). Every on/off toggle shows its state with a check
  point, never a check mark: a 16 px square with an `ink-muted` border, hollow when off, around an
  `ink` square when on, the same mark as the library filter and queue checkboxes (`checkboxLook`).
  Color by shows its checkbox itself; the library chips, being buttons, draw it with
  `checkPointLook`. The `solid` `Button` is the primary action: an `accent`
  fill with bold `canvas` text and no outline, `accent` at 90% on hover (4.7:1 under its text in
  light; a paler hover drops below 4.5:1). `inline` buttons keep
  `::before` for their 36 px hit area. The runner page does not load `console.css`; it mirrors the
  outline and the inset with plain classes in `src/runner/runButtonLooks.ts` (`startButtonLook`
  solid, `restartLinkLook` outline).
- **Fill inset**: the `fill-inset` utility gives the element a 3 px transparent border with
  `background-clip: padding-box`. `control-frame` draws its outline at the padding edge, so the
  hit area keeps its 44, 32 or 24 px while the visible box is 6 px smaller, and a hover, select or
  solid fill coincides with the outline. Framed controls, the `solid` `Button` and `toggleLook`
  carry it; `Segmented` puts it on each option inside the group's outline, so a checked option's
  fill meets the outline at the top and bottom and stands clear of it at the sides. Its border counts toward the size: segments and chips take 2 px less
  side padding, so they grow by 1 px a side, and buttons keep theirs. Where a single framed control
  starts a row under text, the call site pulls it back by that border (`-ml-[3px]` on Sections,
  Reset to default and All in the filter, `-ml-[7px]` on the Color by lane, which pads 4 px), so the
  visible frame meets the left edge of the text.
- **Select fill**: the one chosen item takes `bg-select` with bold `select-ink` (States below); a
  chosen row of a menu or list adds a 2 px `accent` bar on its left edge (an inset shadow).
  `::selection` is `select` with `select-ink`. There is no inverse video: an `ink` block read as a
  rendering fault in both themes.
- **Tables** read like `column -t` output (`DataTable`): no box and no row rules, a header row in
  `ink-muted` underlined per column by a `line-strong` rule inset to the cell padding (a background
  gradient, so it survives the sticky first column), and a `surface-raised` row hover that covers
  the sticky first cell too (`highlightsHoveredRow`); the result-block scale tables turn it off,
  since the gray hover blends with the gray dots of their bars. In the Table view of a chart
  (`ChartTable`) library names wrap, and a run range over 12 characters breaks after its dash, so
  four scales fit a desktop card or show a cut column. The runner page's Count check tables and Run
  complete summary follow the same rules.
- **Prose headings**: methodology subsections (`SubSection` in `src/site/methodology/prose.tsx`)
  start with a muted `###`, which is also the permalink (`aria-label` "Link to …"); section titles
  stay in the box border after their muted digit.
- **Scrollbars**: thin everywhere on the site, `line-strong` thumbs on a `canvas` page track and
  a transparent track in inner scrollers (`src/styles/site.css`). The runner page keeps the
  browser's own, so the measured page does not change.

## Primitives (`src/site/ui`)

| Primitive                  | Use it for                                                                       |
| -------------------------- | -------------------------------------------------------------------------------- |
| `Panel`                    | every box: `frame`, `open` or `focus`, with title, mark and actions (Boxes)      |
| `Section`                  | every page section: a framed `Panel` with id, h2, lead, actions and `mark`       |
| `PageTitle`                | the page `h1` with its block cursor                                              |
| `DotBar`                   | a share as a bar of dots, two rows or one of a pair (Dot bar above)              |
| `ReferenceBarRow`          | a count against its reference: a `DotReferenceBar`, then `actual / reference`    |
| `LibraryPicker`            | one library of the shown ones, as single-choice chips with markers               |
| `Note`                     | a persistent note, `caveat` or `info` (Notes below)                              |
| `Button`                   | `main` (44 px, toolbars), `compact` (32 px), `inline` (24 px box, 36 px hit)     |
| `buttonClassName`          | the look of a `Button` on another element                                        |
| choice looks               | selected, toggled and checked states in `choiceLooks.ts` (States below)          |
| `TextLink`, `Code`         | links (`inline` underlined in running text, `action` with an icon); API names    |
| `Segmented`, `ViewSwitch`  | one choice of a few (`size="compact"`: 32 px); `ViewSwitch` scrolls past four    |
| `Disclosure`               | long explanations; `HowToRead` wraps it with a link to the methodology           |
| `Readout`                  | values of the selected point, fixed height for the longest content, live region  |
| `DataTable`, `TableToggle` | every table, `data-tech` rows and columns, optional fixed widths; Table button   |
| `ScrollLane`               | horizontal lanes of chips or switches that may not fit                           |
| `Sheet`, `EmptyState`      | dialogs (a `Panel`, bottom sheet on phones); nothing to show, such as no library |
| `LoadBoundary`             | a lazy chunk that may fail to load                                               |
| icons, `iconClass`         | stroke icons in `icons.tsx` and `sectionIcons.tsx`, `size-4` unless sized        |

- **Boxes** (`Panel`): one hairline or none. A box has no fill: the page, the box and the title
  share one background in both themes. Anything that needs its own fill is a `plate` inside the
  body (readouts, formulas), never under a title. `RunPanel` follows the same
  rule. The mark (the section digit) is an `aria-hidden` sibling of the title in `ink-muted`, on
  the title's baseline in a frame; no text comes from CSS `content`.
  - `look`: `frame` draws a neutral `line-strong` hairline with `rounded-xs` corners and sets the
    title into the top border, built from in-flow pieces, so it wraps at 360 px and needs no
    background patch. `open` draws no line at all: a title row (mark, title, actions at the right),
    then the body with no padding. `focus` is a frame in `ink-muted`, for the one box a diagram
    focuses on (the shared store of `StoreDiagram`).
  - Depth: a `Panel` hands its depth to its body. Without a `look`, depth 0 (a page section) and
    depth 2 or more are `frame`, depth 1 (a box directly inside a section: a result block, a chart
    card, a radar) is `open`, so a section's boxes drop their lines and the boxes inside those get
    them back. `Sheet` forces `frame`.
  - `as`: `div` (default), `section`, `figure` or `li`. A `section` or `figure` takes
    `aria-labelledby` from its title by itself; `titleId` sets the title id. Other attributes
    (`id`, `data-tech`, `role`) pass to the root.
  - `titleAs`: `heading` (default, `h2` to `h4` by `headingLevel`), `text` (a `<p>`, for boxes
    inside a diagram) or `hidden` (`aria-hidden`, when the element is already named, such as a
    `nav` or a `dl` with `aria-label`).
  - `size`, whose title and plain text `actions` share one line height, so both sit on the frame:
    `section` (a bold UPPERCASE letter-spaced `text-[0.8125rem]` label in `ink`, body `p-3 sm:p-4`,
    the default for `h2`), `box` (bold `text-sm` `ink` in sentence case, body `p-3`, the default for
    `h3` and `h4`) or `caption` (a bold UPPERCASE letter-spaced `text-xs` label in `ink-muted`, body
    `p-3`). `bodyClassName` replaces the body padding of a frame.
  - `mark`: a short string such as `'3'`. There is no `tint` prop on `Panel`, `Section`,
    `ResultsSection`, `MethodSection` or the Run page sections.
  - `actions` sit at the right of the title, in the top border of a frame; `actionHeight` names
    the tallest one: `main` (44 px, default), `compact` (32 px), `inline` (24 px) or `text` (plain
    text on the line). `actionPlace="title"` puts them right after the title instead, for a value
    that belongs to the name in a grid of narrow open panels.
  - Sections cycle no colors: results sections take their mark from their place in `sectionOrder`
    through `ResultsSection` (`resultsSectionLook` in `src/site/results/resultsSections.ts`),
    methodology sections through `MethodSection` (`sectionLookOf` in
    `src/site/methodology/sectionLook.ts`); menus read the same mark, so a menu digit always
    matches its section. Boxes inside a section (chart cards, result blocks) are a `Panel` with
    `headingLevel={3}`, open at that depth, or a plain `border-line` rule when small.
- **States** (`src/site/ui/choiceLooks.ts`): the select fill (`bg-select`, bold `select-ink`)
  marks the one chosen item of a single choice only: `pressedLook` (an `aria-pressed` button such
  as the Table toggle), `checkedLook` (a label around a radio:
  `Segmented`, single-choice chips), `currentRowLook` (the current row of a menu, such as the
  methodology Sections menu) and `checkedRowLook` (a list row around a radio, such as the Run page
  Scenario rows); the two row looks add the 2 px `accent` bar on the left edge. Muted text and
  digits inside a chosen row switch to `select-ink`. The same fill marks the chosen download ("in
  view"), the judgment that counts, the picked runs of an example and the details run
  (`runBoxColors`). The top bar's current tab takes no fill: bold
  `ink` over its `accent` underline (Top bar above). A multi-select toggle stays calm with
  `toggleLook`: on is a solid `line-strong` frame, ink and bold with no fill, off a dashed
  `line-strong` frame in `ink-muted`; hover fills `surface-raised` and turns the frame `ink-muted`;
  it works on `aria-pressed` buttons and checkbox labels alike (library chips, Color by). A native
  checkbox takes `checkboxLook()` (16 px; `checkboxLook('large')`, 20 px, where the box itself is
  the hit area): square, an `ink` square in the same `ink-muted` border when checked. `radioLook`
  draws a round radio mark, an `ink-muted` ring with an `ink` dot when checked, `labelFocusLook` the
  focus ring of a label around a hidden input. Hover is `bg-surface-raised`.
- **Forced colors**: a fill that carries a choice or data keeps its color through
  `forced-color-adjust-none`, together with the text or the ground it is read on: the select and
  strong fills with their text, the plots of the dot charts with their own `bg-canvas`, since the
  picked theme may differ from the system's. A plain `ink` mark alone on the page is drawn by its border
  (the ramp swatches, checkpoint marks and handle, the scale marks of Key metrics), which the system
  repaints; the picked scale mark, told apart by color alone, takes the system's `Highlight`.
- **Notes**: `Note` (`src/site/ui/Note.tsx`) is the one look of a persistent note
  (`role="note"`): no border, a gray `surface-raised` fill with `rounded-xs` corners in both tones.
  Only the icon and the bold title carry the tone: the caveat icon in `warn` for `caveat`, the info
  icon in `accent` for `info`; the text stays `ink`. `Callout` wraps it in methodology
  prose and the results pass note uses it; transient status lines (Run page notices) are not notes.
  They print as log lines (`noticeLineLook`): an `aria-hidden` `NoticeTag`
  (`src/site/run/NoticeTag.tsx`, looks in `src/site/run/noticeLooks.ts`) in a gutter column
  before the message, OK, WARN or FAIL in a filled `ok`, `warn` or `bad` block with
  `text-canvas`.
- **Bars**: every bar of the site is a bar of dots (Dot bar above). The color says what the value
  is: `ink` or `accent` for progress and plain readings, a slot color for a library's value,
  `part-3` for the reference count inside it; the heat stops only along a severity scale
  (`SeverityBar`, with the tick of a `DotReferenceBar` at the judged value); no bar is a gradient or
  glyph text. A stacked bar (the breakdown of a recompute note) puts each part on a `dot-part` span
  (`--part-start`, `--part-end`, `--part-index`, `--part-gaps`) inside one `dot-grid` span: every
  part starts and ends on the same grid, one empty column apart, so the parts keep their proportions
  to the dot, and its swatches are squares of 2 × 2 dots. The run windows of the methodology
  formulas (`src/site/methodology/diagrams/RunWindow.tsx`) are finer, one 2 px dot column per second
  of the run: the seconds a figure reads are `ink-muted` on `line-strong`, and the 3 s blocks of the
  Score take turns in `ink-muted` and `ink`, like a scale bar on a map. The runner page keeps its
  square block meters (`BlockMeter`, the `meter-blocks` utility of `src/styles/meters.css`, which
  only `runner.css` imports): progress `accent`, Load `ink`. The measured page does not follow the
  look of the site.
- **Reference bars** (`src/site/ui/ReferenceBarRow.tsx`): a count next to the count it should be.
  `ReferenceBarList` is the grid and `ReferenceBarRow` one row: the label, a `DotReferenceBar` in
  `accent`, then `actual / reference` in `ink-muted` (the row prints it, `countsOverReferenceText`)
  and the change, which the caller styles. Every row of a list shares one scale (the largest value
  or reference shown), so ticks compare across rows. The methodology recompute figure
  (`RecomputeBars`) uses the list; the value rows of Recomputes per board event draw the same bar in
  the slot color on their own fixed-width grid, recomputes per board event on one scale for the
  whole pass. The methodology's change text comes from `changeFromReferenceText`
  (`src/site/format/referenceChange.ts`); Recomputes per board event prints its own through
  `changeSummaryOf` (one figure, a range or an arrow line per row).
- **Readouts**: dense `label value` rows on a `rounded-xs` `plate` with a `line` hairline, labels
  `ink-muted`,
  values right-aligned. Tables follow `column -t` (Console chrome above): headers `ink-muted`
  over per-column `line-strong` rules, no row rules, no zebra fills. Fact and record lists do the
  same (`KeyFacts`, the pass record, the Run page dataset summary, the scenario event lists, the
  recompute notes and derived-value lists in Recomputes): spacing parts the rows, and a list with a
  header takes one `line-strong` rule under it.
- **Keys and trees**: key: value blocks (readouts, the About the data facts) end each key with an
  `aria-hidden` colon, outside headings and labels. Package, tool and file lists are `tree`
  output: `TreeList` and `TreeBranch` (`src/site/sections/TreeList.tsx`) draw the elbows from
  `line-strong` borders (`aria-hidden`, no glyphs), the last branch without its continuation
  line; the branch root is the title above.

Hooks: `useScrubGesture`, `useMediaQuery` (`desktopPointer` gates the Run page runs),
`useIsNearViewport`; `rovingGrid` is a helper module (`stepInGrid`, `isGridKey`), and `clampIndex`
keeps a picked index inside a list. Charts go through `ChartFigure` (it draws its own box) or
`MetricCharts`, which sets its charts two to a row from 48 rem, none full width, and below that
shows one at a time behind tabs. Key metrics holds one chart per Score factor: four plot the value
the Score judges, while load and UI latency, which the Score judges per block, show each run's end
load and p95. Retained heap, which no factor reads, is the Memory section: the medians at every app
scale and KB per component fitted through them, at the CPU slowdown picked. Methodology prose uses
`MethodSection`, `SubSection`, `Prose`, `Formula`, `Callout` and `More` from
`src/site/methodology/prose.tsx`; a worked example or a window under a formula, in the same box, is
a `FormulaLine` (`text-xs` `ink-muted`), and a time window of the run is a `RunWindow`, the whole
schedule as a strip of dots with the dots of the window filled, before its span ("25–30 s"); a title
followed by a rule takes `TitleRule` (`src/site/ui/TitleRule.tsx`). The runner page cannot import
`src/site`: it mirrors the panel, the block meter, the checkbox and the buttons with `RunPanel`,
`BlockMeter`, `highlightCheckboxLook` (`src/runner/runChoiceLooks.ts`, a copy of `checkboxLook()`)
and `src/runner/runButtonLooks.ts`. `RunPanel` (`src/runner/RunPanel.tsx`) mirrors the `frame` look
only, with no tints: `tone` (`src/runner/runPanelFrames.ts`) is `neutral` (default: a `line-strong`
frame, a muted mark; a passed or not pinned Count check too, the label alone in `warn` when not
pinned) or `bad` (frame and mark in `bad`, for a failed Count check, a failure and the Run failed
summary). Its `h2` titles are the same bold uppercase letter-spaced `ink` labels as a section title,
its `h1` (the manual header) bold `text-xl sm:text-2xl` `ink`; its actions are muted `text-xs`.

## Interaction

- No floating tooltips. Values show in a fixed-height readout under or beside the visualization,
  or under each group of a dot column chart.
- A point is picked by tap or horizontal drag (`touch-action: pan-y`, so the page still scrolls)
  and by the arrow keys; `useScrubGesture` and `rovingGrid` implement both. A Key metrics chart
  picks its app scale by a click, a drag, a tap or the arrow keys (`indexAfterKey`), never on hover:
  its columns are narrow, and the colors would flicker under the pointer. A tap picks when the
  finger lifts, so a swipe that scrolls the page changes nothing. The gap between two groups belongs
  half to each (`pointAt`), and axis labels, values and names pick nothing. Where the list shows, the
  scale switch over it picks too.
- Long explanations live in `<details>` (`Disclosure`, `HowToRead`, `More`); a hint is never only
  a `title` attribute.
- Tap targets are at least 24 × 24 px, toolbar controls 44 px tall; focus shows the `focus` ring.
  Exception: a heatmap block strip is one target (a tap or drag anywhere picks the block under the
  pointer, arrow keys step), so its blocks may be narrower than 24 px on desktop.
- One library filter for the whole site: `/methodology/` hides hidden libraries in the diagrams,
  legends and pickers it builds from the pass (`useShownPass`); explanatory diagrams and prose stay.
- A Key metrics chart opens with its axis note ("log scale · lower is better ↓", with no unit: every
  tick and value prints its own; Main-thread load adds `room ×n ≈ 100% ÷ line`). A table has no
  axis, so the note of the Table view names the two lines of a cell, as the head of the readout does
  ("median · runs · lower is better ↓"). Chart readouts print `Label: value range` rows like
  `column -t`; from a 24 rem readout the range has its own column, below that it sits under the
  value. The readout is what `aria-describedby` of the plot reads out, so it takes no `aria-label`,
  which would replace its text. A readout is a polite live region for picks made on its own chart;
  when the picked scale moves for any other reason (a default scale that changes) it updates with
  `aria-live="off"` (`ChartFigure`).
- Key metrics charts show measured values only, with no view switch. Old `/#scaling` links land on
  `#key-metrics` (`movedSectionIds` in `sectionNavigation.ts`). The Table button (`TableToggle`) is
  rarely needed, so it is a `quiet` 12 px `ink-muted` word at the right of the box title, without a
  frame; it keeps the 32 px target, and the select fill while the table is open.
- Headroom bands live on the Key metrics "Main-thread load" chart and, as dotted lines through the
  load strips, in the User scaling "Main-thread load" block, not in a section of their own. A
  chart look's `limitLines` (`src/site/charts/chartTypes.ts`) draws each limit as a dotted line
  across the plot (Dot columns above). The limits are `headroomLoadLimits` (33, 50, 80, 95%), and
  each label prints the load and the room left under its line: "33% ×3", "50% ×2", "80% ×1.25" and
  "95% ×1" (`headroomLimitLines` in `src/site/sections/metricCharts/headroomLines.ts`, from
  `roomRatioText` in `src/site/data/headroomBands.ts`, which the methodology band list shares);
  the axis note gives the rule behind ×n (`RoomRule`). The lines are references, not judgments, so
  they take no heat color. They read load alone: when a shown library lost events below 95% load, a
  note under the chart names it, since it has no room there whatever headroom line its column stays
  under (`lostEventsRoomNote`). The chart description and the Table view add the limits' summary
  sentence, and the how-to-read works out the ×3 line, no room from 95% or with lost events, and
  that room ×3 is not a slower-device prediction (`headroomLineReading`, `headroomLinesLimit`).

## The board (`src/kit/views`)

The board is the app under test, a consumer product: the system sans `font-board` (on `BoardFrame`
only; `font-medium` and `font-semibold` are allowed here), the fixed `board-*` palette, pills and
soft rounded cards. Nothing in `src/site` or `src/runner` uses a `board-*` token, and the board uses
no site token.

- **Tokens**: `board-bg` (the frame), `board-panel` (white panels and pills), `board-card` (cards,
  off chips, the app footer), `board-ink` and `board-ink-dim` (text and labels), `board-rule` and
  `board-rule-strong` (panel borders and rules), `board-brand`, `board-on-brand` and
  `board-brand-soft` (the violet brand: on filter chips, the badge count, the selected card,
  rank circles), `board-available`, `board-away` and `board-offline` (presence dots), and
  `board-flash-commit` and `board-flash-wasted`: the render flashes `src/kit/highlight.ts` draws
  as a 2 px inset ring for 450 ms, green for a commit and red for a wasted render.
- **Recipes**: the root (`BoardFrame`) is exactly 980 px wide (`boardWidthPx`),
  `rounded-2xl border-board-rule bg-board-bg p-3 text-xs`, at most 744 px tall, and keeps
  `[overflow-anchor:none]`; it is 656 px tall, so it fits the Run page frame (674 px at an 800 px
  window). The header holds only the metric pills; the badge and the clock sit at the right end
  of the filter row. Metric tiles, presence counts and the clock are white `rounded-full` pills
  that never wrap their text (label `board-ink-dim`, value `font-semibold`), so the board keeps
  its height whatever the user count; the badge is a
  `board-brand-soft` pill with the count on a `board-brand` chip; the filter bar is a white
  `rounded-xl` bar of pill chips (on `board-brand`, off `board-card`); the grid, the leaderboard
  and Selected are white `rounded-2xl` panels; cards are `rounded-xl` on `board-card` with a
  transparent border, the selected card marked in the brand colors; a rank sits in a small
  `board-brand-soft` circle; the app footer is `rounded-xl bg-board-card text-board-ink-dim`.
- **Cost rules**: the board is measured, so its DOM and paint are part of the workload.
  - The same element count per card (at most 5) and per leaderboard row; no new elements per
    card or row.
  - No shadows, gradients, filters, opacity layers, transitions, animations, pseudo-elements or
    inline style writes in views.
  - Fixed heights: grid 520 px, leaderboard 156 px, Selected 124 px, unless the 744 px budget is
    rechecked; `truncate`, `tabular-nums` and the invisible Following placeholder stay.
  - Every flashed view has a `<div>` root; views have no hooks, state or effects; tracked
    components, `sceneComponents.ts` and view shapes stay as they are.
  - `AppComponentView` and its `hidden` wrapper are not styled.

## A new section

1. Add its id, title and summary to `resultsSections` and its place to `sectionOrder` in
   `src/site/results/resultsSections.ts`; the Sections menu and the hash links read them.
2. Write `src/site/sections/<name>/<Name>.tsx` taking `SectionProps`, wrapped in
   `ResultsSection` (`src/site/results/ResultsSection.tsx`: `Section`'s props without `mark`, which
   it takes from its place in `sectionOrder`), and register it at the same place in
   `deferredSections` (`src/site/results/lazySections.ts`), which the page renders in order, so its
   chunk loads near the viewport. Put no CPU switch in its actions: it reads `data` at the CPU
   slowdown picked in the toolbar.
3. Show only `visibleTechnologies`, style each through `palette.of`, put `data-tech` on library
   rows, and render `EmptyState` when the library filter leaves nothing ("No libraries shown",
   "No runs for the libraries shown").
4. Keep logic in plain `.ts` next to the component and test it there; link the methodology with
   `MethodLink`. `pnpm e2e:site` checks layout, axe, touch drags and the library filter; list the
   section id in `resultsParts` of `e2e/site/filter.e2e.ts`, so the filter check covers it.
