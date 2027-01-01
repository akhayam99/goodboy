# Mount and series verbs of an agent

> **Read this when** you change or need `mount`, `series`, `pr-create` or
> `mr-create` of the query bridge: how an agent forks, switches, resolves a
> mismatch, opens a request or retries. **Not for** how any verb is called and
> its error codes, see [calling.md](../query-bridge/calling.md).

Read the heading you need: each holds its commands.

## Which mount

A session can hold several mounts of the same project. Each one has its own
worktree, branch and pull request. `mount list` prints their ids. When a command
that acts on a mount gets no `--mount`, the bridge runs it only if exactly one
mount fits. Otherwise it refuses with `ambiguous_mount`. It never falls back to
the first row.

The GitHub verbs and `gitlab mr-create` act on one mount. Most of them use the
mount the turn belongs to by default. Opening a request is the exception:
`github pr-create` and `gitlab mr-create` always need an explicit `--mount`.

A spawned turn already carries `GOODBOY_WORKSPACE_ID`, `GOODBOY_SESSION_ID`,
`GOODBOY_MOUNT_ID` and `GOODBOY_RUN_ID`; `--mount` addresses any other mount.

A child of a Lead gets a short scope instead of these commands:
`buildScopeGuard` with `isAutoChild` lists the folder it writes, the mounts it
only reads and what it never touches.

## Fork or switch

`git checkout -b` does not say what the agent meant. The worktree looks the same
whether the agent moved this line of work to another branch or started a second
one next to it. So the agent says which one it means:

- `mount switch` moves the mount and keeps earlier pull requests as history;
  `--create` also puts a new name under the workspace prefix
- `mount fork` creates another mount with its own worktree and leaves the source
  as it is

Start by reading the mounts:

```
"$GOODBOY_BIN" query mount list --json
"$GOODBOY_BIN" query mount inspect --mount <mount-id> --size --json
```

`mount list` returns records with this shape:

```json
{
  "mountId": "<uuid>",
  "sessionId": "<uuid>",
  "projectId": "<uuid>",
  "mountName": "api",
  "branch": "hl/eng-3240-auth",
  "baseBranch": "origin/main",
  "mountPath": "/path/to/.goodboy/worktrees/gb-7k2q9x",
  "isAttached": true,
  "diskState": "present",
  "revision": 3
}
```

`mount inspect` adds `head`, `safety` and an optional `size` object. Check
`head.matchesMount` before changing files. Check `safety.canRemove` and its
`blockers` before asking to remove a directory.

Fork when both lines of work need to stay. The new branch starts from the base
you name. The source mount, its directory, its branch and its request links stay
as they are.

`mount fork` is also the one way to make a branch or worktree for the session.
Name it `<type>/<kebab-desc>`: Goodboy puts it under the workspace prefix
(`feat/sensitive-paths` becomes `<prefix>/feat-sensitive-paths`, a name already
starting with `<prefix>/` stays), cuts the worktree where it keeps them and
attaches it. A branch or worktree made with `git worktree add` or
`git checkout -b` is invisible to the session. If one exists already,
`--existing` attaches the branch as it is, without renaming it, and the session
then counts and diffs its commits against the project base like any other mount.

```
"$GOODBOY_BIN" query mount fork \
  --mount <source-mount-id> \
  --branch hl/eng-3240-auth \
  --base origin/main \
  --reason "split authentication into its own request" \
  --request-id eng-3240-auth-fork \
  --json
```

The response gives `sourceMountId`, the new `mount`, its `operationId` and
`requiresNewTurn: true`. After a successful fork, stop working in the current
turn. Goodboy queues one more turn on the new mount and directory. That turn is
told that uncommitted files from the source are not there. It can then
cherry-pick the commits it wants and fix conflicts in the new place.

Switch only when the current mount is the same line of work on a different
branch.

```
"$GOODBOY_BIN" query mount switch \
  --mount <mount-id> \
  --branch hl/eng-3240-follow-up \
  --create \
  --reason "continue this mount on the follow-up branch" \
  --request-id eng-3240-follow-up-switch \
  --json
```

The response keeps the same `mountId` and `mountPath` and adds `previousBranch`.
Request links on the previous branch stay as history.

`mount activate --mount <mount-id> --request-id <id>` only changes which mount
the next turn uses. It does not move a git or provider action that is running or
queued. Those keep the mount id and revision they had when they were queued.

### What a fork does on disk

- Creating a mount for a branch name that exists locally attaches that branch, a
  branch only on origin is tracked, and a new branch is cut only when neither
  exists (`attachable_source`).
- The current turn stops, and Goodboy queues one continuation turn bound to the
  new mount. A Lead child with no open attempt gets none, and the fork is
  refused while a Lead tree of the session is live.

## Mismatch recovery

A plain `git checkout`, `git switch`, `git branch -m` or detached HEAD is never
what the agent is told to use: `mount switch --create` renames or moves a mount
under the workspace prefix and `mount fork` splits. When the worktree still
lands on another branch, the app follows it on the next status read
(`reconcileSessionBranch` adopts the observed branch and logs
`branch_switched`). Only a mismatch it cannot adopt, such as a rebase in
progress, a branch held by another mount or a detached HEAD, is noted at
inspection. Writes on that mount then refuse with `branch_mismatch` until
`mount resolve` says which branch is right.

