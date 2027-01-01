# When a worktree or a branch is deleted

> **Read this when** you change what happens to a folder or a branch after a
> merge, an archive or a close: the proposals, the Storage list, orphans, the
> after-merge rule. **Not for** the checks in Rust right before a delete, see
> [person-writes.md](../architecture/git/person-writes.md).

## One refusal policy

- **Directories go through unmount.** An agent unmounts through the bridge
  instead of deleting a folder and gets back `removed`, `missing` or `kept` with
  a reason. Archive, delete, storage settings, merge cleanup, unmount and orphan
  cleanup share one refusal policy: a running agent, a bound terminal, a writer
  lease, a lock, a git operation in progress, dirty tracked or untracked work,
  or ignored files that exist only there, such as a local `.env` or database
  (`ignored_files_at_risk`, unread counts as present). Folders a tool rebuilds
  and copies identical to the main checkout never block. The local branch
  survives every one of them except the after-merge rule below, and
  `mount attach` recreates a worktree from it.

## Proposals

When a lifecycle step must continue but a directory cannot go (dirty, locked, in
use), cleanup records a `pending` proposal instead of deleting. Archiving a
session never deletes either: it proposes cleanup for every mount still on disk.
Archive evicts the mount views and host data from the store; opening the
archived session reads them back (`loadSessionWorkRecord`): every mount row,
detached ones included, and the latest stored pull request link of each
(`canonicalPullRequestLinkOf`: last observed, then newest created), which the
mount rows show when no live host data exists (`buildMountRows`). Next treats
every retained mount whose request is merged or closed as settled work, attached
or not (`settledMountIdsOf`), so unmounting a merged branch never brings Review
the changes back. Restore (`unarchiveTask`) reads the work record first, then
(`reopenArchivedWork`) attaches again each detached repository mount whose
latest link is still open, with `canFetchRemote`: the worktree is created from
the remote branch when the local one is gone, or from the pull request head
(`pull/<n>/head` on GitHub, `merge-requests/<n>/head` on GitLab); a local branch
that still exists is checked out as recorded. A mount that cannot come back
keeps its row, the failure is reported with its reason, and the closed worktree
notice on the overview offers Reopen, which takes the same recovery
(`recoveryAttachOptionsOf`). When the branch was deleted, Reopen stays offered
only while the stored link is open on a host with a pull request head ref
(GitHub or GitLab, `fetchableRequestOf`). Merged and closed work is not attached
again. Deleting a directory is always a named user action (unmount, remove,
detach). A proposal reaches the Overview Next slot (`cleanupSuggestionOf`) as
one row `Review the <project> worktree` with the reason and the size
(`#418 merged · 412 MB`, or `Session archived`), or one row
`Review 2 merged worktrees` for several. The row only opens the Cleanup list in
Storage (`openStorageCleanup`); it removes nothing. There the worktree goes with
`git worktree remove` after its folder and its git admin folder are copied to
the Trash (`worktree_cleanup_trash`), and Undo moves both back and registers the
worktree again (`worktree_cleanup_restore`). On Windows the copy and the Undo
are the same, and the worktree goes by the rename. A proposal settles when its
worktree is removed (`settleMountCleanup`). The list never offers a worktree
that has unpushed commits, changes, an open terminal, a running process or an
agent still using it (`isMountInUse`, shared with Delete folder and branch). A
live Lead holds the folder it works in and every folder a child of its current
generation worked on, settled or not, also with no primary mount; a Lead that
only talked holds nothing. The primary mount is never read. The hold is read
again from the database right before a folder moves or goes, after a merge too
(`leadHoldBlockOf`, `readHeldMountIds`); state that cannot be read keeps the
folder. A worktree in use is offered only once its pull request is merged.
Remove from session keeps its own removal, since it is the act itself. `Not now`
hides the row with Undo (the proposal stays pending, keyed by its request ids).
Opening a session reads its pending proposals again
(`loadMountCleanupProposals`), so the offer survives a restart. A folder that
was closed but kept on disk is read back too. One whose folder was removed or
changed branch is not, nor is an archive proposal once the session is active
again. Next leaves out a merge proposal while the branch shows another request,
or one that is not merged (`isOfferOutdated`). Paths that outlive their row move
to `retained_worktree_paths` and are probed later; anything a worktree scan
finds that no row, retained path or unsettled operation owns is reported as an
orphan.

