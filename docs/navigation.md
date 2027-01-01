# Navigation

> **Read this when** you decide where something lives on screen or how a person reaches it: a place, a tool, a door, a link, the back button, a menu. **Not for** spacing and scroll, see [styling.md](styling.md), or intent, see [DESIGN.md](../DESIGN.md).

This page holds the rules that are true everywhere and the list of the pages.

## Where things live

- **A place** is somewhere you go and read full width. **A tool** opens beside your work
  and stays while you move. Nothing is both: no tool has a page.
- **The places** are `DESTINATIONS` (`shared/navigation/destinations.ts`), one list with
  the name, the glyph, the key, the former names, the scope and the `home` of each. The
  sidebar (`RAIL_ORDER`), its foot, the Go menu, the palette and the shortcut sheet all
  read it, so a place has one word and one glyph. To move a place, change its `home` and
  its row; to rename it, change `NAMES`.
- `CHORD_PLACE_ORDER` is a list of its own, so a new place never moves an old key. A
  place of the sidebar has three entrances: its door, a Go menu row and a key
  (`destinations.test.ts`, `menuBar.parity.test.ts`).
- **The tools** are `RAIL_TOOLS` (`SessionTools/sessionTools.ts`), drawn in the footer
  bar. They open in the dock.
- **The pages of a session** are `pagesOf` (`features/session/pageRegistry.ts`), the tabs
  of a branch `BRANCH_TAB_REGISTRY` (`features/branch/branchTabs.ts`).
- **Three surfaces, three jobs.** The top bar is now: state and movement. The sidebar is
  access: it is on every screen with a workspace and no page changes it. The ⌘K palette
  is transit.
- **Home is where a workspace opens, the Board is the list of work.** Home gives way to a
  tool. Chat, a diff or a terminal is one step away, never where you land.

## One home per thing

A thing that must exist in state A and can exist in state B lives where it must, and B
gets no second copy (`one-home.test.tsx`). Workspace identity is the name at the top of
the sidebar, so no page header repeats it.

A second entry point reuses the existing mount and never builds a parallel one: the
palette dispatches an event the owning component listens for, and the keyboard path calls
the same hook method as the button.

## Doors and links

