# Meeting recorder

> **Read this when** you touch the recording of a meeting: the state Rust owns,
> the audio capture, the permissions a signed build needs, or how lines are
> saved. **Not for** the calendar itself, see
> [features/calendar.md](../features/calendar.md), or what a person sees of a
> meeting, see [features/meetings.md](../features/meetings.md).

Rust owns the recording. The webview only shows it and asks for changes, so a
reload, a hidden window or a closed chip never leaves audio capturing with no
one looking.

The pages of this folder:

- [call-presence.md](meeting-recorder/call-presence.md): how a call is noticed
  and offered, and the sign that a capture runs.
- [call-end.md](meeting-recorder/call-end.md): what ends a transcript by itself,
  the countdown, and leaving a call.
- [speech-engine.md](meeting-recorder/speech-engine.md): the model and its
  download, the helper, the cuts, the echo and the language of a call.
- [command-speech.md](meeting-recorder/command-speech.md): the same helper on a
  short phrase said to Fido, and its measures.
- [speakers.md](meeting-recorder/speakers.md): who said what.
- [call-probe.md](meeting-recorder/call-probe.md): measure how one more call app
  uses the microphone.

## The state

`src-tauri/src/meeting_recorder/` keeps one recorder per app. Its state is one
of `idle`, `consenting`, `recording`, `paused`, `stopping` or `failed`
(`state.rs`, a pure machine with a test for every transition).

- `start` without consent only enters `consenting`. `start` with consent starts
  the capture, and the state becomes `recording` after the capture worked, never
  before.
- `pause` stops the capture itself, so the microphone is released. `resume`
  opens it again, and a refused permission at that moment fails the recorder.
- A pause has a cause in the snapshot, `pauseCause`: `me` for **Pause
  transcript** and `left` for a pause because the owner left the call (`leave`).
  `rejoin` resumes only a `left` pause and only until `rejoinUntil`, so a pause
  of mine is never resumed by a rejoin, and a call that starts later is never
  appended to the old text. `resume` by hand of a `left` pause counts as Keep
  going. A `start` for another meeting stops a `left` pause past its
  `rejoinUntil` first, so the new call gets its own consent step.
- Four times are absolute timestamps in the snapshot, never webview timers, so a
  reload reads the same time back. `leftAt` is the leave. `rejoinUntil` is two
  minutes after it (`LEAVE_GRACE_MS`), for every app. `leaveEndAt` is the same
  moment, and it is `null` for a pause only app, which holds no end.
  `keepGoingUntil` is ten minutes after Keep going (`keep_going`): a `leave` is
  refused until then. Rust holds the times and the webview writes no grace of
  its own. The webview asks for the stop when `leaveEndAt` passes, through the
  same path as **Stop transcript**, after it reads the recorder again
  (`isAutoStopDueOf`), so a Keep going that Rust took first is never stopped.
- `keep_going` takes the gate before it reads the state, so a leave that lands
  at the same time never turns it into a refusal.
- A stop, a failure and a new capture clear the cause and every time.
- The clock of a capture continues the meeting. A second capture of the same
  meeting starts its `base_ms` at its start minus the start of the first capture
  (`TranscriptStore::first_started_at`), so its lines never overlap the first
  part. A retry of a failed capture keeps its own elapsed time on top of the gap
  of the run it belongs to. Another meeting starts at zero. A pause keeps its
  worker, so on resume the worker gets the paused wall time (`Message::Gap`):
  the windower hands over its tail and moves each channel past the gap
  (`Windower::skip`), and the lines after a resume carry the time spent away.
- `Recorder::with_clock` takes the clock as a function, so a test moves time by
  hand. The app uses `now_ms`.
- `stop` goes through `stopping` while the last window is transcribed, then
  returns to `idle`. A stop with nothing to stop answers `idle`, so a second
  window stopping the same meeting is not an error.
