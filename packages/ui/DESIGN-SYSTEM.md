# Design system

> **Read this when** you need concrete tokens or scales to implement against, or the page for a primitive or a surface. **Not for** intent and product judgment (`DESIGN.md`) or Tailwind authoring mechanics (`docs/styling.md`).

This file is the registry of the tokens, scales, z-index layers and motion of
`@goodboy/ui`: the values that tests and primitives read. Fixed rules and
product intent stay in [DESIGN.md](../../DESIGN.md). Tailwind mechanics and the
reasons behind stacking order stay in [docs/styling.md](../../docs/styling.md).

The tokens are stored in `apps/desktop/src/styles.css` under `@theme`. That
file is only where they sit. The rules for what they mean and how they combine
live here.

## Pages

The primitives and surfaces have a page each in [design/](design/). Each page holds the rules for one family.

| Page                                                | Holds                                                                                                                                                                                                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Controls](design/controls.md)                      | Primitives, Control scale, Listbox, Popovers, Menus, Key hints                                                                                                                                                                        |
| [Feedback and empty states](design/feedback.md)     | Notices, Action feedback, Empty states, Question card                                                                                                                                                                                 |
| [Layout and action grammar](design/layout.md)       | The left column, Pane anatomy, Action zones, Section rhythm, Prose disclosure, Card action grammar and creation grammar, One way to ask, Comment composer and replies, Form actions                                                   |
| [Surfaces](design/surfaces.md)                      | Report sheet, Pull request page, Workspace chat                                                                                                                                                                                       |
| [Rail and work vocabulary](design/rail-and-work.md) | Needs you and the two views, Rail vocabulary, History graph, Work nodes and row states, Quiet nodes, Activity row, Row hover and focus, Session row, hover card and switcher, Shell rail, Work meta, The plan in the workflow builder |

## Text hierarchy

Text uses four opaque semantic steps. `foreground` is primary content,
`muted-foreground` is supporting content, and `faint-foreground` is metadata,
placeholders and trailing hints. `disabled-foreground` is reserved for disabled
controls. Opacity modifiers do not create additional text steps.

The four steps are named by what the text does, in `TEXT_ROLE`
(`packages/ui/src/textRoles.ts`): `label` is `foreground`, `secondary` is
`muted-foreground`, `hint` (time, id, hint, separator) is `faint-foreground` and
`disabled` is `disabled-foreground`. `MetaRow`, `Eyebrow` and a neutral `Chip`
take their colour from the table, so a role changes in one place. A call site
that picks a colour for a role the table names uses the role constant. The
token values themselves are not part of the table.

`Input`, `Textarea` and `SearchField` print their placeholder in
`faint-foreground`, the same as every hand-built field, so an empty field reads
apart from a filled one. `placeholder:text-muted-foreground` is forbidden by
`no-token-bypass.test.ts`. A `provider-*` token is a logo colour: it paints a
glyph (`IntegrationGlyph`), never text, because the brand hues clear only the
3:1 glyph floor. A chip that names a provider keeps its label in `foreground`
and its glyph in the brand colour; `text-provider-*` is forbidden by the same
test.

`faint-foreground` clears 4.5:1 on every surface step and on a `fill` chip sunk
into `background`, `subtle` or `muted`, in both themes, and the syntax tokens
clear 4.5:1 on the plain diff background and on an added or removed line, word
fill included, while the line number clears it on the diff gutter. Each syntax
token keeps one hue in both themes. `text-contrast.test.ts` reads the tokens
from `styles.css` and fails when one drifts under. The terminal reads every
ANSI color from a scale step (step 11 for a hue, grays for black and white);
each clears 4.5:1 on the terminal background, except dark black and light
bright white (3:1), pinned by `terminal-ansi-contrast.test.ts`. Its search
highlights use the amber steps and its selection the `selection` token.

Text sits above AA with margin. `foreground` and `muted-foreground` clear 7:1
and `faint-foreground` 5:1 on every surface step, and the six status tones
(`primary`, `info`, `success`, `warning`, `danger`, `merged`) clear 5.5:1, in
both themes. A status keeps 5:1 inside its own chip (`<tone>-subtle`), whose
fill has real chroma so the chip reads as the colour and not as a grey. A
filled status button keeps its label at 5.5:1 at rest and 4.5:1 on hover.
Blue, cyan and violet sit apart: in dark `info` leans cyan (hue 200) and
`merged` violet (hue 317), so a list of states never blurs into one blue
(`token-contrast-floor.test.ts`).

## Surface ladder

Six opaque roles, from the back of the window to the eye. Components step
between them instead of mixing one surface through opacity.

| step | role     | class           | holds                                                 |
| ---- | -------- | --------------- | ----------------------------------------------------- |
| 0    | chrome   | `bg-chrome`     | the app frame: top bar, footer, left column and rail  |
| 1    | sheet    | `bg-background` | the content sheet, a studio's detail, viewer dialogs  |
| 2    | panel    | `bg-subtle`     | grouped content on the sheet                          |
| 2b   | nested   | `bg-nested`     | a row inside a panel or a card                        |
| 3    | inset    | `bg-muted`      | opaque rails, highlighted code rows                   |
| 4    | raised   | `bg-elevated`   | cards: board cards                                    |
| 5    | floating | `bg-floating`   | popovers, menus, centred dialogs, toasts, the palette |
| 6    | tooltip  | `bg-floating`   | the label tooltip, one line on the floating surface   |

The neutrals are one cool gray scale (hue 264, chroma under 0.014), twelve
steps per theme in `--gray-1` to `--gray-12`, and the surface and text tokens
take their values from it. Dark mode brightens one step at a time, at least
1.04:1 between neighbours. Light mode is ink on paper, read on two axes. On the
elevation axis (what sits in front) chrome < content < raised = floating:
nothing is brighter than white, so above raised the lift is `shadow-lg`, whose
first layer is a 1px ring. On the nesting axis (what sits inside) content >
panel > inset: the deeper, the darker. The sheet sits near white (`0.984`) and
the chrome a step under it, so the left column reads as a frame and not as a
grey slab; panel and inset step down from the sheet at 1.04:1 or more
(`token-contrast-floor.test.ts`). Light `shadow-sm` is a soft contact shadow,
enough to seat a raised card or a picked segment on the page.

Each level has one cue and never two. A row inside a panel or a card paints
`bg-nested`, a veil over whatever holds it: white at 4% in dark, so the row
lifts above the panel instead of sinking to the sheet, and ink at 3.5% in
light. A text field inside a panel keeps `bg-background`: it is a well, not a
row.

Every shadow step (`shadow-xs` to `shadow-xl`) reads a per-theme
`--elevation-*` variable. Tailwind writes a theme shadow into its utility, so a
light value declared under the same name would never reach the class; the
indirection is what lets light draw its own shadows, cool ink at 6 to 18%
instead of the dark black.

The window backdrop is step 0 and flat: `bg-backdrop` paints `chrome` under the
top bar and the left column, and only `AppShell` (and the c02 levels scene that
stands in for it) paints it; the sheet, the session rail and every drawer stay
opaque and flat. The boot splash and the Welcome cover that follows it paint
`bg-backdrop-cover`, the same chrome, so the handoff has no seam. No glow sits
behind the window, unless the glass material is on. On macOS the window is
clear over the native sidebar material (`transparent` and `windowEffects` in
`tauri.conf.json`, which needs `macOSPrivateApi`); the boot marks the root
`data-vibrancy`, and in glass the root goes clear and `bg-backdrop` paints
`--material-canvas`, the chrome at 55% in dark and 62% in light, so the desktop
shows through blurred. Without glass, or with reduced transparency, the canvas
stays opaque chrome. A layer that only sets the canvas (a cover studio, a studio
rail, the slot behind a studio sheet) uses `bg-canvas`, which is chrome and goes
clear under vibrancy in glass, so no opaque square shows behind a rounded sheet;
under vibrancy the page under an open studio is hidden for the same reason. Only
the main window is marked `data-vibrancy`. A content sheet (the page, the detail
panel, help, a studio body) uses `bg-sheet`: the page background, which under
vibrancy in glass becomes `--material-sheet-fill`, the background at 93%, so the
desktop tints it the way macOS tints a window. Everything inside reads the same
background, so a nested surface keeps the tint, and reduced transparency keeps
it opaque. Content stays on this sheet, never on glass. A pinned page head paints that background a second time, so in glass it stays clear while its page sits at the top (`data-reveal-top` on the reveal region) and covers the content only once it scrolls under; otherwise the head would show as a whiter band.

**Glass material.** The top bar switch next to the theme puts
`data-material="glass"` on the root (off by default, kept in local storage like
the theme). The material lives in tokens and nine utilities inside the
primitives, never at a call site, and it never changes a size, a padding or a
border width: it only paints. Glass sits on the controls and the layers that
float over content. Content itself stays opaque: the page, lanes, cards and
the frame keep their solid fills, so nothing tints, bands or patches.

Glass reads through depth, not through transparency alone. The window canvas
(`chrome`) takes a cool tone in light (`oklch(0.915 0.012 255)`) and sinks in
dark, so the white controls on it have something to stand off; it stays opaque
and every text token keeps 4.5:1 on it. In light, glass redraws the surface
ladder the way a grouped list does: the sheet (`background`, and the drawer)
turns a cool near white, panels (`subtle`, the `Band` card and the
`StudioWidget` frame) take a veil a breath under white (`oklch(0.985 0.003 264)`)
with a half-pixel ring and a 1px contact shadow in `--material-pane-rim`, so a
white card inside a panel (a board card in its lane) still stands off it, and
a row inside a panel takes `bg-nested`.
Every surface glass redraws stays opaque and keeps text at 4.5:1. The content sheet floats on it with a
soft shadow under its one edge line (`material-sheet`, `--material-sheet`; no
inner highlight, so the edge never reads double) and its radius grows to 14px.
A closed detail panel drops the shadow, so nothing bleeds from a zero width
frame. Every button, every icon button, menu triggers, the search field,
quiet select triggers, the find bar, the selection bar, reference chips, the segmented track and its
segments, the page tabs and the top bar search are capsules (`rounded-full`) in
both materials: glass changes the fill and the light, never the shape.
A button that draws its own radius (a tile, a card) keeps it. A studio closes
with the same icon-only X as a session page, never a worded Close.

- `material-raised` makes a selected row, the page tab fill and the top bar
  search a piece of raised glass that stays see-through in both themes: ink at
  9% in light and white at 8% in dark (through `--color-overlay-selected`, so
  `bg-selected` paints it), never an opaque white chip, with a soft drop shadow
  and a hairline edge (`--material-raised`).

- `material-floating` is the fill of `FLOATING_SURFACE` (menus, tooltips,
  toasts) and of the floating `Dialog`: floating at 80% over an 18px blur with
  1.4 saturation, so it frosts the content it covers without lighting up a
  vivid wallpaper. Glass has two thicknesses and no third: this one, and
  `--material-blur-thin` (8px, 1.2) for the sticky bars over content
  (`sticky-surface`, `sticky-surface-subtle`, `sticky-surface-panel`). A popover
  grows from `--popover-origin` (its top by default, since most open under
  their trigger) and closes on the same ease-out curve it opened with, faster.
- `material-lens` makes a filled or outlined button, an outlined icon button
  and the active segment from 28px up read as a lens (a 24px segment lies
  flat on `segment-active` and its border): a light line on top, a faint caustic
  at the bottom, a soft inner glow and a gloss that fades by the middle, with
  the 1px border turned into light where `--material-light-angle` hits. A
  press deepens the glow and blooms the control by 4%, never more than 6px
  across, so a wide row stays inside its container (`sizeBloom` in `material.ts`
  sets `--material-bloom` for the pressed control); on release it springs back
  on `--ease-spring` in `--duration-spring`. One
  delegated pointer listener (`followPointer` in `material.ts`) moves a small
  highlight on the control under the pointer through `--material-x` and
  `--material-y`. `material-lens-quiet` gives ghost and quiet buttons the same
  lens and bloom only while hovered, while its popup is open
  (`aria-haspopup` with `aria-expanded`) or pressed, and never on a flush button
  (`data-flush`). An open disclosure toggle stays flat.
- In glass the secondary button fill is white at 7% in dark, so it reads as
  clear glass rather than grey paint. `material-tint` fills a caution or
  destructive outline button with its own tone at 10% (from `currentColor`),
  so it reads as tinted glass; hover and disabled keep their usual fills.
- `material-rim` gives chips and stat cards a half-pixel inner
  highlight, and `material-well` sinks the segmented track and the switch
  track. A content container carries one edge, never an effect: in dark
  `--material-pane-rim` is a half-pixel ring with half a pixel of light on top,
  no inner glow and no drop shadow; in light it is the ring and a 1px contact
  shadow. Glass lives on the frame, the sheet, menus and buttons, not on
  content. `material-pane` gives a content container that edge with no change
  to its fill: the `Band` card, the
  `StudioWidget` frame and the inline and banner `Notice` carry it. A raw
  rounded lane, card or panel (`subtle`, `muted`, `elevated`) gets the same edge.
  A panel that already draws a border (or a 1px ring) keeps only the depth of
  the rim (`--material-pane-depth`): its border is its one edge line, so a card
  never shows a border and a rim side by side.
- `material-veil` is the bar pinned over scrolling content: in glass it paints
  the full page fill with no fade above it, since the scroller already fades
  its own edge, and a lens button inside it lies flat (the `fill` and a
  half-pixel ring), so the ask field reads as a field. The session overview ask
  bar carries it; without glass the bar stays opaque.

Glass also brightens `frame-edge` and `floating-edge` and gives the elevation
shadows the same half-pixel highlight. A disabled control keeps its plain
border. Every text token stays at 4.5:1 on the floating material over every
surface it can cover, and the glass blocks never redefine a content token
(`glass-material-contrast.test.ts`). With reduced transparency, reduced motion
or forced colors everything falls back to the opaque fills with no blur, no
bloom and no pointer light. The engine in the macOS window cannot bend or show
what is behind the window, so a see-through top bar and left column need a
transparent window with the native vibrancy effect behind it.

`drawer` sits beside the page surface, not on the ladder: a right drawer is its
own container next to the sheet and is painted one step quieter than
`background`, between `chrome` and `background` in both themes (dark
`oklch(0.174 0.004 264)`, light `oklch(0.972 0.002 264)`: the same hue and no
more chroma than `background`, so it recedes and never tints). It carries every
text token at 4.5:1 and every border at the floors of the ladder, held by
`token-contrast-floor.test.ts`. A drawer container never fakes the difference
with a border.

Two tokens are relations, not steps. `fill` is one step inside whatever parent
it sits on (white 6% in dark, ink 6% in light), so a neutral chip or a
skeleton moves the right way on any surface. The secondary button paints
`button-secondary`: `fill` in dark, white with `shadow-xs` (its
`shadow-button-secondary`) in light, so it stands on the page instead of
sinking into it. In glass it stays see-through in both themes (white 7% in dark,
ink 6% in light) and its rim and shadow lift it. `idle` is
the single grey for "not yet" and "off": pending and queued dots, an off switch
track, inactive bars. States that share it differ by shape (filled, ring,
dash), never by another opacity.

Four borders, each with one job:

| token            | job                                                              | floor                           |
| ---------------- | ---------------------------------------------------------------- | ------------------------------- |
| `border-soft`    | decorative hairline: dividers, image frames, resting raised card | 1.2:1, 1.3:1 on raised/floating |
| `border`         | the quiet box edge: card hover, secondary button, dark floating  | 1.4:1, above `border-soft`      |
| `border-control` | fields, checkboxes, search and listbox fields, listbox ticks     | 3:1 on every step               |
| `border-strong`  | emphasis: control hover                                          | 4.5:1 on every step             |

The first three are alpha overlays of one ink (white in dark, `gray-12` in
light), never a solid value, so each keeps its floor on every step from
`chrome` to `floating`: `border-soft` at 9% and 13.5%, `border` at 15% and 20%,
`border-control` at 40% and 52%. A box reads by its quiet edge; only a control
the user acts on carries the 3:1 edge (`token-contrast-floor.test.ts`).

