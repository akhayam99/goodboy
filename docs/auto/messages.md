# Messages to the Lead

> **Read this when** you change what happens to a message typed to the Lead:
> how it is queued and delivered, the one queue at the end of the chat, Edit,
> Remove, Send now, Send to Lead, the files a message carries, or the reminder
> a helper gets when it did not close its work. **Not for** a message to a child
> of the tree ([children.md](children.md#talking-to-a-child)) or the Lead's
> chat layout ([chat.md](chat.md)).

## A message is an outbox row

A message to the root of an Auto tree is never a plain turn.

1. `sendTurn` hands it to the runtime (`routeAutoUserTurn`), which creates the
   tree if missing and queues the text as a `user` outbox row.
2. Once taken, the user's words go to the transcript as an `operator_text`
   event carrying the outbox row id, drawn once Auto read it
   ([One queue](#one-queue)).
3. Auto reads the row with the next delivery, which prints the row id as `message
id`. Approving a plan takes the same path ("Approved plan v1."). While a plan
   waits, a bare message adds a neutral line about that plan, never an order to
   revise ([workflows-and-plans.md](workflows-and-plans.md#a-message-while-a-plan-waits)).

A turn that is neither an operator message nor a child's is left to the plain
turn.

A message the runtime cannot take, or one with a file that is not an image, is
refused "The Lead didn't get your message". With no Auto door registered yet,
the refusal is `AUTO_STARTING_SENTENCE` ("The Lead is still starting. Retry in a
moment."), shared by every Auto action that finds no door. The composer keeps its
text either way.

The text Auto builds for its own agent (the ledger, the budget line, the
results, "MESSAGES FROM THE USER") is stored with `deliveredBy: 'auto'` on its
`user_text` event, set by `startTurnRun` when the turn's origin is `delegation`
(the root's deliveries and a child's first brief). It is never a bubble and
never a row: the `auto_delivery` item only starts a turn. An event with no
origin is a bubble: there is no text sniffing. The delivery keeps the whole
text; a resumed Lead reads the news only ([blocks.md](blocks.md#a-turn-is-news-and-the-ledger)).

When another window still holds the lease of the tree, for up to 30 seconds after it let
go of the workspace, the message is saved and goes out on the first tick that gets the
lease while a window shows its session. The tick reads such messages from the database
(`listAutoTreesToRecover`), so they survive a reload.

## Answer while working

A `user` row is delivered in every phase that takes a turn, `waiting` included
(`chooseDeliveryRows`, `isMessageAtOnce` in `deliverNext`), all pending rows in
one turn, while the agents keep running or wait to start. A start in flight, one
that waits for a busy folder for example, does not hold the tree in `delegating`
(`launchingIds`, `readNextToStart`).

- The turn moves the tree to `deciding`. Results that settle meanwhile send it to
  `merging` (`settleAutoTurn`), so they all go together in the next turn, once
  (`deliverLead.sqlite.test.ts`).
- Delivery is once per outbox row id: a claimed or accepted row is never
  `pending` again, and a lapsed lease reuses the stored delivery and its id.
- Stop wins: a stopping tree delivers nothing.

The claim stores the turn number (`turns_used + 1`), read back as
`readMessages`, so a note reads "Not read yet" or "Read at turn n"
(`noteWordOf`). Remove is the undo until it is read. A note the runtime could
not deliver keeps "Not read yet" in the chat and stays editable.

A queued note shows in the composer tray with Edit and Remove. A note the Lead
has read is not a row. An artifact opens from its chip on the agent's line in the
chat.

## What a note is

A `user` outbox row carries `origin` (`operator`, `permission`, `continue`,
`answers` or `system`) and `userText`, the words as typed. The caller that knows
why it sends sets the origin through `rowOrigin` on `SendTurnInput`; with none,
the row is `operator`. `routeAutoUserTurn` passes both to the Auto door
and writes the bubble only for an `operator` row. `payload.text`
stays what the Lead reads, held answer lines included.

`acceptedNotesOf` (behind `readMessagesOf` and `requestMessagesOf`) and the pending rows go through `noteTextOf`: a note is the
trimmed `userText` of an `operator` row, or of a `permission` row that carries a
denial reason. Every other origin, an unknown one and an empty text are no note.
The chat and the queued rows show the note text, never `payload.text`.

A row written before 0.43.1 has no origin and shows no note.

## One queue

The transcript holds only what Auto has read. Everything not delivered sits at the end of
the chat as grey bubbles in send order (`QueuedBubbles`, rows from `queuedRowsOf`):
the tree's `user` outbox rows (`pendingMessages`, with images), then the agent
queue (`store/slices/agentQueue`, used while the root's turn runs).

- A message the drain moves from the agent queue to the outbox keeps its place:
  `routeAutoUserTurn` reads the trees again before the tray lets go, and the
  `sending` tray row is hidden once its outbox row is in the view.
- `rowsByDeliveryOf` draws an echo with an `outboxId` only right before the
  delivery event that lists that id in `outboxIds`, so it never jumps above
  earlier rows. A pending or withdrawn echo is never drawn, after a restart too.
- A claimed row (`claimedMessages`, read from the outbox) is drawn from the moment
  a Lead turn takes it until its delivery event lands. `usePlacedRows` keeps
  the echo of a typed message and adds one line, after a restart or for a start
  with no echo. It never adds a second copy of an echo that exists. A start that
  is refused gives the row back to the queue, and the usual failure and retry
  apply.
- A claimed row shows only words the user wrote (`echoTextOf`). A row the app
  wrote for the Lead, such as an approval, draws no echo.
- The queue shows stored answers as `Answer: ...` (`openQuestionAnswerLineOf`) and
  an approval row as Plan approved, never the text written for the Lead.
- A row dropped for another reason (`droppedMessageIds`) keeps its echo where it
  was written. Events from before the ids have no `outboxId` and stay put.

A Lead started from a task, with nothing typed, opens its chat with one line where
the message would be: the task's key and title, a click opens the task
(`leadTaskInsertionOf`, `linkedTaskLineOf`, from `sessionExternalTasks`). It shows only while no
user row, claimed row or pending row exists, and never for a session with no
linked task.

A row reads one status word: "Waits for this reply", "Waits for <task of the
child>" or "Waits for 2 agents" (`pendingMessageLineOf`, `waitingForOf`), or
"Not delivered" with the reason after it.

**Send now** (`runtime.sendNow`, `registerSendNowPort`)
delivers one row at once as its own Auto turn and leaves the children running.
It claims the row in the tree's queue with the phase revision and `claimed_by`,
so a child ending at the same moment cannot deliver it twice.

A waiting tree with no child in `starting` or `running` (a lost turn end) is the
watchdog's case: `deliverNext` delivers the pending `user` rows and logs one
`[auto] ... waited with no running agent` line.

## Edit and Remove

Both use one withdraw (`runtime.withdraw`, `registerWithdrawPort`,
`withdrawMessage`). In the tree's queue it checks the phase revision and ends the
`pending` row as `dropped`, reason `withdrawn` (`withdrawAutoOutboxStatement`,
guarded on `claimed_by IS NULL`); a row the stop dropped as `stopped` can be
withdrawn too.

- The row leaves, and for Edit the text and images return to the composer, only
  after the withdraw succeeded. The images are read first, so a failed read keeps
  the row.
- An already claimed row answers `delivered`: it arrives in the chat as any
  other, so words are never lost.
- A refused withdraw (another window runs the tree) shows its message and keeps
  the row.

## Send to Lead

A Move, a comment or a check can go to an open Lead without opening its chat
(`store/slices/send-to-lead`): queued for the root with its own id, drained at
once. Its source turns into one quiet row, "The Lead of X has it · Not read yet"
with Edit and Undo, then "The Lead of X is on it". Undo removes the message or
withdraws its row through the same withdraw, and frees a comment it bound.

A Lead stopped before the send reads "Not delivered: the Lead stopped" with Start
new Lead, which starts a run with the item as its ask and no form
(`startRoutedRun`); Undo while it starts stops that tree.

## A message to a merged branch

When every usable mount of the session has an ended pull request on its current
branch (`finishedMountsOf`: merged or closed, with no live one after it, on GitHub,
GitLab or Bitbucket), an operator message is saved as a `dropped` row with reason
`branch_merged`, `endedAs` (`merged`, or `closed` when none was merged) and
`endedNumbers` (the ended pull requests) (`submitUserMessage`). No turn starts and the hold of a run is not lifted. A note,
an answer or a message of origin `continue`, `permission`, `answers` or `system` is
never held. The row stays in the database, so the card survives a restart.

`readAutoTreeViews` reads every held row of the current generation, oldest first,
as `mergedHold`, and `LeadMerged` asks "This branch is merged. Where should the work
go?" (or "Pull request #421 is closed.", `mergedHoldSentenceOf`; a row saved without
numbers reads "This pull request is closed.") with two rows. The hold is also an ask: `leadAsksOf` lists it as `branch_ended`,
`autoTreeWordOf` passes it to `leadStopOf` as held, so the session reads **Needs you**
with the same title as its reason (`autoGlanceOf`) and the row opens the Lead. Every caller reads the outcome:
`routeAutoUserTurn` returns `isBranchHeld` and writes no echo, `deliverToLead` marks
the entry `waiting` instead of `sent` (it reads "Your message is waiting. Choose where
it goes." until the hold is gone), `handRebaseToLead` leaves the conflict unhanded
while it waits, and the phone answer says the message waits.

- **Continue here** calls the send now port with the oldest row. The runtime first
  runs `releaseHeldMessage` (every held row of the generation back to `pending`,
  `isMergedWaived` set), then delivers them as any other. A second press finds
  pending rows and sends nothing more. Later messages of the tree find a row with
  `isMergedWaived` and are not held, and the delivery states the choice instead of
  "This branch is finished" (see `docs/auto/blocks.md`).
- **A new run, on a new branch** first takes each held message without a picture off this
  branch through the withdraw port (which takes `branch_merged` rows like `stopped`
  ones), then runs `startLeadFromNotes` with the texts it took as the goal and opens
  the new task. The notes of the old run go beside the goal, not into your words. A message that already went to the Lead is not carried. If a withdraw
  fails, no Lead starts. If the new Lead fails to start, `putBack` sends each taken
  text to this Lead again, so it is held again, and the error says so ("Your messages
  are held on this branch again."), or says they were taken off and could not be put
  back. A message with an attachment stays held, because `startLeadFromNotes` carries
  text only; when every held message has one, the button is not shown.

## A message the tree cannot take

A `user` row is never sent to a tree that cannot run a turn; it reads "Not
delivered".

| Tree                  | Row action                                                                       |
| --------------------- | -------------------------------------------------------------------------------- |
| Blocked by the budget | **Change limit**; a raise delivers it                                            |
| Blocked otherwise     | **Retry** resumes the tree and delivers it (the send tries once)                 |
| Stopped or stopping   | None ("The Lead was stopped." in the tooltip); Edit or Remove still take it back |
| `finished` or `done`  | Taken as a normal follow-up turn                                                 |

Stopping drops pending rows as `stopped`, but `readAutoTreeViews` keeps them in
`pendingMessages` while the tree is stopping or stopped, so they still show. Rows
of old trees show the same way on load and are never auto-sent.

## Images and files

A message may carry what the session chat takes: images, a PDF, other files.

1. `routeAutoUserTurn` writes them once to the session's scratch folder
   (`storeAutoImages`; `attachmentKindFor` makes a PDF a `file`) and queues them
   on the row (`images` in the payload, files included).
2. The queued row shows image thumbs and a file count; the echo keeps them
   (`operator_text` `attachments`).
3. The delivery hands them to Auto's turn by full path (`storedAttachments` on
   `sendTurn`), never written again.
4. A child gets the images that are still open, or exactly the ones its delegate
   spec names, never the whole history ([attachments.md](attachments.md)). The
   launch reads them once into the attempt's snapshot
   ([children.md](children.md#why-an-agent-exists)), so a relaunch hands over the
   same images.
   When the turn runs in a worktree, `prepareTurn` copies each stored file into it
   (`readableAttachmentRefs`, under `.goodboy/attachments`) and the prompt names the copy by its
   relative path, so a confined agent can Read it. A failed copy starts no turn.

A file that cannot be written refuses the message with "The Lead couldn't keep
the files. Attach them again.": nothing is dropped silently.

## The one reminder to a helper

A helper whose turn ends ok with no closing line gets one more turn before it
fails. `finishAttempt` asks `nudgeToClose`, and `startCloseNudge` writes in one
transaction: the old attempt ends `no_closing_envelope`, its cost is
reconciled, a second attempt of the same delegation is added with its own
reservation, and the tree counts one more attempt. The delegation keeps its run
slot and stays open, so the Lead is not woken. `closeNudge.sqlite.test.ts`
covers each case below.

- The message (`composeCloseNudgeKickoff`) asks for the closing line, only what
  the report still misses, and no new work. A reading role and a scribe are
  asked for their output blocks again. A provider that keeps no session also
  gets the brief, an answered question with its handed over report, and where
  it stopped.
- The second attempt keeps the baseline, launch guard and frozen inputs of the
  first, so changed files, checks, a push and attachments cover both turns. The
  result joins both reports (`closingAfterNudge`).
- One reminder per delegation. A second miss fails `no_closing_envelope`. A
  reminder that cannot start fails the same way, with the first report and the
  first turn's verified changes (`nudgedEvidenceOf`).
- No reminder when the turn ended in an error or was cancelled, the limit has
  nothing left, the tree is blocked, stopping or stopped, the helper is being
  stopped, a message waits in the helper's queue (that message continues it),
  or the delegation is a revise.
- A late end of the first turn finds its attempt ended and is dropped.
- It starts like any child, so it waits while the Lead's turn runs, and the
  real port waits for the first turn of that agent to close
  (`waitTurnSettledFor`), then checks the tree and the attempt again
  (`isChildStartLive`), so a Stop during the wait starts nothing. After a
  restart `launchChildren` starts it.
