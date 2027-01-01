# The life of a mount: rows, log and recovery

> **Read this when** you change how a mount is attached, switched, forked,
> closed or removed, what the row says, the operation log, or what a restart
> repairs. **Not for** deleting folders nobody uses, see
> [cleanup.md](cleanup.md), or the verb an agent calls, see
> [agent-verbs.md](agent-verbs.md).

## The row and the disk

`session_worktrees` is the mount table. The row id is the mount identity; a
project id names the repository that owns the mount, never one checkout. Each
row owns its current branch, nullable current path, last path, attachment, disk
observation and a revision. Every lifecycle write is a compare-and-set on that
revision, so a write that loses a race reports it instead of overwriting.

Pull request ownership lives in `mount_pr_links`, independently of the
branch-keyed provider caches, so a switch can clear the current provider
projection without deleting request history. `pr_series` and `pr_series_members`
store explicit grouping and order; they never infer a stack from commits.

Hydration and archive restoration inspect every stored repository worktree
before projecting it as writable. Disk states:

- `present`: the worktree was seen registered.
- `missing`: git reported the path gone. The row detaches and keeps the last
  path; when that write loses a revision race, the rendered view still says
  `missing`, because git's answer does not depend on the row.
- `removed`: a Goodboy action removed the directory.
- `unchecked`: the repository could not be read (unplugged volume, git error),
  and only then. The mount renders unavailable but is never treated as gone, so
  cleanup cannot mistake an unmounted drive for a deleted worktree.

### The view on screen is not the row

`verifyMountViews` patches the rendered view (unavailable, detached) without
writing the row when git cannot confirm a worktree. A guard on an action the UI
offers reads the rendered view, not a fresh DB row; otherwise it refuses an
action the user can see, or allows one on a mount the user sees as gone.

## What can happen to a mount

- **Attach** creates or adopts a worktree and inserts the row.
- **Switch** changes the branch of one mount in place, and a mount follows by
  itself when its worktree lands on another branch (a rename or a checkout),
  adopting it unless git is mid-operation or another mount holds that branch.
- **Fork** creates another mount from an explicit base and leaves the source
  intact.
- **Close branch** (`unmountMount`) detaches one branch and keeps the row. Its
  confirm (`mountCloseConfirm`) offers **Remove the folder** and **Keep the
  folder** on a clean branch, and only **Keep the folder** while the folder
  holds uncommitted changes or commits not pushed. Remove passes
  `onKeptFolder: 'refuse'`: when git keeps the folder the operation fails and
  the row stays attached as it was. Keep passes `keepDirectory`. A branch a run
  still uses keeps the older close, which detaches even when the folder stays.
- **Remove** removes the worktree of a mount whose work is complete, from its
  row or, for archived sessions, from storage settings, and keeps the row.
- **Remove from session** on a project (`detachProject`) takes a project out of
  the session: every mount of that project is cleaned up per the chosen
  disposition and its row deleted, unless the mount has a pull request (a stored
  `mount_pr_links` row or live host data). That row is the record of the work:
  it stays, detached, with its last path, and only the folder goes, because
  deleting the row cascades to the link. Undo then attaches that same mount
  (`attachMount`) instead of creating a second one. Each mount is its own
  removal; one that fails is reported with its reason, the rest still go, and
  the write destination is always handed over afterwards. The confirm asks
  "Remove ledger-core from the session?" and offers Remove and keep files,
  Remove and delete worktree, or Remove and delete files for unsaved work. When
  the project had one mount, the toast carries Undo (`announceUnmount`):
  `remountAfterUnmount` mounts the project again, on the kept folder when the
  files stayed, otherwise on the same branch in a new worktree. A failed Undo
  leaves the project unmounted and says "Couldn't undo the operation". With two
  or more mounts the toast has no Undo, because one mount call cannot restore
  several. Undo passes the branch and kept folder as `restore` to
  `ensureProjectMounted`, which `createProjectMount` honors even when another
  repository of the session is still mounted (the branch seed only applies to
  the first repository).
- **Mount** from the picker (`mountWithUndo`) offers Undo only for what that
  request changed: the mount it created and, for a folder added with Choose a
  folder, the workspace entry. A plain folder that works in place, or a project
  that was already mounted, gets a toast without Undo. Undo removes only the
  created mount, after a fresh read shows it at the revision it was created
  with; a dirty worktree or a failed removal keeps the mount and the Undo. The
  stages it finished are remembered, so a retry after a failed workspace removal
  only retries that step, and a folder another session uses by then stays in the
  workspace.
- **Forget** deletes the row of a mount that is already off disk or kept on
  purpose; it never touches the directory. **Remove from session** on a closed
  or deleted branch (`mount.forget`, `mount.removeGone`) runs at once with Undo,
  and asks only when a kept folder goes too: `restoreMountRow` puts the deleted
  row back as it was. A deleted branch whose kept folder was removed comes back
  without it, and the toast says so.
