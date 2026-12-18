# Which job the Lead picks

> **Read this when** you change how a Lead chooses a job for a child: the
> capability table in its prompt, the `JOBS` table, a permission set, the brief a
> child reads, the Scribe or the Git job, or the branch facts a scout gets.
> **Not for** what a role is ([concepts.md](../concepts.md)) or which provider a
> child runs on ([providers.md](providers.md)).

## The JOBS table

One record per job, `JOBS` in `packages/core/src/auto/jobs.ts`. Ten jobs: scout,
planner, investigator, reviewer, implementer, tester, docs, scribe, ci-fixer and
git. A record holds the permission set, the model tier, when the Lead picks the
job, what is its own and what is not, the artifact it owes, its default done-when
and expected output, and where to send work that is not its own. Everything below
is generated from it, so nothing drifts: the tool flags, the brief a child reads,
the menu in the Lead's prompt, the marked actions a job may write and the rung of
its model.

Thirteen names start a job: the ten, plus `reader` (scout), `builder`
(implementer) and `rewriter` (git). `developer`, `debugger`, `qa` and the other
aliases, and a name one or two letters off, start the nearest job, and the start
line says "started as X, you wrote Y" (`nearestAutoDelegationRole`). A wrong job
name is never refused. A stored `rewriter` row reads as git (`autoJobOf`).

Four permission sets, held by the app on every provider:

| Set       | A job holds                                                              | Marked actions                                                  |
| --------- | ------------------------------------------------------------------------ | --------------------------------------------------------------- |
| `read`    | Read, search, read commands, run checks                                  | none                                                            |
| `text`    | The same, plus the text the app publishes                                | pull request title and body, comment, reply, resolve            |
| `write`   | `read` plus edit, commit; a push goes through the publish path           | none                                                            |
| `history` | `read` plus history and branch commands, run by the job in its own shell | retarget, close, remote branch delete, branch rename, area drop |

| Job                           | Set       | Tier     |
| ----------------------------- | --------- | -------- |
| scout                         | `read`    | light    |
| investigator                  | `read`    | checker  |
| planner                       | `read`    | planner  |
| reviewer                      | `read`    | reviewer |
| implementer, tester, ci-fixer | `write`   | builder  |
| docs                          | `write`   | light    |
| scribe                        | `text`    | light    |
| git                           | `history` | light    |

A tier turns into a rung by step size, and a rung into a model and an effort per
provider ([providers.md](providers.md)).

## Prompt rules

These are prompt rules: a test proves the prompt holds each row, not that the
model follows it. The set flags and the marked-action check are what the code
enforces.

### CAPABILITY TABLE

The system prompt (`packages/core/src/auto/prompt.ts`) carries one table of the
jobs the Lead can start (`autoCapabilityTable`, built by `jobsMenuOf`): one line
per job with its set and when to pick it, then one line per set. Diagnosing a
failure goes to an investigator, tests to a tester, text about code to docs, code
changes to an implementer, the pull request to a scribe, a failing check to a CI
fixer, and a rebase, squash, reword, retarget, pull request close, remote branch
delete or force push to git. A line above the rows says that a reviewer always
joins a force push. The prompt stays under 1,500 words at every level, which
`leadVoice.test.ts` holds. Next to the never-stop rule, the prompt says no agent
does every job: asked for one, the Lead says so in one line and splits the work by
job.

