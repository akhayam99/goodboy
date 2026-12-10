# Traps in Rust commands and the phone bridge

> **Read this when** you change a Rust command, the phone bridge, the
> credential store, the window close path or the call audio reader. **Not for** provider CLIs
> ([providers.md](providers.md)) or git reads ([git.md](git.md)).

## Phone bridge

### The bridge socket wire

- Server to client opcodes are 0x01 to 0x0E (0x0E is the handshake refusal); client reads are 0x80 to 0x82. Neither group may resolve to an action.
- Writes (0x83 to 0x86, 0x8C and 0x8D, the decide set 0x90 to 0x9D, and 0x9E to 0xA1 for the checked merge, the train, start and stop train) decode through `MobileAction::from_opcode`, a closed set in `bridge/commands.rs`. `commandExecutor.ts` switches on the action strings: change both together.
- A read-only action (`QueryProviders`) answers `OP_QUERY_RESULT` with a `data` field; every write answers an ACK. A command the frontend does not acknowledge in time is reported to the phone as failed.
- The phone may send a correlation id, else the bridge mints one. It is the only phone-controlled field read there.

### The Noise XK handshake order

msg1 carries the version 2 hello (the token only on an enrollment), msg2 answers, msg3 reveals the phone's static key. The desktop reads the hello before msg2 but decides only after msg3, because a refusal travels encrypted and the phone needs the keys to read it. An enrollment adds the phone to the list; a re-dial needs it there.

A stop trips one shared signal and every live connection leaves at once, so check it before entering the live loop as well as inside it. Disconnecting one phone does not trip it: that connection ends at its next ping.

### Goodboy must be open

The phone reads what the main window publishes, never the database: the bridge keeps the last projection per key and has no other source. When the window reloads or closes, nothing arrives for 10 seconds and the phone is told `isOpen: false`. The next window starts a new epoch and the bridge drops the old keys.

A new projection kind needs the contract type, the struct in `bridge/publish_schema.rs` and its builder, together. The Rust tests read the golden files in `features/companion/projections/fixtures/`, so a field the schema lacks fails there instead of vanishing on the wire. A frame is capped at 65535 bytes, so a projection is capped at 56,000 and lists are cut before it.

### The pairing identity is owner-only

`bridge/identity.rs` holds the desktop's long-term Noise private key, written with owner-only permissions. Forgetting devices empties the phone list, and a phone then needs a fresh QR that only the desktop shows. A pairing token is single-use, burned on its first match.

## Commands and files

### Credentials resolve in three tiers

`integration_credentials.rs` tries the project override, then the workspace binding, then a credential no binding claims. Only the credential's own id reaches the keychain. A bound credential with no secret is an error, never a reason to try another; only the unbound tier may skip one it cannot read.

The per-scope configuration stays on the binding, or a shared credential would overwrite another scope's. The boot adoption is safe to rerun: it moves keys and never rewrites a secret. A credential no binding claims and no keychain entry backs is deleted by row, row before secret, so the foreign key refuses while a binding still names it.

### A deleted workflow stays on its session

`workflows_for_session` adds to `workflow_list` the soft-deleted presets that `session_workflows` still names, so the session that started one keeps seeing it. `origin` is `library`, `custom` or `orchestrated`, absent on older rows. The set of workspaces with an unviewed terminal turn lets the sidebar pulse the dot of a workspace whose tasks are not loaded.

### A shared file is replaced, never rewritten

`util::write_atomic` writes a synced temporary file next to the target and renames it over, removing it on failure. Use it for every file a second reader can open during the write: an export, the zsh startup files, the folder version index, and the Cursor Max Mode config two Cursor turns share. A plain `fs::write` truncates first, so the reader sees an empty or half file.

### An Objective-C exception ends the app

A thrown `NSException` is not a Rust panic: no `catch_unwind` and no task join stops it, and the process aborts. A contact throws when you read a property that was not in `keysToFetch`, `imageDataAvailable` included. Read only the keys you fetched, and wrap a read of Contacts in `none_when_thrown` (`platform/contacts.rs`).

### Rust returns a kind and its numbers, never a sentence

