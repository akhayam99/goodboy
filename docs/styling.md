# Styling

> **Read this when** implementing spacing, radius, scroll, overlay or z-index
> in code. **Not for** which tokens exist (`packages/ui/DESIGN-SYSTEM.md`) or
> which surface should exist in the IA (`docs/navigation.md`).

This file covers the mechanics: how this codebase writes spacing, radius,
scroll, overlays and z-index. The values themselves are a token registry and
live in [packages/ui/DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md).

One ownership rule runs through all of it. The container decides spacing once.
The things being spaced never add their own.

## Separation: `gap`, never margin or `space-y/x`

The space between siblings belongs to the parent, set once with `gap`. Margins
and `space-y/x-*` are forbidden for separation. They spread the decision across
the children, they collapse in ways you cannot predict, and they are
asymmetric. Using padding as a spacer is the same mistake under a different
name.

```tsx
// good: parent owns the rhythm
<div className="flex flex-col gap-default">
  <Title />
  <Tags />
  <Actions />
</div>

// bad: margins on children
<div>
  <Title className="mb-4" />
  <Tags className="mb-4" />
  <Actions />
</div>

// bad: space-y is margin under the hood
<div className="space-y-4">...</div>
```

A `packages/ui` primitive follows this first, because every author copies it:
no outer margin on a primitive, and a block that can sit in any column (an
image, a loading block) carries none, so a `gap-default` column gives it 16px and
not 24. The `ui` rows of the sibling-margin ledger fall first. A one or two pixel
margin that aligns an icon with its text line (`mt-0.5`, `-mt-px`) is not a
spacer: `optical-nudge` counts it apart from `sibling-margin`, and it only
falls too. One exception: a closed `HeightMotion` slot cancels its parent gap
with an animated negative margin equal to that gap, so a
collapsed slot takes no space; nothing else may.

