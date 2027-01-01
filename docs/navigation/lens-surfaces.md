# Lens surfaces

> **Read this when** you change a page of a session that reads one kind of thing:
> Runs, Artifacts, an issue, an agent page or the files of a project, or the rules
> all of them keep. **Not for** the Overview and its questions, see
> [overview.md](overview.md), the Branch page, see
> [branch-page.md](branch-page.md), or the head and tabs around a page, see
> [session-rail.md](session-rail.md).

## Rules every lens keeps

- **One header grid for every page.** A 24px inset, one 32px title row with the
  page's only `h1` (`text-title`) and its actions at the right, the optional meta
  line under it, and the tabs on their own row below. The title's centre is 24px
  under the pane top (48px below a back button) and its left edge is the column's
  content edge on every page, studio and sub-page. The row is fixed (`h-8`, never
  wraps, a long title truncates). The back button names the page before, the `h1`
  the object. Header blocks sit `PANE_RHYTHM.head.block` apart; `frameGeometryOf`
  (`packages/ui`) is that table.
- **A lens you leave stays alive.** `SessionWorkspace` gives the panes to one
  `PaneSwap`, keyed by surface, and keeps the last `LENS_KEEP_ALIVE_CAP` mounted, so
  scroll, filters and open threads come back. An older one loses its state.
  `useScrollMemory` (`packages/ui`) restores the scroll of the Branch page only once
  its data is loaded, never into the short skeleton. After a swap the user caused,
  focus moves to the new pane's `h1`.
- **A lens shows one level; a studio is a rail plus a detail.** Selecting a card swaps
  the list for the detail, and Back returns. No lens keeps a rail beside its detail,
  except Comments, whose open comment sits in the drawer beside the list. Finished
  groups sit behind toggles that hide at zero, so a session whose runs are all done
  never opens the last one by itself.
- **A lens is reached from a tab, the Overview or Search or run, never from a rail.**
- **A count on a row is a promise.** It counts what the destination lists, every
  surface routing there shows the same number from the same selector, and a group
  with no home at the destination gets no badge.
- **Reference beside the work opens in the right drawer.** Popover = pick one thing
  in ten seconds; drawer = reference next to the work; page = the work. An object you
  work on is a child page with a back button ([right-drawer.md](right-drawer.md)).
- **A blocked action is re-routed, never hidden.** It gives its reason and the one
  move that clears it.
- A chat of a step is one explicit click, never an automatic redirect. A lens-wide
  toggle is its own row, never inside an empty state's action slot.
- **Search or run lists only destinations the session can use**, from one function.
  Changes needs a branch, and a tool shows once it is connected.

The list of runs, where a run opens and how one starts are in
[runs-list.md](../workflows/runs-list.md).

## Artifacts

**A row is the button, with one verb at most**: the state-driven primary (`Run
plan`, `Approve`) on a Needs you row, `Stop` on a running generation, `Restore` in
Recently deleted; the column leaves when no row has one. Edit, the copies,
Delete and Delete permanently live on right click and in the opened artifact. Open in
browser is there for a wireframe, and on the page of any artifact.

- Groups: Needs you, Running, Ready (plans), To read (reports and wireframes), Used,
  then Recently deleted, labelled like Questions. An unopened report reads `Unread`.
- No kind column (the glyph says it). The state cell shows only what the group does
  not, as a word with a 6px dot, never an icon, the progress (`part 2 of 4`) in its
  tooltip.
- `Run plan` or `Approve` is filled only when `planPrimaryOf` says so
  (`isSecondary` false); with comments not sent it is plain, like the header.
- An artifact page header draws no state chip: the state leads the gray meta line.
  A report shows its title only in the document; the header keeps a hidden `h1`.

## The focused issue page

The issue is an address (`external-task` target, `focusedExternalTask`), opened by
a card through `openExternalTaskLens`, and the session head
draws its back button.

- `Unlink` sits in the record's `⋯`, asks first and leaves an Undo toast. Once it
  lands the address is replaced by the Overview, unless the user moved on; a failure
  keeps the record and its error.
- `Placed on` in the Links group shows `This session` or the branches; its value
  (`TaskPlacementMenu`) opens the linked task row's `Move to` menu: `This session`
  and one entry per open branch of the project (`project · branch`, middle cut), the
  current placement checked.
