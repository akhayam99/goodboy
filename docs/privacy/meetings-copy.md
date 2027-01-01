# Meetings copy deck

> **Read this when** you write or change a string a person reads while a call
> is transcribed, or after it: the notice, the step that shows it, a delete
> confirm, a disclosure. **Not for** how the feature works (see
> [docs/features/](../features/)) or the promises about data (see
> [SECURITY.md](../../SECURITY.md) → Meetings you transcribe).

This page lists the final strings. The code owns them in
`apps/desktop/src/features/meetings/copy/`, one file per string or small
group, and `meetingsCopy.test.ts` checks them against the rules below. A unit
that shows one of these strings imports it. It never retypes it. A change to a
string changes its file and this page in the same commit.

## Rules for every label

- A label is a verb and an object. `Start transcribing`, `Delete transcript`,
  `Create report`.
- No "I", "me" or "my" in an option or on the call chip, and no "AI". Name the
  provider or say "coding agent".
- `Show` and `Hide`, never `See`. `Cancel`, never `Not now`. `Stop transcript`
  stays quiet: it is a stop verb, never filled.
- A bare `Remove` or `Delete` is not a label. The object comes with it.
- Contractions in every string the reader sees. No em dash, no en dash.
- A number comes from one function: `formatInteger` for words, `countNoun`
  for a count with its noun, `formatBytes` for a size.

## The notice

The one first person string. It is text the user pastes in the call chat, so
it speaks as the user. `callNoticeOf` is the only exception to the no "I" rule,
and `meetingsCopy.test.ts` proves every other string stays clear of it.

> Heads up: I'm transcribing this call for my own notes. It keeps the text, not
> the audio, and I may send the text to Claude for a summary. Tell me and I'll
> stop.

`Claude` is the label of the provider the report route resolves to, read from
the person's own model setup. It is never "AI". The notice says what is kept,
where the text may go and how to object. One function writes it, for the card
and for the copy button.

## The first transcript

`START_TRANSCRIBING_COPY`. The first transcript ever shows the notice once, in
a card of the call chip. From the second transcript on, a press of Transcribe
call starts at once, and the pill offers Copy message for 60 seconds from the
moment the call is heard.
Goodboy remembers on this Mac that it showed the notice. It never records, and
never says, that anyone agreed.

| Part    | String                           |
| ------- | -------------------------------- |
| Title   | Tell the others first            |
| Line    | the notice above, on two lines   |
| Buttons | Copy message, Start transcribing |

The x of that card cancels, and nothing is stored. The audio is never written
to a file, so no string says it was deleted.

## The call chip

`TRANSCRIBE_CHIP_COPY` in
`apps/desktop/src/features/calendar/chip/transcribeChipCopy.ts`, and the four
ending lines of `endingLineOf`. The chip is a pill while a transcript runs and
a one row card when there is something to decide. Its words are plain and in
the second person. `meetingsCopy.test.ts` checks the voice and that the titles
quoted here are the shipped strings. This table shows the words and is never a
second source.

| Moment               | Title, then line                                                                 | Buttons                        |
| -------------------- | -------------------------------------------------------------------------------- | ------------------------------ |
| Before a call        | the meeting, then `in 5 min`, `in 42s` or `Started 2 min ago`                    | Join call, Transcribe call     |
| Link never seen      | the meeting, then the host of the link                                           | Open link                      |
| A call is heard      | the meeting, then `Call in Slack`. With no event: `Call in Slack`, `since 14:05` | Transcribe call                |
| Model missing        | Getting the speech model, then the percent                                       | Cancel                         |
| Start failed         | Couldn't start transcribing, then the reason                                     | Retry                          |
| Waiting, saving      | on the pill: `Waiting for the call`, `Saving the transcript`                     | Stop transcript                |
| Running, paused      | on the pill: the time                                                            | Pause, Resume, Stop transcript |
| Stop pressed         | on the pill: the time                                                            | Stop transcript, Keep going    |
| You left             | You left the call, then `Stops in 4:12`                                          | Keep going, Stop transcript    |
| One side not heard   | Your mic isn't heard, then `Only the call is written`, and the reverse           | Open System Settings           |
| About to end         | `Ending in 0:30`, then why: `The meeting is over`                                | Keep going, Stop transcript    |
| Saved                | Transcript saved, then the meeting and its minutes                               | Open meeting                   |
| No answer to a click | That didn't go through, then `Press the button again.`                           |                                |

The retry button is **Retry**, not Try again, because `retiredNames.ts` retires
Try again for the shared retry name.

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
| Create report, Regenerate, Creating report, Regenerating, Stop, Undo, Retry report, Show what is sent, Hide what is sent (`PREPARE_REPORT_COPY`) | Event card, and under an answer of Fido |
| Write report, Writing report, Write again, Copy report, Stop, Undo, Retry report (`REPORT_COPY`)                                                 | Report tab                              |
| Sends 6,420 words to Claude. A copy may remain in your provider's own history. (`prepareReportDisclosureOf`)                                     | Report tab, always visible              |
| That agent isn't connected. Connect it or pick another. (`REPORT_COPY.noAgentLine`)                                                              | Under the card, when a click fails      |

## Session, model and Contacts

| String                                                                                                                                                                                                    | Where                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Only this line goes to the session. The line stays after you delete the meeting. (`SESSION_BRIEF_LINE`)                                                                                                   | Before a session starts from an action item |
| Whisper large-v3-turbo is 574 MB, downloaded once from a Goodboy release on GitHub. The request carries nothing from your calls or notes. Nothing is captured while it downloads. (`modelDownloadLineOf`) | Model download state                        |

## Not in the deck

Gravatar and any remote photo lookup. A hash of a guest's email sent to a
third party breaks the no outbound user data rule in
[AGENTS.md](../../AGENTS.md), so no string exists for it.
