# Traps in git reads, pushes and branches

> **Read this when** you change how Goodboy reads a branch, counts commits,
> pushes, rebases, moves uncommitted work, removes a worktree or compares two
> paths. **Not for** pull requests and review comments ([review.md](review.md))
> or which Rust module does what
> ([rust-modules.md](../architecture/rust-modules.md)).

## Reading the repository

### Git error text is read in English

`worktree::foreign` tests and the origin fetch behind them read git's error
text, which a non-English locale translates. The fetch runs with `LC_ALL=C`
(`git_english`), and a test that shells out to git for such text does the same.

### The ignore probe is a path inside the folder

`check-ignore -v --no-index` on a bare `.goodboy` answers "not ignored" for a
directory-only rule (`.goodboy/`) while the folder does not exist, because git
cannot tell the probe is a directory. `.goodboy/worktrees/probe` answers
correctly either way. `repo.rs::IGNORE_PROBE_PATHS` and `goodboy_ignore.rs` use
only that form.

### A landed branch reads as clean

`changed_files.rs` diffs the worktree against the merge-base so a push does not
shrink the count. Once the base carries every file the branch touched, it diffs
against `HEAD` and only uncommitted work counts: a squash or rebase rewrites
commits, so ancestry says nothing.

- The numstat lines mirror git's, with `-` for binary files and a synthesised
  line for an untracked one.
- Every list is read with `-z`, so a non-ASCII name stays as it is.
- An untracked file over 1 MiB is not read (its line is `-\t-`).
- A git failure is an error, never "no changes".

### A push count never reads `@{upstream}`

A branch cut from a remote-tracking ref
(`worktree add -b <b> <path> origin/main`) tracks it under git's default
`branch.autoSetupMerge`, and `git push origin <b>` does not move it. So
`@{u}..HEAD` and the `branch.ab` line of `git status` count the branch against
main forever; a suggestion once kept asking to push 8 commits already on origin.

`branch_remote::branch_remote` compares HEAD with `<remote>/<branch>` and is the
one reader for `worktree_status`, `worktree_commits` (`pushed`) and
`project_git_status`; `upstream` is that ref or null. New branches are cut
`--no-track` and the in-app push passes `--set-upstream`, but old branches still
track main, so never go back to `@{u}`.

Goodboy keeps a session branch tracking origin when the remote branch exists, so
a plain `git push` works in the terminal. `branch_remote::ensure_upstream` sets
it after every push (`git_push`, `git_push_with_lease`, branch restore) and on
every `worktree_status` read, only when the branch has no upstream, HEAD is
attached and `refs/remotes/origin/<branch>` exists. It is local only: no fetch,
no push, no commit moves.

### A git process costs a person time

On Windows one git process takes about 130 ms, so what runs between a prompt and
the agent counts processes. `worktree_branch` reads the branch from `HEAD`, and
`worktree_inspect` proves a healthy linked worktree from the files git keeps
(`registered_on_disk`); anything unusual goes to git. `worktree_status` runs its
independent reads side by side (`read_beside`). Nothing is remembered between
two prompts, so nothing can be stale.
`apps/desktop/src/store/store.sqlite-lead-turn-speed.test.ts` fails when the
wait grows past a second.

### A commit list and its count share one base

`worktree_status` (`mainDistance`) and `worktree_commits` take the mount's
resolved base branch, and a caller that holds it passes it to
`listBranchCommits` (`useSessionDiff`, `loadHistoryDraft`,
`collectReportDiffEvidence`). Without it Rust uses the repository default and
the numbers disagree.

### The background repo check never prunes

`worktree/base_divergence.rs` fetches with `--no-prune`, because a user's
`fetch.prune=true` would let a check that runs every few minutes delete
remote-tracking branches. Scenes stay quiet because `quietSceneRepoCheck`
replaces `checkRepoDivergence` in the scene host.

A check with `maxAgeMs` 0 reuses an in-flight check only when that check started
after the caller entered. A pull that ends while a focus check runs therefore
reads git again and never shows the count from before the fast-forward (test:
`base_divergence/tests.rs`).

### An empty repository has no `origin/HEAD` after its first push

Then `worktree_repo_default_base_branch` returns nothing and the base branch
picker is empty. The publish and the probe run `remote set-head origin <branch>`
after the push.

## Branches and pushes

### A new branch is cut from `origin/<base>`