- `IntegrationPane` hands both to every tracker through `RecordFrameContext`
  (`sessionVerbs`, `linkFacts`), so the loading and error states show the
  placement too.

## The Agent page always has its header

Every agent page (the planner, Scribe, a missing or loading agent) renders one
header row: role chip, title, provider mark, overflow.

- The composer's model chip always names the model the next turn will use, with
  its mark, never a bare `Model`.
- Each turn footer shows the model chip, the duration and the cost; tokens, cache
  share and context window sit in its detail popover.
- The live tail phrase is present tense in sentence case (`Collecting the output`).
- The usage footer drops the turn count when the agent has no turn of its own,
  instead of reading `0 turns`.

## Files of a project

Explore has no pane of its own: **All files** on Changes browses one project at a
time as a tree (`role="tree"`).

- The view menu (`DiffViewSelector`) names the project and, with two or more
  mounts, lists their branches grouped by project.
- **A pick is view only.** It sets `exploreMountPath` in the session-view slice,
  never calls `setSessionActiveMount`, and no agent run moves
  it. Until you pick, the tree follows the write destination (`selectExploreMount`
  in `features/explore`, on `resolveWriteDestination`). A worktree that lost its
  files reads "This worktree is gone".
- `mount.browseFiles` (Browse files) opens All files on that mount's branch page,
  never the first branch (`openExplorePane` passes the mount to `openPlaceRows`). A
  stored `explore` target (`s/{session}/explore/{mount}`) still parses and lands on
  the Overview.

### Opening a file

Every control opens a file or folder through `openTarget` (`features/open/`): the
editor when one is set, else the file drawer for a file and the file manager for a
folder.

- A folder offers Open only when an editor can take it (a repository with an
  editor); a linked folder lists as a folder. The Rust containment check on read and
  open stays.
- The drawer key holds the project (`explore-file:{mount}:{path}`), so the same path
  in a second project replaces the drawer instead of closing it.
- A changed file's drawer offers `Preview | Changes`: Changes is its diff in the peek
  presentation, with Open full page (tooltip Open in Changes).
- **The reader drawer** header reads like the diff drawer's: the type glyph, the
  name, the one labelled open button (`openActionOf`), then 28px ghost buttons for
  Copy path, Wrap lines (code only, `aria-pressed`) and Close. A `Preview | Source`
  row shows only for Markdown and SVG, which open as Preview. The open failure line
  and its Choose editor link sit under the header.
- The body starts with the relative path in `text-code` (folders cut first), then
  size and age faint; no divider, no button. Code and Source render in `SourceView`:
  a `bg-muted` well that scrolls both ways, line numbers from a CSS counter so a copy
  never holds them, colours from the shared highlighter. Wrap is off for code and on
  for prose; the code choice is kept in `goodboy:explore-wrap:v1`.
- Past 5,000 lines or a line over 1,000 characters the text stays plain and one line
  says so. A file that is not text, an image or a PDF says "This file is binary.
  Open it in the app that owns it."

## Six rows in a menu

A menu holds six rows at most in any one state, a destructive row included. The `⋯`
and the right click draw the same list. What each object lists is in
[context-menus.md](context-menus.md#what-each-object-offers).

- A verb that does not belong takes `placement: 'palette'` on its definition, a
  value or a function of the state. The `⋯` of a page may leave out (`omit`) a verb
  the page draws as a button: `artifactHeaderOmitOf`, `agentHeaderOmitOf` (the page
  of an agent holds Stop and Change model), and the port row with its Stop.
- `overflowCutOf` (`features/actions/overflowCutOf.ts`) names the rows the comment drawer
  drops only when a state would draw a seventh (`drawerMenuOmitOf`: Copy link, then Agent
  transcript).
- The run menu lists its rows. The branch page menu is fixed (`BRANCH_MENU`,
  [branch-page.md](branch-page.md#the--menu)).
- `overflowRows.test.ts`, `overflowRows.drawer.test.tsx` and `menuRowCap.test.ts` in
  `src/__tests__/actions` walk every state through the real menu code and fail on a
  seventh row.