```
"$GOODBOY_BIN" query mount resolve \
  --mount <mount-id> \
  --intent switch \
  --reason "the checkout replaced this line of work" \
  --request-id resolve-eng-3240-switch \
  --json

"$GOODBOY_BIN" query mount resolve \
  --mount <mount-id> \
  --intent fork \
  --reason "both the recorded and checked out branches must survive" \
  --request-id resolve-eng-3240-fork \
  --json
```

- `switch` keeps the mount and takes on the branch that is checked out now
- `fork` keeps the checked-out branch in the existing directory, and creates a
  second mount for the branch Goodboy had on record

Both return the updated `mounts` array. Finish any merge, rebase or cherry-pick
in progress before you resolve a mismatch.

## Pull requests and series

Opening a pull request or merge request always happens on one mount.
`github pr-create` and `gitlab mr-create` need an explicit `--mount`. They open
a draft unless you pass `--ready`, and they refresh from the provider first.
Sometimes the remote accepts the request but the answer never comes back. A
retry then finds the existing request and attaches it, instead of opening a
duplicate. These two are the only verbs that create a request. Bitbucket reads
know about mounts, but Bitbucket has no `pr-create`.

```
"$GOODBOY_BIN" query github pr-create \
  --mount <mount-id> \
  --title "Extract authentication" \
  --body "Moves the authentication boundary." \
  --base main \
  --reference-mode part-of \
  --request-id eng-3240-auth-pr \
  --json

"$GOODBOY_BIN" query gitlab mr-create \
  --mount <mount-id> \
  --title "Extract authentication" \
  --body "Moves the authentication boundary." \
  --base main \
  --reference-mode part-of \
  --request-id eng-3240-auth-mr \
  --json
```

The result contains `mountId`, `provider`, `host`, `repo`, `number`, `url`,
`state` and `created`.

Tell Goodboy about a split and its order. Do not expect it to work out a stack
from git.

```
"$GOODBOY_BIN" query series create \
  --project api \
  --name "ENG-3240 split" \
  --total 6 \
  --work-item ENG-3240 \
  --parent-provider github \
  --parent-host github.com \
  --parent-repo acme/api \
  --parent-number 90 \
  --request-id eng-3240-series \
  --json

"$GOODBOY_BIN" query series set-member \
  --series <series-id> \
  --position 1 \
  --mount <mount-id> \
  --request-id eng-3240-series-1 \
  --json

"$GOODBOY_BIN" query series set-member \
  --series <series-id> \
  --position 5 \
  --request-id eng-3240-series-5 \
  --json

"$GOODBOY_BIN" query series list --project api --json
```

A member with a mount is active. A member set without `--mount` is a planned
spot in the order. The request text Goodboy writes for a series member includes
`Part of ENG-3240` and its position. It never adds a reference that would close
the work item of that series.

### Which request belongs to a mount

Goodboy attaches a pull request to a mount only when two things are true. First,
a lookup at the provider confirmed the provider, host, repository, request
number and head branch. Second, someone chose the mount and branch explicitly. A
matching branch name alone does not prove what the user meant earlier.

### How a series shows and merges

The Branches block shows what was declared and nothing else: **Part 2 of 3** on
the row, one strip per series, and the planned positions with no mount named as
planned. **Merge in order** (`mergeSeriesInOrder`) walks the parts by ordinal,
re-reads each request through its host port, stops at the first part that is
closed, draft, conflicting, failing or waiting for changes, and merges through
the same `mergePr` verb as a single request, so a refusal reaches the person
with the host's words and a second run resumes at the first part still open. It
runs on `mergeInOrder`, the engine of the Board's merge train
([board.md](../features/board.md)), with no update, no wait and no Lead: a
series stops where the train would rebase or wait.

## Retry and cleanup

Every command that changes something takes a `--reason` and a `--request-id`.
Goodboy records the request id before the app does anything. So a socket timeout
returns `operation_pending`, not a failure, because the filesystem or the
provider may already have changed.

- After a timeout, reuse the exact `--request-id`. Never pick a new one for the
  same attempt
- A request id that already finished returns the original result
- The same id with different input is refused with `request_conflict`
- At startup, Goodboy brings recorded operations back in line with the worktree
  and the database

Read the record back before deciding what to do next:

```
"$GOODBOY_BIN" query mount operation --request-id eng-3240-auth-fork --json
```

Unmount through the bridge instead of deleting a folder:

```
"$GOODBOY_BIN" query mount unmount \
  --mount <mount-id> \
  --reason "merged and approved for cleanup" \
  --request-id eng-3240-auth-unmount \
  --json
```

The response sets `disposition` to `removed`, `missing` or `kept`, with a reason
when it is kept. `--keep` detaches the mount and leaves its directory on disk.

Cleanup refuses while something uses the directory or work would be lost
([cleanup.md](../mounts/cleanup.md#one-refusal-policy)), and its size estimate
includes dependency directories. A directory with uncommitted work that has to
be detached keeps its record, so it stays visible for a later cleanup.

Removing a worktree never deletes its local branch, so `mount attach` can make a
new worktree from it.

## After a restart

Mount rows, request links, operations and series all survive a restart. When the
app loads its state back, a missing folder is marked unavailable. It is never
offered as a mount an agent can run in. If the branch still exists,
`mount attach` recreates its worktree.
