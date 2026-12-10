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
[DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md)'s gap table. Never an
arbitrary value, and never `gap-3` or `gap-6`.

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
`p-5`, `py-5` and `pb-5` are gone, and `padding-off-scale` counts them.
A card never takes more than `p-default`.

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
values are in [DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md#radius-scale)'s
radius table.

Type takes a role, never a size, a weight, a leading and a tracking written
one by one. A page reads in five levels: `text-title` (18/28), `text-heading`
(15/24), `text-prose` (15/24, the one reading size), `text-ui`
(13/20) and `text-meta` (12/16). A number that lines up (time, cost, count)
adds `tabular-nums`; `text-meta` and `text-chip` do not force it. Spacing takes whole steps of the 4px grid, never a half
step. The roles and the ratchets that count the raw classes and the half steps
are in [DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md#type-scale).

Four more scales are ratcheted to zero by `scale-rules.test.ts` and
`row-heights-on-the-scale.test.ts`: an icon is `ICON_SIZE.mark`, `row`, `control`,
`notice` or `hero` (10, 12, 14, 16, 18), never a number; a gap between blocks is
8, 16 or 32px (`gap-tight`, `gap-default`, `gap-section`), with `gap-0.5` and `gap-1`
inside one control, never `gap-3`, `gap-5`, `gap-6`, `gap-7` or `gap-10`; a one-line row is 24, 28, 32, 36, 40 or 48px high;
`font-mono` is code (a branch, a path, a command, a sha), and a number is sans
with `tabular-nums`. Text colour follows `TEXT_ROLE` (label, secondary, hint,
disabled). See [DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md#icon-ladder-and-row-scale).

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
[DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md#surface-ladder). A colour
class with no `--color-*` token behind it fails `no-token-bypass.test.ts`.

`bg-chrome` is the app frame and nothing else. `AppShell` paints the window
once with `bg-backdrop` (flat chrome, no glow), and the top bar and the left
column stay transparent on it, so one field runs behind both. The main pane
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
sits in). A sheet corner rounds only
where the chrome wraps it on two sides: beside the places rail, the top-left and
bottom-left corners take `rounded-frame` (10px) and one uniform 1px
`frame-edge` border runs along the top, left and bottom (`sheetEdge`
`wrapped`); with the tool rail there the page rounds all four corners
(`pushed`). With no left column the sheet has no radius and only a top and
bottom edge (`flush`). The places rail has no resize handle, so the sheet's
left edge never changes colour on hover. A studio is drawn
inside this sheet, over the page it replaces (`[data-studio-slot]`, `z-studio`),
so it keeps the sheet's shape. A studio that draws its own sheets beside a
panel (Tasks, Chat, Workflows, `data-studio-sheet-owner`) turns the outer
sheet's border and background off while it is open, and back on as it leaves.

The top bar is drawn outside the window grid. Its centred layout uses two
equal flexible outer columns around the command center. Page breadcrumbs stay
in the content column of the pane that owns them and do not set the top bar's
size.

The sheet is drawn by `DrawerColumn`, not by `main`: `AppShell`'s `main` is a
plain grid cell and `DrawerColumn` with `frame="sheet"` draws the page
container (`data-container="page"`, the sheet shape above) and, beside it, the
drawer container (`data-container="drawer"`). The drawer container holds the
panel and the tool rail: one surface (`bg-drawer`, one step quieter than
`bg-background`), flush with the window's right edge, rounded on its two left
corners (`rounded-l-frame`), with a `frame-edge` border on three sides, 12px from
the page container (the resize handle sits in that gap). The page container
rounds all four corners whenever the rail is there. Closed, the container is the
rail alone, 56px wide, 44px and icons only under a 1100px window
(`TOOL_RAIL_WIDTH_PX`, the same form as the places rail), and its aside is that plus
`DRAWER_GUTTER`, the 12px `SHELL_GUTTER_PX`. `DrawerDockBox` draws one rail host
(`data-drawer-edge`) as the last child of the container. `DrawerColumn` hands
it to the page through `DrawerEdgeContext`; `ShellToolRail` (and `SessionFrame` in a frame without the
shell rail) portals the one rail tree into it. The host is the same element
closed, pushing, over the page and while a handle drags. The rail stays pinned
to the window's right edge and the dock opens to its left, with no gap, line or
radius between them. `DrawerColumn` keeps a 12px bottom inset below the shell
containers. The aside is the panel width plus `DRAWER_GUTTER` plus the rail
(`drawerAsideWidthOf` takes `railWidth`). The pane gives up that width and the centred column slides
left to re-centre in what is left of it (see The content column). The drawer
pushes only while the content, excluding the session rail and tools, keeps 464px
for a side drawer or 560px for a reader, plus 48px of gutters. `drawerLayoutOf`
owns this rule and takes the measured rail width as the content inset and as
`edgeWidth`; `DrawerContentContext` supplies the whole column width. Every tier
shrinks toward its minimum before it covers: it pushes at `min(saved, room)`
while the room holds the minimum (384 side, 480 reader and tool). A side
drawer pushes from 968px of column width (912 of content plus the 56px rail),
956px beside the 44px rail, so at the smallest window (1024 by 700, a 980px
column) a narrow panel still pushes; a reader pushes from 1160px. The 8px
`DRAWER_INSET` remains part of the sizing reserve in `pushReserveOf`. Below the
minimum the drawer lies over the page, full height, with no veil, and the page
stays live. Over the page the aside is absolute at the window edge and a spacer
of the closed width stays in the flow, so the page does not grow; the rail sits
in the same container, so a tool can still switch or close the panel. The host is
measured after every commit (and by a `ResizeObserver` after that), so the
overlay panel plus the rail always fit in the sheet and the column never covers
the panel's primary or its Close. Over the page the dock reveals to the left
of the rail through a clip (`animate-drawer-dock-in`) and clips back on close
(`animate-drawer-dock-out`). The keyframes in `apps/desktop/src/styles.css`
keep the rail still. `useSnapAfterFloat` lands the aside at its closed width
with no width transition.
`sizing` on `DrawerColumn` is `side` (400, drag 384 to 560), `reader`
(720, drag 480 to 1000) and `tool` (every tool: Terminal, Browser, Monitor, Scripts, Ask; 720, drag 480 to the room the session column leaves, so
past 1000 on a wide window; it shrinks to the room on a narrower window while 480 fits, so at
1440 it pushes like the terminal instead of lying over the page); each tier
has its own saved width and a handle. `placement="overlay"` skips the push
rule for a drawer that always lies over the page; the thresholds (928 for
`side`, 1344 for `reader`, 1104 for `tool`) are pinned by `drawerGeometry.test.ts`. The pure geometry lives in
`packages/ui/src/drawerGeometry.ts` (`drawerLayoutOf`, with `drawerWidthOf`,
`drawerModeOf` and `mainWidthOf` on top of it) and `drawerGeometry.test.ts`
sweeps every main from 600 to 2400 and runs a width matrix: 1024, 1440 and
1920 windows at zoom 0.8, 1 and 1.25, beside a left column of 240 and 400.
`selectDrawerSizing.test.ts` takes every drawer kind at 1280 and 1440 and
checks the panel ends on the column edge in both modes, with `DRAWER_GUTTER`
inside the aside. A pushing card grows from the window's right edge: the aside
eases its width with its right edge fixed (`justify-end`, `overflow-clip`, so a
field focused while it opens cannot scroll the track), the card follows it with
its border and corners in view (the card clips with `overflow-clip` too: a
`scrollIntoView` inside would scroll an `overflow-hidden` card out of reach),
and the content keeps its final width
(`--goodboy-drawer-panel` minus its 1px border, in `DrawerDockBox`)
pinned beside the rail and fades in once there is room (`drawer-content-in`).
Closing, the card keeps a copy of its content for `DURATION_BASE_MS` (200ms) while the
width eases to 0 and the copy fades (`drawer-content-out`). `drawer-overlay-in`
slides at most the 8px inset; the overlay card starts that far outside the
sheet and is clipped by it. `drawer-overlay-out` and `drawer-fade-out` run
`DRAWER_EXIT_MS` (120ms) while `useDrawerExit` keeps the overlay card mounted
after a close. `DrawerColumn.test.tsx` pins the structure that math assumes (the two
containers as siblings, a 12px `w-3` handle gutter, the overlay container's
`rounded-l-frame` and `border-l`, the overlay track's min width and the push
panel variable). `DrawerColumnRail.test.tsx` checks that the rail is last and
stays on the window edge as a panel opens or resizes.
[navigation/home-and-drawer.md](navigation/home-and-drawer.md#the-right-drawer) owns what goes in it.

**The dock solver.** `dockLayoutOf` (`packages/ui/src/dockLayout.ts`) lays out
the whole frame from left to right: page, one detail, a grid of at most two
columns of two tool panes, and the tool rail on the window's right edge. It
reads the tier sizes from `DRAWER_TIERS`, the page minimum from
`pushReserveOf` (528 for narrow panes, 624 once a reader or a tool
pushes, so the page keeps 516 or 612) and `SHELL_GUTTER_PX` (12) between
page, detail, columns and rows and above the bottom edge. The last column
touches the rail. It gives way in one order: panes narrow to their minimum,
the tools first, then the reader, then narrow panes; then two single panes
stack in one column; then a detail lies over the page while the grid still
pushes; only then does everything lie over the page, ending at the rail and
starting at least 24 from the page's left edge. `dockLayout.test.ts` pins the
window table (1728, 1440, 1280 and 1024) and sweeps every window from 900 to
2600; `regressions/drawer-rule.test.ts` keeps its sizes in their owners. It
also picks the rail form: under a 1100px window (`shellRailFormOf`) both rails
turn 44 wide, icons only (`SHELL_RAIL_WIDTH_PX`, `TOOL_RAIL_WIDTH_PX`), and
reports it as `railForm`; a caller may still pass its own rail widths. At 1024
by 700 a narrow pane pushes beside a page of 524 and the Browser lies over the
page, left of the rail that stays at the edge. `DrawerColumn` runs it for every
combination, one tool, the detail alone and `placement="overlay"` (`canPush`
false) included, passing the measured column and the rail it hosts
(`useDockGrid`, `DockGrid`, a CSS grid whose tracks are the column widths and
12px gutters, so a pane keeps its node when the pair turns or stacks); the
narrow tool rail is what lets its narrow panel push at 1024
(`DrawerColumnNarrowWindow.test.tsx`). A detail that the solver lays over the
page while the tools push floats alone, left of the dock, and the tools stay
beside the page.
`DrawerColumnGrid.test.tsx` pins the order, the widths, the stack, the focus
border and the turn key.

**The places rail never folds.** `AppShell` takes it as `leftRail` and gives
it an `auto` grid column, so the rail's own width (64px, 44px under a 1100px
window) sizes the track: no resize handle, no saved width, no fold layers. The
shell takes no other left column.

The top bar's left zone starts with Sessions, then the workspace identity and
Repositories. It adds `--titlebar-inset`, which defaults to 0px in
`styles.css`; on macOS `useTitlebarInset` raises it to 72px so the traffic
lights, drawn inside the bar by the overlay title bar, never sit on a control,
and drops it back to 0px in full screen. A window without a top bar (Workspaces)
keeps a 36px drag strip at its top edge instead.

## The content column

Every main pane renders through `PaneShell`, and its crumb, header and body
sit in one `PageColumn`. At rest the column is centred in the pane, with equal
space either side: Overview, Runs, Agents, Artifacts, the session pages, Chat,
Workflows, Tasks detail, settings pages, agent and pull request detail. The
session head (the title row and the tabs or crumbs, drawn once by `SessionWorkspace` on
the `column` measure), the page header, the body and the footer share the same column
edges, so moving from Overview to Runs to Agents to a settings page never shifts the first
letter, and the head never moves between tabs. Its actions end at the column's right edge,
the page header actions' right edge. A detail page (an agent, a lead, a run) draws no title
of its own: `SessionHeadFrame` hands it slots through `SessionHeadSlotsContext` (`page`,
`aside`, `lead`), and the Lead, agent, branch and artifact pages fill `page` through
`PageHeadFill`, one title row with its state after the title, details line and tabs under the
crumbs. A lead or agent page puts the run controls and the more menu at the right end of
that title row, and a side column such as the lead's Agents beside the head and the page, full height, with
its header on the frame first row (`PANE_RHYTHM.firstRow`). The head and the page then
centre in the space left of that column, so they keep one left edge. The frame has the same
slot on its left (`data-session-lead`), which holds the file list of the branch Changes tab
(`useBranchRailSlot`). Only the page on screen
fills the slots: `HeadSlotsGate` gives a kept lens layer that is hidden (under an agent page, or
an earlier tab) no slot, so a run page under a step page never adds its name or controls. The head sits above
the page (`data-session-head-band`, `z-40`), and `useHeadInset` writes its height as
`--head-inset` on the column; the page's outermost `RevealPane` (it reads
`UnderHeadContext`, which it clears for everything inside it) reaches up by that inset
(`relative`, `-top` and a height of 100% plus the inset, the same reach-under a
`ScrollFade` uses, never a margin) and its `RevealRegion` pads the pinned overlay by it, so
content scrolls under the title row, the crumbs or tabs and the pinned rows alike, behind
one opaque `sticky-surface-head`. A page that is not a `PaneShell` starts below the head. The head is compact and breathes through three tokens, never per page: `PANE_RHYTHM.head.trail`
(the 24px trail row of a detail page: the session name as the first crumb, the crumbs up to the
parent, New and Close as icons), `PANE_RHYTHM.head.rows` (8px between the trail, the title row
and the tabs) and `PANE_RHYTHM.head.inset` (8px above and the same 8px below a session head, on the band, open and folded). The
page is named once: by its title row, or by the last crumb when the page draws no title row.
The open head is 96px on the Lead page, 140px on the branch page with its tabs and 92px on the
Overview; `validate-scenes --only head-height` reads them in both themes and fails a row
whose text is off its centre or a head off the left edge of the page's content. Inside a page header the blocks (the title with its meta
line, the tabs, the toolbar) sit `PANE_RHYTHM.head.block` (8px) apart; a title and its meta line
stay one block. The gutter is 24px a side, 16px once the
pane is under 720px wide. The gutter switch is a container query on the pane
(`@container` on the `PaneShell` root, `@max-[720px]:` on the column), never a
media query on the window, because the space that counts is the pane's.

The reading column is 960 wide (`--column-max`) plus its two gutters, centred,
one column for every reading page. The title's left edge is the
column's left edge. The Board, the diff and the Terminal are full width with the
same 24px gutter. `validate-scenes --only page-column` measures the session
overview, Tasks and Artifacts: a column over 1008 wide, one off centre or a
title off the column edge fails, and a full-width page that does not fill its
pane fails.

## The page layout

One primitive draws the top of every page: `PageHeader`
(`packages/ui/src/components/PaneShell/PageHeader.tsx`). It owns the top inset
(`PANE_RHYTHM.headerInset`, 8px, none under a studio band), the 32px title
row (`PaneTitleRow`, the only title row), the 8px under it (`PANE_RHYTHM.below`,
so the band is 48px, or 64px with a meta line), a `badge` beside the title (a
quiet count chip, as Tasks shows "1,024 open"), a `toolbar` row of 36px under
the band for the controls of a list (Tasks: scope, search, filters, grouping, menu;
84px in all, no meta line), the title's left edge (its
`PageColumn`) and the Close a studio frame hands down. `PaneShell` draws it, and a
page with its own frame (the Board, the Terminal, the chat room header)
mounts it directly. No page sets its own header padding: the Settings detail,
the board frame and the terminal drop their own top rows.

