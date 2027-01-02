# Calling the bridge

> **Read this when** you need the spelling of a `goodboy query` call, its
> environment, its scope flags, an error code, or who may read and press in a
> lent tab. **Not for** the commands on worktrees, pull requests and series, see
> [agent-verbs.md](../mounts/agent-verbs.md).

`<provider> --help` prints the exact arguments of each verb, and `CATALOG` in
`protocol.rs` declares them all.

## The program and its environment

On macOS and Linux the CLI is the same executable the user launched, started
with `query` as its first argument. It answers and exits before any window or
plugin loads. So nothing ships next to the binary, and nothing is looked up on
PATH.

On Windows it is a second program, `goodboy.exe`, because no shell there waits
for a windowed one. It is built from the same crate (`agent-program/main.rs`,
behind the `query-program` feature that only the Windows bundle turns on) and
holds no logic of its own. The installer puts it in `bin`, a folder with nothing
else in it, and Goodboy puts that folder first in the PATH of a turn, a chat and
its own terminals. The PATH of the person never changes.

Each turn Goodboy starts gets these environment variables:

- `GOODBOY_BIN`: the absolute path of the program that answers `query`
- `GOODBOY_QUERY_SOCKET`: the socket or the pipe this running copy listens on
- `GOODBOY_WORKSPACE_ID`, `GOODBOY_SESSION_ID`: the workspace and session of the
  turn
- `GOODBOY_MOUNT_ID`, `GOODBOY_RUN_ID`: the mount (one checkout of a project in
  the session) and the run the turn belongs to

The prompt shows the call as `"$GOODBOY_BIN" query <provider> <verb>` on macOS
and Linux, where the path is quoted because it may contain a space. On Windows
it is `goodboy query <provider> <verb>`, which reads the same in Git Bash,
PowerShell and cmd. The examples below use the first form. Output is plain text,
and `--json` returns the raw payload. `<provider> --help` prints the exact
arguments of each verb.

Every sentence and every rule that names the call takes it from `queryCallOf` or
`queryProgramOf` (`packages/core/src/query-call/`), and Rust from `INVOCATION`
in `protocol.rs`. `query-call-spelling.test.ts` fails when the call is written
by hand anywhere else, and golden files hold the texts of macOS and Linux to the
letter.

## A long text on Windows

On Windows a long text goes in by file: `--body-file <path>`,
`--description-file <path>` and `--text-file <path>` take the place of `--body`,
`--description` and `--text`, and `-` reads standard input. Claude cuts a
command there at 8,186 characters without saying so. So the answer tells how
many characters of each text came in and how it ends, and the prompt tells the
agent to check it.

## A reading child on Claude

