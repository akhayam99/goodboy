# Answers read aloud

> **Read this when** you change what Fido says with a voice, when it stays
> silent, how it knows that you are in a call, or the download of a voice. **Not
> for** the microphone side, see [microphone.md](microphone.md).

## What is said

`useSpokenReply` follows `replyTargetOf`, the one line of the newest spoken
phrase that can be read. It says one result per phrase, plus each question
before it (`isAsk`), and stops when that line changes. `heardTurnIdOf` leads
from a spoken yes to the turn it let through. `spokenReplyOf` cuts the text, and
`spokenTokenOf` puts code names, paths and links in words.

`textLanguageOf` reads the language from the words themselves, and two different
words of one language are needed. A sentence of the app comes from the fixed
table `APP_SENTENCES`. Both take `replyLanguageOf`, so a confirm never loads a
second model.

`stopReply` is the one stop. In `speak/core.rs` a line with no sound, or not
played to its end, for `ANSWER_TIMEOUT` fails, so the microphone comes back.

## No sound of ours in a phrase

A press calls `ReplySound::hush` for any window. `Gate` drops what the
microphone hears until the last sample left the speaker plus `REPLY_TAIL_MS`.
Speech already running when it opens goes out as `isOverReply`, which never
confirms a step.

While Goodboy records a meeting the voice is always silent. The call channel
leaves our own sound out, but the microphone channel is raw, and the echo check
compares it only with the call channel. `before_capture` stops the voice before
the first channel opens.

## Silence in a call

Rust alone decides, so every window follows it: `may_speak` in `speak/core.rs`.
`SystemMicWatch` reads the audio processes when a reply is asked for, at its
first sound and every half second after.

- A held key and a recording are always silent.
- A call, or a reading that is not clear, follows the setting
  `voice.replyInCalls`. Rust reads it from the database each time, so a switch
  in any window counts at once.
- A question stays silent in a call while a window listens, because somebody
  else could answer it.

**What counts as a call**: a known call app, a browser or a page of ours on the
microphone, or any app on the microphone and the speaker at once. macOS keeps
the microphone open for Siri, so the microphone alone says nothing.

`Calls` (`speak/calls.rs`) remembers the call it is in and what it already told,
for every window. It forgets the call after `CALL_GONE` off the microphone, so a
short mute is no new call. The note goes out in `voice-reply-state` as `silent`,
`cut` or `heard`, and `replyNoteOf` keeps it to its own answer.
`platform/audio_output.rs` knows only the speakers inside the Mac: for any other
output the note does not say that nobody hears.

`support_of` answers unsupported when this macOS gives no process list, and then
the row and the button are not drawn.

## The voices

Both switches write the setting `voice.reply` through `setReplyVoice`, and every
window reads it from `settings`. `replyVoicesOfferedOf` keeps the offered
languages that have a published voice (`isPublished` in `voices-manifest.json`),
and `writtenRepliesLineOf` names a language in use that has none.

`DownloadQueue` checks the disk for the sum of all files, then runs one
`ModelManager` at a time. A failed voice does not stop the next one.
