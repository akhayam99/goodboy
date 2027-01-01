# Git

> **Read this when** you start a git process, read git status, change how a
> host outage is tracked, or change the diff's file sides or identifier peek.
> **Not for** the layout of the worktree and history modules
> ([rust-modules.md](rust-modules.md)) or where a session writes
> ([mounts.md](../mounts.md)). The other pages are listed in
> [architecture.md](../architecture.md).

## Launching git

Every git process the Rust shell starts goes through one builder,
`proc::git::Git` (`apps/desktop/src-tauri/src/proc/git.rs`). Nothing else in
production code builds a `git` command by hand, and a Rust test fails if it
finds one.

- **Every call** turns terminal prompts off (`GIT_TERMINAL_PROMPT=0`), sets the
  editors to `true`, and removes an inherited `GIT_DIR`, `GIT_WORK_TREE` and
  `GIT_INDEX_FILE`, so git always reads the repository the call names. It also
  passes `-c protocol.ext.allow=never`, so a remote URL can never run a command
  through the `ext::` transport.
- **A diff runs no program.** `diff`, `log`, `show` and the `diff-*` verbs get
  `--no-ext-diff --no-textconv`, and `blame` gets `--no-textconv`, trusted or
  not.
- **A folder whose config is not trusted** also gets
  `-c core.fsmonitor=false`, `-c core.sshCommand=ssh`,
  `-c core.hooksPath=/dev/null` and a harmless value for every program its local
  git config names (`repo_trust::untrusted_git_config`). A content filter that
  is off fails a write, such as `git add`, so a file that the filter encrypts is
  never stored in the clear. A trusted repository keeps its own config, a pinned
  ssh key included
  ([cli-flags.md](../providers/cli-flags.md#a-git-config-that-runs-programs)).
- **The local git config is read by us and parsed by git**, which gets the text on
  its input (`repo_trust/git_config.rs`), so no spelling of a path can hide it. A
  config that can't be read or parsed asks for trust, like one that runs a
  program: unknown is never clean.
- **A branch name that comes from outside** is checked by
  `ref_argument_problem` (no leading dash, no whitespace, no revision syntax)
  and sits after `END_OF_OPTIONS` (`--end-of-options`) in `git worktree add`, so
  git reads it as a name and never as a flag. `worktree_create` runs the check
  on an existing branch too.
- **`batch_auth()`** also blanks the askpass helpers, puts ssh in batch mode and, on
  Windows, keeps Git Credential Manager from opening a window (`GCM_INTERACTIVE=0`). `worktree::git` uses it; the other callers keep their own auth.
- **`login_env()`** starts git with the login environment, for the one caller
  whose `pre-push` hook needs it (`remote_auth::run_git_authenticated`, which
  returns `GitError`).
- **The saved GitHub token reaches the credential helper only.** Git and its
  hooks start without it. The helper reads it from a private pipe that lasts as
  long as the call (`TokenDoor` in `remote_auth/token_door.rs`): a fifo on macOS
  and Linux, a named pipe only you can open on Windows. It is never written to a
  file. A hook runs as you, so one that looks for the pipe on purpose can still
  read it. The Windows address keeps its backslashes, because Git's own shell
  finds no pipe behind `//./pipe/name`.
- **`english()`** forces `LC_ALL=C`. A caller that matches git's error text
  (the worktree removal retry, the fetch that tells a missing branch from an
  outage) must use it, because git translates its messages. The fetches of a
  pull and of the origin check go through `fetch_in_english`, because
  `pullReasonOf` matches their words. Pushes and commits keep your language.

Every call has a deadline set by its class (`GitClass`), and a caller can set
its own with `.timeout()`. When it fires, git and its children are killed and
the caller gets a `timeout` error that carries its class.

| Class   | Deadline   | Verbs                                                                                      |
| ------- | ---------- | ------------------------------------------------------------------------------------------ |
| read    | 3 minutes  | `status`, `diff`, `log`, `rev-parse`, `rev-list`, `ls-files` and the other verbs that look |
| write   | 10 minutes | every verb not named in the other rows                                                     |
| network | 30 minutes | `fetch`, `push`, `pull`, `ls-remote`, `clone`, `submodule`, `lfs` and `remote`             |

### Stopping a push or a create

`git_push` and `gh_run` take an optional `cancel_id` from the webview. The command
registers the id (`proc::cancel::watch`) as its first step and drops it when the
child ends (`watched`). `proc_cancel` flags a registered id and answers `true`, and
answers `false` for an id that is not running. Rust cannot tell "not started yet"
from "already ended", so the webview closes that gap: `stopCancellable` sends the
Stop again every 100 ms while its action still holds the key, and stops sending when
the action ends. A Stop that lands before Rust registered the id is heard on the
next send, and a Stop after the end sends nothing. The wait
loop in `proc::git` polls the flag every 25 ms, ends the whole tree of the child
the way a timeout does, on every system, and returns `GitError::Cancelled`,
which the wire shows as kind `cancelled` (`GithubError::Cancelled`). A child that
exits with success while the kill lands counts as finished, never as cancelled.

A cancel cannot leave half a state: git moves the remote ref in its last step, so a
killed push leaves the remote as it was or fully pushed. The tracking ref in the
worktree can lag that, so after a stopped push the webview fetches the branch ref
once (`worktree_sync_branch_ref`, waited for 10 seconds at most), then reads the
worktree status and the pull request again (`pushSessionBranch`,
`syncBranchRefAfterStop`). A branch the remote does not have yet (`couldn't find
remote ref`) with no tracking ref is `Unchanged`, never `Failed`, so a stop before
the server took anything raises no warning. With a stale tracking ref the same
error stays a failed fetch (`fetch_branch_ref`), so `origin_ahead` keeps its
warning instead of reading the cached SHA as fresh. After a stopped create it reads the pull request again
(`openScribePullRequest`). One key covers both steps of the
create. A Stop between the push and `gh pr create` stops the next step before it
starts (`cancelIdOf` throws `CancelledError`). A create that force pushes
(`forcePush`) has no cancel key at all, so no Stop covers only half of it. Tests:
`proc::git::tests` (a long fake child and its grandchild are killed, an early cancel
still kills, a clean exit during the kill counts as finished, cancel and timeout
together, a platform that cannot kill, a late cancel is a no-op),
`proc::cancel::tests`, `github::tests` (the watch lives as long as the work),
`pushBranch.stop.test.ts`, `syncBranchRefAfterStop.test.ts`, `processCancel.test.ts`.

`spawn_streaming` is the exception: the history predictor keeps one
`git merge-tree --stdin` process open for a whole plan, so its caller owns the
lifetime.

A failure comes back as `GitError`, which serializes as `{kind, message}`. The
message carries the arguments and the stderr with URL credentials redacted.
`WorktreeError`, `GithubError` and plain `io::Error` callers map it without
changing their own wire shape.

## Git status reads

- **A git read fails closed.** Distances and the working tree are `known` or
  `unknown` with a named reason. A zero never stands in for a failed read, and
  an unknown never shows as a claim about the repository or enables a change. A
  command that changes git passes its own safety config where it is called, and
  `git()` stays unaware of config
  ([ADR 004](../adr/004-git-reads-fail-closed.md)).
- **The remote probe is a git read like the others.** `project_remote_probe`
  asks `ls-remote --symref origin HEAD` with a 15 second timeout, fetches the
  default branch only on a hit and sets `origin/HEAD`. Its four answers
  (`no-remote`, `unreachable`, `reachable-no-main`, `main-present`) fail
  closed: a timeout or a failed step is `unreachable`. It runs from
  `useBootstrapWatch` only while a project is in its first lap, on window focus
  and every 60 seconds (five minutes after three unreachable answers). That
  pace is `hostPollDelayMs`, the one backoff the host state below reuses.
- **Stage info is derived once per session.** `cachedStageInfoOf` keeps one
  derivation per session and the reads it made, and every caller (the board,
  the top bar, the sidebar, the rows) shares it. A write re-derives only the
  sessions whose reads changed
  ([typescript/state-writes.md](../typescript/state-writes.md#7-derived-facts-are-kept-per-session)).

### A host that does not answer

`hostReachability` holds one outage state per host (GitLab and Bitbucket), fed
by `refreshMountRequest`; [hosts.md](../hosts.md) → What an unreachable host
looks like owns what counts as an outage and the line under the top bar. The
rules this layer adds:

- A refresh the person asked for (`force`, or from a screen) always asks, even
  while silent refreshes are held back.
- Retry asks again for every session that already holds a request of that
  host.
- A silent refresh of a mount that already holds an entry writes the result
  only when the data differs from the stored entry, the `fetchedAt` time aside.
- A second silent refresh of the same mount while one runs is dropped. A
  refresh from a screen or a first read still writes both the pending state and
  the result.
- `noteHostAnswer` writes only when the host state changes. Its late-answer
  guard sits in a record the slice owns, which an unchanged answer advances in
  place, so an older answer is still dropped.

## Publish

`publishProject` (`store/slices/bootstrap/publishProject/`) is the one way a folder
goes online. It holds the folder for the whole time (`withFolderLease`), so no
session writes in it meanwhile. Each step runs only after the one before it:

1. **Read.** `folder_git_publish_plan` reads the files and every commit again. Its
   `listId` is a digest of every path, its state and the commit the folder is at. A list
   that changed since the person looked goes back to them (`changed`) and nothing is
   done. A file with the name of a secret in any commit needs a look first (see
   "A secret name in the history").
2. **Commit.** `folder_git_commit_all` takes the `listId` and reads again. It refuses
   another list, a staged or committed name that was not in it, and a parent commit that
   was not there when the list was read. A failure puts the folder back as it was, but a
   commit that an editor made meanwhile stays.
3. **Create.** The repository is created on GitHub, only for a new repository and
   only with the visibility the person picked. A repository that exists already is
   never taken over.
4. **Link.** `project_link_remote` writes `origin` and asks the address what it
   holds. One with branches is refused.
5. **Push.** `project_publish_main` takes the sha that step 2 answered and pushes that
   one, never forced. When the folder is at another commit it pushes nothing and answers
   `changed`: the panel shows the new list. Then it sets `origin/HEAD`.
6. **Finish.** `setProjectPlace` turns the folder into `repo` in one transaction.

- **A failure keeps the kind.** The folder still works in place, with its commit. A
  link this try added is taken back (`project_unlink_remote`) unless `main` is up.
- **Retry goes on from where it stopped.** A repository that was created is kept as
  an address, so a second one is never made. Retry sends the same commit, only while the
  plan says that it still holds the whole list (`settledCommit`). Otherwise the panel
  shows the new list and **Publish** in the place of **Retry**. When `main` is up, Retry
  only finishes.
  It sends only the ticks that the list, read again, still offers (`offeredChoiceOf`).
- **A secret name in the history** (`folder_git/history.rs`) is listed with every
  version of it, the one not committed yet included. The person reads the text and ticks
  the file. The tick is the path and the blob ids, lives while the panel is open and is
  never saved, so a changed file asks again. Rust checks it before the commit, on what
  the commit holds and before the push. A version that holds a private key or a token we
  know has no tick, and Rust refuses it whatever it is sent
  (`folder_git/secret_contents.rs`).
- **A new file that may hold a secret** (`secrets.yaml`, `prod.env`) has a row of its own
  in the list, left out until it is ticked. Its tick counts for the push too. One that
  holds a real key can't be ticked.
- **A password never leaves Rust.** The address comes back without one, and a replaced
  `origin` waits in the git config of the folder as `goodboy.previousorigin`.

`folder_git/publish_tests.rs`, `folder_git/publish_exact_tests.rs` and
`publish/tests.rs` prove it against repositories on disk;
`publishProject.test.ts` has a test for each failure.

## The version of a file you viewed

`worktree_save_viewed` and `worktree_diff_since_viewed`
(`apps/desktop/src-tauri/src/worktree/viewed.rs`) let Changes show only what is new.

- The save runs `git hash-object -w` on the files of the worktree. It writes loose
  objects and nothing else: no index, no ref, no file.
- A path outside the worktree is refused. A link, a folder, a deleted file and a file
  over 2 MB are left out.
- The diff goes from the saved object to the file on disk. An object git has cleaned
  away gives no answer, never an error.

## What a person writes in their folder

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

Tests on real repositories sit beside each file, with a second window and an agent at
work in `person_write/tests.rs`.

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

## Diff file sides

`worktree_file_sides` reads local file contents for unchanged context
expansion (`apps/desktop/src-tauri/src/worktree/file_sides.rs`).

- An omitted old revision uses the same configured merge base as the branch
  diff; an omitted new revision reads the working file. Explicit revisions are
  resolved before reading their git objects.
- The missing first parent of a root commit, and a missing file, are an absent
  side.
- The `:0` revision names the index, so staged and unstaged comparisons read
  their own sides.
- A detected rename or copy reads the old path for the old side, following the
  repository's diff configuration.
- The read rejects absolute paths, traversal and symlinks outside the
  worktree, including a missing file below an escaping symlink.
- Either side over 2 MB or 20,000 lines, or holding invalid UTF-8 or NUL bytes,
  makes the whole result too large, with no text.

The frontend loader names the worktree and revision pair, fetches once per file
and diff refresh, and discards late results after its source changes.
`features/diff/hooks/useFileSides` owns the expansion cache and retry state.

## Identifier peek

`worktree_change_facts` (`apps/desktop/src-tauri/src/worktree/change_facts.rs`)
says if Changes could take back a change to a file, and gives the text a whole
write would replace. It reads only inside the folder, up to 256 KB, and never a
file whose name may hold secrets. The permission cards and the phone read it.

`worktree_grep_word` (`apps/desktop/src-tauri/src/worktree/grep.rs`) backs the
double click on a name in a diff line.

1. It refuses a word that is not an identifier of 2 to 128 characters
   (`A-Za-z_$` first, then `A-Za-z0-9_$`) before any process starts.
2. It runs `git grep -n --column -z -w -I -F --untracked -e <word> --` in the
   worktree through the `Git` helper, with an argument array and a 3 second
   deadline.
3. It keeps the first 300 matches (`truncated` says more existed) and trims
   each line to 240 characters. Exit 1 is an empty list.

The definition guess is `features/diff/lib/definitionOf.ts`. It reads
declaration keywords for TS and JS, Rust, Python and Go, and also recognizes TS
and JS method signatures with a body on the same line and Go receivers. It does
not resolve imports or establish symbol identity across scopes. Definitions
under dependency and vendor directories or in lockfiles do not qualify, and
without a project definition the popover hides all uses.
`features/diff/hooks/useIdentifierUses` keeps only the latest answer.
