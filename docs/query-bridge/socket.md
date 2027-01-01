# The socket and the pipe

> **Read this when** the bridge does not answer, the `[integrations]` block is
> missing from a prompt, or you change the socket, the Windows pipe or the check
> that the bridge serves. **Not for** an error code in an answer, see
> [calling.md](calling.md#answers-and-error-codes).

Goodboy creates the socket when the app starts and removes it when the app
stops. The socket belongs to the current OS user and stays on one machine. It
answers only while the process that owns it is running. Unix socket paths have a
length limit set by the platform, so a very long state directory path can stop
the listener from binding.

## One socket per running instance

The file is `query-<pid>.sock` in `~/.goodboy/query`, named after the process
that opens it. That folder holds only sockets and is owner-only (`0700`). It is
the only part of `~/.goodboy` Goodboy names as a writable directory
(`--add-dir`) for a turn. That scoping confines only turns with an OS sandbox or
a permission check: Codex in `workspace-write` and Claude outside
`bypassPermissions`. Claude in `bypassPermissions` (the default mode), Cursor
(`--force`), OpenCode and Antigravity (`--dangerously-skip-permissions`, Full
access only for OpenCode) run without an OS sandbox and can write anywhere your
user can, including the database. With a fixed name, the file would belong to
whichever instance started last, and nobody would notice. Agents of the first
instance would talk to a bridge that answers from another database with other
credentials. Naming the file after its owner makes that clash impossible, so
there is nothing to detect.

## No manual cleanup

A crash can leave old socket files behind. Before it binds, a starting instance
removes every socket whose owner pid no longer exists, in that folder and
directly in `~/.goodboy`. It never touches a socket whose owner is still alive,
and that includes another running instance. A socket with the fixed name
`query.sock` (`LEGACY_SOCKET_FILE`) in either folder is removed only when
nothing answers on it, so a running build that still uses that fixed name keeps
working.

## The prompt and the env follow the same check

A connected integration does not mean the bridge is reachable. If the prompt
names a command the agent cannot run, the agent reads a shell error instead of
an answer. So credentials alone do not decide whether the block appears. The env
injection and the prompt both use one check. It passes when this process owns a
bound listener and its socket file still exists. The frontend asks through
`query_bridge_serving` and treats a failed call as false. The agent gets the
path this process bound, so it never inherits another instance's address.

Because of this check, the block does not appear before the listener is up or
after it is gone, or on a platform where nothing binds.

## On Windows, a named pipe

The same newline framed JSON runs over `\\.\pipe\goodboy-query-<random id>`, and
`GOODBOY_QUERY_SOCKET` holds that name. The pipe is created as the first
instance of its name, rejects remote clients and carries a protected DACL that
grants only the current user, so another user cannot even open it. A name
someone else already holds is never served. After each connect the app reads the
pid of the caller from the pipe and drops the connection unless that process
runs as the same user; the CLI opens the pipe at identification level and checks
the server the same way. There is no folder and no sweep: a pipe goes away with
its process, and a turn gets no `--add-dir` for it. The serving check reads only
the listener flag, because opening the pipe name to test it would take a
connection.

## Codex can't call Goodboy on Windows

Its sandbox runs a command with a restricted token, and the DACL of the pipe
names the user alone, so the call ends with `Access is denied`. Codex 0.180.0
answers this in its read only sandbox and in the one that writes to the
workspace. The pipe stays as narrow as it is. `canCallGoodboyOnWindows` in
`PROVIDER_FLAGS` holds this one fact and `canCallGoodboy` reads it: the turn
then gets no list of verbs, one line tells the agent not to run the call, and
the model picker says that Codex can't use your connected tools. A report to the
Lead still works, because it travels in the agent's own text.

## A reading role on Codex can't call it on macOS either

`-s read-only` refuses the socket with `Operation not permitted (os error 1)`.
Cursor's plan mode rejects the command before it runs. Browser work leaves both
out ([auto/providers.md](../auto/providers.md)).

## On Windows a caller is known by its job, not by its parents

Every run is a [Job Object](../architecture/processes.md) that holds what it
starts, and a caller belongs to the turn whose job it is in (`Watch` in
`proc/tree/windows.rs`). A shell, a Node script or a parent that already ended
makes no difference. A process in no job of a turn gets `caller_unknown`, like
one outside every tree on macOS.