## Folders nobody uses

`retained_worktree_paths` is the ledger of every folder Goodboy no longer uses.
A row may have no session, mount or workspace: an orphan the scan found is
written with `reason = 'orphan'` and `first_seen_at` set to the first scan that
saw it, and deleting a workspace sets `workspace_id` to null instead of dropping
the row. The scan walks `worktree_roots`, the registry of every repository where
Goodboy created a worktree. A root is written for each repo project,
disconnected ones included, and by `createProjectMount`, `forkMount` and
`attachMount` before `createWorktree` runs, so a crash between the folder and
its row still leaves the root registered. The registry has no foreign key, so a
root outlives its project and its workspace. An orphan row never blocks a mount
or a retained transfer from taking its path: the owner replaces it.

Removing an orphan only touches a direct child of `<repo>/.goodboy/worktrees/`
(on Windows, of the repository's short folder) or of the repository's folder in
a place that was chosen. A symlink, a nested path, a folder in any other
worktree root and a clone of another repository are refused. On Windows the
short folder outlives the repository, and a second repository at the same place
gets the same one. Git's own link tells them apart: a folder with a `.git` that
git doesn't list for this repository is kept, because it may belong to another
(`different-repository`). A folder git still registers goes through the same
checked removal as an unmount, so uncommitted work keeps it. So do commits that
no remote branch and no default branch contain, unless the caller passes
`allowLocalCommits`: the Storage page does, because the branch keeps those
commits, and its confirm says how many folders have them. A folder git no longer
tracks cannot be checked for changes, so the bulk action keeps it too. Either
one is removed only after the user confirms that folder on its own.

The Storage page does not poll the process monitor, so each removal first
refreshes the snapshot (`refreshMonitorSnapshot`) and fails closed: when the
read fails, or the platform cannot list processes (`isPlatformSupported` is
false), the folder is kept with the reason "Could not check for running
processes". The ledger alone never decides, because an unreadable monitor reads
as "no processes" and would delete a worktree something still runs in.

## After a pull request merges

Workspace settings carry `After a pull request merges`
(`workspaces.after_merge`): `Ask first`, `Delete folder and branch on this Mac`
or `Also delete the branch on origin`. A repo project can override it from its
row editor (`projects.after_merge`, `Same as workspace · …` first). A workspace
that existed when the rule shipped was migrated to `Ask first`; a workspace with
no saved choice deletes on this Mac. When polling sees the merge and the rule is
not `Ask first`, `runAfterMergeCleanup` deletes only a branch Goodboy created
(`session_worktrees.branch_origin = 'created'`; older rows read `unknown` and
are never deleted by the rule), only if `branch_merge_state` says it is merged
or has no commits of its own, and only after the folder unmounts cleanly.
Polling stores the head at merge on the request link
(`mount_pr_links.merged_head_sha` and `merged_at`: GitHub `headRefOid` and
`mergedAt`, GitLab `sha` and `merged_at`, Bitbucket the source commit), and a
later poll without it keeps the stored one. A Bitbucket mount also keeps the
`checks` and `reviewDecision` of its open pull request in the mount slice,
refreshed with the request (one extra statuses call per refresh, open requests
only), so the sidebar, the Board and the Now chip see a failed status or a
requested change. A squash merge is read only from that record: its
`merged_head_sha` is merged when the local tip (and `origin/<branch>`, if any)
is an ancestor of it, and `Merged, then N new commits` otherwise. Without a
record, only a merge commit or a rebase counts. The tip is parked under
`refs/goodboy/deleted/<branch>`, then `git update-ref -d` deletes the branch
only if it still points at the checked sha. The origin choice runs
`git push origin --delete` with `--force-with-lease` (on the merged head when
the link has one, so a push after the merge refuses) and is off when GitHub
already deletes merged branches (`delete_branch_on_merge`, read once a day).
Anything kept falls back to the merge cleanup proposal with the reason
(`Kept goodboy/fx-rates: 2 new commits after the merge.`). Each deletion is a
`deleted_branches` row and a `branch_deleted` Activity row with `Restore`; the
parked ref and the row go after 14 days.
