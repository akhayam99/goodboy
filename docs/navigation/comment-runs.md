# A run started from comments

> **Read this when** you change which comments ask for a run instead of a fix,
> what a comment shows while a run works on it and after it ends, `Send to Lead`
> from a comment, or the link between an agent and its comments. **Not for** one
> fix and its push, see [fix-runs.md](../concepts/fix-runs.md), or the list and its
> words, see [branch-comments.md](branch-comments.md).

What a person sees is in
[features/review.md](../features/review.md#comment-states). Here a run is a Lead
started from comments, or any open Lead that a comment was sent to. A fix or a
re-check is never read as a run.

## The link between a run and its comments

`startRoutedRun` takes `sourceThreadIds` and the `sourceMountId` of the branch of
the comments. The agent is born with `sourceKind` `comment_run` and those ids, notes
(`note:<id>`) and host threads alike, in its `source_kind` and `source_thread_ids`.
There is no table for the link. A branch that left the session is refused before any
write.

- `commentRunOf` (`features/resolve/commentRunOf.ts`) is the one answer to which run
  works on a thread: the newest live agent that lists it and can hold threads
  (`holdsCommentThreads`). It reads `sourceThreadIds`, which a light agent row
  leaves out (the light rows trap in [../traps.md](../traps.md)), so call it on a
  session whose agents are full.
- A stopped or deleted run frees only its own threads.

## Which comments ask for a run

`commentScopeOf` is the one rule of breadth: two of three signs, which are a rethink
asked, other files or routes named, and more than 400 characters. `commentLaneOf`
turns it into the lane `fix`, `run` or in a run, and `useReviewEntries` puts the lane
on each entry. The count of **Fix N comments**, the line that suggests a run, the
verbs of the drawer and the step of the header all read that lane.

A fixer that finds a comment bigger than one change ends it with
`<<comment-needs-run threadId="..." reason="...">>`. Only that thread fails, with the
cause `needs_a_run`, and `isFixableThread` keeps it out of the bulk counts. The run
started from it ends its goal with the finding (`runGoalOf`).

## While a run works

`commentRunViewsOf` maps each thread to its run, with the word `sessionRunsOf` gives
that run and an `end`: working, finished or stopped. `projectResolveComment` then
words the comment:

- while it works, an open, failed or left open comment reads **In a run**. The
  actions leave out Fix, Skip and the retries, so one comment never has two agents;
- after it finished, an open or failed one reads **Run finished** and waits for you;
- after it stopped or failed, the comment has its own word back.

`sendChangeToCommentRun` queues a text the reviewer changed, and settles the change
only after the message is saved.

## Closing the comments of a run

Nothing closes by itself. `reviewComment.resolveRunNote` closes a note and
`reviewComment.reopenRunNote` opens it again. `replyFromCommentRun` answers on the
host: it reads the status of the worktree first and refuses while commits wait to be
pushed, because the reply would name work nobody can see.

## Send to Lead

`reviewComment.addToRun` offers the newest open Lead on the mount of the comment
(`joinableCommentRunsOf`). `addToCommentRun`:

1. adds the thread with `addAgentSourceThread`, one SQL statement that skips a known
   id and refuses a stopped or done run;
2. queues the quote and drains the queue, so an idle Lead reads it at once.

A queue that can't be saved takes the thread out again. The queued message carries
the thread, so removing it before the Lead reads it frees the comment
(`releaseSourceThread`).