The semantic scale picks which `gap` to use, not the component. A gap between
blocks is one of three names: `gap-tight` (8), `gap-default` (16) or
`gap-section` (32). The mapping lives in
[spacing.md](../packages/ui/design/spacing.md#spacing-scale). Never an arbitrary
value, and never `gap-3` or `gap-6`.

## Padding is for surface insets only

Padding is allowed only as the inner inset of a surface: inside a card, a
banner, an input, or a button's click area. Never as space between siblings.
The role picks the padding, and the name says which role it is.

| Role                                | Padding             | Written as                     |
| ----------------------------------- | ------------------- | ------------------------------ |
| a card, a banner, a drawer body     | 16 on every side    | `p-default`                    |
| a one-line row                      | 12 across, 8 down   | `px-3 py-2`                    |
| a page body                         | 24 across and below | `px-inset pb-inset`            |
| a reading page head under its title | 32 below            | `pb-section`                   |
| a dialog                            | 24 above and below  | `py-inset`                     |
| a control                           | its size sets it    | the `size` prop of the control |

The 12 is lateral only (`px-3`, `pl-3`, `pr-3`). `p-3`, `py-3`, `pt-3`, `pb-3`,
`p-5`, `py-5` and `pb-5` fail `padding-off-scale`. A card never takes more than
`p-default`.

## Edge insets belong to the host, not the child

The space between a hosted component and the pane edge, on all four sides,
belongs to the host wrapper. If a child adds its own `pb-*`/`px-*` to reach the
edge, it makes a layout decision that is not its to make. It breaks as soon as
that child is placed somewhere else.

```tsx
// good: host owns the edge inset on every side; child just draws
<div className="shrink-0 px-inset pt-section">{/* header zone */}</div>
<main className="flex min-h-0 flex-1 flex-col gap-section px-inset pb-inset">
  <RouteView />
</main>

// bad: child pads its own bottom against the edge
<main className="flex min-h-0 flex-1 flex-col px-inset">
  <ScrollFade className="min-h-0 flex-1 pb-inset">{/* child owns edge inset */}</ScrollFade>
</main>
```

For a scroll region, the host adds padding around the `ScrollFade`. That way
the extra space at the end sits below the scroller, not inside it.

## Radius and type: pick from the scale, never inline a value

Radius comes from the scale and is never written inline. The mapping and
values are in [surface-ladder.md](../packages/ui/design/surface-ladder.md#radius-scale)'s
radius table.

Type takes a role, never a size, a weight, a leading and a tracking written
one by one. A page reads in five levels: `text-page` (22/28), `text-heading`
(15/24), `text-prose` (15/24, the one reading size), `text-ui`
(13/20) and `text-meta` (12/16). A number that lines up (time, cost, count)
adds `tabular-nums`; `text-meta` and `text-chip` do not force it. Spacing takes whole steps of the 4px grid, never a half
step. The roles and the ratchets that count the raw classes and the half steps
are in [type.md](../packages/ui/design/type.md#type-scale).

Four more scales are ratcheted to zero by `scale-rules.test.ts` and
`row-heights-on-the-scale.test.ts`: an icon is `ICON_SIZE.mark`, `row`, `control`,
`notice` or `hero` (10, 12, 14, 16, 18), never a number; a gap between blocks is
8, 16 or 32px (`gap-tight`, `gap-default`, `gap-section`), with `gap-0.5` and `gap-1`
inside one control, never `gap-3`, `gap-5`, `gap-6`, `gap-7` or `gap-10`; a one-line row is 24, 28, 32, 36, 40 or 48px high;
`font-mono` is code (a branch, a path, a command, a sha), and a number is sans
with `tabular-nums`. Text colour follows `TEXT_ROLE` (label, secondary, hint,
disabled). See [icons.md](../packages/ui/design/icons.md#icon-ladder-and-row-scale).

`no-token-bypass.test.ts` rejects any `text-[Npx]`, a display grade above `2xl`,
`font-bold`, `rounded-xs` or `rounded-xl` and up, and an arbitrary `shadow-[`.
The one standing exception for size is relative `em` sizing
inside prose and markdown rendering. There the size is meant to scale with a
parent whose size changes from place to place.

`Markdown` owns one reading style: `text-prose` size, the block gaps and inline code
at `0.9em` with no box. A caller passes a tone or a layout class, never a size or a gap.

## Surfaces and borders: pick the role, never a shade

A surface takes the role it plays on the six-step ladder (`chrome`,
`background`, `subtle`, `muted`, `elevated`, `floating`), anything inside a
parent takes `fill`, and a grey "not yet" mark takes `idle`. Borders pick one of
four jobs: `border-soft` decorates, `border` is the quiet edge of a box,
`border-control` outlines a field, a checkbox or a select, and `border-strong`
emphasises a control on hover. The roles, the light-mode axes
and the contrast floors are in
[surface-ladder.md](../packages/ui/design/surface-ladder.md#surface-ladder). A colour
class with no `--color-*` token behind it fails `no-token-bypass.test.ts`.

`bg-chrome` is the app frame and nothing else. `AppShell` paints the window
once with `bg-backdrop` (flat chrome, no glow), and the top bar and the left
column stay transparent on it, so one field runs behind both. The glass
material changes that field and the floating layers through tokens only
([surface-ladder.md](../packages/ui/design/surface-ladder.md#surface-ladder)): never
add a blur or a translucent fill at a call site, a floating surface takes
`FLOATING_SURFACE` and gets the material with it, and a control on the page is
flat with glass on and off (`glass-stays-on-the-frame.test.ts`). The main pane
stays on `bg-background`, one step in front, and every panel and drawer stays
flat. `no-token-bypass.test.ts` fails a `bg-chrome` anywhere else and a
`bg-backdrop` outside `AppShell` (the c02 levels scene, which draws the shell
without it, is the one exception). `index.html` restates the chrome as a
literal and `boot-shell-paints-the-chrome.test.ts` fails if it drifts.

A shadow class reads a per-theme `--elevation-*` variable, never a value in
`@theme`: Tailwind writes a theme shadow into the utility, so a light override
of `--shadow-*` would never reach it. A new shadow step adds a `--shadow-*`
that points at an `--elevation-*`, declared in `:root` and in the light block.

## The window grid

The places rail and the page are areas of **one** CSS grid, never nested flex
containers: the rail's `auto` column and the page's `minmax(0,1fr)`, with the
footer as a row below both. [navigation.md](navigation.md) owns which
columns exist and what each one may do.

Top bar and left column are one chrome field, and the page container is a
**sheet** on it (`SHEET_CLASSES` in `packages/ui/src/sheet.ts`, drawn by
`DrawerColumn` with `frame="sheet"`; `AppShell`'s `main` is the grid cell it
sits in). Beside the places rail the shell keeps a right inset of `tight` (8px,
`pr-tight` on `main`), the same step as the top bar's side padding, so the sheet
reads as a card: it rounds all four corners (`rounded-frame`) with one uniform
1px `frame-edge` border (`pushed`, set by `hasRightInset` on `DrawerColumn`),
and the last control of the top bar ends on that same right edge. The footer row
spans the window outside the inset. `wrapped` (left corners only, no right edge)
remains for a studio's detail sheet beside its own rail. With no left column the
sheet has no radius, no inset and only a top and bottom edge (`flush`). The
sidebar has a resize handle on its right edge; the handle draws the 1px edge on
hover and focus. A studio is drawn inside this sheet, over the page it replaces
(`[data-studio-slot]`, `z-studio`), so it keeps the sheet's shape. The cells of a
grid draw their own frames, so the sheet drops its border and background while
one shows (`data-stage-cells`).

The top bar is drawn outside the window grid. Its centred layout uses two equal
flexible outer columns around the command center. The footer bar (the tools,
bottom right) is the `footer` slot of `AppShell`: full window width under the
sidebar and the page, `h-9`, on the same `bg-backdrop`. The page head stays in
the content column of the pane that owns it and does not set the top bar's size.

The sheet is drawn by `DrawerColumn`, not by `main`: `AppShell`'s `main` is a
plain grid cell and `DrawerColumn` with `frame="sheet"` draws the page
container (`data-container="page"`, the sheet shape above) and, beside it, the
drawer container (`data-container="drawer"`): one surface (`bg-drawer`, one step
quieter than `bg-background`), inside the same 8px right inset, rounded on all
four corners (`rounded-frame`), with a `frame-edge` border on every side, 12px
from the page container (`DRAWER_GUTTER`; the resize handle sits in that gap).
No tool rail stands at the window's edge: `ToolbarPortal` sends the session
tools to the footer bar. The geometry still takes a `railWidth`, which is zero
in the app, and `DrawerDockBox` keeps its empty host (`data-drawer-edge`).
`DrawerColumn` keeps a 12px bottom inset below the shell containers.

The aside is the panel width plus `DRAWER_GUTTER`. The pane gives up that width
and the centred column slides left to re-centre in what is left of it (see The
content column). The drawer pushes only while the content keeps 464px for a side
drawer or 560px for a reader or a tool, plus 48px of gutters and the 16px of
`DRAWER_INSET` in `pushReserveOf`. `drawerLayoutOf` owns this rule. Every tier
shrinks toward its minimum before it covers: it pushes at `min(saved, room)`
while the room holds the minimum (384 side, 480 reader and tool). So a side
drawer pushes from 912px of column width and a reader or a tool from 1104px.
Below the minimum the drawer lies over the page, full height, with no veil, and
the page stays live. Over the page the aside is absolute at the window edge and
a spacer of the closed width stays in the flow, so the page does not grow. Over
the page the dock reveals to the left through a clip (`animate-drawer-dock-in`)
and clips back on close (`animate-drawer-dock-out`). `useSnapAfterFloat` lands
the aside at its closed width with no width transition.

`sizing` on `DrawerColumn` is `side` (400, drag 384 to 560), `reader` (720, drag
480 to 1000) and `tool` (every tool: Terminal, Browser, Monitor, Scripts, Ask;
720, drag 480 to the room the session column leaves, so past 1000 on a wide
window; it shrinks to the room on a narrower window while 480 fits, so at 1440
it pushes like the terminal instead of lying over the page); each tier has its
own saved width and a handle. `placement="overlay"` skips the push rule for a
drawer that always lies over the page. The pure geometry lives in
`packages/ui/src/drawerGeometry.ts` (`drawerLayoutOf`, with `drawerWidthOf`,
`drawerModeOf` and `mainWidthOf` on top of it) and `drawerGeometry.test.ts` pins
the thresholds over every width, zoom and sidebar width.
`selectDrawerSizing.test.ts` checks that the panel ends on the column edge in
both modes. A pushing card grows from the window's right edge: the aside eases
its width with its right edge fixed (`justify-end`, `overflow-clip`, so a field
focused while it opens cannot scroll the track), the card follows it with its
border and corners in view (the card clips with `overflow-clip` too: a
`scrollIntoView` inside would scroll an `overflow-hidden` card out of reach),
and the content keeps its final width (`--goodboy-drawer-panel` minus its 1px
border, in `DrawerDockBox`) pinned at its final place and fades in once there is
room (`drawer-content-in`). Closing, the card keeps a copy of its content for
`DURATION_BASE_MS` (200ms) while the width eases to 0 and the copy fades
(`drawer-content-out`). `drawer-overlay-in` slides at most the 8px inset; the
overlay card starts that far outside the sheet and is clipped by it.
`drawer-overlay-out` and `drawer-fade-out` run `DRAWER_EXIT_MS` (120ms) while
`useDrawerExit` keeps the overlay card mounted after a close.
`DrawerColumn.test.tsx` pins the structure that math assumes (the two containers
as siblings, a 12px `w-3` handle gutter, the overlay container's
`rounded-l-frame` and `border-l`, the overlay track's min width and the push
panel variable).
[navigation/right-drawer.md](navigation/right-drawer.md)
owns what goes in it.

**The dock solver.** `dockLayoutOf` (`packages/ui/src/dockLayout.ts`) lays out
the whole frame from left to right: page, one detail, then a grid of tool panes
(`DOCK_GRID_CAP`). It reads the tier sizes from `DRAWER_TIERS`, the page minimum
from `pushReserveOf` (528 for narrow panes, 624 once a reader or a tool pushes,
so the page keeps 516 or 612) and `SHELL_GUTTER_PX` (12) between page, detail,
columns and rows and above the bottom edge. It gives way in one order: panes
narrow to their minimum, the tools first, then the reader, then narrow panes;
then two single panes stack in one column, and more than two fold into tabs;
then a detail lies over the page while the grid still pushes; only then does
everything lie over the page, starting at least 24 from the page's left edge.
`dockLayout.test.ts` pins the window table and sweeps the widths between;
`regressions/drawer-rule.test.ts` keeps its sizes in their owners.

`DrawerColumn` runs it for every combination, one tool, the detail alone and
`placement="overlay"` (`canPush` false) included, passing the measured column
(`useDockGrid`, `DockGrid`, a CSS grid whose tracks are the column widths and
12px gutters, so a pane keeps its node when the pair turns or stacks). A detail
that the solver lays over the page while the tools push floats alone, left of
the dock, and the tools stay beside the page. `DrawerColumnGrid.test.tsx` pins
the order, the widths, the stack, the focus border and the turn key.

**The sidebar resizes, and one toggle hides it.** `AppShell` takes it as
`leftRail` and gives it an `auto` grid column sized by the
`--goodboy-sidebar-width` variable the shell sets on the grid
(`useResizableWidth`): 232px by default, a drag from 200 to 400px on the handle
on its right edge, a double click back to 232, arrow keys in steps of 8. The
width is saved under `goodboy:left-sidebar-width:v4`. It never folds to icons,
and the shell takes no other left column.

The top bar's left zone starts with the sidebar toggle. It adds `--titlebar-inset`, which defaults to 0px in
`styles.css`; on macOS `useTitlebarInset` raises it to 72px so the traffic
lights, drawn inside the bar by the overlay title bar, never sit on a control,
and drops it back to 0px in full screen. A window without a top bar (Workspaces)
keeps a 36px drag strip at its top edge instead.

## The content column

Every main pane renders through `PaneShell`, and its head and body sit in one
`PageColumn`. At rest the column is centred in the pane, with equal space either
side: every page but the work surfaces. The session head (the title row and the
tabs, or the back button and the page's title, drawn once by `SessionWorkspace`
on the `column` measure), the page header, the body and the footer share the
same column edges, so moving from Overview to Runs to Agents to a settings page
never shifts the first letter, and the head never moves between tabs. Its
actions end at the column's right edge, the page header actions' right edge. A
detail page (an agent, a lead, a run) draws no title of its own:
`SessionHeadFrame` hands it slots through `SessionHeadSlotsContext` (`page`,
`aside`, `lead`), and the Lead, agent, branch and artifact pages fill `page`
through `PageHeadFill`, one title row, details line and tabs under the back
button. A lead or agent page puts the run controls and the more menu at the
right end of that title row, and a side column such as the lead's Agents beside
the head and the page, full height, with its header on the frame first row
(`PANE_RHYTHM.firstRow`). The head and the page then centre in the space left of
that column, so they keep one left edge. The frame has the same slot on its left
(`data-session-lead`), which holds the file list of the branch Changes tab
(`useBranchRailSlot`). Only the page on screen fills the slots: `HeadSlotsGate`
gives a kept lens layer that is hidden (under an agent page, or an earlier tab)
no slot, so a run page under a step page never adds its name or controls. The
head sits above the page (`data-session-head-band`, `z-40`), and `useHeadInset`
writes its height as `--head-inset` on the column, on mount, on every change
inside the head (a mutation observer, so a banner that arrives lays out with its
inset in the same frame) and on every resize; the page's outermost `RevealPane`
(it reads `UnderHeadContext`, which it clears for everything inside it) reaches
up by that inset (`relative`, `-top` and a height of 100% plus the inset, the
same reach-under a `ScrollFade` uses, never a margin) and its `RevealRegion`
pads the pinned overlay by it, so content scrolls under the title row, the tabs
and the pinned rows alike, behind one opaque `sticky-surface-head`.
`RevealRegion` clips only on the vertical axis, so the title row's actions,
nudged 8px right to put the last glyph on the content edge, are never cut. A
page that is not a `PaneShell` starts below the head. The head is compact and
breathes through two tokens, never per page: `PANE_RHYTHM.head.rows` (8px
between the title row and the tabs) and `PANE_RHYTHM.head.inset` (24px above and
8px below a session head, on the band; 8px and 8px once it condenses). The page
is named once, by its title row. The open head is
the sum of its tokens: 24 above, 24 for a back row, the 32px title, its details
line (16px, up to 24 with a chip), 8 and 36 for tabs, 8 below. So it is 104px on
the Lead page and on an agent page, at every width and title length, 156px on
the branch page (a back row, a line with chips, tabs) and 128px on the Overview
and the tabs beside it (no back row, a 20px line, tabs). `validate-scenes --only
head-height` reads them in both themes and fails a row whose text is off its
centre or a head off the left edge of the page's content. The details line of a
run gives up its facts in one order as it narrows: the place under 540px, the
clock under 480, the provider under 420. Inside a page header the blocks (the title
with its meta line, the tabs, the toolbar) sit `PANE_RHYTHM.head.block` (8px)
apart; a title and its meta line stay one block. The gutter is 24px a side, 16px
once the pane is under 720px wide. The gutter switch is a container query on the
pane (`@container` on the `PaneShell` root, `@max-[720px]:` on the column),
never a media query on the window, because the space that counts is the pane's.

An element with `@container` never carries an `@[...]:` class for that container:
it follows the container outside it, while its children follow this one, and
between the two widths they disagree. Put `@container` on a wrapper.
`container-never-asks-itself.test.ts` finds the pair.

The reading column is 960 wide (`--column-max`) plus its two gutters, centred,
one column for every reading page. The title's left edge is the column's left
edge. The Board and the Calendar are full width with the same 24px gutter; the
Board is one frame centred in its pane, 1440 wide at most plus two gutters
(`PANE_RHYTHM.board.maxWidth`).
`validate-scenes --only page-column` measures the session overview, Tasks,
Artifacts and meetings: a column over 1008 wide, one off centre or a title off
the column edge fails, and so does a Board off centre, narrower than its room
under that cap, or with its title off the first lane.

## The page layout

One primitive draws the top of every page: `PageHeader`
(`packages/ui/src/components/PaneShell/PageHeader.tsx`). It owns the top inset
(`PANE_RHYTHM.headerInset`, 24px, none under a studio band), the 32px title row
(`PaneTitleRow`, the only title row), the space under it (`PANE_RHYTHM.below`,
so the band is 88px, or 104px with a meta line), a `badge` beside the title (a
quiet count chip, as Tasks shows "1,024 open"), a `toolbar` row of 36px under
the band for the controls of a list (Tasks: scope, search, filters, grouping,
menu; no meta line), the title's left edge (its `PageColumn`) and the Close a
studio frame hands down. `PaneShell` draws it, and a page with its own frame
(the Board, the chat room header) mounts it directly. No page sets its own
header padding.

Tabs versus filters: the tabs that change what a page is (Overview, Comments, Changes on a pull
request; the Connections, Impact, Workflows and Meeting pages the same) are `PageTabs`, a 36px row of pills under the title with one sliding selected fill, no
underline and no hairline, that adds 36 to the band. A
segmented control (`SegmentedTabs`) is a filter on a list, such as Open and Resolved, and sits in
the body toolbar. A page never stacks two boxed groups.

The columns beside the page do not take the page inset: a page rail and every
drawer header row (`DrawerFrame`, `DockPanelHead`, `PANE_RHYTHM.drawerInset`)
start 8px down, 32px tall (`headerRow`), so their controls are centred 24px
down, where the page head starts. The sidebar has an inset of its own
(`SHELL_RAIL_EDGE_PX`). `validate-scenes --only header-line` measures the page
head and the drawer header on a page beside the Browser and beside Fix comments
at 1100, 1440 and 1920 and fails a drift over 1px. `validate-scenes --only
title-band` measures the parts of the band on the Board, Tasks, the meetings,
two branch tabs and the agent transcript: 24 above (none under a studio band), a
32px title row, lines of 16 to 24, 32 below or 16 on a `rhythm="section"` page,
24 for a back row, 36 for each tab row or toolbar. The header must be as tall as
the sum of its parts, with 8 over the tabs. A pinned head has no padding of its
own, so only its top and bottom are left out.

The columns of a split page (`StudioRailLayout`) start on one row grid: the
first row is 40px in every column (`data-grid-row="1"`: the rail toggle and the
page toolbar, drawn with `PANE_RHYTHM.firstRow`, so its controls centre 24px
down), the next rows are marked `data-grid-row="2"` and `"3"`
and never take a top offset or a sibling gap of their own. The panel head is
the model: one row for the title, the switcher and the head actions. `validate-scenes --only row-start` measures the scenes in
`validateScenesRowStart.mjs` at 1440 and fails a first row whose center line
drifts over 1px between columns (a page head, or the band of a studio, is left
out: it starts lower), a
toolbar whose controls share no center line, a grid row whose top or bottom
differs between columns, and a list heading (`data-list-heading`) whose left
edge is more than 1px off the title row above it; its line names how many list
headings it compared, so a page cannot pass by measuring nothing. It waits for
running animations to finish and skips controls hidden behind a sticky header.
Its mark check (`sidebarMarkFailures`) holds the state marks of the sessions in
the sidebar to one right edge, the x of the counts, and to the middle of their
row.

A page root names its kind (`page="overview"`) and `PAGE_MEASURE` in
`packages/ui/src/frameGeometry.ts` gives the column it sits on:

| Measure | Pages                                                 |
| ------- | ----------------------------------------------------- |
| column  | every page that is not named below                    |
| form    | Settings (600px), but for Storage, which holds tables |
| measure | Home, an agent conversation and the chat room         |
| full    | the Board and the Calendar                            |

A loading page draws `PageSkeleton` with the same kind, so its title bar and
body start where the page will: `STUDIO_META[kind].skeleton` names the body
shape of each studio (`rows`, `prose`, `room`, `cards`) and whether it has a
rail. A lazy boundary or a page waiting on its first data draws `PlaceSkeleton`
(`shared/components/PlaceSkeleton`) in the shape of what lands, after 150 ms and
never over cached content. A page empty state sits on the page column at the top
left, at the title's left edge (the empty chat stage stays centred).
`app/components/StudioFrame/pageLayout.test.ts` fails when a door or session
page skips the primitive, sets its own header padding, picks a width beside its
kind, borrows another page's skeleton or puts its empty state off the column.

## The frame map

`packages/ui/src/frameGeometry.ts` holds one typed map, `PAGE_FRAME: Record<FramePage, FrameType>`.
A page with no entry fails typecheck. Four frame types:

| Type   | Pages, for example                                                          | Width            | Title left                         |
| ------ | --------------------------------------------------------------------------- | ---------------- | ---------------------------------- |
| column | Home, Overview, Runs, an agent, Workflows, Impact, Notifications, Workspace | 1008, centred    | column + 24                        |
| reader | a plan, a report, a wireframe page, a release, a Guide chapter body         | 1008, centred    | column + 24                        |
| stage  | Board, Calendar                                                             | fluid            | 24                                 |
| split  | Tasks, Mail, Team, Chat, Branch, Changes, Guide, What's new, Settings       | `[rail][detail]` | the detail's column, in its detail |

`frameGeometryOf({ page })` returns the type, the space above the title (the
24px header inset), the title row (32px), the title centre (40px), the drawer
row (32px) and `titleLeft` read from the type. `STUDIO_META[kind].page` names
the page of a studio and `frameTierOf` gives the tier its band draws at; a test
fails when the two disagree.

Five rules:

1. **Band, title and first body edge share one x.** In a split page a studio band (drawn
   only when it holds Close or an accessory) moves into the detail (`StudioDetail`,
   first child of the detail) and the rail starts at the top of the sheet, so it never sits
   over the rail. A split studio wraps its detail in
   `StudioDetail`; `StudioFrame` hands it the band through `StudioBandContext`.
   The detail cell of `StudioRailLayout` is a block, not a flex box, so a detail root
   that is not `StudioDetail` takes `h-full`: `flex-1` there does nothing, and an empty
   child (a native view) measures zero high.
2. **One page rail.** A split page draws its rail with `StudioRailLayout` (288,
   resizable 220 to 420). No page draws a second rail column. The one exception
   is the file list of the branch Changes tab: it is portaled into the session
   frame's left slot as a full height column so the session head and the page
   keep their centred column. An Auto run has no rail.
3. **Stage pages are only the Board and the Calendar.** Nothing else is fluid.
4. **The drawer header is as tall as the page title row.** `DrawerFrame` draws its
   header row as tall as the page title row (`PANE_RHYTHM.drawerInset` and `headerRow`: 8px
   inset, 32px row), with one close control.
5. **First-time states sit at the top left of the page column**, in one `EmptyState`
   layout; only the empty chat stage centres.

Centring lives in `PageColumn` alone (`mx-auto` on `column` and `measure`, none
on `full`). No view centres itself. Sub-pages follow the same tiers as their
parent: Runs > Create, a run, a form, a studio's detail and its loading state
all sit on a `PageColumn`, and `columnContract.test.ts`
walks every studio so a new place cannot sit on the left.

Three width tiers, one rule each:

| Tier    | Width                 | Used by                                                                                                                                                         |
| ------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| measure | `--measure`, 720px    | prose and conversations: plan prose, comment and note bodies, a Brief, the chat room, an agent conversation (`PANE_RHYTHM.prose`, `PageColumn width="measure"`) |
| column  | `--column-max`, 960px | the page column, centred: Overview, settings, cards (`PageColumn`)                                                                                              |
| full    | the pane, fluid       | work surfaces, from the pane's left edge: the Board, the Calendar (`PageColumn width="full"`)                                                                   |

The session head takes the column on every session page; on an agent conversation it takes the centred measure, so the transcript shares the head's left edge.

A body that owns its scroll (`scroll="self"`: the agent transcript and its
composer) puts its own `PageColumn` around the scrolling content and the
composer, so it shares the header's edges; the scroll viewport spans the pane
and carries no gutter.

Prose keeps its 720px measure aligned left inside the column, except on an artifact document page (a plan, a report): its prose, parts, editor, skeleton
and past versions fill the column and share one right edge. The drawer copy of
a plan keeps the reading measure. The `full` tier
is the only exception to centring and ignores the slide below: its right edge
follows the drawer exactly.

**The drawer slide.** When a right drawer opens (Context, a transcript, an
artifact document, a plan) the main area gives up the drawer's track and the
centred column re-centres in the space left of the drawer, keeping its full
width while that space is wide enough. It shrinks only below its frame, down to
the column minimum (560px plus gutters); under that the drawer lies over the
page. Closing the drawer slides the column back. It is one 200ms
ease-out width transition on the drawer's track (`DURATION_BASE_MS`), so the column's centre follows
it in the same frames; it is off under `prefers-reduced-motion`. A route change
never moves the column, with or without a drawer, an agent page included. The pure geometry is
`pageBoxOf` in `packages/ui/src/drawerGeometry.ts`.

No view picks its own width or its own centring. The column changes only when
the window changes or the right drawer opens, never because you moved from
Overview to Review to a chat. `app/components/StudioFrame/columnContract.test.ts` fails under `features/` on any
`max-w-[Nch]`, any `max-w-[Npx]` (Search or run, the onboarding wizard and Workspaces, on one 600px column, are the
listed exceptions), any `max-w-[Nrem]` of 24rem or more, any `mx-auto` outside
the Board frame and two centred empty states (centring is `PageColumn`'s job,
and the test asserts it centres `column` and `measure` and not `full`), `PANE_RHYTHM.measure`,
`DIFF_CAPPED_COLUMN_CLASS` and `max-w-xl` to `max-w-7xl` (with a narrow list
for cards that still use `max-w-xl`), and on a lens the session workspace
mounts without `PaneShell`, or a root that draws a back button of its own. The
panes of a session start with their title.

Detail views (an agent, a pull request, an issue from any tracker, a Review
mode) use `PaneShell` like every other pane. A detail keeps its own header
through the `header` slot, its sections go in `tabs`, and what belongs under
the header (properties, a banner, an approval rail, the agent's next action) is
the first block of the body. A body that owns its scroll, such as a
transcript or a diff, asks for `scroll="self"`.

A Session page reads as one centred column: every child, banner, card and
footer sits on the same edges. Only prose keeps the 720px measure, aligned left
inside the column. Tables, code and cards take the whole column.

An agent conversation sits in the centred 720 measure, like the chat room, with no
exception: the session head, the transcript, the rows above it and its composer share one
column (`PAGE_MEASURE.agent`, the `measure` width).
Tables and code scroll inside the column. A user message is the only filled surface of a
transcript: a bubble that hugs its text, no border, at most 36rem and 96px clear of the
start edge (`PANE_RHYTHM.message.user`), its time and copy button under it, in the agent
transcript, Chat, the Ask pane and the fix run drawer. The agents of a Lead
are rows with no border: in a run chat only a decision is a card. The rhythm is set by the parent's gap
(`PANE_RHYTHM.transcript`): 32px between turns, 16px between the blocks of a
turn, 12px between paragraphs of a message. The last line sits 68px above the composer
(`TRANSCRIPT_FLOOR_PX`, 60, plus the composer's 8px top), room for the line that floats over the
box, and a sent message 40px under the top of the view, both in `useScrollPin`.

**The Branch page** is one detail whose header, Ask button and every section
body share the 960px column, so nothing moves from one section to the next. Its
sections are the tab strip under its title, so the page has no rail of its own
(`BranchDetail` draws the studio band first when a host hands one through
`StudioBandContext`). The Changes tab puts its file list in the session frame's
left slot, outside the column, so the diff keeps the column. The Pull request
entry is one column: a label 96 property block in three groups, then the
description and the activity. Comments is one full-width list; the open comment
and its properties read in the comment drawer beside it.

## Layout: fixed-height shell, scroll on content

Each pane is a fixed-height column that hides its own overflow. Only an inner
region scrolls. The pane itself never scrolls.

```tsx
<div className="flex h-full flex-col overflow-hidden">
  <div className="shrink-0">{/* header zone: sticky context */}</div>
  <ScrollFade className="min-h-0 flex-1">{/* body zone: scrolls */}</ScrollFade>
</div>
```

The back row (the page head below a tab, or a drawer's title row with its close) never
scrolls away. The rest of the header steps aside while you read on every page
and drawer (below). The body (`flex-1 min-h-0`) is
the only scroll region. `min-h-0` is what makes the overflow happen there
instead of on the pane. A sub-section with its own header repeats the same
split. Each view owns its own `ScrollFade`. Never wrap the whole pane in one
global scroller, because that pushes every view's header through the same
mask.

A flex-column child that fills the rest of its parent is `min-h-0 flex-1`,
never `h-full`. `h-full` beside a `shrink-0` sibling makes the child as tall as
the whole parent, so the pair overflows by the sibling's height and the sheet
clips the bottom edge (the message box ends up half under the window).
`PaneShell` takes a `lead` prop for blocks pinned under the back row, above a
self-scrolling body: the lead is `shrink-0` and the children sit in a
`min-h-0 flex-1` fill slot. The `fill-child-uses-min-h-0` ratchet counts the remaining `flex h-full
flex-col` roots and only ever falls.

### A header that steps aside while you read

Every `PaneShell` keeps the back row (the page head below a tab) and the `lead` pinned at
the top; the rest of the header sits above the body and steps aside while you
read. There is no static mode: a body with nothing to scroll keeps its header.
A page that draws its own `PageHeader` (Board, Chat) wraps the header
and the body in `RevealRegion`, the same region `PaneShell` uses, with any
composer below it. `DrawerFrame` pins its title row (the close is its way
back) and steps its meta line, overlay hint and toolbar aside; the back link
rides at the top of the body, so it stays too. In a region the title row is the
pinned row (`DrawerRegion`, on `sticky-surface-subtle`), so text passes under it.
A drawer whose body scrolls itself always draws the region; any other drawer with
none of those draws no region. The first vertical `ScrollFade` of the body to
mount is the page scroller: it finds the header through `HeaderRevealContext`
(`packages/ui/src/useHeaderReveal`) and claims the role, so a nested scroller or
a later sibling never drives the header and a page adds nothing. A scroller that
is not the reader (the Changes file tree in `ChangeTree`, a side list) passes
`isPageScroller={false}`: it never claims the role, whatever order the body
mounts in, and the scrollers inside it stay out too. The role frees only when that
scroller unmounts, and the next claim starts clean: no wheel, touch or thumb
drag from before counts, and a settle still waiting for its frames is dropped
(`revealEngine.ts`). A region of sibling lanes (the Board, `hasLanes` on
`RevealRegion`) lets every lane claim: the lane the reader last wheeled, touched,
keyed or dragged in leads the shared header, a lane at its top or with no room
brings it back, and an app scroll in another lane never counts. One pure function,
`headerRevealOf`, decides, with the same numbers on every page whatever the
header height or what sits above the scroller: 24px of deliberate scroll down
hides the header, 8px up brings it back, and so do the top of the page,
keyboard focus inside the header and a new `revealKey` (the Branch page passes
its tab, so a tab change brings the header back even when React keeps the
scroller). When the header leaves, the whole body (a toolbar above the
scroller included) moves up with it (`--reveal-shift`) and grows by the same
height in step, so its bottom edge never moves: a composer at the foot of the
body stays put and a chat pinned to its last line keeps it. The back row and
the `lead` overlay the top of the region (`RevealRegion` `pinned`): the engine
measures them on resize and paints `--reveal-inset`, and the header sits at that
inset (`--reveal-top`, or its own height above the region when hidden, so it
never shows through the frosted row). The `PaneShell` body scroller
(`ScrollFade` `isUnderPinned`) runs from the bottom of the shown header, or
from the top of the region once the header steps aside or is pinned, with the
inset as its top padding and `scroll-padding-top`, so text scrolls under the back row and
an anchor lands below it. A self-scrolling body works the same way: the pane
does not pad, and every vertical `ScrollFade` at the top of the body (the
reader, and a side scroller beside it such as the Changes file tree) reads
`PinnedInsetContext` and takes the inset itself, so text passes under the
frosted row there too. A side scroller still never drives the header, and a
scroller nested inside one that took the inset does not take it twice. A sticky row inside the scroller (a list group label, a diff file
header, the report outline) sits at `top: 0`: a sticky box parks at the
scroller's padding edge, so the inset padding already puts it right under the
pinned zone, and `top: var(--reveal-inset)` would count the inset twice. A page whose header is a
status bar the reader keeps (the artifact page, `PaneShell` `isHeaderPinned`)
puts it in the pinned zone with the back row instead: nothing steps aside, and
the document scrolls under both. The header's `top` (`--reveal-top`) and the body's `top` and `height`
(`--reveal-shift`) read vars painted in the same `paint()` pass; never move one of them with `translate`, which runs on the
compositor a frame apart and makes a pinned last line wobble. A page with less
than 24px left to scroll once the header is gone never hides it, and a hidden
page that runs out of room brings it back, so a short diff never strands the
header. The session head does not follow this decision: it keeps its open layout while the page scrolls under it. The `pane-meta`
line is `min-h-4`, never a fixed 16px, so a taller item grows the band instead of being
cut. Near the end the header stays too: it hides only while a full header
height of content is left below where the scroll will land (its position plus
the wheel or key distance still on its way), since hiding there would shrink
the range under the scroll and snap the page back. Only the reader moves the header
(`scrollIntent.ts`): a scroll counts when it follows a wheel, a scroll key on
the content (never one typed into a field), a touch move or a track press on
that same viewport, in that direction and no larger than the input asked for;
real movement spends that budget, so a later app move is not counted. A thumb
drag holds the header and the layout still until the pointer lifts, then
settles once on the whole move, so the drag never reverses. Code that scrolls
on purpose holds the header first: with `useHoldAppScroll` inside the shell
(`useScrollMemory`, the diff file jump in `useSnapToTop` and `useScrollAnchor`
do), or through `appScrollIntoView({ element, block, behavior })` and
`appScrollTo({ viewport, top, behavior })`, which hold every reveal region
around what they scroll, so code that sits above its own shell (a studio, a
drawer, a find bar) holds the right one. Follow and autoscroll (the agent
conversation, Chat, a script log, the Ask pane), scroll anchoring and keyboard
moves always go through one of them, so new messages never hide or show the
header. The slide is not a layout move: `useScrollAnchor` reads its tracked top
without it (`revealSlideOf`), so the transcript never scrolls the reader back; a jump a click makes reads as the app's even without one, since no
scroll input comes before it.
Holds are versioned, so an older one never ends a newer one. A side scroller
that sits beside the reading scroller in the body (the conversation dock above
the composer) passes `isPageScroller={false}` to its `ScrollFade`.
The slide uses `--duration-base` and `--ease-enter` to arrive,
`--duration-quick` and `--ease-exit` to leave, and is off under reduced motion.
A body with no scroller keeps the header in place. The terminal output (xterm)
owns its own viewport, not a `ScrollFade`, and is never inside a reveal body,
since any change to its height refits it: the Terminal panel head holds its folder, tabs and menu in one row. The setup wizard keeps its one header row: it holds the way out
(**Close** or **Set up later**) and the step progress, so it is the back row
and nothing in it steps aside. A page inside a studio passes `back`, which
pins its whole head (the workflow editor, a provider in Spend). A
failure banner never goes in the header: it is the page's `lead`, pinned under
the back row (rule 13). The one exception is the Branch page history card (a
stopped or finished rebase): it is a tall card with its own verbs, so it sits in
the header column above the title, in flow with the column gap, and can never
cover the title row the way a pinned overlay can.

## Scroll edges fade, never hard-cut

Every scroll region is wrapped in `ScrollFade` from `@goodboy/ui`. Raw
`overflow-y-auto` is forbidden (the `raw-scroller` ratchet only ever shrinks).
The viewport hides its native scrollbar, and `ScrollFade` draws its own thumb in
overlay: a track 2px from the edge, a 6px pill that grows to 8px under the
pointer, in the `scrollbar-thumb` / `scrollbar-thumb-active` tokens. Under a
pinned zone (`isUnderPinned`) the track starts at the head's hairline (`top:
var(--reveal-inset)` plus 4px) and runs the full content height, and the thumb
length comes from the visible height over the content height, never the whole
box, so the head costs no vertical space and the track follows the inset when
the head folds. It never takes width from the content, so a mouse user can see
how long a list is without scrolling first, and the fade is not the only sign a
region scrolls. It shows on scroll or on hover, hides 900ms after the last of
either, and stays lit permanently under the system's "always show scrollbars"
setting (read once through the `system_scroller_style` Tauri command, exposed to
`ScrollFade` through `ScrollerStyleContext`). Pass `scrollbar="none"` to a
`ScrollFade` that must never show a thumb (rare; most viewports want the
default). A region that must drive its own scroll (a log that follows its tail)
passes `viewportRef` and `onViewportScroll` instead of reaching for a raw
scroller. A `textarea` or a `contenteditable`, which cannot be wrapped, gets the
`.native-scroll` class instead: a thin native scrollbar in the same
`scrollbar-thumb` token.

**Give it a bounded height**: `min-h-0 flex-1` inside a flex column, or a
`max-h-*` on the root. A root with no height limit does not throw an error. It
renders as a list with no end, which is why this breaks without anyone
noticing.

**The header must sit outside the fade.** The fades are overlays with absolute
position, painted above the viewport. So a `sticky` header inside the scroller
is covered as soon as the region scrolls. An opaque `bg-*` does not save it,
because the overlay paints over the header, not under it. The fix is in the
structure. Titles, breadcrumbs, toolbars and error banners live in a
`shrink-0` zone outside. Only the body is wrapped. A scroller whose sticky
headers belong to its body, such as the file headers of a diff, passes
`fadeEdges="end"`: only its bottom edge fades, so the header on top stays
sharp.

**A sticky header blurs what passes under it; it never casts a shadow.** The
pinned back row, the artifact page's pinned zone (back row and status bar
together), the sliding header of a `RevealRegion` and the sticky rows of a list
take `sticky-surface`: the background at 80% over `--material-blur-thin`. A
header on `subtle`, a drawer's title row and a diff file header take
`sticky-surface-subtle`, the light frost at 90% over the same blur, so a row
that parks under the pinned zone never stacks two strong frosts. Under a session
head the overlay and the sliding header take `sticky-surface-head` instead, the
opaque `background` with no blur, and the pinned row adds none of its own, so
the transcript never reads through the head controls and the head ends on one
hairline. The two frosts are opaque under `prefers-reduced-transparency:
reduce`. No `shadow-*`, no gradient band, no `bg-background` on the header
itself. Its block padding leans down: the pinned zone is `pt-inset pb-default`
(`PANE_RHYTHM.pinnedInset`), the page inset above, and a header under or inside
it adds no inset of its own. Page content scrolls under the pinned zone, so the
blur is what the reader sees there, and the scroller's top fade is off under it.
A drawer's back link sits in the frame above its scroller, so nothing passes
under it and it needs no surface. The only edge is the `border-soft` hairline of
`ScrollFade edge="line"`, which fades in over `--duration-quick` once the view
is scrolled; the page scroller under a `RevealRegion` header takes it by
default, without a top mask so a sticky row inside it stays sharp, drawn at the
bottom of the pinned row when the scroller runs under it. `fadeEdges="end"`
keeps the top edge to the sticky rows, so no hairline fade is drawn there.

## Dividers separate chrome from content, never content from content

Chrome and content separate with the edge of the content sheet, not with a line:
the top bar, the left column and a studio rail draw no horizontal `Divider`
against the content and the board header sits `gap-section` above its columns. A
`Divider` marks what is left of the boundary between chrome and a pane's
content, never a boundary inside content. Allowed: a vertical divider inside the
chrome (between top bar or footer groups), a pane's fixed header against its
scrolling body (the chat composer in a `PaneShell` dock, the `DrawerFrame`
header, the comment action bar under the Branch thread), and inside a floating
surface (popover, Search or run) the seam between its header or input and its
list, at most one per side. A page whose dock reads as the end of its document
(the orchestrated run, its queued hints over the composer) passes
`dockEdge="space"` to `PaneShell`: no divider, the composer's own surface and
the dock's padding separate it.

Inside content, separation comes from gap (`gap-tight`, `gap-default`, `gap-section`), from
a band (`Band`, `bg-fill` inside its parent), or from a label
that carries text (`Eyebrow`). An unlabeled line inside
content is a bug, not a style choice. A toolbar group or a dialog block that
sits inside content does not get its own `<Divider>` either: it gets a `gap`
or a card.

Never use a `border-t/-r/-b/-l` on a container as a divider. Borders that draw
a control's own shape are fine.

`apps/desktop/src/__tests__/regressions/divider-sits-between-chrome.test.ts`
guards this with a frozen debt list: a violation already in the codebase may
be listed there, but the list only shrinks. Each allowed file carries a
reason: `chrome` for one of the boundaries above, `markdown` for a table rule
or a `---` break that the Markdown renderer draws because the source text asked
for it, and `debt` for a line inside content that has not been migrated yet. A
short list of files is exempt from the border check because their `border-t/b`
draws a control's own shape (a corner bracket, an input underline), not a seam.

## A dialog is the last resort, not the default

Anything that belongs to a control opens next to it, as a `Popover`. The
popover is portaled to `document.body` and positioned from the trigger's
`getBoundingClientRect()`. One hook owns the whole mechanism: fixed
coordinates, backdrop, portal, Escape, and flipping above the trigger when
there is no room below. Use it instead of rebuilding any piece by hand. Under
it, `placeFloating` (`packages/ui/src/placeFloating.ts`) places every popover,
menu and tooltip: it keeps `SHELL_GUTTER_PX` (12px) from every window edge and
caps the height at the room left, so a long list scrolls inside. A
centred overlay for a menu that clearly belongs to something on screen is a
bug, not a style choice. A hand-rolled version gets two things wrong without
any error. First, paint nothing until the first measurement, or the panel
flashes at `0,0`. Second, recompute on `scroll` with capture `true`, because a
scroll in any ancestor moves the trigger. A card that sits beside its anchor
instead of under it (the update card beside the rail mark, the session hover card) takes both from
`useFloatingPlace` in `@goodboy/ui`, never from a copy of the clamp. A surface
that is open while its box shows (the composer quick actions, the queued line
over an input, a failed switch beside the workspace mark) floats through
`AnchoredLayer` (`top`, `bottom` or `right` of its anchor): it portals, places from the element it is rendered in and
keeps `SHELL_GUTTER_PX` (12px) from every window edge, so a clipping parent
never cuts it. A class line that is `absolute` and `top-full`, `bottom-full`,
`left-full`, `right-full` or `z-popover` is the `absolute-popover` forbidden
pattern, held at zero. A popover
width comes from `POPOVER_WIDTH_CLASS` and `POPOVER_WIDTH_PX`, and its height is
measured, not written down.

**Confirmations never open a dialog.** A destructive action confirms through
`ConfirmPopover`, one placement anchored to its trigger, and a restorable one
acts at once with Undo. That way the thing being destroyed stays visible while
the user decides and the page under it never moves. Its behaviour and trigger
styling belong to
[actions.md](../packages/ui/design/actions.md#action-zones).

**`Dialog` survives for the three cases an anchor cannot serve**: a full-screen
viewer, a multi-step flow that owns the whole screen, and a blocking system
prompt. Everything else is a popover or inline. A centred `Dialog` sits on
`bg-floating`, like popovers, toasts and Search or run; the full-screen
viewer passes `size="full"` and `surface="screen"` to stay on the content surface.
`ImageLightbox` is that viewer: the native dialog traps Tab, focuses Close on open and returns
focus to the opener on close. Given several images it shows a rail of them in the `Dialog` panel. Search or run and the session switcher are not dialogs; they
share `Scrim` from `@goodboy/ui` for their backdrop. Any line that
sets a background on a `z-popover`, `z-toast` or `z-command-palette` layer uses
`bg-floating`, and `no-token-bypass.test.ts` holds that.

## z-index: a named scale, not a magic number per file

Some overlays are app-global and short-lived. They must win against every
full-page surface, because their trigger stays visible and clickable no matter
what is open under it. These use named tokens from the `@theme` block in
`styles.css`, under `--z-index-*`. Tailwind v4 turns each key into a
`z-<name>` utility. The values and their order are the table in
[surface-ladder.md](../packages/ui/design/surface-ladder.md#z-index-tokens), with a
native `<dialog>` above all of them in the browser's top layer.
`no-token-bypass.test.ts` rejects `z-[N]` and a bare `z-N` above 40. A new global layer gets a named
token and a row in the table.

That order is a precedence chain, not taste. Each step must sit above the one
under it, because it can be opened while that one is still open. **A control
earns a name here only when its trigger stays clickable under a fullscreen
studio**, so it can be opened while that studio is up. The popovers of the
top bar and the left column qualify, because a studio leaves both clickable.
Anything narrower keeps the nearest local `z-10`..`z-40`. That value is scoped
to one card, toolbar or pane, and never compared against a full-page studio.
This is why the chrome builds its own popovers instead of raising the shared
one. Many pane menus use
the shared popover, and raising it would raise all of them at once.

## Focus rings

Interactive controls compose `FOCUS_RING` from `@goodboy/ui`. It draws a
two-pixel `focus-ring` token and removes the native outline. A control clipped
inside an overflow-hidden row adds `ring-inset`; it does not weaken or resize
the shared ring. A ring written by hand (`focus-visible:ring-2` outside
`focusRing.ts`) is counted by `own-focus-ring.test.ts`; the only copy left is
the `group-focus-visible` ring of a history commit row, whose ring sits on a
child of the focused element.

The global `:focus-visible` outline lives in `@layer base`, so `outline-none` on a utility wins
and a field draws one ring: the container with `focus-within:ring-2`, the inner input with no
border, ring or outline (`SearchField` is that pattern).

A ring shows on keyboard focus only: it is `focus-visible`, so a click never
draws it. Every control in the top bar, every switch and every checkbox composes
`FOCUS_RING`, and the `controls` journey tabs through the bar and a Settings row
and checks the ring by the constant, not by a class written in a test. A
selected card is a fill plus a check, never a ring, a border and a wash together.

## A clickable control comes from a primitive

A raw `<button>` carries none of the focus ring, the busy state or the tooltip
rule, so a control you click is a primitive from `@goodboy/ui`:

| Family  | Primitive                                                                   |
| ------- | --------------------------------------------------------------------------- |
| row     | `SelectableRow` (one button), `InteractiveRow` (a row with its own buttons) |
| tab     | `PageTabs` (page tabs), `SegmentedTabs` (filters), `ChoiceCards`            |
| chip    | `Chip`                                                                      |
| link    | a link, or the link style of the surface                                    |
| icon    | `IconButton`                                                                |
| control | `Button`, `GhostActionButton`, `MenuTriggerButton`                          |

`raw-button.test.ts` sorts every raw `<button>` into those families from its
class string and counts it per file (`raw-button.baseline.json`). It also counts
the row family alone (`raw-row-button.baseline.json`), the one with a primitive
that fits today. Both counts only fall. A raw row button that sits
beside the hover layer is the first to move to `SelectableRow`.

## Row actions rest quiet

A row that carries verbs keeps them in one fixed cell and draws them with
`row-actions` (`styles.css`), on a row that is a `group/row`. The cell is empty
at rest and fills on hover, on focus inside the row, while a menu or confirm
opened from it is open (`aria-expanded`), and while the row's right click menu
is open (`data-menu-open`). Once per install it also fills on every row of the
first list the pointer enters, while the pointer stays in that list: the
`RowActionsCueBridge` sets `data-row-actions-cue` on the list. The `⋯` of a row
that opens the same menu on right click passes `ROW_MENU_TOOLTIP`
("More actions. Right click or Shift+F10"). The verbs stay in the tab order, so the keyboard
reaches them without a hover. Every verb is also in the row's registry menu on
right click and Shift+F10. Write the reveal as `row-actions`, never as
`opacity-0` with `group-hover:opacity-100`: `no-hover-only-actions.test.ts`
counts the second form. A status the user must see (Stopping, Force stop) is
not a verb and sits outside the reveal. `MonitoringStudio/MonitorItemActions.tsx` is
the reference.

## An expanded row is one group, not two

A disclosure (a header plus the body it opens) is a single surface. The
container owns the border and the open background. The header sits inside it
with no border of its own. The body continues under the same rail with no gap
between the two. If you add a second bordered box below the header, or a
`gap-*` between header and body, the open row reads as two unrelated
components. Nothing inside the body draws its own box. A labelled section is
an `Eyebrow` plus its content, never a nested card.
