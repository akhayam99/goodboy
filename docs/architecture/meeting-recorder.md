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
- A pause has a cause in the snapshot, `pauseCause`: `me` for **Pause transcript** and
  `left` for a pause because the owner left the call (`leave`). `rejoin` resumes
  only a `left` pause and only until `rejoinUntil`, so a pause of mine is never
  resumed by a rejoin, and a call that starts later is never appended to the old
  text. `resume` by hand of a `left` pause counts as Keep going. A `start` for
  another meeting stops a `left` pause past its `rejoinUntil` first, so the new
  call gets its own consent step.
- Four times are absolute timestamps in the snapshot, never webview timers, so
  a reload reads the same time back. `leftAt` is the leave. `rejoinUntil` is two
  minutes after it (`LEAVE_GRACE_MS`), for every app. `leaveEndAt` is the same
  moment, and it is `null` for a pause only app, which holds no end.
  `keepGoingUntil` is ten minutes after Keep going (`keep_going`): a `leave` is
  refused until then. Rust holds the times and the webview writes no grace of its
  own. The webview asks for the stop when `leaveEndAt` passes, through the same
  path as **Stop transcript**, after it reads the recorder again (`isAutoStopDueOf`), so a
  Keep going that Rust took first is never stopped.
- `keep_going` takes the gate before it reads the state, so a leave that lands at
  the same time never turns it into a refusal.
- A stop, a failure and a new capture clear the cause and every time.
- **Pause me** is not a pause. It closes a gate on the `mic` channel and leaves
  the transcript recording. `set_mic` (the command `meeting_recorder_set_mic`, or
  the chip ops `pause-me` and `resume-me`) flips `isMicPaused` in the machine and
  `MicGate` in `capture.rs`. `gated` wraps the sink of every channel start: while
  the gate is closed a `mic` sample buffer is replaced by zeros of the same
  length, so no sample is dropped and both channels keep the same timeline
  (`Windower` cuts by per channel sample count, `windower.rs`). A zero window is
  skipped as silent, so it makes no line. The `system` channel, `Heard` and the
  faults pass untouched. The captures stay open, so `mic` stays `capturing`, no
  `notice` is raised and the macOS microphone indicator stays on. Speech said
  before the press is written; the gate acts on the next buffer.
- The gate state is the owner's choice and survives every capture restart:
  Pause, Resume, a `left` pause, a rejoin and Keep going all stop and start the
  captures, and each new sink reads the same gate. `set_mic` works while
  `recording` or `paused`, changes nothing and publishes nothing when the value
  is the same, and is refused otherwise. It never takes the recorder gate: a
  `start`, `stop` or `resume` that holds the gate for seconds (a tail flush)
  must not delay the press, so it only takes the machine lock, and the machine
  and `MicGate` change under that one lock (`sync_mic_gate`). A stop, a failure
  and a quit open the mic again in the machine only, so the snapshot says open,
  and leave `MicGate` closed while the capture is still delivering buffers: muted
  speech never reaches the last window. A new capture (`start`, a retry after a
  failure) opens `MicGate` before it starts.
- The clock of a capture continues the meeting. A second capture of the same
  meeting starts its `base_ms` at its start minus the start of the first capture
  (`TranscriptStore::first_started_at`), so its lines never overlap the first
  part. A retry of a failed capture keeps its own elapsed time on top of the gap
  of the run it belongs to. Another meeting starts at zero. A pause keeps its
  worker, so on resume the worker gets the paused wall time (`Message::Gap`): the
  windower hands over its tail and moves each channel past the gap
  (`Windower::skip`), and the lines after a resume carry the time spent away.
- `Recorder::with_clock` takes the clock as a function, so a test moves time by
  hand. The app uses `now_ms`.
- `stop` goes through `stopping` while the last window is transcribed, then
  returns to `idle`. A stop with nothing to stop answers `idle`, so a second
  window stopping the same meeting is not an error.
- The recorder never deletes text. **Stop transcript** keeps it. Deleting a meeting is a
  database write from the meeting page (`deleteMeetingWithSnapshot`), which
  refuses a meeting that still has a live capture.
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
  `platform/audio_system.rs` reads the whole mix of the Mac with a Core Audio
  process tap that excludes Goodboy's own sound, `platform/audio_permission.rs`
  reads and asks for the microphone permission. All native calls live under
  `platform/` ([rust.md](../rust.md) R7). `meeting_recorder/mac_backend.rs`
  turns them into the trait and resamples both channels with `resample.rs`.
- The tap is a whole mix, not one app. A call in a browser and a song in another
  app arrive on the `system` channel together, so the chip says so.
