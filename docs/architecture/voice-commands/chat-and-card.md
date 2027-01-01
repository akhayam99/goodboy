# The Fido chat, the card and their keys

> **Read this when** you change what Fido shows: the chat in the dock, the small
> card over a page, the rows of a step, the questions, or the keys that answer
> them. **Not for** what a step does, see [plans.md](plans.md).

## One surface for the chat

The chat is the dock pane `AssistantPane` and nothing else. `DESTINATIONS` keeps
the id `voice` for the palette only. An old saved `voice` page folds to the
board, and `restoreLocation` opens the chat wide for it. `ASSISTANT_NAME` is the
one label of the door, the palette and the pane.

- **Wide** is `maximizedDock`, the state every maximized tool uses.
  `openFocusRef` restores the dock before it opens a row. It is in the session
  eviction list, so a restart starts narrow.
- **Rows**: `AssistantTurn` subscribes by id. `turnItemGroupsOf` keeps the steps
  of a turn in one list and folds the reads into one group. One `AgentWorking`
  row shows while the turn runs.
- **The pane reads the turns**: it draws the stored items of each `voiceTurns`
  row and the live plan of the same id.
- **The composer** is not a dictation target.

## A step and its question

The chat and the card share `ConfirmAsk`, `ChoiceAsk` and `ActLine`. The state
of a step comes from `stepWordOf`, its text from `stepTextOf`, its question from
`askQuestionOf`. A finished step is put in the past by `doneTextOf`.

- `nameWaitingSteps` writes the text of the steps that wait. One that points to
  an earlier step stays unnamed until it runs.
- `foldedLineOf` gives the folded line and `canUndoWholeTurnOf` its **Undo**.
  `isEndOfSteps` hides an end line that the rows already say.
- `canRepeatTurnOf` hides **Ask again** and **Retry** of a phrase, and stops the
  call, once one of its steps is done. `canRetryStepOf` hides the **Retry** of a
  step that needs more words.
- **Undo** of a row calls `undoHistoryEntry` with a `stepIndex`, so it undoes
  that step and no other.
- A pick goes through `pickTurnChoice`. It writes `picked` on the turn, and only
  after the write submits the option as a typed phrase. With `isPicked` the
  option skips the control words, so an option named yes never confirms another
  step.

## The card over a page

`VoiceCardHost` draws it, and `cardViewOf` picks what it says from the phrase,
the open microphone, the plan and the turn of this window. `cardPlaceOf` places
it from the page column and the dock. There is no place when the column is under
420 or a dock tool is maximized: then `useNarrowChat` opens the chat for a
result.

- **It has no overlay role**, so `OVERLAY_SELECTOR` never matches it and no
  browser tab hides. Its choices are a `group`, never a `listbox`.
- **One owner per key**: `CardKeys` mounts `useAssistantKeys` and an Escape only
  while a card shows, because the pane owns them when it is open. All of them
  stand behind the typing guard. `useBoxEnter` confirms from the empty box of
  the chat after `CONFIRM_READ_MS`.
- **How long it stays**: `cardStayMsOf` counts and `endCardStay` is the one end.
  A note that comes late keeps its own time to read.
- **Notices**: `noticeCardOf` turns a blocked microphone, a model on its way and
  a listening note into one view with at most one action. A waiting step and
  running work stay in front of it. `markNoteSeen` stores a first time note as
  told only once a line drew it.
- **Closing it** cancels a waiting plan and stops listening. Work that runs goes
  on.

`PillBar` shows only while neither the chat nor a card does, and for dictation.
It holds the one live region (`floatAnnouncementOf`).

## Loaded on demand

The pane is its own chunk. The command map, the fast lane, the resolver, the
prompt and the thread load on the first hold, palette phrase or thread
(`loadVoiceEngine`), and `voiceEngineSlot` keeps them. App start loads none of
it, and `lazy-boundaries.test.ts` guards that. A failed load marks the phrase
`unloaded`, and `retryUnloadedPhrase` submits the kept phrase only while it
still holds the line.

## The palette

`phraseKindOf` tells a phrase from a search, and `isAnswerablePhrase` puts **Ask
Fido** first when an `ask.*` pattern fits. `voicePhraseEntry` opens the chat and
submits with `source: 'typed'`.

## Answers

An `ask.*` command returns an `Answer` built in `features/commands/answers/`
from store data only, with the functions that draw the pages, so a number is the
same in both. `answerTargetsOf` gives the targets, and the first one is the
step's `touched`, so it joins the conversation. `linkedAboutOf` adds its task,
pull request and session.

Tracker answers read `trackerSources`. `TrackerFeed` keeps the feed fetching on
every page, and a connected tool that was not read yet says **Not read yet**.
`ask.nextMove` makes no model call.
