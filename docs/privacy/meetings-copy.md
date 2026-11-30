# Meetings copy deck

> **Read this when** you write or change a string a person reads while a call
> is transcribed, or after it: the notice, the consent step, a delete confirm,
> a retention line, a disclosure. **Not for** how the feature works (see
> [docs/features/](../features/)) or the promises about data (see
> [SECURITY.md](../../SECURITY.md) → Meetings you transcribe).

This page lists the final strings. The code owns them in
`apps/desktop/src/features/meetings/copy/`, one file per string or small
group, and `meetingsCopy.test.ts` checks them against the rules below. A unit
that shows one of these strings imports it. It never retypes it. A change to a
string changes its file, this page and the lawyer read
([lawyer-brief.md](./lawyer-brief.md)) in the same commit.

## Rules for every label

- A label is a verb and an object. `Start transcribing`, `Remove lines`,
  `Keep this transcript`.
- No "I", "me" or "my" in an option, and no "AI". Name the provider or say
  "coding agent".
- `Show` and `Hide`, never `See`. `Cancel`, never `Not now`. `Stop` stays
  quiet: it is a stop verb, never filled.
- A bare `Keep`, `Remove` or `Delete` is not a label. The object comes with it.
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

## Start transcribing step

`START_TRANSCRIBING_COPY`.

| Part              | String                                                                                                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title             | Tell the others first                                                                                                                                                                                                                 |
| Line              | Goodboy turns your mic and the call audio into text on this Mac. It keeps the text, never the audio.                                                                                                                                  |
| Under the buttons | Start transcribing records that you told them. It isn't their consent. Some countries, states and workplaces need everyone's consent, and getting it is up to you. If someone objects, press Cancel, or Stop and delete once it runs. |
| Buttons           | Copy notice, Cancel, Start transcribing                                                                                                                                                                                               |

After the start, the call chip says `No audio is kept.` once the text is saved
(`TRANSCRIBE_CHIP_COPY.savedLine`). The audio is never written to a file, so the
copy never says it was deleted.

## Confirms

Each confirm has a question title, one line that says what goes and what
stays, a verb and object button and `Cancel`.

| Confirm                  | Title                            | Button          | Line                                                                                                                                                                                                                                                                                                                               |
| ------------------------ | -------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stopAndDeleteConfirmOf` | Stop and delete this transcript? | Stop and delete | Deletes the 12 minutes of text captured so far. Nothing else is kept. This can't be undone.                                                                                                                                                                                                                                        |
| `removeLinesConfirmOf`   | Remove Teo's lines?              | Remove lines    | Deletes 41 lines from this transcript and from the next report you prepare. A report already prepared keeps its text until you prepare it again. This can't be undone.                                                                                                                                                             |
| `deleteForGoodConfirmOf` | Delete this transcript for good? | Delete for good | Removes 41 minutes of text, the speaker names and the report. Your notes stay. Todos and sessions made from action items keep their one line. A provider may keep a copy of the text you sent for a report. The two newest database backups made before an update may hold the text until they are replaced. This can't be undone. |

What stays after Delete for good is named on purpose. A confirm that says
"for good" and leaves a copy unmentioned is false.

## Retention

| String                                                                                                     | Where                                  |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Deleted on 2 Mar (`retentionLineOf`)                                                                       | Event card chip and meeting page       |
| Keep this transcript (`KEEP_TRANSCRIPT_LABEL`)                                                             | Meeting page, per meeting              |
| Keeping transcripts for 30 days deletes 4 transcripts now. Notes you typed stay. (`retentionChangeLineOf`) | Settings, before a lower value applies |

## Report and Ask

| String                                                                                                       | Where                            |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| Prepare report, Preparing report, Show what is sent, Hide what is sent (`PREPARE_REPORT_COPY`)               | Meeting page, After the call     |
| Sends 6,420 words to Claude. A copy may remain in your provider's own history. (`prepareReportDisclosureOf`) | Under the button, always visible |
| Allow Ask to read this, Stop Ask reading this (`ALLOW_ASK_COPY`)                                             | Meeting page                     |
| Each question sends about 6,420 words to Claude. Turn it off any time. (`allowAskLineOf`)                    | Next to the switch               |

## Session, model and Contacts

| String                                                                                                                                                                                                    | Where                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| The session gets this action line and nothing else. The transcript and the meeting title stay out. The line stays in the session's history after you delete the meeting. (`SESSION_BRIEF_LINE`)           | Before a session starts from an action item |
| Whisper large-v3-turbo is 574 MB, downloaded once from a Goodboy release on GitHub. The request carries nothing from your calls or notes. Nothing is captured while it downloads. (`modelDownloadLineOf`) | Model download state                        |
| Goodboy reads only a guest's thumbnail from Contacts. No name, number or address leaves Contacts, and nothing is sent anywhere. (`CONTACTS_LINE`)                                                         | Before the Contacts photos switch turns on  |

## Not in the deck

Gravatar and any remote photo lookup. A hash of a guest's email sent to a
third party breaks the no outbound user data rule in
[AGENTS.md](../../AGENTS.md), so no string exists for it.
