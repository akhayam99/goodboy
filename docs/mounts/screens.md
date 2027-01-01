# How the Overview draws a branch

> **Read this when** you change a branch row of the Overview, its state word,
> its order, or the notices above it. **Not for** the cards of Next, see
> [concepts.md](../concepts.md), or the Branch page, see
> [branch-page.md](../navigation/branch-page.md).

## Worktree rows and the Overview notices

The Overview shows one block per project
([features/overview.md](../features/overview.md)). A branch is one row of its
Branches section, whose pages (Pull request, Comments, Changes, Commits, Checks)
are the tab strip of the Branch page. Its row menu (the `⋯`, a right click,
Shift+F10) holds the `mount` kind of the action registry
(`features/actions/kinds/mount.ts`). The rows per state are in
[context-menus.md](../navigation/context-menus.md#what-each-object-offers). The
delete of a merged branch offers Close branch instead in its confirm
(`altActionId`), and Close branch is hidden on a merged or a gone branch
(`placement`). Close branch is a danger row. Its Keep the folder outcome is
`mount.closeKeepFolder`, kept out of menus (`placement: 'palette'`) and reached
as the confirm's alternative. The navigation rules live in
[navigation/session-rail.md](../navigation/session-rail.md#session-page-tabs).

What a worktree asks the user to decide shows once, as the first rows of Next on
the Overview (`OverviewNotices`, one `MountNotices` per open mount). A closed
worktree and the **Also in** chip sit under Branches:

- **A closed worktree** keeps its row under Branches. `useClosedBranch` words
  its state: `Closed, folder kept`, `Folder removed` or, when its branch was
  deleted locally and on origin, `Branch deleted` (`checkMountBranchGone`).
  `ReopenBranch` offers `Reopen` or `Reopen branch`, which restores a deleted
  branch first when Goodboy kept a saved copy (`restoreGoneBranch`), and the row
  menu holds `Remove from session` (`removeGoneMount`, after the dirty-files
  guard).
- **A failed action** of that mount raises `MountActionFailureNotice` (`danger`,
  `Couldn't <verb> <project>`, `Details`, `Retry`); a failure whose cause cannot
  change shows no Retry and can be dismissed.
- **A stopped rebase**, **foreign commits** on origin (`ForeignCommitsNotice`),
  **a branch drift decision** (`MountBranchDecision`:
  `<project> is on another branch`, one gray line
  `Expected <branch>, found <branch>` with each branch in truncating mono,
  `BranchExpectedLine`; the buttons carry the choice) and the **Also in** chip
  of a branch another session holds (`AlsoInNotices`): one chip per other
  session, with the project names when it holds more than one.

Nothing is drawn when nothing is present.

A worktree row of the session level is also a drop target for a linked task
(`data-task-drop="branch"`): dragging a Linked row onto it moves the task to
that branch, Alt copies (`useTaskDrag`, `useTaskDropState`). Every placement
change goes through `moveSessionExternalTask` (`to` a session or a branch of the
task's own project, `isCopy` keeps the source): it computes the next rows of
that task and writes them once, so one Undo restores the exact rows, including
removing a generated session row. `assignSessionExternalTask` and
`takeOffSessionExternalTask` are thin callers of it. A task of another project
is refused. **Link a task to this branch** (`mount.putTaskOnBranch`, in Search
or run) opens the put on a branch picker anchored at the branch row. `forkMount`
takes `taskIdentifier` and `taskTitle` so a worktree made for a task is named
`{prefix}/{task-id}-{slug}`. The Linked rows, the Board card and the sidebar
dedupe by provider and external id (`distinctTasks`); a task only placed on a
branch is a Linked row too, named `on <branch>`.

- **A stopped rebase says so in the Overview notices.** Only `rebase-merge/` or
  `rebase-apply/` count, as git reads them. The Overview notices slot
  (`OverviewNotices`, one `MountNotices` per open mount) shows a
  `Rebase stopped` notice with `Fix with an agent` (a `Rebase on <base>` agent
  on that mount finishes it), `Open in Terminal`, and `Abort rebase` behind an
  inline confirm (`worktree_abort_rebase`, which refuses when no rebase is
  stopped).

## On the session overview

The Branches section draws the branch facts, read by `useBranchFacts`
(`features/session/central/branches/`) from `useMountRows` and `mountRequestOf`.

- Every branch is one 40 px row of one list (`BranchList`), so every column
  lines up: the branch name (never the folder), the project, the request with
  its state word, the changed lines and the runs. A row never says it has a card
  in Next, that a question waits or that an agent runs: the sections above say
  it once. A row opens the Branch page of that mount and holds no step: a verb
  lives only in Next.
- `branchStoryOf` is the one function that turns the facts into the step word,
  the tone, the blocker and the dots. The row and the rank read it.
  `useBranchFacts` reads `finishedRows` too, and `branchEntriesOf` hands merged
  and closed branches back as `finished`, outside the list: the Done card names
  them in one line. The story names a `BranchState` and its tone comes only from
  `WORK_STATE_TONE` (`workStateTone.ts`), the table in
  [rail-and-work.md](../../packages/ui/design/rail-and-work.md); never from whether
  the branch has a card in Next. An approved branch that cannot merge says
  Conflicts, amber.
- The order is `branchEntriesOf`, one rank table (`RANK_OF_STATE`): blocked
  (checks failing, conflicts, changes requested, remote branch gone), ready to
  merge, your move (not pushed, no pull request, draft, nothing committed), a
  branch where an agent works, waiting on others (in review, checks running, in
  merge queue, open, rebasing, not read yet). Ties keep the order the facts came
  in; a card in Next never lifts a branch. Merged and closed branches come last
  and fold after the newest three (`branchListOf`).
- Check names and open conversations come from `PrDetail`. `useBranchDetails`
  reads it with `refreshSessionPrDetail({ mountId })` only for a GitHub branch
  that is open, fresh and has failing checks or a change request, on the
  existing 30 s detail TTL. It asks again only when the mount, its pull request
  number or the PR snapshot time (`fetchedAt`) changes, never because its own
  detail read changed `mountGithub`. A failed read records
  `mountDetailFailures[mountId]` (time and mount revision) and the same revision
  is not read again for 60 s unless forced; a new revision reads at once, and a
  failure that lands after the revision moved is dropped. `branchDetailOf` drops
  a detail of another pull request number. GitLab and Bitbucket, and a read that
  failed, keep "Failed on the last push" and "A reviewer asked for changes"; a
  read detail says the check names ("static-analysis failed") or the threads ("2
  threads to answer").
- PR cards are gated per branch in every overview: `deriveNextSteps` skips fix
  checks, mark ready, merge, open PR and push on a mount only while an agent
  runs on that mount (`isMountBusyOf`, see Next steps in
  [concepts.md](../concepts.md)). The Open a pull request and single Rebase card
  titles name the branch when two mounts share a folder (`mountLabelOf`).
- Host nouns: `#` for GitHub and Bitbucket, `!` for GitLab. Both read through
  `mountRequestOf`, so `#309` and `!42` sit side by side.
- Behind is `distanceBehind` on `useWorktreeStatuses`, the number the rebase
  card uses (`features/suggestions/useSessionSuggestions/`).
- A stale read is one `isFresh` calls old
  (`features/suggestions/nextStepGates.ts`, 8 minutes). Checks is the current
  stage, the word is Open or Draft and the blocker says "Checked 12m ago"
  (`branchFactsOf`, `branchStoryOf`).
- A step that cannot apply is a short dash (`skipped`) in its slot, never a
  pending circle, so the six slots still line up. Only a fresh read can skip (a
  stale read keeps every circle), and only when the host data proves it
  (`mountRequestOf` projects `isChecksAbsent` and `isReviewOptional`):
  - Checks, GitHub: `checks` is null and `checksUnknown` is not set (the
    `statusCheckRollup` is empty; an unreadable rollup keeps the circle).
    GitLab: the merge request has no `headPipeline`. Bitbucket: never skipped,
    because a null `checks` also means the statuses were not read.
  - Review, GitHub: `reviewDecision` is null and `reviewRequests` (read with the
    PR list, `hasReviewRequests`) is empty; a requested reviewer keeps the
    circle. GitLab: approvals were read, none are left and nobody approved.
    Bitbucket: the pull request is open and has no reviewer, so no decision.
  - A branch with both skipped reads Ready to merge ("No checks or review
    required"). A failing check is never skipped.
  - A queued pull request (merge queue or auto-merge, `queued` in
    `PullRequestStateKind`) shows In merge queue on the Merge stage as the
    current step.
  - Every stage names itself and its state in the shared Tooltip ("Checks
    skipped" for a dash), the track's accessible name lists every stage with its
    state, and the skipped steps (`BranchStep.name`) are named in the row's
    accessible name.
- Only GitHub gets a PR card. `useSessionSuggestions` reads `mountGithub` alone
  for the PR verbs, so a GitLab or Bitbucket branch shows its state in the list
  and has no Mark ready, Merge or Fix checks card.