Tabs versus filters: the tabs that change what a page is (Overview, Comments, Changes on a pull
request; the Connections, Impact, Workflows and Meeting pages the same) are `PageTabs`, a 36px row of pills under the title with one sliding selected fill, no
underline and no hairline, that adds 36 to the band. A
segmented control (`SegmentedTabs`) is a filter on a list, such as Open and Resolved, and sits in
the body toolbar. A page never stacks two boxed groups.

The columns beside the page share that header line: the session rail top row
(`data-rail-top`, `data-header-line`), the first icon of the right rail
and every drawer header row (`DrawerFrame`) take `PANE_RHYTHM.headerInset` and
`PANE_RHYTHM.headerRow` (`h-8`), so their tops and centres match the page title
row. `validate-scenes --only header-line` measures all four on
`r4-rail-tools-open` at 1100, 1440 and 1920 and fails a drift over 1px.
`validate-scenes --only title-band` measures the band of the Board, the
session overview and the agent transcript and fails a height outside 40, 48 and
64 (plus 36 per tab row or toolbar, which it does not count).

The columns of a split page (`StudioRailLayout`) start on one row grid: the
first row is 40px in every column (`data-grid-row="1"`: the rail toggle and the
page toolbar, drawn with `PANE_RHYTHM.firstRow`, so its controls centre 24px
down like a title row), the next rows are marked `data-grid-row="2"` and `"3"`
and never take a top offset or a sibling gap of their own. The Terminal page is the
model: toggle and folder pill with the Dock and Copy folder path actions on
row 1, New terminal and the tab strip on row 2, the folder list and the shell
on row 3. `validate-scenes --only row-start` measures the scenes in
`validateScenesRowStart.mjs` at 1440 and fails a first row whose center line
drifts over 1px between columns, a toolbar whose controls share no center line,
a grid row whose top or bottom differs between columns, and a list heading
(`data-list-heading`) whose left edge is more than 1px off the title row above
it; its line names how many list headings it compared, so Runs and Questions
cannot pass by measuring nothing. It waits for running animations to finish
and skips controls hidden behind a sticky header. Settings, New session, a
session overview, Board, Tasks, Chat, Impact and Workflows are on its list.
Its frame check and mark check (`sidebarMarkFailures`) still look for the
retired sidebar (`[data-side-column]`), so on the places rail they find no
column and measure nothing until they are pointed at the rail.

