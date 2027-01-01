# Lists, tables and counts

> **Read this when** you draw a list of records, a table, a count, a tile or a
> duration. **Not for** a row of work with a node and a cost (see
> [work-rows.md](work-rows.md)).

## List grid

Every list of records (agents, runs, tasks, checks, worktrees, sessions in the
List view) is one `ListGrid`: a single CSS grid whose rows are `subgrid` rows,
so every cell of a column starts and ends on the same x on every row. The
caller declares its columns once (`ListGridColumn`: a fixed width in px, or
`fill` for the one title column), and the grid adds a zero edge track on each
side so the column gap is also the row's inner inset. Rows hold no flex of their
own and no pill whose width varies: a role is a plain word in a fixed column, a
state is a `StateDot` or a glyph in a 16px column.

- `align: 'end'` with `isNumeric` right aligns a number in tabular figures, so
  "1m 12s" and "12m 40s" end on one edge.
- `isTitle` marks the `fill` column: foreground, `text-ui` (level 4). Every other
  cell is `text-meta` (level 5), muted, or `tone: 'hint'` for ids and ages, so the
  name leads the row.
- A row with `onSelect` is one button: the row is the action, it carries no
  buttons of its own and nothing appears on hover. `isSelected` sets
  `data-selected` and `aria-current`. Up and Down move focus between rows.
- `rowHeight` is 32 by default, 28 in the sidebar and 40 for the branches of the
  session Overview.
- `isShrinkable` on a fixed column makes its width a cap (`minmax(0,232px)`):
  in a column too narrow for every width, the `fill` column gives way first,
  then the shrinkable columns, so the grid never scrolls sideways. A track or a
  chevron stays fixed.
- `fillFloor` keeps that many pixels, or 36% of a narrow list, under the `fill`
  column, so the shrinkable columns give way before the name. `isFitted` makes a
  fixed width, or 12% of a narrow list, a cap over the longest cell. Use it for
  text that never changes while the list is open, because the columns move with
  it. The branches of the session Overview use both.
- `shouldHideWhenEmpty` on a column drops it from the template, its cells and its
  gap, while no mounted row fills it (a cell of `null`, `undefined`, `false` or
  `''` is empty). As soon as one row fills it, every row keeps the cell, empty
  where it has nothing, so the column stays on one x. Unknown is an empty cell,
  never "0 B", "-" or "no port".
- `hideBelow` on a column drops it while the list is narrower than that many
  pixels, so the title keeps room and no row runs past the list edge. Runs hides
  the model below 920 and the origin below 928, both inside the 960 page column.
  `validate-scenes` checks in a browser that no list row ends past its list.
- `cells` on `ListGridRow` is a list in column order, or `{ byKey }` keyed by
  column key, so one row can sit in any grid that names those keys and a key the
  grid lacks is dropped. The Branch page Runs tab draws runs, questions and
  artifacts in one grid with the runs' columns this way, so their marks, titles,
  state words and times share one x.
- `overlays` on `ListGridRow` draws controls as siblings of the row button, each
  in its named column over the row, so a row never nests a button. Only the
  controls take the pointer; the rest of the cell still lands on the row, and the
  row keeps its hover while one is under the pointer. Runs draws the title, the
  branch chips and the row verb this way.
- `yieldsTo` on a column names another column; while that one is shown the first
  is dropped, so two optional columns never share a list that holds only one.
  Runs sets it on the origin, which gives its track to the model.
- `canSpanEmpty` on a column lets its cell take the empty cells right after it
  in a row, so a title keeps the width of a column that row leaves blank. The
  Questions grid sets it on the question column: a waiting question has no
  answer line.
- `ListGridGroup` takes an optional `mark` drawn right before its name, over the
  rows' leading glyph column: a list can put one 6px `StatusDot` in the tone of
  the group there, so rows keep only their state node and no row carries a
  track.
- `ListGridGroup` names a group in sentence case with its count right after the
  name, like a Board lane and a sidebar group (a count alone in the last column
  read as a value of the row below). The count shows from 2 rows (a group of one
  says nothing a row does not), and a capped group passes `fold` (`{ label:
'Show all', onToggle }`), the quiet fold word right after the count, so the
  total is said once on the label and the foot carries no number; an `action`
  (one visible control, such as an `Open session` arrow on a group) sits at the
  end of the heading row; a grouped grid (`isGrouped`) spaces its groups 32px
  apart, never with a divider. The label is level 2 (`text-heading`, 15/600,
  foreground) on a 20px row with 8px under it, and its count is `text-ui` faint.
  The heading and the first glyph of a row both start on the left edge of the
  page title, and the last cell ends on its right edge: the grid reaches 12px
  out on both sides, so a hover fill grows outward (24px at the left of a
  selectable grid, for its checkbox). Every list heading on a session or branch
  page (the Artifacts groups, the Checks groups, the commit count) carries
  `data-list-heading` and keeps that one edge, which the row-start probe
  measures. `headingLevel` is 3 by default and 2 on a page whose title is the
  only heading above the groups. A group with no `label` draws its rows alone,
  with no heading and no count, for a lead group that needs no name above a
  named one. `ariaLabel` names a group's list when the heading alone says less
  (Tasks names a status group by its tool and its status).
