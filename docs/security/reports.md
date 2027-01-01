# Bug reports, crash records and local logs

> **Read this when** you change what a bug report carries, the filter it goes
> through, the crash record, or a log written on disk. **Not for** the words a
> person reads about them ([SECURITY.md](../../SECURITY.md#bug-reports)) or how
> to write a log line ([logging.md](../architecture/logging.md)).

A new kind of report text goes through the filter, never around it.

## The filter

- `shared/utils/redactReport.ts` is the filter, and `redactPaths/` beside it
  reads the folders.
- Its secret vocabulary lives twice: `redactSecrets.ts` in TypeScript and
  `util/redact.rs` in Rust, which also masks the process monitor's arguments,
  git errors and the terminal scrollback saved at quit (`save` in
  `terminal_scrollback.rs`).
- Both are tested against one corpus,
  `apps/desktop/src-tauri/src/util/redact_corpus.json`. A new token shape is
  added to both vocabularies and to the corpus. No sample in it is a whole key:
  the `mark` splits each one and both readers take it out.

## The report

- `features/bug-report/reportBody.ts` is the one body builder. Every report,
  from the sheet, a notification, the crash screen or a startup error, is built
  there from its parts, and the preview shows that same text.
- The notification, error and stack parts pass through `redactReport` with the
  names of your workspaces, projects and repositories. The line and the detail
  pass through `redactSecrets`. `trimStack` keeps only Goodboy's own frames.
- `features/bug-report/reportContext/` builds the context. Adding a field to
  `ReportContext` means adding its label and its redaction test, or the build
  fails.
- The system line comes from the `app_platform` command, which reads the compile
  target and `sw_vers` on macOS, `uname -r` on Linux or the version the Windows
  kernel gives. The build id comes from `GOODBOY_BUILD_SHA`, set by the release
  workflow.
- `reportDestination.ts` runs the three `gh` calls (`issue create`,
  `issue comment`, `search issues`) against `akhayam99/goodboy` only. The
  fallback link has no template and no labels. Only submitting the form files
  the public issue; closing the tab files nothing.

## The crash record

`last_crash.rs` owns `~/.goodboy/last-crash.json`.

- `last_crash_write` accepts only the window sources, caps the message at 1,000
  characters, the stack at 4,000 and the screen at 120, and keeps at most 10
  action names made of letters, digits, dots, dashes and underscores.
- It never overwrites an unshown record, except that a panic replaces an unshown
  error. The panic hook writes the `rust` record itself.
- `last_crash_claim` hands a record out once and marks it shown, so a second
  window never repeats the toast. `last_crash_delete` removes it.
- `shared/utils/actionRing.ts` is the ring behind the action names. It takes
  only a `ShortcutId` from the dispatcher or a screen label from `screenLabel`,
  both fixed vocabularies, and drops anything that is not a short dotted name.
- `installCrashCapture` in `features/bug-report/crashReport.ts` filters the
  window record with `redactReport` and `trimStack` before the write.

## Local logs

Neither file is ever sent, and the bug report reads neither.

- **The launch log**, `~/.goodboy/boot-breadcrumbs.log`: one line per launch,
  with a timestamp, a launch id (launch time plus process id), the startup
  phase, and an outcome word, a duration in milliseconds, or both. A `marks`
  line carries only named millisecond counts, one per launch mark from a fixed
  list. Phase and detail must match a fixed list of allowed values before the
  line is written, so no argument, environment value, path, response body or
  credential can end up in the file. Only the owner can read it (`0600`) on
  macOS and Linux. Past 64 KiB it moves to `boot-breadcrumbs.log.1`, and at most
  two files are kept.
- **The app log**, `goodboy.log` in the system log folder: a fixed label and a
  short reason. Credentials inside URLs are hidden, and no prompt, reply, file
  content or token is logged. Its place, size and rules are in
  [logging.md](../architecture/logging.md).
