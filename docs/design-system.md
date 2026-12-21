# Design system

Two looks share one token file. The site (`/`, `/methodology/`, `/run/`) and the runner page chrome
are the monitor, a terminal session styled after btop and tmux: monospace, boxes drawn only by
their lines with the title set into the border, a block cursor after each page title, a status
line at the bottom, controls in brackets, a btop selection bar for the chosen item, dense readouts
and block meters.
The board in `src/kit/views` is the app under test: a light product UI with its own fixed palette
and font. A reader tells at a glance which pixels are the benchmark and which are the app being
measured. Reuse the primitives in `src/site/ui`; a section adds only what is its own.

## Tokens

- **Color home**: every color is a token on `@theme` in `src/styles/tokens.css`; the only other
  home is `src/site/palette/slots.ts`. `pnpm check:tokens` rejects raw colors, `dark:` and default
  palette classes, and wants every `light-dark()` token redeclared in the `[data-light-scope]`
  block of `src/styles/runner.css`. Name tokens by role, never by hue (`bg-green` is rejected).
- **Site and runner chrome**: `light-dark(light, dark)` values; themes switch through `color-scheme`
  (`data-theme` for a manual pick).
  - `canvas` and `surface` are one color: the page and every box share it (paper `#f4f3ee` in
    light, near-black `#0d0e0f` in dark), so a title set into a border sits on one color. Boxes
    have no fill; `surface` names what a box shows behind its content (a sticky table column, a
    ring gap) and stays equal to `canvas`.
  - `plate` is an inner fill inside a box body, never under a title: readouts, `Formula`, chart
    plot areas (white in light, one step up in dark). `chart-surface` is white in light and the
    page itself in dark, so a dark chart has no fill of its own: it is what the slot colors are
    checked against (3:1, which in light holds only on white) and the ring around chart points; a
    plot area and a chart readout take it (`plotPlateLook` in `src/site/charts/plotPlate.ts`:
    `bg-chart-surface` with a `line` hairline).
  - `surface-raised` is a step off the page (darker paper in light, lighter in dark): hover (a
    table row under the pointer included), inline `Code` and the status line band.
  - `select` and `select-ink` are btop's selection bar (`selected_bg`): a muted cyan fill (light
    `#b5dbe8`, dark `#1f4652`) under bold `select-ink` text (12.6:1 in light, 8.6:1 in dark). It
    marks the one chosen item (States below) and `::selection`, and stays apart from `canvas`,
    `surface-raised`, `accent-soft` and every heat stop. Tints and `ink-muted` can drop under
    4.5:1 on it, so every text on the bar takes `select-ink`.
  - `ink` and `ink-muted` (text, labels), `line` (hairlines, plate borders, meter tracks, heat
    track rows), `line-strong` (neutral box frames, the column rules of tables, the chart grid,
    the top bar, toolbar and status line rules, idle toggle brackets), `accent` (links, the
    progress meters of the Run page queue and the runner page), `focus` (outlines), `ok`, `warn`,
    `bad` (status text), `hatch` (no data), `scrim` (the `Sheet` backdrop).
- **Top bar**: the site header is a dark scope (`scheme-dark bg-canvas text-ink`, a `line-strong`
  rule below): every token inside it resolves to its dark value in both themes, so the bar is
  near-black on the paper page and, in dark, the page color above a rule. It holds the brand link,
  the page tabs and the theme switch, and no shell prompt. Tab digits show in their
  tints; the current tab takes the selection bar (`bg-select`, bold `select-ink`) like every other
  chosen item. The manual runner page opens with the same band around its header `RunPanel`. The
  `theme-color` metas (`scripts/vite-theme-boot.ts`) take the dark `canvas` in both themes, so
  mobile browser chrome matches the bar; the runner page's measured modes have no band and keep the
  light `canvas`.
