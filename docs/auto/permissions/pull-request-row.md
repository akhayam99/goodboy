# When a pull request opens without asking

> **Read this when** you change when a Lead opens a pull request by itself: the
> workspace threshold, or the words in a goal or a chat that ask for one or forbid
> it. **Not for** a held pull request and its ask
> ([publish.md](../publish.md#pull-request)) or merging
> ([publish.md](../publish.md#merging)).

## One function decides

The pull request row is decided by one function, `pullRequestRowOf`
(`packages/core/src/auto/pullRequestReach.ts`), through `leadPermissionsOf`:
allow when the person's own words in the goal, the run guidance or the user's
chat ask for a pull request in words (`readIsPullRequestAsked`, the same words
as `canReachPullRequest`), then allow when the run's level is at or above the
workspace threshold (`reach.pullRequest`, a JSON level 1 to 5 or `"never"`,
default 3, `readPullRequestFrom`), otherwise ask. A failed read of the setting
asks. The publish path (`scribePublicationOf`, `openOrHoldPullRequest`), the
asks and the level menu all read this one function; no second computation.
`readLeadPermissions.ts` reads a tree, session or workspace target.

## The words that count

The chat counts through `readOperatorTexts`: the user's own messages in the Lead
outbox (origin `operator` or none, never an agent's or a permission note),
without the text of a task, a comment or a log they carry
([untrusted-text.md](../../architecture/untrusted-text.md) → Whose words they
are), the last five of them, and only those newer than the latest scribe whose
record is `opened`. The latest sentence that asks for or refuses a pull request
decides (`pullRequestRequestTextOf`): a sentence that only mentions one decides
nothing, so "don't open a PR. Just summarize the PR changes." still refuses.
Only an instruction counts (`pullRequestSentencesOf`), and a polite request such
as "can you open a PR?" or "puoi aprire una PR?" is one. A question such as "did
you open a PR?" or "is the PR ready?" and a how-to such as "explain how to open
a PR" decide nothing, "don't open a PR" turns the row back to ask even when the
goal asked. A scribe that opens the pull request now stores an `opened` record
in its result, so a request stops authorizing once its pull request exists. When
that sentence names draft or bozza (`isPullRequestDraftIn`), the pull request
opens as a draft whatever the merge choice is; with no chat request the goal
decides, and a chat request that does not say draft overrides a goal that did
(`readIsPullRequestDraftAsked`, in `scribePublicationOf` and
`publishHeldPullRequest`). A held pull request is not opened by a later chat
message; the Lead asks a scribe again, or the user opens it from the card.
