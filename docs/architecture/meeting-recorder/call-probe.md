# Measure how a call app uses the microphone

> **Read this when** you want Goodboy to follow the leave or the mute of one
> more call app, or to check one again on a new macOS. **Not for** how the app
> uses the answer, see [call-presence.md](call-presence.md).

Which apps are identified, how each one ends a call and whether it releases the
microphone on mute come from a guided run and from nothing else. An app that
fails a check is not claimed, never guessed. What passes goes into `MEASURED` in
`presence/families.rs`.

The probe is dev only: `cargo` builds it and the bundle never holds it. It
includes the reader of the app by path, so it measures the same code. The
`#[allow(dead_code)]` on that module in `platform/mod.rs` stays because only the
probe calls two of its functions.

## Run sheet

Run one command and follow a voice. Nobody else joins: a solo call is enough.

Once, before the first run:

- The terminal you run the command from has Microphone permission (System
  Settings, Privacy and Security).
- Chrome, Zoom and Slack are signed in. Discord only if it is a daily app.
- A headset or the built in mic, and a quiet room.

The command:

```
pnpm probe:call --guided
```

It builds the probe first. The first run takes about a minute before the voice
starts, and says so.

1. For each app the voice names it and says how to open it (a new meeting in
   Chrome for Meet, a huddle in your own direct message for Slack, a new Zoom
   meeting, an empty Discord voice channel). Open it alone, then press Enter.
   Type `s` and Enter to skip an app.
2. The voice says `join`, `mute`, `unmute`, `leave`. Press Enter the moment you
   click. The windows are 20 s, 20 s, 20 s and 15 s, 75 s per app.
3. After `leave` the voice moves to the next app at once. The probe keeps
   watching the last app for a lingering mic for 30 s, and the next app runs
   meanwhile because the lingering check reads one bundle family. Three apps
   take about 4.5 minutes, four about 6, plus the time you take to open each
   app.
4. The probe prints the verdict and then two paths in `.call-probe/` at the repo
   root (git ignored, `--out <folder>` changes it): a CSV with one row per
   second per process plus the typed cues, and a `.md` with the verdict. Read
   the verdict first, and the CSV when a row looks wrong.

`--apps meet,slack,zoom,discord` picks the apps and their order, and an unknown
name stops the run and lists the valid ones. Plain `pnpm probe:call` still takes
typed marks (`<app> join`, `mute`, `unmute`, `leave`, `close`) for any other
app, and prints the same two paths.

Each app is matched to its own process by bundle id family (Chrome
`com.google.Chrome`, Slack `com.tinyspeck.slackmacgap`, Zoom `us.zoom.xos`,
Discord `com.hnc.Discord`, helpers included), so another app that takes the mic
after `join` is never credited to it. If an id is wrong the row reads
`no input seen` and the column `other input after join` names what rose instead;
run again with `--bundle <app>=<bundle id prefix>`. A typed app with no family
is measured on the first input that rose within 20 s of `join`, and a row where
a second app also rose reads `(ambiguous)` with offer, follow mute and auto end
all `no`.

An app you skip, or one that never took the mic, is promised nothing: the
verdict reads `not measured` with offer, follow mute and auto end all `no`. For
a measured app the verdict says `yes` only when the numbers allow it:

- Offer: the app took the mic after `join`.
- Follow mute: the mic was released after `mute`.
- Auto end: the mic was released within 15 s of `leave`, no mic lingered 15 s
  after it, and output was on for at least 9 of every 10 muted seconds. A solo
  call has a silent remote side, so output idle there means a muted listener
  looks like a left call.

Times have a resolution of one second, plus up to a second between the click and
the Enter. A bundle id that is only a helper (for example `.helper.Renderer`) is
the id to match by prefix, and a bare `pid:` row has no bundle id.

## Chrome, without a person

`scripts/call-probe-chrome.sh` brackets how Meet can mute, with the real mic and
`--use-fake-ui-for-media-stream`, never the fake device flag, which would bypass
Core Audio input and make the flags lie. It starts Chrome headless with a
throwaway profile and the debug port, and a mic page mutes three ways:
`track.enabled = false`, `track.stop()`, and closing the tab through the debug
port. A second session plays a tone in one tab while a second tab takes the mic,
to answer the dictation false offer. It builds the probe and waits for its first
line before Chrome starts, prints the summary tables and the two paths in
`.call-probe/`, and prints a page error (a denied mic, for example) when the
page reports one.

Run `bash scripts/call-probe-chrome.sh` once, about 3 minutes, with Chrome
installed and Microphone permission on the terminal.

## Check the reader itself

`cargo run --example synthetic_call` is dev only. It starts two copies of
itself, one bare and one inside a throwaway app folder with the mock bundle id
`com.northwind.synthetic-call`. Each opens the default input and plays a quiet
440 Hz tone, and the check reads the list while it flips them. It needs the same
Microphone permission as the probe, and it plays for about 20 seconds. It proves
that Goodboy's own process is skipped, that two apps are two rows, and that a
flag turns on and off with the stream.
