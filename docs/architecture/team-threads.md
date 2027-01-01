# What Team does with a thread

> **Read this when** you change a question about a Slack thread, the look for a
> bug, a drafted reply, the task or the session made from a thread, or how a
> press or a mark on the Team page is kept. **Not for** which row waits and why,
> see [team-rows.md](team-rows.md), or how Slack is read, see
> [team-reader.md](team-reader.md).

What a person sees is in [features/team.md](../features/team.md). The code is in
`apps/desktop/src/features/team/`, one folder per subject: `work/` (questions,
drafts, tasks), `bug/`, `way/`, `session/`, `look/` (what Fido reads) and
`view/`.

## The page

- `teamListOf` orders a list and `useTeamSelection` holds the time each row was
  first seen with, so no row moves while a thread is open. `useTeamSteady` keeps
  the order while the pointer is over the list.
- `markTeamRow` and `undoTeamMark` write one transaction each. A press takes the
  newest message that was read (`teamFetchedTsOf`), so an answer known only by
  its time still counts when it is read.
- `useTeamSeen` writes the newest message on screen only when the window has the
  focus and Slack gave the thread.
- `TeamFeed` keeps the number beside Team true while the page is closed.
- Keys: `useColumnFocus` gives the focus to the first field of the open form, or
  to Ask, when the thing that had it goes. `hasFieldFocus` keeps what comes late
  away from a field in use. `useSentenceRest` keeps the plain keys quiet after
  Esc in a field with words, here and in Mail. `useFormEscape` keeps a task or a
  session open once you typed in it.

## A question

`askAboutThread` keeps questions in `teamChats` and replies live apart in
`teamReplies`, so no question can end up in one. Both are in memory only. Every
way to ask runs `pressThreadQuestion`, the spoken one too (`list.ask`).

1. `threadQuoteOf` puts each message in an untrusted block, masked before it is
   cut: the first one, then the newest that fit.
2. `threadAnswerOf` asks `readMailAnswer`, the reader without tools that Mail
   uses, for an answer or for a need from a closed list (`threadNeedsOf`).
3. `readThreadNeed` does the read with the functions of Fido, and `lookBlocksOf`
   frames the result. `THREAD_LOOK_LIMITS` holds the ceiling.

- **Before the first read that goes out**, `isThreadPublic` asks Slack. In a
  room that is not public nothing goes out by itself.
- **The agent never gets the thread.** `readCodeNeed` and `checkThreadInCode`
  give it the question and the account. `confinedRoutingOf` picks who may start
  by itself.
- **Cost**: `sumSpendOf` stays empty when one call told no cost, a lost call
  too. A failed question keeps its sources and its cost.

## The look for a bug

`lookIntoThread` keeps the look as a turn of `teamChats`. `bugAccountOf` runs
the reader with the limits of a question, and `bugAccountFrom` takes links and
addresses out of the account.

- **The start**: `startLookWhenHeld` starts the agent by itself, on the press
  and on **Retry**, only on what `confinedRoutingOf` gives and only while the
  look still runs. `readBugInCode` gives it 10 minutes at most.
- **The answer is checked**: `bugFindingOf` checks and masks it.
  `code_lines_read` in Rust says which lines exist and asks git for their last
  change and the branch, with no fetch. What comes later is left out.
  `foundPlacesOf` picks the project of each place.
- **Stopped or broken**: `stopThreadLook` keeps an account that was written. The
  cost stays empty, since a stopped agent told none.
- **Off screen**: `tellLookOver` puts one line in the bell, and it settles with
  the app that held the analysis.
- **Next steps**: `bugAnalysisOf` writes the text that the task and the goal
  get, with no name of a person. `readTaskOf` finds the task of the thread by
  its key or link, never by its title.

## A drafted reply

`draftThreadReply` cleans the text with `harmlessMentionsOf` and refuses a link
you didn't give or a path outside the repository.

- **A draft is dropped** when the Slack account changed since the press
  (`useThreadDraft`) or the text did (`putTeamDraft`). `hasNewerMessages`
  compares the thread with what the draft read.
- **What it may hold**: `hasPrivateFact` refuses a number, a link or a mail
  address of an answer that read a task or the code, unless the thread or you
  wrote it. `withoutReadTasks` lets the key of an opened task pass, and
  `isPlainCount` a small count. The dates Goodboy adds to the messages are no
  words of the thread.
- **Sending**: `sendTeamReply` refuses a draft with an open bracket
  (`hasOpenChoice`) and signs drafts only.
- **Asked by Fido**: `team.draftReply` leaves the goal in `teamAsks`, and the
  open reply takes it once (`takeTeamAsk`), after a reply that is being sent.
  That draft skips a provider you refused for Slack (`refusedReadersOf`).
- **A refusal**: `slackRefusalOf` in `features/integrations/slack/` is the one
  table from an answer of Slack to its sentence and its button, for replies,
  reactions and drafts of agents. `withNewSlackKey` frees the replies the old
  key held.

## Drafts in the person's way

`ownMessagesOf` picks the messages and `ownWordsOf` takes out code, quotes,
mentions and links. `ownFeedOf` gives nothing while Team still holds the person
of an older key.

`learnTeamWay` saves the note only when the row is still the one it started
from. The row is `slack.way:<team>:<user>` in the settings. An empty note means
that the offer was made or the note deleted, so it isn't offered again.
`draftThreadReply` puts the note in an untrusted block. `forgetTeamWays` removes
the notes of people no workspace is connected as.

## A session or a task

- **A session**: `teamLaunchSpecOf` writes the goal and covers codes and keys in
  it. A thread that isn't public asks no provider for a brief, and its words
  stay out of the titles (`seededTitleOf`). `isPrivateSlackTask` keeps the room
  out of branches, pull requests and the lines on linked tasks that Scribe
  reads. Scribe still reads the goal, like every agent.
- **A task**: `threadTaskSourceOf` builds the source over `threadQuoteOf`, for
  the sheet all trackers share. How a task is written once is in
  [hosts.md](../hosts.md#create-a-task-on-a-host). `noteTeamTask` keeps the key
  in `teamTasks`, in memory only.

## Connect

`slackScopesOf` turns the choices into permissions, and
`slackPermissions.test.ts` holds them together with the texts and with
`SECURITY.md`.
