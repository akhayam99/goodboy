# Lawyer brief: meeting transcripts

> **Read this when** you hand the meeting copy to a lawyer, or answer one of
> their questions. **Not for** product behavior (see
> [docs/features/](../features/)) or the strings themselves (see
> [meetings-copy.md](./meetings-copy.md)). This page is not legal advice.

## What to read

Merge gate G-LEGAL names four things a lawyer reads before the call chip, the
report or the release candidate merge:

1. The notice and the Start transcribing step, in
   [meetings-copy.md](./meetings-copy.md).
2. The three confirms: Stop and delete, Remove lines, Delete for good.
3. The retention lines and the Prepare report disclosure.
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
- While it captures, a red dot and the time show in the call chip and the top
  bar. The chip is hidden from screen sharing, so the others see it only
  through the notice. Capture stops if the chip cannot be shown.
- The two models (about 600 MB) download in the background from Goodboy's own
  GitHub release tags. GitHub sees the IP address and the app version.
- No voiceprint is stored. Speakers are told apart in memory for one run.
- The transcript stays 90 days by default, then is deleted. The user can keep
  one meeting or delete it.
- Text leaves the Mac in three cases, each on a click: a report and an Ask on
  an allowed meeting, both to the user's Claude connection (the only provider
  they support), and one action line for a session, to that session's
  provider. The provider can keep its own copy. A report carries the speaker
  names the user typed.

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
5. **Provider as processor.** A report and an Ask send other people's words to
   the user's chosen provider. Is the disclosure line next to the button
   enough, and should the notice itself name the provider?
6. **Retention and erasure.** Is 90 days a defensible default? Does Delete for
   good satisfy an erasure request when a provider's history and the two newest
   pre update backups may keep a copy, as the confirm says?
7. **Contacts access.** macOS grants the whole address book, not one card.
   Goodboy reads only a guest's thumbnail. Does that wording in SECURITY.md
   describe the limit fairly?

## Facts to verify with the owner

- The notice names `Claude`, because Report and Ask run only through Claude.
  A second provider needs its own read of the notice and the disclosure.
- The models stay `isPublished: false` until the owner has uploaded each
  model's licence text to its release tag and filled the Whisper checksum.
  Nothing downloads before that.
- Voiceprints and remembered voices are out of 0.46.0. A later release that
  brings them back needs its own read, and explicit consent that can be shown.
- No Gravatar, no remote photo lookup, no telemetry.
