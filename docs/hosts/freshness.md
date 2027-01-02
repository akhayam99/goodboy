# How requests stay fresh

> **Read this when** you change the timed reads of a host (the five minute sweep,
> the 20 second watch), the review threads, the error kinds, or what shows when a
> host stops answering. **Not for** one branch that stays old after an action in
> the app, see [refresh.md](../mounts/refresh.md), or creating and merging a
> request, see [requests.md](requests.md).

## The sweep

One sweep, `sweepRequests` (`store/slices/review-source/`), refreshes the
request of every mount of every session on boot, on a branch change, when a
token is set and every five minutes (`useGithubPolling`). The sweep on shell
mount passes `isCurrentFirst`: the open session refreshes at once and the other
sessions wait for an idle moment (`waitForIdle`), read fresh when it comes. For
each mount it asks `mountRequestHostOf` which host the mount lives on: the
GitLab or Bitbucket entry the mount already holds, else the project remote
(`requestHostOfRemote`: Bitbucket by name, GitLab by the hosts the workspace
connected or by name, GitHub by name), else GitHub. The GitLab and Bitbucket
refreshers resolve a context only when the worktree remote names their own host,
so a GitHub mount never gets a GitLab entry. `refreshMountRequests` sends the
mount to `refreshSessionPr`, `refreshSessionMr` or `refreshSessionBitbucketPr`,
each with `silent: true` and one retry. A host is asked only when it can answer:
`gh` available for GitHub, a connected binding for GitLab and Bitbucket. A mount
whose request merged or closed is skipped on every host, and the five-minute
tick also skips a mount already read with no request.

### One question for twenty branches

GitHub is asked once for twenty branches of a repository
(`prefetchGithubBranches`), for a session nobody opened in this launch too:
`SessionProjectMount` carries the repository name of its mount, and a worktree
without one takes the name another worktree of the same project holds
(`projectRepoSlugOf`). A batch that fails for a reason other than the network
falls back to one request per mount. So does a mount that changed branch or
repository while the batch was asked: the answer is for the branch it has left.

When GitHub cannot be reached (`isGithubUnreachable`) the batches that answered
are kept and the others wait 4 seconds (`ASK_AGAIN_AFTER_MS`) while the last
answers stay on screen. Then one of them is asked again, and the rest only when
it answered. When it did not, each mount of the rest gets that failure and no
`gh` of its own, so a dropped connection costs one process per repository and
one more, not two per branch. The next round is the five-minute one.

A refresh the person pressed marks the branches as loading before the batch is
asked (`showMountsLoading`) and says a network failure in one sentence
(`githubRequestErrorOf`).

## The watch while checks run

The five-minute round has a second pace beside it, the PR watch, in
`useGithubPolling/`. It reads GitHub only. A mount is watched while its open
request shows a check still running (`checks` is `pending`), or for 90 seconds
after a Rerun the app made itself (`rerunNotes`, noted by `checkReruns.ask` once
`gh run rerun --failed` was accepted). While any mount is watched the hook
sweeps each session that holds one, by session id and only the watched mount ids
(`mountIds` on `sweepRequests`), every 20 seconds, on top of the five-minute
round; when none is watched it does nothing more, and a request that merged or
closed is never watched. A tick is dropped while the previous read of the watch
still runs, the same gate as `usePoll` (no tick while the window is hidden). A
read that fails keeps the old request in `mountGithub`, sets `failedAt` and
shows through the board's cloud icon and the stage reason like any failed read;
after three failed fast reads in a row the watch falls back to the five-minute
round until a read answers. Nothing on screen names the 20 seconds.

### A watched request that fails wakes its agent

The watch is also the source of "passed on rerun": the next-step engine reads
the request the watch refreshed, never a click. When a watched request goes from
`pending` to `failure` on the same head commit, `wakeOnFailure` queues one
message for the newest live Implementer of that mount (`wakeImplementerOf`: not
stopped, failed, skipped or deleted, its own mount before one with none) through
`enqueueAgentMessage`, then drains that agent's queue (`drainAgentQueue`), so a
busy agent takes it after its turn. The message asks for a fix in the worktree
and says not to push; the watch itself never pushes. It wakes at most three
times for one request (`WATCH.maxWakes`), counts a wake only after the message
was saved (a failed save drops the unsaved item from the queue and leaves the
wake retryable), and a failure it did not see begin (a request already red at
boot) wakes no one. A saved queue item with the same id
(`pr-watch:<mount>|<number>:<head>:<n>`) is never queued twice, which covers a
second window that sees the same failure while the first message still waits.
The wake count lives in the window, so a restart starts it again.

## What the store holds per mount

