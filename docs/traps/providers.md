# Traps in provider CLIs and processes

> **Read this when** you change how Goodboy starts, signs in, reads or stops a
> provider CLI, a terminal on Windows, the MCP or Figma tools of a turn, a side
> job, or what a turn leaves running. **Not for** how a turn works
> ([turns.md](../turns.md)) or adding a provider
> ([add-a-provider.md](../recipes/add-a-provider.md)).

## Spawning a CLI

### Copilot gets no classic token

A Copilot run gets `GH_TOKEN` or `GITHUB_TOKEN` only when it is fine-grained
(`github_pat_`). The CLI reads those variables before its saved sign-in and
refuses classic tokens, so the Git host token Goodboy sets, or one from the
shell, would break every turn or replace the Copilot sign-in. The agent's own
shell then has no Git host token.

`strip_tokens_copilot_refuses` runs after `apply_git_host_access`; before it,
the stored token would be set over the stripped one.

### On Windows the extensionless npm shim is never spawned

An npm global folder holds `codex` (a sh script), `codex.cmd` and `codex.ps1`. A
lookup that tries the bare name first, as portable-pty and a plain `is_file`
check do, picks the sh script and the Windows process start fails with
error 193. `path_env::program_search::resolve` tries `PATHEXT` first and takes a
bare file only when `GetBinaryTypeW` says it is a native binary. Directories
never match.

### On Windows a batch file never takes user text

Windows runs a `.cmd` or `.bat` through `cmd.exe`, where `%`, `&` and line
breaks in an argument are live. Prompts go over stdin. An npm shim is unwrapped
to `node.exe <script>`, so its arguments never meet cmd. For any other batch
file std builds the `cmd.exe` line, and `path_env::refuse_risky_batch_call`
refuses an argument with `%`, CR or LF before the spawn. A terminal spawn
refuses a batch file outright: portable-pty quotes for the C runtime, not for
cmd.

### On Windows portable-pty needs a resolved program, a PATH and a checked folder

portable-pty 0.9 on Windows walks `PATH` itself (bare name first), rebuilds the
environment from the registry unless `PATH` is set on the `CommandBuilder`, and
starts in `%USERPROFILE%` without an error when the folder is missing. Start
every terminal through `proc::pty::start`, which fixes all three first.

### On Windows a pty's output never ends while its console is open

The ConPTY output pipe stays open after the child exits, until the pseudo
console closes, and closing it blocks until the output is drained on builds
before Windows 11 24H2. Wait on the process handle for the exit, close the
console from another thread while the reader keeps reading, and never drop the
master on the reader thread. `pty::attach` does all three; a new pty caller goes
through it.

### On Windows a pty child spawned without a job keeps its children alive

portable-pty kills only the root process. A pty child that `proc::pty::start`
did not start has no job, so its node or git grandchildren outlive a stop and a
crash of the app.

### On Windows a pty nobody answers stalls on the cursor query

portable-pty 0.9 opens ConPTY with inherit cursor, so the console asks `ESC[6n`
and waits about 3 seconds (or hangs on older builds) for a reply. xterm.js
answers it for the terminal and the provider login; a pty whose output no
terminal view reads passes `CursorReply::FromApp` to `pty::attach`. Never pass
`FromApp` to a pty a view also answers: the second reply lands in the shell as
typed text.

### On Windows the first process of a run can still be running when its pipe closes

A program can close its output and work on. Wait for the leader first, then
sweep its tree. `Tree::sweep` asks for an `Ended`, so the other order doesn't
compile.

### On Windows `$?` after `| Out-Null` is the pipe's, not the command's

`npm ping | Out-Null` leaves `$?` true even when npm failed. Read
`$LASTEXITCODE` after a piped native command. A command PowerShell cannot find
leaves `$LASTEXITCODE` untouched, so the npm install script checks
`Get-Command npm` first.

### On Windows a saved credential holds 2560 bytes

Credential Manager refuses a larger blob, and keyring stores a password as
UTF-16, two bytes per unit. `secrets::set` splits a larger value into numbered
entries; reach Credential Manager only through `secrets`.

### `creation_flags` replaces, it does not add

On Windows `CommandExt::creation_flags` overwrites the flags set before it.
`proc/program.rs` sets `CREATE_NO_WINDOW` and `proc/tree/windows.rs` sets it
again together with the suspended start. A flag another step needs is combined
there, not set in a second call.

### A spawned Claude never thinks it is nested

`aux_spawn.rs` strips the variables that mark a run inside another Claude Code
or Agent SDK session. Passed on, they make the claude CLI refuse with a
nested-session error or fail its sign-in.

