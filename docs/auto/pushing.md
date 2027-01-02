# Pushing a Lead's work

> **Read this when** you change why a child of a Lead cannot push, how Goodboy
> pushes a writer's work after its checks, a force push with its backup, or
> **Undo force push**. **Not for** the rows that hold a push for your answer
> ([publish.md](publish.md)) or the bridge verbs themselves
> ([query-bridge.md](../query-bridge.md)).

## Children never push

Only Goodboy pushes, and only after its own steps. The boundary is the query
bridge.

1. `readTurnStream` marks a child's spawn `isAutoChild` (`isAutoChildTurn`: the
   agent has a stored delegation, whoever started the turn, or the turn is a
   delegation with a confined role other than `auto`).
2. `turn_spawn` refuses an `isAutoChild` spawn with no child role, and a git job
   on a CLI other than Claude (`ensure_auto_child`), and records the pid it
   starts until it ends (`spawn_turn` in `query_bridge/auto_child.rs`).
3. `dispatch` refuses, before any host call, every `Access::Publish` verb whose
   socket peer descends from that pid. The pid comes from the socket, never from
   a run id in the request.

| Host      | Refused verbs                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------- |
| GitHub    | `push`, `pr-create`, `pr-ready`, `pr-merge`                                                          |
| GitLab    | `mr-create`, `mr-approve`, `mr-unapprove`, `mr-merge`                                                |
| Bitbucket | `pr-approve`, `pr-unapprove`, `pr-request-changes`, `pr-unrequest-changes`, `pr-merge`, `pr-decline` |

The child reads `auto_child_act` and "Goodboy pushes after its checks. Say in
your report what should be pushed." Reads, comments, thread replies and resolves
stay open. A hand started turn keeps every verb; a process from no recorded turn
is refused `caller_unknown`. An Implementer's default done-when ends "Nothing is
pushed." This holds for every Auto child, on every provider.

No child env holds a git host token: `apply_git_host_access` in `turn.rs` removes
every name in `HOST_TOKEN_ENV` (`GH_TOKEN`, `GITHUB_TOKEN`, the GitHub
Enterprise pair, `GITLAB_TOKEN`, `GITLAB_ACCESS_TOKEN`) and never adds the
workspace token, so the publish step runs in Goodboy with Goodboy's
credentials. Bitbucket
credentials never leave Goodboy's store. Reads go through the bridge.

A child's prompt carries no push, fork or switch line: its scope guard
(`buildScopeGuard` with `isAutoChild`) names the folder that is its own, the
mounts it only reads and what it never touches, and its integrations guard
lists no refused verb.

Two backstops sit behind the boundary and are not the boundary:

- a git config in the env (`GIT_CONFIG_*`) that makes any push fail: pushurl
  `goodboy-blocked://auto-child` on `origin`, and a `pushInsteadOf` rewrite of
  every `https://`, `http://`, `ssh://`, `git://` and `git@` URL (a test runs a
  real `git push`);
- Claude deny rules `Bash(git push:*)`, `Bash(git push *)`,
  `Bash(*--no-verify*)`.

