# Publish gates

> **Read this when** you change how the Push a branch and Open or update a pull
> request rows hold a Lead's publish: a held push, a held pull request, or a
> pull request that waits for its push. **Not for** how Goodboy pushes once it
> may ([pushing.md](pushing.md)) or the rows and asks themselves
> ([permissions.md](permissions.md)).

Both rows are enforced in Goodboy's own publish step, never in the agent, which
cannot push at all. `readPublishPermissions` (`store/runtime/auto/level/`) reads
both values for the tree; a failed read is Ask for both, so it holds and never
publishes. No host carries its own gate.

## Push

A Git agent's force push takes this same path: `"publish":"push"` on its child,
the same backup and the same confirmation. It never gets a second route to the
remote. Goodboy decides the kind of push, never the Lead ([pushing.md](pushing.md)).

`isPublishAskedOf` (`packages/core/src/auto/publish.ts`), read by `planPublish`,
is true for a lease push (shown as a force push) unless the **Force push** row
reads its own branch (levels 3 to 5) and the push goes to the run's own branch
(`readIsOwnBranch`); a branch the run adopted always asks. A lease push whose own
diff changed since the start, or with own commits on origin that the start never
saw, is asked at every level, and the row names the facts per branch. An asked force push keeps
its backup. It is true for a plain push at Ask. At When checks pass a plain push is never held.