### A turn drains stderr on its own thread

`turn.rs` reads stderr beside stdout. Reading it after stdout ended deadlocked:
a CLI that writes more than the pipe buffer (about 64 KiB) to stderr blocks and
stops producing stdout.

### The query socket sits in its own folder

The socket is in `~/.goodboy/query/`, not `~/.goodboy`, because Codex and Claude
turns get its folder as a writable `--add-dir`. Beside the database, that would
expose `data.db`, `file-versions/` and `history-copies/`. `turn.rs` has a test
that fails when a provider's `--add-dir` contains those paths.

This matters only where `--add-dir` confines: Codex in `workspace-write` and
Claude outside `bypassPermissions`. Claude in `bypassPermissions` (the default),
Cursor, OpenCode and Antigravity have no OS sandbox.

### On Windows the query pipe needs its own DACL and is never probed

A named pipe created without security attributes gets a default DACL that lets
Everyone and the anonymous account read it, so the pipe in
`proc/windows_pipe.rs` carries a protected DACL for the current user's SID only;
a test opens it with an anonymous token and expects access denied. Do not check
that the pipe exists with `Path::exists` or any other file call: opening the
name takes a pipe instance, so `serving` on Windows reads only the listener
flag.

### On Windows the call is one word on the PATH

`"$GOODBOY_BIN" query` only expands in bash, and a path with a space needs a
different spelling in each shell. So on Windows every prompt and rule says
`goodboy query`, from `queryCallOf` in `packages/core/src/query-call/`. Never
write the call by hand, and never pick it by provider: one CLI can use two
shells in the same turn. The program is `bin\goodboy.exe` and not the app:
PowerShell and cmd do not wait for a windowed program, so its answer and its
exit code would be lost.

### Codex needs the own git folder of a linked worktree, not only the common one

A session worktree keeps its index, `HEAD` and `rebase-merge` in
`<repo>/.git/worktrees/<name>`. With only `<repo>/.git` as an `--add-dir` root,
Codex in `workspace-write` fails a commit on `index.lock` and a rebase on
`rebase-merge` ("Operation not permitted"); adding the per-worktree folder fixes
both.

`buildTurnWritableRoots` takes `worktreeGitDirs` from `worktree_git_dir` for
every writable mount, and keeps the common folder for refs and objects. A new
place that hands a writer its roots calls `resolveTurnWritableRoots`.

### A read-only Cursor run takes the trust flag, never the force flag

`cursor-agent` 2026.10.22 and later ends a headless turn with "Workspace Trust
Required" unless it gets `--force` or `--trust`. `workspace_trust_args` adds
`--trust` after the probe, like `partial_output_args`, so `turn_args` and
`side_job_args` stay pure. A fake Cursor CLI lists `--trust` in its `--help`,
and a new Cursor spawn site calls it with its working folder: the flag is
withheld while the repository's agent config is not trusted. Never replace
`--trust` with `--force` on a read-only job: `--force` grants shell and write
rights.

### A Cursor MCP call needs an allow rule, not a force flag

A headless Cursor run denies every MCP tool call that has no `Mcp(server:tool)`
allow rule, and the call looks like a sign-in problem. The rules live in the
per-run config of `cursor_config.rs` (`MCP_READ_ALLOWLIST`, read tools only). A
new server or tool goes into that table with its test, never behind `--force`. A
Full access turn passes `--force`, which allows every MCP tool the user ever
granted, so its config also denies `Mcp(*:*)` (a deny is checked before
`--force` and beats every allow). Never add a read tool to a Full access run. A
repository's `.cursor/cli.json` with a `permissions` key replaces our allow and
deny arrays, so such a run, like a Full access one, gets the seeded sign-ins
withdrawn first (`Carry::begin`). Seeding writes `goodboy-mcp-origin.json`: it
is how a withdrawal tells a copied entry from one the user made. Never seed, or
leave seeded, for a run the rules cannot gate.

### A Claude deny beats an allow, so MCP is cut by config and by name

No deny pattern can mean "every MCP tool except these", and a user allow rule
such as `mcp__github` would reach a read-only role if the blanket deny went
away. `turn_args` therefore loads only a generated config
(`--strict-mcp-config`) and denies each Figma write tool by name. A new Figma
tool goes into `tools` or `write_tools` of `mcp_read_allowlist.rs` the day Figma
lists it: an unlisted tool is in the config but neither allowed nor denied, and
in Full access it would run. Never add a wildcard allow, and never copy
`headers` or `env` into the config. A Figma that Claude Code knows only as a
plugin or a claude.ai connector is not in `.claude.json`, so the strict config
used to drop it and every agent read nothing. The plugin is read from
`installed_plugins.json` (`plugin_servers_of`) and goes in under
`plugin:figma:figma`, whose tools Claude names `mcp__plugin_figma_figma__*`.