The Lead reads the code itself and sends a small change to one light writer
([the Lead's tools](../auto.md#the-leads-model-and-tools)). When it says what
happens next it names the hand over by its job. It writes as "I" and follows the
six rules of the Lead voice ([tone-of-voice.md](../tone-of-voice.md#lead-voice)).

### The brief of a job

A child reads one block generated from its row (`jobBriefOf`): a line with the
job and the area, what is its own, what is not, and what its set lets it do. The
last line says that work needing what is not its own is not done and does not
fail: the child does its own part, then crosses to the right job (see
[Crossings](#crossings)) and names the jobs the row sends it to. Nothing about a
crossing can fail a child.

A `write` job brief carries `AUTO_DEPENDENCIES_RULE`: the app already installed
the mount from its lockfile ([mounts.md](../mounts.md#a-new-worktree-starts-usable)),
and when a check still reports missing dependencies the job installs from the
lockfile with the project's package manager in its own mount, even if its task
or guidance says not to install, and writes one note line saying so. It never
links or copies `node_modules` or a `.env` from another checkout, and never
passes `--no-verify` to a commit. When the dependencies row asks, the
launch guard adds its section after it
([launch-guard.md](launch-guard.md#the-brief-and-the-ask)). The expected output
names the marked actions the job may write and no other (`jobExpectedOf`).

## Crossings

A child that meets work outside its job asks for the right job with one
command: `"$GOODBOY_BIN" agent run --job <job> --area <area> "<1 to 3 lines>"`.
Without the command it ends its message with
`<<agent job="<job>" area="<area>">>the brief<</agent>>`. The app picks one of
three paths and the child never sees an error:

- **Sub-agent.** The job sits at or below the caller's permission set (read,
  text, write and history rank 0, 1, 2 and 2) and works in the caller's own area,
  or it is a reader in any area. It starts now under the caller's OK, with no
  Lead turn. The command waits and prints the report (2000 characters). The
  files it changes leave the caller's diff.
- **Handover.** The job ranks above the caller (a scribe asking for code), or the
  change is in another area, or the ask came as a marker after the turn ended.
  The command prints who has it: "The Lead has it as h3: go on without it." The
  ask is filed as a line, `h3 from d14 scribe: implementer in payments-api:
<brief>`, and waits in the Lead's ledger. The Lead starts it as written with
  `{"action":"delegate","handover":"h3"}`. Any other field overrides the line.
- **Noted.** A sub that asks is answered "noted for your parent: go on".

The code is `packages/core/src/auto/crossing.ts`: `crossingPathOf` picks the path,
`parseCrossingMarkers` reads the marker, `handoverLineOf` writes the ledger line
and `expandHandoverText` fills the Lead's `handover` field.

## A job is not guessed from words

The app does not scan the words of a task for a narrower job. An implementer
briefed to write tests starts as an implementer, and the brief tells it to hand
what is not its own to the right job. A scout told to run the tests starts and
runs them, since every set holds checks. A child marked `"userAsked":true` is
started as written.

## Reviewer verdicts per question

A review the user asked with questions goes to the Reviewer with those questions
copied verbatim as a numbered list in the task. The Reviewer answers each number
in its own line: `yes`, `no` or `not checked`, then the search, test or
`file:line` behind it. A question it did not test is `not checked`, and a verdict
with no evidence counts as `not checked`. The Lead's next reply answers each
number from those verdicts (`REVIEW_QUESTIONS_NOTE` in `jobs.ts`, the review rule
in `delegationRules` in `prompt.ts`, the `review-asks` row of the Lead eval).

## Reviewer floor

The `reviewer` row says it judges diffs past `AUTO_REVIEW_FLOOR_LINES` (200)
lines or protected files. The prompt carries that row, and `leadVoice.test.ts`
holds its word budget. The app tells the Lead when it is not met: a new Reviewer
still starts, with the advice `review_small`, when the writers that settled after
the last Reviewer changed at most 200 lines, touched no protected file and none
is a force push (`reviewWorkOf` and `reviewRefusalOf` in `reviewGate.ts`, read by
`reviewGateRefusalOf` from `resolveDelegateChild`). A revise, a retry and a
continue skip the check.

The floor never stops a review the user asked for. It is skipped when the child
carries `"userAsked":true` and the latest user message asks for a review
(`isReviewAskedIn`), and when the child names a `model` the latest user message
names (`isModelNamedIn`). A flag with no ask behind it, or a model the user never
wrote, leaves the floor on.

When the brief names a pull request (`#123`, `pull request 123`, a `/pull/123`
link) or the branch of a mounted folder, the floor measures that diff instead of
the recent writers: the committed diff of the mount against its base branch
(`readReviewPatch`, `namedReviewMountOf`, `reviewWorkOfPatch`). An empty diff, or
a mount with no base branch, admits the Reviewer, since the app cannot call it
small. A failed read is an error, never a silent pass.

The advice says what to do next time: send `"userAsked":true` when the user
asked, since a review of a small change is optional otherwise. It never says to
review it oneself, and the Lead has no way to read the diff: a Scout reads and
reports. The size is unknown, and the Reviewer starts, while a writer is
unsettled, when the same block starts a writer (a retry of one included), and when
a writer left no line count.

The count is the committed diff, and a writer commits its work. The protected
files are the ones the attempt changed (`ownership` `attempt`, capped at 50), so a
file that was already dirty is not seen. A Reviewer that failed, was stopped, was
blocked or timed out does not move the cut.

## Scribe

A Scribe is a `text` job (m232 widens the role CHECK of `auto_delegations`). It
writes `<<pr-title>>` and `<<pr-body>>`, and marked host actions:
`<<pr-comment>>text<</pr-comment>>`,
`<<thread-reply id="PRRT_...">>text<</thread-reply>>` and
`<<thread-resolve id="PRRT_...">><</thread-resolve>>`. It never writes to the
host itself: Goodboy publishes each action through the mount's host with the
workspace credential (`performHostAction`, GitHub first; GitLab and Bitbucket
report the action as unsupported). Each action carries a key over the tree, the
action, its target and its body, written as a marker in the comment, so a retry
finds it and does nothing. The Lead reads one line per action. At most
`AUTO_HOST_ACTIONS_MAX` (20) run in one turn; the rest are not dropped in silence:
`hostActionsLeftOutOf` counts them and the Lead reads how many were not published
and hands them to another scribe. The brief tells the scribe to read thread ids
and their state with `"$GOODBOY_BIN" query github pr-comments`, which reads every
page, and never to stop on a list that looks partial. A Scribe that ends with host
actions and no title or body succeeds; one that ends with neither fails. When it
ends completed with text, `finishAttempt` calls the `publishScribePullRequest`
port, through `resumeScribePullRequest` and `openScribePullRequest`, the Branch
page's path (draft, the repository's base, never a second request on a branch
that has one).

- Auto reads "Pull request #421 is open: <url>".
- A failure fails the delegation with `createPrFailureText`, a sentence the
  person can act on, shown with Retry (`delegationReasonTextOf` lets it through
  because it starts with a capital). A retry opens it once.
- The base is a branch name from `requestBaseBranchOf`, so a mount storing
  `origin/main` opens against `main`.
- The push and pull request rows can hold it ([publish.md](publish.md)).

A marked action runs only when the job's row holds it (`canJobEmitMarker`, read
by `scribeHostActionsOf`): a retarget, close, delete, rename or drop written by a
scribe, or a comment written by git, is not run.

## Git

The Git job is the `history` set. It moves branches and history and never edits
file contents. It runs every history and branch command itself in its shell: add,
commit, rebase (never interactive), reset, cherry-pick, restore, switch, checkout,
branch (create, move, delete), revert, stash, merge and tag (`HISTORY_GRANTS`),
and it runs checks. A command its grants miss is a bug in the grants, never a
reason to hand the task to another job: a child that returns with `needs="shell"`
and a denied call recorded for its turn gets `command_denied`, with a hint that
does not reroute the task. It does not
push: `"publish":{"mode":"force"}` on its child goes through the publish path,
with the backup and the confirmation of a force push
([pushing.md](pushing.md#a-force-push)), and a raw `git push` stays denied.
`rewriter` is an alias: a task named for it starts as git.

It writes five marked actions. Three go through the mount's host with the
workspace credential (GitHub first; GitLab and Bitbucket report them as
unsupported). Two are local, `<<branch-rename>>` and `<<area-drop>>`, and run on
any host. A scribe's marked actions and the Git job's are
separate: each job runs only its own.

The Git job runs only on Claude, the one CLI whose shell can be limited to git
commands. Another provider would start it read-only, so the routing leaves it out
with the reason "cannot limit its shell to git commands", and the spawn refuses it
there too.

- `<<pr-retarget base="main">><</pr-retarget>>` changes the base of the pull
  request on the mount. A base that already is the target reports `already`, so a
  retry does nothing. The old base is kept and the change shows an **Undo** that
  puts it back only while the new base is still in place.
- `<<pr-close>><</pr-close>>` closes the open pull request of the mount and keeps
  its branch. It runs at once, with no ask, because a closed pull request can be
  reopened. It goes through the same path as the Close button and records
  `pr_closed`. A failure leaves the pull request open and the error goes back to
  the Git job and the Lead. `gh pr close` stays denied for every job; the marker
  is the only way.
- `<<branch-delete name="old-branch">><</branch-delete>>` never deletes at once.
  The host refuses it for the default branch and while an open pull request uses
  the branch as its head or base, and the message tells the Lead to retarget
  first. Otherwise it raises a `branch_delete` ask (Delete / Keep it) that says it
  can't be undone. Allow claims the ask first and deletes after it, so a Stop that
  lands before deletes nothing, and a failure puts the ask back, so it can be
  retried.

- `<<branch-rename from="old-name" to="new-name">><</branch-rename>>` renames a
  local branch through `branch_rename_checked` (`git branch -m`, refused when the
  old name is missing or the new one is taken), also while a worktree holds it.
  The mount that holds the branch keeps it: the app finds it by the stored name
  or by the branch its folder is on, writes the new name and keeps the branch
  origin. The pull request link and the remote copy are not renamed. It reports
  one line, `Renamed the branch a to b in <area>`.
- `<<area-drop mount="m1">><</area-drop>>` takes a mount id or an area name. It
  unmounts the area, removes its folder (the folder must go, a kept folder fails
  the action) and deletes its run branch, only when the app created that branch
  and its remote copy is absent. A branch that is pushed, adopted or was not
  created by the app stays, and the line says so. A second drop reports
  `already`. It reports one line, `Dropped <area>: ...`.

Every turn the Lead reads each mount's branch from its folder, so after a rename
made by an action or outside the app, MOUNTS, the targets and the facts show the
name the folder is on now. A detached head or a failed read keeps the stored name.

A branch name is checked (`isHostBranchName`) in the marker, in the host call and
in the `gh` allowlist (`api-pull-base`, `api-branch-delete`), so a hostile name
never reaches the host. m263 widens the role CHECK of `auto_delegations` with
`git` and the kind CHECK of `auto_grants` with `branch_delete`.

## What each job may do

The capabilities of a set, `AUTO_SET_CAPABILITIES` in
`packages/core/src/auto/roleCapabilities.ts`, are the one table every other rule
reads (`jobCapabilitiesOf`, `roleHasCapability`).

| Capability            | What it is                                                                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `readFiles`           | Read files                                                                                                                                                                                                                      |
| `search`              | Grep and Glob                                                                                                                                                                                                                   |
| `readCommands`        | `git log`, `diff`, `show`, `status`, `merge-base`, `branch`, `ls-remote`, `fetch`, `rev-parse`, `rev-list`, `ls-files`, `blame`; `gh pr view`, `diff`, `list`, `checks`, `gh issue view`, `list`, `gh run view`, `gh api` (GET) |
| `editFiles`           | Edit, Write, MultiEdit, NotebookEdit                                                                                                                                                                                            |
| `runChecks`           | Tests, lint, typecheck and build scripts                                                                                                                                                                                        |
| `commit`              | Stage and commit                                                                                                                                                                                                                |
| `pushBranch`          | Push the branch, only through the publish path and its lease; a raw `git push` is always denied                                                                                                                                 |
| `writeToHost`         | Write pull request text, comments and thread replies; Goodboy publishes them, the job has no shell write                                                                                                                        |
| `retargetPullRequest` | Change the base of a pull request through the host; Goodboy performs it, the job has no shell write                                                                                                                             |
| `closePullRequest`    | Close the open pull request and keep its branch through the host; Goodboy performs it, the job has no shell write                                                                                                               |
| `deleteRemoteBranch`  | Delete a remote branch through the host, only after the user allowed it; Goodboy performs it                                                                                                                                    |
| `merge`               | No job holds it                                                                                                                                                                                                                 |

| Set       | Holds                                                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `read`    | `readFiles`, `search`, `readCommands`, `runChecks`                                                                           |
| `text`    | the `read` row plus `writeToHost` (published by Goodboy, no shell write)                                                     |
| `write`   | the `read` row plus `editFiles`, `commit`, `pushBranch`                                                                      |
| `history` | the `read` row plus `commit`, `pushBranch`, `retargetPullRequest`, `closePullRequest`, `deleteRemoteBranch` (no `editFiles`) |
| the Lead  | Not in the table: it keeps `Read`, `Grep`, `Glob` and no shell                                                               |

`roleToolFlagsOf` turns the set of a job into the Claude flags of its turn. A
`write` job keeps its tools and takes only the denies (`git push`, the host
shell, `--no-verify`, an interactive rebase, `gh pr merge`). Every other set gets
`--tools Read,Grep,Glob,Bash` and runs in `default` mode, so a command no pattern
allows is refused. Its `--allowedTools` patterns are the read commands
(`READ_COMMAND_GRANTS`), the app's read-only query verbs, the check scripts of
the package managers, `cargo`, `go` and `pytest` (`CHECK_GRANTS`) and, for
`history`, the history and branch commands (`HISTORY_GRANTS`). Its
`--disallowedTools` patterns are `git commit` and the other index and history
commands without `history`, `gh pr edit`, `gh pr comment`, every `gh api` write
flag and `graphql`, `git --output`, `git push`, `--no-verify`, an interactive
rebase and `gh pr merge`. `readTurnStream` sends the flags as `roleTools` for an
Auto child turn only (`roleToolsOf`); `providers/cli_args.rs` applies them on
Claude and never for the Lead, and a test there reads the sets from `packages/core/src/auto/jobs.ts`.
Other CLIs keep their own read-only or write mode and the brief lines.

No code reads the words of a brief to refuse a job: a command in a task never
refuses it. A child that returns with `needs="writer"` gets `needs_writer`, and
its result tells Auto to start an implementer in the same area with the report as
input. A child that returns with `needs="shell"` gets `command_denied` only when
the app recorded a denied tool call for that turn (`deniedCallsOf`, read through
`readDeniedCalls`, kept in `result_json.verified.deniedCalls`). A second job would
be denied the same command, so the result names the recorded denials and says to
use `"publish":"push"`, a scribe, or a marked action of the git job
(`deniedLineOf` in `result.ts`). With no recorded denial the reason is
`needs_shell`: the result gives the child's request as its own claim, says the
app saw no denied command, and tells the Lead to state no cause. The app never
writes a cause it did not see. The reasons `no_shell` and `missing_tool` stay only
on rows written before the jobs table and are worded by `delegationReasonTextOf`
as what the child reported.

A job that owes an artifact and wrote it, then returned with `needs` of `shell`,
`writer` or a role, delivered its result with a note: the outcome is `completed`
with reason `delivered_with_note`, never failed or blocked
(`resolveDelegationOutcome`). The Lead reads that the artifact is the result and
that only the gap goes to a job that can. A `user` or `decision` need still
blocks. A job that changed files and returned with `needs="shell"` and no recorded
denial (a container that is off, a service that is down) is also `completed` with
that note, and the Lead gets no reroute hint.

Guidance in a brief never beats the Task: the kickoff has a `Precedence` section
(`GUIDANCE_OVERRULED_NOTE`) that makes the child follow the Task where the
Guidance forbids it and write one note line saying the brief was overruled.

The same job on the same brief (same task, case and spacing aside) and the same
mount and branch runs at most twice when it came back short: failed, blocked,
timed out or done with a note. Earlier proposals, continues and revises are left
out of the count. A third start, fresh or with `replaces`, still starts and the
Lead gets the advice `same_brief_relaunch`, with the count and the last reason,
to change the brief or the job and say so in one line
(`sameBriefRelaunchRefusalOf`). A continue, a revise and a proposal the user
decides are not checked either.

A revise goes to the job that made the artifact. A different job named on a
revise starts as the producer, with the note "started as X, you wrote Y"
(`reviseTargetOf`).

## Branch facts for a scout

A scout may run `git log` or `gh pr view` itself, but facts read for it before it
starts cost no turn. So a scout spec may carry `"facts":["<mount id>"]`, up to
`AUTO_FACTS_MOUNTS_MAX` (4). A question about a pull request's state goes to a
scout, never a writer.

`resolveDelegateChild` calls `gatherBranchFacts` before the kickoff. Per mount
the `readBranchFacts` port reads the commits since the base, the pull or merge
request, its open review threads and its checks, on GitHub, GitLab and Bitbucket
(`makeBranchFactsReaders`, through `pullRequestPortFor` and the review source
threads, as the Branch page does). Each reader resolves the mount it is asked
about, never the active one: the host from `mountRequestHostOf`, the request
stored for that `mountId` (`mountGithub`, or `mountRequests`), the GitHub
threads from that mount's detail (`refreshSessionPrDetail`, checked against the
request number).

- No request reads "none is open". A request or detail not read reads "Facts not
  available: reason", never "none", and the scout still starts.
- The request line carries the host's head commit (`headSha` of the live
  `PullRequestView`) and the checks in the Branch page's words (`checksWordOf`:
  "2 failing", "1 running", "none reported", or "not read" when the host did not
  answer). The checks line says it is not matched to that commit, since a push
  between the reads can mix commits.
- `composeBranchFacts` renders a `**Facts**` section capped by
  `AUTO_FACTS_CHARS` (6,000, split across mounts) with per-list caps in
  `limits.ts`. A read slower than `AUTO_FACTS_FETCH_MS` (30 s) is cut and
  marked, and a late answer is dropped.
- An unknown mount id refuses `mount_missing`; `facts` on any job but a scout is
  dropped.
- The ids live in `request_json.facts`, so a retry reads the facts again. They
  are the state at that moment, never a live view. The scout argv does not
  change.