A page root names its kind (`page="overview"`, `page="terminal"`) and
`PAGE_MEASURE` in `packages/ui/src/frameGeometry.ts` gives the column it sits on:

| Measure | Pages                                                                                                                                                      |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| column  | Overview, Runs, a run, an Auto run, Artifacts, a plan or report, Questions, the branch pages, Tasks, Workflows, Settings, Monitoring, Notifications, Guide |
| reading | an agent: transcript and composer, on the column's left edge (its session head takes the column)                                                           |
| measure | the chat room (header, thread, composer)                                                                                                                   |
| full    | the Board, the Terminal, the Browser                                                                                                                       |

A loading page draws `PageSkeleton` with the same kind, so its title bar and
body start where the page will: `STUDIO_META[kind].skeleton` names the body shape
of each studio (`rows`, `prose`, `room`, `terminal`, `cards`) and whether it has a
rail, and the Sessions list loads on list rows, the board on lanes. A lazy boundary or a page waiting on its first data draws `PlaceSkeleton` (`shared/components/PlaceSkeleton`) in the shape of what lands, after 150 ms and never over cached content. A page empty
state sits on the page column at the top left, at the title's left edge (the
empty chat stage stays centred). `app/components/StudioFrame/pageLayout.test.ts` fails when a
door or session page skips the primitive, sets its own header padding, picks a
width beside its kind, borrows another page's skeleton or puts its empty state off
the column.

