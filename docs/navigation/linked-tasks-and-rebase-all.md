# Linked tasks and Rebase all on the Overview

> **Read this when** you change the linked tasks of a session (the key, `+N`, `+`
> and their list), dragging a task onto a branch, Rebase all, or mounting a project
> and starting a branch from the Overview. **Not for** the rest of the Overview, see
> [overview.md](overview.md), the Branch page a row opens, see
> [branch-page.md](branch-page.md), or the worktree states, see
> [mounts.md](../mounts.md).

The Overview is the one place where a session shows its tasks, its projects and its
branches. The Context tab holds none of them.

## Linked tasks

`LinkedWork` sits in the line of facts under the title (`OverviewFacts`), so every
tab of the session has it.

- The key of the first task opens that task. `+N` stands beside it when there is more
  work, and `+` (**Link a task**, L) is always there. With nothing linked the two
  words **Link a task** stand in their place.
- `+N` and `+` open the same list under the line, an `AnchoredPopover`, so a browser
  page below it is covered (`createOverlayWatch`). Escape gives the focus back to the
  one that opened it: `useDropdown` prefers the trigger with `aria-expanded="true"`.
- The list holds the search of `LinkWorkPicker`, then **Linked**, then
  **Earlier** with its count. Typing hides the linked tasks and shows results. With
  tasks linked no result is chosen until you type or press an arrow, so Enter never
  links by accident.
- One function counts: `useLinkedWork` gives the current tasks, the earlier ones, the
  GitHub issues a pull request closes, and `count`. The line, the list and `+N` read
  it. A pull request that a branch already owns is not listed (`githubRefOf`, same
  owner, repository and number), and an issue linked as a task is listed once.
- Earlier is work on a branch the session no longer holds, or a merged one
  (`buildWorkItems`).
- The keys share one column, as wide as the longest one shown, up to 16 characters
  (`linkedKeyStyleOf`).
- A row shows the state of the task when Tasks has read it (`useLinkWorkItems`,
  `recordOf`). A task Tasks has not read shows no state.
- **Unlink** is on the row, on hover and on focus. The row becomes `Unlinked HBL-412`
  with **Undo** in the same place, which takes the focus, until the list closes. ⌘Z
  and **Re-link** in Activity work after that. A failure keeps the row and says why.
- An archived session keeps the list, with no `+` and no search.

`linkIssueEventName` opens the list from elsewhere, with a query or a provider
(`linkDetailOf`): Search or run, a voice command, a provider shortcut (`openLens`),
an old unlink in Activity, and the task picker of a branch. All of them go to the
Overview first.

## Dragging a task onto a branch

A row of the list can be dragged on the Overview (`useTaskDrag`). The list closes as
the drag starts, so the branches under it are free. `LinkedWork` owns the drag and not
the row, because the row leaves with the list.

A live branch row is the target (`data-task-drop` on `BranchRow`): it lights when the
task may land there and turns pale when it belongs to another project
(`useTaskDropState`). `SessionDropPill` takes the task back to the session. Without a
mouse, `Move to` in the menu of the task does the same, and **Link a task to this
branch** in Search or run opens the picker (`PutOnBranchPopover`, one per live row).

## Rebase all

`RebaseAllCard` is one line above the branches, drawn only when two or more are
behind and Next does not offer the same rebase (`isRebaseOffered`):
`n branches behind` with **Rebase all**. While a batch runs it says
`Rebasing 2 of 9` with **Abort**, then **Dismiss** once it ended, or
`The Lead has the rest`. It draws no list of its own: each branch says its own
state, from the batch in the store (`rebaseAllRuns`, `rebaseAllBranchOf`).

`branchRunWordOf` owns the word a run puts in the state column of a branch, in place
of the state of its pull request:

| Word                  | When                                                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| `Rebasing`            | its turn runs, with the replay step behind the word                                             |
| `Queued`              | it waits                                                                                        |
| `Rebased`             | done, until git shows it                                                                        |
| `Rebase stopped`      | "Waiting for the Lead", on a branch the Lead has not started                                    |
| `Lead resolving`      | the rebase is stopped in its worktree, with the file or the number of files behind the word     |
| `Rebased by the Lead` | a branch the Lead finished, until every such branch of the batch is (`rebaseAllBatchSettledOf`) |
| `Failed`              | the cause is behind the word                                                                    |

A push or another action started from a menu puts its own word there too
(`usePendingRun`), and so does a single rebase (`useMountGitWork`). The reason of a
word opens from the word itself, in `OverlapCard`.

- A stopped or failed branch turns `rebased` once git shows the rebase finished
  outside the flow (`settleStaleRebases`, after a turn, on focus and on the
  `useRebaseStatuses` poll of the central model). A pass that settles nothing writes
  nothing, and the settled stop ids keep only events the session still holds.
- A late answer for a gone batch is dropped by run id. Abort lets the branch in
  flight finish and skips the queued ones.

## Projects

**Mount a project** heads Branches, and the folder section when there is no
repository. It opens the picker (`MountProjectAction`): the folders an agent asked for
(`pendingMountProposals`), the workspace projects not yet in the session, then
`Choose a folder…`, which links a folder to the workspace (`useConnectProject`,
`addProject`) and mounts it in one step. The toast's Undo unmounts it and removes it
from the workspace (`mountWithUndo`). A folder of repositories, a project of another
workspace or a failure says why and offers Open workspace projects.

**New branch** stands beside it (`NewBranchButton`): one press with one project, a
menu of the projects with more. It is also in the menu of a branch, under its
project, with **Worktrees** and **Close branch and remove from session**
(`project.closeAndDetach`). That act asks first, removes a clean folder and keeps
every folder with work in it. Once the branches are closed the menu says **Remove
from session**. `ProjectPopovers` hosts the forms, one set per project of the
session, so the registry verb (`project.newBranch`) opens the same form from Search
or run and by voice.
