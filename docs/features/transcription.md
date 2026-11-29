# Transcription

Turn a call into text on your own Mac, with a speech model that downloads once.

### The speech model

Goodboy downloads the speech model once, in the background, the first time it starts after the install. You click nothing and nothing asks you. The model lives in your Goodboy folder and not in the app, so updates stay small.

A quiet line shows the progress in Settings and on the meeting page. It says the percent and the size. Settings adds **Cancel download**, which deletes what was fetched so far.

A download that stops picks up where it left off. After three tries the line says what went wrong and offers **Retry download**. When the disk is too full, the line says so before anything is fetched.

Goodboy checks the model against a fixed checksum after the download and again before every use. A damaged file is deleted. The line then says **Speech engine stopped**, and **Retry download** fetches the model again.

### The speech engine

The engine runs on this Mac, in a separate process, so a crash in it never ends a recording. If it stops, Goodboy starts it again and decodes the window of speech it was on. If it stops twice in a row, that window is skipped and the recording goes on.

The call is never sent anywhere to be turned into text. The only network call is the one model download.

### What it writes

Your microphone and the call are decoded apart, in windows of 30 seconds. Inside a window the speech is cut at the pauses, with a little overlap. A channel with no voice makes no lines, even after ten silent minutes. A line the model repeats is dropped.

When the call comes out of your speakers and your microphone hears it, the echo is not written a second time. Your own voice over the call is still written.

The language is found from the first words of the meeting and kept until the next one.

### Where it works

Transcription works on a Mac with Apple silicon. Every other system does not offer it, and the line says why.

## Under the hood

- The manifest: `apps/desktop/src-tauri/src/transcribe/model-manifest.json` holds the file name, the address, the SHA-256, the size and the licence file. `isPublished` stays `false` until the release asset exists. The model then reads `unpublished` and asks no network.
- The manifest check: `manifest.rs` refuses a published manifest without a 64 digit checksum, a size, plain file names and a `github.com` address.
- The download: `model.rs` is the one `ModelManager` of the app. `begin` does nothing while a worker runs, so a second window joins the same download. It reuses `meeting_recorder/download.rs` for the resume, the size check and the SHA-256 check.
- The request: `http.rs` follows redirects only over https to `github.com` and `githubusercontent.com`. It asks for the stable release address again on every resume, so an expired signed address never matters.
- The disk: the space needed is the model size minus the part already held, plus 256 MB. `storage::disk_free_blocking` reads it.
- The status: `ModelSnapshot` has a `revision` that only goes up, a state, a failure kind and the bytes. The states are `not-offered`, `unpublished`, `idle`, `verifying`, `downloading`, `ready` and `failed`. The kinds are `low-disk`, `network`, `checksum`, `corrupt` and `disk`.
- The wire: the status goes out as the `transcribe-model` event and comes back from `transcribe_model_status`. `transcribe_model_retry` and `transcribe_model_cancel` change it. The webview keeps the highest revision in `useModelStatus`.
- The line: `ModelStatusLine` in `apps/desktop/src/features/transcribe/` is drawn by `MeetingsModelSlot` in Settings and by `MeetingPage`. `modelStatusLineOf` writes the sentence from the failure kind.
- The helper: `apps/desktop/src-tauri/helpers/transcribe/` is a separate crate with its own `Cargo.lock`. `whisper.rs` binds whisper.cpp through `whisper-rs` behind the `whisper` feature, so a plain `cargo test` needs no CMake.
- The frames: a frame is a 4 byte header length, a JSON header and little endian f32 samples. `protocol.rs` and `src-tauri/src/transcribe/wire.rs` both parse `tests/fixtures/wire.json`.
- The process: `proc/engine_helper.rs` starts the helper with a spawn tag, records it in the process ledger, drains its stderr and ends it on drop. `link.rs` kills it after 300 seconds without an answer.
- The engine: `engine.rs` is the `TranscriptionEngine`. It checks the model hash before each load and loads the helper once. On a lost helper it starts a new one and sends the same window again, once.
- The cuts: `vad.rs` finds speech by frame level against a floor measured on the window. It merges gaps under 600 ms, drops spans under 200 ms and pads 400 ms on each side. A span past 28 seconds is split at its quietest frame.
- The guard: `guard.rs` drops noise markers, short lines the model doubts and a repeat on the same channel.
- The echo gate: `echo.rs` drops a microphone span when the call is active for 60 percent of it. The microphone must also be under 80 percent of the call level. Both numbers are constants to tune on a signed build with speakers.
- The language: `transcribe_set_language` takes `auto` or a two letter code. With `auto`, the first span decides. A window that starts at or before the last one of its channel begins a new meeting, and `pipeline.rs` forgets the language.
- The bundle: `tauri.conf.json` copies `helpers/transcribe/dist/goodboy-transcribe` to `Contents/MacOS`. `release.yml` builds it per slice, joins the slices with `lipo` and signs it before `tauri-action` runs.
- A local build: `tauri build` needs the helper built first. In a debug build `GOODBOY_TRANSCRIBE_HELPER` names the helper to use.
- The measures and the licences: `helpers/transcribe/DEPENDENCIES.md`.