A plain push at Ask is written `awaiting_confirm`, not `pushing`, bound to its
branch and checked commit, so the commits stay local. It lists as
`push:<delegation>:<commit>` ("Waiting for you to confirm the push of <branch> at
<sha>"). The Lead reads the same line about the user ("Waiting for the user to
confirm", "Not pushed: the user declined", the `reader` of `publishTextOf`).

- **Push** runs the publish act `confirm` (keyed queue per worktree,
  `expectedState` guard), so two answers push once.
- **Don't push** writes `declined`; `confirm` on it is Push now.
- A retry of an allowed push pushes the recorded commit once; a never confirmed
  push plans and asks again. A new attempt asks for its own commit, and an answer
  for an older commit is dropped.

## Pull request

The gate sits at publication, not at the Scribe's start. When a Scribe ends
completed with text and the row asks, `finishAttempt` calls
`holdScribePullRequest`: it inserts the grant before the settle
(`grant-pr-<attempt>`, kind `pull_request`, subject the mount id, version
`pullRequestTextVersionOf`: the attempt plus a hash of the exact title and body),
and the settle writes the held text to `result_json.verified.pullRequest`
(`ResultPullRequest`, `packages/core/src/auto/pullRequestAsk.ts`). Nothing
reaches the host; the delegation completes with "The pull request waits for you
to open it: <title>". `leadAsksOf` lists the grant only while a current settled
delegation holds its text.

A mount that already has an open pull request raises no ask. `scribePublicationOf`
reads `readKnownPullRequest` first; when it finds a live one it publishes with no
push sha, and `editLivePullRequest` refreshes the host of the mount (GitHub, GitLab
or Bitbucket), reads the request through that host's port and edits its title and
body there. A failed refresh, a failed read or a merged or closed request is a
failure, never an edit from a cached copy and never a second pull request. A body
a person edited is kept: the Lead is told the text was kept, not that it is up
to date. A scribe asked to merge keeps the merge policy on a live request:
`runMergeOf` decides, and auto-merge is turned on against the head the host
reported, or the refusal goes to the Lead.

**Open** goes through `answerPullRequest`:

1. it moves the grant through `answerGrant`;
2. it claims the record (`awaiting_confirm`, `failed` or `declined` to `opening`,
   a stale `opening` only after `PUSH_LIVE_WINDOW_MS`), checking in the same
   transaction that the delegation is current and the grant a current allowance
   (`allowedAutoGrantGuard`);
3. it calls the `publishScribePullRequest` port with the held title and body
   unchanged and the commit the push gate checked;
4. it writes `opened` with number and link and the grant `used` in one
   transaction, or `failed` with the reason, text kept.

If that save fails three times, `publishHeldPullRequest` throws with the number
and link so the answer reports it; the record stays `opening` until a stale claim
takes it.

- Open again on a failed or declined record retries once per claim (a declined
  grant goes back to allowed first); a second Open while one runs is settled.
- **Not yet** writes `declined` and keeps the text.
- A newer text on the same mount asks again, and the older answer is dropped.
- At Allow the text goes straight to the port.

The port carries the extracted `output`, so the host gets the title and body the
ask showed; the host path still adds its closing references and the hidden
Scribe signature, as on the Branch page.

## Opening

Whether the Lead opens a pull request without asking is the workspace's open
choice (`reach.pullRequest`, the first row of `MergeReachSection`), not the
level; see [permissions.md](permissions.md#permission-rows). A held pull request
still follows the ask flow above.

## Merging

A pull request a run opens merges only through the host's own auto-merge, never
by Goodboy. The workspace's merging choice (`reach.merging`, set on its
permissions page, `MergeReachSection`) decides when: `runMergeChoiceOf`
(`packages/core/src/auto/mergeReach.ts`).

| Choice                                | Auto-merge turned on                             |
| ------------------------------------- | ------------------------------------------------ |
| Ask in the chat (nobody chose yet)    | after your yes, when the Lead set `"merge":true` |
| When the goal or the workflow says so | only when the Lead set `"merge":true`            |
| Never merge                           | never; a `"merge"` ask gets a refusal note       |
| Merge when checks pass                | on every pull request the run opens              |

- The scribe row of the Lead's capability table (`JOBS`) says when to
  add `"merge":true`, and only a scribe may carry it (`resolveDelegateChild`).
- `runMergeOf` decides before the publication: `readMergeReach` reads the row and
  falls back to Never merge when the read fails. A pull request that will merge
  opens ready for review, since a draft cannot auto-merge; any other opens as a
  draft.
- At Ask in the chat a merge ask opens the pull request ready for review and raises one
  ask in the chat ([below](#the-merge-ask)). A missing or unreadable value counts as
  Ask in the chat, a failed read as Never merge.
- After `opened`, `turnOnRunAutoMerge` calls the `turnOnAutoMerge` port with the
  chosen method and the opened commit. The port first reads the merge state: when
  the branch requires no check or review, `gh pr merge --auto` would merge at
  once, checks still running included, so it refuses and says why
  (`mergeWhenGreen` in `githubPullRequestPort.ts`). GitLab and Bitbucket
  answer off with the host's reason (`capabilityReasonOf`). Off or a throw leaves
  the pull request open and adds the reason to the record and the Lead's line
  (`runAutoMergeNoteOf`).

### The merge ask

The ask is the `merge` field of the `opened` record (`ResultMergeAsk`,
`packages/core/src/auto/pullRequestAsk.ts`), like a push at Ask. It has no
`auto_grants` row, because the CHECK of that table names its kinds and a new one
needs a migration. `leadAsksOf` lists it as `merge:<delegation>:<commit>`.

- **Yes** runs `answerMerge`: it writes `turning_on`, turns on the host auto-merge at
  the asked commit, reads it back, then writes `on` with the time the host gives. A
  refusal puts the ask back with the reason. A reply that got lost is settled by what
  the host says, and while it says nothing the ask stays.
- **No** writes `turning_off`, turns off whatever the host has on, then writes
  `declined`. If the host doesn't answer, the no is kept and tried again. No later
  commit asks.
- A yes counts for its commit only. The host's auto-merge covers later pushes too:
  `--match-head-commit` is read when it is turned on, and GitHub turns it off by
  itself only when the push comes from somebody who can't write to the repository.
- `withMergeHeld` (`asks/mergeHold/`) owns "this pull request may merge at this
  commit". Every push goes through it: `executePublish`, the put back in `publishAct`,
  and the store's `pushBranch` for all the others, a repair and your own push included
  (`mergeGuardPort`). It finds the yes by branch, in every session. Before the push it
  turns an older yes off and leaves the ask on the commit that is online; after a push
  that landed it looks once more, for a yes given meanwhile, and moves the ask. If it
  can't turn it off, nothing is pushed.
  `every-push-holds-the-merge.test.ts` lists the paths.
- An agent that pushed by itself is seen when its turn ends (`attributionOf`).
- `checkMergeHolds` compares the records with the host at the start, after a stop and
  every minute, in the main window for an archived session too (its project stands in
  for the mount). It takes back a yes when another commit is online, finishes a lost yes
  or no, and closes the ask of a pull request that merged or closed.
- The merging choice is read again at each ask, yes, push and check. Never merge turns
  a yes off and closes the ask. A choice that merges by itself keeps auto-merge on and
  asks nothing.
- `off` stands for an auto-merge you turned off after a yes, not asked again in that
  run. One you turned on yourself later has another time, and is left alone.
- `runMergeResultOf` reads the last answer for the same number (`latestMergeOf`), so one
  commit is asked once. Answers wait in `publishQueue` with the pushes of the worktree.
- It asks nothing for a draft or on a host with no auto-merge (`autoMergeRefusalOf`).
  The Lead gets the reason.
- `finishTree` refuses while the answer is missing. A stop drops the ask and
  takes a yes back.

## A pull request honours the push row

Opening a pull request pushes the branch (`createPrForSession`), so
`openOrHoldPullRequest` first runs `pullRequestPushGateOf`: at the settle at
Allow, on Open at Ask. It reads the local and online heads, and every go pushes
exactly that head (`pushSha`, a pinned plain push). An unreadable branch or head
fails the publication with a reason.

- It goes at once when the head is online, or when a publish record of the tree
  pushed that commit to the same target (same mount and worktree, branch and
  commit, never another mount that shares them).
- Otherwise it first runs the writer's host change check (`hostChangeRefusalOf`,
  [launch-guard.md](launch-guard.md#at-publish)); a refused or unread change fails
  the publication and raises no push ask.
- At When checks pass, a held writer push of that commit keeps the pull request
  held; otherwise it goes.
- At push Ask the record moves to `awaiting_push` ("The pull request opens after
  you push <branch> at <sha>"), reusing a writer's push ask for that branch and
  commit or raising a plain push record on the Scribe's delegation
  (`heldForPushStatements`; `publishAct` accepts it on a Scribe).

After every publish act, `releaseHeldPullRequests` reruns the gate for the held
pull requests of each pushed or declined mount: Push opens them once, Don't push
keeps them held ("Not opened: you declined the push of <branch>, and the pull
request needs it online first"), Push now opens them. One held at Allow with no
grant is checked against the row of now, and asks (`grant-pr-held-<delegation>`)
if it now says Ask.

## Tests

`publishGates.sqlite.test.ts` runs both gates on one mount per host (GitHub,
GitLab, Bitbucket): held pushes and their answers, retries, a newer commit,
force, the held text and its answers, the pull request behind the push row, the
pinned commit, a refused host change, a stale generation and a failed save after
the host opened it. The `work-lead-push` scene data is
`features/auto/testing/workLeadPushView.ts`. `mergeReach.sqlite.test.ts` runs
each merging choice, a host with no auto-merge, a throw, Open on a held pull
request and a merge ask on a non scribe. `mergeAsk.sqlite.test.ts` runs the ask:
yes, no, a refusing host, two windows, a restart, a stop, a push of a newer commit, an
auto-merge that can't be turned off and the finish. `mergeCommit.sqlite.test.ts` runs
the rule of the commit and what the host really has.