- The recorder never deletes text by itself. **Stop transcript** keeps it.
  Deleting a meeting is a database write from the meeting page
  (`deleteMeetingWithSnapshot`), which refuses a meeting that still has a live
  capture. **Remove line** is a write in Rust
  (`apps/desktop/src-tauri/src/meeting_recorder/line_removal.rs`, commands
  `meeting_recorder_remove_lines` and `meeting_recorder_restore_lines`), with
  the same refusal. The removed rows travel back to the window as the receipt
  its Undo sends again.
- Nothing closes the microphone by hand. The recorder writes what the `mic`
  channel delivers, and the only thing that stops it is a pause: yours, or the
  `leave` pause the presence service asks for when you leave the call.
- Every command names its meeting (`meetingKey`). A command for another meeting
  is refused. One recorder serves every window.
- A permission refused on one channel keeps the other recording and sets a
  `notice`. Both refused, or no capture on this system, sets `failed` with a
  plain line and the settings pane to open.
- The snapshot carries a `revision` that only goes up. The webview keeps the
  highest one and drops a late answer.
- A watchdog thread checks every five seconds that a window is visible. A
  recording nobody can see for 30 seconds stops and fails with `no-window`.
- Quitting the app stops the capture without waiting for the engine. At most one
  window of speech is lost.

The state goes out as the `meeting-recorder-state` event and comes back from
`meeting_recorder_state`. A webview that loads reads it back on mount
(`useMeetingRecorder`).

## Capture

Two channels, never mixed: `mic` is the user, `system` is everyone else.
`capture.rs` holds the `CaptureBackend` trait. Each channel delivers 16 kHz mono
samples to a sink.

- macOS: `platform/audio_mic.rs` reads the microphone with `AVAudioEngine`,
  `platform/audio_system.rs` reads the whole mix of the Mac with a Core Audio
  process tap that excludes Goodboy's own sound, `platform/audio_permission.rs`
  reads and asks for the microphone permission. All native calls live under
  `platform/` ([rust.md](../rust.md) R7). `meeting_recorder/mac_backend.rs`
  turns them into the trait and resamples both channels with `resample.rs`.
- The tap is a whole mix, not one app. A call in a browser and a song in another
  app arrive on the `system` channel together, so the chip says so.
- `platform/audio_process.rs` reads which apps hold the mic or play sound: pid,
  bundle id, running input and running output per Core Audio process object. It
  is read only, asks for no permission and answers unknown when the selectors
  are missing. The recorder does not call it. The [presence
  service](meeting-recorder/call-presence.md) does.
- The tap needs macOS 14.2. Its class and its two functions are looked up at run
  time (`AnyClass::get`, `dlsym`), never linked, so Goodboy starts on macOS 13
  and the call channel reports `unavailable`.
- `call_audio.rs` runs one supervisor thread per channel. It owns the stream and
  holds the rules in a pure core with a fake source in its tests:
  - A route change of the microphone, a change of the default output device or
    of its sample rate (read once a second), and a jump of the clock between two
    ticks (the Mac slept) close the stream and open a new one after a 400 ms
    settle pause. Bursts of changes count once.
  - The time with no stream is sent as silence, so both channels keep the same
    timeline. At most two minutes are filled.
  - A reopen that fails is tried twice more after 250 ms and 1 s, then the
    channel ends with a `DeviceLost` fault and the other channel goes on.