`worktree/create.rs` prefers the remote base, so a stale local `main` never
leaks commits, then `origin/master` when the base is `main` and only `master`
exists, then the local branch. "origin has no such branch" and "origin could not
be reached" are told apart: only the first lets a caller cut the branch itself,
because an outage that silently became a fresh branch would diverge from the
real one.

### A worktree that fails takes its new branch away

`git worktree add -b` makes the branch before the files, so a file name Windows
refuses (`aux`) leaves the branch behind. `NewBranch` (`worktree/new_branch.rs`)
deletes it only when this call made it and it still points where it was made.

### A worktree in a chosen folder is locked

`git worktree prune` forgets every worktree it can't see, so one run by hand
while a disk is unplugged would lose them all. A worktree made or restored in a
folder chosen in Settings is locked right after (`place_lock.rs`), and
`git worktree list` shows why.

- `lock_of` knows our lock by its reason, word for word. Keep the sentence:
  another one turns the locks already on disk into locks of a person.
- Our own lock is no lock for `worktree_inspect` or a removal: `forget_with`
  takes it off just before git forgets the worktree and puts it back when git
  refuses. A lock of a person stays and keeps the folder.
- An older git does not print the lock in `worktree list`, so the reason is read
  from the record when the list is silent (`lock_on_disk`).
- A worktree that was there before is left as it is.
- To delete one in the terminal, run `git worktree unlock <path>` first.

`forget_away_worktree_with` is the only path that forgets a worktree on a folder
that is away. It answers one person's click for one worktree, and keeps it when
its commits are on no branch, because git would delete them.

### There is one push verb

`pushBranch({ sessionId, mountId, mode })` (github slice) is the only push; a
caller never calls `gitPush` or `pushWithLease`. `plain` pushes. `lease` force
pushes with lease behind a `confirmed` guard (the commits the confirm listed,
re-read from origin) or an `expected` guard (the remote sha the caller saw: the
history family, Auto and restore).

A lease push on a mount whose history run waits for its push (`applied`, or
`stopped` on `push-failed` or `origin-moved`) also settles that run through
`settleHistoryPush`: run `pushed`, the plan, the edited replies, the
`history_pushed` event and the pull request description. So every Push leaves
the same trace. The result carries `reason: 'moved' | 'failed'` (`moved` is a
stale lease), and `mount.push` and `diff.push` are one definition, `pushAction`.

### Sync and retry never starts the history rewriter

`syncBranchWithRemote` has no Rust command. It calls `history_rebase_plan` with
the branch as its own base, which fetches `origin/<branch>` and plans the rebase
of the unpushed commits, then replays the plan in a copy. A conflict discards
the copy and stops; it never starts the rewriter like `rebaseBranch`, because
the screen promises nothing is touched.

A failed push counts as "remote moved" only when it matches
`isRemoteMovedError`. `verifiedPush` builds its two messages through the same
module, so rewording them elsewhere turns the button off.

### A base that lives only on origin is fetched by explicit refspec

`rebase_plan` fetches `+refs/heads/<base>:refs/remotes/origin/<base>`, never the
bare `origin <base>`: a single-branch clone or a narrow fetch refspec does not
create `origin/<base>` from the bare form, and a stacked branch whose base was
never checked out failed with `unknown commit`. The plan resolves
`origin/<base>`, then the local branch, and when neither exists it says the base
branch is gone and to pick another one, unless the fetch failed and
`git ls-remote --heads origin <base>` gives no answer: then it keeps the fetch
failure and says the base could not be fetched.

### Stopped rebase verbs come from one factory

Send to Lead or Start new Lead (by whether the session has an open Lead),
Resolve in terminal, Abort rebase, Rebase on their commits, Undo rebase, Retry
rebase, Fix with an agent and Retry push are built by `rebaseStopVerbs`, called
by `useJobBannerActions` (banner and panel) and `useActionCardActions` (Next
rows). A new surface calls the factory; a rebuilt verb drops the start hint or
the `adoptRebaseStop` step.

### A rebase stop never leaves the worktree mid-rebase

`rebaseBranch` replays on a copy, so a conflict leaves no rebase in progress and
no unmerged file, and "no rebase in progress" cannot settle a stale `Conflict`.
`isRebaseStopSettled` also needs the head to have moved past the recorded one
(`HistoryStop.head`, `rebaseConflict.head`, the `head` payload of
`history_stopped`), or with no record, the branch level with its base.
`settleStaleRebases` trusts only a git read started after the record
(`readWorktreeStatusRead().readAt`).

