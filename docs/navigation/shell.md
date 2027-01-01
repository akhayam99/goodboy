# The shell

> **Read this when** you look for the page of a region of the window, or change what a region may hold, the layout a window starts with, or the release notice. **Not for** how a page fills the main slot, the rows of the sidebar or header actions, see [surfaces.md](surfaces.md).

## Regions

The window is the top bar, the sidebar, one main slot with the dock beside it, and the
footer bar. A page draws no frame of its own.

| Region     | Page                                   | It holds                          |
| ---------- | -------------------------------------- | --------------------------------- |
| Top bar    | [top-bar.md](shell/top-bar.md)         | state, movement, search, bell     |
| Sidebar    | [surfaces.md](surfaces.md#the-sidebar) | places, pinned sessions, sessions |
| Its foot   | [sidebar.md](shell/sidebar.md)         | Accounts, Settings, Update, you   |
| Footer bar | [session-tools.md](session-tools.md)   | the tools                         |
| Main slot  | [surfaces.md](surfaces.md)             | one page at a time                |
| Dock       | [dock-grid.md](dock-grid.md)           | the open tools                    |
| Menu bar   | [menu-bar.md](shell/menu-bar.md)       | every command, on macOS           |
| Call chip  | [call-chip.md](shell/call-chip.md)     | the one window with no workspace  |

- **The sidebar is where you go.** One row is lit, always one, and it holds no tool.
  It resizes and never folds: the toggle in the top bar hides it
  (`regressions/places-rail.test.tsx`). Hidden or open, the page keeps the same inset
  from the window edges on both sides (`AppShell`).
- **The footer bar holds your tools.** A tool opens beside the page, in a session or
  out of one, and stays open from one place to the next (`toolsStay.test.ts`,
  `watchWindowDockGrid.test.ts`). On a page with a panel of its own, the panel and the
  dock stay open together (`StudioFrame/panelAndDock.test.tsx`).
- **The top bar holds state and movement**, and never a control that edits a record.
- **Every route has a row** in `__tests__/surfaces/navigation-flows/`.

## The layout a window starts with

- **Saved layouts load without loss.** A layout and the fold choices the previous build
  wrote restore: every studio and drawer kind, the board, a session, a Terminal dock
  without a session (`__tests__/navigation/restore-previous-build.test.ts`). So a
  persisted key, a studio kind, a drawer kind and a lens id keep their names.
- When the saved layout cannot be read, boot starts the default one and sets
  `isShellLayoutUnread`. The card at the foot of the sidebar then says so for that
  start, even after it was closed (`restoreLaunchLayout.test.ts`).
- **Reset panel layout** is one action, `resetShellLayout`: the palette
  (`resetLayoutEntry`), the View menu and the voice run it. It shows the sidebar and
  resets the dock grid.
- **A move of the frame is told once.** `ShellTourCard` shows at the foot of the
  sidebar to a copy whose last seen release is older than the move. `useShellTour`
  decides once and stores `shell.tourSeen` as `due` or `seen`; a new install gets `seen`
  and no card. Closing it writes `seen`, and a failed write shows the error with a
  button to try again (`ShellTourCard/index.test.tsx`).

## The release notice

It answers "have you read the notes for what you're running", not "was a release
published". After an update one notice names the installed version and opens its notes,
offline too. A fresh install shows none, and dismissing it marks that version read.

## Before a workspace exists

The sidebar keeps only Settings, and New session and the places wait for a workspace.
Providers then opens on an account instead of the workspace defaults.