Three translucent tokens paint over whatever sits below them: `frame-edge`
(white 8% in dark, ink 10.5% in light) draws the content sheet and the right
drawer container at 1.2:1 or more on chrome and background, and
`scrollbar-thumb` and `scrollbar-thumb-active` clear 1.8:1 and 3:1 on
background, panel and floating.

A sticky header is a surface, never a shadow. `sticky-surface` paints the
background at 80% over a `backdrop-filter` of `blur(12px) saturate(1.4)`, so
content that passes under it shows through frosted. Page content scrolls under
the pinned back row of every `PaneShell`, a self-scrolling one included, so the
frosted row is what the reader sees there. `sticky-surface-subtle` is the light
frost (the role at 90% over `blur(3px) saturate(1.2)`) for a header on `subtle`
(a drawer's pinned title row included) and for a diff file header, which parks right under the pinned zone, so a long
diff never stacks two strong frosts on every scroll frame. Under a session head
the whole head (title row, crumbs or tabs, the page's pinned rows) is one
surface: `sticky-surface-head`, the opaque `background` with no blur, painted
once by the page's `RevealRegion` overlay from the top of the head to the bottom
of its pinned rows. The head holds controls (the run settings row, Stop, the
chips), and a transcript blurred behind them made them hard to read, so nothing
shows through it; the hairline marks where content passes under. Text on the
two frosts holds 4.5:1 over any surface or half-inked text under it
(`sticky-surface.test.ts`). Under `prefers-reduced-transparency: reduce` both
frosts are the opaque role and the blur is off. A sticky header draws no `shadow-*` and no
gradient band; the only edge is the 1px `border-soft` hairline of
`ScrollFade edge="line"`, lit once content is scrolled under it. Its block
padding leaves more room below than above, from the spacing scale (`PANE_RHYTHM.pinnedInset`
is `pt-3 pb-5` for the pinned back row, whose 24px line holds 4px above its text). Features use the two utilities and never
write their own blur, alpha or shadow.

A clickable card at rest carries two signals together (a fill one step above
its parent plus the hairline). Its states: hover `border`, selection
`bg-selected`, focus ring at 3:1. `token-contrast-floor.test.ts` holds the ladder
order and every floor on all six steps, and `no-token-bypass.test.ts` fails on
any colour class with no `--color-*` token behind it.

`bg-hover` and `bg-selected` are interaction overlays painted as a
background-image layer, so they stack on whatever fill the element rests on
instead of replacing it, and `cn` keeps them beside a surface class. Hover is
8.5% white in dark and 8.8% ink in light, about 19 of 255 levels on a row and
on a waiting or unread row (`warning-wash`, `primary-wash`), enough to notice
while moving down a list; selected is 13% and 12.5%, so a selected row always
reads above a hovered one.
`row-hover-wash.test.ts` holds both floors. `scrim` is reserved for modal backdrops; a drawer over the page draws none.

A selected row has one treatment everywhere: `bg-selected`, foreground text and
medium weight, driven by `data-selected` (`selectedRow.ts`, used by
`SelectableRow`). `SegmentedTabs` is the one exception, because a segment that
only darkens read as disabled in light mode: a `fill` track, and the active
segment raised on it (`bg-segment-active`, white in light and white 10% in dark;
in glass light the same see-through ink at 9% as a selected row),
outlined in the quiet `border` and with no shadow; the white step and the
hairline carry it. A
selected nav entry also lights its icon in its own kind color, never the
label: `selectedIconClass` (`SelectableRow selectedIconTone`, the places
rail items and the pressed session tool) over one function,
`navEntryToneOf`, which reads the icon's `CONCEPT_TONE` (Agents and Auto agents
primary, Artifacts draft, questions warning, files and comments info, checks
success) and falls back to
`primary` for an entry with no kind color (Overview, Terminal, Settings).

A selected row adds no hover wash on top of `bg-selected`
(`data-[selected=true]:hover:bg-selected`), and faint text inside it reads as
muted (`[data-selected='true'] .text-faint-foreground` in `styles.css`), so
every line of a selected row clears 4.5:1 on every surface step in both themes.
A tinted chip keeps its rest fill at hover and draws its ring stronger
(`hoverRing`); a tone's `hoverBg` is the neutral `bg-hover` overlay, never a
stronger tint, because a 20% tint under tone text fell under 4.5:1. Text never
takes an `opacity-*` step: a quiet model label is the muted variant of
`RoutingLabel` (name in `muted-foreground`, provider mark in its color). The
composed cases (tint, selected row) live in `token-contrast-floor.test.ts`,
Composed contrast.

`SegmentedTabs` has three sizes: `xs` (28px strip, for a header row that also holds the title and
actions), `sm` (36px) and `md`; the tablist carries `data-size` so a test can
check it against its neighbours. The track hugs its tabs (`w-fit`) unless it
`fill`s the row. A count badge (a string or a number) never reads 0 and never sits on the
selected tab, where the list under it already shows the rows; a node badge (a
changed dot) stays; a
caller shows the switch only when two or more options have content (one option
is a disabled select, not a switch), and never inside a pane. No ring and no
primary tint mark a selection; the focus ring stays the only ring, so focus and selection read
apart, as in VS Code and Linear lists. An option with a `node` draws its own tabs (the
terminals of the Terminal dock, each with a close button). Then the track is no tablist: a
hidden tablist owns the plain tabs through `aria-owns`, and the node owns its tabs the same way,
so no button or status dot ever sits inside a tablist.

`PageTabs` is the page tab row. It draws its own 36px row (no `SegmentedTabs`, no underline, no
hairline): 28px pill tabs, each a label with its count beside it as a quiet number, and one
`bg-selected` fill under the selected tab that slides there in 200ms (it follows
the tab's box through a resize observer, so a count or a live dot that changes a width moves it
too, it never slides on first paint, and reduced motion swaps it at once). The row is a
`tablist` with roving focus: Left, Right, Home and End select and focus, a disabled tab is
skipped. A label over 200px truncates with its name in a tooltip, and the row scrolls the
selected tab into view. Every page tab row (session, branch, Connections, Impact, Workflows,
Meeting) is this one primitive, and there is no underline variant. A folded session head
shows the current tab as a quiet `bg-selected` pill after the title. Tabs change what the
page is and sit under the page title; the boxed
`SegmentedTabs` filters what a page lists. A page never stacks two boxed groups.

`ChoiceChips` is the compact choice: one wrapping row of chips for two to nine
short answers to one question, where `ChoiceCards` is a column of cards with a
hint. It is a horizontal `listbox` of `option` buttons, not a tablist and not a menu, with
roving focus: one tab stop on the picked chip, the arrows (and Home and End) move
and pick, wrapping, and the keys 1 to 9 pick by the faint number each chip
shows (`keyScope` widens the number keys to a whole card, and a field inside it
keeps its own typing). A chip is 28px (`min-h-7`) and wraps a long label
instead of cutting it. The selected chip follows the selected row rule with a
stronger border and no ring; the others sit on a hairline. The advised answer
carries quiet `Recommended` text, never a tone. Past nine chips the numbers and their keys go away. `AutoNextAction` is
the first use: a neutral `bg-subtle` card of about 116px (12px padding, a title
row, a chip row, an action row, 8px gaps) whose only colour is a 6px warning
`StatusDot` before its label, one primary and a quiet `Not now`.

A row that holds its own links or buttons is `InteractiveRow`: one overlay
button stretched over the row opens it, and the inner controls sit above it.
A card shaped row passes `radius="lg"` so the focus ring follows its corners.
A `role="button"` div with its own key handler and propagation stopping is not
another pattern. A rail entry is a `SelectableRow`; the row never indents
itself. The Settings navigation rows are one 28px line of icon and word
(`SettingsNavRow` in the desktop app), a 6px `StatusDot` at the end names a
row that needs attention, and the sentence lives on the page.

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
- `rowHeight` is 32 by default and 28 in the sidebar.
- `isShrinkable` on a fixed column makes its width a cap (`minmax(0,232px)`):
  in a column too narrow for every width, the `fill` column gives way first,
  then the shrinkable columns, so the grid never scrolls sideways. A track or a
  chevron stays fixed. The Now card branch rows mark the branch, project and
  state columns shrinkable.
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
- `canSpanEmpty` on a column lets its cell take the empty cells right after it in
  a row, so a title keeps the width of a column that row leaves blank. The Questions
  grid sets it on the question column: a waiting question has no answer line.
- `ListGridGroup` takes an optional `mark` drawn right before its name, over
  the rows' leading glyph column: the Sessions List puts one
  6px `StatusDot` in the stage tone there (`stageTrackOf`), so rows keep only
  their state node and no row carries a track.
- `ListGridGroup` names a group in sentence case with its count right after
  the name, like a Board lane and a sidebar group (a count alone in the last
  column read as a value of the row below). The count shows from 2 rows (a
  group of one says nothing a row does not), and a capped group passes `fold`
  (`{ label: 'Show all', onToggle }`), the quiet fold word right after the
  count, so the total is said once on the label and the foot carries no number;
  an `action` (one visible control,
  such as an `Open session` arrow on a group) sits at the end of
  the heading row; a
  grouped grid (`isGrouped`) spaces its groups 32px apart, never with a divider.
  The label is level 2 (`text-heading`, 14/600, foreground) on a 20px row with
  8px under it, and its count is `text-ui` faint. The heading starts on the
  grid's first track, the left edge of the page title row; the rows' hover fill
  starts there too and their first glyph sits one gap in. Every list heading on a
  session or branch page (the Artifacts groups, the Checks groups, the commit
  count) carries `data-list-heading` and keeps that one edge, which the row-start
  probe measures.
  `headingLevel` is 3 by default and 2 on a page whose title is the only heading
  above the groups. A group with no `label` draws its rows alone, with no heading
  and no count, for a lead group that needs no name above a named one.
  `ariaLabel` names a group's list when the heading alone says less (Tasks names
  a status group by its tool and its status).
- A list with a keyboard cursor (Tasks) makes each group its own listbox
  (`isListbox`, `activeDescendant`) and its rows options (`isOption`,
  `isCursor` marks the cursor with `data-cursor` and the hover fill). What is not
  a row stays outside the listbox: `lead` holds the lines above the rows, `foot`
  the lines under them, and `isSticky` keeps the group label on top while a long
  group scrolls.
- `ListGridLine` is a one-line gray note across the grid, a button when it has
  `onClick` ("Show all 38", "Linear is rate limited. Retry").

`StateDot` is the one state mark of a list or a sidebar slot: a 6px
`StatusDot` named by its state word (the tooltip and the accessible name),
`running` (info), `needsYou` (warning), `failed` (danger), `unread` (the quiet `unread` tone: a reduced-chroma blue, 6.9:1 on the dark page and 4.5:1 on the light one, never used on a button),
`done` (success), and `idle` and `stopped`, a neutral ring with a transparent
fill on every background. A running dot pulses (under `motion-safe`) only when
the caller passes `isLive`, on the item that runs (a list row, a tail glyph);
chrome (top bar chips, rail places, rail slots) stays static. A count next to a
place lives in the dot's tooltip, never as colored text. Board is the one
exception: it says how many sessions need you as a number in its tone (see
Status marks). Tasks carries the quiet `unread` dot while an item assigned to
you arrived since you last looked (`taskNewKeys`, its count in the tooltip).

A session row in the left column carries one mark, a `StatusMark` from `sessionMarkOf`, or the empty 16px box when the session has nothing to say, so titles keep one right edge (see Status marks).

**Marks across pages.** One colour role per meaning on every page: success for done or added, warning for what needs you, danger for what failed or was deleted, info for what runs, neutral for the rest. A mark never takes a role for a second meaning. Counts come in two drawings only.

| Surface                                               | Mark                    | Drawing                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Session tabs, bell                                    | inline count            | the status mark's count drawing: one `text-chip` tabular number beside the word or icon, warning when it needs you, info while it runs, the quiet unread tone on the bell, faint otherwise; no dot beside it                                                                                                 |
| Places rail                                           | count badge, unread dot | Board wears its needs-you count as a `CountBadge` dot on the glyph corner, warning or danger, and in the sidebar as the same `CountBadge` with the number beside the dot (`SidebarMark`); a count with an icon is a quiet chip (the workspace pull count); Tasks wears the quiet `unread` dot (`railMarkOf`) |
| Tools rail (Terminal, Browser, Scripts, Ask, Monitor) | signal dot, port count  | Terminal and Browser counts live in the tooltip; Monitor shows the items its pane lists for this session through `monitorSessionCounts` and `toolCountOf`; the signal dot (danger for a failure, primary for a change to look at) sits on the 16px glyph's top end corner (`TOOL_CORNER_SLOT`)               |
| Workspace launcher row                                | count badge             | `CountBadge` in its tone: warning or danger, because the number is sessions that need you                                                                                                                                                                                                                    |
| Top bar Now pill                                      | state dot               | neutral ring for Idle, info dot for running; Needs you is not drawn here, the Board badge owns it                                                                                                                                                                                                            |
| Now popover iPhone row                                | state dot               | beside the phone glyph, never on it: success dot for Live, warning dot for Offline (a phone that has gone quiet is worth a look, not an alarm), danger dot for broken pairing, no dot when no phone is paired                                                                                                |
| Files rail, All files, diff header                    | status letter           | `FileStatusMark`: one letter in one 12px slot, A success, D danger, M and R neutral                                                                                                                                                                                                                          |