- `platform/audio_process.rs` reads which apps hold the mic or play sound: pid,
  bundle id, running input and running output per Core Audio process object. It
  is read only, asks for no permission and answers unknown when the selectors are
  missing. The recorder does not call it. The presence service does
  ([Call presence: the service](#call-presence-the-service)) and so does the dev
  probe `examples/call_probe`
  ([traps](../traps/rust.md#which-app-holds-the-mic-is-measured-not-assumed)).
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

## Call presence: the service

`meeting_recorder/presence.rs` tells the webview which call app is in a call. It
starts nothing: capture still starts only from `start` with consent.

- **Off until asked.** The service reads nothing at launch. The webview turns it
  on with `call_presence_watch { isWatching: true }` and off with `false`. Only
  the main window may call it (`main-only`), and the service turns itself off
  when the main window is destroyed. The setting **Show the call chip** is the
  switch: `useCallPresence` (`features/calendar/chip/hooks/`) calls the watch while
  that setting is on and the speech model and capture are offered on this Mac, and
  turns it off when either stops. Off clears every call and sends one event.
  While it is off the thread sleeps on a condition variable, so it neither wakes
  nor reads. A read that returns after the switch went off is dropped.
- **One read a second**, on its own thread, through `platform/audio_process.rs`
  (`presence/reader.rs` maps it to `Sample`s with `samples_of`, so the machine
  and its tests never see CoreAudio). A panic in a read is caught, logged once,
  and the thread keeps running. A list that cannot be read changes nothing.
  Events go out while the lock is held, so revisions reach the webview in order.
- **Families, not processes.** `presence/families.rs` maps a bundle id to a call
  family: Chrome, Edge, Arc, Brave, Firefox, Safari (its helper id is not
  measured, and `com.apple.WebKit` is never matched, so a Safari call is likely
  not seen), Zoom, Teams, Slack, Discord,
  FaceTime and Webex. A bundle id matches when it equals a listed id or starts
  with it and a dot (`com.google.Chrome.helper`). Nothing matches a bare prefix
  another app shares: `com.apple.WebKit` would catch Goodboy's own web view. Input
  and output are merged across every process of a family, because a helper can
  hold the mic while another plays the sound.
- **The rule, the same for every app** (`presence/machine.rs`, the only place
  that holds the numbers). Input and output held together for 8 s: `present`, and
  a new `episode`. Input and output both idle for 15 s: `gone`, with `goneAtMs`.
  A `gone` family needs the same 8 s of input and output held to be `present`
  again, and a rejoin keeps the episode and the start. A `gone` family is
  forgotten after 10 minutes, so the next call is a new episode. Input alone is
  dictation and output alone is a video, so neither starts a call in one
  process. Across the processes of a browser they merge, so dictation in one tab
  and a video in another count as a call: a known false offer for browsers until
  unit 1 measures it. The webview answers it with the 30 minute **Not now**
  silence of browser offers (`silencedUntilOf`).
  A flag that cannot be read clears its timer. An unreadable list does not move
  the read clock, so after a gap of more than 5 s between two good reads (the Mac
  slept, or the list was unreadable) or a clock that goes back, every timer is
  dropped and one flicker changes nothing.
- **Only what was measured is promised.** `presence/families.rs` has an empty
  `MEASURED` list until the guided probe fills it from the
  [measured table](../traps/rust.md#which-app-holds-the-mic-is-measured-not-assumed).
  A family not in it has `isMeasured`, `canEndByPresence` and `canFollowMute` all
  `false`: it gets the offer and nothing else. A measured family with
  `is_pause_only` set never ends by presence.
- **The snapshot** (`CallPresenceSnapshot` in `packages/types`) has a `revision`
  that only goes up, `isWatching` and the families that are `present` or `gone`.
  It goes out as the `call-presence` event, once per change, and comes back from
  `call_presence_snapshot`. The webview keeps the highest revision
  (`keepNewerPresence`, so a late older event is dropped, and an event that comes
  after the switch went off is dropped too). Deadlines are timestamps in the
  snapshot, never webview timers.
- **The offer** (`features/calendar/chip/`). Only a `present` family that was not
  offered before (key: family, episode and start) is offered, and only while the
  recorder is idle and no model download waits on a start, so a recording or a
  pending download never gets one. The offer starts nothing: it opens the chip, and capture
  still starts only from `start` with consent. An unmeasured family gets the offer
  and nothing else: nothing follows its mute, nothing pauses the transcript when I
  leave and nothing ends it by presence. A measured family is followed by
  `trackedFamilyOf`, `leaveOf` says the step (pause with the cause `left`, resume,
  end) and `useCallEnd` sends it through `calendar_chip_act` as `left-call` or
  `back-in-call`. The step is `none` while the watcher is off, so a switch that
  goes off mid call never reads as a leave. The measured list is empty today, so
  the step is always `none`. When the family goes `gone` or the switch goes off, the offer closes. A
  call with no event has no link, `adhocCallOf` ends it four hours after it started
  (the bound `callEndOf` reads), and its row is unbound (`source_id` null). A call
  heard in the app of an event whose chip shows Join call, or after Join call, goes
  straight to the offer of that event (`detected` replaces those states).
- **The indicator.** A capture is never unseen. While the main window is the
  window in front (visible, not minimized and focused, `is_main_frontmost`) with
  its header on screen (`header_in_front`, reported by `useHeaderPresence` through
  `calendar_chip_header` and forgotten on a page load) the top bar shows it
  (`TranscribeControls`) and the chip window is shown only for a decision. On the
  launcher, the boot screen and the crash screen there is no header, so the chip shows. When the main window is behind another app, minimized or closed, the
  chip window must be up (`is_chip_wanted`), `calendar_chip_dismiss` refuses, and
  `alerts_runner.rs` stops the capture after five failed tries to open it
  (`is_capture_without_indicator`). A focus change of the main window wakes the
  tick at once, so the chip shows or hides within moments and never later than two
  seconds.
- Nothing is stored and nothing leaves the Mac. The read gives an app id and two
  flags, never a sound.

## What a signed build needs

- Entitlement `com.apple.security.device.audio-input` in `Entitlements.plist`.
  Under the hardened runtime the microphone is refused without it, with no
  prompt. An unsigned `tauri dev` build works, so a missing entitlement shows
  first on a release build.
- `NSMicrophoneUsageDescription` in `Info.plist`. Without it macOS ends the app
  at the first microphone read.
- `NSAudioCaptureUsageDescription` in `Info.plist` for the call audio. macOS asks
  for System Audio Recording when the tap is created, and there is no entitlement
  for it and no call that reads the answer without asking. A refused tap returns
  silence, which `tap_watch.rs` reads. It is the only permission the call audio
  needs: Screen Recording is not used.
- The app is not sandboxed, so no `com.apple.security.app-sandbox` keys apply.
- macOS grants follow the signing identity. Test with the Developer ID build,
  because an unsigned build is asked again each time.
- The tap needs macOS 14.2. Older systems report the call channel as
  `unavailable` and the app still starts.

When a permission is denied the recorder returns a plain line and a pane
(`microphone` or `screenRecording`). `open_privacy_settings` opens it.

## Transcription

`engine.rs` holds the `TranscriptionEngine` trait and `UnavailableEngine`.
Windows of 30 seconds per channel go to the engine on a worker thread
(`windower.rs`). A window of silence never reaches it, and an engine error or
panic marks the engine `failed` and leaves the capture running.

`transcribe/` implements the trait with `WhisperEngine`, which talks to a helper
process that runs whisper.cpp. `start_recorder` takes the engine it is given.
`start` answers `engine_not_ready` until the speech model is installed and the
helper is present, and `UnavailableEngine` stays in place where
transcription is not offered at all (Intel, Linux, a build without the helper).
[features/transcription.md](../features/transcription.md) owns the model, the
helper, the cuts and the bundle.

Segments go to a `TranscriptStore` (`transcript.rs`). `store.rs` implements it
over SQLite and is the only Rust writer of `meeting_captures` and
`meeting_segments`. `transcript/memory.rs` is the fake the tests use.

- `meetingKey` is the `meetings.id`. The caller makes the meeting row first. A
  start for a meeting that no longer exists is refused.
- Each start opens one capture row. It follows the recorder: `recording`,
  `paused`, back to `recording`, `stopping`, then `stopped`, or `failed` when the
  recorder fails. A retry after a failure opens a new capture of the same
  meeting, and a meeting reads back its captures oldest first. A start that
  captures nothing leaves no row.
- The segments of one window go in one transaction, in order by `seq`. `seq` is
  insert order only: a read sorts by capture start, capture id, start, end,
  channel (`mic` first) and `seq`, and `MemoryTranscript` keeps captures oldest
  first with the same key inside each. The reading rule is in the order bullet
  under the hood of [transcription.md](../features/transcription.md). The store
  fills `created_at` and `updated_at`. A write for a capture whose meeting was
  deleted is dropped, and deleting a meeting removes its captures and segments
  by cascade.
- The capture is `stopped` before the engine hears `call_ended`, so
  `speaker_store.rs` only labels a finished capture. The engine gets the capture
  id, not the meeting key.
- At launch `start_recorder` turns every capture left `recording`, `paused` or
  `stopping` by a crash into `stopped`, with `ended_at` set to its last write
  and its text kept. A capture never resumes after a relaunch.
- The meeting page, the report input and the speaker labels all read these
  tables, so they see the saved text after a relaunch. A save that fails logs `segments_unsaved` and sets the engine status
  `failed` in the snapshot.

`download.rs` fetches a model into the app data folder with resume, a size
check and a SHA-256 check. A checksum mismatch deletes the part file. An
installed model is checked again before use. `transcribe/http.rs` is its
network source and `transcribe/model.rs` drives it.
