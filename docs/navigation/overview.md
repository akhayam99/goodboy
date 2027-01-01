# The Overview of a session

> **Read this when** you change the Overview of a session: where it stands, Needs
> you, Now, Next, Branches, the folder section, what may move while a person points
> at it, or how a question is answered there. **Not for** which move is suggested,
> see [next-steps.md](../concepts/next-steps.md), the rows of Activity, see
> [activity.md](../concepts/activity.md), or linked tasks and Rebase all, see
> [linked-tasks-and-rebase-all.md](linked-tasks-and-rebase-all.md).

What a person sees is in [features/overview.md](../features/overview.md). The
Overview shows the whole grammar of the app on one screen, so read it before you
design a new surface. `CentralColumn` draws it in one fixed order, on the column
`PAGE_MEASURE.overview`, and `CentralColumn.readingOrder.test.tsx` pins the order.

- **Rhythm.** Each section has a label and at most one primary. Sections are peers
  one `PANE_RHYTHM.stack` gap apart, separated by space, never a `<Divider />` or a
  border. **Needs you** is the one filled block; the others are plain rows on one
  left edge.
- **Young sessions.** A section appears once its fact exists. `useIsEmptySession` is
  the one rule for the start form, and `overviewHasContentOf` decides when it leaves:
  a card, a commit, a request, a run, a folder, an unassigned note or a closed
  worktree keeps it away.
- Work with no branch has a row in Now, Needs you, Next or Activity like any other.

## Where it stands

`WhereWeAre` draws one line with its age: the sentence the summary call writes for
the person (`standingOf`, which Home reads too). A summary with none gives the first
line of its State. With neither, the goal opens the page as prose (`GoalTeaser`).
`isGoalRepeated` leaves out a goal that says the title again.

The line under the title (`OverviewFacts`) belongs to the head of the session and
shows on every tab. Its state word comes from `attentionWordsOf`, and a press goes
where the bell and the Board go (`openAttentionTarget`). The agent time
(`sessionAgentTimeOf`) adds the measured turns of each agent.

## Needs you

The one home of what waits. `needsYouItemsOf` puts moves, questions, the permission
and the browser ask in one list. The first question is open, each other one is a row
with `Answer`.

- **One command is asked once.** `NeedsYouPermission` shows the first agent with an
  open ask, and the `approve-tool` move of the same agent is dropped.
- `leadWaitsOf` gives a row to each ask of a Lead, to its limit, and to a Lead that
  waits while no other row tells of it.

## Now, Next and Activity

- **Now** reads `live_work`, at most once a second. `nowRowsOf` lists each live agent
  once, and a wait for a folder is a wait line (`agentWriterWait`). Waits come first.
- **Next** holds the moves that do not wait for you (`overviewMovesOf`). Its first
  rows are the notices of a worktree (`OverviewNotices`): a failed action with Retry, a
  stopped rebase, commits of somebody else, a branch that moved
  ([screens.md](../mounts/screens.md#worktree-rows-and-the-overview-notices)). A dismissed
  notice comes back when its mismatch is a new one.
- **Activity** holds the newest rows (`TRAIL_ROWS`), each a sentence and its age.
  Work that runs or waits is left to the sections above.

## Branches and folders

- `branchRowOf` owns the state word of a row, its tone, the tab it opens and the
  facts on hover. It knows the branch only: a question or a running agent shows once,
  above, never on the row. The first rung that matches wins: settled, stopped, then
  the state of the branch.
- `branchBoardOf` builds one row per branch in any state. `branchFactsFor` feeds it
  the facts of one branch only, so a question on one branch leaves the others alone.
- `runMountIdsOf` lists the branches a run used. `primaryMountId` is never read: it is
  a default for new agents, not a fact.
- Lines come from `useMountDiffStats` and runs from `branchWorkCountsOf`, the owners
  of the two tabs, so a row never disagrees with its page.
- A branch that left keeps its row through the link that was saved (`buildMountRows`).
  A link counts only on the branch it was opened from.
- `FailedReads` draws one line for every branch that could not be read, and stays,
  busy, while one tries again.
- `ProjectPopovers` holds the forms of a project, one set per project of the session,
  so a project with every worktree closed still has them.
- **Folder** (`FolderCard`) stands beside Branches when a session works in a folder:
  its name, its branch when it has git, its path, what changed and **Open in
  Changes**. A folder that is gone says `Folder missing` with **Choose folder**, and
  after a choice `Undo move`. The menu offers what the Git line of the project offers
  (`useFolderGitActions`).

## Nothing moves under the pointer

- `usePointerHold` serves every section and `sectionHoldOf` gives each a mode. A
  section above the pointer is frozen, the one under it takes arrivals at its end, one
  below is free, and all freeze for a moment after a press.
- `ArrivalPill` names what a frozen section holds back, so nothing stays hidden.
- An item that went by itself stays, disabled, until the pointer leaves. One you acted
  on goes with the press.
- `useAtFirstPaint` keeps whether Needs you held something at first paint, so a move
  that lands later never takes the filled look from a card already drawn.
- Needs you and Now share one `HeightMotion` slot, so an answered question and the
  work after it change one height.

## Before the reads

`OverviewEntryGate` waits until `sessionEntryReadOf` says the entry is read: full
agent rows, plans, events, open questions, the Not now outcomes and the first answer
on live work. `SessionOverviewSkeleton` names no section, because it can't know which
ones the session has. When the agents could not be read, the gate says why.

## Questions

Questions are not a page. Open ones are rows of Needs you on the Overview. The top of
the Activity page keeps them all (`ActivityNeeds` over `QuestionsPane`), with the
permissions, plans and asks of a Lead taken from the model of the Overview
(`waitRowsOf`), so both show the same ones. It draws nothing while the questions load
and nothing when there are none; a load failure says so with Retry.

### Where a question is answered

A question is answered where it shows: Needs you, the Ask dock, the transcript, the
tail of a run, a plan. Each place draws the same card (`PlainQuestion`), so the drafts
and the held answers are shared, and the card clears everywhere at once.

- A question is never a move: `overviewMovesOf` drops the cards that only answer one,
  so J, K and S skip it.
- On the Overview the first question takes focus when Needs you opens with no move in
  front and nothing else focused, and then a number key answers it. In a chat the
  message box keeps the focus, and a number typed there is text (`isHeardFromField`).
- Every other door (a run, an Activity row, a search hit, a notification) calls
  `openQuestion`, which sets `questionFocusTarget` and lands on the question's own
  place (`questionOwnPlace`): its run page, else its asker's page, else the Overview.
  The card that shows the question consumes the target once, so **Answer** inside a run
  never leaves it.
- **Dismiss question** has an Undo. A failed dismiss shows none.

### Taking an answer back

What an answer goes through is in
[agents.md](../concepts/agents.md#held-saved-then-delivered).

- While an answer is held, Undo drops the picked answer and keeps your own words
  (`answerDraft.takeBack`). On a question with several choices the ticks come back too,
  and **Send as message** leaves them out until you change one (`messageTextOf`).
- While it waits for the other answers of its agent, Undo calls `takeAnswerBack`. The
  reopen is one conditional update on an empty `answer_delivered_at`, so a turn that
  starts at the same moment wins, and the line says that the agent already started.
- An old answer its agent went past never goes out (`isAnswerLeftBehind`).
