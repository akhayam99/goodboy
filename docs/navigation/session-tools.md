# The session tools and the Run menu

> **Read this when** you change the tools in the footer bar (Terminal, Browser, Ports, Ask), a tool's state or signal, or the Run menu of the terminal. **Not for** the terminal itself ([terminal.md](terminal.md)), the drawer geometry ([right-drawer.md](right-drawer.md)), the grid of open tools ([dock-grid.md](dock-grid.md)) or the Browser pane ([browser.md](../browser.md#the-pane)).

## The tools in the footer bar

One horizontal toolbar at the bottom right of the window, in the footer bar
(`AppFooterBar`, the `footer` slot of `AppShell`, full window width),
`aria-label="Tools"` (`SessionTools`, drawn by `ShellToolRail` and, inside their own
sheet by Tasks and Chat, by `StudioFrame`). They render through
`ToolbarPortal` into the slot `data-footer-tools` of `AppFooterBar`, so they keep the
React tree of the dock: `useRailToolDrag` still drags a tool into the grid. Their
tooltips open upward and their captions follow the footer's own `@container/footer`.

- Nothing sits at the window's right edge any more: panels open at the edge of the
  page, and the drawer edge host stays empty ([right-drawer.md](right-drawer.md#the-rail-is-the-anchor)).
- It holds Terminal, Browser, Ports, Ask and Fido, in that order: what runs on
  the Mac first, then the questions (`RAIL_TOOLS`, each with its pane id, its one
  sentence `meaning` and optional shortcut), with no heading. With no session the rail hides Ask, because Fido answers there. The tools stay visible on every
  workspace page and belong to the window: a tool open on Home stays open in a
  session and back ([dock-grid.md](dock-grid.md#the-dock-saved-on-the-window)). Fido is an app tool (`isAppTool`): it stays open on every place and dock scope, with its scroll and its text. ⌘J (`assistant.open`, Ctrl+Shift+Alt+G off the Mac) opens it and focuses its box, and a second press closes it. Outside a session it fills the Ask slot with `AssistantPane`; in a
  session its threads are Chat rows tied to the session, listed in Chat too
  ([session-ask.md](../turns/session-ask.md#storage-and-mock)). A code question in Fido offers **Ask about this session**, which opens that Ask with the question (`askHandoffOf`). `toggleRailTool` toggles each panel at the edge of the page. Explore, Agents and Context open from their pages and
  keys.
- `railToolsOf` leaves out a tool this system does not offer: Browser and Monitoring on Windows ([browser.md](../browser.md#the-pane)).
- Every tool head names what the tool looks at, the session's title or the
  workspace name (`useToolScope`, in the `count` slot of `DockPanelHead`). Ports
  keeps its snapshot line there: it reads the whole Mac.
- Tasks and Chat fade their content while the tools stay still
  (`StudioFrame` animates its `data-studio-motion` nodes); a record panel open with
  the page fades with it, one opened later keeps the drawer's motion. Moving between
  the shell tools and a page's tools keeps focus on the same tool (`railFocusMemo`).
- A scene or frame without the shell tools keeps them inside `SessionFrame`
  (`ShellRailContext`); with no slot in the tree they draw in place.

### Buttons

- `SessionToolButton` is a quiet 28px button: the glyph, the name from the
  `chrome-wide` tier up (below it the name is in the tooltip only), and a count or
  a dot. The open tool is a quiet filled tile (`bg-selected`, no border). Every
  tooltip gives the name, any signal reason, the tool's `meaning` and the shortcut.
- Ask draws the Chat bubble (`CONCEPT_ICONS.ask`), the glyph of `message` and
  `comments`, and reads **Ask this session** with ⌘L on hover.

### Tool states

`toolStateOf`:

| State   | When                                        | Drawn                                                 |
| ------- | ------------------------------------------- | ----------------------------------------------------- |
| at rest | closed                                      | the icon                                              |
| pressed | it holds the slot                           | `bg-selected`                                         |
| current | its page is open (Terminal, Browser, Ports) | selected, `aria-current="page"`, a click does nothing |

### Signals

- Terminal names its running terminals (`Terminal, 2 running`) and Browser its tabs
  (`Browser, 3 tabs`), from `toolFactOf` over `runningTerminalCount` and
  `selectBrowserTabCount`, in the tooltip.
- Monitoring shows the items its pane lists under this session as a `CountBadge`
  (`toolCountOf`, `ToolCountMark`), warning when a pinned port is down, a process stayed
  hot, one uses over 2 GB or a port is in use in two worktrees (`monitoringAttentionOf`);
  with nothing listed a down pin shows a warning `StatusDot` instead (`tool-warning`),
  since a zero badge draws nothing. The rail reads `monitorSessionCounts`, which the
  monitoring refresh fills after each scan from `monitorBoardOf`'s `sessionCounts`, the function `useMonitoringModel` lists from; it keeps the items
  mounted on each session, so a port open elsewhere on the Mac never numbers a pane that
  shows nothing for the session. The left door and the
  top bar keep the machine-wide `monitoringSignal` and say "on this Mac".
- The signal dot anchors to the 16px glyph (`tool-glyph`,
  `TOOL_CORNER_SLOT`), at its top end; a count sits inline after the name. A dot sits with any state and keeps its
  reason in the accessible name: updating, failed, changed, or a finished script or
  command.
- The toolbar has one tab stop: Left, Right, Home and End move
  (`toolbarIndexAfter`).
- An overlay drawer leaves the tools live, since they sit in the footer bar; the page
  stays live, never inert.

## Opening the tools

- **Terminal, Browser and Ports open on every page.** In a session Terminal and
  Browser belong to it; Ports always shows the workspace.
- **Ports** opens `MonitoringDrawer` with `sessionId: null` through
  `toggleRailTool`; and `UNSAVED_DRAWER_KINDS` keeps
  it out of the saved layout.
- **Terminal and Browser** toggle with `toggleTerminalDock` and `toggleBrowserDock`
  ([terminal.md](terminal.md#terminal-opens-in-the-right-dock)): on a session page on
  the session's terminal or tabs, elsewhere on the workspace's (for Browser, the
  first session that holds a tab, with an empty state when there is none).
- **No tool has a page.** Terminal, Browser, Ports and Ask open only as panes. A pane is made
  larger with **Maximize** in its head menu and put back with **Restore**
  ([dock-grid.md](dock-grid.md#panel-heads-and-moving-panels)). An Ask thread is listed in Chat; the
  Ask head has no button for it.
- **Browser** opens a page beside the work (kind `browser`, `features/browser/`):
  the session's tabs and the project pins in a reader tier pane
  ([browser.md](../browser.md#the-pane)).
- **Ask is a dock tool.** `toggleRailTool` names the session when there is one;
  `DrawerHost` renders `AskPane` in a `DrawerFrame` grid cell.
- **Scripts have no tool.** They live in the Run menu in the corner of the terminal
  (`TerminalRunMenu`), opened with its button or with ⌘⌥S (`terminal.run`, through
  `requestRunMenu`, which also opens the terminal when it is closed). The palette's
  Run a script (`mount.scripts`) and the stored `open-lens` notification open the
  Terminal.
- **Ask** opens the session's Ask panel (`openAsk` and `closeAsk` name the session);
  a second press closes it. It stays while the tabs change. ⌘L (`ask.open`) opens it
  and focuses its box; Close or Esc hides it. Ask keeps its conversation and starts
  no agent, and the Context tab holds no Ask ([drawer-kinds.md](drawer-kinds.md#ask)).
- Outside a session Fido answers what Ask answers for one session.
  Explore and Context read one session, and ⌘L is bound only while one is visible.
  Explore is **All files** on Changes; Context is its tab.
- **One dock and one detail together.** `panelsOf` pairs Terminal, Browser or
  Ports with a detail (`isWorkspaceTool`, `isPairedSlot`). A second click closes
  the selected panel; another panel in the same slot replaces it. Esc closes through
  `DrawerFrame`.

### No tool opens by side effect

- **There is no Agents panel.** ⌘⌥A (`session.spawned`) and its palette row open
  Runs on what is running, and a window saved with the old `spawned` panel opens
  Runs filtered to Running (`withoutRemovedPages`).
- An Auto row of Runs opens the Auto page and nothing beside it. The Overview's run
  row opens that exact run page, an orchestrated run included, and Back returns;
  its step rows and status sentence are status, not links.
- **An agent opens in the centre.** Every door to an agent (the Overview, a
  delegation line, a run step, Who asked, a notification, the palette) lands on its
  page (`AgentDetailPane`, with the Auto notice for an Auto child; a preset run step
  reads as its step page). A window saved with the old
  `auto-child` or `run-step` drawer opens the page.
- **A saved level 2 lands on its page.** A window saved on a run or on the Auto
  level opens that page with no panel (`withoutRemovedPages` drops `sidebar-level`);
  a tool it had open stays. The drawer belongs to the window's store.
- `withoutRemovedPages` sends a stored `explore` page to the Overview with that pane
  open, and a stored `scripts` or `terminal` page to the Overview with nothing open.

## The Run menu

One popover on the corner of the terminal body (`TerminalRunMenu`, rows from `runMenuGroupsOf`,
the state from `useRunMenuGroups`). It reads the scripts of the terminal's mount
through `buildSessionScripts`, so saved and manifest scripts show together.

- Groups: **Pinned** first, in the order of the pins, then one group per source and
  folder (`package.json`, `Makefile`, `justfile`, `Cargo.toml`, `pyproject.toml`,
  `composer.json`, **Saved commands**). A script shows once: pinned ones leave their
  source group.
- A row shows a state glyph (running, passed, stopped, failed), the name, the
  invocation, and the last result in words (`describeLastRun`). A run you stopped is
  never red: `isStopExitCode` knows the codes of Ctrl-C and of a polite stop on every
  system (130, 143 and Windows' `0xC000013A`). A crash or a forced kill stays red. **Run** or **Stop**, and **Pin** or
  **Unpin**, sit on its right edge. A service that runs shows **Stop**, which sends
  Ctrl-C to its terminal (`stopTerminalRun`).
- A running row shows its port as a link (`TerminalRun.url`, opened through
  `openWebLink`: a click opens it beside the session, a modifier click opens the
  browser). Without a run, the port a script names shows as plain text
  (`expectedPort`, from the scanned `monitorScanned`).
- Past `OPEN_PACKAGE_GROUPS` source groups, the rest start folded
  (`isCollapsedByDefault`). A search opens them all.
- Services that were running before a restart show one row at the top
  (`endedServicesOf`): **Start** runs them and clears the list
  (`dismissEndedScripts`), **Dismiss** only clears it. It replaces **Run all
  services** while it shows.
- With no session the menu reads the folder of the workspace terminal
  (`projectAtFolder`, `scanProjectScripts`). **Run** opens a workspace terminal tab
  with the command typed (`startWorkspaceScriptRun`); it records no run, so those
  rows show no state, port or **Stop**. **Run all services** is not offered there
  (`canRunAll` needs a session): with no run to record, each press would open more
  tabs and nothing could stop them.
- The search field filters by name and invocation. Keys: Up and Down move, Enter
  runs, **/** focuses the search, **P** pins, **X** stops, **R** runs. **Run all
  services** starts the services of the group that are not running. **Save a
  command** opens the inline `ScriptEditor`.
- The **Run a script** action of a worktree names its session and folder
  (`requestRunMenu({ target })`): it opens the terminal for that worktree and the menu
  of that terminal opens, never the one of another worktree. The key (⌘⌥S) names no
  target and opens the menu of the terminal on screen. A request that no terminal
  served is dropped after `RUN_MENU_PENDING_MS`, so the menu never opens later on its own.
- A saved command carries a `⋯` (`RunMenuRowMenu`) with **Edit command**, which
  opens the same editor on its name and body (`saveScript` with its id), and **Delete
  command**, which asks first. The row leaves the list only after `deleteScript`
  succeeded; a failure keeps the row and shows a toast with **Retry** that deletes
  the same command of the same workspace. Manifest scripts have no `⋯`.
- **Run** goes through `startScriptRun`: it opens a shell in the mount's worktree,
  types the command, and records the run in `recordTerminalScriptRun`. A command
  typed by hand is recorded too (`typedCommandTrackerOf`). A saved command of several
  lines is typed whole (`savedInvocationOf`), not only the line the row shows. Several
  lines report no last result, because the shell's mark carries one line.
- History is the in-memory `terminalRuns` and `scriptRuns`. It resets when the app
  quits, as the Scripts pane did.

### Pins

A pin belongs to the project, not the worktree: its id is the source, the folder and
the name (`scriptPinId`, a saved script by its id), stored as a JSON list in the app
setting `scripts.pinned.<projectId>` (`toggleScriptPin`, loaded by `loadScriptPins`
through `useScriptPins`). The palette lists pinned scripts under `$` with the project
name (`scriptPinEntries`, run through `runPinnedScript`).

On the workspace Projects page a project's open editor card ends with a `Scripts`
field (`ProjectScriptsField`, `Scripts · N pinned`) where the other scripts are
pinned. It reads the folder when the card opens (`loadProjectRootScripts`, kept in
memory by root path), says `On <base>` and where a pin shows, and lists the scripts
with the same pin. A failed scan is an inline `Notice` with `Retry`.