- `tap_watch.rs` tells a denied tap from a quiet call. A refused tap delivers
  only zeros, and no API says so.
  - Silence while nothing plays on the output device is `waiting`, with no time
    limit.
  - Zeros for 60 seconds while the output device runs get one test sound from
    another process (`afplay`, Goodboy's own sound is excluded from the tap) and
    one rebuild of the tap. Zeros 3 seconds after it end the channel with a
    `Denied` fault: the recorder keeps the microphone, `system` is `denied` and
    the notice points at the Screen and System Audio pane.
  - The first non-zero buffer sends `Heard`. The snapshot field `hasHeardCall`
    is `false` until then, which is the chip's "waiting for audio".
- The call states for the chip come from the snapshot: both channels `capturing`
  is ready, `system` `capturing` with `hasHeardCall` `false` is waiting for
  audio, `system` `denied` or `unavailable` is Mic only, `mic` `denied` or
  `unavailable` is Call only, and `isCaptureAvailable` `false` is not offered.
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
- `NSAudioCaptureUsageDescription` in `Info.plist` for the call audio. macOS
  asks for System Audio Recording when the tap is created, and there is no
  entitlement for it and no call that reads the answer without asking. A refused
  tap returns silence, which `tap_watch.rs` reads. It is the only permission the
  call audio needs: Screen Recording is not used.
- The app is not sandboxed, so no `com.apple.security.app-sandbox` keys apply.
- macOS grants follow the signing identity. Test with the Developer ID build,
  because an unsigned build is asked again each time.
- The tap needs macOS 14.2. Older systems report the call channel as
  `unavailable` and the app still starts.

When a permission is denied the recorder returns a plain line and a pane
(`microphone` or `screenRecording`). `open_privacy_settings` opens it.

## Windows of speech and saved lines

`engine.rs` holds the `TranscriptionEngine` trait and `UnavailableEngine`.
Windows of 30 seconds per channel go to the engine on a worker thread
(`windower.rs`). A window of silence never reaches it, and an engine error or
panic marks the engine `failed` and leaves the capture running.

`transcribe/` implements the trait with `WhisperEngine`, which talks to a helper
process that runs whisper.cpp. `start_recorder` takes the engine it is given.
`start` answers `engine_not_ready` until the speech model is installed and the
helper is present, and `UnavailableEngine` stays in place where transcription is
not offered at all (Intel, Linux, a build without the helper).
[speech-engine.md](meeting-recorder/speech-engine.md) owns the model, the
helper, the cuts and the bundle.

Segments go to a `TranscriptStore` (`transcript.rs`). `store.rs` implements it
over SQLite and is the only Rust writer of `meeting_captures` and
`meeting_segments`. `transcript/memory.rs` is the fake the tests use.

- `meetingKey` is the `meetings.id`. The caller makes the meeting row first. A
  start for a meeting that no longer exists is refused.
- Each start opens one capture row. It follows the recorder: `recording`,
  `paused`, back to `recording`, `stopping`, then `stopped`, or `failed` when
  the recorder fails. A retry after a failure opens a new capture of the same
  meeting, and a meeting reads back its captures oldest first. A start that
  captures nothing leaves no row.
- The segments of one window go in one transaction, in order by `seq`. `seq` is
  insert order only: a read sorts by capture start, capture id, start, end,
  channel (`mic` first) and `seq`, and `MemoryTranscript` keeps captures oldest
  first with the same key inside each. `SqliteTranscript::segments` and
  `readMeetingTranscript` in `packages/db` follow it too. Views never sort, and
  a line is addressed by its segment id. The store fills `created_at` and
  `updated_at`. A write for a capture whose meeting was deleted is dropped, and
  deleting a meeting removes its captures and segments by cascade.
- The capture is `stopped` before the engine hears `call_ended`, so
  `speaker_store.rs` only labels a finished capture. The engine gets the capture
  id, not the meeting key.
- At launch `start_recorder` turns every capture left `recording`, `paused` or
  `stopping` by a crash into `stopped`, with `ended_at` set to its last write
  and its text kept. A capture never resumes after a relaunch.
- The meeting page, the report input and the speaker labels all read these
  tables, so they see the saved text after a relaunch. A save that fails logs
  `segments_unsaved` and sets the engine status `failed` in the snapshot.

`download.rs` fetches a model into the app data folder with resume, a size check
and a SHA-256 check. A checksum mismatch deletes the part file. An installed
model is checked again before use. `local_model/http.rs` is its network source
and `local_model/manager.rs` drives it, for one file or for a set of files.
