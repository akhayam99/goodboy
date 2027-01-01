# How a plan runs and is remembered

> **Read this when** you change how the steps of a spoken plan run, ask, fail,
> retry or undo, or what is saved of a phrase and of a topic. **Not for** the
> fields of one command, see [commands.md](commands.md), or the rounds with a
> model, see [loop.md](loop.md).

## The run

`startPlan` makes the plan id, stores the plan, reads the screen once, and
`runVoicePlan` walks the steps one by one. For each step it resolves the
arguments once and keeps the ids on the step, checks `pre`, pauses on `needs`
for a clarify or a confirm, then runs through `commitAfterConfirm`. A confirm
command cannot run without an explicit `confirmStep`: the executor throws if it
is asked to.

Steps of the same command that need a yes are asked once: the pending confirm
lists them in `covers`, and the yes leaves a `grant` on each. A step whose text,
ids or `seen` facts differ from its grant when its turn comes asks again.

The first failure stops the plan and the later steps are skipped. `retryStep`
reruns the failed step on its stored ids, then puts back the steps the failure
skipped and continues with them. A retry of a confirm step asks again, and a
confirm step in the tail asks too. Steps that `cancelPlan` skipped stay skipped.

A new plan or `cancelPlan` invalidates the claim of the old one: steps that have
not started are skipped, a step that is running finishes and reports into the
history. Every action names its plan id and step index, and an answer for an old
plan id is dropped. A step shows `running` only while its command runs: a cancel
during the resolve skips it.

## Yes, no and the other control words

Yes, no, cancel, the second one, try again and undo that answer a card or the
plan; they are never part of a plan. `submitUtterance` matches them with
`controlOf` before the coordinator sees the words and runs them through
`runControl`: confirm the waiting step, pick a candidate, cancel, retry the
failed step, undo the latest entry of the workspace in front. When nothing waits
for them the words go to the coordinator as usual. `startPlan` refuses a plan
that holds a control command. The palette keeps them in the map as commands that
refuse to run.

- **A strict yes.** A step whose risk is `confirm` takes only the words of
  `isStrictConfirm` or its own verb (`confirmVerbsOf`). With the microphone open
  only a phrase that holds the verb counts (`holdsConfirmVerb`), and
  `wordToSayOf` names it.
- **Late words.** `isBegunBeforeAsk` compares the start of a phrase, or the
  press of a hold, with the `askedAt` of the step. Words begun before the
  question confirm nothing.
- **Our own voice.** Speech that ran over a reply read aloud carries
  `isOverReply`, and `runControl` never confirms from it.
- **Two minutes.** `expirePlan` cancels a confirm after `CONFIRM_IDLE_MS`. The
  row then offers **Ask again**, which reads the state again. `renewConfirmWait`
  starts the time when the question shows, and an expired wait stays expired.
- **None of them.** `refusedChoiceOf` reads the refusal and what follows, and
  `refuseChoice` closes the question. `submitUtterance` closes an old question
  once a newer phrase was meant for Fido.
- **A reply.** `openReplyOf` reads a phrase as the pick of an open question for
  ten minutes. `replyOptionOf` matches it by place or by the words of the
  option.

## What is saved of a phrase

The history is one `voice_turns` row per phrase, written at the start of the
tool loop, after each round and after each outcome through `writeTurn`, the one
function that owns its storage: it saves the row first, changes the store only
after the save and drops the answer of an older write of the same turn. When the
newest write fails it shows the last one that did save (`turnWrites`). The store
keeps `voiceTurns` by id and `voiceTurnIds` newest first, so a row subscribes to
one entry. The loop and its plan share one id, so one phrase is one row. A turn
that read untrusted text keeps `isTainted` once set, and the summary fold gets
only the lines the app wrote for it (`turnLineOf` with `isForSummary`): what was
said, the reads, the steps and the outcome, never the answer or a question the
model wrote.

### One row per topic

The conversation is one `voice_threads` row per topic. A phrase keeps the topic
it was said in: `ensureVoiceTopic` gives its id before the phrase starts, on the
loop and on `PlanRun.threadId`, and `notePlanTurn`, `noteAskedTurn` and the loop
pass it to `recordVoiceTurn`, which takes no null: a turn never goes to "the
newest topic". The first phrase of a workspace has no topic yet, so
`ensureVoiceTopic` holds a new one in memory and nothing is written until a turn
lands in it. A phrase that did nothing leaves no row, so no empty topic shows in
the chat or counts among the twenty kept.

Every write goes through `saveVoiceThread`, a compare and swap: it reads the
row, applies the change, and writes only where the stored row is still the one
it read. If another window wrote first it reads again and applies the same
change, four times at most, then fails with the error of a failed save.
Recording a turn, a picked option, the fold and the close of a topic all pass
through it (`write` in `threadActions`). A fold is dropped when the summary or
the turns it read are no longer there. The result goes in `voiceThread` only
when that topic is the one in front. A late answer after a workspace change or
after New topic is saved in its own topic, keeps that topic's `lastAt`, and
closes no other one.

### Undo and restart

Each step keeps its ids and its inverse call. `undoHistoryEntry` undoes the
steps of an entry in reverse, through the undo stack in the same run and through
the saved inverse after a restart, when `pre` still passes. `registerUndo` wraps
the stack entry so the global undo marks the same step through
`markStepsUndone`; once its undo id has left the stack, a row never falls back
to the inverse in the same run. `loadVoiceTurns` marks a row left running as
stopped only when no other window can own it (`orphanedBefore`).

A row with no workspace is loaded and never shown (`isTurnHere`), a spoken undo
never touches it, and **Clear conversation** leaves it alone. The newest 1,000
rows stay per workspace. No audio is stored.

A turn stored without items falls back to its steps (`turnItemsOf`).

## When a topic folds

`foldVoiceSummary` folds the oldest turns into the summary once the live ones
reach `turnsFoldAt`, and keeps the last six. It runs latest only, warns quietly
when it fails and tries again at the next turn. A topic that closes folds the
rest (`closeVoiceThread`). `useVoiceControl` reads the topics again on window
focus, so two windows on one workspace agree.
