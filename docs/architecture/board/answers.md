# An answer waits five seconds, then goes out once

> **Read this when** you change the answer to an agent's question: the wait with
> Undo, Send again, or what happens when a window closes meanwhile. **Not for**
> how Home picks the question, see [home.md](home.md), or a tool that waits for
> permission, see [permissions.md](../../concepts/permissions.md).

`store/slices/open-questions/held/` is the one owner. Home, the page of the
session and the phone use the same path.

## The states

- **Held** lives in the window (`heldAnswers`) for `HOLD_MS`.
- The others live in the row of the question, and `moveAnswer` in `packages/db`
  is the one function that moves it: waiting for the rest of its group
  (`answer_waited_at`), claimed by a sender (`answer_claimed_at`,
  `answer_claimed_by`), not sent (`answer_failed_at`, `answer_error`), delivered
  (`answer_delivered_at`, set when the turn started).
- A move names the claim it moves from, so of two senders one wins.

## Nothing is sent twice

- `holdAnswer` starts the timer, writes the answer to local storage
  (`writtenAnswers`) and adds an operation to the undo stack. `claimHeldAnswer`
  marks it as sending before the first await, so the timer, a second answer and
  `settleHeldAnswers` can't send it again.
- Saving an answer claims it in the same write. `sendAnswersToSettledAgents`
  claims again before it prepares the turn, and moves the answer to not sent
  when the turn does not start.
- `reopenUndeliveredAnswer` refuses a claimed answer, so Undo never says yes to
  one on its way. Only an open question can be dismissed.
- `markOpenQuestionAnswered` writes only while the question is open and says
  whether it did. An answer that comes second is given back with **Copy your
  answer**.

## Nothing is lost

- `openWorkspace`, `WindowCloseSheet` and `AppQuitSheet` settle the held answers
  first. `startingAnswers` counts the agents about to start, and `app_quit_held`
  tells Rust, so Quit asks.
- `writtenAnswers` keeps its copy until the agent has the answer.
  `sendWrittenAnswers` sends the copies of this window and of windows that are
  gone, when the board is ready and when a window leaves.
- `isClaimDead` says when a claim is lost: its window was loaded again, is gone,
  or took more than five minutes. Until `isPresenceKnown`, no claim of another
  window is.
- A claim keeps `answer_failed_at`, so a **Send again** that is cut short stays
  on screen.

## A group goes out together

An agent with several questions gets one turn. `sendFreedAnswers` runs in
`loadSessionOpenQuestions`, the read that follows every closing, and sends what
waited when no question of that agent is open. Another window only follows
(`followSessionOpenQuestions`). A message typed meanwhile takes the waiting
answers along in its own turn (`answersToTakeAlong`). An answer that goes back
to waiting looks once more whether its group is complete.

## What counts as not sent

The view `unsent_answers` is the one filter, for the store and for
`attention.rs`.

- An answer that waits stays in it even when its agent worked on something else
  since.
- A row with no mark at all comes from before these columns. It counts for seven
  days and only while its agent is there and has not gone on, so an old answer
  never lights up Home after an update.
- `withUnsentAnswers` builds `pendingOpenQuestionDeliveries` from it at every
  read, so the database always wins.
- `undeliveredOf` reads what an agent never got from the view
  `undelivered_answers`, plus an answer that waits for an agent marked done.
  `sendOutTurn` alone says whether something went out.

A held question leaves every count: `askedQuestionsOf` drops it and
`stageInfoOf` counts with it, so the lanes, the sidebar, the Dock badge and the
banners agree. What decides about agents, such as `holdForUserQuestion`, still
reads `sessionOpenQuestions`.
