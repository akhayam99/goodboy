# Lawyer brief: meeting transcripts

> **Read this when** you hand the meeting copy to a lawyer, or answer one of
> their questions. **Not for** product behavior (see
> [docs/features/](../features/)) or the strings themselves (see
> [meetings-copy.md](./meetings-copy.md)). This page is not legal advice.

## What to read

Merge gate G-LEGAL names four things a lawyer reads before the call chip, the
report or the release candidate merge:

1. The notice and the Start transcribing step, in
   [meetings-copy.md](./meetings-copy.md). The step ends with the way to object:
   press Cancel. Once it runs, press Stop on the call chip, then delete the
   transcript on the meeting page. The legal string keeps the word Stop and
   the chip button is Stop transcript, so tell the lawyer the label changed.
   The first line of the step changed too. It now reads: Your mic and the call
   audio become text on this Mac. The text is kept, never the audio.
   The way to object takes three steps (Stop transcript on the chip, open the
   meeting, Delete transcript), not one press.
2. What a delete says: the Undo line on the meeting page, which names what
   stays and says Undo works for 30 seconds, the line that stays after that
   and says the delete is final, and the confirm of Delete all transcripts in
   Settings, which also drops any Undo still waiting. There is no confirm on
   the chip and no delete on the chip.
3. The Prepare report disclosure.
4. [SECURITY.md](../../SECURITY.md) → Meetings you transcribe, and the changes
   to Your calendar and Network requests.

## What the feature does

- The user presses Start transcribing for one call. Goodboy turns the mic and
  the call audio into text on the user's Mac. The audio is held in memory for
  a few seconds at a time and is never written to a file.
- The user is offered a notice to paste in the call chat. Pressing the button
  records that the user told the others. It records no one's agreement. The
  user line under the button says that the notice is not consent and that
  getting consent where it is required is up to the user.
- Starting is no longer only a press on a calendar call. With **Show the call
  chip** on, which is the default for everyone, and on a Mac that can transcribe,
  Goodboy notices a call in the call apps and browsers it knows and offers on the
  chip to transcribe it, with Transcribe this call and Not now. The offer leads to the same notice and the
  same Start transcribing step. Nothing is captured until the user presses Start
  transcribing. To notice a call, Goodboy reads the id and two on or off flags of
  every app that has audio, keeps only the known call apps and drops the rest. It
  reads no audio and stores nothing. On a Mac that cannot transcribe it reads
  nothing. The user turns it off with **Show the call chip**.
- While it captures, a red dot and the time show in the top bar while the Goodboy
  window is the window in front. When another app is in front, or Goodboy is
  minimized or closed, a small chip over every app always shows that a transcript
  runs, with Pause transcript and Stop transcript, and it cannot be closed. The
  chip appears within two seconds after the owner leaves Goodboy. The chip is hidden from screen
  sharing, so the others see it only through the notice. Capture stops if the
  chip is needed and cannot be shown.
- The two models (about 600 MB) download in the background from Goodboy's own
  GitHub release tags. GitHub sees the IP address and the app version.
- No voiceprint is stored. Speakers are told apart in memory for one run.
- The transcript stays until the user deletes it. Goodboy sets no timer. The
  call chip only pauses, resumes or stops, and Stop transcript keeps the text. Delete
  transcript is on the meeting page only. It deletes at once and shows an Undo
  for 30 seconds. The deleted rows are held in memory for that time and never
  written anywhere, so closing the app makes the delete final.
- Text leaves the Mac in two cases, each on a click: a report, to the user's
  Claude connection (the only provider it supports), and one action line for a
  session, to that session's provider. The provider can keep its own copy. A
  report carries the speaker names the user typed.

## Open points for the lawyer

1. **Controller on an employer's machine.** On a work laptop the employer is
   more likely the controller than the user. Does the notice, written by the
   user as "I", still serve? Should the wording change for a work call?
2. **Italian workplace monitoring rules.** Italian rules on monitoring at work
   (Statuto dei lavoratori art. 4 and the Garante's guidance) can bind the
   employer. Does a user's own notes tool fall inside them, and does the
   product need a line for it?
3. **Stricter jurisdictions.** Several US states need every party's consent,
   and other countries are stricter than the EU. Does the app need a region
   gate, or is the notice enough with a clear statement that it is not consent?
4. **A "remember for this series" choice.** Decision 4: whether to let the
   user skip the notice step for a recurring call. A weekly stand-up makes the
   click a chore. Is a series level remember acceptable, or must each call ask?
5. **Provider as processor.** A report sends other people's words to the
   user's chosen provider. Is the disclosure line next to the button
   enough, and should the notice itself name the provider?
6. **Retention and erasure.** Is a transcript that stays until the user deletes
   it defensible, with no default end date? Does a delete with a 30 second Undo
   satisfy an erasure request when a provider's history and the two newest pre
   update backups may keep a copy, as the Undo line and the confirm say?
7. **Contacts access.** macOS grants the whole address book, not one card.
   Only a guest's thumbnail is read. Does that wording in SECURITY.md and on
   the Contacts line describe the limit fairly?

## Facts to verify with the owner

- The notice names `Claude`, because Report and Ask run only through Claude.
  A second provider needs its own read of the notice and the disclosure.
- The models stay `isPublished: false` until the owner has uploaded each
  model's licence text to its release tag and filled the Whisper checksum.
  Nothing downloads before that.
- Voiceprints and remembered voices are out of 0.46.0. A later release that
  brings them back needs its own read, and explicit consent that can be shown.
- No Gravatar, no remote photo lookup, no telemetry.
