# Traps in Rust commands and the phone bridge

> **Read this when** you change a Rust command, the phone bridge, the credential
> store, how a file is replaced, closing or quitting the app, or a script for
> Mail. **Not for** provider CLIs ([providers.md](providers.md)) or git reads
> ([git.md](git.md)).

## Phone bridge

### The bridge socket wire

- Server to client opcodes are the low ones (`OP_*` in `bridge/server.rs`, and
  `OP_REFUSED`, the handshake refusal); the three client reads are `OP_PONG`,
  `OP_SUBSCRIBE` and `OP_RESNAPSHOT`. Neither group may resolve to an action.
- Every other opcode from the phone decodes through `MobileAction::from_opcode`,
  a closed set in `bridge/commands.rs`. `commandExecutor.ts` switches on the
  action strings: change both together.
- A read only action (`queryProviders`, `queryTranscript` and the like) answers
  `OP_QUERY_RESULT` with a `data` field; every write answers an ACK. A command
  the frontend does not acknowledge in time is reported to the phone as failed.
- The phone may send a correlation id, else the bridge mints one. It is the only
  phone-controlled field read there.

### The Noise XK handshake order

msg1 carries the version 2 hello (the token only on an enrollment), msg2
answers, msg3 reveals the phone's static key. The desktop reads the hello before
msg2 but decides only after msg3, because a refusal travels encrypted and the
phone needs the keys to read it. An enrollment adds the phone to the list; a
re-dial needs it there.

A stop trips one shared signal and every live connection leaves at once, so
check it before entering the live loop as well as inside it. Disconnecting one
phone does not trip it: that connection ends at its next ping.

### Goodboy must be open

The phone reads what the main window publishes, never the database: the bridge
keeps the last projection per key and has no other source. When the window
reloads or closes, nothing arrives for 10 seconds and the phone is told
`isOpen: false`. The next window starts a new epoch and the bridge drops the old
keys.

A new projection kind needs the contract type, the struct in
`bridge/publish_schema.rs` and its builder, together. The Rust tests read the
golden files in `features/companion/projections/fixtures/`, so a field the
schema lacks fails there instead of vanishing on the wire. `decisions.json`
holds one decision of every kind: a new kind or a new optional field goes in it
too. A frame is capped at 65535 bytes, so a projection is capped at 56,000 and
lists are cut before it.

### The pairing identity is owner-only

`bridge/identity.rs` holds the desktop's long-term Noise private key, written
with owner-only permissions. Forgetting devices empties the phone list, and a
phone then needs a fresh QR that only the desktop shows. A pairing token is
single-use, burned on its first match.

## Commands and files

### Credentials resolve in three tiers

`integration_credentials.rs` tries the project override, then the workspace
binding, then a credential no binding claims. Only the credential's own id
reaches the keychain. A bound credential with no secret is an error, never a
reason to try another; only the unbound tier may skip one it cannot read.

The per-scope configuration stays on the binding, or a shared credential would
overwrite another scope's. The boot adoption is safe to rerun: it moves keys and
never rewrites a secret. A credential no binding claims and no keychain entry
backs is deleted by row, row before secret, so the foreign key refuses while a
binding still names it.

### A deleted workflow stays on its session

`workflows_for_session` adds to `workflow_list` the soft-deleted presets that
`session_workflows` still names, so the session that started one keeps seeing
it. `origin` is `library`, `custom` or `orchestrated`, absent on older rows. The
set of workspaces with an unviewed terminal turn lets the sidebar pulse the dot
of a workspace whose tasks are not loaded.

### A shared file is replaced, never rewritten

`util::write_atomic` writes a synced temporary file next to the target and
renames it over, removing it on failure. Use it for every file a second reader
can open during the write: an export, the zsh startup files, the folder version
index, and the Cursor Max Mode config two Cursor turns share. A plain
`fs::write` truncates first, so the reader sees an empty or half file.

### A file goes in place of another through one function

On Windows an antivirus or the search index can hold a file for a moment, and a
plain rename then fails. `proc::rename::replace` tries again for under a second,
and a test in `proc/rename.rs` refuses a direct `fs::rename` elsewhere. Whole
folders wait on their own (`worktree/remove.rs`, `history/reservation.rs`).

### A secret name reads the same in Rust and in TypeScript

