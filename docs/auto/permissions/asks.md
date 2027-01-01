# Asks and their answers

> **Read this when** you change an ask of a Lead: its id, its `auto_grants` row,
> how one answer wins over a second, a remote branch delete, or the buttons of
> an ask card. **Not for** an agent that may not run a tool
> ([tool-asks.md](tool-asks.md)) or the order and the keys of the cards
> ([decisions.md](../chat/decisions.md)).

## Asks

Every ask has one id. `store/runtime/auto/asks/leadAsksOf.ts` lists them per
tree; a stopped or finished Lead lists none. Counts are by id, and one need named
twice by an attempt is one row (`insertAutoGrantStatement`). The plan and a
project ask have their own flows.

| Ask                                                                | Id                           | Row                                  |
| ------------------------------------------------------------------ | ---------------------------- | ------------------------------------ |
| A start that waits for you                                         | `start:<delegation>`         | Delegation in `awaiting_confirm`     |
| A push that waits                                                  | `push:<delegation>:<commit>` | Publish record in `awaiting_confirm` |
| A dependency, protected file, pull request or remote branch delete | `grant:<id>`                 | One `auto_grants` row                |

## Grant rows

A grant (`packages/db/src/queries/auto-grants.ts`) is asked, allowed, declined or
used. It is bound to the attempt that asked, and is current while that attempt is
its delegation's latest in the tree's generation. A pull request grant is bound
to one version of its text instead, current while its delegation is of the
generation and no newer text was asked for the subject, so Stop makes it stale.

- `answerAutoGrantStatement` moves only a current, asked row, so a second answer
  or one for a superseded attempt or text is dropped.
- An allowance is used up at launch: `markAutoGrantUsedStatement` sits in the
  transaction that inserts the next attempt
  ([launch-guard.md](../launch-guard.md#at-the-start)). A crash after Allow
  relaunches with it; a second launch with it aborts.

## Answering

`answerAsk` (`store/runtime/auto/asks/answerAsk.ts`) answers an ask by id in its
window: a start goes to `confirmDelegation`, a push to the publish act once it
still waits for that commit, a grant to `answerGrant` (guards the tree: not
stopped, owner lease; moves the row, bumps the phase revision, drives the tree),
and a pull request grant on to `answerPullRequest`
([publish.md](../publish.md#pull-request)).

It returns allowed, declined or settled (dropped). `createAskAnswerer` runs one
answer per id at a time: the same answer shares the result, a different one is
settled. The screens answer through
`features/auto/askAnswerPort.ts`.

## A remote branch delete

A Git agent that writes `<<branch-delete>>` raises a `branch_delete` grant bound
to its attempt, with the branch as its subject. The delete is not done until the
user allows it: `answerBranchDelete` first claims the grant through
`answerGrant`, which checks that the tree is live, owned and not stopping and
that the grant is still current, and only then performs it through
`performHostAction` with `isConfirmed`, which reads the default branch and the
open pull requests again first. A failure puts the grant back to asked and
throws, so the ask stays and can be answered again; Keep it declines the grant
and deletes nothing.

## The cards

Each pull request, dependency, protected file or branch delete ask is a card of
its own in the chat (`askBarsOf` in `chat/askBarOf.ts`, `LeadGrant`), with one
primary and one quiet answer. A pull request and a branch delete take no key
([decisions.md](../chat/decisions.md#decisions)).

| Ask                  | Labels                                          |
| -------------------- | ----------------------------------------------- |
| Pull request         | Open the pull request / Not yet                 |
| Dependency, file     | Allow the named package or file / Do it without |
| Remote branch delete | Delete the named branch / Keep it               |

A push or force push is answered on its row in the chat (`PublishPushAsk`,
`data-push-ask`). When that row is out of the transcript's view, the line over
the box says **A push waits for you** or **A force push waits for you**
([decisions.md](../chat/decisions.md#the-line-over-the-box)). Each chat has its
own desk, so another Lead's push never shows here.

- The answer goes through `answerAsk` by ask id
  (`chat/hooks/useAnswerAsk/index.ts`), so a second answer to the same ask is
  dropped. A failure or a `refused` answer (`CONFIRM_REFUSED_REASON`) keeps the
  ask with the reason; an ask answered elsewhere leaves on the next read.
- A pull request ask whose save threw after Open stays while its record waits,
  and Open again claims it once (`answerPullRequest.ts`).
- `PublishRunRow` draws a held plain push as well as a force push, with Push now
  after a declined plain push.

The scenes are `work-lead-push` and `work-lead-dependency`.