## The frame map

`packages/ui/src/frameGeometry.ts` holds one typed map, `PAGE_FRAME: Record<FramePage, FrameType>`.
A page with no entry fails typecheck. Four frame types:

| Type   | Pages                                                                                                                                                       | Width                | Title left                         |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ---------------------------------- |
| column | Overview, Activity, Runs, a run, Agents, an agent, an Auto run, Questions, Workflows, Impact, Connections, Scripts, Artifacts, Explore, Storage, Monitoring | 1008, centred        | column + 24                        |
| reader | a plan, a report, a wireframe page, a release, a Guide chapter body                                                                                         | 1008, centred        | column + 24                        |
| stage  | Board, Calendar, Terminal, Browser                                                                                                                          | fluid                | 24                                 |
| split  | Chat, Branch, Changes, Guide, What's new, Tasks, Notifications, Settings                                                                                    | `[rail 288][detail]` | the detail's column, in its detail |

`frameGeometryOf({ page })` returns the type, the space above the title (the 8px
header inset), the title row (32px), the title centre (24px), the drawer row
(32px) and `titleLeft` read from the type.
`STUDIO_META[kind].page` names the page of a studio and `frameTierOf` gives the tier its band
draws at; a test fails when the two disagree.

Five rules:

1. **Band, title and first body edge share one x.** In a split page a studio band (drawn
   only when it holds Close, a trail or an accessory) moves into the detail (`StudioDetail`,
   first child of the detail) and the rail starts at the top of the sheet, so it never sits
   over the rail. A split studio wraps its detail in
   `StudioDetail`; `StudioFrame` hands it the band through `StudioBandContext`.
   The detail cell of `StudioRailLayout` is a block, not a flex box, so a detail root
   that is not `StudioDetail` takes `h-full`: `flex-1` there does nothing, and an empty
   child (the Browser page's native view) measures zero high.
2. **One page rail.** Every split page uses `StudioRailLayout` with `railWidth="standard"`
   (288, resizable 220 to 420). No page draws a second rail column. The one exception is the
   file list of the branch Changes tab: it is portaled into the session frame's left slot
   as a full height column so the session head and the page keep their centred column. An
   Auto run has no rail.
3. **Stage pages are only the Board, the Terminal and the Browser.** Nothing else is fluid.
4. **The page title row and the drawer header share one line.** `DrawerFrame` draws its
   header row on the page header line (`PANE_RHYTHM.headerInset` and `headerRow`: 8px
   inset, 32px row), with one close control.
5. **First-time states sit at the top left of the page column**, in one `EmptyState`
   layout; only the empty chat stage centres.

Centring lives in `PageColumn` alone (`mx-auto` on `column` and `measure`, none
on `full`). No view centres itself. Sub-pages follow the same tiers as their
parent: Runs > Create, a run, a form, a studio's detail and its loading state
all sit on a `PageColumn`, and `columnContract.test.ts`
walks every studio so a new place cannot sit on the left.

Four width tiers, one rule each:

| Tier    | Width                 | Used by                                                                                                                |
| ------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| measure | `--measure`, 720px    | prose: plan prose, comment and note bodies, a Brief, the chat room (`PANE_RHYTHM.prose`, `PageColumn width="measure"`) |
| reading | `--reading`, 880px    | an agent conversation: transcript and composer, left aligned in the column (`PageColumn width="reading"`)              |
| column  | `--column-max`, 960px | the page column, centred: Overview, settings, cards (`PageColumn`)                                                     |
| full    | the pane, fluid       | work surfaces, from the pane's left edge: the terminal, Tasks lists, the Board (`PageColumn width="full"`)             |

The session head takes the column on every session page. The reading tier sits on
the column's edges and caps each child at 880px, so the transcript shares the head's left edge.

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
and the test asserts it centres `column`, `reading` and `measure` and not `full`), `PANE_RHYTHM.measure`,
`DIFF_CAPPED_COLUMN_CLASS` and `max-w-xl` to `max-w-7xl` (with a narrow list
for cards that still use `max-w-xl`), and on a lens the session workspace
mounts without `PaneShell`, or a root that draws a crumb of its own. The
session has no trail band, and the panes under it start with their title.