- **Remove from session** on an idle folder (the next step) offers Undo, which
  attaches the same mount again at the revision the removal left
  (`attachMount`).

Removal always goes through the checked Rust removal boundary: safe mode refuses
dirty work, locks and open users, and local branches are preserved. Every
mutation of one mount holds the repository lock, then the mount lock, so two
operations on one repository never interleave.

## Operation log

`mount_operations` records filesystem and provider mutations under a
caller-owned request id, before the external action runs. Statuses: `pending` (a
cleanup proposal waiting for the user), `running`, `succeeded`, `failed`, and
`uncertain` (the external action may have happened but the row write did not
land). A retried request whose operation `succeeded` reuses its result, which
makes retry idempotent across the observable interruption points. It cannot
infer a request that was never recorded.

Every directory removal outside unmount runs through `runMountRemoval` as a
`remove` operation: it is logged `running` before the disk is touched, with the
mount id, path, whether the directory was meant to stay, and how the row
finishes (`clear-path` keeps the row without a path, `drop-row` deletes it). A
cleanup that fails closes the operation `failed` with the row untouched; a row
write that throws or loses its revision leaves it `uncertain`. A cleanup
proposal is also a `remove` operation, but it only ever sits in `pending`, which
is what keeps the two apart.

## Recovery

Loading a session's mounts runs recovery once per session, and again on the next
load after any operation turns `uncertain` (marking one re-arms the session;
recovery's own `uncertain` marks do not, so an unreadable repository is not
retried on every load). There are no timers. Each operation is handled under its
repository lock and re-read once the lock is held, so recovery never touches an
operation that is still in flight, and skips one that settled while it waited.
Recovery reads every unsettled operation and finishes the database step when the
disk already reached the target: a forked worktree that exists gets its row, an
unmounted worktree that is gone gets its row cleared. An operation whose
repository cannot be read stays `uncertain`.

A `remove` operation is finished from its recorded input, never from a live
closure: a row that is already gone closes it; a path git reports missing gets
the recorded finish applied (a `drop-row` settles the mount's cleanup proposals
before deleting the row, since the proposal's mount link is cleared on delete);
a directory that was meant to stay lets a `drop-row` delete the row; any other
directory still there closes the operation `failed` and stays on disk for the
user to retry. Recovery never deletes a directory.

A mount can also go `unavailable` because its project's whole folder moved, not
because the mount itself was touched. That is not a recovery case: the fix is
`Locate moved folders` (`features/workspace/components/LocateMovedProjects/`),
which rewrites the project's and its mounts' paths and repairs git's worktree
links; see [project-move.md](../architecture/project-move.md). Once the
project's `root_path` is corrected, the next git status read clears the mount's
`disk_state` on its own.

## One writer in a folder

A writer lease is re-entrant for the holder that has the token: it is granted
again even while another attempt waits in the queue, and the queue keeps its
order.

Only the queue of fixes stands in line (`isInLine`, `drainResolveQueue`).
Everybody else asks once: a refused Apply, push or commit leaves nothing behind,
also when its window reloads or closes. A place in line ends three minutes after
the last question.

## Base branch

Every call that compares a mount with its base passes one name: the mount's own
base, then its project's, then nothing. `resolveMountBaseBranch` and
`selectMountBaseBranch` make that choice, and no caller writes `main` itself.
With no name, Rust finds the repo default in one ordered list: `origin/HEAD`,
then `main`, `master` and `develop` (the remote copy first), then the branch the
main checkout sits on. A checkout never becomes its own base, whatever the name,
so a repo with no default at all stays unknown and branch cleanup keeps what it
cannot place. Creating a mount may cut from the main checkout branch. The rebase
plan and the history graph take the same optional name.

Goodboy talks to one remote per project, and it is named `origin`. That is a
written decision, not a default: `remote::resolve(root)` answers `origin` when
the repository has it and nothing otherwise, and the probe, the publish push,
the project fetch, the base fetch and the branch cleanup pushes all ask it. A
project whose only remote is called `upstream` reads as having no remote
(`no-remote`), and Publish adds `origin` for it; Goodboy never probes one remote
and pushes to another. Every git network call runs through
`remote_auth::run_git_authenticated` (the credential helper table lives there,
today `github.com` through `gh`), which returns the real `GitError`: a refused
push is a `git` error with git's own text, and only a call that ran out of time
is a `timeout`. The cleanup pushes (`branch_delete_checked` with `alsoOrigin`
and `branch_restore` with `pushToOrigin`) use it too, with the workspace's
token, and lease the remote branch by its qualified name
(`refs/heads/<branch>`).