A mock scene that seeds a conflict run gives it the same head as its worktree
status, or the stop settles on mount. **Resolve in terminal** starts the rebase
in the worktree on purpose and marks `rebaseConflict.isHere`, which
`settleStaleRebases` leaves alone (like a run handed to Auto), so **Push** stays
offered after `git rebase --continue`.

### Rebase all has one source for per-branch state

The batch in the store (`rebaseAllRuns`, read through `rebaseAllBranchOf`) feeds
the word on the branch row (`branchRunWordOf`) and the line above the rows
(`rebaseAllSummaryOf`); keep no second list. A `rebased` row says Rebased even
on a stale git status, which is why the word reads the batch first. A late
answer lands by run id and `patchRun` drops it when the run was cleared or
replaced. Abort lets the branch in flight finish and marks the queued ones
skipped.

## Moving uncommitted work

### Uncommitted work never moves with `git clean` or `git stash`

Nor with a copy and a blanket delete. The bootstrap move records the folder with
a temporary index (`Git::index_file`, the only repo env that survives the
launcher), verifies the copy by hash and clears exact paths whose content still
matches. Ignored files stay.

### History stashes are shared across worktrees

`refs/stash` lives in the common directory, so another worktree or a terminal
may push or drop entries during a rewrite. History applies its exact stash SHA
after checking its unique message, never pops, and never writes `refs/stash` or
its reflog by hand. `drop_own_stash` finds the index by SHA, drops it and checks
the SHA git printed; if the slot shifted, it puts the dropped entry back with
`git stash store`. Ambiguous entries are kept.

Ignored files are checked against both HEAD and the target: stash push's cleanup
can overwrite a directory HEAD tracks as a file, even on an untouched path.
`overlap_for_repo` in `history/dirty.rs` honors `core.ignorecase`.

If the entry disappears before verification, `find_stash` searches commit
objects for the message and checks the stash parents against the captured HEAD.
`move_branch_with` protects the verified commit in `refs/goodboy/stash/<sha>`;
discovery before that ref exists cannot survive immediate object pruning.
`prune_guards` removes guards older than 14 days (by stash commit date) on the
next job, never one a journal names.

- A `stash pending` intent with no stash (the push failed on `index.lock`, or
  the app died) is rolled back by `roll_back_intent`, which removes the backup
  ref and the journal; `pending_stash` reads "pending, nothing found" as none.
- The journal's seventh line is `restoring` during a restore and cleared on a
  conflict or failure, so it survives only a crash between applying and
  recording `restored`. `bring_back` then asks `is_restored` (no unmerged paths,
  untracked files byte-equal to the stash, a stash path changed) and finishes
  instead of applying twice.
- **Done, forget it** (`forget_saved`) clears the journal and keeps the guard
  ref. A stash whose object is gone is clearable, never an error.

The writer lease covers cooperating Goodboy writers, not an editor writing
during git's capture and reset; it is not a filesystem lock. A cleanup failure
keeps the stash rather than restoring again.

### A Mac spells an accent in two ways

A Mac disk keeps the name a program wrote: `Città.md` can hold one letter or a
letter and a separate accent. Git on a Mac always answers with the joined form
(`core.precomposeunicode`), so an exact comparison takes an edited file for a
deleted one.

- `is_spelled_so` answers for a name from git: the accent may differ, the case
  may not. Snapshot, turn files and Restore ask it.
- `path_on_disk` and `give_spelling` keep the exact name of the disk. A saved
  folder version uses them, because there both names come from the disk.
- `same` and `is_inside` in `native_path` accept both forms on a Mac: git prints
  the joined path of a worktree on a disk that is away.
- A repository made elsewhere can hold the separate form. `git_as_written` asks
  for such a name as it is, else git joins it and finds nothing.
- Linux and Windows keep two names for the two forms, and `composed_name.rs`
  leaves them alone there.

## Dependencies and push fixes

### An install never goes through a link

`worktree_deps_unlink` removes a symlinked install folder (`node_modules`,
`vendor` or nested) only when it resolves outside the worktree, and only the
link: a package manager would write through it into the other checkout.
`worktree_deps_check` and `worktree_deps_unlink` take the repository path too
and refuse a folder the repository does not list as a worktree. Nothing else is
touched, and nothing is deleted before **Reinstall dependencies**.

### A push fix outlives its card

