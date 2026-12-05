# Meetings copy deck

> **Read this when** you write or change a string a person reads while a call
> is transcribed, or after it: the notice, the consent step, a delete confirm,
> a disclosure. **Not for** how the feature works (see
> [docs/features/](../features/)) or the promises about data (see
> [SECURITY.md](../../SECURITY.md) → Meetings you transcribe).

This page lists the final strings. The code owns them in
`apps/desktop/src/features/meetings/copy/`, one file per string or small
group, and `meetingsCopy.test.ts` checks them against the rules below. A unit
that shows one of these strings imports it. It never retypes it. A change to a
string changes its file, this page and the lawyer read
([lawyer-brief.md](./lawyer-brief.md)) in the same commit.

## Rules for every label

- A label is a verb and an object. `Start transcribing`, `Delete transcript`,
  `Create report`.
- No "I", "me" or "my" in an option, and no "AI". Name the provider or say
  "coding agent". One exception: `Pause me` and `Resume me` are the owner's own
  words for their own voice, on the call chip only, and
  `meetingsCopy.test.ts` names them. The chip strings are first person with
  contractions (`I'm not writing your mic. I'm still transcribing the call.`,
  and the two lines for a paused mic with one channel or a paused transcript,
  in `MIC_CHIP_COPY`);
  the strings of the meeting pages stay second person.
- `Show` and `Hide`, never `See`. `Cancel`, never `Not now`, with one exception:
  `Not now` is the label that turns down the offer on the call chip, and only
  there. The notice keeps `Cancel`. `Stop transcript` stays quiet: it is a stop
  verb, never filled.
- A bare `Remove` or `Delete` is not a label. The object comes with it.
- Contractions in every string the reader sees. No em dash, no en dash.
- A number comes from one function: `formatInteger` for words, `countNoun`
  for a count with its noun, `formatBytes` for a size.

## The notice

The one first person string. It is text the user pastes in the call chat, so
it speaks as the user. `callNoticeOf` is the only exception to the no "I" rule,
and `meetingsCopy.test.ts` proves every other string stays clear of it.

> Heads up: I am transcribing this call on my laptop for my own notes. I am not
> keeping the audio, and the text stays on my machine unless I choose to send it
> to Claude, my coding agent's provider, for a summary or an answer. If you
> would rather I did not, tell me and I will stop and delete it.

`Claude` is the provider label of the one provider Report and Ask support. It
is never "AI". The notice offers the others a way to object and says what
happens to the text. It does not say that it is not a request for consent: that
line is for the user, below, and a notice that denies asking for consent works
against the user where the law needs it.

## The offer

`OFFER_CHIP_COPY` in `apps/desktop/src/features/calendar/chip/offerChipCopy.ts`.
These are chip strings, so they speak as Goodboy in the first person with
contractions. The strings in `meetings/copy/` stay in the second person, and the
split is checked by `meetingsCopy.test.ts` and `offerChipCopy.test.ts`. The
offer opens the same notice and the same Start transcribing step below. It
captures nothing.

| Part    | String                                                                                     |
| ------- | ------------------------------------------------------------------------------------------ |
| Title   | I hear a call in Slack                                                                     |
| Sub     | Started 14:05. It's not on your calendar. With an event: Matched to Harborline weekly sync |
| Buttons | Transcribe this call (`TRANSCRIBE_CHIP_COPY.transcribeLabel`), Not now                     |

## Start transcribing step

`START_TRANSCRIBING_COPY`.

| Part              | String                                                                                                                                                                                                                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title             | Tell the others first                                                                                                                                                                                                                                                                           |
| Line              | Your mic and the call audio become text on this Mac. The text is kept, never the audio.                                                                                                                                                                                                         |
| Under the buttons | Start transcribing records that you told them. It isn't their consent. Some countries, states and workplaces need everyone's consent, and getting it is up to you. If someone objects, press Cancel. Once it runs, press Stop on the call chip, then delete the transcript on the meeting page. |
| Buttons           | Copy notice, Cancel, Start transcribing                                                                                                                                                                                                                                                         |

After the start, the call chip says `I kept the text and no audio.` once the
text is saved (`TRANSCRIBE_CHIP_COPY.savedLine`). The audio is never written to
a file, so the copy never says it was deleted.

## The call chip while it transcribes

Chip strings, in `apps/desktop/src/features/calendar/chip/`: `TRANSCRIBE_CHIP_COPY`,
`TRANSCRIBING_TITLES`, `LEAVE_CHIP_COPY`, `MIC_CHIP_COPY`, `OFFER_CHIP_COPY`
and the backstop lines of `autoStopLineOf`. They speak as Goodboy in the first
person with contractions, and `chipCopy.test.ts` checks that. A code file
imports a string. A test imports it too for the voice checks and keeps a
literal only for a row of the plan copy table, which is what that check is for.
This table shows the words and is never a second source.