GitHub keeps one entry per mount in `mountGithub`. GitLab and Bitbucket share
`mountRequests` (`store/slices/mount-request/`), one entry per mount, a union
tagged by `kind` (`gitlab` or `bitbucket`) whose host-only fields (`mr` and
`approvals`, or `pr`, `repo`, `checks` and the selected request) belong to its
own variant; `gitlabMountOf` and `bitbucketMountOf` narrow it. Each entry holds
`fetchedAt`, `failedAt` and the request. `mountFetchFactsOf` reads them the same
way for all three, and `sessionRequestFetchOf` folds the mounts of a session
into one answer: `known`, `unknown` (nothing fetched yet), `refused` or
`unreachable`, plus the host that answer is about. For GitLab and Bitbucket
`unreachable` means exactly that `hostReachability` holds an outage for the
host, so the board, the stage reason and the line under the top bar share one
source; a refusal the host sent (a bad key, a missing project) is not an outage.
When the first read of a mount ends in one, the answer is `refused`; a mount
already read stays `known`. For GitHub, which `hostReachability` does not cover,
it means the newest attempt failed. The stage reason (`checking GitLab`,
`couldn't read GitLab`, `GitLab unreachable`, `no MR yet`) and the board's cloud
icon word it from that host, never from `gh` state.

## Review threads

For the open session the same pass then reads the review threads of that mount:
`refreshMountThreads` sends the mount to `refreshSessionPrDetail` (GitHub),
`refreshGitlabReviewThreads` or `refreshBitbucketReviewThreads`, and the two
latter share one step, `refreshSourceThreads`, where the host only picks the
transport. Threads are skipped while younger than 30 seconds, named by mount and
request (`reviewSourceThreads`), and the reads of all hosts share one bound of
`REVIEW_REFRESH_CONCURRENCY` (`boundedThreadRead`), and a request that a newer
one replaced, or whose mount revision moved, stops before every write of
`syncSourceThreads` (`isCurrent`), not only before the comments cache. Every
helper under it that awaits and then writes (`saveResolveThread`, the
`loadResolve*Into` loaders, `reconcileHandReplies`, `syncSourceSnapshots`) takes
the same optional `isCurrent` and checks it after its last await, so a stale
request writes nothing from any depth. `reconcileResolveLane` is the exception:
it is a step over database state, not over the fetched response, so it takes no
`isCurrent`, runs whole, and runs one at a time per session through the lane
queue in `resolve/index.ts`, reading the database when it starts. Its
compensation defers a taken-up item only while that item is still unanswered, so
a newer refusal stays. `resyncSession` reports only the thread errors of the
requests the mounts show now (`currentThreadKeysOf`). A host that fails keeps
its last threads; a quiet sweep hides the error once threads exist.
`resyncSession` calls `sweepRequests({ sessionId, isForced: true })`, so Refresh
and the tick run one code path, forced for that session's mounts only.

## What a host failure looks like

Rust owns the failure taxonomy. `integrations/failure.rs` holds one set of kinds
(`bad_credentials`, `denied`, `not_found`, `rate_limited`, `network`, `timeout`,
`failed`) and one table from HTTP status to kind: 0 is `network`, 401
`bad_credentials`, 403 `denied`, 404 `not_found`, 408 `timeout`, 429
`rate_limited`, anything else `failed`. A provider error serialized with
`impl_error_serialize!(Error, failure)` keeps its old `kind` and `message` and
adds `failureKind`, `status`, `retryAfterSeconds` (only on a 429 that sent a
whole-seconds `Retry-After`) and `detail`, the upstream text without Goodboy's
prose. GitLab, Bitbucket, Jira and Linear send them. Their `failure()` method is
an exhaustive match, so a new error variant does not compile until it says which
kind it is. Caller input errors are `InvalidInput` and carry no failure kind. A
403 is never an authentication failure: Jira has `Forbidden` beside `Auth`.

The webview reads `CommandError.failure` (`hostFailureOf`). The GitLab and
Bitbucket classifiers only pick the copy for a kind, and
`pullRequestFailureKindOf` maps a kind to the `PullRequestFailureKind` the pull
request page knows. They never read the status out of a message. An error
without a `failureKind` reads as `failed`. Sentry, Slack and the `gh` stderr
markers in `classifyGhFailure` still classify on their own.

## What an unreachable host looks like

Only a `network` or `timeout` failure means the host did not answer. A refused
sign-in, a missing project or a rate limit means it did, and it ends an outage.
`refreshMountRequest` takes the host of the adapter (GitLab and Bitbucket pass
theirs) and reports each answer to `hostReachability`; an answer to a question
asked before the last counted one is dropped. After three unreachable answers a
silent refresh waits five minutes, the pace of `HOST_BACKOFF`. A silent refresh
of a mount that already holds an entry writes no pending state and writes the
result only when it changed. GitHub goes through `gh`, whose failures are
classified by `classifyGhFailure` and never reach this state. The line under the
top bar reads "GitLab unreachable since 10:42" with Retry, says it checks again
every five minutes once it has backed off, and turns into "GitLab is reachable
again" for four seconds when the host answers.

## What a request state looks like

`RequestState` in `integrations/request_state.rs` is `open`, `merged`, `closed`,
`draft` or `unknown`. Each adapter maps its raw host string once, in an
exhaustive match: GitLab `opened` is `draft` or `open`, `locked` is `open`,
Bitbucket `OPEN`, `MERGED`, `DECLINED` and `SUPERSEDED`. A string nobody mapped
is `unknown`, never a silent `open`. The raw string stays in `state` for what
only the host knows, such as the GitLab queue (`locked`). `requestStateKind` in
`packages/core` turns the state into the kind the app prints, and a test reads
`request_state.rs` to keep the two lists equal.
