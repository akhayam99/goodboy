# Git

> **Read this when** you start a git process from Rust, change its deadline or
> its Stop, or read a status. **Not for** a git behavior that looks like a bug,
> see [traps/git.md](../traps/git.md), or where a session writes, see
> [mounts.md](../mounts.md).

Three parts have a page of their own:

- [publish.md](git/publish.md): a folder that lives only on this computer goes
  to GitHub.
- [person-writes.md](git/person-writes.md): Commit, Restore and Undo without an
  agent, and what stops the delete of a worktree.
- [diff-reads.md](git/diff-reads.md): the two sides of a file, the version you
  viewed, where a name is used.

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
(`forcePush`) has no cancel key at all, so no Stop covers only half of it.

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
  closed: a timeout or a failed step is `unreachable`. Only the bootstrap move
  asks for it.
- **Stage info is derived once per session.** `cachedStageInfoOf` keeps one
  derivation per session and the reads it made, and every caller (the board,
  the top bar, the sidebar, the rows) shares it. A write re-derives only the
  sessions whose reads changed
  ([typescript/state-writes.md](../typescript/state-writes.md#7-derived-facts-are-kept-per-session)).

### A host that does not answer

`hostReachability` holds one outage state per host (GitLab and Bitbucket), fed
by `refreshMountRequest`; [freshness.md](../hosts/freshness.md#what-an-unreachable-host-looks-like)
owns what counts as an outage and the line under the top bar. The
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
