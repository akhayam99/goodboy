# Speech engine

> **Read this when** you change the speech model or its download, the helper
> process, how a call is cut into lines, how echo is dropped, or how the
> language of a call is picked. **Not for** a short phrase said to Fido, see
> [command-speech.md](command-speech.md), or the recording, see
> [meeting-recorder.md](../meeting-recorder.md).

## The model and its download

- **The manifest.** `apps/desktop/src-tauri/src/transcribe/model-manifest.json`
  holds the file name, the address, the SHA-256, the size and the licence file.
  The file is mirrored on the `models-whisper-v1` release and `isPublished` is
  `true`. A manifest with `isPublished` set to `false` reads `unpublished` and
  asks no network.
- **The manifest check.** `manifest.rs` refuses a published manifest without a
  64 digit checksum, a size, plain file names and a `github.com` address.
- **The download.** `src-tauri/src/local_model/manager.rs` holds `ModelManager`,
  and `transcribe/model.rs` turns the manifest into its plan. `begin` does
  nothing while a worker runs, so a second window joins the same download. It
  reuses `meeting_recorder/download.rs` for the resume, the size check and the
  SHA-256 check.
- **The request.** `local_model/http.rs` follows redirects only over https to
  `github.com` and `githubusercontent.com`. It asks for the stable release
  address again on every resume, so an expired signed address never matters.
- **The disk.** The space needed is the model size minus the part already held,
  plus 256 MB. `storage::disk_free_blocking` reads it.
- **The status.** `ModelSnapshot` has a `revision` that only goes up, a state, a
  failure kind and the bytes. The states are `not-offered`, `unpublished`,
  `idle`, `verifying`, `downloading`, `ready` and `failed`. The kinds are
  `low-disk`, `network`, `checksum`, `corrupt` and `disk`. The webview keeps the
  highest revision (`useModelStatus` in `shared/hooks/`).
- **The check before use.** `verify` writes a `.verified` file next to the model
  with the checksum, size and modified time, and skips the hash while they
  match.

`modelStatusLineOf` writes the one sentence about the model, for the meeting
page and for the row in Settings.

## The helper process

- **The engine.** `engine.rs` is the `TranscriptionEngine`. It checks the model
  hash before each load and loads the helper once. On a lost helper it starts a
  new one and sends the same window again, once.
- **The helper.** `apps/desktop/src-tauri/helpers/transcribe/` is a separate
  crate with its own `Cargo.lock`. `whisper.rs` binds whisper.cpp through
  `whisper-rs` behind the `whisper` feature, so a plain `cargo test` needs no
  CMake.
- **The frames.** A frame is a 4 byte header length, a JSON header and little
  endian f32 samples. `protocol.rs` and `src-tauri/src/transcribe/wire.rs` both
  parse `tests/fixtures/wire.json`, and the app reads and writes a frame in
  `proc/helper_frames.rs`.
- **The process.** `proc/engine_helper.rs` starts the helper with a spawn tag,
  records it in the process ledger, drains its stderr and ends it on drop.
  `link.rs` kills it after 300 seconds without an answer.
- **The bundle.** `tauri.conf.json` copies
  `helpers/transcribe/dist/goodboy-transcribe` to `Contents/MacOS`.
  `helpers/build-release.sh` builds it per slice and joins the slices with
  `lipo`. `release.yml` takes it from the cache of `main` when nothing in it
  changed, and its `sign` job signs it before `tauri bundle` runs.
- **A local build.** `tauri build` needs the helper built first. In a debug
  build `GOODBOY_TRANSCRIBE_HELPER` names the helper to use.

## From sound to lines

- **The cuts.** `vad.rs` finds speech by frame level against a floor measured on
  the window. It merges gaps under 600 ms, drops spans under 200 ms and pads 400
  ms on each side. A span whose loud frames are under 2.5 times its quiet ones
  (`STEADY_RATIO`) is steady noise and is dropped. A span past 28 seconds is
  split at its quietest frame.
