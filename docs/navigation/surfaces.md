# Surfaces

> **Read this when** you change the app layout: the slots, the places rail, a parked drawer, the header actions of a page, or what a surface shows while it loads. **Not for** the drawer's geometry and slot store ([right-drawer.md](right-drawer.md)), the dock grid ([dock-grid.md](dock-grid.md)) or the top bar ([shell.md](shell.md#top-bar)).

## Shell layout

One strip of chrome above, the places rail plus main under it, and no footer.

- **One app layout, and every surface fills its slots.** The board, the session and
  the studios draw no frames of their own. A surface that needs another frame
  changes the shared one (`app/shellArrangement`, read by every shell mount, the
  app and the mock scenes alike).
- **The places rail never changes, and a session adds no column.** Its pages are
  page tabs under the title, inside the content sheet
  ([session-rail.md](session-rail.md#session-page-tabs)). A list or filters that
  belong to a page sit beside the detail as a page rail.
- **The right drawer is context, never navigation**: reference beside the page,
  closing with the pane that opened it.
- **The strip** is one row with no line under it; the content sheet's edge closes
  it. It renders outside the grid, so no resize, animation or overlay moves it.
- **The columns** are one grid at saved widths, clamped when read. `AppShell` takes
  the rail as `leftRail` in an `auto` column sized by the rail itself (64px, 44px
  under a 1100px window), with no handle and no saved width. The grid holds the rail
  and the page, nothing else.
- **The overlay slots sit inside the grid.** A studio draws inside the content
  sheet over the page it replaces (`AppShell`'s `studio`,
  `[data-studio-slot="content"]`), so the places rail stays live and the drawer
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
  terminal survives. The session under the page widens while it is parked.
- **Every dock panel keeps what it shows.** A change of page moves no panel and
  rebinds none (`dockAfterPlace`): a Browser, Ask, Monitor, Scripts or Terminal opened
  in one session stays on it from Home to the Board to another session. When that
  session is not the page, the panel's tab names it on hover (`From <session>`,
  `dockScopeHintsOf`). Under their own page the tools stay in the store but are not
  mounted (`useShellRight`), so no shortcut answers twice.
- At a narrow width the dock floats over the page: the page slot is its own layer
  (`data-studio-host`, `isolate`), so the dock and its scrim paint above it.
- On Tasks, Chat and Workflows the page's panel and the dock open together, ordered
  content, page panel, rail, dock: `AppShell` hands the dock down through
  `ShellDockContext` (`isDockInStudio` from `useShellRight`), and the page's
  `DrawerColumn` puts its panel in the `detail` slot; below the push width both lie
  over the page with a scrim.
- Close keys read `selectDrawerPanel`, null under a studio unless a workspace tool
  shows beside it, and the history entry keeps the drawer. A workspace switch
  empties the slot.
- Esc, the list keys and the Scripts run and stop keys are suspended inside a parked
  drawer (`useIsDrawerParked`), so a hidden list never moves or runs a script. After
  the trip the drawer's inner step (a plan in Ask) answers first again.
- A drawer's own key (⌘⌥S) on a page leaves it and every page stacked under it and
  shows that drawer; it never closes a parked one, and an overlay drawer takes focus
  back.

### Closing the top of the slot

- **Esc in the session** closes the top of the slot, then the drawer from the chip,
  before the page goes up ([session-rail.md](session-rail.md#esc-is-one-ladder)). It
  never changes the page.
- ⌘⇧W (Ctrl+F4 off macOS, File › Close the panel) closes the top of the slot from
  anywhere, a focused terminal or web page included; an open menu or dialog takes it
  first, and a parked drawer is never closed.
- The right rail shows the slot: the tool in the slot is pressed, the one in the chip
  waiting ([session-tools.md](session-tools.md#tool-states)).

## The tools open in the dock

A tool is a grid cell of the dock, a detail of the tool kind (Scripts), or the
session's Ask. The dock sits beside the page on every screen and the page narrows to
make room; the head, the tabs and the right rail stay the page's.

- **No face, no switch and no key.** A tool opened from the rail or its key opens in
  the dock, on the Overview as on Runs. Nothing rewrites the page.
- **Closing the last tool** (its X, ⌘⇧W or ⌘W) leaves the page whole, history
  unchanged.
- **The window owns the tools.** What is open stays open from one place to the next
  ([dock-grid.md](dock-grid.md#the-grid-saved-on-the-session)).

## The places rail

The places rail (`app/components/ShellLeft/`, on `ShellRail`) is on every screen
with a workspace, the same shape everywhere; before a workspace exists it keeps only
its foot ([shell.md](shell.md#the-rail-foot)).

1. **The workspace mark** (`WorkspaceIdentityRow`): the tile with the name under it.
   ⌘O or a click opens the switcher right of the rail (`SHELL_RAIL_POPOVER`, 12px
   inside the window); ⌘1 to ⌘9 switch without it.
2. **New** (⌘N, an outlined tile; a dot and `New session, draft in progress` while a
   draft waits).
3. **The places, in one even column** with the same gap between every place, no break and never a line. Every day: Home,
   Board (⌘⇧H), Tasks, Chat, Calendar. Reference, muted: Workflows and Impact. Set
   up, at the foot: Accounts, Settings (⌘,) and Help. Each place declares its
   `group` and its `meaning` in `destinations.ts`; `RAIL_ORDER` there fixes the order
   and `ShellLeft/columnDoors.ts` reads it.
4. **Help** at the foot is the Goodboy dog. It opens a small menu: Guide, What's
   new, Keyboard shortcuts and Report a bug (⌘I still reports a bug)
   (`ShellLeft/HelpMenu.tsx`).

Each item is an 18px icon with its name under it. Its tooltip is the name and the
one-sentence `meaning` of the place ("Chat. Ask about the workspace without
starting a session."). Ports has no item (`home: 'menu'` in `destinations.ts`).

- **The mark's count** is the number of sessions that need you in other
  workspaces, amber, or red when one is broken; a dot says another workspace had
  activity. While a switch loads the word names the target and the mark is busy; a
  failed switch keeps your workspace and says `Couldn't open {name}.` with **Retry**.
- **One lit item**, from the column place through `railPlaceOf`: a session keeps the
  Board lit, a page lights its own. A current item does nothing, except the Board lit
  under a session, which goes to the Board (`canReselect` on `ShellRailItem`).
- **Two marks** (`useDoorSignals`, chosen by `railMarkOf`): the needs-you count on
  the Board, as a warning count, and a dot on Tasks for new tasks. The reasons go in
  the accessible name: "Board, 2 sessions need you: Checks failing, 1 question for
  you" (`doorSignalOf`). Running terminals and browser tabs count on the right rail.
- **One count of sessions that need you.** The Board count reads
  `useNowSessions().attention`, `useWorkspaceAttention` over every session of the
  workspace, whatever the project filter. The Now chip does not show it; the
  Sessions control carries a dot. The palette's Needs you rows and the screen reader
  line read the same sessions (`useNowSessions().needsYou`), longest waiting first.
- While Monitoring is closed, `useMonitoringSignalRefresh` rescans only the pinned,
  learned and Goodboy-run ports every 30 seconds (`monitor_snapshot` with a port
  list, merged into the snapshot), only with the window visible and the snapshot
  over 15 seconds old, never beside another scan.
- **Width.** Under a 1100px window the rail drops to 44px icons, words in the
  tooltips. It never folds, resizes or saves a width, and no key or page folds it.
  An older build's sidebar keys are listed in
  [versioning.md](../versioning.md#retired-state).

## Header actions

One grammar draws every page and drawer header's actions (`HeaderActions`):
secondary controls, at most one secondary button, at most one filled primary, then
the overflow `...`, all 28 tall, the last on the column edge. No actions, no `...`.

| Header           | Reads                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Session overview | the overflow only (Refresh, Pin session, Archive session, Delete session...)                                                 |
| Agent page       | Interrupt, Close or Reopen as one ghost button with its word (into the overflow below 560px); `Delete agent` in the overflow |
| Artifact         | `[Details] [secondary] [primary] [...]`; Details opens the artifact drawer on its last tab                                   |
| Branch           | `[Abort rebase] [one primary] [...]`                                                                                         |
| Plan drawer      | `[Edit] [Approve] [...]`                                                                                                     |
| Scripts          | `[search] [New script]`                                                                                                      |

- Delete session... opens its confirm beside the overflow trigger without moving the
  page; Escape or Cancel returns focus to the overflow.
- While a push confirm or any action confirm is open on a branch, the primary turns
  secondary so the confirm holds the one filled button.
- Approve on a plan reads Approving until it resolves, then closes the drawer on any
  page with one toast; a plan whose run was approved reads Approved with no primary
  until the run starts the step.

### Run pages

The preset run level and the orchestrated document hold one primary
(`runHeaderPrimaryOf`), first match wins: **Answer** for an open question, **Raise
limit** at the limit, the verb of `runPrimaryOf` (**Review plan**, **Approve and
continue**, **Continue**, **Retry**, **Decide next step**, **Start step 2**, **Start
run**, **Restore**), else **Pause run** or, once paused, **Continue** in the same
place (`RunLiveVerbs`, the `workflowRun` registry's own `when`).

- The tail says the state and keeps only its own step verbs.
- The `⋯` follows See, Steer, Settings, Copy, End: View diff, Skip step N (and Pause
  or Continue while the header holds another primary), Step routing (orchestrated),
  Save as workflow, Copy run summary, **Stop run** (asks first), Archive run, Delete
  run, never the approve button.
- A failed Pause, Continue or Stop leaves the run as it was, reports the error and
  keeps the word, so pressing again is the retry.
- The title is the page's only h1. The head's crumbs (the first, `Back to Overview`,
  and the Runs crumb) or Esc go back, and no other chevron does.

## Loading

**A number that has not loaded is a skeleton, never 0.**

- The Browser count on the rail (`selectBrowserTabCount` is `null` until the tab rows
  land) and the hover card's agent count and cost (`useSessionSummary` returns `null`
  and `isCountsLoading` until the phase runs and telemetry is in) draw a skeleton
  labelled Loading.
- The palette (`PaletteSkeleton`), a lazy studio (`StudioSkeleton`) and the artifact
  viewer in the reading drawer (`ArtifactSkeleton`) show their shape while their
  chunk loads.
- The router keeps `fallback={null}` only around the onboarding wizard, which draws
  nothing when not needed.
