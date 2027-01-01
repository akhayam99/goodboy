# What a person writes in their folder

> **Read this when** you change an act that writes in a worktree without an
> agent (Commit, Restore a file, Undo of an applied fix), or what stops the
> delete of a worktree. **Not for** which folder an agent writes in, see
> [write-destination.md](../../turns/write-destination.md).

Four presses write to a worktree without an agent: Undo of an applied fix, Commit and
its Undo, Restore a file and its Undo. The commands live in
`apps/desktop/src-tauri/src/worktree/` and share one door, `write_alone`
(`person_write.rs`).

- `write_alone` takes the writer lease of the folder for the whole act. When somebody
  holds it, an agent or a second window, nothing runs and the answer names the holder.
  It never waits in line.
- An ordinary agent takes no lease. `folder_runs.rs` therefore records the folder of
  every run that can write (`isFolderWriter` at the spawn), and `write_alone` asks it
  after it has the lease. Applying a fix asks it too. The record is in the app, not in a
  window, so it knows an agent of another window and one that started a moment ago.
- An agent that starts while a press still writes waits for it, at most two minutes. A
  stop in that time holds (`SpawningRuns`): the run never starts, whichever window asked.
- The store asks first, in `writeInFolder` (`store/slices/folder-writes/`), so the
  refusal comes at once. It throws `FolderBusyError` with the agent, and every place that
  shows it offers **Stop**. An agent whose turn ended or that works in a copy never counts.
- The caller names the folder, the branch and the commit it saw. Each act checks them
  again right before it writes, and a merge, a rebase or a file in conflict stops it.
- Restore refuses when a link or a file stands where a folder of the path was.

## Commit, restore and take back

- Goodboy builds some commits without `git commit`: a fix that lands and the commits of
  a rewriter. `signed_commit.rs` signs them when `commit.gpgSign` is on. A fix that cannot
  be signed stays in the files with the reason, and a rewrite is refused.
- `worktree_uncommitted_files` lists the files with the hash of their text.
  `worktree_commit_files` (`person_commit.rs`) takes only the files it is given and
  only when each still has that hash. It runs `git commit --only` with the hooks and
  the identity of the repository, so what is staged for another file stays staged. A
  hook that says no leaves HEAD and the index as they were, with its output.
- `worktree_undo_commit` moves the branch back one commit and leaves the files as they
  are. It refuses when the commit is not the last one or is on a remote.
- `worktree_restore_file` (`file_restore.rs`) keeps the text of the file first, untracked
  text too, then writes the version of the merge base or deletes the file. The text stays
  30 days under `refs/goodboy/restored/<time>` (`restored_text.rs`), so a clean up of git
  never takes it: `git show <ref>:<path>` reads it when Undo is gone. `worktree_put_back_file`
  writes it back, only while the file is still what the restore wrote. A file renamed by
  case only gets its old name back with its text.
- Not every disk keeps the mark of a script or a link: Windows keeps none, and git says so
  in `core.fileMode` and `core.symlinks`. Where a file is compared with its git version,
  here and when work moves to a worktree, `disk_modes.rs` compares only what that disk
  can hold. The text always counts.
- `worktree_undo_candidate` (`candidates/undo_landing.rs`) takes an applied fix back. A
  fix in the files goes back from the tree after it to the tree before it, on the paths
  of the fix only, and only while they are what the fix wrote. A fix that landed as
  commits moves the branch back. The two trees are kept 30 days
  (`refs/goodboy/recovery`). The journal then says `taken-back`, so the same Undo can be
  asked again when the database failed after git was done.
- `worktree_candidate_landings` says which fixes can still be taken back.

## A folder is deleted only when nothing is lost

The delete of a worktree goes through `validate_removal_with` (`worktree/remove.rs`):
the clean up after a merge, Delete folder and branch, archive, unmount and the folder
list of Workspace. It keeps the folder when its commit is on no branch, no tag and no
online branch (`holds_commits_on_no_branch_with`), also after a confirmed delete. The
backups under `refs/goodboy` do not count, they expire. It also asks the lease and the
record of agents at work (`is_folder_held`).

Clean up in Workspace moves a folder to the Trash instead (`trash_worktree_with`). Its
rule is stricter: every commit must be online, and the copy keeps the git folder of the
worktree. Temporary copies Goodboy makes for itself are deleted without this check.