- A list with a keyboard cursor (Tasks) makes each group its own listbox
  (`isListbox`, `activeDescendant`) and its rows options (`isOption`,
  `isCursor` marks the cursor with `data-cursor` and the hover fill). What is not
  a row stays outside the listbox: `lead` holds the lines above the rows, `foot`
  the lines under them, and `isSticky` keeps the group label on top while a long
  group scrolls.
- `ListGridLine` is a one-line gray note across the grid, a button when it has
  `onClick` ("Show all 38", "Linear is rate limited. Retry").

`StateDot` is the one state mark of a list or a sidebar slot: a 6px `StatusDot`
named by its state word (the tooltip and the accessible name), `running` (info),
`needsYou` (warning), `failed` (danger), `unread` (the quiet `unread` tone: a
reduced-chroma blue, 6.9:1 on the dark page and 4.5:1 on the light one, never
used on a button), `done` (success), and `idle` and `stopped`, a neutral ring
with a transparent fill on every background. A running dot pulses (under
`motion-safe`) only when the caller passes `isLive`, on the item that runs (a
list row, a tail glyph); chrome (top bar chips, rail places, rail slots) stays
static. A count next to a place lives in the dot's tooltip, never as colored
text. Board is the one exception: it says how many sessions need you as a number
in its tone (see Status marks). Tasks carries the quiet `unread` dot while an
item assigned to you arrived since you last looked (`taskNewKeys`, its count in
the tooltip).

A session row in the left column carries one mark at its right end, a
`StatusMark` from `sessionMarkOf`, on the same x as the counts. With nothing to
say it draws none, and the name takes the room (see Status marks).

### Marks across pages

One colour role per meaning on every page: success for done or added, warning
for what needs you, danger for what failed or was deleted, info for what runs,
neutral for the rest. A mark never takes a role for a second meaning. Counts
come in two drawings only.

- **Session tabs and the bell** take an inline count: one `text-chip` tabular
  number beside the word or the icon, warning when it needs you, info while it
  runs, the quiet unread tone on the bell, faint otherwise, and no dot beside
  it.
- **Places** take `railMarkOf`: a `CountBadge` in warning or danger on the
  Board, a quiet count on Team, the unread dot on Tasks.
