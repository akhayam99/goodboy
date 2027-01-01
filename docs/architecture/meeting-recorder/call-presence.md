# Call presence

> **Read this when** you change how Goodboy notices a call, the offer to
> transcribe it, or the window that shows a capture is running. **Not for** the
> recording itself, see [meeting-recorder.md](../meeting-recorder.md), or
> measuring one more app, see [call-probe.md](call-probe.md).

`meeting_recorder/presence.rs` tells the webview which call app is in a call. It
starts nothing: capture still starts only from `start` with consent.

## The service

- **Off until asked.** The service reads nothing at launch. The webview turns it
  on with `call_presence_watch { isWatching: true }` and off with `false`. Only
  the main window may call it (`main-only`), and the service turns itself off
  when the main window is destroyed. The setting **Offer to transcribe when a
  call starts** is the switch: `useCallPresence`
  (`features/calendar/chip/hooks/`) calls the watch while that setting is on and
  the speech model and capture are offered on this Mac, and turns it off when
  either stops. Off clears every call and sends one event. While it is off the
  thread sleeps on a condition variable, so it neither wakes nor reads. A read
  that returns after the switch went off is dropped.
- **One read a second**, on its own thread, through `platform/audio_process.rs`
  (`presence/reader.rs` maps it to `Sample`s with `samples_of`, so the machine
  and its tests never see CoreAudio). A panic in a read is caught, logged once,
  and the thread keeps running. A list that cannot be read changes nothing.
  Events go out while the lock is held, so revisions reach the webview in order.
- **Families, not processes.** `presence/families.rs` maps a process to a call
  family: Chrome, Edge, Arc, Dia, Brave, Firefox, Safari, Zoom, Teams, Slack,
  Discord, FaceTime, Webex and the other browsers it lists. `family_of_process`
  is the one place that decides: it looks up the bundle id of the app that owns
  the process first, and the process's own id only when the owner is in no
  family. So the helper Arc and Dia share is named after the browser that owns
  it, and `com.apple.WebKit.GPU` is a Safari call only when Safari owns it. A
  bundle id matches without case when it equals a listed id or starts with it
  and a dot (`com.google.Chrome.helper`). Nothing matches a bare prefix another
  app shares, so `com.apple.WebKit` alone is never a call. Input and output are
  merged across every process of a family, because a helper can hold the mic
  while another plays the sound.
- **The rule** (`presence/machine.rs`, the only place that holds the numbers, in
  `rule_of`). A browser needs input and output held together for 8 s to be
  `present`, with a new `episode`. A call app needs only its input held for 8 s,
  so a person who waits alone in the room is seen: the call apps listed open the
  mic for a call and little else, and the result is an offer the person can
  refuse. Input and output both idle for 15 s: `gone`, with `goneAtMs`. A `gone`
  family needs the same hold to be `present` again, and a rejoin keeps the
  episode and the start. A `gone` family is forgotten after 10 minutes, so the
  next call is a new episode. In a browser input alone is dictation and output
  alone is a video, so neither starts a call in one process. Across the
  processes of a browser they merge, so dictation in one tab and a video in
  another count as a call: a known false offer for browsers. The webview answers
  it with 30 minutes of silence for browser offers after the cross on one
  (`silencedUntilOf`).
- **An expected call is seen sooner.** While the reminder of a meeting is on the
  chip (`soon`, `countdown`, `check-link`, or the offer after Join with no app
  yet), `useCallExpect` sends `call_presence_expect { apps }` from the main
  window: an empty list for a browser, plus the call app of the meeting link
  (`callAppOfLink`). For a browser and for those apps the hold is then 2 s
  (`EXPECTED_OFFER_AFTER_MS`) and input alone is enough. `apps: null` ends it,
  and so does turning the watch off. A call with no reminder keeps the 8 s.

- **A gap drops every timer.** A flag that cannot be read clears its timer. An
  unreadable list does not move the read clock, so after a gap of more than 5 s
  between two good reads (the Mac slept, or the list was unreadable) or a clock
  that goes back, every timer is dropped and one flicker changes nothing.
- **Only what was measured is promised.** `presence/families.rs` has an empty
  `MEASURED` list until a [guided probe run](call-probe.md) fills it. A family
  not in it has `isMeasured`, `canEndByPresence` and `canFollowMute` all
  `false`: it gets the offer and nothing else. A measured family with
  `is_pause_only` set never ends by presence.
