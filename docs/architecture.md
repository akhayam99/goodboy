# Architecture

> **Read this when** you change what runs behind the app: boot, processes, the
> environment agents start with, git, the database, or the files on disk. It
> says which page to open. **Not for** where new code goes, see
> [file-system.md](file-system.md), or a behavior that looks like a bug, see
> [traps.md](traps.md).

Goodboy has four pieces that work together.

- The **desktop shell**, in Rust with Tauri, talks to the operating system:
  processes, files, git, windows.
- The **frontend**, in React, draws every screen and holds the state.
- The **local database**, in SQLite, holds everything the app remembers.
- The **provider CLIs**, such as Claude, Codex and Cursor, run the agents as
  separate processes.

A task moves through them like this. A person hands it over in the frontend.
The shell starts a provider CLI in the right folder with the right environment.
The provider sends its work back as it goes, and every step is saved in SQLite.
The frontend reads it from there to show it, and the next agent reads it to
pick up where the last one stopped.

## What always holds

- No command on the boot path blocks the thread that draws the window, and boot
  starts no provider process.
- Every process is started and stopped through `src-tauri/src/proc`, with a tag
  that lets the app end everything it started.
- Each table has one writer. The default is `packages/db`.
- A shipped migration is never edited and a version is never reused.
- Text a stranger wrote reaches a prompt only through `untrustedBlock`.
- Everything the app saves for itself lives in `~/.goodboy`, an owner-only
  folder.

## Pages

Open the one whose "when" matches, not the whole folder.

Startup and the window:

- [boot.md](architecture/boot.md): you add work at launch, or the first paint
  got slower.
- [commands.md](architecture/commands.md): a Tauri command has to be a plain
  `fn` or an `async fn`.
- [frontend.md](architecture/frontend.md): a hidden page, a render error, the
  code highlighter.
- [logging.md](architecture/logging.md): you write a log line, or look for the
  log.

Processes:

- [environment.md](architecture/environment.md): a process misses a variable or
  a `PATH`, or must not see a secret.
- [processes.md](architecture/processes.md): you start, stop or wait for a
  process, or something outlives the app.
- [terminal-output.md](architecture/terminal-output.md): terminal bytes, their
  replay, the record of a script run.
- [monitor.md](architecture/monitor.md): the disk, memory and port readings,
  and stopping a process from there.
- [monitor-panel.md](architecture/monitor-panel.md): what the Monitoring panel
  lists, and how it knows which branch a process belongs to.

Git and files:

- [git.md](architecture/git.md): Rust runs git, reads a status or a diff, or
  talks to a remote.
- [rust-modules.md](architecture/rust-modules.md): you add a file to the
  worktree, history or config export module, or name a folder a tool rebuilds.
- [file-access.md](architecture/file-access.md): a command takes a path, or
  deletes a folder.
- [data-layout.md](architecture/data-layout.md): you write a file under
  `~/.goodboy`, or a saved version of a plain folder.
- [project-move.md](architecture/project-move.md): a stored path, and a project
  folder that moved on disk.
- [mounts.md](mounts.md): the folder, branch or worktree a session works in.

Data:

- [table-owners.md](architecture/table-owners.md): you add a table, or a write
  to one.
- [migrations.md](architecture/migrations.md): how migrations run, the copy
  before one, a database from a newer build, a wipe. To write one, start from
  [recipes/migration.md](recipes/migration.md).
- [auto-tree-registry.md](architecture/auto-tree-registry.md): the saved state
  of a Lead and its agents.
- [backup.md](architecture/backup.md): what a backup holds, and what an import
  changes.

Work on screen:

- [session-start.md](architecture/session-start.md): the start form, what Start
  sends, the limit, level, model or workflow a run begins with.
- [agents.md](architecture/agents.md): the workspace chat and its queue, where
  typed text is kept, files and images in a message, a message on a waiting plan.
- [board.md](architecture/board.md): the lanes of the Board, a card, the first
  paint, the merge train, Home, and what counts as needs you.
- [workspace-page.md](architecture/workspace-page.md): a tab, a card or a rule of
  the Workspace page, or the list of projects behind it.

People, calls and voice:

- [calendar-sources.md](architecture/calendar-sources.md): where calendar
  events come from.
- [meeting-recorder.md](architecture/meeting-recorder.md): a recording and
  its transcript, call presence, what ends one, the speech engine, speakers, the
  call probe.
- [voice-commands.md](architecture/voice-commands.md): what Fido can do, and
  how a spoken plan runs.
- [team-rows.md](architecture/team-rows.md): who waits for the person in Slack.
- [team-reader.md](architecture/team-reader.md): how Slack is read, and how
  fast.
- [team-threads.md](architecture/team-threads.md): what Team does with a thread:
  questions, the look for a bug, drafts, tasks.

Text from outside:

- [untrusted-text.md](architecture/untrusted-text.md): text a stranger wrote
  goes in a prompt, a renderer, a table or a fetch.
- [artifact-frames.md](architecture/artifact-frames.md): a wireframe or a
  report drawn in a frame.

Next to this folder: [event-bus.md](event-bus.md) for an event between windows
or from Rust, [providers.md](providers.md) for how a provider and a model are
picked, and [query-bridge.md](query-bridge.md) for what an agent can ask the
app from its terminal.
