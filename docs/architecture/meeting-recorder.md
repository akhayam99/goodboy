# Meeting recorder

> **Read this when** you touch the recording of a meeting: the state Rust owns,
> the audio capture, the permissions a signed build needs, the transcription
> engine trait or the model download. **Not for** the calendar itself
> ([features/calendar.md](../features/calendar.md)) or the call chip window.

Rust owns the recording. The webview only shows it and asks for changes, so a
reload, a hidden window or a closed chip never leaves audio capturing with no
one looking.

## The state

`src-tauri/src/meeting_recorder/` keeps one recorder per app. Its state is one
of `idle`, `consenting`, `recording`, `paused`, `stopping` or `failed`
(`state.rs`, a pure machine with a test for every transition).

- `start` without consent only enters `consenting`. `start` with consent
  starts the capture, and the state becomes `recording` after the capture
  worked, never before.
- `pause` stops the capture itself, so the microphone is released. `resume`
  opens it again, and a refused permission at that moment fails the recorder.
- `stop` goes through `stopping` while the last window is transcribed, then
  returns to `idle`. A stop with nothing to stop answers `idle`, so a second
  window stopping the same meeting is not an error.
- Every command names its meeting (`meetingKey`). A command for another meeting
  is refused. One recorder serves every window.
- A permission refused on one channel keeps the other recording and sets a
  `notice`. Both refused, or no capture on this system, sets `failed` with a
  plain line and the settings pane to open.
- The snapshot carries a `revision` that only goes up. The webview keeps the
  highest one and drops a late answer.
- A watchdog thread checks every five seconds that a window is visible. A
  recording nobody can see for 30 seconds stops and fails with `no-window`.
- Quitting the app stops the capture without waiting for the engine. At most
  one window of speech is lost.

The state goes out as the `meeting-recorder-state` event and comes back from
`meeting_recorder_state`. A webview that loads reads it back on mount
(`useMeetingRecorder`).

## Capture

Two channels, never mixed: `mic` is the user, `system` is everyone else.
`capture.rs` holds the `CaptureBackend` trait. Each channel delivers 16 kHz mono
samples to a sink.

- macOS: `platform/audio_mic.rs` reads the microphone with `AVAudioEngine`,
  `platform/audio_system.rs` reads the call with ScreenCaptureKit and excludes
  Goodboy's own sound, `platform/audio_permission.rs` reads and asks for the two
  permissions. All native calls live under `platform/`
  ([rust.md](../rust.md) R7). `meeting_recorder/mac_backend.rs` turns them into
  the trait and resamples the microphone with `resample.rs`.
- ScreenCaptureKit is loaded with `dlopen` at the first start, so a Mac without
  it still launches and the call channel reports `unavailable`.
- A route change on the microphone (`AVAudioEngineConfigurationChangeNotification`)
  ends that channel with a notice. The other channel goes on.
- Linux and every other system: `UnavailableBackend`. A start sets `failed` with
  `not-available-here` and `isCaptureAvailable` is `false`. No ALSA or PipeWire
  library is linked, so the deb, the rpm and the AppImage are unchanged.

## What a signed build needs

- Entitlement `com.apple.security.device.audio-input` in `Entitlements.plist`.
  Under the hardened runtime the microphone is refused without it, with no
  prompt. An unsigned `tauri dev` build works, so a missing entitlement shows
  first on a release build.
- `NSMicrophoneUsageDescription` in `Info.plist`. Without it macOS ends the app
  at the first microphone read.
- Screen Recording permission for the call audio. macOS has no entitlement and
  no `Info.plist` key for it. The user allows it in System Settings and the app
  usually needs a relaunch before ScreenCaptureKit answers, which the plain line
  says.
- The app is not sandboxed, so no `com.apple.security.app-sandbox` keys apply.
- macOS grants follow the signing identity. Test with the Developer ID build,
  because an unsigned build is asked again each time.
- ScreenCaptureKit audio needs macOS 13. Older systems report the call channel
  as `unavailable`.

When a permission is denied the recorder returns a plain line and a pane
(`microphone` or `screenRecording`). `open_privacy_settings` opens it.

## Transcription

`engine.rs` holds the `TranscriptionEngine` trait and `UnavailableEngine`.
Windows of 30 seconds per channel go to the engine on a worker thread
(`windower.rs`). A window of silence never reaches it, and an engine error or
panic marks the engine `failed` and leaves the capture running. Today the app
ships `UnavailableEngine`, so `start` answers `engine_not_ready` and nothing
records.

Segments go to a `TranscriptStore` (`transcript.rs`). The app keeps them in
memory. The storage unit implements the trait.

`download.rs` fetches a model into the app data folder with resume, a size
check and a SHA-256 check. A checksum mismatch deletes the part file. An
installed model is checked again before use. It has no network source yet.