A reading Auto child on Claude (a scout, planner, investigator, reviewer, scribe
or git agent) runs in a mode where a command no rule allows is refused, and
Claude refuses a command with a variable before any rule is read. So its read
verbs, every `Access::Read` verb and `--help`, are granted in its tool flags
(`roleToolFlagsOf`), and its write and publish verbs are denied there.
`with_query_bin` (`providers/role_tools.rs`) adds the same rules with the
executable's own path in single quotes (a `'` written `'\''`), so a `$` or a
quote in the path is never expanded, and `turn_stdin` writes the same spelling
in place of `"$GOODBOY_BIN"` in its prompt, so the child runs the path and no
ask reaches you for a read. A writer keeps the variable form.
`roleCapabilities.test.ts` checks the grants against this catalog.

## Scope flags

Three scope flags work on every verb:

- `--workspace <id>` (or `GOODBOY_WORKSPACE_ID`) picks the workspace container
- `--project <name>` reads per-repository settings from that project's override
  row first, then from the workspace binding
- `--mount <id>` picks the mount a command acts on

A connection is stored on the workspace container. It holds one credential and
one shared configuration, plus an optional override row per project. Some verbs
already have their own `project` argument, such as a GitLab project path or a
Jira project key. On those, `--project` keeps that meaning and does not set the
scope.

## Answers and error codes

Every response has the shape `{ok, data, error}`. When the bridge refuses, it
can add a machine-readable `code` and a `candidates` list next to its message:

- `ambiguous_mount`: more than one mount fits, and the candidates are attached
- `mount_unavailable`: no mount fits, or its folder, branch or project is
  missing
- `branch_mismatch`: the branch checked out is not the one Goodboy recorded
- `branch_in_use`: that branch is already in use
- `unsafe_cleanup`: removing it would lose work or hit a running process
- `operation_pending`: the request may have run, so read it back
- `request_conflict`: same request id, different arguments
- `db_reset`: all data was deleted while the request waited, so its rows are
  gone
- `auto_child_act`: the request came from inside an Auto child's process tree,
  and push, open a pull or merge request, approve, request changes, decline and
  mark ready are not available to it
- `caller_unknown`: the request came from a process that is not inside a turn
  Goodboy started, so every verb is refused
- `scope_mismatch`: the request named a workspace or session other than the one
  the turn was started for, or a browser read came from a turn with no session
  of its own
- `role_refused`: a browser read came from a turn that is not a Scout or a
  Reviewer of an Auto run
- `not_lent`: the tab is not lent to this session, or its lend ended
- `away`: the lent tab is on another site, so nothing is read or pressed until
  it is back
- `at_sign_in`: the lent tab shows a sign in page, so a read of its page,
  console or controls returns nothing until you signed in
- `tab_asleep`: the lent tab is asleep, so it is not read
- `act_refused`: an act the lend or the page does not allow: no act right, a
  sign in page, a control that is gone, covered, disabled or on the never list,
  a text that looks like a secret or is too long
- `ask_pending`: an ask already waits on this tab, so run `wait` and do not
  repeat the act
- `ask_gone`: `wait` named an ask that is not there anymore
- `tool_not_connected`: the workspace has no account for that tool
  ([below](#a-tool-that-is-not-connected))
- `rule_holds`: a permission rule forbids or asks before this push, pull request
  or merge, so it did not run
  ([rules.md](rules.md#a-permission-rule-holds-a-publishing-verb))
- `fork_unsatisfied`: the fork came back as the source mount, or on another
  branch, so no new turn starts

New codes can be added over time. The response shape stays the same.

### A tool that is not connected

- **A read waits for the person**, up to 100 seconds, while the chat shows a
  card, and goes on by itself when they connect. The message says to run it
  again, three times at most, then to go on without it.
- **A write never waits** and never runs again, `github pr-create` included.
- **A no answers every read** of that session and tool under one lock, so none
  is left without a card. Every window hears by id which reads are over, and a
  read that ran out keeps its card for 30 seconds, until it comes back.

## Verbs that need no connection

The catalog also has verbs outside the integrations. `project materialize` adds
a workspace project to the session as a mount with its own worktree and branch.
For a project that works in its folder it mounts nothing and its `message` reads
"harborline works in its folder, at <path>. Go on there."; a turn that holds no
saved copy of that folder is refused instead
([traps/folders.md](../traps/folders.md)). `browser tabs`,
`browser page --tab <id>`, `browser console --tab <id> [--since <cursor>]` and
`browser controls --tab <id> [--ref <ref>]` read a tab you lent to the session,
and `browser click`, `type`, `choose`, `enter`, `attach`, `scroll` and `wait`
act in it. `attach` takes `--file <path>` once for each file, and a relative
path starts at the folder of the call ([below](#who-may-use-a-lent-tab)).

### Who may use a lent tab

A browser read is the one read that checks who asks. The `browser` verbs need no
connection. `tabs`, `page`, `console` and `controls` are `Access::Read` and are
served to a Scout or a Reviewer of an Auto tree only. `click`, `type`, `choose`,
`enter`, `attach`, `scroll` and `wait` are `Access::Write`, need the act right
on the lend (`act_refused` without it) and are served to the Scout of an Auto
tree only (`acting_role_of`). `wait` holds no lock, answers within 60 seconds,
and ends with the answer, the end of the turn or the end of the lend. The
registry records the role of each turn when it spawns it, and `reading_role_of`
(`query_bridge/auto_child.rs`) refuses every other role, a turn you started by
hand and a caller the registry does not know. The session comes only from the
turn's registered scope: an absent scope or session is refused and `--session`
is never trusted. The page and the console answers give the address as origin
and path, never its query or fragment, and a read that finishes after the lend
ended returns `not_lent` and no text.