| Part                         | String                                                                                                          |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Buttons                      | Pause transcript, Resume transcript, Stop transcript, Retry                                                     |
| Titles                       | Waiting for the call, Transcribing, Paused, Saving the transcript                                               |
| Titles, one channel          | I hear your mic only. I hear the call only. I can't transcribe.                                                 |
| In the call, sub             | I'm holding notices until 12:30                                                                                 |
| Waiting                      | I haven't heard the call yet. A waiting room or a silent call is normal.                                        |
| Paused                       | I hear nothing while paused. The transcript shows the gap.                                                      |
| Mic only                     | I hear your mic but not the call. Allow System Audio Recording for Goodboy in System Settings.                  |
| Call only                    | I hear the call but not you. Allow Microphone for Goodboy in System Settings, or plug in an input.              |
| Writing                      | I've stopped listening. I'm still writing the text, and the dot stays until I save it.                          |
| Failed                       | I couldn't start transcribing.                                                                                  |
| No answer to a click         | I didn't answer. Try again.                                                                                     |
| Link from an unknown app     | This link isn't from a call app I know.                                                                         |
| Hidden                       | I'm hidden from screen sharing and recordings. I show the state and time, never the text.                       |
| Saved                        | I kept the text and no audio. Open the meeting to name voices and prepare a report.                             |
| Leave, rejoin, end, backstop | In `LEAVE_CHIP_COPY` and `autoStopLineOf`, for example `You left the call. I paused, and I'm stopping in 2:00.` |
| Meeting ended                | In `END_HINT_CHIP_COPY`: `The meeting ended. Stop transcript?`                                                  |

The chip words around the notice changed, and so did the first line of the
Start transcribing step: it no longer names Goodboy as the one that turns the
audio into text. The notice, the title and the consent line did not change. The
consent line still says `press Stop on the call chip`, and the button reads
**Stop transcript**. `meetingsCopy.test.ts` checks that the button starts with
the word the line names and that every quote on this page is the shipped
string, and the lawyer is told the label and the line changed
([lawyer-brief.md](./lawyer-brief.md)).

The button is **Retry**, not Try again, because `retiredNames.ts` retires Try
again for the shared retry name.

## Delete

Delete is never on the call chip, never next to Pause transcript, Resume
transcript or Stop transcript, and never in a composer. The chip's **Stop
transcript** keeps the transcript. **Delete
transcript** is on the meeting page only. It deletes at once and has no confirm.
The page shows one Undo line instead, for 30 seconds. The line says what goes
and what stays, and every sentence about what stays is kept in the line
(`MEETING_STAYS_LINE`, one string for both rows below). It adds `Undo works for
30 seconds.` After the 30 seconds the page keeps the same sentences and says
`Undo is over, so this delete is final.` A meeting that held only a report
starts `Deleted the report and the speaker names.` Delete all transcripts
drops any Undo still waiting.

| String                   | Where                                         | Text                                                                                                                                                                                                                                                                                                                               | Button          |
| ------------------------ | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `deletedLineOf`          | Meeting page, after Delete transcript         | Deleted 41 minutes of text, the speaker names and the report. Your notes stay. Todos and sessions made from action items keep their one line. A provider may keep a copy of the text you sent for a report. The two newest database backups made before an update may hold the text until they are replaced.                       | Undo            |
| `deleteForGoodConfirmOf` | Settings, Delete all transcripts (a bulk act) | Removes 41 minutes of text, the speaker names and the report. Your notes stay. Todos and sessions made from action items keep their one line. A provider may keep a copy of the text you sent for a report. The two newest database backups made before an update may hold the text until they are replaced. This can't be undone. | Delete for good |

What stays after a delete is named on purpose. A line that says "deleted" or
"for good" and leaves a copy unmentioned is false. The confirm of Delete all
transcripts keeps its question title, one line and a verb and object button,
and `Cancel`.

## Report

| String                                                                                                                                           | Where                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| Create report, Regenerate, Creating report, Regenerating, Stop, Undo, Retry report, Show what is sent, Hide what is sent (`PREPARE_REPORT_COPY`) | Meeting page head, Report tab           |
| Sends 6,420 words to Claude. A copy may remain in your provider's own history. (`prepareReportDisclosureOf`)                                     | Report tab, always visible              |
| That agent isn't connected. Connect it or pick another. (`REPORT_COPY.noAgentLine`)                                                              | Under the page head, when a click fails |

## Session, model and Contacts

| String                                                                                                                                                                                                    | Where                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| The session gets this action line and nothing else. The transcript and the meeting title stay out. The line stays in the session's history after you delete the meeting. (`SESSION_BRIEF_LINE`)           | Before a session starts from an action item |
| Whisper large-v3-turbo is 574 MB, downloaded once from a Goodboy release on GitHub. The request carries nothing from your calls or notes. Nothing is captured while it downloads. (`modelDownloadLineOf`) | Model download state                        |
| Only a guest's thumbnail is read from Contacts. No name, number or address leaves Contacts, and nothing is sent anywhere. (`CONTACTS_LINE`)                                                               | Before the Contacts photos switch turns on  |

## Not in the deck

Gravatar and any remote photo lookup. A hash of a guest's email sent to a
third party breaks the no outbound user data rule in
[AGENTS.md](../../AGENTS.md), so no string exists for it.
