# When a transcript ends by itself

> **Read this when** you change what ends a transcript, its countdown, **Keep
> going**, or what happens when a person leaves the call. **Not for** the times
> Rust holds, see [the state](../meeting-recorder.md#the-state), or how a call
> is noticed, see [call-presence.md](call-presence.md).

`callEndOf` in `apps/desktop/src/features/calendar/chip/` owns every number,
kept in `callEndLimits.ts`. It takes the event end, the next call start, the
time of the last line, and `leftAt`, `leaveEndAt` and `keepGoingUntil` of the
recorder snapshot. It answers the earliest `{ reason, warnAt, stopAt }`, with
the reasons `over`, `long`, `no-line`, `next-call` and `left`. What a person
sees is in [transcription.md](../../features/transcription.md#when-it-ends).

## The deadlines

- **The floor.** A line written in the two minutes before the floor
  (`stillTalkingMs`) drops it, and the cap, 60 minutes after the end, applies. A
  floor already passed when the watch began stays dropped.
- **The hold.** `isCallHeldOf` says a presence family the measured table allows
  still holds the call, and the event deadline then moves to the cap, 60 minutes
  after the end. The table is empty, so it is always false.
- **The line clock.** `useCallEnd` reads `segmentCount` from the recorder
  snapshot, which counts the store. `lineClockOf` restarts the clock on a new
  line, on Resume transcript and after a gap of five minutes between two checks.
- **A declined call.** `callsOf` sets `isDeclined` when the guest who is you
  declined, and `nextCallStartOf` skips it.
- **A call with no event.** `readMeetingFacts` says `isAdHoc` through
  `isAdHocMeetingOf`: the row has no calendar source and its event id starts
  with `AD_HOC_UID_PREFIX`. A reload keeps the rule, and a meeting whose
  calendar was disconnected keeps the calendar rules. `useCallEnd` then takes
  the next calendar call from the start of the transcript, not from its four
  hour end.
- **After a reload.** A calendar deadline at or before the moment the watch
  began is dropped, so the end never comes earlier. The `left` deadline is not,
  so a reload keeps the grace.

## The countdown and the stop

- **The ending card.** `isEndingOf` is true from `warnAt`, and `chipDecisionOf`
  makes it a decision keyed by `stopAt`, so the window and the automatic end
  read one `CallEnd`. `transcribeViewOf` drops the clock while the text is
  written, so Stop ends the countdown.
- **Keep going.** `keepGoingUntil` moves every calendar deadline whose warning
  starts before it to start there, with the same warning. `keep-going` is a
  `ChipAction`, run by Rust in `Recorder::keep_going` through
  `calendar_chip_act`.
- **The stop.** `useCallEnd` runs one 15 second check for as long as a meeting
  records, reads the latest deadline from a ref, stops through
  `meeting_recorder_stop` and writes no line. The check never restarts when a
  line lands. The line clock is cleared when the transcript ends, so a restart
  on the same meeting begins a new watch. The event deadlines come from the
  meeting row. `endingLineOf` words the chip line from the reason.
- **The late stop.** Before any automatic stop, `isAutoStopDueOf` reads the
  recorder again and drops the stop when Keep going already landed in Rust.
  `useCallEnd` moves the line clock when the fresh `segmentCount` grew. It then
  recomputes the deadline with `callEndOfClock` from the fresh snapshot, so a
  line that landed during the read cancels the stop. `transcribingFaceOf` words
  the chip.

## Leaving the call

No app is in the measured table today, so a leave does nothing yet. These rules
hold for an app that is.

- **The leave.** `trackedFamilyOf` picks the measured app of the call, `leaveOf`
  answers `left-call`, `back-in-call`, `end` or `none`, and `useCallEnd` sends
  the first two through `calendar_chip_act`. `leaveOf` answers `none` while the
  presence watcher is off and rejoins only before `rejoinUntil`.
- **One grace.** The warning starts at `leftAt` and the stop is `leaveEndAt`, so
  the webview writes no second one.
- **Another app.** It counts as started after the leave from the own `goneAtMs`
  or, when the service forgot the family, from `leftAt`.
- **The wake.** `isWakeEndOf` is the two reads after a wake and ends only a
  `left` pause of an app that can end. Only the main window holds the leave and
  the wake.
