# What each job may run

> **Read this when** you change which tools or commands a job holds, the Claude
> flags made from them, or what happens when a job needs a command it does not
> hold. **Not for** the flags of every other CLI
> ([spawn.md](../../turns/spawn.md)) or a tool an agent asks for
> ([tool-asks.md](../permissions/tool-asks.md)).

## What each job may do

The capabilities of a set, `AUTO_SET_CAPABILITIES` in
`packages/core/src/auto/roleCapabilities.ts`, are the one table every other rule
reads (`jobCapabilitiesOf`, `roleHasCapability`).

- `readFiles`, `search`: read files, Grep and Glob.
- `readCommands`: git and `gh` commands that only read, listed in
  `READ_COMMAND_GRANTS`.
- `editFiles`: Edit, Write, MultiEdit, NotebookEdit.
- `runChecks`: tests, lint, typecheck and build scripts.
- `commit`: stage and commit.
- `pushBranch`: push the branch, only through the publish path and its lease. A
  raw `git push` is always denied.
- `writeToHost`, `retargetPullRequest`, `closePullRequest`, `deleteRemoteBranch`:
  Goodboy performs these on the host. The job has no shell write, and a delete
  waits for your yes.
- `merge`: no job holds it.

What each set holds:

- `read`: `readFiles`, `search`, `readCommands`, `runChecks`.
- `text`: the same, plus `writeToHost`.
- `write`: the same as `read`, plus `editFiles`, `commit`, `pushBranch`.
- `history`: the same as `read`, plus `commit`, `pushBranch`,
  `retargetPullRequest`, `closePullRequest`, `deleteRemoteBranch`. No
  `editFiles`.

The Lead is not in the table. It keeps `Grep` and `Glob`, no shell, and `Read`
only on a turn with an attached file ([lead.md](lead.md)).

## The flags of a turn

`roleToolFlagsOf` turns the set of a job into the Claude flags of its turn. A
`write` job keeps its tools and takes only the denies (`git push`, the host
shell, `--no-verify`, an interactive rebase, `gh pr merge`, a second browser,
the clipboard and system scripts). Every other set gets
`--tools Read,Grep,Glob,Bash` and runs in `default` mode, so a command no
pattern allows is refused. Its `--allowedTools` patterns are the read commands
(`READ_COMMAND_GRANTS`), the app's read-only query verbs, the check scripts of
the package managers, `cargo`, `go` and `pytest` (`CHECK_GRANTS`) and, for
`history`, the history and branch commands (`HISTORY_GRANTS`). Its
`--disallowedTools` patterns are `git commit` and the other index and history
commands without `history`, `gh pr edit`, `gh pr comment`, every `gh api` write
flag and `graphql`, `git --output`, `git push`, `--no-verify`, an interactive
rebase and `gh pr merge`. Every `git` pattern also exists as
`git -C <mount root> <verb>` for each mount of the session, an exact path and
never a wildcard (`roleToolFlagsOf({ role, mountRoots })`); the role and its
mounts are the only inputs, never the provider or the model. The kickoff of each
job lists what it can run, sends a pull request read to the bridge instead of
`gh api graphql`, and says how to hand a push over (commit, then name the branch
in the report), so `needs_shell` with no denied command has nothing left to ask
for. `readTurnStream` sends the flags as `roleTools` for an Auto child turn only
(`roleToolsOf`); `providers/cli_args.rs` applies them on Claude and never for
the Lead, and a test there reads the sets from `packages/core/src/auto/jobs.ts`.
Other CLIs keep their own read-only or write mode and the brief lines.

## A job that needed more

No code reads the words of a brief to refuse a job: a command in a task never
refuses it. A child that returns with `needs="writer"` gets `needs_writer`, and
its result tells Auto to start an implementer in the same area with the report as
input. A child that returns with `needs="shell"` gets `command_denied` only when
the app recorded a denied tool call for that turn (`deniedCallsOf`, read through
`readDeniedCalls`, kept in `result_json.verified.deniedCalls`). A second job would
be denied the same command, so the result names the recorded denials and says to
use `"publish":"push"`, a scribe, or a marked action of the git job
(`deniedLineOf` in `result.ts`). With no recorded denial the reason is
`needs_shell`: the result gives the child's request as its own claim, says the
app saw no denied command, and tells the Lead to state no cause. The app never
writes a cause it did not see. The reasons `no_shell` and `missing_tool` stay only
on rows written before the jobs table and are worded by `delegationReasonTextOf`
as what the child reported.

A job that owes an artifact and wrote it, then returned with `needs` of `shell`,
`writer` or a role, delivered its result with a note: the outcome is `completed`
with reason `delivered_with_note`, never failed or blocked
(`resolveDelegationOutcome`). The Lead reads that the artifact is the result and
that only the gap goes to a job that can. A `user` or `decision` need still
blocks. A job that changed files and returned with `needs="shell"` and no recorded
denial (a container that is off, a service that is down) is also `completed` with
that note, and the Lead gets no reroute hint.