- **Footer tools** keep a count in the tooltip. The signal dot (danger for a
  failure, primary for a change to look at) sits on the glyph's top end corner
  (`TOOL_CORNER_SLOT`). Monitoring is the numeric exception ([Count
  badge](#count-badge)).
- **The Now pill** draws a neutral ring for Idle and an info dot for running.
  Needs you is not drawn there: the Board badge owns it.
- **A phone** has its dot beside the glyph, never on it: success for Live,
  warning for Offline (a phone that has gone quiet is worth a look, not an
  alarm), danger for a broken pairing, none when no phone is paired.
- **A changed file** takes `FileStatusMark`: one letter in one 12px slot, A
  success, D danger, M and R neutral.

### A row title keeps one weight whatever its state

Every title of a session, pinned, done, run, run-tree or notification row stays
in its row role (`text-ui`, 13/400 in the sidebar) when it is unread, live,
current or selected. State lives in the trailing mark and the text colour only:
unread or new activity is the quiet unread dot (in the sidebar the dot alone in
the mark box; elsewhere `isUnreadDot` on the node's corner) plus full
foreground; read is muted foreground; selected is the selected surface
(`bg-selected`). Weight never marks state: the dot and the colour carry unread.
`row-title-weight.test.ts` fails a weight class keyed on unread, new, active,
current or selected, and `@goodboy/ui` exports no unread title role.

Scenes `c01-grid-list`, `c01-grid-groups`, `c01-grid-dots` and `c01-grid-type`
show the grid, its groups, every dot and the type specimen.

### Tables that fit

A table whose columns come and go with the room is a `FitColumns`, never a
list of widths written at the call site. Each column names its `key`, its
`track` (a CSS track such as `3.5rem` or `minmax(0,1fr)`), its `minPx` and its
`priority`; `isRequired` keeps a column at any width (the name and the menu).
`FitColumns` measures its own width and shows the widest series whose minimum
widths, gaps and edges add up to no more than that width, dropping the lowest
priority first and keeping the column order. A caller never writes a pixel
threshold. `FitRow` is one grid row on that template (32px tall by default) and
`useFitColumns` tells a cell whether its key is shown. The sum of minimums is a
pure function (`fitColumnsOf`) with a geometry test, because a browser lays out
what jsdom cannot.

`MiniTrend` is the small line of a series that sits in a cell, with no fill and no
axis. `RowMarkSwap` shows a row's mark and swaps it for a checkbox on hover,
focus, or while any row of its `group/select-list` is chosen, so a list gains
selection without a column of its own.

### Count badge

`CountBadge` is the one counter drawing: a 6px tone dot with a `text-chip`
tabular number beside it, no filled box, no border, never a pill or a circle.
The dot and the number take the tone: muted for neutral (the default), `warning`
and `danger` for a number that needs you. It draws nothing at 0, and past nine
it reads `9+` (`countTextOf`, the one cap every count, door and bell uses). It
names itself `n open` (`label` overrides it), and a control whose own name
already says the number passes `isAnnounced={false}`. The sidebar count
(`SidebarMark`) is this component, so the look lives in one place and no call
site draws its own counter; `count-pill` in the forbidden-patterns ratchet fails
a number drawn inside a rounded filled shape. `placement="corner"` sits over an
icon button, which has no room for a number: it is the bare dot alone on the top
end corner of the box it sits in (`COUNT_BADGE_CORNER`), a box the size of the
glyph and never of the button, and the number lives in the control's name and
tooltip ("Board, 3 need you"). A count on a tab, a group or a facet stays the
muted `tabular-nums` number, which stays when its tab is picked; groups and
facets hide 0, never 1 ([layout.md](../design/layout.md) → Tabs and counts). The
mark is for attention only: the bar, a corner, a filter, "N similar". A count of
things that are fine (terminals running, tabs open) is no badge at all: Terminal
and Browser keep it in the tooltip (`session-tools-quiet`), and its signal dot
takes the same corner (`session-tools-signal`, which
`validateScenesToolSignal.mjs` fails when the dot covers a label, leaves the
rail or a number appears inside the glyph). Monitor's port count is the rail's
numeric exception (`toolCountOf`): it anchors to the icon button's corner
(`SessionToolButton`), warning when a pinned port is down.

### Tile as filter

`StatCard` is a button when it has `onClick`. A tile that counts rows of the
list below it is that button and filters the list: `isPressed` fills it
(`aria-pressed`) while its filter holds, and a second press clears it. A tile
that counts something no row shows (spend, time) has no `onClick` and stays a
plain tile. `unit` is the quiet word after the number ("of 4 merged"), and
`valueTone` colors the number (`warning` for what waits, `danger` for what
fails, `success` for done). A count its tab already shows gets no tile, and the
session Overview draws none: its spend and time sit in the details line of the
session head.

### Counts, fact lines and durations

Three helpers in `apps/desktop/src/shared/utils/` own how a number, a fact line
and a duration read, so no surface writes its own rule.

- `countSlotText({ count, isBesideGlyph })` is the text of every sidebar slot
  and tab badge. It returns the grouped number ("12", "1,024") from 1, or from 2
  when `isBesideGlyph` says a glyph beside it already means one (a session
  signal "?", a running node, an unread dot). It returns `null` at 0, while
  loading and when the read is unknown or denied: the slot draws nothing, never
  "-", "0", "None" or a skeleton glyph, and the reason lives in the tooltip.
- `joinFacts({ facts })` joins a fact line with the one " · " separator. It
  trims each part and skips `null`, `undefined`, `false` and empty parts, so a
  line never shows a doubled or dangling separator ("Limit $3.00 · $1.12
  spent"). It returns `''` when nothing is left.
- `formatDuration({ durationMs })` (`time/formatDuration.ts`) is the one
  duration, live and done: "42s", "2m 37s", "1h 12m". It returns `null` under
  one second, so nothing shows before the first second and "ms" never shows.
  There is no clock form ("2:37"). A run step clock counts execution only, never
  the time spent waiting on you: a tail that names `stepAgentId` reads the same
  active time as the step row (`agentActiveClock` over `agentActiveTime` in
  `features/workTreeModel`, from the `WorkTimeContext` source), so the row and
  the tail always show one value, and it draws no clock without that source. A
  tail that waits for your answer draws no clock. Only an operation with no wait
  in it (a cleanup, a history rewrite, a fix run) keeps `useTailClock` ticking
  once a second over its own `startedAt`. Both format through `formatDuration`,
  returning `null` in the first second.

## Stat cards

A stat card holds its label to two lines (`line-clamp-2`), pins the figure to
the bottom of the card with `mt-auto`, and puts the delta and the hint on their
own row under the figure, never beside the label. A row of cards that carry
deltas passes `reservesDeltaRow` so the figures sit on one baseline. A card with
`onClick` is the button: it carries no arrow, tints on hover and takes
`FOCUS_RING`.
