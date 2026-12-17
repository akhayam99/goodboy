# Which role the Lead picks

> **Read this when** you change how a Lead chooses a role for a child: the
> capability table in its prompt, the role fit check, the
> Scribe, the Git agent and the Rewriter, what each role may be asked to do (the capability
> table), or the branch facts a scout gets. **Not for** what a role is
> ([concepts.md](../concepts.md)) or which provider a child runs on
> ([providers.md](providers.md)).

## Prompt rules

These are prompt rules: a test proves the prompt holds each row, not that the
model follows it. Role fit and the capability check are what the code enforces.

### CAPABILITY TABLE

The system prompt (`packages/core/src/auto/prompt.ts`) carries one table of the
roles the Lead can start (`autoCapabilityTable`, `packages/core/src/auto/capabilityTable.ts`),
generated from `AUTO_ROLE_WHEN`, one line per role, so no role joins without one:
diagnosing a failure to an Investigator, tests to a Tester, text about code to
Docs, code changes to an Implementer when no narrower role fits, the pull request
to a Scribe, a failing check to a CI fixer, and a rebase, squash, reword, retarget, pull request close, remote branch delete or force push to the Git agent. A role the Lead cannot start yet (the
Rewriter, `AUTO_CLOSED_ROLES`) has no row. The line above the rows says that
a reviewer always joins a force push. The narrower-role rule comes next, written
from the rows of `roleFitOf` (`roleFitRuleOf`, one `cue` per row), so the prompt
and the admission check cannot drift: README, changelog, docs or release notes go
to docs, pull request text or review threads (a reply, a resolve) to a scribe, branch and history work to the git agent, writing tests to a tester,
anything else to an implementer, or an implementer kept with a `roleReason`. One
example with a mock name follows. Under the rows come the capability lines, written from the
table below (`roleCapabilityLinesOf`). The prompt stays under 1,500 words at every level, which
`leadVoice.test.ts` holds. Next to the never-stop rule, the prompt says no agent does every job: asked for one,
the Lead says so in one line and splits the work by role.

