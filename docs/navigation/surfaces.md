# Surfaces

> **Read this when** you change what sits inside the frame: how a page fills the main slot, the places and sessions of the sidebar, a parked drawer, the header actions of a page, or what a surface shows while it loads. **Not for** which regions the window has ([shell.md](shell.md)), the drawer's geometry and slot store ([right-drawer.md](right-drawer.md)), the dock grid ([dock-grid.md](dock-grid.md)) or the top bar ([shell/top-bar.md](shell/top-bar.md)).

## Shell layout

The top bar above, the sidebar and the page under it, and the footer bar with the tools
(`AppFooterBar`) below.

- **One app layout, and every surface fills its slots.** The board, the session and
  the studios draw no frames of their own. A surface that needs another frame
  changes the shared one (`app/shellArrangement`, read by every shell mount, the
  app and the mock scenes alike).
- **The sidebar never changes, and a session adds no column.** Its pages are page
  tabs under the title, inside the content sheet
  ([session-rail.md](session-rail.md#session-page-tabs)). A list or filters that
  belong to a page sit beside the detail as a page rail.
- **The right drawer is context, never navigation**: reference beside the page,
  closing with the pane that opened it.
- **The strip** is one row with no line under it; the content sheet's edge closes
  it. It renders outside the grid, so no resize, animation or overlay moves it.
- **The columns** are one grid at saved widths, clamped when read. `AppShell` takes
  the sidebar as `leftRail` in an `auto` column sized by a saved width (232px by default, a drag from 200 to 400px on its right
  edge, a double click resets it); the top bar toggle drops it. The grid holds the
  sidebar and the page, nothing else.
- **The overlay slots sit inside the grid.** A studio that is not a cell page
  ([session-rail.md](session-rail.md#a-page-beside-a-session)) draws inside the content
  sheet over the page it replaces (`AppShell`'s `studio`,
  `[data-studio-slot="content"]`), so the sidebar stays live and the drawer
  parks under it. The slot is opaque (`bg-background`, `bg-chrome` for a studio that
  draws its own sheets), the page under it stays mounted and inert, and a studio
  never covers the top bar.
- **The pane** is the work: the only surface that scrolls its own body, mounts
  editors and takes a title.

## The right drawer is one slot

The latest open wins, and what it replaced is gone: the head shows no back
arrow for it. A tool beside a reader stays on screen with it
([right-drawer.md](right-drawer.md)).

### The dock keeps its panels

- **A session drawer belongs to its session.** While a studio replaces the session,
  the drawer parks, out of sight and out of reach of every close key; Esc, Close or
  Back brings it back with the session.
- A parked drawer stays mounted, hidden and inert (`DrawerColumn` `isParked`), out
  of the flow, with no exit and no width change, so a draft, a scroll or a running
  terminal survives. The session under the page widens while it is parked. It stays
  mounted under the panel of a page too, a task for example (`ShellDetail`).
- **Every dock panel keeps what it shows.** A change of page moves no panel and
  rebinds none (`dockAfterPlace`): a tool opened in one session stays on it from
  Home to the Board to another session. When that session is not the page, the
  panel's tab names it on hover (`From <session>`, `dockScopeHintsOf`).
- At a narrow width the dock floats over the page: the page slot is its own layer
  (`data-studio-host`, `isolate`), so the dock and its scrim paint above it.
- On Tasks, Chat and Calendar the page's panel and the dock open together, ordered
  content, page panel, dock: the page hands its panel to the shell (`pageDetailSlot`) and `AppShell` puts it
  in the `detail` slot of its one `DrawerColumn`; below the push width both lie
  over the page with a scrim. The dock stays mounted from a session to these pages.
- Close keys read `selectDrawerPanel`, null under a studio unless a workspace tool
  shows beside it, and the history entry keeps the drawer. A workspace switch
  empties the slot.
- Esc and the list keys are suspended inside a parked
  drawer (`useIsDrawerParked`), so a hidden list never moves. After
  the trip the drawer's inner step (a plan in Ask) answers first again.

### Closing the top of the slot

- **Esc in the session** closes the top of the slot, then the drawer from the chip,
  before the page goes up ([session-rail.md](session-rail.md#esc-is-one-ladder)). It
  never changes the page.
- ⌘⇧W (Ctrl+F4 off macOS, File › Close the panel) closes the top of the slot from
  anywhere, a focused terminal or web page included; an open menu or dialog takes it
  first, and a parked drawer is never closed.
- The button of every open tool is pressed
  ([session-tools.md](session-tools.md#tool-states)).

## The tools open in the dock

A tool is a grid cell of the dock. The dock sits beside the page on every screen and
the page narrows to make room; the head and the tabs stay the page's.

- **No face, no switch and no key.** A tool opened from the footer bar or its key opens in
  the dock, on the Overview as on Runs. Nothing rewrites the page.
- **Closing the last tool** (its X, ⌘⇧W or ⌘W) leaves the page whole, history
  unchanged.
- **The window owns the tools.** What is open stays open from one place to the next
  ([dock-grid.md](dock-grid.md#the-dock-saved-on-the-window)).

## The sidebar

The sidebar (`app/components/ShellLeft/`, on `ShellRail` in its `sidebar` form) is on
every screen with a workspace, the same shape everywhere; before a workspace exists
it keeps only Settings ([shell/sidebar.md](shell/sidebar.md#the-sidebar-foot)).

1. **The workspace head** (`WorkspaceIdentityRow`): the tile with the name beside
   it. ⌘O or a click opens the popover with the workspaces under it, and that is all
   it does; ⌘1 to ⌘9 switch without it. Under it sits **New session**
   (`NewSessionRow`).
2. **The places**: one row each, a wider gap between the bands, never a line, with no
   label on screen. `RAIL_ORDER` in `destinations.ts` fixes the order and the band, each
   place declares its `group` and its `meaning` there, and `ShellLeft/columnDoors.ts`
   reads both. The `setup` group (Accounts) sits at the foot.
3. **Pinned** (`PinnedSessions`): the pinned sessions of the workspace, each a
   `PinnedRow` with a readable title and its status mark at the right end: a warning dot
   when the session needs you, unless a reason is an error, and an info dot while it runs
   (`switcherDotOf`). Right
   click, Shift+F10 and the menu key on a row open the `session` menu
   (`useObjectMenuTrigger`); the row has no three dots. Rename from there opens the
   session and edits in its head. The section is absent while nothing is pinned, and
   past a bounded height it scrolls (`SidebarSection` with `scroll="cap"`).
4. **Sessions** (`OpenSessions`): the sessions of the workspace that are not archived
   and not pinned, newest activity first (`openSessionsOf`), as the same
   `PinnedSessionRow`, so a click, Option click and drag behave as in Pinned. The
   session you have open is lit here, and a pinned session is never repeated. The done
   sessions (stage `done`, `openSessionsOf`) fold into one **N finished** row at the end
   (`FinishedRow`), which opens them in place; the one you have open is never folded. This is
   the one scroll region of the sidebar (`SidebarSection` with `scroll="fill"`, on
   `ScrollFade`): the foot stays in view. Only the rows in view and a few beside them
   are drawn (`useRowWindow`, 34px a row), so hundreds of sessions cost the
   rows you see (`app/shellBudgets.test.tsx`), and the row you focus stays drawn with the
   ones around it. The open session is brought into view once. The mark of a row is
   `columnMarkOf`: yellow when the session needs you, unless a reason is broken, blue while
   it runs. The arrow keys move
   across the places, both sections and the foot. Archived sessions stay on the Board.
5. **The foot**: Accounts, Settings (⌘,), Update while one waits, and the profile row.

Each row is an icon and its name. Its tooltip is the name and the one-sentence
`meaning` of the place ("Chat. Ask about the workspace without starting a session.").
A destination whose `home` is not `column` has no row.

- **The dot on the name** is yellow when a session needs you in another connected
  workspace, and blue when one only had activity. Its label says how many. No number
  shows. While a switch loads the word names the target and the mark is busy; a
  failed switch stays on the target and says `Couldn't open {name}.` with **Retry**.
- **One lit row, always one**, from the column place through `railRowOf`. A session
  lights its own row, New session lights while the draft is open, Home lights Home,
  and the pages with no row of their own (Impact, Notifications, Help, New
  workspace) light the workspace row. It is the light pill of the design system, and
  nothing else uses that look. A click on the lit place does nothing, but for the
  workspace row, which still opens its popover. `railPlaceOf` answers another
  question: which place a page belongs to, so the voice can say Board while a
  session is open.
- **Three marks** (`useDoorSignals`, chosen by `railMarkOf`): the needs-you count on
  the Board, as a warning count, a dot on Tasks for new tasks, and on Team the count of
  the threads that wait, with a dot when one is new. The reasons go in
  the accessible name: "Board, 2 sessions need you: Checks failed, 1 question for
  you" (`doorSignalOf`). Running terminals and browser tabs count on
  the tools.
- **One count of sessions that need you.** The Board count reads
  `useWorkspaceAttention` over every session of the workspace, whatever the project
  filter. The Now chip does not show it. The palette's Needs you rows and the screen
  reader line read the same sessions (`useNowSessions().needsYou`), longest waiting
  first.
- While Monitoring is closed, `useMonitoringSignalRefresh` rescans only the pinned,
  learned and Goodboy-run ports every 30 seconds (`monitor_snapshot` with a port
  list, merged into the snapshot), only with the window visible and the snapshot
  over 15 seconds old, never beside another scan.
- **Width.** 232px by default at every window. Drag its right edge between 200 and
  400px, and a double click on the edge resets it. The width is saved; only the top
  bar toggle hides it.
  An older build's sidebar keys are listed in
  [versioning.md](../versioning.md#retired-state).

## Header actions

One grammar draws every page and drawer header's actions (`HeaderActions`):
secondary controls, at most one secondary button, at most one filled primary, then
the overflow `...`, all 28 tall, the last on the column edge. No actions, no `...`.

| Header           | Reads                                                                                                                       |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Session overview | the overflow only (Refresh, Pin session, Archive session, Delete session...)                                                |
| Agent page       | Stop, Mark done or Reopen as one ghost button with its word (into the overflow below 560px); `Delete agent` in the overflow |
| Artifact         | `[Details] [secondary] [primary] [...]`; Details opens the artifact drawer on its last tab                                  |
| Branch           | `[Abort rebase] [one primary] [...]`                                                                                        |
| Plan drawer      | `[Edit] [Approve] [...]`                                                                                                    |

- Delete session... opens its confirm beside the overflow trigger without moving the
  page; Escape or Cancel returns focus to the overflow.
- While a push confirm or any action confirm is open on a branch, the primary turns
  secondary so the confirm holds the one filled button.
- Approve on a plan reads Approving until it resolves, then closes the drawer on any
  page with one toast; a plan whose run was approved reads Approved with no primary
  until the run starts the step.

## Loading

**A number that has not loaded is a skeleton, never 0.**

- The Browser count on its tool (`selectBrowserTabCount` is `null` until the tab rows
  land) and the hover card's agent count and cost (`useSessionSummary` returns `null`
  and `isCountsLoading` until the phase runs and telemetry is in) draw a skeleton
  labelled Loading.
- The palette (`PaletteSkeleton`), a lazy studio (`StudioSkeleton`) and the artifact
  viewer in the reading drawer (`ArtifactSkeleton`) show their shape while their
  chunk loads.
- The router keeps `fallback={null}` only around the onboarding wizard, which draws
  nothing when not needed.
