# Lens surfaces

> **Read this when** you change a session page that reads one kind of thing: the Overview, Activity (with its Questions section), Runs, Artifacts, an issue, an agent page or the files of a project. **Not for** the Branch page ([branch-page.md](branch-page.md)) or the head and tabs around a page ([session-rail.md](session-rail.md)).

## Rules every lens keeps

- **One header grid for every page.** A 24px inset, one 32px title row with the
  page's only `h1` (`text-title`) and its actions at the right, the optional meta
  line under it, and the tabs on their own row below. The title's centre is 24px
  under the pane top (48px below a back button) and its left edge is the column's content edge on every page,
  studio and sub-page. The row is fixed (`h-8`, never wraps, a long title
  truncates). The back button names the page before, the `h1` the object. Header blocks sit
  `PANE_RHYTHM.head.block` apart; `frameGeometryOf` (`packages/ui`) is that table.
- **A lens you leave stays alive.** `SessionWorkspace` gives the lens panes to one
  `PaneSwap`, keyed by surface, and keeps the last three visited
  (`LENS_KEEP_ALIVE_CAP`) mounted under `Activity`, so scroll, filters and open
  threads come back, and the panes cross-fade. A lens older than three loses its
  state. `useScrollMemory` (`packages/ui`, 50
  keys, LRU, `<sessionId>|<slot>`) restores the Branch page's scroll only once its
  data is loaded, never into the short skeleton, and `evictSession` clears it on delete. After a swap the user
  caused, focus moves to the new pane's `h1`.
- **A lens shows one level; a studio is a rail plus a detail.** Selecting a card
  swaps the list for the detail, and the back row or Back returns. No lens keeps a
  rail beside its detail, except Review, whose open comment sits in the drawer
  beside the list. A studio has no back link. Completed and discarded groups sit behind header toggles that
  hide at zero, so a session whose runs are all done shows an empty state, instead of opening the last completed run.
- **A lens is reached from the Overview or Search or run, never from a rail**, and
  its page has the session back button. Overview rows and chips route to it by
  expanding in place or opening a side panel. Lifecycle actions are not navigation
  and stay off those rows.
- **A count on a row is a promise.** It counts what the destination lists, every
  surface routing there shows the same number from the same selector, and a group
  with no home at the destination gets no badge.
- **Reference beside the work opens in the right drawer.** Popover = pick one
  thing in ten seconds; drawer = reference next to the work; page = the work.
  Creating or configuring stays in a popover, navigating in the rails and tabs, and
  an object you work on is a child page with a back button
  ([right-drawer.md](right-drawer.md)).
- **A blocked action is re-routed, never hidden.** A blocked workflow advance gives
  the reason on the CTA and opens an inline confirm before anything starts; with
  auto-run off, nothing advances without a click.
- A step chat is one explicit click, never an automatic redirect. A lens-wide
  toggle is its own row, never inside an empty state's action slot.
- **The switcher and Search or run list only destinations the session can use**,
  from one function. Every session offers **Open Context** (⌘⌥C) and Changes. Diff
  and the other branch lenses need a branch; Pull request is listed on every code
  host; a tool lens appears once its tool is connected. Provider entries open
  **Link a task** on that provider and the Overview, not on an archived session; a
  provider list address restores to Overview. Linked records keep their lenses in
  the palette.

## The Overview

The Overview is the reference page: it shows the whole surface grammar on one
screen, so read it before designing a new surface. One column on the 960 column of
the session pages (`PAGE_MEASURE.overview`): where it stands, Needs you, Now, Next, Branches,
Activity.

- **Rhythm.** Each section has an eyebrow label and at most one primary. Sections
  are peers one `PANE_RHYTHM.stack` gap apart, separated by space, never a
  `<Divider />` or a border. The surface shows urgency itself, never a badge beside
  it.
- **Young sessions.** A section appears once its fact exists; before that it is one
  quiet action row (link an issue, start a run, attach a workflow), so an empty
  session reads as a young version of the same document. Finished work collapses
  into one summary row per category.
- **Where it stands** opens the page (`WhereWeAre`): one line with its age, then the
  goal in one line that opens in place. With no summary yet the goal reads as prose
  (`GoalTeaser`) and opens the Context tab. It shows only when it says more than the
  title. Ticket, spend and agent time are the
  details line of the session head (`OverviewFacts`), not a part of the page.
