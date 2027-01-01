# Terminal in the dock

> **Read this when** you change where a terminal opens, its folder picker, its tabs, its signals, Run in terminal, or its panel head. **Not for** the button in the footer bar ([session-tools.md](session-tools.md)) or the dock grid ([dock-grid.md](dock-grid.md)).

One Terminal panel serves every terminal, and it only lives in the dock. The dock
can hold up to three Terminal panels, each a group of shells
([dock-grid.md](dock-grid.md#terminal-panels)); a shell no panel lists shows in the
first. A terminal id is `<sessionId>::t<n>` for a session and
`ws:<workspaceId>::t<n>` for the workspace (`terminalOwner.ts`). There is no
Terminal page.

## Terminal opens in the right dock

⌃` (`terminal.studio`), the tool button, the Go menu and
Search or run all run `toggleTerminalDock`: on a session page the session's terminal
on its worktree, elsewhere the workspace folder terminal (`openWorkspaceTerminal`,
owner `ws:<workspaceId>`, drawer `sessionId: null`).

- The dock stays open across every move. File > New Terminal adds a fresh tab there. A request waiting for the home folder is
  dropped when the dock or the session changed meanwhile. The panel loads
  on first open (`LazyTerminalDrawer`).
- **It picks its folder** (`toggleSessionTerminal`): with one worktree, that one;
  with several, the one this session last opened a terminal on (`terminalScopes`,
  set by `openSessionTerminal`), else the active mount; without a branch, the session
  folder (`scratch_dir_prepare`, dropped when you left before it answered). The scope
  lives in memory and goes with the session.
- **It stays where it is.** A change of page never changes the shell you are
  reading: the panel keeps its terminal from Home to the Board to a session
  and back. `+` and ⌘T open a new shell in the folder of the page you are on
  (`openTerminalHere`: the session's worktree, or the workspace folder on Home and the
  Board) and show it, with no menu. The folder picker in the foot is the one place
  that changes a shell's folder.
- **One path into a session terminal.** `openSessionTerminal` adds a terminal at the
  worktree (or reuses a running one there, never with a `prefill`) and opens the
  `terminal` drawer (`DrawerContent` `{ kind: 'terminal'; payload: { terminalId }
}`, `TerminalDrawer` in `DrawerHost`, side sizing). Every door uses it: the mount
  row and diff `Open in Terminal`, the rebase banners (`openMountTerminal`), the
  session row menu, ⌘K `Open <repo · branch> in terminal`
  (`session.openWorktreeTerminal`, one per worktree).
- **Run in terminal** (a command tool card or a shell block in a message,
  `useRunInTerminal`) is that path with a `prefill` from `typedCommandOf`: one line as
  typed, several as one bracketed paste, control characters dropped, no line end. It
  never presses Enter, and an archived session hides it.

### The dock header

- The head is the 40px `DockPanelHead`. Its strip is one tab per terminal of the
  workspace, from every session and the workspace folder (`dockTerminalsOf`), then `+`
  (`TerminalNewTab`, in the folder of the page). A merged cell draws the same terminal
  tabs in its own strip, beside Browser and Ask (`DockGridCell.tabNode`, `tabAdd`). The
  strip is the only row: no tool row stacks under the head, and the head's end holds only
  More and Close.
- **The foot** (`data-terminal-foot` in `TerminalDrawerBody`) is one row under the shell: the
  folder of the shown shell at the left, **Run** at the right (`data-terminal-run`). It shows
  also when Run has nothing to run. Run never shrinks, so a long name is cut before it. Every
  terminal panel draws it: the dock, a split panel, a merged cell and the maximized dock.
  `validateScenesTerminalFoot.mjs` measures it at 320, 420 and 800px on the `terminal-foot` scenes.
- **The strip shrinks like a browser.** The head measures its free width
  (`TerminalDockHead`, `useElementWidth`) and every tab takes one even width from
  `terminalTabWidthOf`: 160px down to a 96px floor that keeps a few characters of the
  name with an ellipsis. Past the floor the strip scrolls in its own `ScrollFade`, so it
  never runs under the menu, and the selected tab scrolls into view. The
  head keeps `terminalHeadMinWidthOf` for one tab and the plus. A merged cell keeps natural
  widths in its own scroller.
- **A tab** is a state dot, the terminal icon, the name (double click renames) and
  an x, on every tab at any width (no action shows only on hover). Below 96px an
  exited tab keeps its Restart only while it is the shown tab. The dot is `running`,
  `idle`, `stopped` (the shell exited), `failed` (the last command exited non-zero,
  or the shell did not open) or `needsYou` (a run that opened no port in 30 seconds
  and still runs), from `terminalTabStateOf`. An exited tab keeps a Restart beside
  the x.
- **Hover on a tab** (`TerminalTabCard` on the shared `HoverCard`, a registered
  hover surface that stays while the pointer is on it): the state, what runs, the
  folder, the branch, the session it belongs to and its uptime, and one button per
  port the terminal's process tree listens on (`useTerminalPorts`). One poll of
  `terminal_list_live` feeds the busy ledger and the ports (`terminalLiveFeed`, read
  by `useTerminalLive`); it runs while a reader is mounted and stops with none. A
  port opens through `openWebLink`, in the Goodboy browser unless the links setting
  says otherwise.
- The scope chip is `TerminalScopePicker`, a combobox named `Terminal folder` at the
  left of the foot: the last segment of the branch in mono
  (`scopeNamesOf`), cut with an ellipsis when it is still long. Its tooltip names the
  project, the whole branch and the folder; its menu lists each place in full. It never
  shows the worktree folder hash. A small info dot on it counts the running shells of other sessions
  (`elsewhereNoteOf`, the dot's label, for example `1 shell running in other
sessions`).
- Its menu follows the session in front of the page (`terminalFocusSessionOf`), so
  with two sessions side by side it follows the focused cell, and a moved focus
  reorders the list and the default of a new tab. The shell on screen never moves.
  It names each place `project · branch` in one searchable list (`terminalTargets`,
  from `pickerClusters`, shared with the other pickers): first the worktrees of that
  session, then the attached worktrees of the other open sessions of the workspace,
  each group under its session title, then the main checkout of each project and the
  workspace folder, and, without a branch, the session folder. A search also matches
  the session title. An info dot marks a place where a shell runs a process. A pick
  opens or reuses a shell there (`openSessionTerminal`): the tab belongs to the
  session that owns the worktree, so a pick from another cell opens a tab of that
  session while the dock stays on the focused one; the workspace folder opens a
  workspace-owned tab. Each scope keeps its own tabs, and nothing is killed. A
  session with several worktrees has no strip of worktree tabs: the menu is the
  switch.
- The menu's `Elsewhere` group names the running shells of other sessions by session,
  project and branch; a pick remembers that folder for the session and opens it
  (`pickElsewhereShell`), so the shell shown is the one picked. The Run menu
  (`TerminalRunMenu`, in the foot: a pick opens a tab in the chip's folder and types
  the command, `scriptCommandOf`, and starts a run in `terminalRuns`, `startScriptRun`).
- **A run** watches its terminal (`useTerminalRunWatch`, on the one `terminal_list_live` feed
  and the monitor snapshot, no poll of its own). The first listener of its process tree
  opens once in the browser beside the session (`showRunPage`), unless a browser tab is
  already on that port; the url comes from the listener address (`runUrlOf`) and takes the
  scheme and path the server printed for that port. The browser address row names it
  (`from dev in payments-api`). With no port after 30 seconds the tab's dot is `needsYou`
  and its hover card says so and nothing opens; an error exit shows the exit code and the
  last output lines (`terminalRunNoteOf`). A run is forgotten with its tab.
- Closing the drawer never kills a shell: the tabs stay in the Terminal list under
  the session, and the drawer closes by itself when its worktree has none left. A
  worktree that goes away under an open terminal shows "This worktree was removed".

### Signals

- The Terminal button shows a dot when a command that ran over ten seconds ended
  with the drawer closed (`useTerminalFinishSignal`, a 3 second poll of
  `terminal_list_live` kept to the latest answer, state in `terminalFinishes`,
  cleared when the drawer opens). It says "finished", never "failed": it does not
  read the exit status.
- A script that ends while its session is off screen raises one toast, `<script>
failed in <project>` (or `finished`), with `Open output`, from
  `ScriptEndToastBridge` over `goodboy:script-ended`; a script you stopped, or a run
  that ended while the app was closed, raises nothing.

## Tabs

- A new terminal is always a tab of its worktree, `shell`, then `shell 2`
  (`nextTerminalTitle`); double click renames, Enter saves, Esc cancels.
- When a shell exits, whatever the code, its tab closes and a neighbour of the same
  worktree is selected; the watch lives in the terminal slice (`watchTerminalExits`,
  started by `reattachTerminalTabs`), so it works with the page closed. Only a
  terminal that failed to start stays, as a `failed` chip with a restart button,
  never reopened on its own.
- `⌘T` (`terminal.newTab`) adds a tab to the selected worktree while one has focus.
  ⌘K has `Terminal` (`goto:terminal`, the dock), `New terminal`
  (`action:new-terminal`) and, with worktrees, `Open <repo · branch> in terminal`.

## The shell and its screen

- **One tab has one PTY size**, so a tab never shows in two panes.
  `createTerminalDriver` sends sizes through `createResizeQueue`, one
  `terminal_resize` at a time: it skips a size the PTY already has and drops a
  measure that a newer one replaced. A resize that lands before the PTY opens fails
  with `not_open`, so the fit after the first output sends the size again.
- **A terminal stays alive.** `terminalInstanceCache` keeps one `TerminalInstance` per
  terminal id (`isKeptAlive`), and a tab switch moves its host element into the new
  container, so nothing replays. It keeps its output and exit listeners while detached.
  `TerminalPane` sweeps the cache against `liveTerminalIdsOf` whenever the tabs change, so
  a closed tab frees its terminal. A panel without `isKeptAlive`, such as the provider
  login, builds and disposes.
- **Nothing above the shell changes its rows.** The open error, the ended command strip
  and the command suggestion (`lead`) lie in an absolute stack over the panel.
- **Exit status.** `terminal_shell_hook.rs` writes zsh startup files under the app data
  folder and points `ZDOTDIR` there; they source the person's own files. The hook runs
  under `emulate -L zsh`, appends to `precmd_functions` and `preexec_functions` and
  survives `setopt nounset`. It prints `ESC ] 633;D;<code>;<command> BEL`, which
  `terminal_exit_mark.rs` reads, so the status never comes from typed keys. It has no
  switch; a stored `terminal.exitStatus` of `false` still keeps it off.
- **What a tab runs** is `foregroundCommand` of `terminal_list_live`, shaped by
  `foregroundLabelOf`, with `terminalCommandOf` as the fallback.
- **Renderer.** The WebGL addon loads after the first `open`. `clearTextureAtlas`
  runs when a font loads, the window turns visible, the pixel ratio changes, the
  terminal is reattached or the theme changes (`watchTerminalAtlas`,
  `watchTerminalFit`): an old atlas draws broken text. `terminal.plainRenderer` set
  to `true` turns the addon off, live. `LazyGenericTerminalPanel` waits for
  `loadTerminalFont` before the first panel mounts.

### The command strip

`TerminalCommandSuggestion` keeps the first `run-failing-test` or `next-script` move on
screen (`terminalCommandMoveOf`), and `commandRunOf` decides whether it runs or types.
Typed text is a `cd` to its folder first, never a return at the end (`promptTextOf`), and
goes only to the terminal on screen. Add to prompt is off while that shell is busy or
ended. Not now has Undo, as in Next.
