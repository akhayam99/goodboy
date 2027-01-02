# Page layout and drawers

> **Read this when** you lay out a page: its head, its column, its back row, its
> drawer. **Not for** the mechanics of scroll and of the window grid (see
> [styling.md](../../../docs/styling.md)) or the sidebar (see
> [shell.md](shell.md)).

## Page frame

The tokens behind the rules in
[DESIGN.md](../../../DESIGN.md#one-frame-for-every-page). Pages read them, never
their own pixels. [docs/styling.md](../../../docs/styling.md) holds the
mechanics.

| Token                                   | Value                         | What it spaces                                                                   |
| --------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------- |
| `PANE_RHYTHM.headerInset`               | `pt-inset` (24)               | above every page head                                                            |
| `PANE_RHYTHM.firstRow`                  | `h-10 pt-2`                   | the first row of a column beside the page                                        |
| `PANE_RHYTHM.head.rows`                 | `gap-tight` (8)               | the title row, then the tabs                                                     |
| `PANE_RHYTHM.head.inset`                | `pt-inset pb-tight` (24, 8)   | an open session head; `condensedInset` (8, 8) once it condenses                  |
| `PANE_RHYTHM.below.title`               | `pb-section` (32)             | a reading page head, before the body                                             |
| `PANE_RHYTHM.below.section`             | `pb-default` (16)             | a tool page head (`rhythm="section"`), before the body                           |
| `PANE_RHYTHM.head.block`                | `gap-tight` (8)               | blocks of a page header: title and meta, tabs, toolbar                           |
| `PANE_RHYTHM.transcript.turns` / blocks | `gap-section` / `gap-default` | turns of a transcript, then the blocks inside one turn                           |
| `--form`                                | 600px                         | Settings pages (`PageColumn width="form"`) and every `FieldRow`                  |
| `--measure`                             | 720px                         | prose, the chat room, an agent conversation, Home (`PageColumn width="measure"`) |
| `--column-max`                          | 960px                         | the page column (`PageColumn`)                                                   |
| full                                    | the pane                      | the Board and the Calendar (`PageColumn width="full"`)                           |
| `sticky-surface-head`                   | opaque `background`           | the whole sticky head as one surface, painted once by the page                   |

A page below a session tab starts with `BackButton`: an arrow and "Back to" with
one word, `sm`, quiet and flush, so the arrow sits on the left edge of the
column. It takes the word and the action, and a `null` word draws a skeleton
with the button off. `PageHead` draws it on its own row
(`PANE_RHYTHM.headerBack`, 24px) above the title, so the arrow, the title and
the page share one left edge.

A page gets its width from `PAGE_MEASURE` in `frameGeometry.ts`, and
`columnContract.test.ts` fails on a width or a centring a page picks itself. A
session page puts its head in `SessionHeadFrame`
(`apps/desktop/src/features/session/components/`), which also owns the `lead`
slot for a left rail (Files, Agents) and the `aside` slot for the right.

### Panels

From the page to the window edge: the detail panel, then the tool dock.
`DrawerColumn` draws both, and `DRAWER_GUTTER` is the 12px shell gutter between
containers. No rail stands at the window's right edge: the tools that open the
dock sit in the footer bar
([session-tools.md](../../../docs/navigation/session-tools.md)).

- The dock is a `drawer` surface ([surface-ladder.md](surface-ladder.md)) with
  `frame-edge`. A right drawer is its own container, never a card inside the
  sheet.
- The detail panel (artifact, Scripts, plan part, check analysis, transcript)
  is a second container between the page and the dock, on the page's
  `background`, `rounded-frame` with a `frame-edge` border on four sides. Both
  can be open together.
- A `DrawerFrame` takes the surface of the container it sits in
  (`bg-panel-surface` over `panel-on-page` or `panel-on-rail`, pinned header
  `sticky-surface-panel`), so it never paints a third step.
- A panel pushes the page while it leaves the page its minimum, narrowing toward
  its own minimum first (`dockLayoutOf`). Under that the detail alone lies over
  the page while the tools keep pushing, then every panel does, and over the
  page both add `shadow-xl`.
- A floating panel is never modal: no veil, and the page and the footer tools
  stay live.
- A panel opening or closing eases its own width through `useLayoutMotion` (the
  same motion as every committed layout change, `DURATION_BASE_MS`,
  `ease-enter`), and the page follows the column. No class carries a width or
  height transition for it. `prefers-reduced-motion` plays none.

The numbers and the thresholds are in
[docs/styling.md](../../../docs/styling.md#the-window-grid).

**Every page head starts 24px below its page** (`PANE_RHYTHM.headerInset`, the
`inset` step), whether it opens on the title row, on a back row, on a session
head or on a studio band (`PANE_RHYTHM.pageBand`), so the title does not jump
from page to page. A session head that condenses on scroll goes back to 8px
(`head.condensedInset`). Columns beside the page do not move: a
rail, a drawer (`drawerInset`) and the Browser address row keep the 40px first
row, its controls centred 24px down (`PANE_RHYTHM.firstRow`). Row 1 of a split
page (`StudioRailLayout`) uses that token too. `paneRhythm.test.ts` holds the
edges, the gaps and both rows.

## Pane anatomy

`PaneShell` (`packages/ui/src/components/PaneShell/`) is the one wrapper every
main pane uses, built from `PANE_RHYTHM`, `PageColumn`, `ScrollFade` and
`Divider`. It is a scroll region whose header and body share one `PageColumn`.
It has one `h1` per surface. `meta` holds counts and totals in `tabular-nums` on
one muted line 4px under the title row, never a control. The title row is fixed
(`h-8`, centred, no wrap): a long title truncates and the actions never drop
under it. Its right end always reads the page actions, then the help button,
then the close of a studio, so close is the last control on every page. A record
title passes `isWrapping` and wraps instead, on a row of at least 32px
(`RecordHeader`). The pane owns the gap below the header, and children add no
top margins. The root is `@container min-w-0 flex-1` in every scroll mode, so
inside a flex row such as `StudioShell` it fills the pane and `PageColumn`
centres the column inside it.

### One header grid

Every page, sub-page, studio and the Board draws its header through `PageHeader`
(`packages/ui/src/components/PaneShell/PageHeader.tsx`): the 24px header inset
(`PANE_RHYTHM.headerInset`), or a 48px studio band where the band still holds
Close, a 32px title row (`PaneTitleRow`) with the page's `h1` at `text-page`
(22px, 18 under 560px) and the actions at its right, 32px under the row (16px on
a tool page), and an optional 16px muted meta line in the row's block, so the
band is 88px (104px with the meta line, 72px on a tool page). The title's centre
is therefore 40px under the pane top (64px under a band) and its left edge is
the column's content edge on every page; a page names its kind
(`page="overview"`) and `PAGE_MEASURE` gives its column; `frameGeometryOf`
(`packages/ui/src/frameGeometry.ts`) is the table. Every page has one of four
frame types in `PAGE_FRAME` (column, reader, stage, split `[rail][detail]`), see
[the frame map](../../../docs/styling.md#the-frame-map); in a split page the
band is the first child of the detail, never over the rail. In a studio
`StudioFrame` draws the band inside a `PageColumn` of the studio's tier and
hands its body `UnderTrailContext`, so the header adds no top padding.

### One title per page, no studio title band

The studio band never draws a title, an icon or a subtitle: the page `h1` is the
one title. `STUDIO_META[kind].close` says whether the studio has a Close. A
place page (`none`) has no band and no Close: the top bar Back and Escape leave
it. A page opened over the window (`back`: Settings, the Guide, a new workspace,
What's new) keeps a 48px band that holds only Close. A band also appears when
the body hands it a header accessory, and only then is the body
`UnderTrailContext`. Optional `tabs` sit on their own row under the meta line,
at the column's left. A glyph never indents the title: `PaneShell` has no
`icon`, `glyph` or `tone`. The `h1` names the object, and a report's document
title is an `h2`. Only a place page may have a description line under its title.
The "?" of the guide slot beside the title opens the Guide chapter of the place,
and there is no divider under the header: the text that teaches goes in the
empty state, and the `ScrollFade` edge marks the seam. A session tab has no
intro line either, Runs included.

### Two rows at the head of a list page

The title row holds the title (a word from `NAMES`), the meta on one line, at
most one primary action and the `⋯`. The tool row under it, the `toolbar` slot,
holds search, scope, filter and group, in that order. Search and filters never
sit in the title row, the way Tasks draws it (`InboxListHeader`). One exception:
a page whose only tool is one quiet Filter, as the Board, ends the title row
with it and has no tool row. At 1024px with Terminal open the tool row wraps, it
never clips. Every list filter is a `SearchField` whose placeholder names the
things it searches ("Search ports", "Search reviewers", "Search commits"); a
search inside content keeps "Find in page" and "Find in scrollback". A filter is
`FilterButton` with its count. A group is a two-way switch while there are two
choices and a "Group by" menu from three, and both say "Group by" in their
accessible name. `pane-head-rows.test.ts` counts a search, filter or group
control written in the `actions` of a `PaneShell` or `PageHeader`, and its
baseline only falls.

### Slots of the pane

A detail that needs its own header row passes `PaneTitleRow` through the custom
`header` slot. A page that must show a banner under its title receives it
through `PaneBannerContext`, and `PaneShell` draws it once as the first body
block on the column, so the title never moves.

`scroll="body"` keeps the header above a scrolling body that fades softly under
it, `scroll="self"` hands the body a bounded region that scrolls itself (a
transcript), and `dock` pins a chat composer to the bottom of the same column. A
form's actions never go in `dock`: they are `FormActions` at the end of the
body. The studio band is window chrome, not a heading: it is named with
`aria-label`, so the detail title is the only `h1` on the surface.

### One centred column

Every column and measure page is centred in the pane by `PageColumn` (`mx-auto`)
and nowhere else. Header, body and footer share its edges. Prose keeps the 720px
measure aligned left inside it, except an artifact page, which fills the column
(the plan drawer keeps the measure). Four tiers: **form** (`--form`, 600px) for
settings, **measure** (`--measure`, 720px, `PageColumn width="measure"` or
`PANE_RHYTHM.prose`) for prose and for a conversation, **column**
(`--column-max`, 960px) for the page column, and **full** for work surfaces,
which start at the pane's left edge and are the only exception. `PageColumn`
adds the 24px gutter, 16px when the pane is under 720px wide. No view picks its
own width or centres itself: the column changes only when the window changes or
the right drawer opens. `PANE_RHYTHM.hero` (640px) is only for the content of an
empty state. [docs/styling.md](../../../docs/styling.md) owns the column rules.

### Title row and bands

`PaneTitleRow` is the only title row and its `h1` the only one at
`PAGE_TITLE_CLASS`. Every session sub page (Lead, agent, branch, artifact) fills
the one page slot of `SessionPageHead` with it. A document's own heading is
content, not a page title (`page-title-row` in `forbidden-patterns.test.ts`
holds it at zero). A meta line adds at least 16 to the band (`headerMeta`,
`min-h-4`: a chip taller than a text line grows it), and so does the description
line of a place page. A tab row or a toolbar adds 36. `badge` puts a quiet count
chip beside the title.

### What reveals

Every `PaneShell` and every `DrawerFrame` pins the back row (a drawer's title
row with its close) and the `lead`, and lets the rest of the header step aside
while you read. A page that draws its own `PageHeader` wraps it in
`RevealRegion` (with `hasLanes` when sibling lanes share one header, as on the
Board). The Terminal is the exception: its output must never resize, so its one
row stays
([styling.md](../../../docs/styling.md#a-header-that-steps-aside-while-you-read)).

### Scroll edges

`ScrollFade` takes one of two top edges: `fade` (the default) or `line` (a
hairline once scrolled, for content that goes under a page header). The page
scroller under a `RevealRegion` takes `line` by default, and a side list that is
not the reader passes `isPageScroller={false}`, so it never drives the header.
The fade is painted with the `mask-fade-x` and `mask-fade-y` utilities and its
sizes are written only while the content overflows, so a static page carries no
inline style. The utilities reset both sizes to `0px`, so a viewport that does
not overflow never inherits the fade of an outer `ScrollFade`.

### Work panes use the full width

A pane whose body is a working surface (the Board, the Calendar) passes
`width="full"` to `PaneShell`, and to the `PageColumn` of its tabs. It keeps the
24px gutter (16px under 720px) and drops the 960px cap, so the header and the
body share one left edge on any pane. The Board is one frame centred in its pane,
1440 wide at most plus two gutters (`PANE_RHYTHM.board.maxWidth`). The Branch page is not one of them: every
tab sits on the 960px column, the head included, so nothing moves from one tab
to the next.

### A page below a tab

Its head is `PageHead` (`packages/ui/src/components/PageHead.tsx`), in a session
and in a studio alike: one `BackButton` on a row of its own, then the title on
one line under it, cut with the full text on hover, then one quiet line of plain
text, and the actions at the right end. Nothing sits left of the title. A page
inside a studio passes `back` to `PaneShell`, which draws the head and keeps it
pinned; a session page gets it from `SessionPageHead`
([session-rail.md](../../../docs/navigation/session-rail.md#the-back-button)).
`PageTitle` hands the `h1` to the head that is drawn, so a page names itself
once.

## Drawers

### The drawer slides the column left

A drawer takes its track from the main area and the centred column re-centres in
the space left of it, at its full width while that space is wide enough, in one
move (`DURATION_BASE_MS`, none under reduced motion). A full tier work surface
keeps its left edge and only gives up its right. When it pushes and when it lies
over the page is decided in
[docs/styling.md](../../../docs/styling.md#the-window-grid) (`drawerLayoutOf`).
Pushing, the drawer is its own container beside the page container, both rounded
on all four corners with `frame-edge`, `DRAWER_GUTTER` apart. Over the page it
runs the full height of the sheet, flush with its top, bottom and right edges,
with `rounded-l-frame`, a left border only and `shadow-xl`. It is never modal:
no veil, the page under it stays live, a click on the page goes to the page and
leaves the panel open, and focus moves into the card on open and back to the
trigger on close.

### The drawer container

`DrawerFrame` is its one frame: a header whose 32px row starts 8px down
(`PANE_RHYTHM.drawerInset`, `PANE_RHYTHM.headerRow`), a divider, a body and an
optional `dock`. The title row reads icon, title, count (a number or a version,
never a session title), at most one labelled action, then Close. A pane whose
title is a control (the terminal scope picker) passes it as `titleContent`: it
replaces the visible heading, the region keeps `title` as its name. A pane that
is a page (Explore) passes `isHeaderless` and draws `PaneShell` as its body: the
frame then keeps only the region, Esc and focus. Close always reads `Close` and
is a 28px target (`size-7`, 14px glyph); every utility in the header (copy, open
on its page) is a 28px icon button in one tone. The head holds at any pane
width: the title has no minimum and truncates first, and under 360px of row
(`NARROW_HEAD_PX`, `useIsNarrow`) the pair turn and the head actions fold into
one `More on <title>` menu, or, when the pane brings its own `menu`, the turn
leaves the row (the drag and ⌘K still move the pane) and the pane's menu holds
the rest. The `dock` is `px-4 py-3`, the same padding for the Ask composer, a
transcript reply field and a script run's status line. The first control takes
focus when the drawer opens (the composer of the dock when it has one, `Close`
otherwise); Esc blurs a non-empty text field first and closes on the next press.
Toasts ignore the drawer: they sit in the window's bottom right corner.