`AuthState.reason` (`AuthReason`), the connection test (`ConnectionOutcome`) and the chat refusal (`not_read_only`) reach the screen through one TypeScript function each: `authReasonSentence`, `outcomeSentenceOf` in `ConnectionTest`, `chatStartError`. A Rust sentence drifts from the app's words, and a typed duration drifts from the command's deadline.

A new failure adds a variant with its payload (the seconds, the code, the CLI text as `detail`) and a case in the TypeScript function; the `never` default lists the missing case. A `ChatError`'s `message` is for logs only.

### A window close goes through one guard, with a Rust fallback

Tauri hands a close to the page once one `onCloseRequested` listener exists, and every listener destroys the window unless it calls `preventDefault`. So the page registers one listener (`onWindowClose` in `features/workspace/window.ts`) and every other close step joins it as a callback; a second `getCurrentWindow().onCloseRequested` would destroy the window before the sheet can ask.

1. The listener claims the close (`window_close_claim`).
2. It races the guard (`setWindowCloseGuard`, owned by `WindowCloseSheet`) against 2 seconds (`decideWindowClose`).
3. A page too frozen to claim is closed by Rust after the same 2 seconds (`window_close.rs`).

On macOS the main window hides instead of closing, because it hosts the Auto runtime. The dock icon shows it again (`RunEvent::Reopen`), and `focusWindow` shows a hidden window before focusing it. Elsewhere the main window closes and Auto stops with it.

## Call audio presence

### Which app holds the mic is measured, not assumed

`platform/audio_process.rs` lists the Core Audio process objects: one per app that has audio, with its pid, bundle id, and whether it runs input and output. It reads on demand and never listens. It needs no permission and no entitlement; the permission in `Info.plist` belongs to the tap. Goodboy's own pid is skipped, so the recording Goodboy makes never counts as a call. A macOS without the selectors, or a read that fails, gives `Reading::Unknown`, never a panic and never an empty list that looks like "no call".

The presence service (`meeting_recorder/presence/reader.rs`) calls `read_now` once a second while the watch is on, and `examples/call_probe` calls it too; the example is dev only: `cargo` builds it for `pnpm probe:call` and the bundle never holds it. The example includes the reader file by path. The `#[allow(dead_code)]` on the module in `platform/mod.rs` stays because `Running::is_yes` and `Running::label` are used only by the probe, and the app build never calls them. The tests of `call_probe` and `synthetic_call` run in `cargo test` (`test = true` on their `[[example]]` entries in `Cargo.toml`). Which apps are identified, how each one ends a call and whether each one releases the mic on mute are claims the later units depend on, so they come from this table and from nothing else. An app that fails a check is dropped from the table, not guessed.

| App           | Bundle id (as seen) | Join to input | Mute | Leave to release | Close tab to release |
| ------------- | ------------------- | ------------- | ---- | ---------------- | -------------------- |
| Meet, Chrome  | not measured yet    |               |      |                  |                      |
| Zoom          | not measured yet    |               |      |                  |                      |
| Slack huddle  | not measured yet    |               |      |                  |                      |
| Discord voice | not measured yet    |               |      |                  |                      |

#### Run sheet

The owner runs one command and follows a voice. Nobody else joins: a solo call is enough.

Once, before the first run:

- The terminal you run the command from has Microphone permission (System Settings, Privacy and Security).
- Chrome, Zoom and Slack are signed in. Discord only if it is a daily app.
- A headset or the built in mic, and a quiet room.

The command:

```
pnpm probe:call --guided
```

It builds the probe first. The first run takes about a minute before the voice starts, and says so.

1. For each app the voice names it and says how to open it (a new meeting in Chrome for Meet, a huddle in your own direct message for Slack, a new Zoom meeting, an empty Discord voice channel). Open it alone, then press Enter. Type `s` and Enter to skip an app.
2. The voice says `join`, `mute`, `unmute`, `leave`. Press Enter the moment you click. The windows are 20 s, 20 s, 20 s and 15 s, 75 s per app.
3. After `leave` the voice moves to the next app at once. The probe keeps watching the last app for a lingering mic for 30 s, and the next app runs meanwhile because the lingering check reads one bundle family. Three apps take about 4.5 minutes, four about 6, plus the time you take to open each app.
4. The probe prints the verdict and then two paths in `.call-probe/` at the repo root (git ignored, `--out <folder>` changes it): a CSV with one row per second per process plus the typed cues, and a `.md` with the verdict. Paste the `verdict` path, the agent reads that file and the CSV next to it.

