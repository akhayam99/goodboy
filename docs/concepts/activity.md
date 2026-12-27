# Activity

> **Read this when** you change what a session's Activity, Log or Needs you
> block shows, or how history rows of a rebase or a rewrite settle. **Not for**
> what Next suggests ([next-steps.md](next-steps.md)) or the Branch page that
> owns history recovery ([../features/branch-history.md](../features/branch-history.md)).

A session keeps a list of everything that happened to it, in order, and the
**Activity** page shows it grouped by day, so you can read the work back
without scrolling through chats. Every event has a reason: an action that
cannot say why it happened is refused instead of saved blank.

It records branches and the container being created, issues linked and
unlinked, one pull request per project from opened to merged or closed, runs
started, stopped and archived, decision changes, projects materialized (with
their reason) or refused (with the error), tasks created in other tools, and the
history outcomes `history_rewritten`, `history_pushed`, `history_stopped` and
`history_restored`. Your edits of a pull request's title and description stay in
memory only, until you leave the session.

## Activity and Log

The Activity page is one list, newest first, grouped by day (the first day reads
"Today, now"). The page head holds the title, **Mark as read**, the project filter and the
search. What waits for you sits above the list (`ActivityNeeds`).

- A **request** is one entry for each thing you asked a Lead, at the time you asked it. It is
  the same entry as on the Agents side of the run
  ([lead-page.md](../auto/lead-page.md#the-lead-page)): your words, the answer of the Lead,
  what came out, and the agents. It opens in place, and an agent opens its story there.
- A run without a Lead is one entry too, with its state word and what it made. Opened, it
  lists its agents and its outputs, each with one verb.
- A **fact** is one muted row: a pull request, a branch, a link or unlink, a workflow or
  script run, a learning. A fact with a verb carries it outside the text. A pull request that
  an entry already shows is not said again when it opens (`withoutToldFactsOf`). Its merge,
  close or approval is a row on its own day.
- What belongs to a request stands inside its open entry: the decisions its agents changed,
  the questions you answered, a learning, a branch step. It goes to the request of the agent
  that did it or asked, and to the one current at that time when no agent signed it
  (`requestItemsOf`).
- The Overview row of a request shows what it made too (`trailResultsOf`): pull requests,
  reports, plans, wireframes, files, a push, a rewrite, a learning. The first has its name,
  the next two an icon.
- An entry that waits for you is always on the first page, however old (`spinePageOf`).
- Decisions follow one rule. A change with an author is one line, "Implementer 4 changed 3
  decisions". Other consolidations fold into one line per day ("Context consolidated 61
  times") with the reasons behind a toggle. A change with an empty diff is not shown.
- History follows one rule. The rewriter's signed events are lines in its run; the rest fold
  by batch with the stop and settle rules of the Branch page.
- Clicking an agent name keeps only what that agent worked on, "Everything Implementer 4 did
  in <title>", with an x to clear it. The choice lives in `Focus.activityAgent`, so reload
  restores it.
- Search reads the state, your words, the answers (yours too), and each agent by role, number and task. It opens the
  entry that holds the hit, even one you closed, and after the search it is as you left it
  (`useActivityFolds`). The project filter shows only with two or more projects. An entry
  whose agents all work in other projects hides.
- A closed entry that waits for you says the question (`entryQuestionOf`). A dot beside its
  time says an agent in it finished since you last looked. **Mark as read** clears it. Under
  a search or a filter it marks only what is shown (`shownFinishesOf`). The Overview
  row has the dot too.
- **Escape** closes an opened agent before it leaves the page. **Show Planner 2** in a story
  opens the request of that agent, on a further page too, and clears a search that hides it.

The answer of a Lead is read with one query over the index of its events
(`listLeadSpeech`), never by loading its chat. `useLeadSpeeches` reads it again when the
run changes, and uses the chat when it is already in memory.

Counts come from `requestEntriesOf` and time from the delegation clock. `sessionSpineOf`
and `spineViewOf` build and narrow the list. `rowStatesOf` gives each agent its one state
word, and Activity, Now and Needs you all read it.

## Needs you block

A **Needs you** block sits on top of Activity only while something waits on you,
with one row per owner, never per child: a pull request's fix runs ("#318 · 1
question · 5 fixes ready", counted in comments, in the words of the rows:
**fixes ready**, **questions**, **push failed**, **failed**), a run ("Retry policy · 1
question"), a stopped rebase (a short cause, never the engine sentence). Each
row's **Open** goes to whoever owns the action: the first comment that waits,
the exact question, the branch. Push stays on the pages that own it.

A fix run's Activity row reads "Fix run · #318 · 9 comments", one row per run.
**New** is always the outline button, offering **Start a run**, a report or a
wireframe. Suggestions live in **Next steps** above Activity, never as feed
rows.

### Open questions

An open question is asked once on screen, and each family counts once.

- A question inside a launch belongs to it: its agent keeps "Needs you" and
  **Answer** in the open entry, and Needs you carries one row for the run whose **Open** goes to
  the asking agent at the question.
- A question without a launch has no Activity row. It sits in Needs you while
  open and becomes a muted row once answered.
- The activity reports the questions its rows show (`shownQuestionIds`), so Next
  steps do not repeat them.

## History rows

History rows carry no verb and no `⋯`; the verbs live on the Branch page's job
banner (`docs/features/branch-history.md`). A row with a recovery stays in
Activity and opens the Commits tab, which owns it.

### When a stop leaves

A stop stays only while all of these hold:

- no later outcome of the same branch settled it
- git has not settled a rebase stop outside the flow (`settledRebaseStops`,
  written by `settleStaleRebases` from the stop's `head` payload and a newer git
  read)
- its branch is still an open, attached row of the session (Next and Needs you
  only: a merged or closed pull request, or a branch that left, takes it out;
  `openMountIds` from `useOpenStopMountIds`)
- for a stop that names a rewriter (`agentId`), that agent exists. Deleting it
  moves the stop to the Log and out of Needs you.

**Abort rebase** records `history_restored` with `reason: 'kept'` ("Kept <branch>
as it was"), which settles the stop like any later outcome. A stopped rewrite
waits in Needs you until a later outcome settles it.

### Where a history row opens

The row opens the branch's Commits tab by the stop's `mountId`
(`openMountCommits`), never the branch on screen. A rebase stop reads **Open
rebase**, and a row whose branch left the session has no verb.

The agent rows of those jobs read the job, not the turn (`jobFactsByAgentId`,
read through `rowStatesOf` beside the resolver facts):

- History rewriter reads "Rebase on main" with the job's word (Replaying,
  Merging, Checking, Moving, Pushing, Done, or "Stopped: needs you" with the
  short cause) and opens **Open rebase**.
- Scribe reads "Pull request text" (Writing, Opening, Created #318, Couldn't
  open) and opens **Open overview**. A Scribe that refreshes a description or
  writes a commit message reads "Refresh pull request text" or "Commit message",
  muted and never in Needs you.

`history_rewritten`, `history_pushed` and `history_stopped` carry the rewriter's
`agentId`, so a finished row still reads Done or Stopped after a restart.

### Recovery verbs

The banner offers `Undo rewrite` for a rewrite, `Retry with a note` when The
rebase needs you, `Rebase on their commits` when origin moved, `Retry rebase`
when the branch moved and `Retry push` when the push failed. The Commits section
offers `Rewrite with an agent`, `Change the plan` and `Discard plan` for a
stopped plan, and `Reset branch to this version` for a push. Every engine
notification points at the branch's Commits with `Open branch`, so closing it
loses nothing.

### The history journal

The journal records expected head, target head, backup ref and branch, an
optional fifth line with the stash SHA, and a line with the exact ownership
message. `pending_stash` and `write_journal` own this contract.

- It is replaced atomically and synchronized before files are set aside, so a
  pending intent can find its stash after a crash before the SHA was recorded.
- A `restoring` marker, cleared on conflict, lets bring-back detect an
  interrupted restore. A restored marker prevents applying it twice if cleanup
  was interrupted.
- A pending intent with no stash is rolled back, never kept.
