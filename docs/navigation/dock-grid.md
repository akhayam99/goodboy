# The dock grid

> **Read this when** you change how open tools are laid out in the dock, how a panel is resized, focused, dragged or turned, or how the window saves and restores its grid. **Not for** the drawer slots ([right-drawer.md](right-drawer.md)) or the buttons in the footer bar ([session-tools.md](session-tools.md)).

## The grid beside the slot

`drawerGrid` in the `drawer` slice keeps every open tool in at most four columns of
two (`DOCK_GRID_CAP` in `packages/ui`, the solver's cap), the order of use, and the
focus (the page, the detail or one tool).

- The tools are `WORKSPACE_TOOL_KINDS`: Terminal, Browser, Monitoring, Ask, Fido and a
  pull request, so all fit; one panel per kind, except the Terminal, which has up to three panels, each
  a group of shells (see Terminal panels below).
- One place per tool: a dock column, the foot (`bottom`) or the stage (`stage`, at most two
  keys, Terminal panels and Browser only). `placedGridOf` is the grid as it is drawn: on a page with no
  grid (Home, the Board, a draft, or a page that hosts the dock, `isDockHostKind`) a tool of the stage sits
  under the page, and goes back to its cell with the session. Moving it there takes it off the stage. The grid stays the only owner of which tools are open; a
  tool on the stage keeps its panel in `columns`, leaves the dock layout (`layoutOf`) and is
  drawn by `StageSurfaces` ([session-rail.md](session-rail.md#several-sessions-on-one-screen)).
  Closing the tool removes it from `stage` too, and an older build reads it as a dock column.
- A column-kind tool (Terminal, Browser) opens in a new column at the right edge, or
  under the page when that column would cover it (see Opening under the page below); a
  row-kind tool (every other one) stacks in one shared column, taking a new
  column when it is full. With every column full a tool opens under the column with
  fewer panels, the first of them on a tie; a ninth replaces the least recently
  used (`gridAfterOpen`).
- The dock in the slot is always the grid's latest tool (`settledSlot`): a tool the
  slot dropped waits in the grid and returns when the panel beside it closes, and
  closing a tool removes it from the grid.
- `focusDrawerPanel` names the page or a panel's entry; a replaced or closed entry
  changes nothing.
- Archiving or deleting a session removes its tools, and `clearDrawer` empties the
  grid with the slot. `panelsOf` hands the frame the dock, the detail, the columns and
  the focus.

## Terminal panels

The first Terminal panel is the grid's `terminal` entry, so every saved row and every toggle keeps
working. Two more panels, keyed `terminal:2` and `terminal:3` (`TERMINAL_PANEL_KEYS`), hold the
shells that were split off. `drawerGrid.terminals` maps each open panel key to its shells in
order, the side it was split to (`right` or `down`) and its place in the dock (`at`: column, row and
whether the column is its own); a width is saved under the panel's key in `drawerGrid.widths`.

- A shell no panel lists belongs to the first panel (`terminalPanelKeyOf`), so a new shell shows
  where it always did.
- `splitTerminalShell` makes the next free panel with one shell, `joinTerminalShell` moves a shell
  into a panel at an index and drops the panel it left empty, `closeTerminalPanel` moves the shells
  of a closed panel to the first one and kills none. Each names its workspace and its session, writes
  the row first and changes the grid only after the write succeeds. A split and a join are undone
  with ⌘Z; a fourth panel, a split of the only shell of a panel and a join into a panel that is not
  open change nothing.
- Each panel names itself `Terminal`, `Terminal 2` or `Terminal 3` (`terminalPanelNameOf`), so no two
  landmarks repeat, and each has its own New terminal button. A panel shows its own shell: with two
  panels the first no longer follows the shell the second made active (`useTerminalPanel`). A lone
  panel keeps the order saved in `terminals`.
- An extra panel can be a guest of the stage and the saved `stage` keeps its key after a reload.
  Closing it, or joining its last shell elsewhere, drops the key and its stage leaf in the same
  operation (`retireStageTools`); ⌘Z brings both back.
- The Terminal button closes the newest extra panel first, then the Terminal. Closing the first panel
  closes the Terminal and forgets the map; the shells wait, as they always did.
- The extra panels are stored beside `columns`, never in it: an older build reads the row as one
  Terminal, ignores `terminals` and the extra widths, and keeps the first panel. The row stays at
  version 3. Splitting is a one-way door in practice, because the older build saves the row
  again without the extra panels.

- The extra panels are dock cells with their own strip. `terminalLayoutOf` puts each one in the dock
  layout by its `at` (a panel saved with only a side lands right of or under the first Terminal), and
  `terminalPanelsAfterLayout` reads the places back from a layout, so a move writes every `at` at
  once. They drag, lift by keyboard and move like any cell (`gridAfterDockMove`, undone with ⌘Z),
  sit in the F6 ring right after the first Terminal, and can be a guest of the stage under their own
  key, which takes them out of the dock. They never join a tab group or the bottom strip: the cell is
  marked `canGroup: false` and the dock draws no merge or bottom target for it. A panel stays a cell
  when the first Terminal is a tab or at the bottom.
- `terminalPanelView` (not saved) holds the shell shown and the panel focused per key, so a tab click
  writes no row. `terminalPanelsOf` takes the visible shell order (`known`), so an index in a join
  matches the strip.
- A shell tab drags: along its strip it reorders with an insert line; out of the head by more than 12 px
  it tears, and the right and bottom edges of the cell it leaves split a new panel beside or under that
  cell; over another strip it joins. The landing is the rect the dock solves for the new panel
  (`terminalSplitLayoutOf`, the same layout the split writes, measured by `dockLandingProbe`), and
  after 80 ms the panels move to the places the new layout gives them (`useDockPaneRoom` over the places that `dockLandingProbe` returns). An edge whose panel would not fit,
  a fourth panel, or the only shell of a panel is not offered. The chip at the pointer says the result
  (`@goodboy/ui/drop-marks`). Shift+Enter lifts a tab, the arrows choose a target, Enter drops, Esc
  cancels. The shell menu and the palette split too (`Split right`, `Split down`). Every
  panel has a New button; on an extra panel the new shell joins that panel (`openShellInPanel`).

## The frame draws the whole grid

`useShellRight` reads `shellPanelsOf` (the grid without the tool whose page is open,
the detail only with no studio) and hands `AppShell` a `dockGrid`: the columns by
kind and sizing, the focus as a key (`page`, `detail` or the tool's kind,
`panelFocusKeyOf`) and two writes.

- `DockGrid` draws App's one `<DrawerHost slot="dock" />` once per cell inside
  `DockCellContext`, and the host renders that cell's tool (`selectGridTool`). A
  studio hosting the dock gets the same grid through `ShellDockContext`.
- One tool keeps the single dock card. Two or more go through `dockLayoutOf` in
  `DrawerColumn`: every pane its own card, 12px apart, ordered page, detail, grid,
  whether the grid pushes or lies over the page.

### Sizes

- Each column's handle is on its left edge. A column takes the width the session
  saved for its lead tool (`drawerGrid.widths`), else its lead tier's earlier width.
- Two stacked panels start at the solver's share (50/50, or 58/42 with Browser on
  top), and a handle between them (`DockRowHandle`) moves the line: each keeps at
  least 160px, the arrows step it, a double click resets it. The drag previews on
  the grid and writes once at release (`resizeDockRow`, the share under the pair's
  kinds in `drawerGrid.splits`); a write for a pair no longer stacked that way
  changes nothing.
- A stage gutter drag moves the cells and the gutter by style, with no render of a session per
  move (`writeStageGutterLive`); the saved weights land at release.
- A handle drag hides the Browser view under its cover and places it at release
  ([pane.md](../browser/pane.md)), and a Terminal sends only its newest size,
  one at a time ([keyboard.md](../features/keyboard.md)).

### Focus

- With two panels or more the focused one draws a `focus-ring` border. A click or a
  focus inside a panel or the page names it (`focusShellPanel`, writing only on a
  change).
- F6 and ⇧F6 (`panel.focusNext`, `panel.focusPrevious`) walk page, a tool staged
  between the sessions, detail, then the tools column by column, top to bottom, moving
  the keyboard in (`stepPanelFocus`, `panelFocusRingOf`). The walk starts from the
  element that has the focus, so a staged tool, which the store does not focus, keeps
  its place.
- ⌘⇧W closes the focused panel (`focusedShellPanelOf`); with the page focused, the
  top of the slot.
- ``⌃` `` focuses an open, unfocused Terminal and closes a focused one; the button
  in the footer bar still opens and closes.
- A tool button is pressed while its tool is anywhere in the grid, and a second
  click closes it (`toggleTerminalDock`, `toggleBrowserDock`, `toggleDrawer` read
  `selectGridTool`).
- **Arranging panels.** A head carries no key that turns a pair. Panels are arranged by
  dragging (`moveDockPanel`). When side by side would cost the page its minimum, the
  solver stacks the pair.

## Panel heads and moving panels

Every dock panel opens with the same 40px head (`DockPanelHead` from `@goodboy/ui`,
drawn by `DrawerFrame` with `isDock`): title or tab strip, at most two actions, one
menu and Close in the same place, no grip icon. **Move**
and **Maximize** or **Restore** are items of that menu, not buttons. **Move** opens Left, Right, Top and
Bottom with a check on the current one (`DockGridSpec.placesOf`, filled by `liveToolPlacesOf` when the menu opens, so a place without room is not listed); Left and Top are
for Terminal and Browser beside a session. They come from the grid, not
from the panel (`useDockPanelEntries` reads `DockPanelHostContext`): a panel menu built on
`ObjectOverflowMenu` takes them at its end (`useDockPanelMenuClaim`), and a head whose panel has
no menu of its own draws a **More actions** menu with just them (`DockPanelMore`), so every caller
has them. **Maximize** shows ⌘⇧↵. When the tab strip of a merged cell does not fit, every
tab collapses to its icon with its name as tooltip and label, never behind a menu (`tabFormOf`). A head that is not a `DockPanelHead`
fails `panel-head.test.ts`. The Browser puts its own tabs in the title slot of its head
(`titleContent`, `BrowserTabStrip`; the slot shrinks with the head, `min-w-0`, so the strip measures the room it has) after the globe, which stays a handle, and keeps Back, Forward,
Reload and the address as its body's first row (`BrowserAddressRow`). A press on a browser tab or
its close never starts a move. In a merged cell the slot holds the tool tabs, and under 360px the head
folds; the head tells the panel through `onTitleSlot`, and the Browser puts its tabs back in the
address row ([pane.md](../browser/pane.md#tabs)). The Terminal one tab per shell in its head (`terminal.md`), and Monitoring its Pin a port action as
a pin icon in the head with its summary beside the title and its search as one
`DockToolRow`. A panel has at most one tool row under its head, and a merged slot adds
none: its tabs are the head's.

- **Maximize and Restore.** **Maximize** gives one panel the whole area of the page and hides the
  others (`maximizedDock`, `maximizeDock`, `restoreDock`): the grid keeps its layout, `yieldedGridOf`
  hands the column one cell as wide as it can be and the column lies over the page as an overlay, with the
  page hidden behind it, out of the Tab order. No panel unmounts: the others stay in the grid, hidden
  (`invisible`, out of the Tab order), and a bottom panel keeps its place in the foot and covers the
  area, so a terminal keeps its shell and a browser its page. **Restore** puts every panel back. Closing the panel, or opening another tool, restores
  (`useRestoreDockOnChange`). **⌘⇧Enter** (`dock.maximize`, View menu) maximizes the panel with the focus and restores on the next press (`toggleMaximizeShellPanel`). Moving and dragging are off while it is maximized, and nothing is written
  to the saved layout. The motion is the one of every committed layout change (Layout motion below).
- **Tabbed cells.** A tab shows an icon, its name and an x that closes that tool (`SegmentedTabs`
  `onClose`, `DockGridSpec.onClose`); it has no split icon and no menu, and the Terminal keeps its own
  per-shell tabs. The tab strip takes the title's place (focus follows the
  selected tab when the head remounts), and each tab segment is its own handle for
  that panel (`DockDragSource.onStartPanel`).
  - `DockGridCell.tabs` carries the keys, the active key and the member cells;
    `dockMergedCellOf` folds them into the one pane the solver places.
  - When the dock has no room, one cell at a time folds into its nearest neighbor
    (`foldStatesOf`), least recently focused first, a tool with activity last
    (`dockFoldOrderOf`, `dockBusyKindsOf`). It is a view, never written
    ([traps/ui.md](../traps/ui.md)).
  - `cellTabsOf` is the one function for the tab count, the strip, the activity
    dots and the shown tab (`data-dock-tab-count`).
  - The shown tab is the focused one, then the last picked, then the cell's
    `active` key; a new `active` from the spec wins. A key that left the grid drops
    out, and a select for it does nothing.
  - The cell's width is saved under its own key, never a member's.
- **Dragging.** With two panels or more the whole head is the handle, with a grab
  cursor (`DockDragContext` from `DockGrid`, `useDockGrip`, `useDockDrag`); the empty
  area moves the whole cell, tabs together. A cell the solver folded for lack of room
  (`isDerived`) drags too, but only the tab you grab: a tab segment moves that tool, and
  the empty head moves the tab shown. The tab leaves the cell as one panel, the solver
  solves the rest again, and a `Merge` on its own cell is never drawn. The ghost and the
  committed move read the same layout (`dockLayoutAfterMove`), so a torn tab lands where
  its ghost shows (`dockFoldedTear.test.ts`).
  1. A press becomes a drag after 4px, so a click stays a click (the pointer is
     captured only past the 4px, since an early capture sends the click of a tab
     segment to the head and the merged tools cannot be switched); a press on a control
     in the head (a button, a field, or anything marked `data-dock-control` such as a whole
     browser tab chip), or in a layer it portals out (a menu, the address suggestions),
     never starts one.
  2. While dragging, the layout is the preview: after 80 ms of intent every frame in view sits at the rect the drop will give it (`dockGhostOf`, laid by `shellFrameOf`: the dock stays on its right edge, so a layout with more or fewer columns moves every pane, and one row line is shared by every stack, `dockRowsOf`). `useDockLiveRooms` moves the dock panes (`dockRoomsOf` over the places of `dockGhostOf`, the lifted panel included, at full opacity with the armed border, `data-dock-landed`), the page and the session cells when the dock span changes (`dockLiveFramesOf`: the dock solves the next layout, `dockFrameProbe`, and the stage lays its tree at the new width, `frames` of `PaneDropTarget`), over rects taken at the lift and again after a resize, always measured with the preview styles lifted (`dropMeasuredAtRest`), applied by `useDropMakeRoom`; a tab join moves nothing. The landing outline stays only where the lifted panel has no body of its own in the dock (a rail button, a card, a tab torn from a cell), the chip sentence only for a join, a swap, a stage target and a refusal. A thin edge bar shows every other live place (one bar per landing: two targets with the same
     result share one bar). Everything is put back on Esc or when the pointer moves off, in one motion. No menu, the page
     is not dimmed. The pointer decides the
     target (`dockZoneAt`, the highest layer wins). Every panel has the same five zones as a
     session on the stage: four edge bands that split on that side (a quarter of the side, 56 to 160 px,
     under the head), the head, which joins the panel as a tab, and the centre, which also joins it
     (Option swaps the two). The dock's outer edges make a column of their own (a stack under the
     last cell when the window is too narrow for a column, and the outline shows that stack), and
     the foot of the page and the cells of the bottom region keep their own targets.
     A target is live only when the committed layout is a real change and the solver with the real
     widths accepts it (`canDrop` from `useDockGrid`, `dockMoveFits`). A split that would fold
     another panel into tabs for lack of room is never offered (`dockFoldsAddedOf`): tabs come only
     from the head or the centre. The zones are frozen at drag
     start, so the preview never feeds back into the hit areas, and a target takes 80 ms of hover
     before the room opens. Only the bars near the pointer are drawn: those of the panel under it and
     those within 160 px, at most four, and all of them when three or fewer are live or the lift is
     from the keyboard (`dropQuietIdsOf`). A merge draws no landing over the panel: an insert line
     after the last tab of its head and a washed head (`dockTabInsertOf`), or the target inset by 4 px
     while Option swaps. The merge keeps the tabs the solver had folded into it (`keeps` on the `tab`
     target). Rail buttons
     and cards dragged to the dock use the same zones. The overlay redraws from a
     small store at most once a frame (`dockDragStore`), so panels render only at drag start and end.
     One live region (`DropLiveRegion`, `data-drop-live`, fed by `dropLiveStore`) is mounted once, in `AppShell`, and keeps the words for a
     screen reader, for the dock and for the stage alike. A drag clears its own line when it ends (`useDropSay`), so the next drag with the same result is read again; a timed done or cancel line stays. Under forced colors the landing is a 2px Highlight border; under reduced transparency the
     chip is opaque (`drop-chip`, `drop-landing` in `styles.css`, `drop-chip.test.ts`, `drop-marks.test.ts`).
  3. The drag sets `SPLIT_DRAG_ATTRIBUTE` to `move` (`splitDragMove`), so the Browser view hides under
     its cover, and pins the body of every pane (`data-pane-body`, `paneBodyPin`) at its size until the
     drop or Esc. The frames take the preview rects and the bodies wait, so a Terminal sends no resize
     and a page does not rewrap while the frames move; the release frees every body at once. A handle
     drag pins nothing and a Terminal keeps fitting every frame there.
  4. Esc cancels through the escape stack and puts everything back. Pointer up drops through
     `moveDockPanel` and keeps the preview until the write lands (`isDropping`), then hands the frames
     to the committed layout with no frame of the old one (`isHandedOff` in `dockDragStore`; the
     aside does not animate its width while a drag is held). A refused or failed write returns every
     frame in one motion and says "did not move". ⌘Z undoes the move (`app.undo`, silent, no toast). So do a lost
     pointer capture, a blur, a hidden window, a right click, a second pointer and a release
     outside the window (`onDragCancel`, `dragPointIsOutside`), and nothing is written. A resize
     or a layout change freezes the zones again; a panel that closed mid-drag ends the drag with
     a sentence. The chosen landing holds for 8 px past its edge (`dragHoldsTarget`), and a release there commits it: the preview and the drop share one resolver (`targetAt` in `useDockDrag`).
- **Under the page.** Any tool can sit in a bottom region under whatever page is open (`DockBottom`),
  up to two cells side by side (`DOCK_BOTTOM_CAP`). Dragging a tab to the page's foot shows the final
  layout under the pointer: the empty foot shows the region's landing slot, a region with one cell
  shows two halves (before or after it), and a full region swaps with the cell under the pointer
  (`dockFootZonesOf`). The preview is the layout after the drop, as for a dock target
  (`footGhostOf` in `dockZoneGhostOf`). The panes that stay in the dock take their solved rects, the
  old place closes, and the lifted pane travels to the landing in its own frame at full opacity with
  the armed border, from the dock or from another cell of the foot (`dockFootPlacesOf`). The dock
  box stops clipping while a pane is landed (`DOCK_LANDED_UNCLIPPED`), so the pane is drawn outside
  it, and a dock of one pane has no frame of its own while the pane is landed: the pane draws its
  frame (`DOCK_LANDED_OWN_FRAME`) and the dock box none (`DOCK_LANDED_BARE_BOX`). A move that
  empties or opens a region previews the whole picture after the drop: the page frame takes its
  width and height from the next layout (`dockLiveOf`, the foot heights of `footHeightsOf`), the
  foot cells take the page width after the drop (`dockFootPlacesOf`), and a foot cell sent to an
  empty dock lands in the dock beside the page (`newDockGhostOf`). A source with no body yet (a rail tool, a card) gets the opened cell as an empty frame. The cell and the
  landing take their height from `dockFootHeightOf`, so they match in every frame. The pointer chip
  says "Under the whole page" (`dockStatusOf`). The region opens in 120 ms (`duration-quick`) and
  the cells slide to make room. With two or more cells on the
  stage the foot band is a 32 px strip at the bottom of the page, so it leaves the cells' own feet
  free; with one it stays at 30 percent of the page. With two or more cells the foot also draws a
  quiet bar as long as the stage (`dockFootBarOf`), and the cells' own foot bars are shorter: the
  length tells the whole page from one cell (stage targets for a Terminal or Browser,
  `dockStageZonesOf`, are in [session-rail.md](./session-rail.md)). The region height
  is saved on the grid (`bottom.height`, kept per window, a drag of its handle writes it through
  `resizeDockBottom`, a double click resets it to 280px, the floor is 120px and the page keeps at
  least 240px). A tool in the region renders even when no column is open: the shell mounts the dock
  host for bottom cells (`useShellRight`), and a dock with only bottom cells opens no side panel
  (`useDockFrame`). A tool dragged from the foot to an empty dock lands beside the page. ⌘K lists
  `Move {tool} to the left`, `right`, `top` and `bottom` for each open tool, the current place left out
  (`dockPanelEntries`). The menu, ⌘K and a drop all run `moveDockOrStage`.
- **The tool buttons as a source.** Each button of the footer bar drags into the dock through the same intake
  (`useRailToolDrag` on `SessionToolButton`, `isOpen: false` so an open tool gets every zone, the foot
  included). The drop runs `dropRailTool`: a closed tool opens as a click would, then
  `moveDockOrStage` places it, on the stage too; nothing happens once the window left the session the drag started in.
  A click under the 4px threshold stays a click. `dropRailTool.test.ts` and `railDrag.test.tsx`
  cover it, with the `dock-chrome-bottom-terminal` scene.
- **Cards as a source.** A branch row on the Overview drags into the grid like a tab (`useDetailSource` from `@goodboy/ui`,
  `DockIntakeHost` in `DrawerColumn`). The key is not in the layout yet, so every zone and the foot
  zones run with `isIncoming` and `dockIncomingMove` builds the layout: no swap, a tab joins the cell
  without removing anything, the foot takes one new cell. A tool that is already open becomes one
  synthetic zone over its pane and a drop flashes it (`data-dock-flash`) with no second copy. Drop
  runs `openDockTool`: one committed grid write with the opened slot, and one silent undo. The
  pull request tool (`pull-request`) is one panel per kind like the others, keyed by
  its `mountId`; its tab reads `#number` from `pullRequestTabOf`, with the full title as the tab's
  accessible name and tooltip, and **Files** swaps the body for
  `FileDiffDrawer` with a `back` control. The keyboard lifts a card too: `Alt+Enter` on the tile
  (`DETAIL_LIFT_SHORTCUT`), then the same arrows, Enter and Escape as a panel, with the same
  announcements; `dockIntakeDrag.test.tsx` covers it. A branch without a pull request opens the same panel
  as its changes (files and diff, with the read error and a retry); the Terminal stays in the card
  menu. Run cards are not sources. `dockIncomingMove.test.ts`,
  `dockIntakeDrag.test.tsx`, `openDockTool.test.ts`, the `dock-card-pull-request` scene and
  `dock-card-drop.test.tsx` cover it.
- **Lifting with the keyboard.** Tab reaches a head (`Move {title}`, a focusable group). Enter or
  Space lifts the cell, or the shown tab of a folded cell; Shift Enter on a tab segment lifts
  that tool alone (`DockDragSource.onLift`, `useDockDrag.lift`). The preview shows as in a pointer
  drag, the arrows walk the targets in screen order (`dockZoneStepOf`), one per distinct result (`dockDistinctZonesOf`), and the position read aloud counts that same list, Enter drops on the chosen
  target and chooses nothing before one is chosen, Esc cancels (`registerEscapeLayer`), and so
  does the focus leaving the grid. A polite live region says the lift, each target with its place
  in the list, the drop and the cancel, all in the one `data-drop-live` region. A panel that closes
  during a drag ends the drag with "{title} closed, move cancelled." in the same region.
  After a drop the focus goes to the head of the moved panel (`focusPanelHead`, through
  `DockGridMove.isKeyboard`). The head of a maximized panel is focusable too, and a lift says
  "Restore to move this panel" and lifts nothing (`DOCK_RESTORE_SOURCE`, `isKeyboardOnly`).
  A tool staged between the sessions lifts the same way and drops back on the dock or a foot.
- **From the palette**, ⌘K lists `Move Terminal panel…` per tool when two or more
  are open (`dockPanelEntries`), with only the moves that never leave the page worse
  (`dockMovesOf`, asking the mounted grid's `canDrop` through `dockFitProbe`: no new
  float, no new fold, no detail newly over the page). `Reset panel layout` is always in ⌘K
  (`resetLayoutEntry`) and in View (`menu.resetPanels`). Both run `resetShellLayout`,
  which also shows the sidebar and then resets the grid to `gridAtRest`.

## The dock saved on the window

The window owns the whole dock: which tools are open, where they sit and how wide they are. The
grid stays open from Home to the Board to a session and back, and no place opens, closes or moves a
tool. The dock (columns, each tool column's width, the height of two stacked panels in an optional
`splits` field, the tab choice, the bottom region, the tools placed among the sessions, the focus) is
saved as one value under the key `shell.dock` in `workspace_values`, one per workspace, so two windows
of two workspaces never share a shape. The value is the same version 3 text the session row held, so
`storedDockGridOf` and `parseStoredDockGrid` read and write it. A build before 0.65.0 keeps reading
the old `session_dock_grids` rows, which stay in place untouched ([versioning.md](../versioning.md#retired-state)).

- `useWindowDockGrid` (started by `useWindowLayout`) runs `watchWindowDockGrid`, keyed on
  `currentWorkspaceId`. A change of session, of place or of cell reads and writes nothing.
- **Launch** reads the value (`recallDockGrid`) and shows it whole
  (`appliedDockGrid`): every saved tool opens in its saved place, including a tool placed among the
  sessions and a Terminal under the page. A panel of a session that no longer exists drops out
  (`slotWithGrid`). The focus of the window stays; the saved focus is not applied. A Terminal whose tab
  is gone closes itself (`TerminalDrawer`) and the next save leaves it out.
- **A workspace switch** clears the grid with the rest of the workspace state and reads the value of the
  new workspace once its sessions are loaded (`dockWorkspaceOf`). Until then the window owns no dock, so
  the cleared grid is never saved over the one you left. Loading the same workspace again keeps the grid;
  a read that answers after the switch, or after the user opened or closed a tool, is
  dropped (`dockGridRecalls`).
- **A change** waits 300ms, then `rememberDockGrid` writes it under the workspace it was made on;
  leaving the workspace writes the waiting change at once, still on it.
- A column handle writes the width on the grid (`resizeDockColumn`), not the old
  shared `goodboy:*-drawer-width:v1` keys, which stopped seeding a column in 0.42.0
  ([versioning.md](../versioning.md#retired-state)). A double click writes the tier
  default, and a column with no saved width starts there. A detail keeps its width
  per kind, so a drag on Ask never moves a Terminal.
- **No face is saved.** The value has no `face` and no `detail`: one an older build wrote with them
  reads as a plain layout, and the next save leaves them out.

| Write or read   | What happens                                                                                                                                        |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Target          | The workspace of the window, read when the change was made.                                                                                         |
| State change    | The live grid moves at once for an edit; a move or a reset changes it only when the write lands.                                                    |
| Failed save     | The value keeps the grid before it, and `reportError` shows the error on the workspace.                                                             |
| Retry           | The next change writes the whole grid again.                                                                                                        |
| Undo            | ⌘Z after a move writes the earlier layout back and changes nothing once the grid moved again (`moveDockPanel`); Esc during a drag changes nothing.  |
| Late read       | A value that answers after the window left the workspace, or after the user opened or closed a tool, is dropped (`dockGridRecalls`).                |
| Order           | The writes and the read of one workspace queue in call order (`dockGridWrites`).                                                                    |
| Second window   | The last write wins. A window taking focus writes its waiting change, then rereads the value, so it shows the newer grid and never one panel twice. |
| Deleted session | No value names a session. A tool of a session that no longer exists drops out on the next read.                                                     |

## Opening under the page

A Terminal or a Browser that would cover the page opens under it instead. `slotAfterOpen` asks
`gridAfterOpenUnderPage` for the grid. It lays the tool out as `gridAfterOpen` does, asks the dock
whether that layout floats over the page (`dockFloatProbe`, published by `useDockGrid` from the same
solver the frame draws with), and when it does moves the tool to the bottom region. At 1000 px of main
area a Terminal lands under the page; from 1104 px (the page reserve plus the tool minimum) it opens
beside. The other tools stack in one column and never cover, so the rule is not asked for
them. A dock that is not measured yet, or a bottom region that refuses the tool, keeps the column.
Only an open adds the rule: a tool that is already open stays where it is when the window gets smaller.

### Move and reset

A move and a reset write the row first and change the grid only after the write
lands (`moveDockPanel`, `resetDockGrid`, through `committedDockGrid` and
`commitAfterConfirm`).

- Each names its workspace and holds a latest-only claim (`dockGridMoves`) that a newer
  move and a workspace switch (`watchWindowDockGrid`) cancel, so a late move changes
  nothing, nor one whose panel already left. A change of session does not cancel it.
- A failed write leaves the panels and `reportError` says `Couldn't move the panel`
  or `Couldn't reset the panel layout`.
- A reset leaves one session on the page (`clearShellStage`), puts every tool back where it opens and
  drops the saved widths and heights; its toast `Panel layout reset` has one Undo, which writes the
  earlier stage and the earlier grid back and changes nothing once the panels moved again.
- On the Board the dock is the same as in a session, and a move there is saved under the workspace too.

`watchWindowDockGrid.test.ts`, `windowDockReload.sqlite.test.ts`, `gridAfterOpenUnderPage.test.ts`,
`storedDockGrid.test.ts` and `restore-previous-build.test.ts` cover each row.

### Layout motion

Open, close, Maximize, Restore, Undo, Open beside, Close pane, a narrow window opening a tool
under the page and a gutter undone all move the same way, and the way is the one of a drop: every
frame whose box changed starts at its old box and eases to the new one in `--duration-base` with
`--ease-enter`, while the bodies (`data-pane-body`) are held at their final size, so a Terminal
sees one size change and none during the motion (`useLayoutMotion`, `playLayoutMotion`). The
aside (`dockLayoutFramesOf`) and the foot grow by width and height, so the page follows them; dock
panes, bottom cells and stage cells (`stageLayoutFramesOf`) travel by transform. A new motion
starts from where the frames are now. A drop plays nothing: `splitDragMove.land` keeps the frames held for
one frame (`data-split-drag="land"`), so the committed layout is measured and painted once, a dock emptied
by the drop leaves without its exit, and a Terminal is not resized while it travels. A frame has one holder at a time
(`dropRoomRest`), and the one that takes it over keeps the place it had at rest. The column has no CSS width transition and the foot has
no height transition. Reduced motion plays nothing and holds nothing, and a handle drag or a
pane drag plays nothing (the drag owns the frames). A size written by a handle is not a change
of layout and plays nothing.
