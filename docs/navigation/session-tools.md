# The tools in the footer bar and the Run menu

> **Read this when** you change a tool of the footer bar (`RAIL_TOOLS`: Terminal, Browser, Monitoring, Ask, Fido), its state, count or dot, or the Run menu of the terminal. **Not for** the terminal itself, see [terminal.md](terminal.md), the layout of open tools, see [dock-grid.md](dock-grid.md), or the Browser pane, see [browser.md](../browser.md#the-pane).

## The tools in the footer bar

One horizontal toolbar at the bottom right of the window, `aria-label="Tools"`
(`SessionTools`, drawn by `ShellToolRail`, and by `StudioFrame` on a page with a sheet of
its own). The buttons render through `ToolbarPortal` into the slot `data-footer-tools` of
`AppFooterBar`, so they keep the React tree of the dock and `useRailToolDrag` can drag a
tool into the grid.

- `RAIL_TOOLS` holds them in order, each with its pane id, its one sentence `meaning` and
  its shortcut. `railToolsOf` leaves out a tool this system does not offer
  (`shared/platform/offers.ts`), and Ask where there is no session, because Fido answers
  there.
- They are on every page of a workspace and belong to the window: a tool open on
  Home stays open in a session and back
  ([dock-grid.md](dock-grid.md#the-dock-saved-on-the-window)).
- `toggleRailTool` opens or closes each one. Explore, Runs and Context are pages with keys
  of their own, not tools. Scripts are not a tool either: they live in
  [the Run menu](#the-run-menu).
- Every tool head names what the tool looks at, the session's title or the workspace name
  (`useToolScope`, in the `count` slot of `DockPanelHead`). Monitoring keeps its snapshot
  line there: it reads the whole computer.
- A page with a panel of its own fades its content while the tools stay still
  (`data-studio-motion`). Moving between the shell tools and a page's tools keeps focus on
  the same tool (`railFocusMemo`).
- A scene or frame without the shell tools keeps them inside `SessionFrame`
  (`ShellRailContext`); with no slot in the tree they draw in place.

### Tool states

`toolStateOf` knows two: at rest, and pressed while the tool is open anywhere in the grid
(`bg-selected`, no border). Every tooltip gives the name, any signal reason, the
`meaning` and the shortcut. The name shows from the `chrome-wide` tier of the footer up.

### Signals

- Terminal names its running terminals (`Terminal, 2 running`) and Browser its tabs
  (`Browser, 3 tabs`) in the tooltip, from `toolFactOf` over `runningTerminalCount` and
  `selectBrowserTabCount`.
- Monitoring shows the items its pane lists under this session as a `CountBadge`
  (`toolCountOf`, `ToolCountMark`), warning when a pinned port is down, a process stayed
  hot, one uses a lot of memory or a port is in use in two worktrees
  (`monitoringAttentionOf`). With nothing listed a down pin shows a warning dot instead,
  since a zero badge draws nothing.
- That count reads `monitorSessionCounts`, which the refresh fills after each scan from
  `monitorBoardOf`'s `sessionCounts`, the function `useMonitoringModel` lists from. It
  keeps the items mounted on each session, so a port open elsewhere on the computer never
  numbers a pane that shows nothing for the session. The top bar keeps the machine-wide
  `monitoringSignal`.
- A dot sits with any state and keeps its reason in the accessible name: updating, failed,
  changed, or a finished script or command.
- The toolbar has one tab stop: Left, Right, Home and End move (`toolbarIndexAfter`).

## Opening the tools

- **No tool has a page.** A tool opens only as a pane, and **Maximize** in its head menu
  makes it larger ([dock-grid.md](dock-grid.md#panel-heads-and-moving-panels)).
- **Terminal and Browser** toggle with `toggleTerminalDock` and `toggleBrowserDock`: on a
  session page the session's terminal or tabs, elsewhere the workspace's (for Browser, the
  first session that holds a tab, with an empty state when there is none).
- **Monitoring** opens `MonitoringDrawer` with `sessionId: null`, so it always shows the
  workspace, and `UNSAVED_DRAWER_KINDS` keeps it out of the saved layout.
- **Ask** opens the session's Ask panel (`openAsk` and `closeAsk` name the session); a
  second press closes it. ⌘L (`ask.open`) opens it and focuses its box, and is bound only
  while a session is visible. Ask keeps its conversation, starts no agent, and its threads
  are listed in Chat ([drawer-kinds.md](drawer-kinds.md#ask)).
- **Fido** is a tool of the app: it stays open on every place, with its scroll and its
  text. ⌘J (`assistant.open`) opens it and focuses its box, and a second press closes it.
  In a session its threads are Chat rows tied to the session
  ([session-ask.md](../turns/session-ask.md#storage-and-mock)). A code question offers
  **Ask about this session**, which opens Ask with the question (`askHandoffOf`).
- **One dock and one detail together.** `panelsOf` pairs a tool with a detail
  (`isWorkspaceTool`, `isPairedSlot`). Another panel in the same slot replaces it.

### No tool opens by side effect

- **There is no Agents panel.** ⌘⌥A (`session.spawned`) and its palette row open Runs on
  what is running.
- A Lead's row of Runs opens its page and nothing beside it. The Overview's run row opens
  that exact run page, and Back returns; its step rows and status sentence are status, not
  links.
- **An agent opens in the centre.** Every door to an agent (the Overview, a delegation
  line, a run step, Who asked, a notification, the palette) lands on its page
  (`AgentDetailPane`); a preset run step reads as its step page.
- A window an older build saved with a panel that is gone opens the page that took its
  place (`withoutRemovedPages`, [addresses.md](addresses.md#stored-places)).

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
  quits.

### Pins

A pin belongs to the project, not the worktree: its id is the source, the folder and
the name (`scriptPinId`, a saved script by its id), stored as a JSON list in the app
setting `scripts.pinned.<projectId>` (`toggleScriptPin`, loaded by `loadScriptPins`
through `useScriptPins`). The palette lists pinned scripts under `$` with the project
name (`scriptPinEntries`, run through `runPinnedScript`).

On the Projects tab of the Workspace page a project's open editor card ends with a
`Scripts` field (`ProjectScriptsField`, `Scripts · N pinned`) where the other
scripts are pinned. It reads the folder when the card opens
(`loadProjectRootScripts`, kept in memory by root path), says `On <base>` and where
a pin shows, and lists the scripts with the same pin. A failed scan is an inline
`Notice` with `Retry`.