- **One main slot.** Home, the Board, a session, the New session draft and every studio
  are pages in it, one at a time. A studio draws over the page it replaces, and that
  page's drawer parks until the studio closes
  ([surfaces.md](navigation/surfaces.md#the-dock-keeps-its-panels)).
- **A door replaces, a link stacks.** A door names a place (a row of the sidebar, the
  foot of the bell list, a Go to row of ⌘K) and replaces the open studio in the same
  entry (`navigate({ studio, mode: 'replace' })`), so five doors leave one entry. A link
  inside a page's content stacks (`navigate({ studio })`), so Back returns to it.
  `openDestination` is the one way to open a place.
- **One exit.** Close, Esc and Back leave alike: they land on the entry below, and
  Forward brings it back. Esc closes a popover or a confirm inside first. An app page
  (`close: 'back'` in `studioMeta.ts`) shows Back to app; a workspace page shows no exit
  control. No page has a Close button, but for a session.
- **Every view has an address** in one history per window and workspace
  ([addresses.md](navigation/addresses.md)).
- **Settings match the scope they edit.** The app's settings are the Settings page, the
  workspace's are on the Workspace page. Changes save instantly: no Save or Cancel
  footer, no settings surface stacked on another.

## One selected sign

Every page lights exactly one row of the sidebar, with `aria-current="page"`, read from
one place (`columnPlaceOf`, through `useColumnPlace`). A control lights from `isCurrent`,
never from its own state.

- A page with no row of its own lights the workspace row (`railRowOf`). That row stands in
  for it, so it takes `aria-current="true"`, never `page`.
- Under a studio the session row is remembered, never current. Inside a session the
  current page tab is the tabs' own sign.
- A popover trigger that is not the page's own control is never selected and only reports
  `aria-expanded`.
- A button's label, `aria-label` and tooltip name the same word; the hover hint adds only
  the shortcut. `__tests__/navigation/oneDoor.test.ts` pins the rule.

## Stable controls

- **Pin the structure, flex the density.** A control keeps its position so people learn
  it. None appears or disappears when a count crosses a threshold, though a count may: a
  zero chip is noise. A control that does not apply stays visible and disabled, with the
  reason beside it. The one exception is the update control, which comes and goes with an
  event.
- **Hidden is not gone.** Anything put away comes back without a hunt.
- **Navigation chrome is neutral at rest.** Selection is a muted fill, never an
  inversion.
- **Every object's verbs are written once**, in the action registry; the `⋯` menu, the
  right click and the palette read the same list
  ([context-menus.md](navigation/context-menus.md)).

## Pages

### Frame

- [shell.md](navigation/shell.md): a region of the window, the top bar, the menu bar, the
  foot of the sidebar, the call chip, the layout a window starts with.
- [surfaces.md](navigation/surfaces.md): the layout slots, the sidebar, a parked drawer,
  header actions, loading.
- [addresses.md](navigation/addresses.md): a place, a target, Back, Forward, Up, stored
  places, window restore.
- [palette.md](navigation/palette.md): ⌘K, its scope, the empty list, ranking, prefixes.
- [context-menus.md](navigation/context-menus.md): a verb, a menu, a selection bar, a
  confirm, the webview menu.
- [shortcuts.md](navigation/shortcuts.md): a shortcut, who hears a key, Esc, per-OS
  combos.
- [undo-and-toasts.md](navigation/undo-and-toasts.md): Undo, the Follow toast, one toast
  per start.
- [help.md](navigation/help.md): the Help panel, the Guide and What's new.
- [setup-and-crash.md](navigation/setup-and-crash.md): the bug sheet, crash and freeze
  records, first-run setup, boot.

### Tools and panels

- [session-tools.md](navigation/session-tools.md): the footer bar, a tool's state and
  signal, the Run menu.
- [terminal.md](navigation/terminal.md): the terminal in the dock.
- [dock-grid.md](navigation/dock-grid.md): the grid of open tools, resizing, dragging, the
  saved dock.
- [right-drawer.md](navigation/right-drawer.md): the drawer containers, widths, push rule,
  slots, focus, floating surfaces.
- [drawer-kinds.md](navigation/drawer-kinds.md): what one panel shows: an artifact, Ask, a
  transcript, Context, script output.

### Places

- [home-and-drawer.md](navigation/home-and-drawer.md): Home, Workspaces, the New workspace
  form, the New session draft.
- [studios.md](navigation/studios.md): a page's frame, the Esc stack, Notifications,
  Tasks, page rails, records.
- [settings.md](navigation/settings.md): Settings, its pages and rows, Restore defaults,
  Storage.
- [connections.md](navigation/connections.md): the Accounts page, key checks, links into
  it.
- [connect-frame.md](navigation/connect-frame.md): the three steps that connect a tool or
  an agent, a key, a right, a token.

### Session

- [session-rail.md](navigation/session-rail.md): the page tabs, the head, the back button,
  Esc, moving between sessions, several on one screen, how branches group on the
  Overview.
- [overview.md](navigation/overview.md): where a session stands, Needs you, Now, Next,
  Branches, how a question is answered.
- [lens-surfaces.md](navigation/lens-surfaces.md): Artifacts, an issue, an agent page,
  files.
- [linked-tasks-and-rebase-all.md](navigation/linked-tasks-and-rebase-all.md): linked
  tasks, dragging a task onto a branch, Rebase all, mounting a project.

### Branch

- [branch-page.md](navigation/branch-page.md): the frame, address, header and its one
  step, tabs, landing, counts.
- [branch-push.md](navigation/branch-push.md): pushing, the banners, a failed push, stale
  dependencies.
- [branch-conversation.md](navigation/branch-conversation.md): the Pull request tab: the
  merge box, the side column, the create form.
- [branch-changes.md](navigation/branch-changes.md): the Changes rail and tree, All files,
  the toolbar, loading.
- [diff-notes.md](navigation/diff-notes.md): notes, threads and review in the diff, the
  identifier popover.
- [branch-comments.md](navigation/branch-comments.md): the Comments list, the open
  comment, its words, counts.
- [comment-runs.md](navigation/comment-runs.md): which comments ask for a run, what a
  comment shows while a run works on it.
- [unread-threads.md](navigation/unread-threads.md): the dots on Comments, the count of
  unread threads, your login on a host.
- [branch-commits.md](navigation/branch-commits.md): the Commits graph, live edits,
  backups, Rebase on main.
- [branch-work.md](navigation/branch-work.md): the Checks and Runs tabs.
