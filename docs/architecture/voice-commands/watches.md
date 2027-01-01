# Watches

> **Read this when** you change what Fido can wait for, when a watch fires, or
> what happens then. **Not for** reminders with a time, see
> [capture.md](../../features/capture.md#reminders).

A watch is a row of `voice_watches` and the entry of `voiceWatches` in the voice
slice. It holds a condition (one of `WATCH_KINDS`, the object it reads and the
head commit seen when it was set), an optional `thenStep` (a command id and its
args), a state (`waiting`, `fired`, `stopped`, `expired`), a 24 hour end and the
turn that asked. The model sets and stops one with `watch.create` and
`watch.stop`, and reads them with `look.watches`. Both commands are reversible:
the inverse of one is the other. The model chooses `then` from `merge` and
`open`, never a command, so `watchThenOf` builds the step and the model cannot
plant one.

A condition reads state the app already polls. `pullRequestWatchReadOf` answers
the four pull request conditions, and `sessionNeedsYouOf` and `agentFinishedOf`
in `features/voice/watch/readers/` the other two. `watchStateOf` returns
`isMet`, `isGone` and the head sha, and never calls the host. Time is not a
condition: it is `reminder.create`.

## When it is checked

`useVoiceWatches` reads the rows and runs `checkVoiceWatches` once on launch and
on each window focus, which is how a window learns of a watch another one set.
`startPoll` repeats it every minute only while a watch waits, and the store
subscription runs it after the store settles. `loadVoiceWatches` leaves the
state alone when the rows did not change. One pass at a time runs
(`checkVoiceWatches` queues a second call into a rerun). For each waiting watch:

1. It stops while `isWatchQuiet` is false (listening, working, a loop or a plan
   that waits). A watch never replaces a phrase in progress. It stays `waiting`,
   so it queues behind a pinned confirm: `heldWatchCountOf` counts the waiting
   watches that are met or expired and `MoreWaiting` shows the number in the
   confirm message. The settle subscription runs the pass again after the
   answer, and the oldest watch goes first.
2. A watch past its end moves `waiting` to `expired` and writes one line.
3. A met watch moves `waiting` to `fired` with
   `UPDATE ... WHERE state = 'waiting'` (`moveVoiceWatch`). Only the window
   whose update changed a row goes on, so two windows act once.
4. It starts a plan through `startPlan` with `origin: 'watch'`. The words are
   written by `firedTextOf` (or `changedTextOf` when the head sha moved), with
   no model call. The `thenStep` is the one step, resolved in advance through
   `PlanInputStep.resolved`, and it goes through `runVoicePlan` and every gate.
   `pullRequest.merge` is a confirm step, so it pauses on the pinned confirm
   card with the exact merge. A step that does not need a yes runs and says so.

## Another workspace

`checkVoiceWatches` handles the workspace in front. The other workspaces have no
sessions in the store, so `checkAwayWatches` handles their watches, unless
another window has that workspace open (`isWatchElsewhere`). It ends the expired
ones. For a pull request condition it finds the saved link by workspace,
repository and number and reads that pull request from GitHub
(`awayPullRequestSnapshotOf`). A met watch with no `thenStep` moves to `fired`,
writes its line in its own workspace and shows it as a toast or a banner. With a
`thenStep` it stays `waiting` and is told once, because a plan runs only in the
workspace it belongs to. Session, agent, GitLab and Bitbucket conditions wait
until the workspace is in front again.

## Limits

`watch.create` limits to 10 open watches per workspace, checked in the store and
again in the database before the save. A watch stays in the open state only
while the row says so: a failed write leaves the store as it was and reports the
error. When the host can merge when green (`canMergeWhenGreenOf`, which reads
the same action the PR page offers), `watch.create` for checks then merge
refuses with the offer, and the model plans `pullRequest.mergeWhenGreen`
instead: one confirmed write, no watch. The open watches go to the model on
every round (`openWatchLinesOf`).

`watch.create` also refuses a thing that already happened and a second watch of
it. When a plan cannot start, `tellWatch` writes the line as a failed turn, so a
fired watch is never silent. `checkVoiceWatches` lives in
`features/voice/watch/`, so the store never imports it.