**A row title keeps one weight whatever its state.** Every title of a session, pinned, done, run, run-tree or notification row stays in its row role (`text-ui`, 13/400 in the sidebar) when it is unread, live, current or selected. State lives in the trailing mark and the text colour only: unread or new activity is the quiet unread dot (in the sidebar the dot alone in the mark box; elsewhere `isUnreadDot` on the node's corner) plus full foreground; read is muted foreground; selected is the selected surface (`bg-selected`). Weight never marks state, the way Linear and Arc keep one weight down their sidebars and let a dot and colour carry unread. `row-title-weight.test.ts` fails a weight class keyed on unread, new, active, current or selected, and `@goodboy/ui` exports no unread title role.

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
facets hide 0, never 1 ([layout.md](design/layout.md) → Tabs and counts). The
mark is for attention only: the bar, a corner, a filter, "N similar". A count of things that are fine (terminals
running, tabs open) is no badge at all: Terminal and Browser keep it in the tooltip
(`session-tools-quiet`), and its signal dot takes the same corner
(`session-tools-signal`, which `validateScenesToolSignal.mjs` fails when the
dot covers a label, leaves the rail or a number appears inside the glyph). Monitor's port count is the rail's
numeric exception (`toolCountOf`): it anchors to the icon button's corner
(`SessionToolButton`), warning when a pinned port is down.

### Tile as filter

`StatCard` is a button when it has `onClick`. A tile that counts rows of the
list below it is that button and filters the list: `isPressed` fills it
(`aria-pressed`) while its filter holds, and a second press clears it. A tile
that counts something no row shows (spend, time) has no `onClick` and stays a
plain tile. `unit` is the quiet word after the number ("of 4 merged"), and
`valueTone` colors the number (`warning` for what waits, `danger` for what
fails, `success` for done). A count its tab already shows gets no tile, and
the session Overview draws none: its spend and time sit in one facts line.

### Week grid

`WeekGrid` draws one to seven day columns on a real hour axis. The geometry
tokens live in `calendarGeometry.ts` (`CAL_HOUR_PX` 64, `CAL_GUTTER_PX` 52,
`CAL_COL_MIN_PX` 112, `CAL_LANE_MIN_PX` 240, `CAL_BLOCK_MIN_PX` 20, `CAL_MORE_WIDE_PX` 26). The page hands it
its pixel `width`; a column never gets under the floor because `calendarFitOf`
drops days first: 7 days from 724px, 5 from 612, 3 from 400, 1 below, and an
empty weekend at half width or hidden.

The head sticks to the top of the one `ScrollFade`: each day as its weekday in
`text-meta` and its date in `text-heading` inside a 24px circle, filled
`bg-primary-solid` for today, then an All day row of 18px full radius pills
tinted like the blocks. The gutter carries one `text-chip` label per hour and the
now time in an 18px `bg-primary-solid` chip, which hides the hour label under
it. A day column is a named region with a faint hour line per hour (42% of
`border-soft`), no half hour line, a weekend tint (`--cal-weekend`) and a 4.5%
primary tint for today. The now line is 1px `bg-primary` across every day, full
over today with its 7px dot and at 30% over the others; it sits behind the
blocks, so it never crosses the time of a card. `danger` never marks time.

A meeting block sits at its start and spans its length at 64px an hour. It has
no border: a flat tint of its identity colour (`--cal-tint`, 30% dark and 21%
light, `--cal-tint-past` 14% and 11%, `--cal-tint-selected` for the open one)
over `bg-background`, a 3px bar on the left, and a 1px `bg-background` ring that
separates stacked blocks. The title is 13/16 at weight 500 and wraps to two
lines when the block is tall enough; the time sits on its own `text-meta` line
(tabular, muted) from 44px of height, and follows the title when the block is
shorter. A block up to 34px tall is one row with no fill, and takes the fill only
when it overlaps another block or is selected. A lane under 104px drops the
inline time. The state is a dot mark with a tooltip, never a word. `hasCallLink`
draws the link mark at rest, and transcript and report marks follow the time;
marks drop under 60px of lane. `isJoinable` with `onJoin` draws Join on a block
over 42px tall and 176px of lane. `phase` and `reply` set the look through
`blockLookOf`: past is the lighter tint with `muted-foreground` text and a bar at
55% (never an opacity on the block), live is a `primary` tint and bar with a
pulse and Join, soon a `warning` tint and bar with its minutes and Join, waiting
and maybe are diagonal stripes in the identity colour with a 1px outline and a
full bar, declined and cancelled are struck, with no fill and a muted bar. A block
with `isBand` (busy and focus time) is a neutral band the full width of the
day behind the meetings: it never takes a lane, it names itself only where no
meeting covers it, and its tooltip says the rest. `blockLayoutOf` places the
meetings by the `overlap` mode of the fit. In Week blocks that overlap stack: the
first takes the column, the second sits above it 16px to the right (6px in a
column under 140px) and ends on the same edge, and it drops up to 24px so the
title of the first stays whole. Past two, a `+N` pill (26px wide, 20px in a
narrow column) sits at the top of the pile, 4px from it. In Day blocks sit in
lanes of at least 240px, four at most, with the same pill for the rest. The pill
and the all day `+N` are one primitive, `WeekGridMoreButton`: it owns an anchored
popover of 328px that `renderMore` fills, and closes on a pick. With `onSelect` each block is a button
named by its `ariaLabel` that hands back its element,
and `selectedKey` marks the open one. The viewport opens at `scrollToMinute` and
again when `scrollKey` changes. The Calendar Week and Day views are its one
reader; scenes `week-grid-dark` and `week-grid-light` show it.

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
  There is no clock form ("2:37"). A run step clock counts execution only, never the
  time spent waiting on you: a tail that names `stepAgentId` reads the same
  active time as the step row (`agentActiveClock` over `agentActiveTime` in
  `features/workTreeModel`, from the `WorkTimeContext` source), so the row and
  the tail always show one value, and it draws no clock without that source. A
  tail that waits for your answer draws no clock. Only an operation with no
  wait in it (a cleanup, a history rewrite, a fix run) keeps `useTailClock`
  ticking once a second over its own `startedAt`. Both format through
  `formatDuration`, returning `null` in the first second.

## Type scale

Features name a **type role**, never a size, a leading, a weight and a
tracking one by one. Each role is a `--text-*` token in `styles.css`, or an
`@utility` when it also sets case or family, and fixes size, a whole-pixel line
box, weight and tracking together. `cn` reads every role as a font size, so a
later role or grade replaces an earlier one and a text colour never drops it.
The list is `TYPE_ROLES` in `typeRoles.ts`.

The family is Inter: the variable Latin file in `apps/desktop/src/assets/fonts/`,
declared once as a global face in `styles.css` and first in `--font-sans`, with
the system stack behind it as the fallback. `--font-mono` stays the system mono
stack, for code only: a model name is a name, so the routing picker trigger
(`TriggerLabel`) and the inline `RoutingLabel` set it in the sans family, the
same as the Runs on row and the Defaults rows. The body turns on `calt` and sets `font-optical-sizing: auto`, so the
drawing tightens along the file's optical axis (14 to 32) as the size grows.
Tabular figures are not global: Inter's `tnum` also widens the hyphen, which
set `storefront-web` apart as `storefront - web`. `text-meta` and `text-chip`
do not force them. A number that lines up in a column (a time, a cost, a
count, a size) adds `tabular-nums` itself: `RelativeTime`, the count slots, the
`WORK_META_COLUMN` time and cost cells and every `isNumeric` `ListGrid` column
carry it, and `numbers-are-tabular.test.ts` lists the files that must. The file has no character variants and no stylistic sets, so
`cv11` or `ss01` would change nothing. `app-font-is-inter.test.ts` reads the
file's feature list and fails on a feature the file lacks. The face is upright
only, so emphasis gets a synthetic slant. The boot shell in
`apps/desktop/index.html` stays on `system-ui`, because it paints before the
stylesheet loads, and the exported report embeds the same file as a data URI.

| role           | measure              | used for                                                                                                                  |
| -------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `text-display` | 24/32, 600, -0.01em  | onboarding titles and the Impact title                                                                                    |
| `text-title`   | 18/28, 600, -0.012em | level 1: the one pane title (h1) of a surface                                                                             |
| `text-heading` | 15/24, 600           | level 2: a group title (`SectionLabel`), the title of a list surface, a popover title, h1 to h3 inside a message          |
| `text-prose`   | 15/24                | level 3, the one reading size: what a person or an agent says, markdown, artifacts, goals, comments                       |
| `text-body`    | 14/20                | running text; text with no class inherits it from the body                                                                |
| `text-ui`      | 13/20                | level 4: a row label, a field label, a card title, a control, every line of a list surface that is not its title or prose |
| `text-meta`    | 12/16                | level 5: a row help, a tooltip, a status, a time, an ordinal, a cost, a count, a second line                              |
| `text-block`   | 13/16, regular       | the title of a calendar block, on one or two lines                                                                        |
| `text-chip`    | 11/16, 500           | the label inside a chip, a badge, a key cap, a count pill, a caption under an icon                                        |
| `text-code`    | mono 12.5/20         | branch, path, command, inline code                                                                                        |
| `document`     | 15/25                | the report document body (screen and file); a reading exception, not a `--text-*` role                                    |

A group is a `SectionLabel` title and its rows on the page background:
`Band` is flat by default, with 8 between title and rows and between rows, and
`variant="card"` is the one filled surface, for a true list, with no border and
no shadow. `SectionHeader` shows its `hint` as a tooltip on the title, never as
a line. A `FieldRow` reads label `text-ui` in foreground over help `text-meta` in muted,
and every control ends on the right edge of one fixed-width trailing cell.

Nine roles, no more. What an agent says is `text-prose`; what the machine
reports about it is one `text-meta` line under it. The names `text-lead`,
`text-comment`, `text-row`, `text-row-strong`, `text-control`, `text-eyebrow`,
`text-rail` and `text-code-row` are retired: `retired-type-role` in
`forbidden-patterns.test.ts` counts them and its baseline is empty.

Mono is for code: a branch, a path, a command, a sha and code. Money, counts,
durations, percentages, ages and key letters are the sans stack with
`tabular-nums`. A file whose
`font-mono` is code is listed with a one-word reason in
`regressions/scale-rules.mono-code.json`; any other `font-mono` fails
`scale-rules.test.ts`.

`document` is the one exception to "a role, never a size": it lives in
`artifactDocument.css`'s own `--print-*` tokens, not `typeRoles.ts`, because
the report reads the same way in the app, on disk and on paper, and the paper
medium shrinks every one of its tokens under `@media print`. It never appears
outside `ArtifactDocument`.

### Five levels

Every text on a page has one of five levels. They step by size and weight
first, and by colour second.

| level | role           | measure    | colour                              |
| ----- | -------------- | ---------- | ----------------------------------- |
| 1     | `text-title`   | 18/28, 600 | foreground                          |
| 2     | `text-heading` | 15/24, 600 | foreground                          |
| 3     | `text-prose`   | 15/24, 400 | foreground                          |
| 4     | `text-ui`      | 13/20, 400 | foreground                          |
| 5     | `text-meta`    | 12/16, 400 | muted, or faint for time and counts |

`text-strong` is the one weight modifier, 600, owned by the type system (`TYPE_WEIGHTS` in `typeRoles.ts`): `text-ui text-strong` is a name that leads its row, such as the author of an activity or the host of a stand-in. It sets no size, `cn` keeps it beside a role and a colour, and the font-weight guards do not count it. A run's steps are activity rows and all read `text-ui`: the node and the state word carry the live one. `SectionLabel` draws a section label at level 2 with its count faint after it, as a span or as an `h2` or `h3`, and `PANE_RHYTHM.stack` spaces the groups of a page 32px apart.

`text-prose` is the only reading size, and `levels.test.ts` fails on a
`text-read`. `text-chip` (11/16) stays for tags and moves to 12 later. The sidebar has three
steps. A door, a session row and a rail entry are one 28px row in `text-ui`
(13, 400) whatever the glyph, with `ICON_SIZE.row` icons in hint gray at rest
(only the selected entry's icon takes its kind color), `bg-selected` plus
foreground for the selected row, and a trailing slot drawn by `countSlotText`
in faint tabular figures. The selected door keeps `text-ui`: the selected
surface says it, never a heavier weight. A group
label (Projects, Linked) is level 5, `text-meta` in faint, with 16px between
groups; a project name is level 4, `text-ui` in foreground. A branch row stays
mono in `text-code` in muted, never louder than the project name.
Nothing appears on hover; a shortcut lives in the tooltip.

`SettingChip` is the one setting of a header line: a faint label and a
`text-meta` value at level 5, no border and no chevron at rest. Hover and
keyboard focus draw the 1px border and the chevron, and an open popover keeps
both. The line sits under the title, the model in the same line. In the
status line of a run or an agent page the same setting is a fact instead: the
`fact` Button variant, a muted word with a dotted underline, the hover fill on
point and while its menu is open, no label and no border, a faint `·` before
it ("Stops after the plan · Ask first · Limit $10.00"). `SettingLookContext`
picks the look, so one setting component serves both; its tooltip says what the
word changes.
A page uses the five levels: its title is level 1 (or `text-heading` in a list
surface), its sections are level 2, its prose is level 3, its names are level
4 (`text-ui`) and its second lines, times, counts and costs are level 5. Weight
is 400, 500 or 600 and comes with the role, never a `font-*` utility. Colour
follows the three grays of the text hierarchy. A branch or a path in such a
surface is `text-ui font-mono`, listed in `scale-rules.mono-code.json` like
any other code. `levels.test.ts` reads the five sizes from `styles.css` and
fails when a file that renders `ListGrid` reaches for `text-display`,
`text-body` or `text-meta`. Scene `u31-text-levels` shows the five levels
on a title, a list with times, counts and costs, a chip and a meta line.

A role carries its weight: `text-chip` is a chip at 500. Weights are 400, 500 and 600, and
600 belongs to display, title, heading and `text-strong`. `text-chip`
carries 500 itself, so a weight utility next to a role is redundant, and
`forbidden-patterns.test.ts` counts it (`raw-font-weight`). Tracking lives only inside
the roles. A leading utility still composes with a role
(`text-chip leading-none` for a one-line badge), because the role reads
the leading before its own line box.

The raw grades (`3xs` to `2xl`) stay defined as theme tokens, each on a
whole-pixel line box, but no class reaches for them: `no-token-bypass.test.ts`
fails on any `text-xs`, `text-sm`, `text-lg` and the rest, and
`forbidden-patterns.test.ts` counts raw weights, leadings and tracking per file,
where the count only goes down. `scripts/codemods/type-roles.mjs`
(`pnpm codemod:type-roles`) rewrites the combinations that map one to one
(`text-sm font-medium` to `text-ui`, `text-3xs` to `text-chip`,
`text-sm leading-relaxed` to `text-prose`). Arbitrary sizes are covered by
[docs/styling.md](../../docs/styling.md).

Spacing sits on a 4px grid: `1`, `2`, `3`, `4`, `6`, `8` (4, 8, 12, 16, 24, 32px).
A half step (`py-1.5`, `gap-2.5`, `px-3.5`) is out, and `0.5` stays only for a
hairline. `half-step-spacing` in `forbidden-patterns.test.ts` allows none, and
no baseline lists it. `spacing-grid.test.ts`
reads `paneRhythm.ts` and `workMetaSpec.ts` and fails on a
half step, or on a row height outside 24, 28, 32, 36, 40 and 48. A one-line rail
row is `navRail.row` (32px), a two-line one `navRail.rowTwo` (48px). A session
row in the left column is 28px, and so are the pages nested under it. A
property list is `PANE_RHYTHM.property`: an 88px label column and a value
column, the label and the value's first line both 28px so their centres match,
a wrapping value flowing below, groups 32px apart (`gap-section`). `spacing-grid.test.ts`
holds the work rail and the property grid on the scale.

A session row in Sessions is drawn in [Rail and work vocabulary](design/rail-and-work.md) → Session row, hover card and switcher.

**The sidebar and every page share one first row.** The frame's first row is
40px from the top of the page sheet, its controls centred 24px down
(`PANE_RHYTHM.firstRow`, `h-10` plus `headerInset`), which is also where a
title row (`headerInset` plus `headerRow`) centres. The sidebar column starts
1px down for the sheet's edge and holds New session in that
same 40px row, so its first row and the page's first toolbar or title row have
one top and one centre on Settings, New session, the session pages, Board,
Tasks, Workflows, Chat, Impact, Monitoring, the Terminal, the Browser and the
work pages. Row 1 of a split page (`StudioRailLayout`, the Terminal toolbar, the
Browser address row and tab list, a studio band) uses the same token, so the
row grid of a page follows from it. `paneRhythm.test.ts` holds the edges, the
gaps and the first row.

The sidebar is `ShellRail` in its `sidebar` form: one fixed 232px column of rows
(`SidebarRow`, 32px, the icon, the name, one mark at the end), sectioned by
`SidebarSection` (an `Eyebrow`, never a line). The places sit at one gap. An item's
tooltip is its name and its one-sentence meaning. A pinned session is a `PinnedRow`:
the `StatusMark` of its state and a readable title that truncates; the open one is
selected. The same row lists the open sessions under the Sessions section
(`kind="open"`). `SidebarSection` takes `scroll="cap"` for a bounded list and
`scroll="fill"` for the one region that takes the room left, on `ScrollFade`. The rows draw their hover,
selection and motion once, from `SelectableRow`; a feature never adds a transition
class to them. `places-rail.test.tsx` reads the order and the width in the
`r4-column-dark` and `r4-column-light` scenes.

The foot of the sidebar is Accounts, Settings, an Update row while one waits, and the
profile row. The profile row is a `ShellRailItem` with the neutral `CircleUser`
glyph and the name the user typed, or **Set name**; with a name the row's `leading`
is an `Avatar` in its `tone` look: a round tile with one or two uppercase initials
and a tone chosen from the name (`initialsOf`, `personToneOf`), the neutral person
glyph while there is no name; never the brand
mark. It opens a menu with the name field, Guide, What's new, Keyboard shortcuts and
Report a bug. An unread release adds the `unread` `StatusDot` at its end. The sidebar
has no foot padding (`SHELL_RAIL_FOOT_PX` is 0), so the profile row ends on the
content sheet's bottom edge. An update adds one more `ShellRailItem`
above the profile row and never replaces it: `tint="primary"` paints the row
`primary-subtle` with `primary` text (`danger` on `danger-subtle` when it failed),
`isEdged` adds a `primary-edge` ring once the update is ready, and the `ring` mark
shows the download percent at the row's end. The card it opens goes to the right of
the sidebar through `placeFloating`, 12px inside the window. `useRailFootEffects`
holds the restart-when-idle and the onboarding re-read. `rail-foot-*` scenes show
the rest state and the six update states. The sidebar never resizes and saves no
width; one top bar toggle hides it.

A stat card holds its label to two lines (`line-clamp-2`), pins the figure to
the bottom of the card with `mt-auto`, and puts the delta and the hint on their
own row under the figure, never beside the label. A row of cards that carry
deltas passes `reservesDeltaRow` so the figures sit on one baseline. A card with
`onClick` is the button: it carries no arrow, tints on hover and takes
`FOCUS_RING`.

The `html` root stays 15px while any `rem` remains. `body` and `#root` are
14/20, so text with no class lands on the body role instead of 15/23.25.

### One role per job

The role follows what a thing **is**, not which file draws it. A row label is a
row label in the activity feed and in a brief, so it takes the same role in
both. The session Overview is the reference surface. Its density was tuned on
purpose. Window zoom scales every surface at once. So if another surface uses a
larger role for the same thing, the user has to choose between a comfortable
Overview and a comfortable everything else.

**Prose is the one exception. It is a reading grade, not drift.** Human and
assistant transcript messages, a markdown body and any artifact the reader came
for stay on `text-prose` or `text-body`. Making those smaller makes the app
worse. An agent conversation reads in the 880px reading column, left aligned on the
page column, and the chat room in the centred 720px measure: assistant messages take the column and a user card keeps a 48px start gap (`PANE_RHYTHM.message.user`). The chrome around prose still takes the role its job asks for. A
document pane's section label is an eyebrow even when the body under it is
prose, because `DESIGN.md` compresses chrome without limit and never the
artifact.

**Markdown references.** A stable reference `[[kind:id|label]]` (grammar in `docs/turns/session-ask.md`, reader `readStableReference`) is an inline `reference` node. `Markdown` and `InlineMarkdown` render it through `MarkdownReferenceContext`, which the app provides: the ui package knows no drawer. Without a provider, or for an unknown kind, it prints the label alone, and never the brackets.

**Markdown blocks.** `Markdown` lays a body out in sections: a heading is 8px
above its text, the blocks of a body are 12px apart and sections 24px apart, so
a heading belongs to the text after it. `h1` to `h3` take `text-heading`. A fenced block is `CodeBlockFrame`, one `bg-muted` surface with a
header row (language in `text-meta`, then **Wrap** and the host's
`CodeBlockActionsContext` actions, only where a host provides them, so Markdown
inside a button holds no button) over `text-ui font-mono` code in a horizontal
`ScrollFade`; code and tables are never clamped. Media in Markdown: an image is a
`RemoteImage` in both variants, capped at `max-h-80` in the preview variant that
comments use and a click opens it on the host through the router, never a dialog.
`<img>`, `<video>` and `<details><summary>` are read into the renderer's own
nodes (`htmlShapes.ts`), a video is a `RemoteVideo`: a `VideoPoster` row (host, **Play**, **Open on the host**)
that becomes a skeleton at 16:9 while the host answers, then a `<video>` over a `blob:`
URL released on unmount, with size and length under it once. A refusal keeps the row
with the reason, **Retry** on the play button and **Open on the host**. Without a
`loadVideo` in the loader provider the row has no **Play**. A `<details>` is a `Disclosure`. A failed image keeps its place with the
reason and **Open on the host**; no raw HTML reaches the page. Inline code is `text-code`, never
a fraction of the text size. A table (`renderTable`) has a `text-meta` header,
one hairline between rows and `tabular-nums` on a number column.
`ScrollFade` takes one of two top edges: `fade` (the default) or `line` (a
hairline once scrolled, for content that goes under a page header; the page
scroller under a `RevealRegion` takes it by default; a side list that is not the reader passes
`isPageScroller={false}` and never drives the header). Every `PaneShell` and
every `DrawerFrame` reveals: it pins the back row (a drawer's title row with its
close) and the `lead`, and lets the rest of the header step aside while you
read; a page that draws its own `PageHeader` wraps it in `RevealRegion` (with
`hasLanes` when sibling lanes share one header, as on the Board), except
the Terminal, which draws no header band (its tab row is one 40 row with Dock)
and whose output must never resize, so only its rail reveals
([styling.md](../../docs/styling.md#a-header-that-steps-aside-while-you-read)).
The title band of a reading page is 72px: 8 above (`PANE_RHYTHM.headerInset`), a
32px row (`headerRow`) and 32 below (`below.title`); a tool page passes `rhythm="section"` and has 16 below (`below.section`), 56 in all. A
meta line adds at least 16 (`headerMeta`, `min-h-4`: a chip taller than a text line grows it), and so does a place page's description line
(at least 16, `pane-description`), so a band is 72, 88 or 104 (56, 72 or 88 on a tool page) and a tab row or a
toolbar adds 36 (`PaneShell`'s `toolbar` prop draws the 36 row, and its `badge` prop
puts a quiet count chip beside the title, so Tasks is 84). `PageColumn` is 960 wide
plus its gutter and centred on every reading page; the Board, the diff and the
Terminal use `width="full"` with the same 24 gutter and the title's left edge is the
column's. `PaneTitleRow` is the only title row and its `h1` the only one at
`text-title`; every session sub page (Lead, agent, branch, artifact) fills the one
page slot of `SessionPageHead` with a `PaneTitleRow`; a document's own heading is content, not a page title
(`page-title-row` in `forbidden-patterns.test.ts` holds it at zero, and
`validate-scenes --only title-band` measures the band on the Board, the session
overview and the agent transcript).
`ScrollFade` paints its fade with the `mask-fade-x` and `mask-fade-y` utilities
and writes its fade sizes only while the content overflows, so a static artifact
page carries no inline style. The utilities reset both sizes to `0px`, so a
viewport that does not overflow never inherits the fade of an outer `ScrollFade`.

## Radius scale

One concentric family: an inner radius is the outer radius minus the padding
between them, so a popover at 8 with 4 of padding holds rows at 4.
`no-token-bypass.test.ts` rejects bare `rounded` and arbitrary `rounded-[Npx]`.
Bare `rounded` comes out at 3.75px on the 15px root, so it is always written
`rounded-sm`.

| token           | value | used for                                                             |
| --------------- | ----- | -------------------------------------------------------------------- |
| `rounded-frame` | 10px  | only the content sheet and the right drawer container; 14px in glass |
| `rounded-lg`    | 8px   | surfaces: cards, popovers, menus, bands, notices, toasts             |
| `rounded-md`    | 6px   | inputs, sidebar rows; buttons, triggers and chips are `rounded-full` |
| `rounded-sm`    | 4px   | role pill, kbd, inline code, checkbox, rows inside a popover         |
| `rounded-full`  | n/a   | buttons, icon buttons, triggers, chips, segments, page tabs, avatars |

## Elevation

Five levels plus the tooltip. A level sets surface, shadow, border and radius
together, and there is no arbitrary shadow.

| level      | surface                         | shadow      | border                        | radius                     | holds                            |
| ---------- | ------------------------------- | ----------- | ----------------------------- | -------------------------- | -------------------------------- |
| 0 frame    | `chrome`                        | none        | none                          | n/a                        | top bar, left column, rail       |
| 1 sheet    | `background`                    | none        | `frame-edge`                  | `frame` where chrome wraps | content, studio detail           |
| 2 band     | `fill` (band), `subtle` (panel) | none        | none                          | `lg`                       | groups, panels on the sheet      |
| 3 card     | `elevated`                      | `shadow-sm` | `border-soft`, hover `border` | `lg`                       | board cards                      |
| 4 floating | `floating`                      | `shadow-lg` | `floating-edge`               | `lg`                       | popovers, menus, toasts, dialogs |
| 5 tooltip  | `floating`                      | `shadow-lg` | `border-soft`                 | `md`                       | label tooltips                   |

The label tooltip is `FLOATING_SURFACE` with the `md` radius and a soft border: foreground text in `text-meta` medium, `px-2 py-1`, at most 280px wide, fading in over 120ms when motion is allowed. Its shortcut is a plain `Kbd` in the faint color. The shared `Tooltip` gives its node an `id` and sets `aria-describedby` on the trigger while it is open, unless its text equals the trigger's `aria-label`, so a screen reader never hears a name twice. `Tooltip` has no variant; a mark with two facts or more uses the fact card below. It opens on the side it is given and flips to the other side when it would cross the window edge by the gap, so it never sits under the edge or over its own target; along the edge it shifts instead. A trigger that opens a popover passes `isSuppressed` with the popover state, so its label never lies over the popover it opened.

**One hover shows one thing.** A floating surface that opens on hover (`FactCard`, the session hover card) registers with `useHoverSurface({ isActive })` and marks its element `data-hover-surface`. While one is open, every `Tooltip` outside it stays quiet and one already up closes, so a card never carries a label on top of it; a `Tooltip` inside the surface keeps working. A `Tooltip` placed inside another `Tooltip`'s trigger returns its bare child, so the outer label is the only one (a `StatusDot` `title` in a labelled button never stacks a second label). A caller that wants its own label over a card pauses the card instead: the board card pauses its hover card while the pointer is on its quick action or on the unreachable mark. A new hover surface must call the hook; `hover-surfaces-register` fails otherwise. Text that feeds a `Tooltip` is plain: a session title or an agent summary goes through `plainText` (`shared/utils`) first, because `Tooltip` itself never strips markdown (a path or code may hold `*` or `_`).

**Fact card.** `FactCard` (`packages/ui/src/components/FactCard`) is the hover card for a mark that has two facts or more, built from the session hover card: `FLOATING_SURFACE`, `p-3`, `gap-3` between parts, 320px wide, `z-tooltip`, with `pointer-events-none` so it never covers the next row. It takes data, never JSX: a `FactCardSpec` of an optional decorative glyph, a title with an optional sub, an optional state (a tone dot, the words, a pulse only for running work; `FactCardState` takes `isGlyphTrailing` to put its glyph after the words, so they start at the left edge of the title and the footnote, as the session hover card does), one to six facts (label in muted, value in foreground with tabular numbers, an optional faint note, an optional tone) and an optional faint footnote. The label column is `fit-content(40%)`: a short label takes its width, a long one (a session title) cuts at 40% of the card so the value stays in view. More than six facts throws in development and names the card; a production build shows the first six. One sentence is a `Tooltip`, text that is already visible needs nothing or `TruncatedText`. A fact card holds no buttons: the click on the trigger acts and the footnote says what it does. It opens after 500ms of rest, closes after 180ms of grace, opens at once within 300ms of another card closing (`useRestHover`, shared with the session hover card), and opens at once on keyboard focus (the rested-focus prop makes a list with arrow keys wait the rest instead). Escape closes it and still reaches the layer beneath. A touch never opens it, so the tap does what the trigger does; the tap-open prop is for a trigger whose only job is the card, and a tap outside closes it. the suppressed prop keeps it shut under an open menu. The card is `aria-hidden`: `factCardSentence` writes one sentence from the data into a node that is always mounted, and the trigger points at it with `aria-describedby`, so a screen reader hears the card once, even before it opens. The trigger must be a native element or a component that forwards `ref`, the pointer, focus and click handlers and `aria-describedby`.

**Top bar and spend cards.** The limits chip, the provider usage pill (spent, used, resets), the repositories entry (one row per repo that needs a look, five and "and N more" past six), the review throughput bar (one row per segment, the card sits on the whole bar) and each bar of the turn histogram (agents and share, the median in the footnote) wrap their trigger in a `FactCard` and send data only. A row in the Now popover opens the real session hover card in its facts-only form instead of a one line tooltip. `fitCardRows` (`shared/utils`) is the one place that keeps a card at six rows.

**Git and review cards.** A check row opens a card with its name, the result as the state and the time it took, and a footnote that says where the click leads (the log, the checks page or the Debugger); it never shows the address. A history mark that takes in, folds into or renames a commit opens a card with a row per taken commit, or the new name, and the plain reason in the footnote; a mark with no extra fact stays a one line label. The plan line's conflict mark opens a row per conflicting file when there are two or more, and no tooltip for one file because the line already names it. A diff file header shows the file name as the title with its status, folder and rename source as rows, and an artifact state badge shows its label, the detail as the state and the reason in the footnote. A footnote wraps onto a second line instead of cutting. Each builds its `FactCardSpec` in a pure function next to the component (`checkCardOf`, `historyMarkCardOf`, `conflictCardOf`, `fileCardOf`, `artifactStateCardOf`).

**Rail, chat and session cards.** The routing label and the routing model block open a Routing card with Provider, Model, Effort and, when the run left the plan, the plan sentence in the footnote; `routingLabelModel` returns that `card` and no joined `tooltip` string. A pinned session in the icon rail opens the real session hover card after a 500 ms rest, in its facts-only form. A chat's session mark lists one row per linked session with its stage (`chatSessionCardOf`). The Ask answer footer opens a card with Cost and Read (`askReplyDetail` returns rows, and no card when it has none). The work time cell gets Running, Active, Usually or Most finish within, a Cost row and the basis in the footnote, with "Longer than usual" as the state; `WorkTime` carries `facts` and `footnote` beside the `detail` sentence other chips read.

**Tooltip kinds guard.** `tooltip-kinds` counts, per file, a `Tooltip` or `OptionalTooltip` whose `content` is JSX (inline or a variable declared in the file), a `content` that joins facts (`·`, `joinFacts(`, `.join(`), a `content` that greys its text (`text-faint-foreground`, `text-muted-foreground`), and `variant="card"`. It is a plain ban with no baseline: any count fails the test, with the kind to use in the message. A `Tooltip` has no `variant`, so a hand built card has no primitive to hide in. Two facts on one label go on two lines (`\n`, the label keeps line breaks) or into a `FactCard`. `floating-surface-is-one-constant` covers the label `Tooltip` and `FactCard` too: both paint `FLOATING_SURFACE` and neither sets a `bg-floating` fill (the `FactCard` parts set no fill or shadow at all).

**Text that is already visible.** A tooltip never repeats what the screen shows. A branch name, a title or a row label that fits has no tooltip; one that can be cut goes through `TruncatedText`, which opens the full text only when the element is cut. A reason that must stay readable (the Auto blocked tail) passes `lines={2}`: it wraps to two lines before it is cut, and `isFocusable` puts it in the tab order only while it is cut so the keyboard opens the same tooltip. A title cut inside an `InteractiveRow` (the Auto child card, a run tree row, an artifact row, a plan part) opens its tooltip like any other: the row lets `TruncatedText` take the pointer and passes a click on it to the row, so the row stays one click target. A cell of a `ListGridRow` without its own tooltip is a `TruncatedText` too, so a cut cell shows its whole text. A control that falls back to its own visible text (`MessageAction`, `RecordActions`) shows a tooltip only when it has something else to say, such as a blocked reason, through `OptionalTooltip`. A native `title` attribute is never used: the `native-title` baseline is empty and the guard is a ban, so a reason on a disabled control or a status line goes through `Tooltip`. There is no term hint component: a word that stays on screen gets a `tooltip` on its option, and a definition with facts is a `FactCard` with one row. Where the state word sits inside a row that already has its own tooltip (the timeline state line), only the inner mark keeps it.

Outside the tooltip, `shadow-md` belongs only to a dragged card.

**One floating surface.** Level 4 is the constant `FLOATING_SURFACE`
(`rounded-lg border border-floating-edge bg-floating shadow-lg`, from
`packages/ui/src/floatingSurface.ts`). `floating-edge` is `border` in dark and
transparent in light, where the 1px ring inside `shadow-lg` draws the edge;
`Dialog` takes the same edge. `Popover`, `ContextMenu`,
`MenuChoicePanel`, `MenuSubmenuPanel` (a row with `children` opens its rows beside it: ArrowRight opens, ArrowLeft closes and returns focus to the row, Escape closes the whole menu), the crumb menu, the history arrow menu, the session hover
card, the session switcher, the update arrival card and the delete confirm
take it as it is; a site adds layout and padding only, never a border, a fill or
a shadow of its own. So do the find bars, the selection bars and their confirm,
the bulk undo bar, the quick actions popover, the palette panel, the question
pill, the toast overflow chip and the drag ghost of the history. A tone may
change the border colour (`border-danger`) and a pill may change the radius
(`rounded-full`); nothing else leaves the constant. `floating-surface-is-one-constant`
fails on any tsx file that writes `bg-floating` without importing it, bar a
fixed list that only falls: the inline rename
field, the `Dialog` surface table and the mock scenes.

**Drop marks.** One component, `DropMarks` (`dropRoom/`), draws every drop in the stage and the dock with four marks and no words. The **edge bar** is a line on the edge a panel can go to: 2px at 56% of the text colour (`drop-edge`) while quiet, 3px primary (`drop-edge-armed`) when the pointer is in its hit area, a 1px halo of the background colour on both sides, 12px short of each end and 4px inside the cell (`dropEdgeBarOf`). The **landing** (`drop-landing`) is the exact rectangle the commit produces, from the same function the drop runs: a 2px primary stroke inside, an opaque `landing-wash` fill (14% primary over the background, so it reads in light as in dark), the `--radius-frame` radius, a 1px background ring. The **insert line** (`drop-insert`) is 2 by 24px in a tab strip, with the head under it washed (`drop-wash`, primary at 14% over the head, so the tabs stay readable through it; none under forced colors). A **replace** is the landing inset 4px inside the target cell, with the radius reduced by 4px. Only a target the layout model can honour is drawn (`paneMarksOf` asks the judge), only the ones near the pointer (`paneNearMarksOf`), and the edges that face each other across a gap are one bar in the gap, and every mark is at least 3:1 on the background, the drawer and the shell in both themes (`drop-marks.test.ts`). Under forced colors the bars and the line are `Highlight` (the quiet bar `CanvasText`) and the landing is a 2px `Highlight` border on `Canvas`. Marks fade in by opacity in `--duration-quick`, quiet to armed is a colour change, and nothing animates `left`, `top`, `width` or `height`; under reduced motion they appear in place. Dashed borders stay for files dragged from the system (`drop-zone`).

**Make room.** The cell under the pointer is not marked by a card: after 80 ms of hover intent the cells move to the rect the drop will really give them (in the dock the places the next layout solves, the lifted panel included; on the stage the exact landing rects of the tree, also for a dock guest) and the landing sits in the space they open. `useDropMakeRoom` is the one owner of that move for the stage and the dock (the dock calls it through `useDockLiveRooms`, which moves the dock panes, the page and the session cells to the places the next layout gives them; a torn Terminal shell calls it through `useDockPaneRoom`): a `transform` plus width and height in `--duration-base` and `--ease-enter`, put back when the pointer leaves, on Esc or when the cell goes, and applied with no transition under reduced motion. No feature writes its own copy of it.

**Drop chip.** `DropChip` is the one chip, glued to the pointer 12px right and 16px below it and flipping near the window edges: the title of what is dragged, and under it the result in the developer's words once a target is armed, each on one line cut with an ellipsis at 288px; the chip takes its own width, so a flip at the right edge never squeezes it. It sits on the `drop-chip` utility (`floating` at 76% over `blur(14px) saturate(1.5)`, opaque and unblurred under reduced transparency, a `CanvasText` hairline under forced colors) with `shadow-lg` and `floating-edge`. The one live region (`data-drop-live`) carries the same words for a screen reader, for the pointer and the keyboard alike.

**One width scale.** A floating surface is 240px wide when it is a menu (never
under 200), 320 or 384 when it is a popover, 500 when it is a studio panel (a
form in a popover), 360 when it is a toast, 320 when it is the hover card and
420 when it is the session switcher. Nothing else. The four popover widths are named once in `@goodboy/ui`:
`POPOVER_WIDTH_PX` and `POPOVER_WIDTH_CLASS` hold `compact` 240, `standard` 320,
`wide` 384 and `studio` 500, and a `useDropdown` call reads its `width` and
`expectedWidth` from them instead of writing a pixel value. A popover never
carries a hand-measured height: `useDropdown` measures the open panel and caps
it with `maxHeight`, so a row or header that changes height cannot leave a gap
or clip. Any other wide panel is the exception, listed in
`regressions/popover-widths.baseline.json`, which counts the off-scale widths
per file and never lets one grow. A suggestion list that sits on top of a composer is
bounded to the studio width and never runs the width of the composer. A popover opens
below its trigger or flips above it when the room below is smaller, and shifts along the
edge to stay at least 8px inside the window; `tooltips-and-popovers.test.tsx` proves it
for the model picker, the run settings and Asks you, a row menu and the trigger label.

**One placement rule.** `placeFloating` places every popover, menu, context menu,
tooltip and side card. The host gives the side: under a bar or a row, right of the
left rail, left of the right tool rail. The alignment follows the anchor, start
by default and end when the end edge belongs to the trigger; a popover is never
centred on its trigger (a tooltip is). The surface flips to the opposite side when
its side is short and the other side has more room, slides along the other axis
to stay inside the window margin, and gets the room left as its `maxHeight`, so a
long list scrolls inside while its head and foot stay put. A card that keeps its
end on the anchor grows up from it; taller than that room, it hangs from the
anchor top instead. The margin is the shell gutter, `SHELL_GUTTER_PX` (12px), the
same for every popover, menu, context menu, update card and report sheet; no
surface keeps a margin of its own. Tooltips and side cards keep 8px.
`placeFloating.test.ts` holds the cases: the rail foot, the bell, a flipped menu,
a list taller than the window, a right rail tooltip and the pointer menu.
`barPopoverGutter.test.ts` opens every bar popover and both rail foot cards in a
1024 by 700 window and checks each stays 12px inside every edge, the bell and
Now on their end edge, the history lists on their start edge.

**Side cards place with `useFloatingPlace`.** The session
hover card opens beside its anchor through `useFloatingPlace`, which wraps
`placeFloating` (side `right`, alignment `start`, an 8px gap and edge, flipping to
the left when the card does not fit). It paints nothing until the first
measurement and measures again on a resize and on a scroll of any ancestor
(capture), skipping a scroll inside the card itself. A new hover card or flyout
calls the hook; it does not copy the clamp.

**A layer that stays open floats through `AnchoredLayer`.** A list or a line
that hangs off its box while the box shows (the composer quick actions, the
queued hints line, a failed workspace switch) is never `absolute` inside it:
a clipping parent would cut it. `AnchoredLayer` portals it to the popover
layer and places it from the element it is rendered in, through
`useFloatingPlace` with side `top` or `bottom`, start aligned, a 4px gap and
`SHELL_GUTTER_PX` (12px) from every window edge. It can take the width of its
box under a scale width (`isAnchorWidth`, `maxWidth`). The `absolute-popover`
forbidden pattern holds the hand-made kind at zero.

## Spacing scale

The base is `4px`, set in px and never in rem. Every utility comes out as
`calc(4px * n)`. So the smallest step on the scale (`0.5`, a 2px gap) is still
a whole pixel, and so is every step above it.

A rem base breaks that. The root font size is 15px, which turns the same scale
into a 3.75px grid and puts most boxes on a fractional pixel. You cannot see
it until something animates. An element with a running transition gets its own
compositing layer and is drawn on the device pixel grid. So a fractional box
snaps to whole pixels when the transition starts, and snaps back when it ends.
That shows up as a one pixel bounce on every icon in the column.

On top of the base sit six roles. Each has a name, and a name says the role to
whoever reads the diff.

| Role     | px  | Written as                               | Used for                                                                                   |
| -------- | --- | ---------------------------------------- | ------------------------------------------------------------------------------------------ |
| hairline | 2   | `gap-0.5`, raw                           | stacked rows that almost touch                                                             |
| inner    | 4   | `gap-1`, raw                             | an icon and its text inside one control                                                    |
| tight    | 8   | `gap-tight`                              | a label and its field or value, rows of one list, chips, a section heading and its content |
| default  | 16  | `gap-default`, `p-default`, `pb-default` | fields of a form, cards in a grid, related blocks, the padding of a card or a drawer       |
| section  | 32  | `gap-section`, `pb-section`              | between sections, a reading page head and its body                                         |
| inset    | 24  | `px-inset`, `pb-inset`, `py-inset`       | the side and the bottom of a page, the top and bottom of a dialog                          |

The names live in the `@theme` block of `apps/desktop/src/styles.css`
(`--spacing-tight`, `--spacing-default`, `--spacing-section`, `--spacing-inset`),
which is the one source. `SPACE_PX` in `packages/ui/src/paneRhythm.ts` mirrors
them for code that does arithmetic, and `cn` knows them, so `cn('gap-2', 'gap-tight')`
keeps one class. `spacing-tokens.test.ts` compares the three.

### The spacing rules

Five rules cover every box on a page. Each one names the guard that fails the
build, or says there is none.

| Rule                                                                                                                                                                                                | Guard                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Space between blocks and inside a surface comes from three named steps: tight (8), default (16) and section (32). Write the name (`gap-tight`, `p-default`, `pb-section`), never the raw number.    | `raw-layout-spacing`, `spacing-tokens.test.ts`, `page-gap-values`                     |
| No `gap-3` (12px) and no in-between value: 12, 20, 24, 28, 40 and 48 are not steps between siblings. The 12 stays only as the lateral `px-3`, `pl-3` or `pr-3` of a control or a one-line row.      | `gap-off-scale`, `padding-off-scale`, `scale-rules.test.ts`                           |
| A heading sits tight (8) above the content it names, and section (32) below the previous section, so it belongs to what follows.                                                                    | no guard yet                                                                          |
| Spacing is checked on both axes. Gaps give the vertical rhythm; edges give the horizontal one: items in a column start on the same left edge, and blocks in a row share their top edge.             | `column-edges.test.ts` for the left edge, no guard yet for the top edge of a row      |
| The parent's `gap` owns the space between siblings. Padding is only the inner space of a surface (a card 16, a body row 8 to 12, a page head the 24 inset with 32 under the title), never a spacer. | `sibling-margin` for margins and `space-*`, no guard yet for padding used as a spacer |

The names of hairline (2) and inner (4) belong to the inside of one control, and
the inset (24) is where a page edge sits, so none of them is a step between
blocks. The window's own side margin follows the same names: the shell's right
inset and the top bar's side padding are both `tight`.

The 12 is not a gap and not a card padding. It stays only as `px-3`, `pl-3` and
`pr-3`, the lateral padding of a control or a one-line row. `gap-3`, `gap-5`,
`gap-6`, `p-3`, `py-3`, `pt-3`, `pb-3`, `p-5`, `py-5` and `pb-5` are gone, and so
are 20, 28, 40 and 48. A spacing name is a gap or a padding, never a size:
`size-tight` and `w-section` fail.

Four guards hold the scale, each with a baseline that only falls:

| Guard                | Where                                           | Fails on                                                                                                 |
| -------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `gap-off-scale`      | `scripts/rules/forbiddenPatterns.mjs`           | `gap-3` and `gap-6`, with `gap-x`, `gap-y` and a variant prefix                                          |
| `padding-off-scale`  | `scripts/rules/forbiddenPatterns.mjs`           | `p-3`, `py-3`, `pt-3`, `pb-3`, `p-5`, `py-5`, `pb-5`, `pl-7`, `pb-10`, `pb-12` and the like              |
| `raw-layout-spacing` | `scripts/rules/forbiddenPatterns.mjs`           | a raw `gap-2`, `gap-4`, `gap-8`, a raw `p`, `px`, `py`, `pt` or `pb` of 4, 6 or 8, a name used as a size |
| `page-gap-values`    | `__tests__/regressions/page-gap-values.test.ts` | a page folder with more than three gap values between blocks                                             |

`scripts/spacing-codemod.mjs` renames the on scale classes and applies the audit
fix for the off scale ones, folder by folder. It runs as a dry run unless you pass
`--write`.

## Icon ladder and row scale

An icon is one of five sizes, `ICON_SIZE` in `packages/ui/src/iconSize.ts`
(imported from `@goodboy/ui`, never re-exported from a domain file), and
nothing else: no numeric `size=` on an icon, in a prop, a default parameter or a
ternary. `icon-size-uses-a-token.test.ts` scans the app and `packages/ui`.
An icon never shrinks in a flex row (the base layer sets `flex-shrink: 0` on
every `svg`). Beside text that can wrap, the row is `items-start` and the icon
sits in a `h-[1lh]` box, so it lines up with the first line.

| token               | px  | used for                                                  |
| ------------------- | --- | --------------------------------------------------------- |
| `ICON_SIZE.mark`    | 10  | a glyph inside a chip, a dot, the xs and 3xs controls     |
| `ICON_SIZE.row`     | 12  | the leading or trailing glyph of a row, a trigger chevron |
| `ICON_SIZE.control` | 14  | buttons, menu triggers, rail tabs, form adornments        |
| `ICON_SIZE.notice`  | 16  | the tone icon of a `Notice`, the `DogMascot` default      |
| `ICON_SIZE.hero`    | 18  | empty states, studio headers, choice tiles                |

Weight is one rule, `ICON_WEIGHT` in the same file: bold at `mark`
and `row` and on a check mark, regular at `control`, `notice` and `hero`, so
every icon draws a line about 1px wide. Bold is drawn as the regular outline
widened by a round stroke ([iconography.md](../../docs/iconography.md#sizes)). A call site passes the token, never a
literal; `iconWeightOf({ size })` picks it from the size, and `IconButton`
uses it.

One size per place, so a column never mixes sizes:

| Place                                                 | Size      | Notes                                           |
| ----------------------------------------------------- | --------- | ----------------------------------------------- |
| Places rail (New, places, Settings)                   | `hero`    | `ShellRailItem`, regular weight                 |
| Sessions row trailing marks                           | `row`     | `StatusMark` glyphs in the 16px box             |
| Tools rail (Terminal, Browser, Scripts, Ask, Monitor) | `notice`  | icon over its caption, both centred on the rail |
| Page and session header actions                       | `control` | `IconButton` `sm` and `md`                      |
| List and table rows                                   | `row`     | leading and trailing glyphs                     |

## Status marks

`StatusMark` (`packages/ui/src/components/StatusMark/`) is the one trailing
mark of a session row: every Sessions row and switcher row draw it, and other
surfaces take it as they move to it. It is one 16px box
(`size-4`), the drawing centred in it on both axes, and one mark per box:
never a glyph inside a second ring, never a dot on its corner. The spec is
`{ kind: 'state', state }`, `{ kind: 'dot', tone }`, `{ kind: 'count', tone, text }`
or `{ kind: 'empty' }`; `label` names it (`role="img"`), otherwise it is hidden
from the reader. `STATUS_MARK_DRAWING` in `statusMarkSpec.ts` is the table.

| Family        | Meaning        | Mark       | Drawing                                       | Tone                                      |
| ------------- | -------------- | ---------- | --------------------------------------------- | ----------------------------------------- |
| Ring          | still moving   | `running`  | 12px ring, info arc turns (`spin-border`)     | info                                      |
| Ring          | still moving   | `merging`  | 12px ring, primary arc turns                  | primary                                   |
| Ring          | not started    | `queued`   | `CircleDashed`                                | faint                                     |
| Bare glyph    | asks you       | `question` | `MessageCircleQuestionMark`                   | warning                                   |
| Bare glyph    | asks you       | `approval` | `Hand`                                        | warning                                   |
| Bare glyph    | asks you       | `budget`   | `Wallet`                                      | warning                                   |
| Bare glyph    | asks you       | `alert`    | `TriangleAlert`                               | warning                                   |
| Bare glyph    | asks you       | `ready`    | `Play`                                        | warning                                   |
| Circled glyph | settled        | `failed`   | `CircleX`                                     | danger                                    |
| Circled glyph | settled        | `done`     | `CircleCheck`                                 | success                                   |
| Circled glyph | settled        | `approved` | `CircleCheck`                                 | success                                   |
| Circled glyph | settled        | `merged`   | `CircleCheck`                                 | merged                                    |
| Circled glyph | settled        | `closed`   | `CircleSlash`                                 | faint                                     |
| Circled glyph | settled        | `stopped`  | `CircleStop`                                  | muted                                     |
| Circled glyph | settled        | `skipped`  | `CircleMinus`                                 | faint                                     |
| Dot           | something new  | `dot`      | 6px dot                                       | unread, primary, warning, danger, neutral |
| Count         | how many       | `count`    | the number alone, `text-chip` tabular, no dot | warning, danger, or faint for neutral     |
| Empty         | nothing to say | `empty`    | the empty box, so titles keep one right edge  |                                           |

The circle carries meaning only where something moves: a ring is progress. A
mark that asks you is one bare glyph in warning; a settled outcome is a single
circled glyph, the circle part of the glyph, never a container. Glyphs
are `ICON_SIZE.row` with the row weight.

A session row picks one mark (`sessionMarkOf`): what asks you or failed, then
running, then the unread dot, then the settled glyph, then empty. A place on
the rail picks one (`railMarkOf`): Board's needs-you count, Tasks' unread dot,
else nothing.

A row of an activity log does not take a `StatusMark`: its state is the
`WorkNode` on the rail, drawn with the quiet look, and the row is an
`ActivityRow` ([rail-and-work.md](design/rail-and-work.md#quiet-nodes)).

One glyph has one import spelling, the one `conceptIcons.ts` uses
(`TriangleAlert`, `CircleAlert`, `CircleX`, `CircleCheck`,
`SquareArrowOutUpRight`). `lucide-one-spelling-per-glyph.test.ts` fails on the
old aliases. Three glyphs mean failure, each in one place: `CircleAlert` for a
`Notice` of tone danger, `TriangleAlert` for a danger zone, `CircleX` for a
failed run. `ArrowUpRight` means open in a larger view (a drawer's open as page)
and is never an external link: that is `SquareArrowOutUpRight`.

A brand mark (`DogMascot`, `IntegrationGlyph`, `BrandGlyph`) takes its own pixel
size and is not an icon here. A row, one line or a menu row, is 24, 28, 32, 36,
40 or 48px high, and a resized row keeps its hover and focus states
(`ROW_INTERACTIVE`). `row-heights-on-the-scale.test.ts` fails on a height between
22 and 48px that is not on that list.

### Ring

`Ring` (`packages/ui/src/components/Ring.tsx`) is the one progress ring: a track
and a clockwise arc from the top around the children it receives, 24px by
default and any `size` for a bigger mark. It has three modes. A `fraction` from
0 to 1 draws a determinate arc that eases with `--duration-base` and
`--ease-enter`. `isIndeterminate` draws a quarter arc that turns once per
`--loop-spin` and stays still under reduced motion. A null `fraction` draws the
track alone. The `tone` is neutral, warning or danger. A feature never draws its
own ring: the usage gauge, the agent nodes of the agents card and the trace use
this one.

### Usage gauge

`UsageGauge` (`packages/ui/src/components/UsageGauge.tsx`) is the one reading of
how much of a provider window is used: a `Ring` around the logo it receives as
children, with no text. The ring stays neutral,
turns warning from 80% (the `LIMITS_WARNING_FRACTION` of Impact) and danger when
the provider is out, drawn as a full ring. A null share draws an empty neutral
ring. The caller passes the share, the tone and a label (`role="img"`, the
tooltip); the arc's easing belongs to `Ring`, and a caller
never adds its own transition. A feature never draws its own ring.

## Gap scale

One limited scale where each step has a meaning. Never an arbitrary value, and
never 12, 20, 24, 28 or 40px between siblings.

| Role     | px  | Written as    | Separates                                                                       |
| -------- | --- | ------------- | ------------------------------------------------------------------------------- |
| hairline | 2   | `gap-0.5`     | stacked rows that almost touch                                                  |
| inner    | 4   | `gap-1`       | an icon and its text inside one control                                         |
| tight    | 8   | `gap-tight`   | a label from its field or value, the rows of one list, chips, controls in a row |
| default  | 16  | `gap-default` | the fields of a form, cards in a grid, related blocks                           |
| section  | 32  | `gap-section` | sections, a reading page head from its body                                     |
| inset    | 24  | `px-inset`    | not a gap: the side and the bottom of a page, a dialog                          |

A page uses tight, default and section between blocks. Two sections never sit
24 and 32 apart on one screen.

`gap-3` and `gap-6` are banned for siblings: `gap-off-scale` counts them and
the count only falls. `gap-5`, `gap-7`, `gap-10` and their `gap-x`, `gap-y`,
`space-x` and `space-y` twins fail `scale-rules.test.ts`. A raw `gap-2`,
`gap-4` or `gap-8` is written with its name, which `raw-layout-spacing` counts.

## Column edges

A page lines up on both axes. The gaps give the vertical rhythm. The column
edges give the horizontal one: the head title, the section headings, the text of
a row, the content of a card and the right edge of the actions all sit on the
same x. `EDGE_PX` in `packages/ui/src/paneRhythm.ts` holds the numbers, measured
from the edge of the pane.

| Token                | px  | Who uses it                                                                                            |
| -------------------- | --- | ------------------------------------------------------------------------------------------------------ |
| `EDGE_PX.text`       | 24  | the x of the head title, a section heading, the text of a row, the content of a card (`px-inset`)      |
| `EDGE_PX.actionsEnd` | 24  | the right edge of the actions column of a head, a row or a card, from the right edge of the pane       |
| `EDGE_PX.cardBleed`  | 16  | how far a card fill reaches past the text x: the card padding (`p-default`), so the fill starts at x 8 |
| `EDGE_PX.rowBleed`   | 12  | how far a row hover fill reaches past the text x: the row padding (`px-3`), so the fill starts at x 12 |

The rule is one sentence: text sits on the page inset, and a surface paints
outward from the text by its own padding. A card whose content starts at 24 has
its fill start at 8, which is on the 8px grid. A row hover is a state, not a
block, so its edge at 12 is the one place the grid does not apply.

A surface bleeds with an inset layer, `before:absolute before:-inset-x-4` for a
card and `before:-inset-x-3` for a row. It never bleeds with a margin, because
`sibling-margin` counts a negative margin like any other. The row height stays
28, 32 or 48, and every block still ends on the 8px grid.

How the numbers were chosen. The session Overview column was read from its
classes: the page body sits on the 24 inset, a `SectionHeader` starts at the
column edge, and a card (`p-4`) fills from the column
edge, so its text starts 16 in. The heading and the card text are on two x
today, which this table removes. No browser was available to measure the demo
scene, and jsdom has no layout, so no test measures pixels. Re-measure the
column in the demo with `?scene=overview-full` when a page unit lands.

`column-edges.test.ts` reads source for each folder that holds a `<PaneShell`.
It counts the side padding a page file sets that is not `px-inset`, and a `px-3`,
`pl-3` or `pr-3` on a `button`, `Button` or `IconButton`. Each count has a
baseline per folder, and the area units lower it.

## Page frame

The tokens behind the rules in [DESIGN.md](../../DESIGN.md) → One frame for every
page. Pages read them, never their own pixels. [docs/styling.md](../../docs/styling.md)
holds the mechanics.

| Token                                   | Value                              | What it spaces                                                   |
| --------------------------------------- | ---------------------------------- | ---------------------------------------------------------------- |
| `PANE_RHYTHM.firstRow`                  | `h-10 pt-2`                        | the frame's first row: sidebar, rails and the head's title row   |
| `PANE_RHYTHM.head.trail`                | `h-6` (24)                         | a detail head's trail: name, crumbs, New and Close icons         |
| `PANE_RHYTHM.head.rows`                 | `gap-tight` (8)                    | the trail, the title row, then the tabs                          |
| `PANE_RHYTHM.head.inset`                | `py-tight` (8)                     | a session head: the same above and below, open and folded        |
| `PANE_RHYTHM.below.title`               | `pb-section` (32)                  | a reading page head, before the body                             |
| `PANE_RHYTHM.below.section`             | `pb-default` (16)                  | a tool page head (`rhythm="section"`), before the body           |
| `PANE_RHYTHM.head.block`                | `gap-tight` (8)                    | blocks of a page header: title and meta, tabs, toolbar           |
| `PANE_RHYTHM.transcript.turns` / blocks | `gap-section` / `gap-default`      | turns of a transcript, then the blocks inside one turn           |
| `--measure`                             | 720px                              | prose, the chat room (`PageColumn width="measure"`)              |
| `--reading`                             | 880px                              | an agent conversation: transcript and composer                   |
| `--column-max`                          | 960px                              | the page column (`PageColumn`)                                   |
| full                                    | the pane                           | the Board, the Terminal, the Browser (`PageColumn width="full"`) |
| `sticky-surface-head`                   | 86% over `blur(8px) saturate(1.2)` | the whole sticky head as one surface, painted once by the page   |

A page gets its width from `PAGE_MEASURE` in `frameGeometry.ts`, and
`columnContract.test.ts` fails on a width or a centring a page picks itself. A
session page puts its head in `SessionHeadFrame`
(`apps/desktop/src/features/session/components/`), which also owns the `lead`
slot for a left rail (Files, Agents) and the `aside` slot for the right.

**Panels.** From the page to the window edge: the detail panel, the tool dock,
the tools rail. `DrawerColumn` draws the detail and the dock; `DrawerDockBox`
keeps the rail as its last child, pinned to the window edge, and a tool opens
to its left. `TOOL_RAIL_WIDTH_PX` owns the rail's width (56, or 44 with icons
only under a 1100px window), and `DRAWER_GUTTER` is the 12px shell gutter
between containers.

- The dock and the rail share one `drawer` surface (see Surface ladder), flush
  with the window edge, with `frame-edge` and `rounded-l-frame`. A right drawer
  is its own container, never a card inside the sheet.
- The detail panel (artifact, Scripts, plan part, check analysis, transcript)
  is a second container between the page and the dock, on the page's
  `background`, `rounded-frame` with a `frame-edge` border on four sides. Both
  can be open together.
- A `DrawerFrame` takes the surface of the container it sits in
  (`bg-panel-surface` over `panel-on-page` or `panel-on-rail`, pinned header
  `sticky-surface-panel`), so it never paints a third step.
- A side drawer reserves 464px of page content plus gutters, a reader 560px;
  `drawerLayoutOf` excludes the tool rail's measured width as a content inset.
  A panel pushes the page while it leaves the page that minimum, narrowing
  toward its own minimum first (`dockLayoutOf`). Under that the detail alone
  lies over the page while the tools keep pushing, then every panel does, and
  over the page both add `shadow-xl`.
- A floating panel is never modal: no veil, the page stays live, and the rail
  stays visible.
- A panel opening or closing eases its own width through `useLayoutMotion` (the same
  motion as every committed layout change, `DURATION_BASE_MS`, `ease-enter`), and the
  page follows the column. No class carries a width or height transition for it.
  `prefers-reduced-motion` plays none.

The numbers and the thresholds are in
[docs/styling.md](../../docs/styling.md#the-window-grid).

## Action intent

A `Button` carries an `intent` next to its variant. One map,
`actionIntentOf({ verb })` in `features/actions/actionIntentOf.ts`, gives every
action verb its intent, and `actionButtonLookOf` turns it into the intent and
variant a call site passes. The `action-intents` scene shows every pair.

`isBusy` on a `Button` keeps the variant's live colours and draws the busy ring
of [feedback.md](./design/feedback.md) → Action feedback: `aria-busy` and
`aria-disabled`, no `disabled` attribute, and `busyLabel` in place of the label.

| Intent        | Verbs                                         | Filled                                 | Outline | Quiet |
| ------------- | --------------------------------------------- | -------------------------------------- | ------- | ----- |
| `primary`     | push, open PR, merge, review, run, continue   | the one next step of the row or header | no      | no    |
| `neutral`     | everything else                               | no                                     | yes     | yes   |
| `caution`     | rebase, force push, reset, rewrite history    | only inside a confirm                  | default | yes   |
| `destructive` | remove worktree, delete branch, discard, stop | only inside a confirm                  | default | yes   |

A new action verb is added to the sets in `actionIntentOf.ts` in the same change
as its label, and its label follows the rule in
[docs/concepts.md](../../docs/concepts.md) (a verb and an object, never a
metaphor). A call site never picks an intent by hand: it asks `actionIntentOf`
or `actionButtonLookOf`.

Stop has one look everywhere: destructive and quiet, whatever variant the call
site asks for (`isStopVerb`). A neutral intent never fills: `Button` draws a
`primary` variant with the `neutral` intent as the outline. A caution confirm
(rebase, reset) passes `role="caution"` to `ConfirmPopover`, which fills its
confirm button in the caution tone and focuses Cancel first. The
`toned-verbs-take-their-intent` guard fails a Rebase, Reset, Discard, Delete or
Stop button that takes no intent.

Success is a state, never a button. Only caution and destructive use a tone,
and only on the outline or quiet variant at rest. A row and a header hold at
most one filled button. `ButtonVariant` `primary` is the filled look, `secondary`
the outline look, `ghost` and `quiet` the quiet look.

## Color and tone resolution

- **One tint helper, one stage map.** Tones go through `tintClasses(tone)`.
  Stage colors go through `STAGE_TONE`. No per-file tone maps.
- The stage tones: attention `warning`, running `info`, in review `success`,
  done `merged`, building neutral.
- Each tone keeps one job: `primary` (blue) is the one accent for the main
  action, a link, a selection and focus, `warning` (amber) only says something
  needs you, `danger` (red) only marks stop and destructive, and `info` (cyan)
  marks a neutral fact or work in progress, such as a setting that differs from
  its default (**Changed**). Cyan sits 44 degrees from the action blue, so the
  two never read as one. `merged` (purple) is merged and done, `draft` is a
  quiet gray. `warning-mark` clears 3:1 as a dot on every surface.
- Each tone token (`danger`, `primary` ...) is step 11 of its scale: text, an
  icon, a dot, a bar (`draft`, a step quieter, is gray step 10). A fill that carries a label is `T-solid` (step 9) with
  `on-T` on it, never the bare tone. `on-T` is white in both themes, except on
  amber, which takes a dark ink. The focus ring has its own `focus-ring` value,
  a stronger blue than `primary` text, and an open menu's trigger draws the same
  ring. Find highlights (`find-match`, `find-current`) are opaque amber steps.
- Surfaces follow the six-role ladder above. To lift something, move it to the
  role it plays; to sink something inside a parent, use `fill`. Never invent a
  shade.
- Tone variants have fixed names, all owned by `tintClasses`: `solid`
  (`T-solid` plus `on-T`, only the primary CTA and confirmed destructive
  buttons), `bg` (`T-subtle`, never a signal on its own), `text` (tone text,
  readable on its own wash), `border` (`T-edge`, decoration, never the only
  signal), `rail` (full tone left border, for a card or strip whose edge carries
  meaning; neutral is `border-l-border`) and `bgSoft` (`T-wash`, only for
  washing a whole card). The
  neutral `bg`, `bgSoft` and `solid` sit on `fill`, so a neutral chip sinks one
  step into any parent.
- Seven raw scales of twelve steps each, per theme, sit outside the `--color-`
  namespace so Tailwind makes no class from them: `--gray-1` to `--gray-12`,
  and the same for `blue`, `green`, `amber`, `red`, `purple` and `cyan`. Steps 1
  and 2 are backgrounds, 3 to 5 component fills, 6 to 8 borders, 9 and 10
  solids, 11 and 12 text. Only `styles.css` and the terminal read them; code
  speaks in roles. A hex or an `oklch(`, `rgb(` or `hsl(` literal in product
  code is counted by the `raw-color` rule, and that count only falls. Text steps on background steps and the ink on each solid
  clear 4.5:1 and an APCA floor (Lc 60 for content, 45 for labels), pinned by
  `palette-scales-contrast.test.ts`.
- Each tone also has step tokens: `T-wash`, `T-subtle`, `T-edge`, `T-solid`,
  `T-solid-hover` and `on-T`, plus `border-control`, `selection`, `brand-accent`
  and the six `diff-` line tokens. Each tone step is opaque and equals its
  scale step (`danger-subtle` is red step 3), so a chip reads the same on every
  surface. A `::selection` rule paints selected text with `selection`.
  `tintClasses`, `Button` and the solid marks read the steps: rings and soft
  borders on `T-edge`, strong and hover rings on `T-solid`, and `unread` fills on
  the primary steps. `tone-opacity.test.ts` counts what is left on opacity. That
  count only falls. The text fields, checkboxes and listbox fields use
  `border-control`. The diff paints added and removed lines, line numbers and
  words with the opaque `diff-` steps (line, gutter, word, each a step darker in
  light and lighter in dark), and the selected line with `primary-subtle` and a
  `primary-solid` rail. `brand-accent` has no consumer in
  the product today; the rail signature does not read it.

### Run spine

The pieces below draw the agents of a run once, for the Agents graph and the
Activity run lanes (`packages/ui/src/components/RunSpine/`, subpath
`@goodboy/ui/run-spine`). All of them take data only: no store, no app type,
and the state word arrives as text.

- **`RunSpine`** is the list. It takes `rows`, the open row id and an
  `onOpenChange`, draws the spine and the lanes as one SVG behind the rows from
  their measured positions, and owns the keys. A lane forks at its parent row
  and merges back to the next top-level row only when every child `isSettled`.
  The row order is the order given, so a parent may sit above or below its
  children. A row may carry `laneTone` (`lead`, `build`, `check`, `explore` or
  `write`): the lane tints with that role token, and the caller gives the same
  tone to every child of one lane. Do not use it for a flat list with no parent
  and child, or for a list that does not open a story: that is a `ListGrid`.
- **`SpineRing`** is the one mark of an agent state, an icon only with no number
  inside: done, failed, needs you, running, queued, refused, stopped, blocked,
  needs approval, skipped, paused, timed out. The two states that ask you are a
  bare glyph in warning, as the [status marks](#status-marks) say; the rest are a
  ring. Only running moves, and only when motion is allowed (`motion-safe`). Do not use it for a session row (that is `StatusMark`) or for
  progress (that is `Ring`).
- **`SpineRow`** is the row grid: gutter, number, role glyph, title, model with
  its provider mark, one state word cell, time, and a trailing action cell
  outside the row button. The button carries `aria-expanded`, `aria-controls`
  for the story and a name that ends in the state word. The current row takes
  the neutral selected fill; a row that asks you adds a warning rail, never a
  warm fill. Do not put a second control inside the button: the action goes in
  the trailing cell.

Keys, owned by `RunSpine` with one tab stop: Up and Down move between rows,
Home and End jump to the first and last, Enter or Space opens the story, Escape
closes it.

Activity draws the same spine with a second list, `ActivitySpine`, built on the
same rings, lanes and keys:

- **`ActivitySpine`** takes `items` (a day rule, a fact or a run), the `openIds`
  of the runs that show their lane, and `onToggle`. Several runs may be open.
  Use it for the Activity page, never for the agents graph.
- **Run head** is the row of a run: ring, the run's newest time, title, one
  state word, a meta line and an unread dot. The head is a disclosure button
  with `aria-expanded` and `aria-controls` for its lane. The `verbs` (Open run)
  and the `action` (Answer) sit in a trailing cell outside the button, so the
  head never holds a second control. Up, Down, Home and End move between heads;
  Escape closes the run that holds focus and returns focus to its head.
- **Event row** has a free `content` slot, a sentence that may hold inline agent
  links, and the same trailing cell. A **fact row** is the same on the main
  spine, with no author. Neither is a button: the controls are the links and the
  trailing cell.
- **`SpineDot`** is the one dot of the spine. A `fact` dot sits on the main
  spine; `ok`, `bad`, `warn` and `neutral` sit on a lane; `question` is the
  bare question ring on a lane. Do not draw a dot by hand in a feature.
- **`SpineDayRule`** is the day label inside the spine, with a hairline. The
  first day reads "Today, now": there is no separate Now head.
- **Run lane.** An event lane forks at its run head and merges where the run
  began (the last event), whether or not the run is over; a graph lane forks at
  its parent and merges only when every child is settled. A lane takes the info
  colour only while the run is Running, never for Needs you or Stopped.
- **Verbs stay visible**, quiet beside the sentence: no action shows only on
  hover (`no-hover-only-actions.test.ts`).

## Icon and tone vocabulary

One module holds two maps with the same keys. One maps a concept to its icon,
the other maps it to its tone. The second map's type comes from the first, so a
concept cannot get an icon without a tone, or a tone without an icon.

- **One icon per concept.** If a concept already has an entry, never import a
  glyph for it locally. Add the concept to the map instead.
- **One tone per concept, passed alongside the icon** as a pair where it is
  used.
- **Tone is meaning, not decoration.** `questions` is `warning` because a
  question blocks someone. `decisions` is `success` because it is settled.
  `plans` is `draft` because a plan is a proposal, not a settled fact. `sentry`
  is `danger` because it is errors. `terminal` and `settings` are `neutral`
  because they are plumbing. Giving a concept a new color changes what it
  claims.
- **A concept has one tone everywhere.** The nav, the lens switcher, search and
  the palette read the same `CONCEPT_TONE` entry. There is no second map for
  the nav. Agents and Auto agents are `primary`, plans and artifacts are
  `draft`, and `merged` stays the color of a merged pull request and a done
  stage.
- **An agent color is not a state color.** No `--color-agent-*` token equals
  another agent token, `primary` or a tone, in either theme
  (`identity-palette-avoids-state-hues.test.ts`). The five agent tones are
  listed under [Agent tones](#agent-tones).
- **On an artifact, colour says the state, never the kind.** `plan`, `report`
  and `wireframe` are `neutral`: the glyph and the word name the kind. A plan
  nobody ran is `warning` (the next click is yours), one that ran is `success`,
  a replaced or discarded one is `neutral`, and `merged` never appears on an
  artifact. In the report kit, `decision`, `summary`, `goal` and `note` are
  neutral structure, `risk` and `question` are `warning`. A kit callout is a
  neutral surface with a tone line and a toned icon, never a tinted fill.

Eight tones (`success`, `info`, `warning`, `danger`, `primary`, `merged`,
`draft`, `neutral`). Each one resolves through the single accessor
`tintClasses(tone)`. Components take a `Tone` and call it. They never
hand-write `bg-warning/10`. Every solid semantic fill takes its own tone's ink,
`on-T` on `T-solid` (`on-danger` on `danger-solid`).

An icon inside a solid fill, a `primary` or `danger` button or a `ghost-danger`
button takes the label colour (`[&_svg]:text-current` in `tintClasses(tone).solid`
and `BUTTON_VARIANT_CLASSES`), so a toned icon passed in never draws a dim tint
on the fill. `ButtonIconColor.test.tsx` pins it per variant and per tone; the
`on-T` contrast on `T-solid` and on `T-solid-hover`, for every tone in both
themes, is pinned by `token-contrast-floor.test.ts`.

### Avatar

`Avatar` never gives a remote address to an `img`: the content policy refuses
it. It asks `RemoteImageAvatarLoaderContext` for the picture and shows the
returned data uri. Without a loader, on a refusal or on a late answer for an
address no longer on screen, it shows a monogram: the first letter on a hue
from `personHueOf`, which hashes the login onto eight hues from 120 to 330
degrees so a person never reads as danger or warning. One login keeps one hue
in every surface. The monogram takes its lightness and chroma from the theme
(`--avatar-fill-*` and `--avatar-ink-*`): a deep fill with light initials in
dark, a pale fill with dark initials in light, the initials at 4.5:1 on every
hue (`avatar-tone-contrast.test.ts`). The app wires `loadAvatarImage`, which keeps one request per
address per run.

`Person` (in the app's `shared/components/Person`) is the one chip for a person:
the picture and the login, `Someone` when the login is missing, said once.
Three sizes: `xs` at 16 in a meta line, `sm` at 20 in the properties rail, `md`
at 24 in a timeline row or a comment. A bot is a square glyph tile of the same
size, never a round picture.

### Identity palettes

Identity colour names an object instead of describing its state. Two workflows
running at once are both `info`, and that is exactly the pair a reader needs to
tell apart. So a run and a workspace get a colour that says "this one" and
nothing more.

One set serves every object that needs a name: `--color-identity-1` to
`--color-identity-8` in `apps/desktop/src/styles.css`, one lightness and one
chroma per theme on eight hues (0.74 and 0.1 in dark, 0.51 and 0.11 in light,
less chroma where the gamut ends), so no slot weighs more than another. No red
and no amber, so a lane never reads as failed or waiting
(`identity-palette-avoids-state-hues.test.ts` keeps every hue 30 degrees or
more from the danger and warning hues). Three accessors read it, and nothing
else does:

- `runIdentity` in `apps/desktop/src/features/session/timeline/runIdentity.ts`
  picks a start slot per session from a hash of the session id. Then it walks
  the set with stride 3 across workflow runs and agent chains, ordered by
  creation time and id. 3 and 8 share no factor, so every slot is used before
  one repeats. It gives two versions of one slot: `stroke` for an SVG lane and
  `spin` for the running border. The run's glyph stays neutral, so
  a lane colour never lands on a chip. `runIdentityStroke`, next to it, turns the
  index the rail geometry carries back into a stroke.
- `workspaceAccent` in `apps/desktop/src/features/workspace/color.ts` hashes a
  workspace id onto the same eight slots for its sidebar dot.
- `calendarIdentity` in `apps/desktop/src/features/session/timeline/calendarIdentity.ts`
  hashes a calendar (its source and calendar ids) onto the same eight slots
  through `runIdentitySeed` and `runIdentityStroke`, for the dot of a Calendar
  row and a `WeekGrid` block. A calendar never takes amber or red.

Three limits keep identity small:

- Identity never reads as a tone. `token-contrast-floor.test.ts` keeps every
  identity colour at oklab delta e 4.5 or more from every tone, and at 4.5:1
  as text on every surface. A violet lane is not a plan. A lane colour says
  nothing beyond "these rows are one run".
- Identity colours the lane, the running border, the workspace dot and the
  calendar dot, nothing else. A dot takes it through `StatusDot`'s `color`. Stage stays in the marker on top of the lane, which still goes through
  `tintClasses(tone)` like everything else.

Every Answer on the feed is the same action.

One waiting launch is marked once. The agent or run row keeps the amber
question node and "Needs you" and its one Answer, and everything around it
stays quiet: only a row whose `rowStateTone` is warning gets the soft warning
wash. A question asked inside a launch has no row of its own in Activity, and a
question without a launch has none until it is answered, when it becomes one
muted row of the Log. What waits on you is gathered in the **Needs you**
block, not in a chip: see [Needs you and the two views](design/rail-and-work.md#needs-you-and-the-two-views).

Agent kinds (`--color-agent-*`) and provider glyphs (`--color-provider-*`) are
identity palettes of their own. Each has a single accessor and is held to the
same floor test. Anything else that reaches for an identity colour is a bug.
Add a tone instead.

#### Agent tones

An agent role shows five tones, not one hue per role, so a paragraph of chips
stays calm. `agentToneOf({ kind })` in `features/session/agentKindTone.ts` is the
one function that maps a role to a tone, and `agentTintOf` returns its classes.
`AGENT_KIND_PALETTE` reads them, so the chip, the glyph, the timeline row, the
role picker and the agents list never pick a colour at a call site.

| Tone      | Roles                                               |
| --------- | --------------------------------------------------- |
| `lead`    | Lead (auto), Generalist                             |
| `build`   | Implementer, Debugger, Resolver, Rewriter, CI fixer |
| `check`   | Reviewer, PR reviewer, Tester, CI debugger          |
| `explore` | Scout, Planner                                      |
| `write`   | Scribe, Docs, Report, Wireframe                     |

- The tint goes on the icon. A labelled chip adds a faint wash (8%) and a faint
  ring (25%) of the same tone. The label stays neutral text.
- The five tokens (`--color-agent-lead`, `-build`, `-check`, `-explore`,
  `-write`) sit at least 40 degrees apart in hue and share one lightness and
  chroma per theme (0.78 and 0.12 in dark, 0.465 in light), so none shouts
  louder than another and each reads on both themes
  (`agentKindTone.test.ts`).
- A kind the app does not know, and an agent that left the session, stay in the
  muted grey with no ring.
- A tone is a kind of work, never a state. `success`, `warning` and `danger`
  keep the state meanings.

The rail, work node and row vocabulary continues in [Rail and work vocabulary](design/rail-and-work.md).

## z-index tokens

Named tokens in `apps/desktop/src/styles.css` under `@theme`, with keys
`--z-index-*`. Tailwind v4 turns each key into a `z-<name>` utility. The order
is a precedence chain (each layer must sit above the one below).
`docs/styling.md` owns the reasoning. This table is only the registry.

| token                        | value | who                                                                                   |
| ---------------------------- | ----- | ------------------------------------------------------------------------------------- |
| `--z-index-studio`           | 50    | the studio layer in the sheet, the peek, and the app studios over Home: never lowered |
| `--z-index-popover-backdrop` | 55    | click-catcher behind the app-global popovers                                          |
| `--z-index-onboarding`       | 60    | the onboarding wizard over a studio                                                   |
| `--z-index-drag`             | 62    | the workflow studio drag ghost                                                        |
| `--z-index-popover`          | 65    | the app-global popovers                                                               |
| `--z-index-command-palette`  | 70    | ⌘K, which fires whatever else is open                                                 |
| `--z-index-tooltip`          | 75    | triggerable from inside a popover or the palette                                      |
| `--z-index-toast`            | 85    | the toast stack                                                                       |
| `--z-index-lightbox`         | 90    | the image lightbox, above everything z-indexed                                        |
| `--z-index-boot`             | 95    | the boot splash fade-out cover, above everything z-indexed                            |
| (native `<dialog>`)          | n/a   | the browser's top layer, above every z-indexed element                                |

A popover opened from inside the command palette does not need a higher token.
`PopoverPortalProvider` gives `useDropdown` a portal target inside the
palette's own layer, so the popover stacks at `z-popover` within the palette's
`z-command-palette` context and renders above its panel.

`useDropdown` also holds an escape layer while its popover is open, so Esc closes
the popover before whatever it opened from, and it returns focus to the trigger
when Esc closed it from inside. Pass `isEscapeEnabled: false` only when the
surface must keep Esc for itself.

A press inside a popover opened from within another popover (a `Listbox` in an
`AnchoredPopover`) counts as inside the outer one, so choosing an option does not
close it. `AnchoredPopover` marks the press on its surface through
`dropdown.markPress`, and React carries it across the portal; a press outside
both still closes both.

## Motion registry

No state changes in one frame. The base layer gives every button, link, tab,
option, menu item, tree item and row a quick fade of colour, fill, edge, shadow
and opacity (`--duration-quick`, `--ease-enter`) under `prefers-reduced-motion:
no-preference`; a class that sets its own transition wins, and a theme switch
still turns every transition off. A list row that appears after its `ListGrid` settled (a Show all, a new run, a filter) fades in; the rows of the first paint do not. A page whose tabs swap its body passes the tab as `contentKey` to `PaneShell`: the body fades in on each change while the head and the tab strip stay put. The Help sheet slides in from the right edge with `sheet-in` when it opens.

Four animations, one meaning each: `spin-border`, `soft-pulse`, `cost-tick`
and `text-shimmer`, described below. The Skeleton pulse is `soft-pulse` under
the Tailwind name `animate-pulse` (`--animate-pulse` points at it), so the
app has one breathing animation, not two: a loading skeleton and a running
sign share the same period and dip, and the surface they sit on says which
one it is. Transition keyframes (`reveal-fade`, `fade-in`, `history-arrive`,
`nav-step-in`, `nav-step-in-back`, `pane-in`, `pane-out`, `sheet-in`, `item-out`, `toast-in`, `toast-fade`, `toast-fade-out`, `studio-in`, `studio-out`, `studio-body-in`,
`layer-in`, `layer-out`, `drawer-fade-out`, `drawer-overlay-in`,
`drawer-overlay-out`, `drawer-dock-in`, `drawer-dock-out`, `drawer-swap`, `trail-crumb-in`, `crumb-menu-in`, `mark-pop`,
`popover-in`, `popover-out`, `fold-fade-in`, `fold-fade-out`, `wizard-fade-in`,
`wizard-fade-out`, `wizard-step-in`, `wizard-step-out`) move content between
states and sit outside the meanings.
`motion-registry.test.ts` fails on a `@keyframes` in `styles.css` that this
section does not name, and on a name here that `styles.css` does not define.

**HeightMotion.** A closed `HeightMotion` slot may cancel its parent's gap with
an animated negative top margin equal to that gap, so a
collapsed slot takes no space. It is the only outer margin a primitive may carry.

**Skeleton timing.** One hook, `useSkeletonGate`, and one swap component,
`SkeletonSwap`, in the UI package hold the rule for every skeleton: nothing
shows for the first 150 ms (`SKELETON_SHOW_AFTER_MS`), a skeleton that has
appeared stays at least 160 ms (`SKELETON_HOLD_MS`), and it fades out over
120 ms (`SKELETON_FADE_MS`) from the moment the data is there and the hold is
met. The rule applies to the first mount per key: a mount that already has
data shows content at once, and a refresh never brings a skeleton back.
Reduced motion swaps in place at the same times. `ActionSlotSkeleton` follows the
same gate for a button that is not known yet: it holds the height of the button
`size` and one of two widths (one word, two words) from the first frame, so the row
does not move when the button lands, and draws the bar after the 150 ms.

**Three durations, two curves, two springs.** Every transition and animation takes one of
`--duration-quick` (120ms: a popover, a fade, anything that leaves),
`--duration-base` (200ms: a width, a drawer, a level, a swap) and
`--duration-slow` (280ms: a studio opening), and one of `--ease-enter`
(`cubic-bezier(0.2, 0, 0, 1)`: what arrives) and `--ease-exit`
(`cubic-bezier(0.4, 0, 1, 1)`: what leaves). The glass press is the one
spring: `--ease-spring`, a `linear()` curve that overshoots and settles, over
`--duration-spring` (520ms), only on the release of a lens control. The switch
thumb, the page tab fill and the segmented track's active fill settle on
`--ease-settle`, a softer `linear()` overshoot, over `--duration-settle`
(360ms): the active segment slides to the one picked instead of swapping in
place (a track with a custom node or an accent colour keeps the swap). A fold
that opens a region in place (details, an editor, an older list) opens through
`Reveal`, never by mounting the body bare. A stagger is `--delay-step`
(60ms). Five values sit outside the scale on purpose: the three loop periods
`--loop-pulse`, `--loop-spin` and `--loop-shimmer`, `--hold-history-arrive`
(the 1.4s fade of a landed history row) and `--hold-busy-ring` (the 150ms a
busy ring waits before it shows). The fold and level timers are
`DURATION_BASE_MS`, `DRAWER_EXIT_MS` is `DURATION_QUICK_MS`, in
`packages/ui/src/motionTimings.ts`; `motion-registry.test.ts` pins each constant
to its token. A literal duration or `cubic-bezier` in `styles.css` outside the
token block fails the same test.

**Motion lives in the primitive.** A surface never writes its own transition,
animation or duration. It uses the primitive that owns the move, and the
primitive carries the tokens and the `motion-safe` gate, so every caller gets
the move once and the same everywhere. The utilities are `duration-quick`,
`duration-base` and `duration-slow` (one per token, usable under `motion-safe:`),
`ease-enter` and `ease-exit`. Every plain `transition-*` utility already runs on
`--duration-quick` and `--ease-enter` (`--default-transition-duration` and
`--default-transition-timing-function` in `@theme`), and every `button`,
`a[href]`, `summary` and `[role='button' | 'menuitem' | 'tab']` eases its colors
on the same pair through one `:where` rule in `styles.css`, so a hand-built
control still hovers like the rest.

| Move                                      | Owner                                   | What it does                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A popover or menu opens and closes        | `AnchoredPopover` (through `Popover`)   | `popover-in` on mount; on close it stays mounted for `DURATION_QUICK_MS` in `popover-out`, `inert` and `pointer-events-none`, then unmounts. `Listbox`, `OverflowMenu` and every `useDropdown` caller get it with no class of their own. The context menu panels enter with `popover-in` and are dropped by their host on close. |
| A find bar opens                          | `FindBar`                               | `popover-in` on mount, in one of three placements (`window`, `pane`, `inline`); closing drops it at once, since the page under it does not move. The page, the terminal and the Browser all build on it.                                                                                                                         |
| A surface that must outlive its own close | `usePresence`                           | `isMounted` and `isLeaving` for any surface whose parent drops it on close. It skips the exit under reduced motion or with nothing laid out.                                                                                                                                                                                     |
| A panel opens its detail                  | `Reveal`, `Collapsible`, `Disclosure`   | `grid-template-rows` 0fr to 1fr in `--duration-base`.                                                                                                                                                                                                                                                                            |
| A slot grows or shrinks                   | `HeightMotion`                          | height and the cancelled gap in `--duration-base`.                                                                                                                                                                                                                                                                               |
| A level or a tab swaps                    | `PaneSwap`                              | `pane-in` and `pane-out`, the leaving layer held for `DURATION_QUICK_MS`.                                                                                                                                                                                                                                                        |
| A drawer or its column opens              | `DrawerColumn`, `DrawerFrame`           | width in `--duration-base`, content fades in `--duration-quick` after one `--delay-step`.                                                                                                                                                                                                                                        |
| A row enters or leaves a list             | `ListItemMotion`                        | `pane-in` and `item-out` with a row collapse in `--duration-base`.                                                                                                                                                                                                                                                               |
| A toast enters or leaves the stack        | `ToastItemMotion`                       | `toast-in` from the corner in `--duration-slow`; a leaver fades in `item-out` (`--duration-quick`), then its row collapses in `--duration-base`, so the others glide to their new place. Reduced motion fades the card in and out in `--duration-quick` and moves nothing.                                                       |
| Cells make room for a drop                | `useDropMakeRoom`, `DropMarks`          | `transform`, width and height of the cells that move in `--duration-base`, back on Esc or when the pointer leaves; a mark fades in by opacity in `--duration-quick`. Reduced motion moves and restores in place.                                                                                                                 |
| Words are being heard                     | `DecodingText`                          | marks from a fixed glyph set (`DECODE_GLYPHS`) only while voiced, new words decode from marks to letters left to right in `DECODE_PARTIAL_MS` or `DECODE_FINAL_MS`; reduced motion draws no scramble and fades the words in. Its live region reads settled letters only.                                                         |
| A control is hovered or pressed           | `Button`, `IconButton` (`PRESS_MOTION`) | colors ease in `--duration-quick`; pressed scales to 97%.                                                                                                                                                                                                                                                                        |

A new surface gets its motion by being built from one of these. A popover is an
`AnchoredPopover`, a disclosure is a `Reveal`, a button is a `Button`. A surface
no primitive covers is a new primitive in `packages/ui`, with its enter, its exit
and a test of both, never a copy of the classes in a feature.
`motion-bypass` in `forbidden-patterns.motion-bypass.baseline.json` counts the
lines of `apps/desktop/src` that write a `transition-*`, `duration-*`,
`ease-*` or a transition keyframe `animate-*` class by hand. It only falls, a
new file starts at zero, and the fix for a hit is to move the surface onto its
primitive. The meaning animations (`animate-soft-pulse`, `animate-arrival-breath`)
stay allowed.

**Motion tokens.** A width that opens or folds (the session rail, the drawer
track, the diff file rail) eases in
`--duration-base` (`DURATION_BASE_MS`); drawer content fades in
`--duration-quick` after one `--delay-step` (`drawer-content-in`) and out in
`--duration-quick` (`drawer-content-out`).
Width moves only on the one element that owns it; what moves inside it is
opacity and `transform`, and the content keeps its final width, so nothing
reflows or wraps mid move. Every new keyframe lives under
`prefers-reduced-motion: no-preference`, and the hooks that stage a move
(`useDrawerExit`) check `canAnimate` first: under
reduced motion, or with nothing laid out, the state changes in place.

**A floating control stays mounted and fades.** A control that comes and goes
with the reader's position (the chat's **Jump to latest**) is never mounted and
unmounted: it stays in the tree, `inert` and `aria-hidden` while it is not
needed, and moves between `opacity-0` and `opacity-100` with
`motion-safe:transition-opacity` on `--duration-quick` and `--ease-enter`, so it
does not pop in during streaming and a screen reader never lands on it hidden.
It is built on `IconButton`, never a hand-made round button. A mark that shows
where unseen content begins is a plain hairline (not a `Divider`, which sits
between chrome) with the word **New** in the muted meta type, drawn once, never
animated.

**A hidden window stands still, and forced colors keep the sign.** While the
window is hidden or minimised, `useHiddenWindowPause` sets `data-window-hidden` on
`<html>` from one `visibilitychange` listener, and one rule in `styles.css`
pauses every running animation under it: no per-element observer, nothing to
unsubscribe. Under `forced-colors: active` a pulsing dot or arc takes the
system `Highlight` colour and the `spin-border` ring traces in `Highlight`, so
the "who is working" sign never vanishes with the author palette.

The `Trail` closes a crumb label with `grid-template-columns` from
`1fr` to `0fr` (`--duration-base`, `--ease-enter`, 40ms cascade), the same
trick as `Reveal` on the other axis.

`Reveal` is the one height transition for disclosed content: `grid-template-rows`
from `0fr` to `1fr`, `--duration-base` on `--ease-enter`, the pair of the `AppShell` columns,
behind `motion-safe`. It keeps its children mounted through the
collapse and unmounts them on `transitionend`, or at once when no transition
runs (reduced motion, tests). `Collapsible` opens through it. A disclosure
never mounts and unmounts its panel by hand.

`Disclosure` is the toggle-and-body pair for a row that opens its detail: a
14px chevron, an 8px gap and a label on one `px-2` line, and a body inside
`Reveal` whose left indent is measured from them (`pl-[calc(8px+14px+8px)]`,
never a typed `pl-5`, `pl-7` or `pl-9`). A body that sits under a control
measures its indent the same way, from that control's own padding, width and
gap. The ratchet `hand-indent.test.ts` counts `pl-5`, `pl-7` and `pl-9` in
`features/` and only falls.
Its optional `actions` sit beside the toggle on the same line, never inside
it, so a group header can carry a bulk button (Next's **Retry 3**) without
nesting a button in a button.

A theme switch is one paint, a class swap on `<html>` and nothing else:
`applyDocumentTheme` writes the `light` or `dark` class, `data-theme` and
`color-scheme` once each in a single task, and the CSS variables repaint the
page in that frame. There is no React state for it (the zustand store keeps
only the preference, set in the same call, so the palette and the Settings field
commit once together). Every route into a switch (the palette, Settings, the
system, another window) goes through that one function (`switchTheme`), and it writes nothing when the resolved theme is already
applied. `html[data-theme-switching]` turns every element transition off from
before the swap until two painted frames later (a timer guards a window that
never paints), so no `transition-colors` surface animates on its own and a
state change in the same click, such as the selected tab, does not fade
through the new palette. Never add a per-element color transition for the
theme, and never wrap the swap in `document.startViewTransition` or fade a
cover over it: the switch stays the instant swap
([docs/traps.md](../../docs/traps.md) → Theme switch is an instant swap). The few things
that paint with JS colors (the xterm terminal, the changelog image) listen through `subscribeAppliedTheme` or `useAppliedTheme` and
update only themselves.

- `spin-border`: working, on an element whose own edge carries the signal
  (a `WorkNode`'s ring, and every busy control through `BUSY` in
  `busyStyle.ts`: `Button`, `IconButton`, `GhostActionButton`, `CardAction`,
  `Switch`, `ListboxTrigger`, `MenuTriggerButton`; `spin-border-current` rings
  a filled primary or danger button in its own text colour). A session card carries its tone in a
  `ToneBar` instead, a bar inside the surface rather than a border around it,
  breathing through `soft-pulse` while running. A session row in the column has
  no bar: its `WorkNode` is the sign. Needs you on the Overview, and every move
  that waits on you, takes the same strip: a neutral fill, a warning `ToneBar`
  and a warning dot before its label, never a tone fill. Its state dots read
  `STAGE_TONE`; primary blue stays on the one filled button, links and focus.
- `soft-pulse`: the only animation in the app for a lasting state. It breathes
  a state that holds and is alive: the centre dot of a running
  `WorkNode` that carries no step number, the head of a running `WorkNode`'s
  progress arc (which then replaces the centre dot), a running tool icon or
  scout dot, a running session's `ToneBar`. On the
  rail it sits inside the `spin-border` ring, or on the arc, so the pair reads
  as one running state, not two claims. The bar for another lasting-state
  animation is high.
- `cost-tick`: the spend chip's amount just changed. The figure rises 6px into
  place in `--duration-base`; with reduced motion it changes in place.
- `text-shimmer`: a label whose action is in flight, such as a handoff while
  its agent starts. It replaces a spinner next to the label.
- The update pill has no animation of its own. It enters once with
  `studio-body-in` (opacity and 4px) when a new version arrives, then holds
  still in the soft primary tone. The arrival card announces it; nothing
  sweeps, rings or repeats on focus.
- The update mark on the rail foot breathes three times when it appears
  (`animate-arrival-breath`, the `soft-pulse` keyframes at `--loop-pulse` with an
  iteration count of 3, under `motion-safe:`), then holds still in `primary` on
  `primary-subtle`. It never blinks and never repeats; with reduced motion only
  the tint shows. It is a rail item (`ShellRailItem` with `tint`, `isEdged`,
  `isBreathing`), and a download is its `ring` mark.
- Skeleton pulse (`animate-pulse` inside `Skeleton` only): loading.

`no-token-bypass.test.ts` rejects any `animate-pulse` or `animate-ping`
outside `Skeleton`.

Motion-safe gating, "motion confirms, never decorates", "motion names who is
working, and for how long", and "Spinners are forbidden" are product rules and
live in [DESIGN.md](../../DESIGN.md).

## Alignment and truncation

**A column holds its width.** A chip repeated down a list takes a fixed width,
and a cluster puts its glyphs on the anchored edge (the rules are under "A
repeated row" below).

**Truncation order is designed, not accidental.** In the top bar, only the left
column can shrink to nothing (`minmax(0,1fr)` in the `AppTopBar` grid), and the
right cluster never drops under its content width (`minmax(max-content,1fr)`),
so signals and controls keep their click areas. In the rail, the label truncates and the count is `shrink-0`, so a long
label loses characters before a count disappears.

**The top bar's left edge belongs to the window.** Its left zone starts at
`--titlebar-inset`, which clears the macOS traffic lights. `AppTopBar` starts
with the sidebar toggle, then New session while the sidebar is hidden. `App.tsx` supplies the sidebar through
`AppShell.leftRail`, with no fold layers. `ShellRail` owns its width through `shellRailGeometry`, 232px for the sidebar
(see [The left column](design/layout.md#the-left-column)).

**Every dock panel starts with one head.** `DockPanelHead` is 40px (`h-10 px-2 pt-2`):
title or tab strip, at most two icon actions, a menu, and Close last. The whole head
is the drag handle with a grab cursor and there is no grip icon. A panel opens
`DrawerFrame` with `isDock` instead of drawing its own head, and keeps its own
tools as the first row of its body. A name that may share a prefix with another
(a worktree or branch) cuts in the middle and keeps its last 12 characters
(`MidTruncate`, `midTruncate`), with the full name as its tooltip and accessible name.

**An inline trigger inside `AnchoredPopover` passes `anchorClassName="flex"`.**
The anchor is a block `div`, so an `inline-flex` trigger (a `Chip`, a pill)
sits on a line box as tall as the inherited body line height and lands on its
baseline, 1 to 2px under the center of a flex cell. A trigger that is already `flex` is block level
and needs nothing. Never correct the drift with `translate-y`.

**A repeated row is read down a column, not across a line.** So anything whose
width follows its content breaks the column for every row under it.

- A label chip in a repeated row has a fixed width (`Chip`'s `width`
  prop). `auto` is for one-off chips in a detail panel, never a column. A
  fixed-width wrapper around the chip does not count. It aligns what comes
  after the chip and leaves the chip ragged.
- The exception is a chip that leads a title (the role chip of an agent, the
  Workflow chip of a run): it is part of the label, so it hugs its word and
  the title follows it. The column a reader scans in those rows is the state
  slot and the meta on the right. Every such chip is `Chip`, a pill tinted in
  its role colour; `hand-made-chips.test.ts` counts hand-rolled pills per file
  and the count only goes down.
- A chip that works as a control next to buttons (the session overview's
  context, attention, linked-work and branch chips) is `Chip kind="reference"`.
  That gives the `h-6` control height, the focus ring,
  and a tone hover. A custom element that needs the same frame (a popover
  trigger with its own ref) takes `chipClasses`, never a local class string.
- In a right-aligned cluster, variable text comes first and glyphs last. What
  sits nearest the edge must be constant-width, or it wanders from row to row.
  In a left-aligned cluster the glyph comes first. The test is where the group
  is anchored, not what looks tidy in one row.