A child with a shell runs as your OS user. One that undoes the config on purpose
or calls `gh` or `glab` with your login is not stopped; the remote watch shows
the branch moved ([results.md](results.md#remote-watch)).

## Publish

A delegate child of role implementer or CI fixer may carry `publish`: `"push"` or
`{"mode","reviewer"}` (`parseDelegatePublish`,
`packages/core/src/auto/publish.ts`). `"force"` and `changesContent` are still
read and mean nothing: `pushKindOf` (`packages/core/src/auto/pushKindOf.ts`)
picks the kind from origin, as below. The request hash (`hashDelegateChildren`) keeps a constant `false` in the place
of the field an earlier release hashed, because a stored hash is compared with a
fresh one when a request replays after an update (`admit.ts`).
A scribe or read-only role is
`spec_invalid`; a retry drops it and keeps the push of its first attempt. It is stored in `request_json.publish`.
At the settle `planPublish` writes `result_json.verified.publish`
(`ResultPublish`), outcome still `completed`.

### A permission rule that says no

A rule of the person on `git push` holds Goodboy's own push in a run too, at every
level. The push waits as `awaiting_confirm`, and the ask and the Lead's line name the
rule: `A permission rule forbids "git push"`. The answer counts for that push only.

- `readHoldingRules` reads the deny and the ask rules that apply: for all
  workspaces, this workspace, this project or this session. An ask rule counts like
  a deny. An allow rule changes nothing, not even beside a deny.
- `ruleAgainstOf` (`packages/core/src/permissions/`) compares each rule with the ways
  to write the command: plain, with flags, with the branch, as a verb of the app's own
  tool. So `git push`, `git push *`, `git *` and a rule on every command hold it. A rule
  on `git push --force` holds a force push only, and one that names another branch
  holds nothing.
- `planPublish` asks when it plans, and a remembered force push answer does not count
  then. `pushSettledPublish` asks again right before the push, for a rule saved
  meanwhile. Rules that can't be read hold the push.
- A push you press yourself goes as it always did: **Push**, **Push now**, and the
  Branch page. **Retry push** on a force push is planned again, so a rule asks again.

### The kind of push

`planPublish` reads origin (the start read, or a fresh one on a retry) and asks
`pushKindOf`:

| Origin                                               | Kind                                             | Record `mode` |
| ---------------------------------------------------- | ------------------------------------------------ | ------------- |
| no such branch                                       | first push, plain and pinned                     | `push`        |
| not read                                             | plain push, git refuses what is not fast forward | `push`        |
| the checked sha, or an ancestor of it (`isAncestor`) | plain push                                       | `push`        |
| any other commit                                     | lease push on the sha read, with a backup        | `force`       |

It is the same on GitHub, GitLab and Bitbucket: one `git push` for all three. A
lease push of a branch the run adopted asks, unless you answered an earlier one of
the same branch in the same session with the box below.

The start read of origin names the branch the push will target
(`delegation.target.branch`), and a plan whose read was for another branch holds,
retry off, "origin was read for X at the start, but the push targets Y". The
push always goes to that stored branch, so a branch the agent renamed or
switched during its run changes neither the target nor the lease.

`droppedCommitsOf` (`packages/core/src/auto/droppedCommitsOf.ts`) judges what a
lease push would remove from origin, over three ranges read through
`readCommitRange`: on origin and not in the new head (`sha..origin`), in the new
head and not on origin (`origin..sha`), and on origin and not in the start head
(`startHead..origin`). A commit of the first range is carried when the second
holds one with the same author and subject. Then:

- A commit of another author that is not carried refuses, retry off, "this push
  would drop commits of another author from origin". That includes a colleague
  commit that was in the start head and that the agent removed or squashed.
- A commit by the same author that is on origin, is not in the start head and is
  not carried always asks, at any level. The record carries `unseenCommits` and
  the row reads "N commits on origin are not in this branch".
- Own commits of the start head that were squashed or reworded add no ask: the
  own diff rule covers them.
- A range that cannot be read, or an author that cannot be read, asks and never
  goes free.

### The gate

`publishGateOf` holds when the agent did not close with `done`, ended in error,
or has `red` checks; `not_checked` and no verdict pass. "Not pushed: the checks
are red" is retryable only for red checks. The rows add their own hold
([publish.md](publish.md)).

### A plain push

The pushed sha is `checksRun.commit`, else the end head, and nothing is sent
before the attempt settles.

1. `planPublish` records `pushing` ("Pushing <branch> at <sha>").
2. `pushSettledPublish` claims it in one guarded statement
   (`claimAutoAttemptPublishStatement`: attempt and tree at that generation, not
   stopping, this window's lease) inside the per worktree queue
   (`publishQueue.ts`, shared with `publishAct`).
3. Only a claimed record goes through the `pushBranch` port
   (`sha:refs/heads/<branch>`).

A failed claim writes "Auto moved on or stopped before the push, so nothing was
pushed", retryable. The result lands on the attempt and, once the batch joined,
on the delegation (`followAutoDelegationPublishStatement`).

Recovery lives in `settledPush/`. `recoverTree` resumes an unclaimed `pushing`
record under the new owner and turns a claimed one into a retryable failure (the
retry reads the branch online first). `sweepStalePushing`, run by
`createPushSweep` from the runtime's first tick without holding it, does the same
for trees that never recover (done, finished, stopped); a row that fails to
settle is reported and the sweep goes on.

A confirmed record carries `startedAt` (written by the claim and by `pushRow`),
and `pushSettledPublish` leaves it alone
for `PUSH_LIVE_WINDOW_MS` (100 minutes: three git network timeouts plus a
margin), since another window may still push it. The sweep scans
`auto_attempts` once per boot, and once more after that window only when it met
such a record. No `startedAt` counts as old.

No push of a closed process can be alive. The launch id (`turn_launch_id`) starts
with the process start in milliseconds, and `knownLaunchStartMs` reads it once
`startAutoRuntime` has asked for it. A `pushing` record whose `startedAt` is
before that time is interrupted (`isPushInterrupted`): the sweep settles it at
once instead of waiting for the window, and every reader sees it through
`readInterruptedPush` as a failed, retryable push (`leadPushMomentOf`,
`publishRowsOf`, `publishAct`). So the branch shows Push again, the card offers
**Retry**, and `publishAct` accepts `retry` on it (any other act is refused).
The retry reads origin first, so a push that did land reads as pushed. A push
started after the process start, by any window of it, stays live. While the
launch time is unknown a record keeps its old reading.

### A force push

A lease push, the only kind that rewrites origin. A branch not online at the
start is never one: it is a first push, a plain pinned push of the checked sha
with no backup, no lease, no force card and no **Undo force push**.

1. It needs the online sha read at the attempt's start (`baseline_json.remote`).
2. It keeps a backup ref of that online sha (`history_backup_create`, kept stamp,
   so the History prune never drops it), and one of the start head when it
   differs. A backup that cannot be kept holds with "Fetch the branch and try
   again".
3. It compares the branch's own diff on its base at the start with the own diff
   at the checked sha (`readOwnPatch`, `ownDiffFilesDifferOf`: the changed lines
   of each file, so a rebase onto a moved base is the same own diff). Same: the
   push goes on under the level and the rows. Different: the record carries
   `differingFiles`, the row reads "N files differ from the start" (`publishFactsOf`,
   the words of the row and of `publishTextOf`), and the
   push is always asked, at any level. A diff that cannot be read holds, retryable.
4. It waits as `awaiting_confirm`: one **Force push** / **Don't push** row per
   batch (`PublishRunRow`, rows from `publishRowsOf`), one `publish` bridge call
   for every id.

The row stays for the life of the push.

- `pushRow` saves `pushing`, `isConfirmed` true, before the push, so a reload or
  a second window shows **Pushing**. The save lands only while the record is in
  the state the act read (`expectedState` of
  `patchAutoDelegationPublishStatement` and its attempt twin), so two windows
  cannot both push; a late answer is quietly refused "This push is already under
  way."
- If saving the result fails, `settleRow` retries once, then writes a retryable
  failure "The push ran but its result was not saved. Retry the push to check
  the branch online", so the card never stays on **Pushing**.
- Then one line per branch (`publishLineOf`, the words of the `DelegationResult`
  chip): pushed with **Undo force push**, "Not pushed", or a danger notice with
  **Retry push**. The notice reads one sentence per class of failure
  (`pushFailureReasonOf`: the project's hook, the remote's own rules, agent not
  finished, red checks, origin changed, origin unreadable, access, network, or "The push didn't go through" for the
  rest) and keeps the raw output of git behind its detail. A message the app wrote
  itself has no detail.
- A failed row raises no toast, nor does a refused answer whose record no longer
  waits for that act (`isPublishOpenOf`). That check reads the store after
  `loadAutoTrees`, so a reload in flight can swallow or add one toast.
- A failed force row stays once you acted (`isConfirmed` or `tries > 0`). A first
  plan held before anyone was asked shows only the chip.

### The floor under every force push

`lease_refusal` (`apps/desktop/src-tauri/src/push_guard.rs`) runs before any lease push, and fails it, on
both paths that can send one: `git_push_with_lease` (the UI, History, Branch
page and `executePublish` all call it) and the bridge verb
`query github push --force-with-lease`. It refuses when the branch is the
repository default or the base branch of the mount (`base_branch` of the
`session_worktrees` rows whose folder is the push folder, read in Rust, never
sent by the page). A plain push is never touched.

- The default is read without a network call from `refs/remotes/origin/HEAD`.
  When it is missing, origin is asked with `ls-remote --symref origin HEAD`
  (`asked_default`), and every one of `main`, `master`, `develop` and `trunk`
  that has a remote tracking ref is protected too.
- When origin does not answer or names no default, every force push is refused,
  a known base branch included, with "run `git remote set-head origin --auto`
  once". A plain push still works.
- The bridge verb never sends a bare `--force-with-lease`. It needs a remote
  tracking ref (the branch was pushed before), reads origin with `ls-remote`,
  refuses when origin differs from that ref, and sends
  `--force-with-lease=refs/heads/<branch>:<sha>` with that sha
  (`expected_origin_sha`).
- Scope: Goodboy's own paths. A shell that runs the real `git push --force`
  is not stopped by this floor; there is no `git` shim.

### executePublish

`executePublish` reads the online sha first: already the checked sha means
pushed, nothing sent. Otherwise `pushWithLease` sends `<sha>:refs/heads/<branch>`
(`sourceSha`, `lease_push_args` in `github.rs`) with the lease on the recorded
online sha, never the branch name or HEAD, so a commit made after the checks is
not pushed.

- An unclassified failure reads the online sha back before writing anything. A
  lost lease reads "Origin changed. Check it again, then push."
- A failure whose output is the project's pre-push hook (`isPrePushHookFailureOf`:
  "failed to push some refs" with no rejected ref, no `fatal:`) is not retryable
  and is titled "The project's pre-push hook failed", the hook lines under it.
  The Lead digest adds "Checks red: pre-push hook" and the verdict reads not ok
  (`isHookFailureOf`), so it sends a fixer.
- Any other failure is retryable once (`PUBLISH_MAX_TRIES`). **Retry push** plans from
  the record's sha and stored exit, never the head of now. A force retry reads
  origin again, keeps a new backup and waits for a new **Force push**; a plain
  retry pushes the recorded sha again.

### The branch while the Lead pushes

`leadPushMomentOf` (`apps/desktop/src/store/slices/auto-view/leadPushMomentOf.ts`) reads only the
trees in the store, which every window reads from the database. It returns the
moment of a mount, in a tree that is not `stopping` or `stopped`, and the latest
moment wins:

- `working`: a delegation that targets the mount is starting, running or paused
  with a `publish` in its request;
- `waiting`: a settled record is `awaiting_confirm`;
- `pushing`: a settled record is `pushing`.

It lets go (null) when the record settles or the tree stops. `isLeadPushingOf`
is that moment `!== null`. Then:

- the mount facts carry `isLeadPushing`, and `mount.push`, `diff.push` (the one
  `pushAction`, Force push included), `mount.rebase` and `diff.rebase` are not
  offered;
- `LeadPushingNotice` on the Branch page reads "The Lead pushes this branch when
  its agent finishes" (working), "The Lead waits for you to confirm this push"
  (waiting) or "The Lead is pushing this branch" (pushing). The waiting notice
  carries **Review the push**, which opens the ask the way the needs-you row does
  (`openAttentionTarget`, reason `auto-needs-you`). It holds no confirm control, so
  the answer stays on the row of the chat;
- the push suggestion of the session is not made for that mount.

### Remembering a force push answer

A force push ask on an adopted branch has a second button, "Force push, don't ask
again", whose tooltip names the branch and the session. It shows for one branch
whose ask has no fact (no differing files, no commits on origin the run never saw).
`confirm` then carries `isRemembered` through the port.
`publishAct` keeps the answer after the confirm is accepted, in `workspace_values`
under `push.forceAllowed`, a JSON list of `{ sessionId, projectId, branch,
allowedAt }` (`packages/db/src/queries/force-allowed.ts`, no migration).

- `planPublish` is the one reader (`isForceRemembered`, from
  `readIsForceRemembered`): a remembered force push of that session, project and
  branch is not asked, whatever the level says. A fact ask (files changed since
  the start, commits on origin the run never saw) and the floor of the Rust guard
  ask or refuse as before.
- Never kept for the base branch of the mount or for `main`, `master` or `trunk`.
  The answer says "This branch always asks, so nothing was kept".
- One entry per session, project and branch, newest last, 200 at most: the
  oldest goes out. Writes compare the old value, so two windows cannot overwrite
  each other.
- Archiving or deleting a session removes its entries (`archiveSession`,
  `purgeSessionForDelete`); unarchiving does not bring them back.
- A write that fails shows "Couldn't remember this answer" with the cause, and the
  force push goes ahead this time only.
- There is no undo for the answer: it ends with the session. **Undo force push**
  still restores the branch. A second window reads the same value, so its next
  force push of that branch in that session goes without asking too.

### publishAct and Undo force push

`publishAct` (`confirm`, `decline`, `retry`, `put_back`) runs in one keyed
queue per worktree, writes guarded by generation and answers one
row per branch, so two of four branches can succeed.

**Undo force push** pushes the backed up sha (`leaseSha`) with the lease on the
pushed sha. A lost lease, or a read back that does not show the backup online,
changes nothing and keeps the button. Only after origin is back does it move the
local branch with the History restore, and only when the head is still the
pushed sha; otherwise the card says the local branch was left as it is, and why.

Auto reads the line in the digest ("Pushed ...", "Not pushed: ...", "Waiting
for you to confirm ..."); a later click does not send it again.
