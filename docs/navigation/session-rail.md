# The session page tabs, head and back button

> **Read this when** you change a session's page tabs, its head and title row, its back button, Esc inside a session, or how the user moves between sessions. **Not for** linked tasks and Rebase all ([linked-tasks-and-rebase-all.md](linked-tasks-and-rebase-all.md)), the tools in the footer bar ([session-tools.md](session-tools.md)) or what each tab shows ([lens-surfaces.md](lens-surfaces.md)).

## Session page tabs

There is no session column. The Pinned and Sessions sections of the sidebar list the
sessions, the open one lit; a row opens its session on Overview.

The session's pages are page tabs under the session title (`SessionPageTabs`, on
`PageTabs`): Overview, Runs, Artifacts and Context, on every session,
with or without a branch, from one list (`pagesOf` in
`features/session/pageRegistry.ts`).

- **No Changes tab.** Changes belong to a branch, so they open on the Branch page
  Changes tab ([addresses.md](addresses.md#aliases-live-in-canonicallocation)); a
  branchless session's `files` place shows its file versions as a detail.
- **No face switch.** A tool from the footer bar opens in the dock beside the page
  ([surfaces.md](surfaces.md#the-tools-open-in-the-dock)).
- **The tab is the stored place.** The selected tab is read from the open lens
  (`currentSignOf` over `useSessionPageLens`), so a reload restores it. A lens the
  tabs do not own (an integration list) selects no tab; a place that no longer
  exists opens Overview. A tab press opens its lens (`openSessionPage`) and writes
  nothing else.
- **Context** is `ContextTab`: goal, decisions, summary and explanations
  (`ContextDrawer` in page mode). `openContextDrawer` navigates to the tab and
  keeps the section, view and highlight in the place's rows (`context.section`,
  `context.view`, `context.highlight`); it opens no drawer.
- **A pull request page shows its own tab row** under its title
  ([branch-page.md](branch-page.md)). Never two tab rows.
- **No fold, no width.** `SessionFrame` keeps its drawer inset only. The tools are in
  the footer bar, the same on every page ([session-tools.md](session-tools.md)).
- A studio over the session covers the page; the sidebar lights its row.

### Counts and the current sign

- Counts sit on Runs and Artifacts in one right-aligned slot as wide as
  its content: the total in tabular gray (`countSlotText`) at rest; the running
  count beside the 6px info dot while something runs; the warning dot first with
  its own count for a run that waits on you or failed. There is no Questions tab: an open question is a row of Needs
  you on the Overview, and the answered ones are a section of the Activity.
- Every number comes from `pageSlotOf` over `usePageCountFacts` (its count word
  from `pageCountWordOf`, `features/session/pageCountWord.ts`), so the label, the
  count and the dot never differ between tabs and tooltips. A tooltip holds the
  label, the count word ("1 running") and the shortcut.
- The Runs count is `sessionRunCountsOf` over the `sessionRunsOf` rows the page
  lists, pinned to the Now card by `sessionRunsOf.test.ts`; the Artifacts count is
  `liveArtifactCountOf`, pinned to the page's All tab. A list page repeats no count
  under its title.
- `currentSignOf` (`SessionPageTabs/currentSign.ts`) returns a page id, `session`
  or `remembered`. A page with an entry takes `bg-selected` and
  `aria-current="page"`; on the Branch page the worktree row of the shown mount
  (`useBranchIdentity`) takes it instead.

## The session head

`SessionFrame` hands `SessionHead` (`app/components/SessionHead`) to
`SessionWorkspace` through `SessionHeadContext`, which draws it once above every
page and overlay: the title row, then the tab strip, whose rule spans the column.

- Every tab shows the same head at the same top; no tab draws a title of its own,
  and a kept page intro sits under the tabs in the muted role (the Runs lede).
- Pages sit under the head (`UnderTrailContext`), so their header adds no top
  inset and an empty one draws nothing.
- The session title is the h1 on a tab. On a detail, whose own title row holds
  the h1, there is no session title. On the Overview a
  click on it renames the session; on another tab the click opens the
  Overview. F2 renames it on both, and there is no double click
  (`OverviewTitle`). A page below a tab does not draw it.
- A detail page is drawn by `SessionPageHead` (`SessionHead/SessionPageHead`) on
  the 960 column: the back button on its own row, then one `page` slot
  (`data-session-head-page`) under it.
  The Lead page, the agent pages and the branch, diff, review, pull request and
  artifact pages fill that slot with `PageHeadFill`: title on one line, actions at
  the right, one details line, then the page's own tabs. On a Lead or an agent the
  details line starts with the state. `SessionHead` has one detail mode, so no page draws a second head in
  its body. A page with no head frame (a mock scene) keeps its own `PaneShell`
  header; `useIsHeadFramed` picks which. The slot is null on a hidden kept page
  (`HeadSlotsGate`), so a kept page never draws a head.
- The head never reacts to scroll: it keeps its open layout while the page under it
  scrolls, and nothing in it animates its height or moves its parts.

### The title row

- The session title (`SessionOverviewPane/OverviewTitle`), then **New**, More
  session actions and Close. Under it one details line (`OverviewFacts`): the key of
  the ticket, the spend, the agent time. It holds its height with nothing to say, so
  the tabs never move. New and Close are icons with a tooltip on every tab.
- **New** (`OverviewActions`, named "New in this session") is a menu from the
  `newForm` kind whose pick opens its form in the New drawer.
- **More session actions** (`⋯` over the `session` kind,
  `SessionActions/SessionLevelActions`) lists the one session menu (see
  [context-menus.md](./context-menus.md), The session menu): **Rename**, **Pin
  session** or **Unpin session**, **Archive** and **Delete**. **Ask about this
  session** (⌘L) and **Refresh session** (⌘R) run from the keys and ⌘K. Each runs through the head's
  `useActionControls`, so a failure keeps the old state and shows under the row
  with Retry. An archived session shows Restore, which never asks, and **Delete**.
- **Archive** lives only in More session actions, with the same guards. The head
  draws no Archive button.
- A page below a tab draws no New and no More session
  actions, so it shows one `⋯`, the menu of what it shows; no page header carries a second
  session `⋯` (`scene-primaries.test.tsx`). `PaneActionsContext` stays for a page
  that lends its action to a nested header (the issue detail's back word).
- ⌘L (`ask.open`) is bound once per visible session (`useAskOpenShortcut` in
  `SessionWorkspace`), not by the button.
- The limit, the asks state and Stop running live on the run status line, the
  agent's Limit chip, the board card's right click menu and the palette.

### Archive and Delete ask

The archive verb carries a confirm only while agents run
(`archiveConfirmOf`, "Stop 2 agents and archive?", from `runningAgentCountOf`): archive
stops them first and keeps what they wrote. With none running it archives at once. The `⋯`, the board card's right click menu, the palette and ⌘⇧A ask the
same way: `SessionArchiveBridge` anchors the ⌘⇧A confirm at the window corner, the
`⋯` anchors it to itself (`ArmedActionPopover`), and Undo on the toast restores.
An agent that does not stop keeps the session where it was (`archiveTask`).
Delete asks with the registry's delete confirm ("Delete session?"), stops the Lead and
the live agents first (`deleteTask`,
[auto/stops.md](../auto/stops.md#deleting-the-session)), and works only on an archived
or an empty session. ⌘⇧⌫ on any other says "Archive it first", with Archive.

### Rename in place

A rename request (`session-header`, from the palette, the board card's menu or the
shortcut) edits the Overview title in place while that Overview is open, else the
board card (`CardRenameField`). A click on the title while its Overview is open,
or Enter or F2 on the focused title on any tab, does the same; an archived session's title stays read only.

1. Both edit in `shared/components/TitleField`: on the Overview across the title
   row in the h1 role with a quiet underline, the linked key outside the field and
   written back before the name; on the board card in the compact density.
2. The field opens with the whole name selected, so typing replaces it.
3. A `LimitRing` fills toward 120 characters (`SESSION_TITLE_MAX_LENGTH` in
   `@goodboy/types`, the one number the store clamp, the field, the goal card and
   the issue brief prompt read), labelled `84 of 120 characters`, warning from
   90%. A longer draft is blocked before any write (`useInlineRename`).
4. Enter saves, Escape cancels, and focus returns to the title.
5. The write goes to the database first and the title changes only once it lands
   (`renameTask`), pending meanwhile. A failure keeps the old title and shows the
   error with Retry beside the open field; a refused name (empty, too long) shows
   the reason with no Retry (`canRetry`).

A title Goodboy wrote reads "Named by Goodboy" on the session hover card.

### The session limit

**Limit** and **Raise limit** on a paused run open the session spend popover from
the edit host in `SessionFrame` (`SessionCostChip` with `placement="editHost"`,
`requestSessionSpendLimitEdit`, `sessionSpendLines`). **Limit** on another
session's board card opens that session and holds the request by its id until its
edit host mounts and takes it once (`openSessionSpendLimitEdit`,
`pendingSpendEdit`); going anywhere else first drops it. An agent page's **Limit**
chip edits the same limit.

## The back button

On any place that is not a tab (`isTabView`: the Overview, Runs, Artifacts,
Context), the head starts with one back button (`BackButton` in `@goodboy/ui`,
drawn by its `PageHead` alone, which `SessionPageHead` fills), on a row of its own above the page's title.
No button sits left of the title, and a tab has no back button.

- **The word is the page the click lands on.** Both come from `backOf`: the page
  shown just before when it is in this session, else the parent
  ([addresses.md](addresses.md#back-in-a-session)). It is one word for the kind of
  page, never a title: Overview, Runs, Artifacts, Context, Lead, an agent's short
  name, Branch, Changes, Artifact (`pageWordOf`). The button reads "Back to" and that word.
- **Not known yet is not a word.** Until the agents of the session are read, a cold
  agent page draws the arrow with a skeleton and the button is off.
- The head reads the place of its own session (`sessionLocationOf`), so a split
  pane that has lost the focus keeps its page head and its word.
- `SessionPageHead` draws no session name, no New and no More session actions. In a
  split the row of the back button ends with Restore, while a session is maximized, and Close. Out of a
  split a page has no Close: ⌘W goes up to the parent, then to Home.
- The page hands its own title, quiet line and menu to that head (`PageHeadFill`, or
  `PageTitle` from a `PaneShell`), so no page below a tab draws a second title.
- Pages inside a studio wear the same head
  ([studios.md](studios.md#a-page-inside-a-studio)).

### The name of a place

`placeTitleOf` is the one name a place has, read by the history arrows.

- An agent not loaded yet, as after a deep link, has no name
  (`isLoading`). The history menu names that place by its session.
- A run is named by its title, else its workflow's name, else `Run`. An Auto run
  and every agent under it use `autoRunTitleOf` (`features/session`: the first line
  of the ask, else of the run's first message, else `Lead`, never `Auto`).
- An agent Auto started that keeps its role name reads `{Role} · {short task}`
  (`agentTaskLabelOf`: the role noun and the first sentence through
  `taskTitleOf`, never the raw prompt), middle cut, the brief one click away.
- A resolver is named by its verb: `Resolve: index.ts comment` for the maintainer's
  own comment, `Resolve: Mara Quint on index.ts` for another reviewer, `Resolve: 3
review comments` for a group (`agentDisplayName`).
- Selecting an agent leaves the active lens where it was.
- The top bar arrows walk the history of the window: `Back: {place}` and `Forward:
{place}`, the session title on a second line and `Hold to show history` on a
  third; a hold or right click opens the History menu. Tests take
  `[data-nav-arrow="back"]`.

## Esc is one ladder

Esc in a session is one ladder (`escapeLadder`, the base escape layer of
`SessionWorkspace`). ⌘W walks the same steps, but its last one goes to the parent
(`up`), not to the page before:

1. A popover, a menu or a confirm takes Esc first.
2. In a field with text, Esc leaves the field and keeps the text. While an agent
   runs, the composer's Esc arms Stop first.
3. An open drawer closes: the top of the slot, then the drawer from the chip
   ([surfaces.md](surfaces.md#closing-the-top-of-the-slot)). Esc never changes
   the page.
4. A page below a tab does what its back button does (`backOf`).
5. On a tab Esc does nothing.

No page registers its own Esc to leave, except the artifact run page, which has no
address yet.

### Keys that stay on the lists

- ⌘⌥W opens Runs, which is the newest Lead of the session
  ([workflows/runs-list.md](../workflows/runs-list.md)); on a run, a step or an
  agent it lands there too. ⌘↑ is the key that leaves.
- ⌘⌥A (`session.spawned`, Running agents), also a palette row, opens the same
  place.
- ⌘⌥P does the same for Artifacts (`OBJECT_PAGE_LENSES` in `useAppShortcuts`). A
  studio or drawer over the list, and a generating artifact page
  (`focusedRunAgentId`, cleared by the key), count as below it. ⌘⌥L is free.
- Runs stays selected while any run, agent or Auto conversation is in the centre.
  An Auto row opens that conversation and no tool.

### A gone object says so

A deleted or moved run, agent, artifact or plan part shows one empty state, "This
run is no longer in this session" (`GoneObject`), with Back on a page; a drawer
waits for its collection to load first. A run still in the session whose steps did
not load says "Couldn't load this run" with Retry and Back (an `ErrorStrip`), never that it is gone.

## Moving between sessions

### A Sessions row

One line: the readable title, then one `StatusMark` at the right end (`PinnedSessionRow`,
the same row in Pinned and in Sessions).

- A linked task's key leads when the goal starts with `[KEY]` in the sidebar row,
  the switcher row and the hover card title: `sessionRowTitle` strips and returns
  it, and the row draws it in muted mono before the title, in its tooltip and its
  accessible name too; the board card keeps its chip.
- The mark says the state by meaning (`sessionMarkOf`, from `useSessionRowFacts`).
  Under needs you it is the winning reason's mark from the one reason table: the
  question glyph, the approval hand, the amber alert, the green check of an
  approved pull request, and the red failed glyph only for an agent error, a
  stopped run, a failed push or failing checks. Running is the ring, done the
  merged check; in review, building and archived draw nothing, and the title takes the
  room. Colour is never the only sign.

### The hover card

After a 500ms rest on a Board card, or keyboard focus for as long, the hover card
opens beside it with facts only: the full title; the stage word with its reason
when it adds a fact (under needs you, the winning reason, then each other on its
own line); the run progress (`Implement · 3 of 5`, from the steps that started);
the pull request with its checks (the state word only for Draft, Merged or
Closed); the linked task chips, one chip per project, the agent count, the spend
and the age.

- The card's signal opens what needs you (`attentionPlace`), and its **unread
  reply** button the latest agent with an unread reply (`openUnreadReply`).
- Moving to another card swaps it at once. Esc, a click outside, leaving the row
  and opening a page close it; the pointer may move onto it. Only a keyboard move
  of focus opens it, and the board never brings back a card open when it was
  hidden.
- The sidebar row, the hover card and the board card all read
  `useSessionSummary`, so they use the same words.

### Walking and switching

- `⌘⇧[` and `⌘⇧]` walk one order kept in the data (`sessionOrderOf`, read by
  `useSessionOrder`): pinned sessions in pin order, then sessions that need you
  (longest waiting first), then running, in review and open by last activity.
  Done and archived stay out unless pinned. The order covers the whole workspace,
  whatever the filter or sort.
- `⌃Tab` lists the pinned sessions (up to eight) and then the recent ones in
  last-opened order; a pinned session is listed once. The first press lands on the
  previous session. `Tab` and `⇧Tab` move while `⌃` is held, releasing opens and Esc
  cancels; a quick tap flips to the previous session without drawing the list.
- `⌥⌘↓` lands on the next session that needs you, in the board's order, on its
  `attentionPlace`.
- A focused terminal and an open dialog keep these keys.
- Any move into a session starts a fresh history entry. A branch row opens
  the tab of what it says ([branch-page.md](branch-page.md#sections-and-landing)).

### Pins

**Pin session** and **Unpin session** are session actions on a live session (the
board card's menu, `⌘K`, every session menu).

- Pinned sessions form the **Pinned** section at the top of the sidebar and the
  **Pinned** group of the
  switcher, oldest pin first. The pin also shows in the Overview title row and as
  a "Pinned" fact on the hover card.
- Archiving hides a pinned session but keeps its pin, so Restore and Undo bring it
  back under Pinned.
- Pins live per workspace in `workspace_values` (key `sessions.pinned`, a JSON list
  of `{ id, at }`), written by compare and swap with one retry so two windows never
  drop each other's pin, read on workspace open and window focus, and pruned of
  deleted sessions on read (`store/slices/session-pins`).
- **Pin by drag.** A sidebar row (`PinnedSessionRow`, pinned or open) drags onto **Pinned** to pin
  at that place, inside it to reorder, and onto the **Sessions** section to unpin. The lists draw the
  order the drop will give (`pinPreviewOf`), so the row itself is the slot and nothing moves after
  the drop. The copy at the pointer is `RowLift` and the slide is `rowsMakeRoom`, both from
  `@goodboy/ui/row-drag`. The target reads the middle of the lifted row (`pinTargetAt`), never a
  rect that the preview moves, and it stays empty for the first half row so a slip pins nothing.
  `pinDragStore` changes only when the target changes; the pointer lives in `pinDrag.point`, so a
  move renders nothing (`features/workspace/pinDrag/`). The place is named by the pin it lands before (`beforeId`, `null`
  for the end), never by an index, so a second window that pinned something else keeps its pin
  (`placePin`, `dragSessionPin` in `store/slices/session-pins`, one compare and swap with one retry).
  A drop that changes nothing, such as a pin dropped on its own place, writes nothing and offers no
  Undo; one that changes the list is undone with ⌘Z only if the list is still as the drop left it.
  A failed write reports "Couldn't move the pinned session" (or "Couldn't unpin the session") and the
  row stays where it was. While **Pinned** has no pin, the section shows an empty drop place during
  the drag only.
- While the pointer is inside `[data-shell-rail]` the sidebar wins. `PinDropGhost` owns the one
  `usePaneDrag` of the sidebar, because the dragged row unmounts when it changes list. Its `start`
  gets `isYielded` (`pinDrag.isInSidebar`), so the stage ghost is hidden and a release there never
  opens beside; outside the sidebar the pane drag runs as before and the lifted row is hidden.
  `onFinish` tells the pin drag when the pane drag ends for any reason (Escape, blur, a second
  pointer). Shift+Enter on a row lifts it (`pinDrag.lift`), the arrows and Tab choose a place
  (the unpin place last), Enter drops, Escape cancels, as in the Terminal's shell drag.
  `pinDrag.sqlite.test.tsx` covers pointers, touch and keys, and `apps/desktop/e2e/flows/sidebarDrag.spec.ts`
  checks in a browser that no name is covered on the way.

### Several sessions on one screen

The main area can hold up to four sessions and two tools, laid out as a tree of cells
(`packages/ui/src/pane/`: `paneTree.ts`, `paneRectsOf`, `paneGuttersOf`, `paneLimits.ts`). The tree
lives per workspace in `workspace_values` (key `shell.stage`, JSON `{ v, tree }`),
written by compare and swap with one retry and applied only after the write
succeeded (`store/slices/shellStage`). A grid starts at two cells, one of them a session
(`paneIsGridOf`): a session with a tool beside it is one. A single cell is the classic screen and
stores nothing.

A leaf is a session (`{ kind: 'leaf', id }`) or a tool (`{ kind: 'tool', key }`), a guest.
Terminal and Browser can be guests, at most two, and a guest counts in the row of three and the
column of two but not in the four sessions; it needs 320 px by 200 px at least. The tree saves as
`v: 2` only while it holds a guest (`serializeShellStage`), else `v: 1` as before, so a build that
reads only `v: 1` sees no stage while a guest is there and keeps every session open. The dock grid
owns which tools are open and where each one sits: the dock columns, the foot (`bottom`) or the
stage (`stage` on `drawerGrid`); the tree only owns where a guest sits. With one session in the tree, the leaf is whatever session is open (`stageTreeWithSolo`): opening another one
keeps the tool where it is and adds no undo, and archiving the last one keeps the leaf for the next
(`stageTreeWithoutGone`). A guest whose tool is not
placed on the stage by the grid in view is not drawn (`selectStageViewTree`) and never opens the
tool. A tool that is closed here takes no room: every change of the layout starts from the tree without it
(`stageTreeWithoutClosed`), so its place is kept only until the next change, and Undo of that change brings it
back. Closing a session opens the next session, never a tool (`closeStageSession`). Moving a tool to or from the stage writes the tree first, then the grid, and writes the
tree back as it was when the grid write fails; one Undo reverts both (`placeToolOnStage`,
`returnToolFromStage`, `createStageToolMove`). `StageSurfaces` draws a guest as a sibling in the
same flat list (`StageToolCell`, the dock cell inside `DockCellContext`, like the foot), so it
stays mounted while it moves and resizes. When the stage closes or loses the guest, the key
leaves `stage` and the tool goes back to the dock (`createGuestRelease`, `gridWithTreeGuests`), also when a tool
placed beside a page replaces the grid that waited. Undo of the close that
released it puts the tool back on the stage with the tree, and a guest dropped on a dock target
returns and takes its place in one grid write, so one Undo restores both (`returnToolFromStage`).

A Terminal or Browser dragged from the dock, the foot or its button at the foot of the window gets these
targets on the stage (`stageGuestSpotsOf`):

- The left and the top of the whole page (`stageRootSpotsOf`, anchor `PANE_ROOT_ID`). With one session and
  nothing else these are the only two, as wide as a cell's own bands, and the chip names the session. With
  more cells they are strips of 32 px that win over everything under them.
- The gap between two cells, and the head and the foot of one cell, a bar as long as that cell.

The right edge of the page stays the dock column and its foot stays the dock's foot, so no place has two
marks. The targets use the same marks as a session drag (`paneMarksOf` fed by `stageToolTreeOf`, the
function the drop runs), so a bar is drawn only if the drop commits that landing
(`every-guest-target-commits.test.tsx`, `apps/desktop/e2e/flows/gridDrag.spec.ts`). Room is judged as the page will be once the
tool has left the dock or the foot (`stageToolRoomOf`). The chip says the result: "Left of Ledger core",
"Over the whole page", "Between Ledger core and Notify relay".

Armed, the lifted tool travels to its place at full opacity, the page takes the width and the height it will
have, and the cells take their rects (`dockStageGhostOf`). The measured size of the stage is held until the
drop (`usePaneSize`).

A guest has the head of a dock panel, a drag grip (`useStageGuestDrag`, an intake of the dock) and the
focus ring (`selectStagedFocus`), one at a time with the sessions and the dock, so ⌘⇧W closes it and ⌘⇧↵ maximizes it over the page. Dropping it on a dock
target returns it and places it in one grid write (`returnToolFromStage`).

Every session surface is a sibling in one flat list keyed by session id
(`StageSurfaces`), placed by the rectangle `paneRectsOf` gives it, with the
separators as siblings (`paneGuttersOf`). The classic screen, several cells,
maximize and a kept-alive session that is hidden use the same list, so opening
beside, stacking, swapping, resizing, maximizing, closing and Undo never remount
a surface: transcript scroll and composer focus stay. A test counts mounts
through all of them (`StageSurfaces/index.test.tsx`).

With two cells or more each cell is its own sheet (`bg-sheet`, rounded, framed)
and the page sheet around them steps aside, so the gap between cells shows the
shell, glass included. `StageSurfaces` sets `data-stage-cells` and `AppShell`
drops the outer sheet's fill, frame and shadow while it is inside. A single
session keeps the page sheet (`AppShell.test.tsx`, `StageSurfaces/index.test.tsx`).

- Sizes: a cell keeps its saved share while every cell has its minimum; when room is short the
  wider ones give it up first (`paneSharesOf`), nothing saved. A new cell shares evenly until you change a
  size by hand, then it takes half of its neighbour only (`paneWeightsWithShare`). A divider stops at the
  minimum of each side, and a double click evens the pair.
- Limits: 400 px wide and 320 px high at least per cell, three in a row, two in a
  column, four sessions in all, and two guests on top. A drop that breaks a limit is not offered.
- Room: when the saved tree does not fit the measured room, a sidebar, a dock column or a
  smaller window having taken it, `StageSurfaces` shows the focused cell alone under a strip that
  names every cell (`StageStrip`) and keeps
  the tree as it is (`paneIsCrushedOf`, `useStageIsCrushed`). Nothing is written and no session remounts. The cells come back once the room is 24 px past
  the minimum, so a drag never flickers between the two.
- Focus is `currentSessionId`: the session in use is the leaf with that id, also while a tool of the grid has
  the keyboard. With two sessions or more the titles of the others are muted (`data-pane-quiet`). Tools
  (`RAIL_TOOLS`) stay global edges and follow it, except a
  Terminal or Browser placed among the sessions as a guest.
- Ways to open a session beside: drag a sidebar row, a Board card or a list row onto
  a cell; **Open
  beside** in the palette (`⌥↵`) and in every session menu; Option-click on a
  sidebar row. **Move** (Left, Right, Top, Bottom, only the ones that work) is in the session menu while it shares the
  page; ⌘K also has each move, **Maximize** and **Close pane**.
- A drag shows only targets that commit. Each cell has five zones: four edge
  bands (a quarter of the cell, 56 to 160 px) that split it, and the middle. The
  gap between two cells is one target for both of them, a magnet of the gap plus
  20 px each side that wins over the cell zones, so the right edge of one cell and
  the left edge of the next are never two bars for one result. The middle shows a
  row from the sidebar in place of the session in that cell, with Undo, and swaps
  a cell that is already on the stage. A zone that would break a limit, or leave
  the layout as it is, is not drawn. After the pointer rests 300 ms on such a place the chip
  says why (`paneFitSentenceOf`), and it names the Terminal or the sidebar only when that one is
  open in any dock column, a workspace terminal included (`stageFitHintsOf`, read from `selectGridTool`). The chip always says the result of the armed target, in the
  session's title: "Right of {title}", "Over {title}", "Replace {title}", "Swap with {title}",
  and "Between {A} and {B}" on the gap between two cells (`stageSideNameOf`, `stageJudgementOf`). The stage and the dock share one live region
  (`DropLiveRegion`, `data-drop-live`) that says the same sentence. A session that closes during
  a drag ends the drag with "{title} closed, move cancelled." in that region.
- Only near targets are drawn: the bars of the cell under the pointer and the gaps
  within 160 px, four at most, plus the landing. When three or fewer targets are
  valid in the whole window, all of them show from the lift, and a keyboard lift
  shows all. Zones are measured at the lift and the zone under the pointer holds
  for 8 px before it changes; the middle holds only over the middle, so an edge
  band of the same cell still arms. The armed bar gives way to the landing, and the
  cells that made room go back to their exact size when the pointer leaves.
- The cells of a landing are laid at the width the page will have once the drop commits: a new cell raises the stage's minimum width, so the dock can stack a column or float over the page, and the landing reads that from the dock (`dockFrameProbe`, `shellFrameOf`, `stageLandingOf`). With no dock open the measured width stands.
- While the pointer arms a target, the stage is the next layout, not a drawing of it. The dragged cell travels to its landing at full opacity with its own border, its old place closes because the other cells take their rects (`paneRoomsOf`, now including the lifted cell), and the dock follows: its panes move to the rects the dock solves under the next tree's minimum width (`dockFollowRoomsOf`, `PaneDropTarget.pageMinWidth`, `dockFrameProbe`). The landing outline stays only for a session that has no cell yet (a sidebar row, a Board card). A move to another target waits 80 ms of intent, the same as the dock; the first target of a drag arms at once, and a keyboard step is the intent. A release takes the target under the pointer. While the pointer is in the sidebar, pin by drag owns the drag and the stage shows nothing.
- A drag ends with nothing written on Esc, a blur, a hidden window, a lost pointer capture,
  a second pointer or a release outside the window (`onDragCancel` in `usePaneDrag`). A
  resize, a closed cell or a changed stage freezes the targets again, and a dragged session
  that closed ends the drag.
- Keyboard lift: Enter or Space on the grip of a cell (`StageCellGrip`) calls
  `usePaneDrag.lift`. Every target shows as a quiet bar. Tab and ⇧Tab walk them in order, an
  arrow goes to the nearest one in that direction (`paneMarkStepOf`), and the chip sentence is
  read in the one `data-drop-live` region. Enter drops through the same `commit` as a release
  and does nothing before a target is chosen. Esc, a click, a blur or a closed cell ends it
  with no write and the focus returns to the grip. ⌘Z undoes every stage drop and says
  "The panes changed since. Undo the latest change first." when the layout moved on. ⌘K lists
  the same targets under `Move {session}…` (`stagePaneEntries`); a maximized cell asks to
  restore first. `usePaneDragKeys.test.tsx`, `paneMarkStepOf.test.ts` and
  `StageKeyMove.sqlite.test.tsx` cover it. ⌘D stays the pin of the shown tab.
- Keys: `⌘⌥←` and `⌘⌥→` focus the previous and next cell, tools included, and move the keyboard
  with it (`focusStageCell`); `⌘⇧W` and `⌘⇧↵` close and maximize the focused cell, and `⌘⇧↵` again
  restores, while the page and not a tool has the focus (`isStageFocused`), two pages with no session included.
- With two cells or more the focused cell draws the same `border-focus-ring` as a
  focused dock panel; the others keep `border-frame-edge`. One session draws none.
- Maximize, Restore, Undo, Close pane and Open beside move the cells with the same motion as
  a drop (`useLayoutMotion` in `StageSurfaces`: each cell starts at its old box, bodies held),
  and a gutter drag writes the cell boxes by style with no render per move.
- Maximize lasts while that session or page keeps the focus: any move of the focus to another
  cell clears it (`useStageMaximizeReset`), so coming back never finds it maximized by
  surprise. While it holds, the session head shows one **Restore the layout** icon
  (`StageRestoreButton`, ⌘⇧↵) and nothing else changes in the head.
- Every refused stage change says its sentence in one place, the stage notice
  (`noteStageOutcome` over `noteStageRefusal`): a close, a swap, a show here, a move, an
  open beside and a guest move all go through it. Following the focus onto a session that is
  not on the stage shows it in the cell that had the focus (`useStageFollow`): the cell is
  fixed when the click happens, so two quick clicks replace the focused cell and then the
  one it became, never a neighbour. The replaced session comes back with ⌘Z,
  silently, and it is the session in use again (`useStageUndone`). Undo of a view opened beside goes back to the
  page or the session that was there, also when it was alone (`viewBackOf`).
  A session that another window takes out of the grid stays open and alone (`shellStageApart`): the grid waits,
  and its tools go under the page (`stageTreeWaits`).
- Closing a cell does not stop the session and offers Undo for as long as its toast is
  on screen, a hover included. Undo is refused with a sentence when the panes
  changed since, so with two closes in a row the latest Undo works first. Closing
  the last cell brings Home back. An archived or deleted session closes its cell with a sentence.
- Each cell is a group named after its session and place, and the named sections inside it add that name (`useRegionName`), so two cells never repeat a landmark.
- Only the focused cell portals its tools to the header
  (`SessionFrame` `isToolsShown`) and registers session shortcuts
  (`CellShortcutContext`). The unread dot of a session on the stage is off while it
  is shown (`selectIsSessionShown`). The derived read facts (`viewedAgentIdOf`) still
  count only the focused cell as viewed, because a wider read would grow the shell
  budget `stageReadsComparedPerAgentWrite`.

### A page beside a session

The Board, Tasks, Chat, Mail, Team and Calendar can be cells too. Each is a leaf with a reserved id (`@board`,
`@inbox`, `STAGE_PLACE_IDS`), so the drag, the marks, Move, Undo and the sizes are the ones of a session. Its minimum is 464 by 320 px.

- **How it gets there**: drag its sidebar row, Option click it, or right click it and choose **Open beside**
  (`RailDoorArea`). `openViewBeside` opens any view, `openSessionBeside` is the same for a session.
- **Focus is a mark, not an address.** The focused page is `shellStageFocus` (`selectFocusedPlace`), the
  session in use stays `currentSessionId`. So Back keeps one history, and the Terminal, the Browser and Ask go on
  following the session.
- **A session you open** from a card or the sidebar goes in the cell of the session in use and the page stays
  (`useStageFollow`). In a grid without sessions it shows alone and the grid waits.
- **A page you open from the sidebar** gets the focus when it is in the grid. When it is not, it opens full, as it
  always did, and the grid waits behind it.
- **Every page but the Board is drawn by the same list when it is alone** (`StageSurfaces`, `soloPlace`), so opening
  something beside never restarts them: an open mail, a thread and a reply being written stay. What is open in a page
  that is not the address lives in `shellStageStudios`, in memory. A link to a page of the grid lands in its cell
  (`stageCellOfStudio`).
- Nothing counts as read in a cell without the focus: an open thread is marked seen only in the focused cell
  (`useTeamSeen`), and a mail only when you open it.
- `stageViewKeyOf` is what the address names: a page that can be a cell, a session or the Board. The grid shows when that key is in the tree.
  With one view and a tool, the leaf is whatever is open, so a Terminal on the left stays there on the Board.
- Putting something beside a page while another grid waits replaces that grid (`stageBaseTreeOf`); Undo brings it
  back.
- A panel of the page (a task, an event, the work of a chat) opens inside the cell. Alone, the page hands it to the
  shell (`pageDetailSlot`, `usePageDetail`), which lays it out with the dock.
- Settings opened over the grid goes back to it (`navigateToStudio` adds an entry over a cell page).
- `StagePlaceCell` draws it. Its page head ends with the arrange menu (Move, Maximize) and Close
  (`StagePlaceActions`, through `PaneActionsContext`).
- **Keys reach one cell** (`CellFocusProvider`): the shortcuts of a view, Esc and the list keys are off in every cell
  that has not the focus.

## Board model

- **A branch is a row by its stored mount id, in any state.** A merged branch and a
  removed worktree keep their rows, because a row never reads the path. Work with
  no known branch lands in one "Not on a branch" row only while an agent or Lead
  there runs, waits or failed, or a question is open, or when the session has no
  branch; otherwise `branchBoardOf` hands its spend, time and counts to the facts
  line through `settled`.
- **Groups are Needs you, In progress, Merged and Not on a branch.** They order the
  rows of the one Branches list (`branchListOf`) and draw no head. Merged shows
  the 3 newest (`MERGED_FOLD_LIMIT`) unless it is the only group.
- **Delete 2 merged branches.** The button under the list, shown while a merged branch has a
  cleanup proposal, asks, then runs
  `runAfterMergeCleanup` for each branch with `isLocalOnly` and
  `isRemovalRequired`: the folder and the local branch go, never the branch on
  origin, and a folder that refuses keeps its mount attached.
  - One toast offers Undo for all (`deleteMergedBranches`), and a second Undo
    finishes one that stopped halfway.
  - Branches that stay fold into one log row ("Couldn't delete 2 local branches",
    `reportErrors`, keyed by the delete) whose Retry runs only those and replaces
    the row with what is still left.
  - A branch deleted before its cleanup suggestion failed to clear stays in Undo,
    and its Retry only clears the suggestion.
  - A merged branch held only by a clean worktree is not protected: the worktree
    goes first, then the branch, and Undo restores it (`restoreDeletedBranch`).
    A worktree with uncommitted changes keeps the branch ("Kept nw/x: its
    worktree has uncommitted changes. Remove the worktree first."). A worktree an
    agent is running or waiting on right now keeps it too ("Kept nw/x: an agent
    still works in its folder."); a finished agent or the current mount does not
    block. Suggestions count once per mount (`uniqueByMount`).
  - The board draws no error line.
- **A row's stage comes from that branch only** (`branchFactsFor`, worded by
  `deriveSessionStage`); the session's error state and unread mark never reach a
  row.
- **Agent time counts an agent once.** `sessionAgentTimeOf` adds the time of the
  agents for the details line of the session head, whatever branches they worked on.

### The one session filter

**Filter sessions** (`StageBoard/SessionFilterPopover`, a `FilterButton`) sits in
the Board's title row with the count of filters on (`displayStateOf`). Its popover
is a labelled dialog: **Sort** (`DisplayValueRow`: Needs you first, the default,
Alphabetical, Last activity, Created), **Projects** as `Checkbox` rows
(`FilterCheckRow`, "ledger-core, 2", shown only when two or more projects have
sessions), and **Reset** while anything is off its default.

- The lanes are the status and the Archived lane is the archive, so there is no
  Status, Group or Show archived choice.
- The choices persist per workspace in browser storage
  (`goodboy:session-view:<workspace id>`, version 3), never in the database.
- The list shows all sessions, never only running ones: the project filter and the
  fold after eight rows hide nothing you did not ask for, and a session that needs
  you is never folded.

## Tests

- `SessionHead/index.test.tsx` pins one head at the same top on every tab.
- `every-place-has-a-way-up.test.tsx` walks one place per lens and target kind and
  fails when a tab draws a back button, a detail has none or more than one, the
  click lands elsewhere than `backOf`, or a back arrow or
  chevron sits outside `BackButton`, `DrawerFrame` and the history arrows (with a
  named allowlist).
- `one-back-button-per-head.test.tsx` walks the titled pages, and
  the scene sweep holds the same on every scene (`pageHeadFaults`): one back
  button per head, no other button left of the title, a title of one line.
- `backWords.app.test.tsx` walks six real paths and reads the word and the page at each
  step back.
- `SessionPageHead/index.test.tsx` pins the same on the artifact, branch and Lead
  pages, with no New, no Close and no session name. `validate-scenes --only head-height`
  measures the head heights and the head on the content's left edge.
- `session-head.test.tsx` (the `session-head-*` scenes) keeps the head as it is while the page scrolls.