- **The snapshot** (`CallPresenceSnapshot` in `packages/types`) has a `revision`
  that only goes up, `isWatching` and the families that are `present` or `gone`.
  It goes out as the `call-presence` event, once per change, and comes back from
  `call_presence_snapshot`. The webview keeps the highest revision
  (`keepNewerPresence`, so a late older event is dropped, and an event that
  comes after the switch went off is dropped too). Deadlines are timestamps in
  the snapshot, never webview timers.
- **The offer** (`features/calendar/chip/`). Only a `present` family that was
  not offered before (key: family, episode and start) is offered, and only while
  the recorder is idle and no model download waits on a start, so a recording or
  a pending download never gets one. The offer starts nothing: it opens the
  chip, and capture still starts only from `start` with consent. An unmeasured
  family gets the offer and nothing else: nothing follows its mute, nothing
  pauses the transcript on a leave and nothing ends it by presence. A measured
  family is followed by `trackedFamilyOf`, `leaveOf` says the step (pause with
  the cause `left`, resume, end) and `useCallEnd` sends it through
  `calendar_chip_act` as `left-call` or `back-in-call`. The step is `none` while
  the watcher is off, so a switch that goes off mid call never reads as a leave.
  The measured list is empty today, so the step is always `none`. When the
  family goes `gone` or the switch goes off, the offer closes. A call with no
  event has no link, `adhocCallOf` ends it four hours after it started (the
  bound `callEndOf` reads), and its row is unbound (`source_id` null). A call
  heard in the app of an event whose chip shows Join call, or after Join call,
  goes straight to the offer of that event (`detected` replaces those states).

Nothing is stored and nothing leaves the Mac. The read gives an app id and two
flags, never a sound.

## A capture is always visible

A capture is shown until the person closes it. While the main window is the
window in front (visible, not minimized and focused, `is_main_frontmost`) with
its header on screen (`header_in_front`, reported by `useHeaderPresence` through
`calendar_chip_header` and forgotten on a page load) the top bar shows it
(`NowChip`) and the chip window is shown only for a decision. On the launcher,
the boot screen and the crash screen there is no header, so the chip shows.

When the main window is behind another app, minimized or closed, the chip window
comes up (`is_chip_wanted`). `calendar_chip_dismiss` closes it until a decision
arrives or the capture ends, and the top bar and the macOS microphone mark go on
showing the capture. `alerts_runner.rs` stops the capture after five failed
tries to open a chip that is due (`is_capture_without_indicator`), never for a
chip the person closed. A focus change of the main window wakes the tick at
once, so the chip shows or hides within moments and never later than two
seconds.

The offer itself is picked by `useCallOffer`. An answer is kept in
`callOfferStore.ts`, so a call is not offered twice. A call with no event is
known by its key (`isAdHocMeetingOf`), since a missing link doesn't prove it.

## Reading which app uses sound

`platform/audio_process.rs` lists the Core Audio process objects: one per app
that has audio, with its pid, bundle id, and whether it runs input and output.
It reads on demand and never listens. It needs no permission and no entitlement;
the permission in `Info.plist` belongs to the tap. Goodboy's own pid is skipped,
and so is every process Goodboy owns (its web view plays through
`com.apple.WebKit.GPU`), so the recording Goodboy makes never counts as a call.

`platform/process_owner.rs` names the owner:
`responsibility_get_pid_responsible_for_pid`, found at run time with `dlsym` and
never linked, gives the pid of the app a helper belongs to, and
`NSRunningApplication` gives that app's bundle id. When the symbol is missing
the owner is unknown and the process's own id decides. `OwnerMemo` asks only for
a process with input or output on. It remembers the answer only when the owner
is Goodboy itself or a family the presence service names (`read_now` takes that
test, so `platform` does not depend on `meeting_recorder`), and asks again every
reading for any other process, so nothing about an unknown app is kept between
two readings. It forgets a pid that left the list, and asks again when a pid
comes back under another bundle id.

The call audio tap needs none of this: it is one global tap that leaves out only
Goodboy's own process object, so it hears a call in any browser.

A macOS without the selectors, or a read that fails, gives `Reading::Unknown`,
never a panic and never an empty list that looks like "no call".

A process that has opened Core Audio but runs no stream is listed with both
flags off, so the list is not a call list. Match on the flags. A bare binary has
no bundle id. A music player is never an input.