A **Fix with an agent** card can unmount or reload while the agent works, so
`branchPushFixes` and `pushFixOutcomes` hold the fix in the store, and
`pushFixMemory` writes both to browser storage. A fix whose agent is gone,
deleted or finished is not working (`pushFixStateOf`), so a crash never leaves a
branch on Fixing. The result is kept six hours, and a new fix on the branch
clears it.

## On Windows

### On Windows a worktree is removed by renaming it first

`git worktree remove` on Windows can delete the `.git` file, fail on a locked
file and still unregister the worktree, which leaves a half deleted folder git
no longer knows. So a checked removal on Windows (`remove_through_trash` in
`worktree/remove.rs`):

1. Renames the folder to a `.trash-` sibling, retried at 250, 500, 1000 and 2000
   ms while a file inside is in use.
2. Runs `git worktree remove` on the path that is now gone, with no `--force`,
   so git still checks a folder that came back there.
3. Deletes the trash with the same retries.

Never `git worktree prune`: it forgets every worktree whose folder is missing,
one on a disconnected disk too. For the same reason a Mac or Linux computer goes
this way once a folder for new worktrees was chosen (`is_by_rename` in
`worktree/places.rs`).

Git refuses to forget a locked worktree, so a locked one is kept before the
rename. If the rename never succeeds, the folder and its registration stay as
they were and the error says the folder is in use.

A trash folder that cannot be deleted is deleted at the next start
(`worktree/left_trash.rs`), and Storage never lists it. A history copy goes the
same way (`history/reservation.rs`), and its own lock is let go right before the
rename, since an open file inside is enough to refuse it.
`std::fs::remove_dir_all` removes a junction without following it, unlike
reports of `git worktree remove --force`.

### On Windows every git call turns long paths on

A path past 260 characters fails in Git for Windows unless `core.longpaths` is
on, whatever the system setting. `path_env::command` puts it in the environment
of every program it starts, so an agent's own git has it too; nothing writes it
to a config file. A bare `Command::new("git")` loses it and also searches the
app folder first, so use `path_env::command` or `proc::git::Git`.

### On Windows compare paths with `native_path`

A folder has one spelling inside Goodboy: `C:\work\ledger-core`.

- `std::fs::canonicalize` returns `\\?\C:\...`, which git, cmd and most editors
  refuse. Only `util::native_path::canonicalize` may call it: it strips that
  prefix, unless the path would then name another place (a part that ends in a
  dot or a space, or a device name such as `nul`). A test counts raw calls
  outside that file and allows none.
- Git answers `C:/work/ledger-core`. `from_git` turns it into the spelling above
  where the answer is read.
- `same` and `is_inside` compare two `Path`s, `is_same_text` and `below_text`
  two texts, all without case for a Windows path and exactly for any other. The
  text ones look at the text and not at the system, so their Windows cases run
  on a Mac too.
- In TypeScript, `placeKeyOf` and `isAbsolutePath` in
  `packages/types/src/helpers/` do the same for a path in Windows form (a drive
  letter or `\\`); any other path is read with `/` only and compared exactly.
  `shared/utils/nativePath/` builds on them: `isSamePlace` and `isPathInside`
  compare, `folderNameOf` names, `relativePathOf` and `childPathOf` cut and
  join. A path inside a repository comes from git and keeps `/`.
- The page shows the home folder as `~` with the separator of the system
  (`tildePath`), and `expandHome` reads both.

### On Windows some folders are refused

`native_path::refusal_of` finds a folder of WSL (`\\wsl$`, `\\wsl.localhost`) or
of a network share, a mapped drive included, before anything is made or cloned
there. The commands answer with a code (`wsl_folder`, `network_folder`) and
`folderRefusalLineOf` words it, once for every command and for the folder check.
A repository another account owns answers `other_account`: git refuses it as
dubious ownership, and we never add it to git's trusted folders.

A clone goes to `~\Code\<name>` on Windows and to `~/Developer/<name>`
elsewhere, until the person picks another place (`defaultCloneDestination`).

### On Windows some names can't be a folder

`con`, `aux`, `nul` and a name that ends in a dot or a space are kept by
Windows. `native_path::folder_name_of` gives the folder of a session another
name (`con-`), and its branch keeps the one it has.

### On Windows a dependency link falls back to a junction

`symlink_dir` needs Developer Mode or admin rights. When it fails with error
1314, `util::dir_link` makes a directory junction with `mklink /J` from
`System32\cmd.exe`, quoting both absolute paths and refusing a `%` in either.
