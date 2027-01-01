# The Reviewer

> **Read this when** you change when a Lead starts a Reviewer, the advice that a
> review is optional, or how a review answers numbered questions. **Not for**
> your own review of a diff ([features/review.md](../../features/review.md)) or
> the lines and files a result counts ([results.md](../results.md)).

## When a review pays

A review costs more than the change it reviews, so the app says when one is not
needed. It never stops one: a new Reviewer still starts, and the Lead gets the
advice `review_small`, when the writers that settled after the last Reviewer of
the conversation

- changed at most `AUTO_REVIEW_FLOOR_LINES` (200) lines, from
  `verified.changedLines` of each completed writer,
- touched no protected file (`PROTECTED_FILE_PATTERNS`), and
- made no force push.

`reviewWorkOf` and `reviewRefusalOf` (`packages/core/src/auto/reviewGate.ts`)
decide it, read by `reviewGateRefusalOf` from `resolveDelegateChild`.

The advice is skipped:

- for a revise, a retry and a continue;
- for a review the user asked for: the child carries `"userAsked":true` and the
  latest user message asks for a review (`isReviewAskedIn`), or the child names
  a `model` that message names (`isModelNamedIn`). A flag with no ask behind it,
  or a model the user never wrote, skips nothing;
- when the size is unknown: a writer is unsettled, the same block starts a
  writer (a retry of one included), a writer left no line count, or none settled
  since the last Reviewer.

When the brief names a pull request (`#123`, `pull request 123`, a `/pull/123`
link) or the branch of a mounted folder, that diff is measured instead of the
recent writers: the committed diff of the mount against its base branch
(`readReviewPatch`, `namedReviewMountOf`, `reviewWorkOfPatch`). An empty diff,
or a mount with no base branch, gives no advice, since the app cannot call it
small. A failed read is an error, never a silent pass.

The advice says a review of this size is optional, and to send
`"userAsked":true` when the user asked. It never says to review the change
oneself: the Lead has no way to read a diff, a Scout reads and reports.

What the count does not see:

- It is the committed diff, and a writer commits its work. The protected files
  are the ones the attempt changed (`ownership` `attempt`, capped at 50), so a
  file that was already dirty is not seen.
- A force push counts only once its writer exists, so a Reviewer asked before it
  is judged on the lines alone.
- A Reviewer that failed, was stopped, was blocked or timed out does not count
  as a review.

The `reviewer` row of the prompt says the same number, and `leadVoice.test.ts`
holds its word budget.

## An answer for each question

A review the user asked with questions goes to the Reviewer with those questions
copied verbatim as a numbered list in the task. The Reviewer answers each number
in its own line: `yes`, `no` or `not checked`, then the search, test or
`file:line` behind it. A question it did not test is `not checked`, and a verdict
with no evidence counts as `not checked`. The Lead's next reply answers each
number from those verdicts (`REVIEW_QUESTIONS_NOTE` in `jobs.ts`, the review rule
in `delegationRules` in `prompt.ts`, the `review-asks` row of the Lead eval).