- **The window end.** `quiet_cut` in `windower.rs` ends a full window at the
  quietest 200 ms of its last 8 seconds, and the next window starts there.
- **The guard.** `guard.rs` drops noise markers, short lines the model doubts,
  and a repeat on the same channel. It also drops a whole line that is a stock
  whisper phrase, in any case. `STOCK_PHRASES` and `STOCK_PREFIXES` list them,
  such as thank you, music or subtitles by. A sentence that only starts with
  "sottotitoli" stays. The same phrase inside a longer line stays.

## Echo

- **The echo gate.** `echo.rs` drops a microphone span when the call is active
  for 60 percent of it. It also needs one of two things. Either the microphone
  is under 80 percent of the call level, or its level tracks the call level at a
  lag of 0 to 300 ms.
- **How it tracks.** Tracking means a Pearson correlation of 0.85 or more over
  the frames where the microphone is above 0.01. It needs at least 25 frames,
  and both envelopes must swing 15 percent around their mean. The second rule
  catches speaker bleed above 80 percent. Your voice over the call does not
  follow the call envelope and stays. The numbers are constants to tune on a
  signed build with speakers.
- **The text pass.** `meeting_recorder/transcript/echo_text.rs` runs inside
  `TranscriptStore::append`, in the same transaction. It reads the held lines of
  the capture within 5 seconds of the batch. A mic line under 4 words is never
  dropped here, because only the acoustic gate may judge a short line. From 4
  words, a mic line equal to a call line within 5 seconds is dropped. Otherwise
  it needs at least 3 content words, with a short list of English and Italian
  function words ignored. A call line, or a run of call lines less than 1 second
  apart, within 3 seconds must then contain 75 percent of them in the same
  order. A call line is never dropped.
- **The order of two windows.** A call window that lands after the mic window
  deletes the held mic echo by its row. A held mic line is judged again only
  against the call lines of the new batch, so an unrelated later window cannot
  delete it. The other rows keep their ids and their `seq`, and the next `seq`
  is read before the delete, so a deleted `seq` is never given to another line.
  At 75 percent, one wrong word in four still counts as an echo.

## The language of a call

- **The setting.** `transcribe_set_language` takes `auto` or a two letter code.
  The app setting is `transcribe.language`. `TranscriptionLanguageRow` sets the
  engine first and saves second. `useApplyTranscribeLanguage` in
  `ChipRecorderFeed` hands the saved value to the engine at launch.
- **The lock.** With `auto`, `pipeline.rs` keeps 30 seconds (`CONTEXT_SAMPLES`)
  of heard speech per channel. `Decoder::detect` runs once per window on it plus
  the window's spans. `LanguageLock` in `language_lock.rs` decides, one per
  channel. Until it locks, a window decodes in the language detected for it.
- **The rule.** A window counts only when the guard kept a line under the no
  speech limit and the channel holds 6 seconds of heard speech
  (`LOCK_SPEECH_MS`). One counted window at 0.8 or more locks, and so do two in
  a row that agree at 0.5 or more. Two counted windows in a row at 0.8 or more
  in another language move the lock. Forcing English on Italian speech makes the
  model translate and invent, so one short English reply must never lock a
  meeting:
  `a_short_english_reply_first_does_not_lock_an_italian_meeting_on_english`
  proves it.
- **A new meeting.** A window that starts at or before the last one of its
  channel begins a new meeting, and `pipeline.rs` forgets the language.
- **The saved language.** The helper reports the locked or chosen language,
  `WhisperEngine::take_language` hands it over once, and the recorder writes it
  to `meeting_captures.language` when the capture stops.

## Measures

`apps/desktop/src-tauri/helpers/transcribe/tests/speech/render.sh` renders the
mock lines with the Mac voices.
`apps/desktop/src-tauri/helpers/transcribe/examples/measure_speech.rs` runs them
through the real model. It fails over 15 percent of wrong words, or on a line
from silence or a fan. The measures and the licences are in
[DEPENDENCIES.md](../../../apps/desktop/src-tauri/helpers/transcribe/DEPENDENCIES.md).