- **Notices** (`OverviewNotices`) are the first rows of Next and hold what a worktree
  asks you to decide
  ([mounts.md](../mounts.md#worktree-rows-and-the-overview-notices)): a failed action with `Retry`, a
  stopped rebase, foreign commits and a branch drift decision. A mount follows a
  branch renamed or switched in its worktree on the next
  status read and logs a `Branch` activity row; only a mismatch it cannot follow is
  a `warning` row (`Notice` with `placement="row"`) with `Use this branch here`, `Keep both branches` and `Not
now`.
- **Folder** (`FolderCard`) stands beside Branches when a session works in a folder: one
  row per folder with its name, its branch when it has git, its path, what the session
  changed and **Open in Changes**. The menu holds **Open folder** and what the Git
  line of the project offers (`useFolderGitActions`, the same actions as Settings). A
  folder that is gone says `Folder missing` with **Choose folder**, and after a choice
  `Undo move`.
- **Needs you** is the one home of a waiting ask and the one filled block of the page.
  Its rows have no fill of their own. The first question is open, each other one is a
  row with `Answer`. A question is answered there, never from a second `Answer` on the
  timeline row, which keeps only its `?` marker.
- **Now**, **Next**, **Branches** and **Activity** are plain rows on the left edge of
  the page, under a 28 px head with a level 2 `SectionLabel`. The first verb of Next is
  the only filled button when nothing waits. Rows show three and `N more`.
- **Branches** is a `ListGrid` with 40 px rows; the state column holds the only dot.
- **Activity** holds the last three rows, each a sentence and its age, and `Open
activity`.
- **Arrivals.** Nothing moves under the pointer, and what a held section keeps back is
  named by `ArrivalPill` (`sectionHoldOf`).
- Linked tasks sit in the details line, projects and Rebase all in Branches
  ([linked-tasks-and-rebase-all.md](linked-tasks-and-rebase-all.md)). The Context tab holds none of them.

### Activity is a page under the Overview

`Open activity` (the Overview section, the Board card's `Open` submenu, ⌘K) opens
the `activity` lens, a page with the back button, and a reload reopens it. It is not a sixth tab, and the session `⋯` does not list
it.

- `ActivityPage` (`PAGE_MEASURE.activity`) draws the log's rows, rail, nodes and
  heights, plus a row per script run read from `work_events`, never from
  `session_events`; a terminal command or a check rerun gets the same row once a
  writer records it there. `workOutcomeOf` names the result for the row and the
  Run menu alike.
- One boxed `SegmentedTabs` filters by kind (All, Agents, Branches, Checks,
  Scripts, Context), the search box stays, and a `FilterButton` filters by project
  through each row's `mount_id` once the session has two projects. A filtered
  workflow or agent keeps only its rows in that project, and a fact whose workflow
  or agent is filtered out shows as its own row.
- `Mark as read` shows only while an agent is unseen.
- The page reads the newest 200 runs, then 200 more each time the log runs out, so
  an older run still shows under a filter. A failed `work_events` read keeps the log
  and shows `Couldn't load scripts and commands` with Retry.

## Runs

**Runs opens the list of runs.** The tab, the chord and a saved Runs address land
on the list, even with one run, and a row opens its Lead. The same runs are the
switcher in the Lead's title
([workflows/runs-list.md](../workflows/runs-list.md)), one row per request from
`sessionRunsOf` (`features/session/sessionRunsOf.ts`): workflow runs (preset and
orchestrated), Auto conversations and agents started by hand, newest first,
archived runs left out.

- A pick opens the page it always had: a workflow run its run page, an Auto
  conversation the Auto chat, an agent its overlay. An agent's home is Runs, or
  Comments for a resolver (`agentHomeLens`).
- The old `orchestrated` lens folds into `workflows` (`foldedLensOf`, in
  `sessionPlace`, `canonicalLocation`, `applyLocation` and the workspace), and a
  saved `agents` or `auto` lens lands on Runs (`withoutRemovedPages`).
- The Runs place holds the Start a run field (`StartRun`) when the session has no
  run or a start was asked; the header holds no other start. **Start a run** in the
  New menu (`newForm.startRun`), the session's ⌘K verbs (`session.startRun`) and ⌘K
  **Start from** a preset (`startRunFromPresetEntries`) all call `openStartRun`,
  which navigates to Runs, writes `runs.start` and then sends the text to the field
  (`startRunEventName`).

## Questions

Questions are not a page. Open ones are rows of Needs you on the Overview, and the
top of the Activity page (`QuestionsPane`, drawn by `ActivityPage` above the list,
`data-activity-questions`) keeps them all: one `ListGrid` with **Needs you**
(`parts/QuestionsGrid`), then a quiet line such as **2 questions answered**
(`questionGroupsOf` in `questionsLensModel`). It draws nothing while the questions
load and nothing when the session has no question; a load failure shows
`ContextLoadFailure` with Retry. The other things that wait for you, a permission, a
plan, an OK of the Lead, are rows of the same group: `ActivityNeeds` takes them from the
model of the Overview, so both show the same ones (`waitRowsOf`). A question an agent is answering stays under Needs
you and says so in gray. A stored address of the old Questions page lands on the
Overview (`withoutRemovedPages`).

- A row reads the question, then a gray line naming the run: the answer (`You:` or
  `Agent:`) when there is one, the asker's role and agent name (`questionRunLine`;
  the name left out when it repeats the role), and the age. A blocking ask is one
  warning dot in the leading cell.
- The answered ones stay closed until you press their line. The search of the page
  finds a request by a question or by its answer.
- The first Needs you row takes focus when the section opens, once, only when
  nothing else has focus (the pane title `PaneSwap` focuses counts as free).

### Answering a question

A question is answered where it shows: its tile in **Needs you** on the Overview
(`NeedsYouQuestion`), the Ask dock, the transcript, the run tail, the plan notes
and the plan generation card (`OpenQuestionCluster`, one `OpenQuestionRow` per
question). Each one is the same `PlainQuestion` in the same `NeedsYouQuestion`, so
the drafts and the held answers are shared. There is no question drawer. The card
holds the answers, one press each, a field for your own words, and
**Let an agent decide**, **Send as message** and **Dismiss question**
(`QuestionOffers`). A question is never a move, so J, K and
S skip it (`overviewMovesOf` drops the cards that only answer a question). On the
Overview the first question takes focus when Needs you opens with no Move in front
and nothing else focused (`NeedsYouSection`), and then a number key answers it. In
a chat the message box keeps the focus, and a number typed there is text
(`isHeardFromField`). **Dismiss question** shows a toast with **Undo**, which calls
`restoreDismissedOpenQuestion`; a failed dismiss shows no Undo.

An answer is held for five seconds with **Undo** (`holdAnswer`), then saved. Undo
drops the picked answer and keeps your own words (`answerDraft.takeBack`). On a
question with several choices the ticks come back too, and **Send as message**
leaves them out until you change one (`messageTextOf`). While
it waits for the other answers of its agent, its line keeps **Undo**, which calls
`takeAnswerBack`. That reopens the question
while the agent has not started on the answer (`answer_delivered_at` is still
empty) and says "The agent already started on your answer" when it has; the
reopen is one conditional update, so a turn that starts at the same moment wins.
An old answer its agent went past never goes out (`isAnswerLeftBehind`, read with
the answers), so it shows as answered, with no **sends with the rest**.
A question an agent is answering reads **Handed off**, and an archived session
shows the text with no field. Every other door (the run header and next action **Answer**, an Activity row,
a search hit, a notification) calls `openQuestion`, which sets
`questionFocusTarget` and lands on the question's own place (`questionOwnPlace`):
its run page, else its asker's page, else the Overview. The card that shows the
question consumes the target once, scrolls to itself and focuses
(`QuestionTurn`), so **Answer** inside a run never leaves it. The transcript
pill "N questions waiting" focuses the card. The same card clears everywhere once the
question is answered, because every surface reads the same open questions; a
second window drops it when the answer reaches the shared store. A stored window
that still holds a question drawer or target opens on the Overview
(`withoutRemovedPages`). A row's right click is the `question` kind
(`features/actions/kinds/question.ts`): **Open agent** (hidden for a deleted asker).
The click opens the question.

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

- A verb that does not belong takes `placement: 'palette'` on its definition, a value or
  a function of the state. The `⋯` of a page may leave out (`omit`) a verb the page draws
  as a button: `artifactHeaderOmitOf`, `agentHeaderOmitOf`, and the port row with its Stop.
- `overflowCutOf` (`features/actions/overflowCutOf.ts`) names the rows the comment drawer
  drops only when a state would draw a seventh (`drawerMenuOmitOf`: Copy link, then Agent
  transcript).
- The run menu lists its rows. The branch page menu is fixed (`BRANCH_MENU`,
  [branch-page.md](branch-page.md#the--menu)).
- `overflowRows.test.ts`, `overflowRows.drawer.test.tsx` and `menuRowCap.test.ts` in
  `src/__tests__/actions` walk every state through the real menu code and fail on a
  seventh row.