`--apps meet,slack,zoom,discord` picks the apps and their order, and an unknown name stops the run and lists the valid ones. Plain `pnpm probe:call` still takes typed marks (`<app> join`, `mute`, `unmute`, `leave`, `close`) for any other app, and prints the same two paths.

Each app is matched to its own process by bundle id family (Chrome `com.google.Chrome`, Slack `com.tinyspeck.slackmacgap`, Zoom `us.zoom.xos`, Discord `com.hnc.Discord`, helpers included), so another app that takes the mic after `join` is never credited to it. If an id is wrong the row reads `no input seen` and the column `other input after join` names what rose instead; run again with `--bundle <app>=<bundle id prefix>`. A typed app with no family is measured on the first input that rose within 20 s of `join`, and a row where a second app also rose reads `(ambiguous)` with offer, follow mute and auto end all `no`.

An app you skip, or one that never took the mic, is promised nothing: the verdict reads `not measured` with offer, follow mute and auto end all `no`. For a measured app the verdict says `yes` only when the numbers allow it:

- Offer: the app took the mic after `join`.
- Follow mute: the mic was released after `mute`.
- Auto end: the mic was released within 15 s of `leave`, no mic lingered 15 s after it, and output was on for at least 9 of every 10 muted seconds. A solo call has a silent remote side, so output idle there means a muted listener looks like a left call.

Times have a resolution of one second, plus up to a second between the click and the Enter. A bundle id that is only a helper (for example `.helper.Renderer`) is the id to match by prefix, and a bare `pid:` row has no bundle id.

#### What the agent measured with no human

`cargo run --example synthetic_call` is dev only. It starts two copies of itself, one bare and one inside a throwaway app folder with the mock bundle id `com.northwind.synthetic-call`. Each opens the default input and plays a quiet 440 Hz tone, and the check reads the list while it flips them. It needs the same Microphone permission as the probe, and it plays for about 20 seconds.

Two runs on one Mac (Darwin 27.2.0), 13 checks and 0 failed each time:

| Check                                            | Run 1               | Run 2               |
| ------------------------------------------------ | ------------------- | ------------------- |
| One read of the process list                     | 26 ms               | 25 ms               |
| Input flag turns on after start                  | 27 ms               | 28 ms               |
| Output flag turns on after start                 | 25 ms               | 25 ms               |
| Input flag turns off after stop, output stays on | 22 ms               | 22 ms               |
| Row disappears after a clean exit                | 29 ms               | 33 ms               |
| Row disappears after a kill                      | 28 ms               | 31 ms               |
| `afplay` seen with output, with input            | 108 of 111 reads, 0 | 118 of 121 reads, 0 |

The flip times are one read of the list, so a flag flips faster than the probe can see. The same run proves four more things:

- Goodboy's own pid is listed without the skip and absent with it.
- Two apps at once are two rows, and stopping one input leaves the other.
- A bare binary has no bundle id and a bundled copy shows the id of its `Info.plist`.
- A music player is never an input.

A process that has opened Core Audio but runs no stream is listed with both flags off, so the list is not a call list. Match on the flags.

#### Chrome as the verdict brackets it

`scripts/call-probe-chrome.sh` brackets how Meet can mute, with the real mic and `--use-fake-ui-for-media-stream`, never the fake device flag, which would bypass Core Audio input and make the flags lie. It starts Chrome headless with a throwaway profile and the debug port, and a mic page mutes three ways: `track.enabled = false`, `track.stop()`, and closing the tab through the debug port. A second session plays a tone in one tab while a second tab takes the mic, to answer the dictation false offer. It builds the probe and waits for its first line before Chrome starts, prints the summary tables and the two paths in `.call-probe/`, and prints a page error (a denied mic, for example) when the page reports one.

Not run yet, so there is no number. Run `bash scripts/call-probe-chrome.sh` once, about 3 minutes, with Chrome installed and Microphone permission on the terminal.
