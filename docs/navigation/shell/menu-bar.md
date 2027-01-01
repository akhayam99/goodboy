# The menu bar

> **Read this when** you add or rename a row of the macOS menu bar, or a menu grows past six rows. **Not for** right click and `⋯` menus, see [context-menus.md](../context-menus.md), or a key with no menu row, see [shortcuts.md](../shortcuts.md).

## The rows

One table holds the menus and their rows, `SECTIONS` in
`src-tauri/src/app_menu.rs`: Goodboy, File, Edit, View, Go, Window and Help. A row is
a native item (About, Undo, Copy, Full Screen), a command with an id, a title-case
label and an optional combo, or `Row::Quit`, which Rust answers itself (`app_quit.rs`,
[traps/rust.md](../../traps/rust.md)).

## What a pick does

1. A command row emits `goodboy://menu` with `{ id }` to the focused window.
2. `useMenuCommands`, mounted by `useAppShortcuts`, is the one listener;
   `runMenuCommand` reads the id.
3. A registry shortcut id (`session.new`, `app.close`, `search.open`) replays its
   combo through the dispatcher, so a scoped owner keeps its place.
4. Any other id runs its `MENU_ACTIONS` entry (`menuActions.ts`: Check for Updates,
   New Terminal, New Workspace, Reload Goodboy, Report a Bug, the Go doors, Guide,
   What's New).
5. An id with neither warns once and does nothing.

A new item adds a row and an id, never an event or a listener.

- Every Go page opens through `openDestination`, like the sidebar and the palette.
  Browser toggles the dock (`toggleBrowserDock`), Terminal runs its shortcut, and
  New Terminal adds a tab in the dock. Doors that need a workspace do
  nothing without one.
- `openDestination` does nothing on the page the column already shows as current
  (`selectColumnPlace`), so a Go pick there adds no entry and keeps an open Impact
  page's scope.
- The native menu bar is not bound to six rows. Every menu the app draws (a `⋯`,
  a header menu, a popover of actions, a right click menu) holds six rows at most
  and the `⋯` of a header five. A menu whose rows come from data (a picker, rows built by
  `toMenuEntries`, the history menu of the arrows) is named in the budget test with
  its reason.
- `menu-row-budget.test.ts` reports each hand written menu's row count (literal
  rows, radio choices, rows mapped from a constant list; two menus in one file add
  up); `overflowRows.test.ts` and `overflowRows.drawer.test.tsx` measure the
  registry menus state by state; `menuBar.parity.test.ts` fails when an id has no
  registry entry or action, a combo differs from the registry, a label is not
  title case, a key has two owners, or the Go rows differ from `DESTINATIONS`.
