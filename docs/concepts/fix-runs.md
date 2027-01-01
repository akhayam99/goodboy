# Fix runs and publishing

> **Read this when** you change how a fix of a review comment or a note starts,
> which model it uses, how it retries, how `Apply` lands it and `Undo` takes it
> back, how fixes and replies are published, or how a reply reads. **Not for**
> what looks like a bug there and is not, see
> [traps/resolve.md](../traps/resolve.md), what a comment is and its word, see
> [branch-comments.md](../navigation/branch-comments.md), the panels of a push,
> see [branch-push.md](../navigation/branch-push.md), or the fix of a failing
> check, see [next-steps.md](next-steps.md#failing-checks).

A **fix attempt** is one agent working on one or more comments (a
`resolve_attempts` row). It ends with a local commit and never pushes. After a
restart, Goodboy rebuilds everything from its database, not from a chat log.

## The commit

Goodboy reads what the commit is from git, not from the agent: a `fixup!` of a
commit on the branch shows as `Fixed in 9e8d7c6 · fixup of 3a1f9c2`, a revision
that rewrote an earlier fix as `· replaces 4f21c8b`.

- The default is a new commit for every fix. With the fixup style, Goodboy
  blames the commented line and asks the agent for `git commit --fixup=<sha>` of
  the commit that introduced it.
- A fix never squashes or force-pushes.

## Apply

Apply fast-forwards the branch to the fix. When the branch moved on since the fix
started, or was rewritten, the fix is cherry-picked onto the new head, and that
commit becomes the sha on the branch. The pick follows a moved branch only while the
working copy is on the same branch. `move_branch` in `branch_move.rs` moves the
branch by name.

- A comment is marked fixed with a commit only after that commit is reachable from
  the local branch head. Before the apply, a ready fix reads Fixed in with the sha you
  are reviewing.
- If the fix no longer applies, the pick is aborted and the branch stays as it was.
  The thread stays open, the fix stays ready, and the row says why, because the branch
  moved or because lines of yours changed, with one **Apply again**. When that
  conflicts too, the fix goes stale and the thread fails.
- An apply interrupted after the pick landed finds the same change on the next try
  and records that commit instead of picking it twice.
- If recording the picked sha fails, preparing the publication (or **Recheck
  fix**) records it again before it checks the branch.

### A fix of a note

A run that carries a note starts from your files as they are, uncommitted and
untracked ones included (`owner_tree_on`), and `integrate_onto_owner_tree` lands it on
them. With nothing open in the folder it lands as commits, each with the subject and
the author of the fix. With something open it lands in your files, uncommitted:

- every thread of that run, pull request comments too, reads applied and not
  committed, names no commit and posts no reply until you commit
  (`markWorkingTreeLanding`);
- the mark keeps the head the fix landed on, and `isWorkingTreeLanding` drops it once
  the head of the worktree moved past it.

Notes take one fix at a time. `readyFixBlocking` holds a fix behind a ready one on the
same branch, because both would land on the same open files, and `queueTurnInLane`
queues a reply behind it. The waiting one starts by itself after Apply or Discard.

### Undo, Discard and Reply

- **Undo** (`undoAppliedFix`) takes the lines back in git first, then makes the fix
  ready again and its comment open in one transaction (`undoResolveFix`). Fixes that
  landed together go back together. It refuses, with the reason, once you changed
  those lines, committed them or pushed them. A comment fix picked onto the branch has
  no such undo: its Undo reopens the comment and leaves the commit.
- **Discard** (`discardProposedFix`) drops the fix and opens every comment it answers,
  in one transaction.
- **Reply** on a ready fix (`replyToReadyFix`) lets the fix go and starts the agent on
  every comment it answers. When the start fails, `restoreResolveFix` puts the fix
  back, only while each comment still holds the revision that Discard left.

## Starting a fix run

Every start goes through `startBatch`. Every door shares one set, the fixable
comments: open plus failed (`isFixableThread`,
`features/resolve/fixableComments.ts`). A comment that needs you is answered, never
relaunched, and a failed push is retried from the push. Opening Comments never
starts an agent.

`Fix` on one comment and `Fix N comments` in the Branch header starts at once, where
you are (`startFixes`). No page changes and no panel opens. Asked from the palette,
a menu or by voice, a toast says that it started. The Overview card, the board card,
the selection bar of Comments and `Choose the comments to fix…` open the drawer
first.

### The Fix comments drawer

The **Fix comments** drawer (kind `fix-comments`, side tier, never a dialog;
`openFixComments`) is where you choose the comments, the model and a hint.

- It lists every open comment, host threads and notes together, grouped by file.
  The comments that opened it start checked.
- The model chip opens the shared picker for the resolver role.
- Every start changes nothing on your branch until you press Apply. Old batches
  saved with `mode: 'propose'` are still read.
- The commit style has no control here: it comes from the settings or the last
  batch.
- The choice is saved on the batch and on every attempt (`launch_choice_json`),
  and each start carries the thread ids and the marker contract.

Activity shows each launch as one row, `Fix comments · N comments`. A later
launch on a comment of an earlier batch is spawned with that resolver's
`parentAgentId`, so it nests under it.

A start from another page needs no window event. `requestReview` with a `fix`
request writes a pending launch into the `review-launch` slice
(`reviewLaunchRequests`), and the Comments tab consumes it when it mounts.

### One agent, one copy

A fix run is one agent in its own copy of the branch, so it never fights the branch
you are on. One run works at a time on a branch (`laneHolderOf`), and the next one
waits, then starts by itself. Runs on two branches go side by side. Answering a
question, retrying a comment and typing in the transcript all continue the same
agent in the same copy; Start over is the one way to a new agent.

## Model and retries

A fix run starts on the default of the resolver role, never on the model of the last
launch.

- A model picked in the launch panel is kept for that session only, and the panel
  says so. Launching does not turn the default into a pick.
- A retry (Redraft, Answer, Retry) continues the same run on the model it started
  with and keeps its commit style and hint, so with fixup set the second round is
  a fixup too.
- Only a session pick that differs from the run's model starts the comment over
  as a new fix run on that model.
- The hint you type before a retry lands in the prompt's operator notes.

A failed comment offers **Retry in this run** (`retryCouldntFix`, same run and copy)
and **Start over with a new agent**, on the session pick or the role default. **Try
another model** (`reviewComment.anotherModel`) sets the model of a new agent.
Earlier attempts fold into one line that opens to their reasons.

When a push fails, the Branch header and the open comment read `Retry push`. When
origin moved, the push result offers `Sync and retry`. The comment keeps
`Open` on the host when Goodboy could not confirm the reply landed.

## Bulk actions

Each bulk action on the Comments tab is a single store action.

- With no run (`fixRunOf` finds no launch with a live comment), the Branch
  header offers `Fix N comments` on the fixable set.
- With a run, `RunStatusBulkActions` sits at the end of the comments bar, and
  `bulkRunOf` hands it that run's entries.
- `Use the recommended answers (N)`, for two or more open questions with a
  recommended answer, opens the `Answer N questions` panel with each
  recommendation chosen. `Drop` leaves one in Needs you, and `Continue with N
answers` calls `answerQuestions` once for the launch, on the same agent.
- `Retry N failed` calls `retryCouldntFix` with every could-not-fix comment of
  the launch.
- `Apply N fixes` calls `acceptReviewComments` (`review-bulk` slice). It walks
  the comments through the single accept (`acceptReviewItem`), skips one that is
  no longer ready, keeps going when one throws and names the ones it could not
  accept. It registers one undo operation, so `N accepted · Undo` and Cmd+Z
  (`app.undo`) revert the whole batch while the comments are approved and not
  pushed.

Push stays the only push.

## Publishing

Nothing reaches GitHub until you push, with one exception: a reply-only answer is
posted the moment you accept it when no accepted fix is waiting to push. With a
fix waiting it goes out with the push, and `Publish reply` posts it at once.

### Push

`Push N commits` in the Branch header pushes every
accepted comment at once, whatever is selected. `Push only this one` sends one
fix with the earlier commits it carries.

- A clean preview pushes on that click. Otherwise it confirms inline with
  exactly what goes out and the commit style.
- A blocker (uncommitted changes, a commit nobody approved, a fix still running)
  replaces the confirm with its reason and the one move that clears it.
- A partial push says how many landed, marks the comment that did not with its
  reason, and offers `Retry push for N`.

When the push failed because origin moved, `Sync and retry` asks first, then
fetches origin, rebases the branch's unpushed commits on it in a copy without
pushing, and checks the push again. If they conflict with the new commits it
stops and says so, and the branch stays as it was.

### The publication

Behind the push runs a **publication**:

1. Lock the conversations it will publish.
2. Push the branch once, if there is code to send.
3. Post each reply, then resolve each thread on GitHub when you are allowed to
   there. Otherwise the thread stays open for the reviewer.

Goodboy saves a receipt for every step, and the outcome it reports is read from
those receipts: a thread shows as resolved only after GitHub confirmed it.

- A publication that stops halfway picks up at the first step without a receipt
  and never pushes or posts twice.
- Confirming the same publication twice runs it once.
- A publication is the only way a reply gets posted or a thread gets closed.

## How a reply reads

**Workspace › Rules › Review replies** sets the tone (Terse by default,
Friendly, Formal, or Like your replies, from a style note that **Learn from your
replies** writes from your last 20 review replies), the reply templates, **Sign
replies**, **Resolve the thread** (on by default), the commit style (new commit
or fixup of the commit that added the line) and **Update the reply after a
squash** (on by default). The page the reader sees is in
[../features/review.md](../features/review.md#replies-in-your-voice).

- The voice goes into the agent's prompt, and one value signs everything
  Goodboy posts.
- `learnWorkspaceReplyStyle` reads only the projects on GitHub, and a failed read
  leaves your note unchanged and says so.
- The two templates, When fixed and When not changing, are filled in code; the
  agent writes only `{reason}`. The other variables are `{commit}`,
  `{commit_story}`, `{fixup_of}`, `{reviewer}`, `{file}` and `{line}`, and the
  defaults are the reason, then `Fixed in {commit_story}.` or `Leaving this as
is.`
- `{commit_story}` is `{commit}` plus `c81e5aa, squashed into e31b9f4` when a
  history rewrite folded the fix. Reply and page always read the thread's last
  commit after rewrites.

### Update the reply after a squash

The setting is stored per workspace in the `settings` table under
`review.edit_posted_reply.<workspaceId>` (`0` = off). After a history rewrite is
pushed and a reply Goodboy posted names a sha that moved, Goodboy:

1. edits that reply in place with `updateReviewComment`
2. adds `Update: c81e5aa was squashed into e31b9f4.` (or `is now`) above the
   signature, once per sha change
3. rewrites the delivery receipt body so the Branch page shows the same text as
   GitHub

Replies from people are never edited. The per-thread history (first sha, folded
or not, posted sha and body, update lines) lives in the `settings` table under
`resolve.commit_story.<sessionId>.<threadId>`, so it needs no migration.