- **Tints**: `tint-1` to `tint-4` (green, olive, violet, red), at least 5:1 on `surface` and
  `surface-raised` (more on `plate`), so they may color marks and numbers. `frame-1` to `frame-4`
  are the box borders, the tint mixed 70% toward the canvas. Tints are wayfinding only: they tell
  which section a frame, digit, tab or diagram accent belongs to, and never judge a value. A red
  frame is not a warning and an olive one is not heat 2; a judgment takes the heat scale or `ok`,
  `warn`, `bad` (the runner page's Count check frame is `ok` or `bad`, never a tint). A tint never
  colors a chart series or a library mark, which keep their palette slot, nor a meter (Meters
  below).
- **Board**: `board-*` tokens are single fixed values, the same in every theme and mode. Only
  `src/kit/views` and `src/kit/highlight.ts` use them; site and runner chrome code never does, and
  the board uses no site token (see "The board" below). The board uses only `board-*` tokens, so the
  light scope `src/runner/BoardScaler.tsx` puts around it keeps only `color-scheme: light` (a light
  grid scrollbar on a dark runner page) and the redeclarations the token check requires.
- **Library identity**: a palette slot is a color, taken from `label` and `paletteSlot` of
  `meta.ts` through `technologyStyle`. Every library is drawn with the same mark, an 8 px filled
  square in its slot color (a btop block cell): `Marker` alone, `SeriesKey` (a 2 px line with the
  square on it, in legends and chips) and `LibraryName` (the square before the label), all in
  `src/site/palette/Marker.tsx` and `src/site/palette/LibraryName.tsx`. Every chart series uses one
  point style, chart.js `rect`, with a 1 px `chart-surface` ring, and every line is solid: series
  differ by color only, never by shape or dash. In light every slot reaches 3:1 only on white
  (`plate`, `chart-surface`), not on the paper page or `surface-raised`; a key on the page is
  always next to its name, which carries the identity (axe checks the name, not the square).
- **Heat scale**: `heat-0` to `heat-4` are a terminal's saturated hues in the spirit of btop's
  `cpu_start` to `cpu_end`, the same hues in both themes (the dark set a little lighter, so it
  glows on near-black): 0 fine is a clean green, then lime, amber, orange, and 4 worst is red.
  Every stop carries the same near-black `on-heat-*` text at 4.9:1 or more (the red is the
  lowest), and the worst stop reaches 3:1 on `chart-surface`. The order reads from the hue walk,
  the printed number and the bar height together; lightness is not monotone: lime is the lightest
  stop and each stop after it is darker. Green and red differ by at least 0.13 OKLab L, lime and
  amber by at least 0.05 (amber is `heat-2`, moved off yellow for this), so the two stay apart for
  deutan and protan readers. A value is drawn in whole stops (`heatVar`, `heatStopOf`): a
  severity takes the stop of its printed value, so a bar and the chip under it agree. A number on
  a heat color uses its `on-heat-*` text (`heatChipFor`, `heatChipAt`): a severity prints in
  `SeverityChip`, a Score in `ScoreChip`. Continuous ramps run only along a severity axis and
  never carry text: `heatGradient` (the methodology factor chips) and `trackGradient` in
  `src/site/methodology/diagrams/severityScale.ts` (the severity explorer and gauge tracks).
  `palette.test.ts` checks contrast, color-blind distance and the tints.
- **Heat bars**: a severity as a btop graph bar, from `src/site/palette/heat.ts`. Rows 3 px tall on
  a 4 px pitch, drawn by a `repeating-linear-gradient` (no glyphs), sit over a track of `line`
  rows (`heatTrackStyle`) with a `line-strong` baseline. `heatBarStyle(severity, rowCount)` lights
  1 + round(severity / 4 × (rowCount − 1)) rows in the stop color, so 0 still shows a floor row
  and 4 fills the track. Heatmap blocks (`src/site/sections/heatmap/BlockStrip.tsx`) are `h-10`
  buttons, 10 rows, each face inset 1 px so the columns read apart; the selected block takes
  `ring-2 ring-ink` with a `canvas` offset, hover a `line-strong` ring, never a lit track. The bar
  fills the block's width; main-thread load is read in the block readout, not drawn. `HeatScaleKey`
  ("fine 0 1 2 3 4 worst", the At a glance key and the heatmap legend) prints each stop as a
  numbered chip in its color; `ScoreWalkthrough` puts a bar over each block. A cell with no
  reading is hatched; a timed-out cell is a solid `heat-4` block with the clock icon. The heatmap
  legend lists "No reading" and "Timed out" only when a cell on screen shows them (`legendNeedsOf`).
- **Factor squares**: every measured heatmap cell shows `FactorPips`, six 10 px squares in the
  shown factor order, after its `ScoreChip` on wide screens and on their own line under the
  strip on phones. A square takes the heat color of that factor's Score alone at that scale (the
  radar axis, per scale: `factorPipsOf`). A factor with no reading in any block (event time when
  not every event of the first seconds was delivered, filter & sort when no change was) is a
  `line-strong` outline hatched in `ink-muted` at a 4 px pitch (`hatched` with `--hatch-color`
  and `--hatch-pitch`); a factor off in Color by, or read but not scored, is the empty outline.
  The legend's second line keys the order with the factor symbols and names the hatched and
  empty squares only when a cell shows them. Screen readers get one sentence per cell ("by
  factor: event time not timed, main-thread load 1.2, …"). The cell's last line wraps, so the share
  of lost events drops to its own line, right-aligned, when the cell is narrow.
- **Heat chips**: every number or label on a heat color is one look, a square cell with bold
  `on-heat-*` text and no ring or border: `SeverityChip` and `ScoreChip`
  (`src/site/palette/SeverityChip.tsx`, `src/site/palette/ScoreChip.tsx`), and the methodology
  anchor table and headroom bands (`AnchorTable.tsx`, `HeadroomBands.tsx` in
  `src/site/methodology/diagrams`). An empty chip is an outlined square (`ring-line-strong`).
- **Heat numbers**: where chips would crowd, a heat value prints as bold text in square brackets,
  number and brackets in its `heat-ink-*` color, with no chip (the brackets are `aria-hidden`): the per-cell Score of the heatmap (`ScoreText` in
  `src/site/palette/ScoreText.tsx`, `heatInkFor` in `heat.ts`), next to the factor squares and the
  share of lost events, while the row Score keeps its `ScoreChip`. `heat-ink-*` is the heat stop itself in
  dark and a darker shade of it in light, each at 4.8:1 or more on `canvas`; a missing Score
  prints a muted "[–]".
- **Factor radar**: the Factor profile section (`src/site/sections/factorProfile`) draws one
  hexagon per library in inline SVG, not Chart.js. Each axis is a Score factor, clockwise from the top
  in the shown factor order, and its value the library's Score counted with that factor
  alone. The geometry is inverted: Score 0 reaches the outer ring and 4 sits at the center, so the
  fuller the hexagon, the better. Rings for 3, 2 and 1 and the spokes are `line`, the outer ring
  (0) is `line-strong`, all on a `plotPlateLook` plate; the shape is the slot color, a fill at 0.18
  opacity under a 1.5 px non-scaling stroke, with the chart point at each vertex (a 6 px slot cell
  in a 1 px `chart-surface` ring). Each tip prints the factor symbol in `ink` over a `ScoreChip`,
  on one line, in a gutter sized from the longest side symbol, so no label meets another or the
  plate edge from 360 px up; a key of the six symbols and names sits above the grid. A factor with no Score leaves a gap in
  the shape and a "–" chip, never a 0. A Score over fewer scales than the scenario has draws a
  hollow point (an 8 px square with a 2 px slot border), and a line under the plate, after the same
  hollow square in `ink`, names it with the At a glance note ("2 of 4 scales: event time and filter
  & sort"); the tips have no room for that note at 360 and 640 px. A library with a timed-out cell keeps 4 on every axis there and gets a line under the
  plate with `TimedOutIcon` ("every run timed out at scale 4"). Those lines are `aria-hidden`: the
  radar is one `role="img"` named with the six values, each coverage note in brackets and the
  timed-out scales. Its box title is the `LibraryName` with the overall `ScoreChip` in the border;
  that Score follows Color by (`useScoreFactors`, `scoreboardFor`) like At a glance and the
  heatmap, while the axes stay one factor each, and its own coverage is read out after the chip.
- **Result blocks** (`src/site/sections/blocks`): the grammar Memory, Recomputes, Internals and
  User scaling share: exact numbers, with the picture carrying the comparison, read like the
  methodology recompute figure. Every block shows every measured app scale (in User scaling, every
  user count) at once, with no scale switch. A block is a neutral box, `ResultsBlock`: a `Panel`
  section with an `h3` title and a one-sentence lead. Recomputes and Internals put one muted
  `text-xs` run conditions line under their section lead (`RunConditions`,
  `conditionsAcrossScales`: the build, what each app scale adds, each environment note with the
  library and scales it covers).
  - **Little text**: the picture says it, so there are no takeaway sentences. A block lead is one
    short sentence (what is measured, with `MethodLink`s to the reference count or the details
    run it reads);
    everything else a reader needs to read the picture is a `Legend` (`Legend.tsx`: an
    `aria-label="Key"` list of `LegendItem`s, each a mark (swatch, glyph or bold sample) and two
    or three words, `text-xs` `ink-muted`, wrapping between items, and inside an item only when
    it is wider than the line; `tableOnlyLook` and
    `cardsOnlyLook` keep an item to one layout). Explanations live in the collapsed How to read.
    Notes under a block only say what is missing, excluded, loose or off the axis, in one short
    line each.
  - **Quiet normal state**: the expected state is silent or a muted mark, so the eye lands on the
    few problems. A value that matches the reference prints a muted `=`, a zero extra a muted `0`,
    a wait under `noticeableDelayMs` no verdict at all, and a check that passed a muted line with
    a muted check icon. Bold and the `ok`, `warn`, `bad` colors are for deviations only: a ratio
    or a difference in recomputes, fewer recomputes than the reference, stalled, fell behind, a
    failed check, a missing reading. Legends and lost-event lines are muted.
  - **One grid** (`ScaleTable`): from `lg` (64 rem) Feature events, Longest wait and Memory are
    each a fixed-layout `DataTable` as wide as the block (`max(100%, …)`): the row header 10 rem
    unless the block sets `nameWidthRem` to `wideNameColumnRem`, 15 rem (Memory, where the column
    also holds the figure, and both User scaling blocks, so their user-count columns line up and the
    load verdict keeps one line), and the "Scale N" columns sharing the rest, at least 8 rem each,
    so bars and strips take the room there is; more scales than fit scroll in the table lane. There
    is no column after the scales: a figure across scales sits in the row header, so Feature events
    and Longest wait, both at 10 rem, line up. With one app scale the Scale column takes the free
    width up to 28 rem. The row header cell wraps, so it can hold a second line (the Longest wait
    verdict) or, in Memory, the figure, its bar, the steps and the verdict, in Event time the growth
    and its bar; its header may be a node (Memory: "Library" and "per component", Event time:
    "Library" and "growth" over the user span). Bars and formats come from the whole pass, never
    from the shown rows, so the library filter changes neither a digit nor a bar length. Each
    how-to-read names what the table shows and what the cards show, and drops its cross-scale
    sentences when the scenario has one scale.
  - **Cards** (`ScaleCards`): below `lg`, where four scale columns do not fit, the same rows are
    cards, one column below `sm` and two from `sm`, parted by spacing with no rule: the name, an
    optional headline (a figure, a problem verdict; it wraps under the name when long),
    an optional visual at full width, then the per-scale values as one `ArrowLine` ("17.6 → 31.0 →
    44.6 → 57.9 MB", the unit once when shared, wrapping only after an arrow, an `sr-only`
    sentence per scale). Every row and card names its library in `data-tech` (`rowTechnology`).
    Both layouts are in the DOM, one `display: none`.
  - **Lost events**: a hollow 8 px square, a 2 px border with a transparent inside (the radar's
    hollow point), marks a run that lost events. `LostKeyMark` is the legend mark; `LostKey` prints
    it before a muted line in the slot color on a Recomputes per board event card, where it names
    the scales once ("lost events at scales 2–4") instead of marking every value. When every
    library of the pass lost events at every scale (`isLostEverywhere`, over the measured runs, so
    the library filter never changes it), one `LostKey` line under the legend says so ("lost events
    in every library at every scale") and the cards and the legend carry no lost mark. On a wait
    strip the hollow mark is the strip's point, filled with `surface` so the strip's lines do not
    show through it.
- **Recomputes** (`src/site/sections/recomputes`): after Memory and before Internals on the page.
  It follows the CPU switch. Under a one-sentence section lead and the run conditions line sits one
  `ResultsBlock`, Recomputes per board event. `Recomputes` builds the details runs of every scale
  (`detailsByScale`, shown and measured).
- Recomputes per board event (`RecomputesPerBoardEvent.tsx`, `recomputesText.ts`): no table and
  no disclosure; one library card per row at every width, each derived value shown at once, cards
  split by a `line` rule (`divide-y`, 20 px above and below) so a short card never merges with its
  neighbor. A card is an `li` with `data-tech`. Its summary: the `LibraryName` and the extra
  recomputes per board event pooled over the row's runs at every scale
  (`pooledExtraPerBoardEvent`, bold, a muted `0` when there is none, bold `warn` when negative; a
  value that would print as ±0.00 gains digits), a slot-colored `Meter` of that figure on the
  largest one of the pass, then the change, recomputes ÷ reference. `changeSummaryOf` prints the
  change of a row (a card's total or one value) by one rule, with one ratio format for the pass: a
  muted `=` (spoken "equal to the reference") when the recomputes equal the reference, a bold
  ratio when more, bold `warn` when fewer. A row whose every change is under `smallChangeBelow`
  (1%) of its reference prints in recomputes instead ("+25 recomputes", spoken "25 recomputes more
  than the reference"); in a row with a bigger change at some scale, a change whose ratio would
  print as ×1.00 prints in recomputes and the rest as ratios, so no ratio gains digits ("×1.13 →
  ×1.06 → +3 recomputes → +2 recomputes"). Rows collapse by verdict, not by identical counts, over
  the scales that have a run: when every run prints the same change the card says it once, "×2.82
  at every scale" ("in every run" when a scale has no run, which a note under the cards names),
  followed by the counts `actual / reference` in `ink-muted` only when those repeat too; when the
  runs differ but stay on one side of the reference within `steadySpreadBelow` (×1.1 from the
  lowest to the highest, in recomputes as in ratios), one range ("×2.70–×2.87 across scales", "+20
  to +21 recomputes"); otherwise an `ArrowLine` reads the changes from the first scale to the last
  ("×2.28 → ×1.41 → = → =", `–` for no run, "+25 → +22 → +17 → +11 recomputes" with the unit once
  when every change is in recomputes, an `sr-only` sentence per scale). A run that lost events
  shrinks its recomputes and reference count together, so a lost row whose ratio holds still
  collapses; its lost scales are said once, on a `LostKey` line in the slot color. A library whose
  seven values all match the reference wherever it ran draws no bar: its name and a muted `0`,
  then one muted line, "= in every value at every scale". Otherwise the values that differ from
  the reference follow, the most extra recomputes per board event first, each read like the
  methodology recompute figure: the label, a `ReferenceMeter` (`h-2.5`, the slot color, the `ink`
  tick at the reference) of the recomputes per delivered board event in the run at the first scale
  with a run (`valueBarOf`), with the tick at the reference per board event, so a run that lost
  events draws as long as one that did not and the bars compare across cards; then
  `actual / reference` in `ink-muted` when the counts repeat at every scale, the change when it
  prints once or as a range (with an `sr-only` "at every scale" or "across scales"), and the
  value's own extra recomputes per board event, which add up to the card's figure. A change that
  differs more by scale prints as an arrow line under the bar instead. Every value bar of the pass
  shares one scale, the largest recomputes or reference count per board event of the runs drawn
  (`largestBarOf`), so a bar keeps its length under the library filter. The columns have fixed
  widths in `ch` (the longest label, and `valueColumnsOf`: the longest repeated counts, change or
  range and extra texts of the pass), so every bar of every card starts and ends at the same x and
  the counts, the change and the extra each line up; a scenario where no value repeats its counts
  drops the counts column. The value list is a `@container`: from 35 rem one row, label · bar ·
  counts · change · extra; below it the label, the change or range (`text-xs`) and the extra on
  one row (the label of an arrow row runs over the empty change cell, a long one wraps beside a
  range), then the bar, with the counts (`text-xs`) beside it when the pass has a counts column
  and alone at full width when it has none, so every value bar of the pass keeps one track at
  every width; an arrow line comes last. The values that match the reference share one muted line,
  "= Visible stats, Presence counts and Total score", with an `sr-only` "Equal to the reference at
  every scale". Under the summary sit the library's recompute notes (after the values below `lg`;
  `recomputeNoteOf` in `recomputeNote.ts`, drawn by `RecomputeNotes`, each one short line: the
  breakdown "Worked out at 400 users, CPU ×1: ×2.82 = 1 + 0.27 + 0.87 + 0.68" with its stacked bar
  and a legend of short cause names, the upper bound "with `select` per query, about ×1.37", and
  the closed-leaderboard guards, "4,145 of the 4,170 extra recomputes are O(1) guards at every
  scale", or their share when it differs by scale, both ends with the same digits, "98.1–99.4% …
  at every scale"); what those notes rest on (the legacy pass counting each guard as a recompute,
  breakdowns worked out from the port source) is in the how-to-read, only when a shown card has
  such a note. The missing-run notes (`missingRunNotes`: "has no runs at scale 3" apart from
  "saved no details run at scale 3"), the value-bar scale of a library without a run at the first
  scale and "How each port memoizes" (`MemoizationLink`) sit once under the cards. From `lg` a
  card is two columns, the summary and its notes (20 rem, 24 rem from `xl`) beside the values, so
  the cards stack in one column and their bars line up; below `lg` the values follow the summary,
  the card capped at 42 rem. The legend: `+n` "extra recomputes per board event", `×n` "recomputes
  ÷ reference" (when counts show, `a / b` "recomputes / reference count" first and `×n` "a ÷ b",
  so the legend keeps one line at `xl`), a small reference meter "recomputes at scale 1, tick at
  reference count" (the first scale of the scenario, "recomputes, tick at reference count" with
  one scale; when a card has values off the reference), `=` "no extra recompute", and the hollow
  mark when a run lost events.
- **Internals** (`src/site/sections/internals`): three neutral boxes (Feature events, Longest
  wait, Checks) under a one-sentence section lead and the run conditions line. It
  follows the CPU switch. `Internals` builds the per-scale statistics (`buildStatsByScale`) and the
  details runs of every scale (`detailsByScale`, shown and measured) once.
  - Feature events (`FeatureEvents.tsx`, `featureEvents.ts`): the feature event time, the time of
    one feature event (a feature counter changing, a feature request starting or finishing: state
    in the same store that the board does not show), next to the library's own Event time, the
    time of one board event, both medians of the counted runs at each scale (`statsByScale`), the
    Event time being the one of Key metrics. Each cell is two lines: the feature value at the right
    in `text-sm` after a 2 px gray tick (`ColorTick`), the board value in `text-xs` `ink-muted` at
    the left after a tick in the slot color, both with the unit (a feature reading first in the
    DOM, `flex-row-reverse`, wrapping the board value under it when the column is narrow; `sr-only`
    "feature event time:" and "event time:"), then a pair of `h-1.5` bars 2 px apart at the full
    cell width, the slot-colored board bar over the gray feature bar (`ink-muted` fill on a
    transparent track), in the order of the values. Every bar of the block shares one scale, the
    largest median of the pass at any scale (`largestEventMs`), with no reference tick; a non-zero
    median draws at least one cell (`showsAnyValue`), so a short bar never reads as an empty one.
    Each scale column prints through `featureEventsColumn`, the Event time column of Key metrics at
    that scale with the feature medians added, so a value prints the digits of Key metrics. Cards:
    two arrow lines, each after a 2 px tick, gray for features and the slot color for the board. A
    missing median is "no reading"; a cell with neither reading prints it once over one hatched
    bar the height of the pair. The legend: the gray tick "feature event time", "library color:
    event time", the scales on cards, "ms · lower is better". Notes: runs ×2 (`looseSpreadFrom`)
    or more apart in feature event time per scale with their ranges, missing readings and missing
    runs with their scales. Not rendered when no cell of the pass has a feature reading.
  - Longest wait (`LongestWait.tsx`, `longestWait.ts`): the longest time an event waited between
    its planned time and its delivery, from one run per library and scale (the details run). Each
    cell is one line: a log strip 1 ms to 100 s (`waitAxis`, the same at every scale and CPU
    slowdown) with a `line` baseline, dotted `line-strong` decade lines and a dashed `ink-muted`
    line at `noticeableDelayMs`, the 8 px slot mark filled with a `surface` ring when the run
    delivered every event and hollow when it lost events, clamped at the axis ends; then the value
    through one pass column (`longestWaitColumn`) in a fixed `ch` width (the longest wait text of
    the pass), bold `warn` for a stalled run (every event delivered but one waited
    `noticeableDelayMs` or more) and bold `bad` for one that fell behind (lost events). A verdict
    names problems only, once per row, under the library name in the row header (`text-xs`):
    "stalled at 1, fell behind at 2–4" (`problemRunsOf`, grouped by status, `compactScaleText` with
    an `sr-only` "scale"), or the bare verdict when it holds at every scale; a row with every wait
    under 100 ms has none, which the legend says ("no verdict: under 100 ms", only when such a row
    is shown). When every library of the pass has the same verdict at every scale (`sharedProblemOf`
    over the measured runs, so the library filter never changes it), it is said once above the table
    ("fell behind in every library at every scale") and the rows carry none. Cards: the verdict as
    the headline in the same looks, then the strip with the row's longest wait at any scale and the
    waits as an arrow line, problem values in their status look, on one wrapping line. The legend:
    the dashed line "100 ms, noticeable", the dotted lines "10 ms, 1 s, 10 s", the hollow mark when
    a run lost events, "log scale · lower is better". Every "100 ms" and axis text prints from those
    constants; a note names a wait beyond the axis.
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
  whose every run timed out stays). No CPU switch and no charts: under the section lead a muted
  conditions line (at 400 users these are the runs Key metrics shows at scale 1, CPU ×1, and the
  Score reads no other user count), one muted note per visible library with no runs at a user count
  (said once for the section; a library with none leaves every block) and one per visible library
  whose every run timed out (it leaves the time block), then two neutral
  `ResultsBlock`s titled with their factor term (`FactorTerm`: %<sub>load</sub> Main-thread load,
  t<sub>event</sub> Event time, the names of the Key metrics charts they extend), whose
  `ScaleTable` columns are user counts ("1,600 users", `columnHeader`) and whose `ArrowLine`s speak
  "at 1,600 users" (`pointText`). Every format, axis, `ch` width and shared verdict comes from the
  whole sweep, so the library filter changes neither a digit nor a bar.
  - Main-thread load (`LoadByUsers.tsx`, `loadByUsers.ts`), the main signal: each cell is the
    median end load of the counted runs on a linear 0–100% strip (`StripTrack`, shared with Longest
    wait) with dotted headroom lines at `headroomLoadLimits` (33, 50, 80, 95%), the slot mark hollow
    when the median of the counted runs lost events, then the value in a fixed `ch` width
    (`loadValueCh`, the longest text of the pass; `loadBlockOf` takes it, the columns and the shared
    verdict from every library). The status is `roomStatusOf` on the headroom cell: plain with room
    left (up to 80%), bold `warn` "almost no room" under 95%, bold `bad` "no room" from 95%, "fell
    behind" when the median of the counted runs lost events and "timed out" when no run finished.
    Only under a deviating cell a second `text-xs` line names the share lost in bold `bad` ("5%
    lost") and a UI latency p95 of `noticeableDelayMs` or more in bold `warn` ("p95 4,486 ms"). The
    verdict sits under the name as in Longest wait ("fell behind at 1,600 users", the bare word when
    it holds at every user count with a cell) and is said once above the table when every library of
    the pass shares it. A note names each cell whose runs fall on both sides of a headroom line
    (`isBandUncertain`). Cards: the verdict as the headline, the strip at the row's highest load,
    the loads as an arrow line (a user count with no run reads "no run" as in the table, through the
    part's own `missingText`), then one line per deviating user count.
  - Event time (`EventTimeByUsers.tsx`, `eventTimeByUsers.ts`): the board event time
    at each user count, every column through `alignedColumn` over the pass like the Event time
    column of Key metrics (so 400 users prints its scale 1 digits), bars on the largest median of
    the pass, with no number in the legend; a non-zero median draws at least one cell
    (`showsAnyValue`). The growth, the time at the last user count ÷ the time at the first,
    through one `ratioFormatter`, sits in the name column as in Heap per component: the header
    reads "Library" and "growth" over the user span, the cell the name with the growth on its
    right, then its bar from 0 to the ratio of the user counts (×16), bold `warn` only when a time
    grows faster than the users. Cards: the growth as the headline and
    bar, the times as an arrow line.
- **Memory** (`src/site/sections/memory`): the retained heap after mount in one `ResultsBlock`,
  "Heap per component", after User scaling and before Recomputes. It follows the CPU switch
  (`cpuControl`, labels from `data.scenario.cpuSlowdown` through `cpuText`, which keeps "CPU ×4" on
  one line) and reads the scenario shown (`buildStatsByScale`); other slowdowns load through
  `useScenarioList` only for the How to read comparison and the uneven-growth note, silently while
  loading or on error. Under the section lead a muted conditions line gives the users on the board,
  the CPU, what each app scale adds (`scaleStepAdds`) and that no Score factor reads the heap. The
  shared one grid: from `lg` a `ScaleTable` whose first column, 15 rem (`nameWidthRem`), shows
  the difference between the libraries and reads like a card. Its header puts "Library" at the start
  and "per component" over a muted "fit over scales 1–4" at the end. Each cell gives the name with
  the figure at the end of its line (the least-squares slope of the medians over the scales × 1024 ÷
  the components a scale adds, `getAppSize`; plain, bold `warn` with a true minus only when
  negative), the figure's bar on the largest figure of the pass, on the same line as the Scale
  columns' bars, then, with three or more medians, the steps, each scale step's KB per component,
  normalized over a gap, and under them "uneven growth" in bold `warn` (warn marks a deviation from
  the line, not a fault). A step is off the line when it misses slope × Δscale by more than
  `heapTolerance.minMb`, `heapTolerance.percentOfLargest`% of that and the two cells' run spreads
  together; a steady row prints one muted range ("steps 10.5–10.7 KB", "every step 10.2 KB"), an
  uneven row an `ArrowLine` with the off steps in bold `warn`. The Scale columns after it are the
  slices: the median plus a slot-colored `ShareBar` on the largest median of the pass, one axis for
  every column, and only under a deviating cell bold `warn` lines "n runs left out" or "runs a–b MB"
  when its kept readings are `heapTolerance.minMb` or more apart. With one app scale there is no
  figure, so the first column is the name only. The legend names the KB bars before the MB bars.
  Cards below `lg`: the name, the figure and its bar, the medians as an arrow line, the steps, the
  verdict, the deviation lines; with one scale the median and the MB bar. The fitted intercept is
  never printed per row: the How to read gives the range of the lines that grow evenly (a positive
  slope, no off step) as fitted, not measured. All print through `withoutFloatNoise` (12 significant
  digits), so .x5 fits round the same way and a median prints the same digits in the table and on a
  card; "at most" bounds round up. Notes say what is missing (one scale, one median, a figure over
  some scales, no reading, no runs), excluded (`heapExclusionNote`), a negative figure, and whether
  an uneven library is uneven at the other slowdowns too; with no heap reading at all only
  `heapUnmeasuredNote`. The How to read covers the reading and exclusion rule, the fit and what it
  spreads, the bound on what all libraries share (the lowest figure), the steps rule, the intercept
  range and the limit past the last scale, the CPU comparison (figures refitted over the app scales
  both slowdowns share), and the bars.

- **Factor order**: the site always lists the six factors in one order, from building the
  board to losing events: mount time, filter & sort, event time, UI latency, main-thread load,
  lost events (`shownFactors` and `inShownOrder` in `src/site/data/factorOrder.ts`). Color by,
  the factor squares and their key, the block readout, the formula list, the radar axes and key,
  every factor list in prose (`factorList`), the `?factors=` link, the methodology chips, pickers
  and anchor groups and the Key metrics charts (one per factor at every CPU slowdown: mount time,
  filter & sort, event time, UI latency p95, main-thread load, lost events, the first and
  third with a growth view) follow it. `scoringRules.factors` in
  `src/analysis` keeps the rule order, which breaks ties for the deciding factor of a block; the
  site never lists in it.
- **Factor symbols**: every factor has one symbol, written like a physical quantity: an italic
  letter for what is measured, upright signs (`Δ`, `%`) and an upright subscript for where. `t` is a
  time, `Δt` a delay, `%` a share: t<sub>mount</sub> mount time, t<sub>filter</sub> filter & sort,
  t<sub>event</sub> event time, Δt<sub>UI</sub> UI latency, %<sub>load</sub> main-thread load,
  %<sub>lost</sub> lost events (`factorSymbols` in `src/site/sections/heatmap/factorDetails.ts`).
  There is no other short name. `FactorSymbol` draws it, the subscript at 0.75 em lifted off the
  baseline without changing the line height; `FactorTerm` puts the full name, or the `name` it is
  given (a chart title), after it and hides the symbol from assistive technology. Where there is
  room a factor shows as a term (Color by, the factor chips and pickers in the methodology, the
  block readout, the formula list, the User scaling block titles) and a Key metrics chart title as
  the symbol before the chart's own title, where there is not as the symbol alone with the name kept
  for screen readers (`max-sm:sr-only`, `max-[25rem]:sr-only`, `sr-only`): the radar axes, the score
  walkthrough rows, the two-judgment switch below `sm` and the Key metrics tabs, which keep the
  chart title.

## Type and spacing

- `font-mono` on `body`: a system monospace stack, no package and no web font; `font-board` (system
  sans) only on the board. Monospace system fonts ship 400 and 700 only: build hierarchy with
  `font-bold`, color and size, never `font-medium` or `font-semibold`, and no `tracking-tight`.
- Sizes: page title `text-2xl sm:text-3xl font-bold`; section titles bold `text-base` and
  `sm:text-lg`, box titles `text-sm`, captions `text-xs` (all drawn by `Panel`); prose
  `text-[0.9375rem] leading-7` within `68ch`; readouts and controls `text-sm`; axis notes and
  captions `text-xs`. Titles and captions are sentence case. `tabular-nums` everywhere.
- Panels pad `p-3 sm:p-4` with `gap-3` inside; corners `rounded-md` on boxes and `rounded-sm` on
  plates (readouts, chart panes, notes, disclosures, empty states). Everything else is square:
  chips, heat cells, tabs, menu rows, selection bars, inline code and every bracketed control.
  No shadows (the `Sheet` backdrop aside), no gradients but meters, heat bars, keys, the bracket
  mask and the table column rules, and hatching, no blur, no transitions, no animation (the block
  cursor does not blink).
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

One idea, applied everywhere the chrome is drawn: the site is a terminal session. The pieces live
in `src/styles/console.css` (utilities shared by any Tailwind entry), `src/styles/site.css` (site
base rules), `src/site/shell` and `src/site/ui`.

- **Block cursor**: every page title is a `PageTitle` (`src/site/ui/PageTitle.tsx`): the `h1`
  ends in an empty `aria-hidden` span with the `block-cursor` utility (one cell, 0.6 em by
  1.05 em, `ink-muted`), static. It adds no text to the heading.
- **Status line**: a tmux-style bar at the bottom of every site page (`StatusLine` in
  `src/site/shell/StatusLine.tsx`), a `footer` in `scheme-dark bg-surface-raised`, `h-6 text-xs`:
  a prompt mark (`>_` in `accent`, `aria-hidden`), the author ("by", from `sm` up, and the name
  in bold `tint-1`) and at the right the author links (github, twitter, telegram) in a
  `nav` named Author, each at least 24 px wide. It repeats no page name: the top bar has it. Names
  and addresses live in `src/site/shell/projectLinks.ts`, which About the data also reads for
  the repository link. It is `sticky bottom-0` on results and methodology
  (`data-status-line="pinned"` adds `scroll-padding-bottom`), and in flow at the end of the Run
  page, where the run frame fills the window. It is static, so the Run page stays still during runs.
  The runner page has its own `StatusBar` (`src/runner/StatusBar.tsx`) in the same look, in manual
  mode only, sticky at the bottom: a muted bold MANUAL tag, `tech <id>` from `sm` up, the run's
  state (Done in `ok`, Failed in `bad`) and second, and a small load meter at the right from `sm`
  up. Unlike the site's line it keeps a `role="status"` part (the state and the second), not
  `aria-hidden`, because it is the only place that shows them. The panel above it is `LiveReadings`
  in the same file, titled "Readings": a full-width progress meter row and the eight readings. The
  top, embed and count modes have no bar and stay static.
- **Run window**: the Run page plays each run in a terminal window (`RunWindow` in
  `src/site/run/RunWindow.tsx`): a `scheme-dark` root with a 1 px `line-strong` outline and a
  36 px (`h-9`) `surface-raised` title bar showing the run address (truncated, the full address in
  `title`, empty between runs) and the frame size at the right. The frame area is
  `scheme-light bg-canvas`, the measured page's paper, so an empty frame does not flash dark.
  `runWindowChromePx` = 36 + 2 × 1 = 38; with the 88 px status row budget in
  `src/site/run/QueueSection.tsx` the frame is 674 px tall at an 800 px window.
- **Brackets**: controls are drawn as `[ Label ]` by the `bracket-frame` utility: one `::after`
  layer with an empty `content`, a 1 px border and a mask that keeps 0.5 rem ticks at the top and
  bottom of each side. Variables: `--bracket-color` (default `ink-muted`), `--bracket-style`
  (`solid` or `dashed`), `--bracket-tick`, `--bracket-inset`. The accessible name never contains a
  bracket. Uses: the `outline` `Button` (hover fills `surface-raised` and turns the brackets `ink`;
  the methodology metric links and the run timeline's "Measured here" links take it through
  `buttonClassName`), `Segmented` (the brackets wrap the group, the checked option is a selection
  bar inside), the single-choice chips (`ChoiceChips`, `LibraryPicker`), the methodology Sections
  button, and `toggleLook` (off: dashed `line-strong` brackets, muted text; on: solid `ink-muted`
  brackets, bold ink, no fill). Every on/off toggle shows its state with a check point, never a
  check mark: a 16 px square, hollow when off and holding an ink square when on, the same mark as
  the library filter and queue checkboxes (`checkboxLook`). Color by shows its checkbox itself; the
  library chips, being buttons, draw it with `checkPointLook`. The `solid` `Button` is the primary
  action: a selection bar in `ink` brackets, bold, a fainter bar on hover. `inline` buttons keep
  `::before` for their 36 px hit area. The runner page mirrors the bracket, with the same 0.5 rem
  ticks, in `src/runner/runButtonLooks.ts`.
- **Fill inset**: a fill never touches a bracket. The `fill-inset` utility gives the element a
  3 px transparent border with `background-clip: padding-box` and sets `--bracket-inset: -3px`, so
  the bracket sits on the outer edge and hover and selection fills stand 2 px clear of its ticks.
  Bracketed controls and `toggleLook` carry it; `Segmented` puts it on each option inside the
  group's brackets. Its border counts toward the size: heights stay 44, 32 or 24 px; segments and
  chips take 2 px less side padding, so they grow by 1 px a side, and buttons keep theirs.
- **Selection bar**: the one chosen item is a btop selection bar, `bg-select` with bold
  `select-ink` (States below), and `::selection` is `select` with `select-ink`. There is no
  inverse video: an `ink` block read as a rendering fault in both themes.
- **Tables** read like `column -t` output (`DataTable`): no box and no row rules, a header row in
  `ink-muted` underlined per column by a `line-strong` rule inset to the cell padding (a
  background gradient, so it survives the sticky first column), and a `surface-raised` row hover
  that covers the sticky first cell too (`highlightsHoveredRow`); the result-block scale tables
  turn it off, since the gray hover blends with their gray meter cells. The runner page's Count
  check tables and Run complete summary follow the same rules.
- **Prose headings**: methodology subsections (`SubSection` in `src/site/methodology/prose.tsx`)
  start with a muted `###`, which is also the permalink (`aria-label` "Link to …"); section titles
  stay in the box border with their btop digit.
- **Scrollbars**: thin everywhere on the site, `line-strong` thumbs on a `canvas` page track and
  a transparent track in inner scrollers (`src/styles/site.css`). The runner page keeps the
  browser's own, so the measured page does not change.

## Primitives (`src/site/ui`)

| Primitive                  | Use it for                                                                       |
| -------------------------- | -------------------------------------------------------------------------------- |
| `Panel`                    | every box: title in the top border, tint, mark and actions (Boxes below)         |
| `Section`                  | every page section: a `Panel` with id, h2, lead, actions, `tint` and `mark`      |
| `PageTitle`                | the page `h1` with its block cursor                                              |
| `Meter`, `meterStyle`      | block meters drawn in CSS by the `meter-blocks` utility (Meters below)           |
| `ReferenceMeterRow`        | a count against its reference: bar, 2 px reference tick, `actual / reference`    |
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

- **Boxes** (`Panel`): drawn only by their lines, like every TUI. The title sits in the top border,
  built from in-flow pieces, so it wraps at 360 px and needs no background patch. A box has no
  fill: the page, the box and the title share one background in both themes. Anything that needs
  its own fill is a `plate` inside the body (readouts, formulas, chart plot areas), never under a
  title. `RunPanel` follows the same rule. The mark (the btop hotkey digit) is an `aria-hidden`
  sibling of the title; no text comes from CSS `content`.
  - `as`: `div` (default), `section`, `figure` or `li`. A `section` or `figure` takes
    `aria-labelledby` from its title by itself; `titleId` sets the title id. Other attributes
    (`id`, `data-tech`, `role`) pass to the root.
  - `titleAs`: `heading` (default, `h2` to `h4` by `headingLevel`), `text` (a `<p>`, for boxes
    inside a diagram) or `hidden` (`aria-hidden`, when the element is already named, such as a
    `nav` or a `dl` with `aria-label`).
  - `size`: `section` (`text-base sm:text-lg`, body `p-3 sm:p-4`, the default for `h2`), `box`
    (`text-sm`, body `p-3`, the default for `h3` and `h4`) or `caption` (`text-xs`, a muted title).
    `bodyClassName` replaces the body padding.
  - `tint`: 1 to 4 (border `frame-N`, mark `tint-N`) or `neutral` (default: `line-strong`,
    `ink-muted`); `mark`: a short string such as `'3'`.
  - `actions` sit in the top border at the right; `actionHeight` names the tallest one: `main`
    (44 px, default), `compact` (32 px), `inline` (24 px) or `text` (plain text on the line).
  - Sections cycle `tint-1` to `tint-4` in page order (`panelTintAt`): results sections through
    `ResultsSection` (`resultsSectionLook` in `src/site/results/resultsSections.ts`), methodology
    sections through `MethodSection` (`sectionLookOf` in `src/site/methodology/sectionLook.ts`);
    menus and diagram accents read the same look, so a digit always matches its frame. The Run
    page fixes its two: Queue `tint-1`, This device `tint-3`. Boxes inside a section (chart
    cards, sub-blocks) are a neutral `Panel` with `headingLevel={3}`, or a plain `border-line`
    rule when small. `panelFrames` in `src/site/ui/panelTint.ts` holds each tint's `border` and
    `mark` classes, its `color` (a CSS color for inline styles) and `fill`
    class: read a tint's color there, never spell `var(--color-tint-N)` by hand.
- **States** (`src/site/ui/choiceLooks.ts`): the selection bar (`bg-select`, bold `select-ink`)
  marks the one chosen item of a single choice only: `pressedLook` (an `aria-pressed` button such as
  the Table toggle; its brackets turn `ink`), `checkedLook` (a label around a radio: `Segmented`,
  single-choice chips), `currentRowLook` (the current row of a menu, such as the methodology
  Sections menu) and `checkedRowLook` (a list row around a radio, such as the Run page Scenario
  rows). Muted text and tinted digits inside a chosen row switch to `select-ink`. The same bar marks
  the chosen download ("in view"), the judgment that counts, the details run and the picked second
  in the methodology diagrams, and the top bar's current tab. A multi-select toggle stays calm with
  `toggleLook`: on is solid `ink-muted` brackets, ink and bold with no fill, off is dashed
  `line-strong` brackets in `ink-muted`; it works on `aria-pressed` buttons and checkbox labels
  alike (library chips, Color by). A native checkbox takes `checkboxLook()` (16 px;
  `checkboxLook('large')`, 20 px, where the box itself is the hit area): an ink square when checked.
  `radioLook` draws a radio mark, `labelFocusLook` the focus ring of a label around a hidden input.
  Hover is `bg-surface-raised`.
- **Notes**: `Note` (`src/site/ui/Note.tsx`) is the one look of a persistent note
  (`role="note"`): `caveat` is `border-warn/40 bg-warn-soft` with the caveat icon and a bold warn
  title, `info` the `accent-soft` variant with the info icon. `Callout` wraps it in methodology
  prose and the results pass note uses it; transient status lines (Run page notices) are not notes.
  They print as log lines (`noticeLineLook`): an `aria-hidden` `NoticeTag`
  (`src/site/run/NoticeTag.tsx`, looks in `src/site/run/noticeLooks.ts`) in a gutter column
  before the message, OK, WARN or FAIL in a filled `ok`, `warn` or `bad` block with
  `text-canvas`.
- **Meters**: `<Meter share={0.42} className="h-2 w-24" />`, or `meterStyle({ share, fill, track })`
  on an element with the `meter-blocks` utility of `src/styles/meters.css`, which the site and the
  runner page both import. Variables: `--meter-value` (a percentage), `--meter-fill` (default ink),
  `--meter-track` (default `line`), `--meter-cell` (0.375rem) and `--meter-pitch` (0.5rem); the
  fill snaps to whole cells. On the site, `Meter` draws the blocks on an inner span with the
  `meter-flush` utility (`src/styles/site.css`): as many whole cells as fit, set against the right
  edge, so the last cell of a full meter ends exactly at the meter's right edge, where a
  right-aligned value above or beside it ends, at every width; the remainder (under one pitch)
  is left of the first cell. A stacked bar (the breakdown of a recompute note) puts each part on a
  `meter-part` span (`--part-start`, `--part-end`, `--part-index`, `--part-gaps`) inside one
  `meter-flush` span: every part starts and ends on the same cell grid, one empty cell apart, so
  the parts keep their proportions to the cell. The runner page's `BlockMeter` keeps the plain `meter-blocks` element,
  so the measured page does not change. A mark on a meter (a reference tick) takes the
  `meter-tick` utility and `meterTickStyle(share)` (`--meter-tick`), inside the same inner span
  (`Meter` children): it snaps to the same cells and sits in the gap after the last one, so equal
  counts put the tick exactly where the fill ends. A meter given the
  tick's `referenceShare` keeps its fill at least one cell past the tick when the value is above
  it and one cell short of it when below, so snapping never hides a difference. The fill says what the value is: `ink` or `accent` for progress and
  plain readings (the runner page's Status meters: progress `accent`, Load `ink`), a slot color for
  a library's value, a heat stop only for a severity. Never a panel tint, which would read as a
  judgment, and never glyph text.
- **Reference meters** (`src/site/ui/ReferenceMeter.tsx`, `ReferenceMeterRow.tsx`): a count next to
  the count it should be. `ReferenceMeter` is a `Meter` in the slot color with a 2 px `ink` tick
  (`meter-tick`) at the reference, ringed in `surface` (`chart-surface` on a plate, `isOnPlate`) so
  it stands off the blocks, drawn as a child of the `Meter` so it shares its cells.
  `ReferenceMeterList` is the grid and `ReferenceMeterRow` one row: the label, the bar, then
  `actual / reference` in `ink-muted` (the row prints it, `countsOverReferenceText`) and the change,
  which the caller styles. Every row of a list shares one scale (the largest value or reference
  shown), so ticks compare across rows. The methodology recompute figure (`RecomputeBars`) uses the
  list; the value rows of Recomputes per board event use `ReferenceMeter` on their own fixed-width
  grid, recomputes per board event on one scale for the whole pass. `ReferenceMeter` passes its
  reference to the `Meter`, so a value above its reference always shows a cell past the tick. The
  methodology's change text comes from `changeFromReferenceText`
  (`src/site/format/referenceChange.ts`); Recomputes per board event prints its own through
  `changeSummaryOf` (one figure, a range or an arrow line per row).
- **Readouts**: dense `label value` rows on a `plate` with a `line` hairline, labels `ink-muted`,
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
keeps a picked index inside a list. Charts go through `LineChartFigure` (it draws its own box) or
`MetricCharts`, which sets its charts two to a row from 48 rem, none full width, and below that
shows one at a time behind tabs. Key metrics holds one chart per Score factor: four plot the value
the Score judges, while load and UI latency, which the Score judges per block, show each run's end
load and p95. Retained heap, which no factor reads, is the Memory section: the medians at every
app scale and KB per component fitted through them, at the CPU slowdown picked.
Methodology prose uses `MethodSection`, `SubSection`, `Prose`, `Formula`, `Callout` and `More`
from `src/site/methodology/prose.tsx`; a title followed by a rule takes
`TitleRule` (`src/site/ui/TitleRule.tsx`). The runner page cannot import `src/site`: it mirrors the
panel, the block meter and the checkbox with `RunPanel`, `BlockMeter` and `highlightCheckboxLook`
(`src/runner/runChoiceLooks.ts`, a copy of `checkboxLook()`).

## Interaction

- No floating tooltips. Values show in a fixed-height readout under or beside the visualization.
- A point is picked by tap or horizontal drag (`touch-action: pan-y`, so the page still scrolls)
  and by the arrow keys; `useScrubGesture` and `rovingGrid` implement both.
- Long explanations live in `<details>` (`Disclosure`, `HowToRead`, `More`); a hint is never only
  a `title` attribute.
- Tap targets are at least 24 × 24 px, toolbar controls 44 px tall; focus shows the `focus` ring.
  Exception: a heatmap block strip is one target (a tap or drag anywhere picks the block under the
  pointer, arrow keys step), so its blocks may be narrower than 24 px on desktop.
- One library filter for the whole site: `/methodology/` hides hidden libraries in the diagrams,
  legends and pickers it builds from the pass (`useShownPass`); explanatory diagrams and prose stay.
- Charts take the token colors (`useChartTheme`: `ink-muted` ticks, a dotted `line-strong` grid)
  on a `plotPlateLook` plate and repaint on a theme change without a rebuild; fonts follow the
  body. Each chart sits in a `ChartPane` (`src/site/charts/ChartPane.tsx`): the plot plate, whose
  first line is the axis note ("ms · log scale · lower is better ↓"). Chart readouts print
  `Label: value range` rows like `column -t`; from a 24 rem readout the range has its own column,
  below that it sits under the value. A readout is a polite live region for picks made on its own
  chart; when the selected point moves for any other reason (a default point that changes) it
  updates with `aria-live="off"` (`LineChartFigure`).
- Growth is a view of the Key metrics Mount time and Event time charts, not a section of its own
  (old `/#scaling` links land on `#key-metrics`, `movedSectionIds` in `sectionNavigation.ts`). A
  `MetricChart` with a `growth` view gets a compact `Segmented` named "<title> values" with
  "ms" and "× first scale", in 12 px type below 40 rem like Table: in the box title before Table
  from 64 rem, where it fits, and as the first row of the box body below that, in the two-column
  grid and the phone tabs alike. In the grid the chart beside it keeps an empty row of the same
  height (`reservesSwitchRow`), so the plots of a row line up. Each
  chart keeps its own choice (the tabs remember it per chart), and the pick of a point carries
  over. The growth view divides each library's medians by its own first measured scale
  (`relativeToFirst`, `growthPoints` in `keyMetricDefinitions.ts`): a linear × axis with the ×1
  reference line, no whiskers, "median ratio" in the readout, a gap where a scale has no reading,
  and it is offered only when a library has readings at two scales. Without it the Key metrics
  lead drops its growth sentence and a line under the charts says why: the scenario has one
  scale, or no library has two readings (`growthNotes`). The axis note reads
  "× first scale · flatter is better"; the box title stays the factor's, while the chart id
  (`key-metrics-mountTime-growth` or `key-metrics-eventTime-growth`), its registry title, the screen reader description, the readout
  label and the Table caption switch to "Mount time growth" or "Event time growth"; the
  description gives the unit as "times the first measured scale". Its
  how-to-read says that a flat line can still belong to a slow library, since it compares a
  library only with itself.
- Headroom bands live on the Key metrics "Main-thread load" chart and, as dotted lines on the load
  strips, in the User scaling "Main-thread load" block, not in a section of their own. A
  chart look's `limitLines` (`src/site/charts/chartTypes.ts`) adds a right-hand Chart.js scale: its
  grid draws each limit as a dashed (4 on, 3 off) `line-strong` line across the plot, under the
  whiskers, points and cursor, and its ticks print short `ink-muted` labels in a gutter of their
  own right of the plot, so no label meets a point, a whisker, the off-scale cues or the y ticks.
  The limits are `headroomLoadLimits` (33, 50, 80, 95%), and each label names the room of the
  band under its line: "room ×3", "×2", "×1.25" and "~0" (`headroomLimitLines` in
  `src/site/sections/metricCharts/headroomLines.ts`, from `roomMultiple` and `bandRooms` in
  `src/site/data/headroomBands.ts`, which the methodology band list shares). A limit outside a
  fitted range is left out. The lines are references, not judgments, so they take no heat
  color. They read load alone: when a shown library lost events below 95% load, a note under
  the chart names it, since such a point has no room whatever headroom line it sits under
  (`lostEventsRoomNote`). The chart description and the Table view add the limits' summary
  sentence, and the how-to-read explains the bands, no room from 95% or with lost events,
  and that room for 3× is not a slower-device prediction (`headroomHowToRead`).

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
   `ResultsSection` (`src/site/results/ResultsSection.tsx`: `Section`'s props without `tint` and
   `mark`, which it takes from its place in `sectionOrder`), and register it at the same place in
   `deferredSections` (`src/site/results/lazySections.ts`), which the page renders in order, so its
   chunk loads near the viewport.
3. Show only `visibleTechnologies`, style each through `palette.of`, put `data-tech` on library
   rows, and render `EmptyState` when the library filter leaves nothing ("No libraries shown",
   "No runs for the libraries shown").
4. Keep logic in plain `.ts` next to the component and test it there; link the methodology with
   `MethodLink`. `pnpm e2e:site` checks layout, axe, touch drags and the library filter; list the
   section id in `resultsParts` of `e2e/site/filter.e2e.ts`, so the filter check covers it.