### The Figma link is a context slot row that is not a slot key

`figma_frame` lives in `context_slots` next to the five `SLOT_KEYS`, and so does
`standing`, the line for the person
([context-updates.md](../turns/context-updates.md#the-line-for-the-person)).
`budgetedSlotsOf` and the drawer read by key, so they never show it. Write it
only with `setSessionFigmaFrame`: `upsertSessionSlot` would add history rows
that the Context tab counts.

### Goodboy's own Figma read is a hidden browser tab, not an API

When `figma_reach` is false, `readFigmaFrame` opens the frame in a hidden tab of
the workspace profile and reads `browser_page_text` and
`browser_element_snapshot`. It calls no Figma API and holds no token, so a
sign-in only lives in the browser profile and never in Goodboy. Three things to
keep. The page strings that tell a login or a closed file (`figmaPageStateOf`)
are read from the page, so a Figma redesign makes a read time out as a network
failure until they are updated. A hidden webview can give an empty picture, so a
read keeps the text when the picture is missing. A failed read stays in
`figmaReads` until the user reads again: a turn never retries it, or each Lead
and child turn would reopen the tab.

### A denied Cursor MCP call is not a sign-in failure

Cursor words a denial as `User rejected MCP: <server>-<tool>` although nobody
saw a prompt, so Goodboy shows its own wording. Both end a tool call with a
refusal, and a lead that guesses says "needs auth" for a denial. `mcpFailureOf`
(`packages/core/src/providers/cursor`) tells them apart and `mcp login` only
works for a key in the Cursor `mcp.json`, never for a marketplace `plugin-` key.

### Cursor MCP sign-in lives in a folder named after the working directory

`cursor-agent` stores it in `<data dir>/projects/<slug>/mcp-auth.json`. The slug
is the real path (symlinks resolved) with every character outside `a-z A-Z 0-9`
turned into a dash, runs collapsed and the ends trimmed. When the joined path
passes 91 characters it is cut to 83 and gets `-` plus the first 7 hex
characters of the SHA-256 of the full path (`project_dir_of` in
`cursor_mcp_auth.rs`). A new worktree is a new slug, so `seed` copies the
repository's entries before each spawn. The `goodboy-mcp-seed.json` next to the
file holds a fingerprint per entry, never a token, to tell a rotated worktree
entry from a stale one. An entry with no fingerprint is unknown, not changed:
the newer file wins and no baseline is recorded until the two sides agree.
`sync_back` never recreates an entry the user deleted from the repository while
the worktree entry still matches its seed.

### A Claude allow rule names a path, never a variable

Claude refuses a Bash command holding a variable, even an allowed one ("A
variable in this command can't be checked before it runs"), so a rule names an
absolute path, never `$GOODBOY_BIN`. Test a confinement with a command that
writes: Claude allows `ls` without a rule.

### A side job resolves a custom provider like a turn

A summary, a title or a plan on a model of a provider the user added needs the
same endpoint and key as a turn. `runAuxOneShot` reads `customRunOf`, the one
resolver a turn uses too, and sends `customRun` to Rust. A side job started any
other way runs opencode with no config, and the model is unknown to it.

### A stored provider id the app does not know reads as a generic agent

`providerIdOf` maps an id outside `PROVIDER_IDS` to `acp`, so a chat or an
answer written by a newer build is still listed, not dropped. Use it for a
column that holds a provider id. The `chats` table keeps any provider id since
m253; whether a chat may run on it is `CHAT_PROVIDER_IDS`.

## Sign-in and usage

### The sign-in CLIs speak through their exit code

`claude auth status` and `codex login status` exit 1 when signed out, with a
good answer on stdout. `cursor-agent status` can say "Logged in (unable to fetch
user details)" while every run fails "Authentication required". Reading a
non-zero exit as unknown, unknown as signed out, or a local token as a server
account each made providers flap.

`probeOutcomeOf` and `providerHealth.ts` keep them apart. Do not collapse them
into one connected flag:

- a probe with no answer never changes the standing;
- a lost sign-in needs two answers 10 seconds apart;
- only a refused run or a `verified` answer speaks for the server.

### A CLI may read an unknown subcommand as a prompt

Claude Code before 2.1.41 sends `claude auth status` to the model as a message,
so every probe spent a subscription request and the provider sat at cannot
check. Never add an argument to a check or login command without the version
that ships it.

`claude_version::has_auth_subcommand` gates the status check and
`lifecycle_refusal` gates login and logout. The fake claude records every call,
so `claude_auth_never_sends_a_prompt_to_an_old_cli` catches a slip.

### Auth checks run off the main IPC thread

The auth check is async and does its process work on a blocking thread. Four
parallel refreshes on the main thread freeze every other IPC call.

### A lifecycle exit ships the truth

`provider_lifecycle_run` re-detects the binary and re-checks auth when the pty
ends, on a non-zero exit too, and sends both with the exit code in
`provider-lifecycle-exit`. A half install or a partial logout still changes the
disk, so the UI never guesses. Cancel and shutdown stop the whole pty session,
not the leader alone.

### The context bar reads the last assistant message

Claude and Cursor put the turn's billing totals on the final `result`; the live
context size is the last `assistant` message's usage. A turn with tool calls
sends several, so the first one or the totals drift further as the turn goes on.
`parseAnthropicEnvelopeLine` keeps the last one and attaches it to the result
event.

### Partial output writes a text twice if the whole line is not dropped

With `--include-partial-messages` (Claude) a text arrives as `text_delta` events
and again as the whole `assistant` line; Cursor's `--stream-partial-output` does
the same with timestamped lines and an untimestamped one. `takeStreamedBlock`
drops the whole block only when `ctx.streamedText` still holds it, so a CLI that
changes the final text (trimming, another join) shows it twice.
`ctx.streamedText` resets on `message_start` and `result`, never between a delta
and its line.

`partial_output_args` adds the flag after the probe, so `turn_args` tests stay
pure and a fake CLI lists it in its `--help`. `queueTurnEventInsert` merges
stored deltas by agent and run and writes the held text before that agent's next
event; a path that writes `turn_events` without it reorders text.

### A Cursor chat flushes its text before a tool call with a call id

Before a tool call Cursor writes the whole message so far as a timestamped line
that also carries `model_call_id`. It is not a delta, so the shared parser would
keep it next to the deltas it repeats and the reply would show its text twice.
`anthropic-envelope-parser.ts` counts a line as a delta only when it has a
timestamp and no `model_call_id`.

### A Cursor run rewrites its config and reads a prompt after `-p` as a flag

The CLI rewrites `cli-config.json` in `CURSOR_CONFIG_DIR` with its own defaults
and an identity block, and keeps `permissions`, so the chat folder is written
again before every turn. `-p` is a switch and the prompt is positional: the
question goes after `--`, and `needs_workspace_trust` stops reading flags at it,
or a question of `--trust` or `--force` would count as a flag.

## Stopping processes

### The reap walks the tree, not only the group

A CLI's Bash tool runs each command as its own session leader (measured under a
Goodboy turn), so signalling the CLI's group misses an agent's dev servers and
watchers. `proc/reap.rs` also walks the tree and matches the `GOODBOY_SPAWN_ID`
tag. A child that clears its environment escapes the tag and is covered by the
tree only while its parent lives. Do not shrink the reap to `killpg`.

### macOS hides the tag of Apple-signed binaries

System Integrity Protection hides the environment of `sh`, `bash` and `sleep`
from `ps -E` and `KERN_PROCARGS2`, so the tag finds only third-party programs
(node, bun, vite, the CLIs), not those Apple binaries. They are covered by the
tree and the group while the run lives, and the end-of-turn reap signals the
leader's whole group, so a restricted child in the group dies there.

A restricted child that left the group (its own session) and whose parent is
gone is found by nothing: a known limit, not a bug for a broader match. A reap
test with `sleep` as the straggler fails on macOS, so the tests use the test
executable as the child.

### A pid is checked again before every signal

A pid from an earlier read may now belong to a stranger. `reap.rs` compares the
kernel start time and the tag right before each TERM and KILL; `kill(pid, 0)` is
not that check. A zombie has no readable identity on macOS, so a zombie leader
stays in the table and is never signalled.

### The reap waits with `WNOWAIT` first

The reap waits for the leader with `waitid(WNOWAIT)`, then calls `child.wait()`.
`wait()` first frees the pid, the tree is lost and the leader can no longer be
proven ours, so processes outlive the turn again.

### A quiet side job is not stuck

The Claude CLI answers once, at the end, so the idle cap watches the CPU of the
whole tree as well as the pipes. Do not turn it back into a wall clock.

### The reap stops an agent's daemons too

A tagged daemon the agent started on purpose (a file watcher of the version
control tool, an ssh control master) is stopped too and restarts on demand. That
is intended.
