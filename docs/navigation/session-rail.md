# The session page tabs, head and crumbs

> **Read this when** you change a session's page tabs, its head and title row, its crumbs, Esc inside a session, or how the user moves between sessions. **Not for** the Projects and Linked cards ([projects-card.md](projects-card.md)), the tools beside the page ([session-tools.md](session-tools.md)) or what each tab shows ([lens-surfaces.md](lens-surfaces.md)).

## Session page tabs

There is no session column. The places rail keeps Board current while a session is
open, and the Pinned and Sessions sections of the sidebar list the sessions; a row
opens its session on Overview.

The session's pages are page tabs under the session title (`SessionPageTabs`, on
`PageTabs`): Overview, Runs, Artifacts and Context, on every session,
with or without a branch, from one list (`pagesOf` in
`features/session/pageRegistry.ts`).

- **No Changes tab.** Changes belong to a branch, so they open on the Branch page
  Changes tab ([addresses.md](addresses.md#aliases-live-in-canonicallocation)); a
  branchless session's `files` place shows its file versions as a detail.
- **No face switch.** A tool from the right rail opens in the dock beside the page
  ([surfaces.md](surfaces.md#the-tools-open-in-the-dock)).
- **The tab is the stored place.** The selected tab is read from the open lens
  (`currentSignOf` over `useSessionPageLens`), so a reload restores it. A lens the
  tabs do not own (an integration list) selects no tab; a place that no longer
  exists opens Overview. A tab press opens its lens (`openSessionPage`) and writes
  nothing else.
- **Context** is `ContextTab`: the Projects and Linked cards (`SessionLevel`,
  through `ContextCardsContext`), then goal, decisions, summary and explanations
  (`ContextDrawer` in page mode). `openContextDrawer` navigates to the tab and
  keeps the section, view and highlight in the place's rows (`context.section`,
  `context.view`, `context.highlight`); it opens no drawer.
- **A pull request page shows its own tab row** under the crumbs
  ([branch-page.md](branch-page.md)). Never two tab rows.
- **No fold, no width.** `SessionFrame` keeps the session tools rail and its
  drawer inset only. The tools are a thin icon toolbar at the right edge, the same
  on every page ([session-tools.md](session-tools.md)).
- A studio over the session covers the page; the places rail lights that studio.

### Counts and the current sign

- Counts sit on Runs and Artifacts in one right-aligned slot as wide as
  its content: the total in tabular gray (`countSlotText`) at rest; the running
  count beside the 6px info dot while something runs; the warning dot first with
  its own count for a run that waits on you or failed (the dot of
  ). There is no Questions tab: an open question is a row of Needs
  you on the Overview, and the answered ones are a section of the Activity.
- Every number comes from `pageSlotOf` over `usePageCountFacts` (its count word
  from `pageCountWordOf`, `features/session/pageCountWord.ts`), so the label, the
  count and the dot never differ between tabs and tooltips. A tooltip holds the
  label, the count word ("1 running") and the shortcut (⌘⌥O, W, P, Q, F).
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
  the h1, the session title is not a heading. On the Overview a
  click on it renames the session; on every other page the click opens the
  Overview. F2 renames it on both, and there is no double click
  (`OverviewTitle`).
- A detail page is drawn by `SessionPageHead` (`SessionHead/SessionPageHead`) on
  the 960 column: the 24px trail (the session name, the crumbs, New and Close as
  icons), then one `page` slot (`data-session-head-page`).
  The Lead page, the agent pages and the branch, diff, review, pull request and
  artifact pages fill that slot with `PageHeadFill`: title with its state
  right after it, actions at the right, one details line, then the page's
  own tabs. `SessionHead` has one detail mode, so no page draws a second head in
  its body. A page with no head frame (a mock scene) keeps its own `PaneShell`
  header; `useIsHeadFramed` picks which. The slot is null on a hidden kept page
  (`HeadSlotsGate`), so a kept page never draws a head.
- On the Lead page and the agent pages the session name is one click to the
  Overview ([auto/chat.md](../auto/chat.md#the-page)).
- The head never reacts to scroll: it keeps its open layout while the page under it
  scrolls, and nothing in it animates its height or moves its parts.

### The title row

- The session title, the linked key in gray mono before it
  (`SessionOverviewPane/OverviewTitle`), then **New**, More session actions and
  Close. New and Close are icons with a tooltip on every session page.
- **New** (`OverviewActions`, ⌘N, named "New in this session") is a menu from the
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
- A detail page drops More session actions (`SessionHeadActions` `isDetail`), so a
  page shows one `⋯`, the menu of what it shows; no page header carries a second
  session `⋯` (`scene-primaries.test.tsx`). `PaneActionsContext` stays for a page
  that lends its action to a nested header (the issue detail's back word).
- ⌘L (`ask.open`) is bound once per visible session (`useAskOpenShortcut` in
  `SessionWorkspace`), not by the button.
- The limit, the asks state and Stop running live on the run status line, the
  agent's Limit chip, the board card's right click menu and the palette.

### Archive and Delete ask

The archive verb carries a confirm (`archiveConfirmOf`, "Archive session?", saying
how many agents still run, from `runningAgentCountOf`, and that they keep
running). The `⋯`, the board card's right click menu, the palette and ⌘⇧A ask the
same way: `SessionArchiveBridge` anchors the ⌘⇧A confirm at the window corner, the
`⋯` anchors it to itself (`ArmedActionPopover`), and Undo on the toast restores.
Delete asks with the registry's delete confirm ("Delete session?").

### Rename in place

A rename request (`session-header`, from the palette, the board card's menu or the
shortcut) edits the Overview title in place while that Overview is open, else the
board card (`CardRenameField`). A click on the title while its Overview is open,
or Enter or F2 on the focused title on any page, does the same; an archived session's title stays read only.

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

## Crumbs

On any place that is not a tab (`isTabView`: the Overview, Runs, Artifacts,
Context), the head draws a 24px trail row in place of the session title row
(`SessionCrumbs` in `SessionPageHead`).

- **The session name is the first crumb and the way back.** It is the session
  title in the meta role (`OverviewTitle` with `isTrail`, `data-session-back`) and
  opens the Overview. It carries no arrow. New and Close sit at the right of the
  trail as icons ("New in this session", "Close session"). There is no Board crumb:
  Close leaves the session, and `⌘⇧H` and the menu still open the Board. The title
  row has no back button. A tab draws no crumbs.
- `sessionCrumbsOf` returns the `crumbsOf` chain (it walks `parentPlace` from the
  open place up to the session and prepends the Overview) and stops at the parent
  when the page names itself in a title row (`isPageNamed`, the page slot is
  claimed). So the page is named once. A page with no title row of its own (the
  Activity page, a GitHub issue) keeps its name as the last crumb
  (`aria-current="page"`). One crumb per object: a branch with a file or a thread
  open is one crumb.
- Each crumb between the name and the page is a quiet `xs` button that calls
  `upTo`: a real navigation, so a reload or a deep link still goes there. It lands
  on that place as it was left, and Back returns to the page you left.
- Five crumbs or more fold (`crumbFoldOf`): the first and the last stay, the rest
  become one `…` crumb with a menu (`SessionCrumbFold`); a middle crumb is capped
  at 192px.
- Session crumbs carry no status dot and no segment menu: each is one link.
- An agent page and the Lead page draw the same trail: the name, every level
  between with the same fold, then the agent's own title row.
  `run-agent.test.tsx` opens each level of a three deep chain.

### What each place reads

Names come from `placeTitleOf`, the one name a place has, which the history arrows
read too. The chain below is what `crumbsOf` and Esc walk; the trail draws the
session name for Overview and leaves out the last part when the page has a title row.

| Place                                                     | Crumbs                                               |
| --------------------------------------------------------- | ---------------------------------------------------- |
| A main agent                                              | `Overview › Runs › {agent}`                          |
| A sub agent                                               | `Overview › Runs › {parent agent} › {agent}`         |
| A run, a run step                                         | `Overview › Runs › {run title}`, then the step names |
| An artifact                                               | `Overview › Artifacts › {artifact title}`            |
| A branch or pull request                                  | `Overview › {branch name}`                           |
| A GitHub issue, a linked task, a branchless Changes place | `Overview › {page}`                                  |

- A crumb whose agent or artifact is not loaded yet, as after a deep link, draws a
  loading placeholder (`isLoading` on the crumb, `LOADING_TITLE`), never a word such
  as Agent or Artifact. The history menu names that place by its session.
- A run is named by its title, else its workflow's name, else `Run`. An Auto run
  and every agent under it use `autoRunTitleOf` (`features/session`: the first line
  of the ask, else of the run's first message, else `Lead`, never `Auto`), also
  read by the run page crumb.
- An agent Auto started that keeps its role name reads `{Role} · {short task}`
  (`agentTaskLabelOf`: the role noun and the first sentence through
  `taskTitleOf`, never the raw prompt), middle cut, the brief one click away.
- A delegated child names its root and parent agents between the run and itself,
  and an open question it answers adds a last crumb. There is no step strip and no
  "Part of {Workflow}" line.

### Structure, not history

- A parent comes from the open object, never from where the jump came from. The
  activity feed, the palette, a notification, a chip and a restored session are
  shortcuts into a place that already has a parent; none may rewrite it.
- Selecting an agent leaves the active lens where it was. Opening a child adds its
  parent; selecting a sibling changes only the child region.
- A child hangs off the section that owns it: a step under its run under Runs, an
  ad-hoc agent under Runs, a resolver under its comment on the Branch
  (`s/{session}/review/t/{thread}/agent`).
- The history arrows are memory, not a way up: `Back: {place}` and `Forward:
{place}`, the session title on a second line and `Hold to show history` on a
  third; a hold or right click opens the History menu. Tests take
  `[data-nav-arrow="back"]`.

## Esc is one ladder

Esc in a session is one ladder (`escapeLadder`, the base escape layer of
`SessionWorkspace`, the same steps as ⌘W below its studio):

1. A popover, a menu or a confirm takes Esc first.
2. In a field with text, Esc leaves the field and keeps the text. While an agent
   runs, the composer's Esc arms Stop first.
3. An open drawer closes: the top of the slot, then the drawer from the chip
   ([surfaces.md](surfaces.md#closing-the-top-of-the-slot)). Esc never changes
   the page.
4. A page with a back row does what the row does: a step to its run, a run or an
   agent to Runs (through history when the list is below), a list page to the
   Overview.
5. On the Overview Esc does nothing.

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
- Runs stays selected while any run, agent or Auto conversation is in the centre
  An Auto row opens that conversation and no tool.

### A gone object says so

A deleted or moved run, agent, artifact or plan part shows one empty state, "This
run is no longer in this session" (`GoneObject`), with Back on a page; a drawer
waits for its collection to load first. A run still in the session whose steps did
not load says "Couldn't load this run" with Retry and Back (an `ErrorStrip`), never that it is gone.

## Moving between sessions

### A Sessions row

One line: one leading `StatusMark` and the readable title (`PinnedSessionRow`, the
same row in Pinned and in Sessions).

- A linked task's key leads when the goal starts with `[KEY]` in the sidebar row,
  the switcher row and the hover card title: `sessionRowTitle` strips and returns
  it, and the row draws it in muted mono before the title, in its tooltip and its
  accessible name too; the board card keeps its chip.
- The mark says the state by meaning (`sessionMarkOf`, from `useSessionRowFacts`).
  Under needs you it is the winning reason's mark from the one reason table: the
  question glyph, the approval hand, the amber alert, the green check of an
  approved pull request, and the red failed glyph only for an agent error, a
  stopped run, a failed push or failing checks. Running is the ring, done the
  merged check; in review, building and archived leave the box empty. Colour is
  never the only sign.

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
- Any move into a session starts a fresh history entry. A worktree row click goes
  through `switchBranchMount` to that branch's landing tab
  ([branch-page.md](branch-page.md#sections-and-landing)).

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
- **Move up** and **Move down** (`session.pinnedUp`, `session.pinnedDown`) reorder
  a pin from the card menu and `⌘K` while it can move; `movePin` swaps two
  neighbours' `at` through the same compare and swap.
- **Pin by drag.** A sidebar row (`PinnedSessionRow`, pinned or open) drags onto **Pinned** to pin
  at that place, inside it to reorder, and onto the **Sessions** section to unpin. The drop line is
  the `insert` mark of `@goodboy/ui/drop-marks`, unpinning draws the `landing` stroke over the
  section, and the chip says the result (`pinTargetsOf`, `pinMarksOf`, `PinDropGhost` in
  `features/workspace/pinDrag/`). The place is named by the pin it lands before (`beforeId`, `null`
  for the end), never by an index, so a second window that pinned something else keeps its pin
  (`placePin`, `dragSessionPin` in `store/slices/session-pins`, one compare and swap with one retry).
  A drop that changes nothing, such as a pin dropped on its own place, writes nothing and offers no
  Undo; one that changes the list is undone with ⌘Z only if the list is still as the drop left it.
  A failed write reports "Couldn't move the pinned session" (or "Couldn't unpin the session") and the
  row stays where it was. While **Pinned** has no pin, the section shows an empty drop place during
  the drag only.
- While the pointer is inside `[data-shell-rail]` the sidebar wins: the row's `usePaneDrag.start`
  gets `isYielded` (`pinDrag.isInSidebar`), so the stage ghost is hidden and a release there never
  opens beside; outside the sidebar the pane drag runs as before and the pin line is hidden.
  `onFinish` tells the pin drag when the pane drag ends for any reason (Escape, blur, a second
  pointer). Shift+Enter on a row lifts it (`pinDrag.lift`), the arrows and Tab choose a place
  (the unpin place last), Enter drops, Escape cancels, as in the Terminal's shell drag.
  `pinDrag.sqlite.test.tsx` covers both pointers and keys.

### Several sessions on one screen

The main area can hold up to four sessions, laid out as a tree of cells
(`packages/ui/src/pane/`: `paneTree.ts`, `paneRectsOf`, `paneGuttersOf`, `paneLimits.ts`). The tree
lives per workspace in `workspace_values` (key `shell.stage`, JSON `{ v, tree }`),
written by compare and swap with one retry and applied only after the write
succeeded (`store/slices/shellStage`). A single cell is the classic screen and
stores nothing.

A leaf is a session (`{ kind: 'leaf', id }`) or a tool (`{ kind: 'tool', key }`), a guest.
Terminal and Browser can be guests, at most two, and a guest counts in the row of three and the
column of two but not in the four sessions; it needs 320 px by 200 px at least. The tree saves as
`v: 2` only while it holds a guest (`serializeShellStage`), else `v: 1` as before, so a build that
reads only `v: 1` sees no stage while a guest is there and keeps every session open. The dock grid
owns which tools are open and where each one sits: the dock columns, the foot (`bottom`) or the
stage (`stage` on `drawerGrid`); the tree only owns where a guest sits. A guest whose tool is not
placed on the stage by the grid in view is not drawn (`selectStageViewTree`) and never opens the
tool. Moving a tool to or from the stage writes the tree first, then the grid, and writes the
tree back as it was when the grid write fails; one Undo reverts both (`placeToolOnStage`,
`returnToolFromStage`, `createStageToolMove`). `StageSurfaces` draws a guest as a sibling in the
same flat list (`StageToolCell`, the dock cell inside `DockCellContext`, like the foot), so it
stays mounted while it moves and resizes. When the stage closes or loses the guest, the key
leaves `stage` and the tool goes back to the dock (`createGuestRelease`). Undo of the close that
released it puts the tool back on the stage with the tree, and a guest dropped on a dock target
returns and takes its place in one grid write, so one Undo restores both (`returnToolFromStage`).

A Terminal or Browser dragged from the dock gets three kinds of target on a stage of two sessions or
more: the gap between two cells (the magnet wins), the left edge of the stage, and the foot of one
cell, a bar as long as that cell. The foot of the whole page stays the dock's foot, with a bar as
long as the stage when two sessions show, so the two feet read apart by length. The right edge of the
stage stays the dock column. The stage builds the targets with the same marks as a session drag
(`paneMarksOf` fed by `stageToolTreeOf`, the function the drop runs), so a bar is drawn only if the
drop commits that landing (`stageGuestSpotsOf`, `every-guest-target-commits.test.tsx`). The chip says
the result: "Between Ledger core and Notify relay", "Left of Ledger core", "Under Ledger core". A
target that would put the tool in a nested split instead of at the edge it names is not drawn. Armed, the cells are laid at the width the stage has once the tool has left the dock, and the dock panes move to the dock without it (`DockStageSpot.pageMinWidth`, `stagePageWidthOf`, `without` of `dockFrameProbe`). A guest dragged back to the dock lets the cells close over its place the same way (`without` of `PaneDropTarget.frames`).
A guest on the stage has a drag grip like a dock panel (`useStageGuestDrag`, an intake of the dock,
so every dock zone and every stage target shows with the same marks). Dropping it on a stage target
moves it on the stage; dropping it on a dock target first returns it (`returnToolFromStage`), then
moves it (`dropStageGuest`). If the second step fails the tool stays in the dock, where it was
returned, and the failure shows.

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

- Limits: 400 px wide and 320 px high at least per cell, three in a row, two in a
  column, four sessions in all, and two guests on top. A drop that breaks a limit is not offered.
- Room: when the saved tree does not fit the measured room, a sidebar, a dock column or a
  smaller window having taken it, `StageSurfaces` shows the focused cell alone and keeps
  the tree as it is (`paneIsCrushedOf`, `useStageIsCrushed`). Nothing is written, nothing
  says anything, no surface remounts. The cells come back once the room is 24 px past
  the minimum, so a drag never flickers between the two.
- Focus is `currentSessionId`: the focused cell is the leaf with that id. Tools
  (Terminal, Browser, Scripts, Ports, Ask) stay global edges and follow it, except a
  Terminal or Browser placed among the sessions as a guest.
- Ways to open a session beside: drag a sidebar row, a Board card or a list row onto
  a cell; **Open
  beside** in the palette (`⌥↵`) and in every session menu; Option-click on a
  sidebar row. **Move left, right, to the top, to the bottom**, **Maximize** and
  **Close pane** are session actions too.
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
- Keys: `⌘⌥←` and `⌘⌥→` focus the previous and next cell and move the keyboard
  with it; `⌘⇧W` and `⌘⇧↵` close and maximize the focused cell, and `⌘⇧↵` again
  restores, while the page and not a tool has the focus (`isStageFocused`).
- With two cells or more the focused cell draws the same `border-focus-ring` as a
  focused dock panel; the others keep `border-frame-edge`. One session draws none.
- Maximize, Restore, Undo, Close pane and Open beside move the cells with the same motion as
  a drop (`useLayoutMotion` in `StageSurfaces`: each cell starts at its old box, bodies held),
  and a gutter drag writes the cell boxes by style with no render per move.
- Maximize lasts while that session keeps the focus: any move of the focus to another
  session clears it (`useStageMaximizeReset`), so coming back never finds it maximized by
  surprise. While it holds, the session head shows one **Restore the sessions** icon
  (`SessionRestoreButton`, ⌘⇧↵) and nothing else changes in the head.
- Every refused stage change says its sentence in one place, the stage notice
  (`noteStageOutcome` over `noteStageRefusal`): a close, a swap, a show here, a move, an
  open beside and a guest move all go through it. Following the focus onto a session that is
  not on the stage shows it in the cell that had the focus (`useStageFollow`): the cell is
  fixed when the click happens, so two quick clicks replace the focused cell and then the
  one it became, never a neighbour. The replaced session comes back with ⌘Z, silently.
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

## Board model

- **A branch is a row by its stored mount id, in any state.** A merged branch and a
  removed worktree keep their rows, because a row never reads the path. Work with
  no known branch lands in one "Not on a branch" row only while an agent or Lead
  there runs, waits or failed, or a question is open, or when the session has no
  branch; otherwise `branchBoardOf` hands its spend, time and counts to the facts
  line through `settled`.
- **Groups are Needs you, In progress, Merged and Not on a branch.** They order the
  rows of each project block (`projectBlocksOf`) and draw no head. Merged shows
  the 3 newest (`MERGED_FOLD_LIMIT`) unless it is the only group.
- **Delete local branches.** The button on the first block with a merged branch
  (and Delete local branch on a merged row with a cleanup proposal) asks, then runs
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
- **Agent time is counted by id.** `sessionKpisOf` reads the board for the
  Overview facts line. A Lead on two branches is two rows and one Lead.

### The one session filter

**Filter sessions** (`StageBoard/SessionFilterPopover`, a `FilterButton`) sits in
the Board's tool row with the count of filters on (`displayStateOf`). Its popover
is a labelled dialog: **Sort** (`DisplayValueRow`: Needs you first, the default,
Alphabetical, Last activity, Created), **Projects** as `Checkbox` rows
(`FilterCheckRow`, "ledger-core, 2", shown only when two or more projects have
sessions), **Mark all as read**, and **Reset** while anything is off its default.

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
  fails when the crumbs differ from `crumbsOf` (less the page when it has a title
  row), a tab draws crumbs or a back button, a detail lacks the name crumb as its
  way back, a studio trail is drawn, or a back arrow or chevron sits outside
  `DrawerFrame` and the history arrows (with a named allowlist).
- `no-back-glyph-in-trail.test.tsx` keeps the back glyph out of the session head.
- `SessionPageHead/index.test.tsx` pins the trail (name first, no crumb equal to
  the title row, New and Close as icons). `validate-scenes --only head-height`
  measures the head heights and the head on the content's left edge.
- `session-head.test.tsx` (the `session-head-*` scenes) keeps the head as it is while the page scrolls.