`is_secret_name` (`folder_git/secret_names.rs`) and `isSecretPath`
(`packages/core`) are two lists, both tested against `secret-name.fixture.json`.
Case never counts. A name goes in both lists and in the fixture. Names that only
may hold a secret (`secrets.yaml`, `prod.env`) are the second list of the same
Rust file, `is_likely_secret_name`: a page never gets one, and a commit leaves
one out until the person ticks it. A line for `.gitignore` is written in small
letters and as the file spells it, because git can tell case apart.

### A Rust test has a data folder of its own

`app_paths::data_dir` answers a temporary folder in a test build, so no test
writes in the folder of the person who runs it.

### Mail answers two kinds of questions

Mail reads `id`, `date received` and `message size` from its index, so a script
may ask them of `every message`: a mailbox of ten thousand mails answers in
under a second. Everything else (`message id`, `source`, `all headers`,
`reply to`, `mail attachments`, `content`) comes from the mail itself, and Mail
fetches a missing one from the server on the thread that draws its window, so
ask it only of one mail named by its id. A time limit ends our wait and not the
work of Mail: after one, `mac_run` sends nothing until Mail answers
`alive.applescript`.

### `Instant` stands still while a Mac sleeps

`std::time::Instant` doesn't count the time a Mac spends asleep, so a list kept
"for two minutes" is still young after a night. A cache that must not outlive a
sleep also compares the wall clock, as `Kept::is_recent` in `mail/mac/kept.rs`
does, and trusts `Instant` when the clock was set back. A connection opened
before the sleep can be dead with no error: open it again after a wake.

### An Objective-C exception ends the app

A thrown `NSException` is not a Rust panic: no `catch_unwind` and no task join
stops it, and the process aborts. A contact throws when you read a property that
was not in `keysToFetch`, `imageDataAvailable` included. Read only the keys you
fetched, and wrap a read of Contacts in `none_when_thrown`
(`platform/contacts.rs`).

### Rust returns a kind and its numbers, never a sentence

`AuthState.reason` (`AuthReason`), the connection test (`ConnectionOutcome`) and
the chat refusal (`not_read_only`) reach the screen through one TypeScript
function each: `authReasonSentence`, `outcomeSentenceOf` in `ConnectionTest`,
`chatStartError`. A Rust sentence drifts from the app's words, and a typed
duration drifts from the command's deadline.

A new failure adds a variant with its payload (the seconds, the code, the CLI
text as `detail`) and a case in the TypeScript function; the `never` default
lists the missing case. A `ChatError`'s `message` is for logs only.

### A window close goes through one guard, with a Rust fallback

Tauri hands a close to the page once one `onCloseRequested` listener exists, and
every listener destroys the window unless it calls `preventDefault`. So the page
registers one listener (`onWindowClose` in `features/workspace/window.ts`) and
every other close step joins it as a callback; a second
`getCurrentWindow().onCloseRequested` would destroy the window before the sheet
can ask.

1. The listener claims the close (`window_close_claim`).
2. It races the guard (`setWindowCloseGuard`, owned by `WindowCloseSheet`)
   against 2 seconds (`decideWindowClose`).
3. A page too frozen to claim is closed by Rust after the same 2 seconds
   (`window_close.rs`).

On macOS the main window hides instead of closing, so the Leads and agents of
its workspace go on. The dock icon shows it again (`RunEvent::Reopen`), and
`focusWindow` shows a hidden window before focusing it. Elsewhere the main
window closes and only its own Leads stop: another window keeps running the
Leads of the workspace it shows.

### Quit asks from Rust, and a frozen page never holds it

The native Quit item ends the process with no question, so the menu bar has its
own row (`Row::Quit`) and `app_quit.rs` decides:

1. Rust counts the live turns of the process, so agents of every window count
   (`LiveTurns::count`). None: it exits.
2. It emits `goodboy://quit-ask` with the id of this ask to the window in front,
   or shows the main one first. The page answers with `app_quit_claim` and the
   same id before it draws `AppQuitSheet`. An answer with an older id, or from
   another window, does not count. No answer in 2 seconds: it exits.
3. `app_quit_confirm` emits `goodboy://quit-stop`. Each window stops its agents
   as stopped by you and calls `app_quit_stopped` only when none is left. Rust
   exits when all did, or after 5 seconds.

A second ⌘Q asks again with a new 2 seconds, so a page that froze under the
question is left too. Quit from the Dock, a log out and a shutdown come as
`terminate:` and an update as a relaunch: none passes this row, and
`drain_child_processes` handles them as before.