Detail views (an agent, a pull request, an issue from any tracker, a Review
mode) use `PaneShell` like every other pane. A detail keeps its own header
through the `header` slot, its sections go in `tabs`, and what belongs under
the header (properties, a banner, an approval rail, the agent's next action) is
the first block of the body. A body that owns its scroll, such as a
transcript or a diff, asks for `scroll="self"`.

A Session page reads as one centred column: every child, banner, card and
footer sits on the same edges. Only prose keeps the 720px measure, aligned left
inside the column. Tables, code and cards take the whole column.

An agent conversation sits in the 880px reading column, with no exception: the
transcript, the rows above it and its composer share one column left aligned under the
session head (`PAGE_MEASURE.agent`, the `reading` width) in the space beside the
tools rail, so a line holds about 115 characters of the 15/24 message text (`text-prose`).
The chat room keeps the centred 720 `measure`.
Tables and code scroll inside the column. A user or injected card keeps a fixed
48px start gap (`PANE_RHYTHM.message.user`) in the agent transcript, Chat, the
Ask pane and the fix run drawer. The rhythm is set by the parent's gap
(`PANE_RHYTHM.transcript`): 32px between turns, 16px between the blocks of a
turn, 12px between paragraphs of a message. The last line sits 32px above the composer,
the turn gap (`TRANSCRIPT_FLOOR_PX`, 24, plus the composer's 8px top), and a sent message 40px
under the top of the view, both in `useScrollPin`.

**The Branch page** is one detail whose header, Ask button and every section body share the 960px
column, so nothing moves from one section to the next. Its sections are the tab strip under its
title, so the page has no rail of its own (`BranchDetail` draws the studio band first when a host
hands one through `StudioBandContext`). The Changes tab puts its file list in the session
frame's left slot, outside the column, so the diff keeps the column. The Pull request entry is one column: a label 96 property block in
three groups, then the description and the activity. Comments is one full-width list; the open comment and its
properties read in the comment drawer beside it.

## Layout: fixed-height shell, scroll on content

Each pane is a fixed-height column that hides its own overflow. Only an inner
region scrolls. The pane itself never scrolls.

```tsx
<div className="flex h-full flex-col overflow-hidden">
  <div className="shrink-0">{/* header zone: sticky context */}</div>
  <ScrollFade className="min-h-0 flex-1">{/* body zone: scrolls */}</ScrollFade>
</div>
```

The back row (the page trail, or a drawer's title row with its close) never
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

Every `PaneShell` keeps the back row (the page trail) and the `lead` pinned at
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
header. The session head folds on the same decision instead of sliding: the
page's outermost region under the head (`RevealRegion` `isUnderHead`) reads
`HeadFoldContext` from `SessionHeadFrame` and, on each paint, writes
`data-head-fold` (`folded` or `open`) on the head band (`useHeadFold`). Folded,
the band hides its `[data-head-folds]` rows (the `pane-meta` line is one) and draws
one 48px row with the current tab as a quiet pill after the title (`FoldedTabPill`, a span, so
a click on it reaches the band and opens it); `useHeadInset` follows the new height, so the page frame and the
composer never move, and the room the fold gives back counts in the near-end
rule above. Keyboard focus in the head, a click on the folded row off its
buttons, a reset (a tab change) and the page leaving open it. A region behind an
`inert` layer (a lens kept under an agent page) never writes the fold. The rows
swap at once and the band height eases between the two sizes (`useHeadFold` animates it,
clipped only while it moves: the quick token folding, the base token opening, nothing
under reduced motion); rows that come back fade in under `motion-safe`. The `pane-meta`
line is `min-h-4`, never a fixed 16px, so a chip in it (the comment run line is a 24px
button) grows the band instead of being cut. Near the end the header stays too: it hides only while a full header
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
since any change to its height refits it: the Terminal page draws no title band,
its tabs, Change folder, the port, Dock and the menu share one 40 row, and only the rail reveals. The Browser page draws no header around a tab: the
trail and the address row are its back row, so nothing steps aside
(`pageLayout.test.ts` checks `BrowserPageView` draws no `PageHeader`). The setup wizard keeps its one header row: it holds the way out
(**Close** or **Set up later**) and the step progress, so it is the back row
and nothing in it steps aside. A page whose back sits in a trail of its own
(the workflow editor) passes that trail as the `lead`. A
failure banner never goes in the header: it is the page's `lead`, pinned under
the back row (rule 13). The one exception is the Branch page history card (a
stopped or finished rebase): it is a tall card with its own verbs, so it sits in
the header column above the title, in flow with the column gap, and can never
cover the title row the way a pinned overlay can.

## Scroll edges fade, never hard-cut

Every scroll region is wrapped in `ScrollFade` from `@goodboy/ui`. Raw
`overflow-y-auto` is forbidden (the `raw-scroller` ratchet only ever shrinks).
The viewport hides its native scrollbar, and `ScrollFade` draws its own thumb
in overlay: a track 2px from the edge, a 6px pill that grows to 8px under the
pointer, in the `scrollbar-thumb` / `scrollbar-thumb-active` tokens. Under a
pinned zone (`isUnderPinned`) the track starts at the head's hairline
(`top: var(--reveal-inset)` plus 4px) and runs the full content height, and the
thumb length comes from the visible height over the content height, never the
whole box, so the head costs no vertical space and the track follows the inset
when the head folds. It never
takes width from the content, so a mouse user can see how long a list
is without scrolling first, and the fade is not the only sign a region scrolls. It shows on scroll or on hover, hides 900ms after the last of either,
and stays lit permanently under the system's "always show scrollbars" setting
(read once through the `system_scroller_style` Tauri command, exposed to
`ScrollFade` through `ScrollerStyleContext`). Pass `scrollbar="none"` to a
`ScrollFade` that must never show a thumb (rare; most viewports want the
default). A region that must drive its own scroll (a log that follows its
tail) passes `viewportRef` and `onViewportScroll` instead of reaching for a
raw scroller. A `textarea` or a `contenteditable`, which cannot be wrapped,
gets the `.native-scroll` class instead: a thin native scrollbar in the same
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
together), the sliding header of a `RevealRegion` and the sticky rows of a
list take `sticky-surface`: the background at 80% with `blur(12px) saturate(1.4)`.
A header on `subtle`, a drawer's title row and a diff file header take
`sticky-surface-subtle`, the light frost at 90% with `blur(3px) saturate(1.2)`,
so a row that parks under the pinned zone never stacks two strong frosts. Under a
session head the overlay and the sliding header take `sticky-surface-head`
instead, the opaque `background` with no blur, and the pinned row adds none of its
own, so the transcript never reads through the head controls and the head ends on
one hairline. The two frosts are opaque under `prefers-reduced-transparency: reduce`. No `shadow-*`, no gradient band, no
`bg-background` on the header itself. Its block padding leans down: the pinned zone
is `pt-3 pb-5` (`PANE_RHYTHM.pinnedInset`), more room below than above, because
the back row's 24px line already holds 4px above its text, and a header under or inside it adds no
inset of its own. Page content scrolls under the pinned zone, so the blur is
what the reader sees there, and the scroller's top fade is off under it. A
drawer's back link sits in the frame above its scroller, so nothing passes
under it and it needs no surface. The only edge is the `border-soft` hairline of
`ScrollFade edge="line"`, which fades in over `--duration-quick` once the view is
scrolled; the page scroller under a `RevealRegion` header takes it by default,
without a top mask so a sticky row inside it stays sharp, drawn at the bottom of
the pinned row when the scroller runs under it.
`fadeEdges="end"` keeps the top edge to the sticky rows, so no hairline fade is
drawn there.

## Dividers separate chrome from content, never content from content

Chrome and content separate with the edge of the content sheet, not with a
line: the top bar, the left column and a studio rail draw no horizontal `Divider`
against the content (the left column's one `h-px` separator between its doors and the
Sessions list is inside the chrome), and the board header sits `gap-section` above its columns. A
`Divider` marks what is left of the boundary between chrome and a pane's
content, never a boundary inside content. Allowed: a vertical divider inside
the chrome (between top bar or footer groups), a pane's fixed header against its
scrolling body (the chat composer in a `PaneShell` dock, the `DrawerFrame`
header, the comment action bar under the Branch thread), and inside a
floating surface (popover, Search or run) the seam between its header or input and
its list, at most one per side. A page whose dock reads as the end of its
document (the orchestrated run, its queued hints over the composer) passes
`dockEdge="space"` to `PaneShell`: no divider, the composer's own surface and
the dock's padding separate it.

Inside content, separation comes from gap (`gap-tight`, `gap-default`, `gap-section`), from
a band (`Band`, `bg-fill` inside its parent), or from a label
that carries text (`Eyebrow`, `TimelineDayRule`). An unlabeled line inside
content is a bug, not a style choice. A toolbar group or a dialog block that
sits inside content does not get its own `<Divider>` either: it gets a `gap`
or a card.

Folder groups in the Projects card are the one content-level exception, owner
approved: `ProjectTree` draws the `Divider` primitive between one folder
group and the next (never above the first, never inside a group), so each
folder reads as its own block next to its branch rows.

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
pattern, held at zero. A popover that opens from a `ShellRailItem` spreads
`SHELL_RAIL_POPOVER` into `useDropdown`, so it opens to the right of the rail,
start aligned, with the same gutter. A popover
width comes from `POPOVER_WIDTH_CLASS` and `POPOVER_WIDTH_PX`, and its height is
measured, not written down.

**Confirmations never open a dialog.** A destructive action confirms through
`ConfirmPopover`, one placement anchored to its trigger, and a restorable one
acts at once with Undo. That way the thing being destroyed stays visible while
the user decides and the page under it never moves. Its behaviour and trigger
styling belong to
[layout.md](../packages/ui/design/layout.md#action-zones).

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
[DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md#z-index-tokens), with a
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

In the Projects card of the rail, every trailing element (the card plus, the
folder plus, the Rebase all or Abort header action, the row chip and the row
dots) ends on one right edge. Icon slots are `TRAIL_SLOT` boxes flush with the
card inset; a chip, `Rebase all` and `Abort` take `TRAIL_PILL_INSET`
(`shared/components/trailingSlot.ts`) so their ink lands where the plus glyph
does. The row dots sit over the chip's place, and the chip hides while they
show (hover, focus inside, current row).

## An expanded row is one group, not two

A disclosure (a header plus the body it opens) is a single surface. The
container owns the border and the open background. The header sits inside it
with no border of its own. The body continues under the same rail with no gap
between the two. If you add a second bordered box below the header, or a
`gap-*` between header and body, the open row reads as two unrelated
components. Nothing inside the body draws its own box. A labelled section is
an `Eyebrow` plus its content, never a nested card.