The Lead reads the code itself and sends a small change to one light writer
([the Lead's tools](../auto.md#the-leads-model-and-tools)). When it says what
happens next it names the hand over by its role. It writes as "I" and follows the six rules of the
Lead voice ([tone-of-voice.md](../tone-of-voice.md#lead-voice)). The role fit
check below enforces the narrower rows.

### Dependencies in the brief

Every writer brief carries `AUTO_DEPENDENCIES_RULE`: install missing
dependencies with the project's package manager in its own mount, never link or
copy `node_modules` from another checkout. When the dependencies row asks, the
launch guard adds its section after it
([launch-guard.md](launch-guard.md#the-brief-and-the-ask)).

## Role fit

One row is enforced. `resolveDelegateChild` scans the title and task of a new
Implementer child with `roleFitOf` (`packages/core/src/auto/roleFit.ts`), a
linear word scan with no backtracking pattern.

- History words, a red or failing check and a pull request to write or open
  count anywhere.
- Tests and docs count only in the title or the first work item (up to the first
  sentence end, semicolon, "then", or comma after three words), so "then add
  tests and update the docs" stays with the Implementer. A path under `docs/`,
  `README.md` or `CHANGELOG.md` is a docs word.
- A word after no, not, never or don't in the same clause (six words back, cut at
  but, then or instead) does not count, except "no regression test".

When a narrower role fits, the child starts as the role the Lead picked and the
Lead gets one line of advice (`role_narrower`): send this kind of task to that
role next time, or keep the implementer with a one line `roleReason`. A child
marked `"userAsked":true` (the user named the role in their message) is never
second-guessed.

- A resend with `roleReason` passes. Admission stores `roleFit` and `roleReason`
  in `request_json`. The child page does not show them.
- A retry, a continue and a revise keep their role and are never scanned; a retry
  and a continue copy `roleFit` and `roleReason`.
- While Auto cannot start a Rewriter (`AUTO_CLOSED_ROLES` in `roles.ts`), history
  work fits the Git agent. A task that asks for a rebase, squash, reword, a new base,
  a pull request close or a remote branch delete gets the advice `role_narrower` for any other writer, and
  `role_lacks_shell` for a role that holds no shell; the advice names the Git agent and the child starts.

## Reviewer floor

`AUTO_ROLE_WHEN` says a Reviewer judges diffs past `AUTO_REVIEW_FLOOR_LINES`
(200) lines or protected files. The prompt carries that row, and
`leadVoice.test.ts` holds its word budget. The app tells the Lead when it is not met: a new Reviewer still starts, with the
advice `review_small`, when the writers that settled after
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
(`readReviewPatch`, `namedReviewMountOf`, `reviewWorkOfPatch`). An empty diff, or a mount with no base branch, admits the Reviewer, since the app cannot call it small. A failed read is an error, never a silent pass.

The advice says what to do next time: send `"userAsked":true` when the user
asked, since a review of a small change is optional otherwise. It never says to
review it oneself, and the Lead has no way to read the diff: a Scout reads and
reports. The
size is unknown, and the Reviewer starts, while a writer is unsettled, when the
same block starts a writer (a retry of one included), and when a writer left no line count.

The count is the committed diff, and a writer commits its work. The protected
files are the ones the attempt changed (`ownership` `attempt`, capped at 50), so a
file that was already dirty is not seen. A Reviewer that failed, was stopped, was blocked or timed out does not move the cut.

## Scribe and Rewriter

Scribe, CI fixer and Rewriter are delegation roles (m232 widens the role CHECK of
`auto_delegations`).

A Rewriter cannot start: its turn needs the copy the History flow prepares
(`leaseTurnWriter` throws without a `historyRewriters` binding). So
`resolveDelegateChild` refuses it `spec_invalid` before any agent exists and
tells Auto to use the Git agent with `publish: {mode: "force"}`. Goodboy checks
the tree, keeps a backup and asks you to confirm the force push; it does not
check each rewritten commit ([pushing.md](pushing.md#a-force-push)).

A Scribe writes `<<pr-title>>` and `<<pr-body>>`, and marked host actions: `<<pr-comment>>text<</pr-comment>>`,
`<<thread-reply id="PRRT_...">>text<</thread-reply>>` and `<<thread-resolve id="PRRT_...">><</thread-resolve>>`.
It never writes to the host itself: Goodboy publishes each action through the mount's host with the workspace
credential (`performHostAction`, GitHub first; GitLab and Bitbucket report the action as unsupported). Each action
carries a key over the tree, the action, its target and its body, written as a marker in the comment, so a retry finds
it and does nothing. The Lead reads one line per action. At most `AUTO_HOST_ACTIONS_MAX` (20) run in one turn; the
rest are not dropped in silence: `hostActionsLeftOutOf` counts them and the Lead reads how many were not published and
hands them to another scribe. The brief tells the scribe to read thread ids and their state with
`"$GOODBOY_BIN" query github pr-comments`, which reads every page, and never to stop on a list that looks partial. A Scribe that ends with host actions and no title or body
succeeds; one that ends with neither fails. When it ends completed with text, `finishAttempt` calls the `publishScribePullRequest` port, through
`resumeScribePullRequest` and `openScribePullRequest`, the Branch page's path
(draft, the repository's base, never a second request on a branch that has one).

- Auto reads "Pull request #421 is open: <url>".
- A failure fails the delegation with `createPrFailureText`, a sentence the
  person can act on, shown with Retry (`delegationReasonTextOf` lets it through
  because it starts with a capital). A retry opens it once.
- The base is a branch name from `requestBaseBranchOf`, so a mount storing
  `origin/main` opens against `main`.
- The push and pull request rows can hold it ([publish.md](publish.md)).

## Git

The Git agent moves branches and history and never edits file contents. It reads, commits,
and runs `git rebase` (never interactive), `git reset`, `git cherry-pick`, `git restore` and `git switch`.
It does not push: `"publish":{"mode":"force"}` on its child goes through the publish path, with the
backup and the confirmation of a force push ([pushing.md](pushing.md#a-force-push)), and a raw `git push` stays denied.

It writes two marked host actions, and Goodboy performs them through the mount's host with the workspace
credential (GitHub first; GitLab and Bitbucket report them as unsupported). A scribe's marked actions and the
Git agent's are separate: each role runs only its own.

The Git agent runs only on Claude, the one CLI whose shell can be limited to git commands. Another
provider would start it read-only, so the routing leaves it out with the reason "cannot limit its
shell to git commands", and the spawn refuses it there too.

- `<<pr-retarget base="main">><</pr-retarget>>` changes the base of the pull request on the mount. A base that
  already is the target reports `already`, so a retry does nothing. The old base is kept and the change shows an
  **Undo** that puts it back only while the new base is still in place.
- `<<pr-close>><</pr-close>>` closes the open pull request of the mount and keeps its branch. It runs at once, with no
  ask, because a closed pull request can be reopened. It goes through the same path as the Close button and records
  `pr_closed`. A failure leaves the pull request open and the error goes back to the Git agent and the Lead.
  `gh pr close` stays denied for every role; the marker is the only way, and a refusal names it.
- `<<branch-delete name="old-branch">><</branch-delete>>` never deletes at once. The host refuses it for the default
  branch and while an open pull request uses the branch as its head or base, and the message tells the Lead to
  retarget first. Otherwise it raises a `branch_delete` ask (Delete / Keep it) that says it can't be undone.
  Allow claims the ask first and deletes after it, so a Stop that lands before deletes nothing, and a failure
  puts the ask back, so it can be retried.

A branch name is checked (`isHostBranchName`) in the marker, in the host call and in the `gh` allowlist
(`api-pull-base`, `api-branch-delete`), so a hostile name never reaches the host. m263 widens the role CHECK of
`auto_delegations` with `git` and the kind CHECK of `auto_grants` with `branch_delete`.

## What each role may do

One table, `AUTO_ROLE_CAPABILITIES` in `packages/core/src/auto/roleCapabilities.ts`,
says which capabilities each role holds. Every other rule reads it.

| Capability            | What it is                                                                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `readFiles`           | Read files                                                                                                                                                                                                                      |
| `search`              | Grep and Glob                                                                                                                                                                                                                   |
| `readCommands`        | `git log`, `diff`, `show`, `status`, `merge-base`, `branch`, `ls-remote`, `fetch`, `rev-parse`, `rev-list`, `ls-files`, `blame`; `gh pr view`, `diff`, `list`, `checks`, `gh issue view`, `list`, `gh run view`, `gh api` (GET) |
| `editFiles`           | Edit, Write, MultiEdit, NotebookEdit                                                                                                                                                                                            |
| `runChecks`           | Tests, lint, typecheck and build scripts                                                                                                                                                                                        |
| `commit`              | Stage and commit                                                                                                                                                                                                                |
| `pushBranch`          | Push the branch, only through the publish path and its lease; a raw `git push` is always denied                                                                                                                                 |
| `writeToHost`         | Write pull request text, comments and thread replies; Goodboy publishes them, the role has no shell write                                                                                                                       |
| `retargetPullRequest` | Change the base of a pull request through the host; Goodboy performs it, the role has no shell write                                                                                                                            |
| `closePullRequest`    | Close the open pull request and keep its branch through the host; Goodboy performs it, the role has no shell write                                                                                                              |
| `deleteRemoteBranch`  | Delete a remote branch through the host, only after the user allowed it; Goodboy performs it                                                                                                                                    |
| `merge`               | No role holds it                                                                                                                                                                                                                |

| Role                                          | Holds                                                                                                                                           |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| scout, planner, investigator, reviewer        | `readFiles`, `search`, `readCommands`                                                                                                           |
| implementer, tester, docs, CI fixer, rewriter | `readFiles`, `search`, `readCommands`, `editFiles`, `runChecks`, `commit`, `pushBranch`                                                         |
| git                                           | `readFiles`, `search`, `readCommands`, `commit`, `pushBranch`, `retargetPullRequest`, `closePullRequest`, `deleteRemoteBranch` (no `editFiles`) |
| scribe                                        | `readFiles`, `search`, `readCommands`, `writeToHost` (published by Goodboy, no shell write)                                                     |
| the Lead                                      | Not in the table: it keeps `Read`, `Grep`, `Glob` and no shell                                                                                  |

Enforcement reads the table in two places.

- **Tool flags.** `roleToolFlagsOf` turns a role's row into the Claude flags of
  its turn: a tool list, `--allowedTools` Bash patterns for what it holds and
  `--disallowedTools` patterns for what it does not (`git commit` and the other
  index and history commands without `commit`; `gh pr edit`, `gh pr comment`,
  every `gh api` write flag and `graphql` for every role; `git --output` and every
  `git branch` form but a listing for a role without `editFiles`; `gh pr merge`
  for all). A role without
  `editFiles` gets `--tools Read,Grep,Glob` plus `Bash` when it holds a command
  capability, and runs in `default` mode, so a command no pattern allows is
  refused. `readTurnStream` sends the flags as `roleTools` for an Auto child
  turn only (`roleToolsOf`); `providers/cli_args.rs` applies them on Claude and
  never for the Lead. Other CLIs keep their read-only mode, so a reading role has
  no shell there and returns `needs="shell"`.
- **Admission.** `resolveDelegateChild` checks each child's task, done-when and
  expected output with `autoNeedRefusalOf`. `commandNeedsOf` reads every command
  the text asks for and maps each to the capability it needs (`git log` to
  `readCommands`, `pnpm test`, "run the tests" and "verify the tests pass" to
  `runChecks`, `git commit` to `commit`, `gh pr comment` and a `gh api` with `-f`, `-F`, `--field`,
  `--raw-field`, `--input` or a method other than GET to `writeToHost`,
  `gh pr merge` to `merge`; only the clause of the command counts). The first one the role does not hold is refused
  `role_lacks_shell`, nothing is written, and the message names the roles that hold
  it (`rolesWithCapabilityOf`) and quotes the phrase. A clause that starts with
  "edit", "modify", "apply" or "implement" the files, fix or change, or "commit
  the", maps to `editFiles` or `commit`, so a planner briefed to edit is refused
  before it starts and told to take the brief to a writer or to brief it to read
  and say what to change. "Plan which files to edit" is not a clause start. A merge names no role: it is
  `"merge":true` on the scribe. A revise is not checked.

- A command inside a prohibition does not count: no, never, not, don't, without,
  skip or avoid (and `non`, `senza`, `mai`) within six words before it in the
  same clause. "never run git push" passes for a planner.
- A clause ends at `.`, `!`, `?`, `;`, `:`, a new line, "but", "then", "instead",
  or a comma followed by "run" or "execute", so "Do not run git log, run pnpm
  test" counts `pnpm test`. The scan is a linear walk.
- "make sure" and "make the change" are not commands; `make all` in backticks or
  after "run" is.

A child that returns with
`needs="writer"` gets `needs_writer`, and its result tells Auto to hand the same
task once to a role that can. A child that returns with `needs="shell"` gets one
of two reasons, told by its role (`returnReasonOf`): a role with no shell
(`canAutoRoleRunCommands`) gets `no_shell`, and Auto hands the task once to a
role that can run commands; a role with a shell gets `command_denied`, because a
permission refused a command (a push, `gh pr create`). A second writer would be
denied the same command, so the result says to use `"publish":"push"` or a
scribe instead (`commandDeniedHintOf`). A closing with no `needs` (an old CLI)
that says in English it had no shell tool reads `no_shell` too
(`isMissingShellText`). `needs_shell` stays only on rows written before the split
and is worded by `delegationReasonTextOf`. The reroute is Auto's own next hand
over, checked by the same refusal.

A role that owes an artifact and wrote it, then returned with `needs` of
`shell`, `writer` or a role, delivered its result with a note: the outcome is
`completed` with reason `delivered_with_note`, never failed or blocked
(`resolveDelegationOutcome`). The Lead reads that the artifact is the result and
that only the gap goes to a role that can. A `user` or `decision` need still
blocks.

The same role on the same brief (same task, case and spacing aside) and the same
mount and branch runs at most twice when it came back short: failed, blocked,
timed out or done with a note. Earlier proposals, continues and revises are left
out of the count.
A third start, fresh or with `replaces`, still starts and the Lead gets the advice
`same_brief_relaunch`, with the count and the last reason, to change the brief or the
role and say so in one line (`sameBriefRelaunchRefusalOf`). A continue, a revise and a
proposal the user decides are not checked either.

## Branch facts for a scout

A scout may run `git log` or `gh pr view` itself, but facts read for it before it
starts cost no turn. So a scout spec may carry `"facts":["<mount id>"]`, up to
`AUTO_FACTS_MOUNTS_MAX` (4). A question about a pull request's state goes to a
scout, never a writer, and the refusal for `readCommands` says so.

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
  `PullRequestView`) and the checks in the Branch page's words (`checksWordOf`: "2 failing", "1 running", "none reported", or "not read" when
  the host did not answer).
  The checks line says it is not matched to that commit, since a push between
  the reads can mix commits.
- `composeBranchFacts` renders a `**Facts**` section capped by
  `AUTO_FACTS_CHARS` (6,000, split across mounts) with per-list caps in
  `limits.ts`. A read slower than `AUTO_FACTS_FETCH_MS` (30 s) is cut and
  marked, and a late answer is dropped.
- An unknown mount id refuses `mount_missing`; `facts` on any role but a scout is
  dropped.
- The ids live in `request_json.facts`, so a retry reads the facts again. They
  are the state at that moment, never a live view. The scout argv does not
  change.
