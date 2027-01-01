# Query bridge

> **Read this when** you want to know what an agent can read or do in your
> connected tools, or you are changing what it can ask and how it asks.
> **Not for** connecting an integration in the app (`concepts.md`), what a
> mount verb does on disk (`mounts.md`), or how Goodboy starts agent processes
> in general (`architecture.md`).

The query bridge lets an agent working in a Goodboy session use the tools your workspace is connected to. The agent asks Goodboy, Goodboy makes the call with your connection, and the answer comes back to the agent.

Your provider keys and the bridge's own credentials stay inside Goodboy. The agent never sees them, with one exception: a turn you start by hand whose goal reaches a pull request gets your GitHub connection's token in its environment as `GH_TOKEN` and `GITHUB_TOKEN`, so `gh` and `git push` work in it. Every other turn has the host tokens removed, even the ones its parent held. Auto children never get it (see **Design rules**).

Auto hands work to other agents with a block at the end of its turn, not through the bridge; [auto.md](auto.md) says how and what a person sees of it.

## What agents can do

While they work, agents can read from your tools:

- Issues, their comments and their status transitions
- Pull requests, diffs, checks and review threads
- Errors with stack frames, tags and breadcrumbs
- Slack channels, threads and members

They can also act on them, the same way you can from Goodboy. **What you control** says which of these an agent that Auto started may not do:

- Comment, reply in a review thread, resolve a thread
- Update an issue description or move it through a transition
- Approve, request changes, mark ready, merge or decline
- Push their branch and open a pull request or merge request
- Manage their own checkouts in the session: list, fork, switch, unmount
- Group their work into an ordered series of pull requests

## Tools it reaches

| Tool      | Reads                                                                                               | Acts                                              |
| --------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| GitHub    | PRs, diffs, checks, threads, issues                                                                 | comment, resolve, merge, push, open PR            |
| GitLab    | MRs, diffs, discussions, approvals, issues                                                          | note, reply, resolve, approve, merge, open MR     |
| Bitbucket | PRs, diffs, comments, build statuses                                                                | comment, approve, request changes, merge, decline |
| Jira      | issues, comments, transitions                                                                       | comment, update, transition                       |
| Linear    | issues, comment threads                                                                             | comment, reply, update description                |
| Sentry    | issues (any linked project), issue detail                                                           |                                                   |
| Slack     | channels, threads, users, permalinks                                                                | reply, add reaction                               |
| Browser   | the text, the console and the controls of the tab you opened for a Scout, and its clicks and typing |                                                   |

## What you control

- **Which tools.** An agent is told only about the integrations this workspace has connected through **Connect an integration**. With nothing connected, the agent hears nothing about the bridge.
- **Which account.** Each connection belongs to the workspace, and a project can override it with its own account. GitHub also works with your `gh` CLI login when the workspace has no GitHub token.
- **What Auto's agents can publish.** Goodboy refuses an agent that Auto started when it asks the bridge to push, open a pull or merge request, approve, request changes, decline, mark ready or merge, gives it no git host token and makes a plain `git push` fail. It can read, comment, reply and resolve a thread. Goodboy does the publishing itself after its own steps. An agent with a shell still runs as your OS user, so it could reach your git host with your own CLI login; Goodboy shows on its card when the branch changed online.
- **A lent tab.** The Scout and the Reviewer of an Auto run read a browser tab only after you press the button that opens it on the Lead's card, in this job or an earlier one of the session ([auto.md](auto.md#a-lent-browser-tab)), and only that tab, only while it is on that site and only until you press **Take back**, close it, or the Lead finishes or stops. They read its text, its console and its controls, with keys and tokens hidden. The Scout, and no other role, can also click, type, choose, press Enter, attach a file of the session and scroll there. What it asks first depends on what the card said. The tab shows the last act. See [SECURITY.md](../SECURITY.md).
- **The connection itself.** Only you can connect, disconnect or check a connection. No agent can.
- **Draft first.** Pull requests and merge requests an agent opens start as drafts unless it asks for ready. Slack works the same way: in Connections > Slack, set replies and reactions to Allowed, Ask first or Never. Ask first queues the message instead of posting it.
- **A lost answer from Slack.** When Slack doesn't answer an allowed reply, Goodboy looks in the thread once. The agent hears that the reply was sent, or that it may have been sent and must not go out again.
- **Slack channels and scope.** An agent only reads the channels you share with it, never the rest of your workspace, and never starts a new conversation or sends a direct message.
- **Public channels only.** Goodboy asks Slack what a channel is before an agent reads or writes there. A private channel, a group message and a direct message are refused, and so is a channel Slack can't tell about.
- **No crowd woken up.** In a reply of an agent, a mention of everyone, of the channel or of a group becomes plain words.

## What you see

- Comments, replies, approvals and merges show up in the tool itself, and in Goodboy wherever you read that tool
- A pull request an agent opens is linked to the checkout it came from in the session
- When an agent forks or switches a checkout, you see it in the session. After a fork, the work goes on in a new turn on the new checkout
- A Slack reply queued under Ask first shows up as an editable draft where you already read that thread in Goodboy, with Send and Discard

## Where it runs

The bridge runs only while Goodboy is open: over a Unix socket on macOS and Linux, over a named pipe on Windows. When you quit, agents started by that instance get a clear error instead of waiting.

Each running copy of Goodboy has its own bridge, so an installed build and a development build side by side never answer each other's agents.

## For contributors

### Design rules

**A secret never leaves the Goodboy process, except one.** For every verb the agent names a workspace, a provider and a verb, and Goodboy finds the credential, makes the call and returns the result. No new verb may hand an agent a usable credential, not even indirectly. The one exception is the GitHub token of a hand started turn whose goal reaches a pull request: `canReachPullRequest` (`store/slices/turn/reach/canReachPullRequest.ts`) reads the goal, the message and the run's workflow guidance for the words, and says yes in a workspace whose merging choice is Merge when green (`readReachSources`), sends `canReachPullRequest` with the spawn, and `apply_git_host_access` in `turn.rs` puts the token in `GH_TOKEN` and `GITHUB_TOKEN` only then. An Auto child, a turn whose push is blocked and a turn that cannot reach a pull request have every host token removed, and a test pins all four kinds. Each use is one log line with the run, the workspace and the reason, never the value. It leaves the turn environment once the bridge publishes on all three hosts (GitHub, GitLab, Bitbucket).

That is why the bridge is not an MCP server or an injected environment variable. It talks over a Unix socket, or a named pipe on Windows, that only your OS user can open. So the line of trust is your OS account, not a token the agent could copy, log or forward.

**One catalog, three readers.** Each verb is declared once, in `CATALOG`. The dispatcher routes it, the CLI parses and prints it, and the prompt advertises it. One test fails when the prompt lists something the dispatcher cannot serve. Another fails when a verb in the catalog is never dispatched.

**No second implementation.** Every verb calls the same function the app already uses for that integration. A fix to a query reaches the UI and the agent at the same time. There is no second GraphQL document to keep in sync.

**Read and write are separate paths.** Reading an issue changes nothing. Posting a comment, merging, approving or moving a ticket is visible to other people. Running the command again does not undo it. Each verb declares its `Access`. Reads and writes go through separate arms of the dispatcher, so no write can come in through the read path.

**The bridge is the boundary for acts.** The bridge never takes the caller's word for who it is. `turn_spawn` records the pid of every turn process it starts, Auto child or hand started, under one lock held across the spawn (`spawn_turn` in `query_bridge/auto_child.rs`). On each connection the listener reads the pid of the process on the other end from the socket itself (`peer_cred`), walks its parent chain and takes the first recorded turn it meets, with the start time checked so a reused pid does not count. The record holds the turn's kind, its workspace and its session. `dispatch` then refuses, before the arm for the verb's access runs: every verb with `caller_unknown` when the chain reaches no recorded turn (a process that left its turn's tree, or anything outside Goodboy), so no credential or mount verb is served to an unknown caller; every verb declared `Access::Publish` with `auto_child_act` for a descendant of an Auto child; and any request whose workspace or session is not the recorded one with `scope_mismatch`, so a turn in workspace Acme cannot use the credentials of workspace Northwind by passing `--workspace`. Only a descendant of a hand started turn publishes. `GOODBOY_RUN_ID` and `--run` play no part in this. The publishing set is not a second list: it is every `VerbSpec` declared `Access::Publish`, and a test names the 14 verbs, so a new publishing verb is a conscious addition.

The socket has limits too. A line is read up to 1 MiB and a longer one is refused with an error and the connection closed. A connection from another user id than the app's effective one is dropped, at most 32 connections are served at once, and a connection that sends no complete line within 5 minutes is closed (`query_bridge/limits.rs`).

**The Slack door asks before it opens.** `Door::open` in `query_bridge/slack.rs` is the one way to a channel, for reads and for writes. It checks the shared channels, then asks `conversations.info` and keeps the answer for one minute. No answer means no. What agents read comes in the frame of [untrusted-text.md](architecture/untrusted-text.md), and `query_bridge/harmless_mentions.rs` cleans a reply before it is posted or drafted. A post is noted before it goes out ([team-reader.md](architecture/team-reader.md)).

**The credential stays with the person.** Connect, disconnect and validate are left out of the catalog on purpose.

**The advertisement is a cost.** The `[integrations]` block goes into every prompt of every turn. So it names only the providers this workspace connected, one line each. The details live in the CLI's `--help`, which costs nothing until an agent asks. A workspace with no connection gets no block.

**Same text for every provider.** The block reaches Claude, Codex, Cursor, Gemini, Copilot and opencode through the guard-block channel. One provider is left out on one system: on Windows Codex runs every command in a sandbox that the pipe refuses.

**No verb writes an event.** There is no `session event` command. Typed actions record their own events inside the transaction that did the work. Polling records the requests it finds on the host. An agent that could write a lifecycle event could claim a merge that never happened.

### Calling the bridge

On macOS and Linux the CLI is the same executable the user launched, started with `query` as its first argument. It answers and exits before any window or plugin loads. So nothing ships next to the binary, and nothing is looked up on PATH.

On Windows it is a second program, `goodboy.exe`, because no shell there waits for a windowed one. It is built from the same crate (`agent-program/main.rs`, behind the `query-program` feature that only the Windows bundle turns on) and holds no logic of its own. The installer puts it in `bin`, a folder with nothing else in it, and Goodboy puts that folder first in the PATH of a turn, a chat and its own terminals. The PATH of the person never changes.

Each turn Goodboy starts gets these environment variables:

- `GOODBOY_BIN`: the absolute path of the program that answers `query`
- `GOODBOY_QUERY_SOCKET`: the socket or the pipe this running copy listens on
- `GOODBOY_WORKSPACE_ID`, `GOODBOY_SESSION_ID`: the workspace and session of the turn
- `GOODBOY_MOUNT_ID`, `GOODBOY_RUN_ID`: the mount (one checkout of a project in the session) and the run the turn belongs to

The prompt shows the call as `"$GOODBOY_BIN" query <provider> <verb>` on macOS and Linux, where the path is quoted because it may contain a space. On Windows it is `goodboy query <provider> <verb>`, which reads the same in Git Bash, PowerShell and cmd. The examples below use the first form. Output is plain text, and `--json` returns the raw payload. `<provider> --help` prints the exact arguments of each verb.

Every sentence and every rule that names the call takes it from `queryCallOf` or `queryProgramOf` (`packages/core/src/query-call/`), and Rust from `INVOCATION` in `protocol.rs`. `query-call-spelling.test.ts` fails when the call is written by hand anywhere else, and golden files hold the texts of macOS and Linux to the letter.

On Windows a long text goes in by file: `--body-file <path>`, `--description-file <path>` and `--text-file <path>` take the place of `--body`, `--description` and `--text`, and `-` reads standard input. Claude cuts a command there at 8,186 characters without saying so. So the answer tells how many characters of each text came in and how it ends, and the prompt tells the agent to check it.

A reading Auto child on Claude (a scout, planner, investigator, reviewer, scribe or git agent) runs in a mode where a command no rule allows is refused, and Claude refuses a command with a variable before any rule is read. So its read verbs, every `Access::Read` verb and `--help`, are granted in its tool flags (`roleToolFlagsOf`), and its write and publish verbs are denied there. `with_query_bin` (`providers/role_tools.rs`) adds the same rules with the executable's own path in single quotes (a `'` written `'\''`), so a `$` or a quote in the path is never expanded, and `turn_stdin` writes the same spelling in place of `"$GOODBOY_BIN"` in its prompt, so the child runs the path and no ask reaches you for a read. A writer keeps the variable form. `roleCapabilities.test.ts` checks the grants against this catalog.

**Browser reads are the one read that checks who asks.** The `browser` verbs need no connection. `tabs`, `page`, `console` and `controls` are `Access::Read` and are served to a Scout or a Reviewer of an Auto tree only. `click`, `type`, `choose`, `enter`, `attach`, `scroll` and `wait` are `Access::Write`, need the act right on the lend (`act_refused` without it) and are served to the Scout of an Auto tree only (`acting_role_of`). `wait` holds no lock, answers within 60 seconds, and ends with the answer, the end of the turn or the end of the lend. The registry records the role of each turn when it spawns it, and `reading_role_of` (`query_bridge/auto_child.rs`) refuses every other role, a turn you started by hand and a caller the registry does not know. The session comes only from the turn's registered scope: an absent scope or session is refused and `--session` is never trusted. The page and the console answers give the address as origin and path, never its query or fragment, and a read that finishes after the lend ended returns `not_lent` and no text.

Three scope flags work on every verb:

- `--workspace <id>` (or `GOODBOY_WORKSPACE_ID`) picks the workspace container
- `--project <name>` reads per-repository settings from that project's override row first, then from the workspace binding
- `--mount <id>` picks the mount a command acts on

A connection is stored on the workspace container. It holds one credential and one shared configuration, plus an optional override row per project. Some verbs already have their own `project` argument, such as a GitLab project path or a Jira project key. On those, `--project` keeps that meaning and does not set the scope.

Every response has the shape `{ok, data, error}`. When the bridge refuses, it can add a machine-readable `code` and a `candidates` list next to its message:

- `ambiguous_mount`: more than one mount fits, and the candidates are attached
- `mount_unavailable`: no mount fits, or its folder, branch or project is missing
- `branch_mismatch`: the branch checked out is not the one Goodboy recorded
- `branch_in_use`: that branch is already in use
- `unsafe_cleanup`: removing it would lose work or hit a running process
- `operation_pending`: the request may have run, so read it back
- `request_conflict`: same request id, different arguments
- `auto_child_act`: the request came from inside an Auto child's process tree, and push, open a pull or merge request, approve, request changes, decline and mark ready are not available to it
- `caller_unknown`: the request came from a process that is not inside a turn Goodboy started, so every verb is refused
- `scope_mismatch`: the request named a workspace or session other than the one the turn was started for, or a browser read came from a turn with no session of its own
- `role_refused`: a browser read came from a turn that is not a Scout or a Reviewer of an Auto run
- `not_lent`: the tab is not lent to this session, or its lend ended
- `away`: the lent tab is on another site, so nothing is read or pressed until it is back
- `at_sign_in`: the lent tab shows a sign in page, so a read of its page, console or controls returns nothing until you signed in
- `tab_asleep`: the lent tab is asleep, so it is not read
- `act_refused`: an act the lend or the page does not allow: no act right, a sign in page, a control that is gone, covered, disabled or on the never list, a text that looks like a secret or is too long
- `ask_pending`: an ask already waits on this tab, so run `wait` and do not repeat the act
- `ask_gone`: `wait` named an ask that is not there anymore
- `tool_not_connected`: the workspace has no account for that tool. A read first waits for the person, up to 100 seconds, while the chat shows a card. It goes on by itself when they connect. The message says to run it again, three times at most, then to go on without it. A write never waits and never runs again, `github pr-create` included. A no answers every read of that session and tool under one lock, so none is left without a card. Every window hears by id which reads are over. A read that ran out keeps its card for 30 seconds, until it comes back
- `fork_unsatisfied`: the fork came back as the source mount, or on another branch, so no new turn starts

New codes can be added over time. The response shape stays the same.

The catalog also has verbs outside the integrations. `project materialize` adds a workspace project to the session as a mount with its own worktree and branch. For a project that works in its folder it mounts nothing and its `message` reads "harborline works in its folder, at <path>. Go on there."; a turn that holds no saved copy of that folder is refused instead ([traps/folders.md](traps/folders.md)). `browser tabs`, `browser page --tab <id>`, `browser console --tab <id> [--since <cursor>]` and `browser controls --tab <id> [--ref <ref>]` read a tab you lent to the session, and `browser click`, `type`, `choose`, `enter`, `attach`, `scroll` and `wait` act in it. `attach` takes `--file <path>` once for each file, and a relative path starts at the folder of the call (see **Browser reads** below).

### Mounts

What each mount verb does to the worktree, the rows and the operation log is
described in [mounts.md](mounts.md#driving-mounts-from-an-agent). This section
shows how an agent calls them.

A session can hold several mounts of the same project. Each one has its own worktree, branch and pull request. `mount list` prints their ids. When a command that acts on a mount gets no `--mount`, the bridge runs it only if exactly one mount fits. Otherwise it refuses with `ambiguous_mount`. It never falls back to the first row.

The GitHub verbs and `gitlab mr-create` act on one mount. Most of them use the mount the turn belongs to by default. Opening a request is the exception: `github pr-create` and `gitlab mr-create` always need an explicit `--mount`.

`git checkout -b` does not say what the agent meant. The worktree looks the same whether the agent moved this line of work to another branch or started a second one next to it. So the agent says which one it means:

- `mount switch` moves the mount and keeps earlier pull requests as history; `--create` also puts a new name under the workspace prefix
- `mount fork` creates another mount with its own worktree and leaves the source as it is

Start by reading the mounts:

```
"$GOODBOY_BIN" query mount list --json
"$GOODBOY_BIN" query mount inspect --mount <mount-id> --size --json
```

`mount list` returns records with this shape:

```json
{
  "mountId": "<uuid>",
  "sessionId": "<uuid>",
  "projectId": "<uuid>",
  "mountName": "api",
  "branch": "hl/eng-3240-auth",
  "baseBranch": "origin/main",
  "mountPath": "/path/to/.goodboy/worktrees/gb-7k2q9x",
  "isAttached": true,
  "diskState": "present",
  "revision": 3
}
```

`mount inspect` adds `head`, `safety` and an optional `size` object. Check `head.matchesMount` before changing files. Check `safety.canRemove` and its `blockers` before asking to remove a directory.

Fork when both lines of work need to stay. The new branch starts from the base you name. The source mount, its directory, its branch and its request links stay as they are.

`mount fork` is also the one way to make a branch or worktree for the session. Name it `<type>/<kebab-desc>`: Goodboy puts it under the workspace prefix (`feat/sensitive-paths` becomes `<prefix>/feat-sensitive-paths`, a name already starting with `<prefix>/` stays), cuts the worktree where it keeps them and attaches it. A branch or worktree made with `git worktree add` or `git checkout -b` is invisible to the session. If one exists already, `--existing` attaches the branch as it is, without renaming it, and the session then counts and diffs its commits against the project base like any other mount.

```
"$GOODBOY_BIN" query mount fork \
  --mount <source-mount-id> \
  --branch hl/eng-3240-auth \
  --base origin/main \
  --reason "split authentication into its own request" \
  --request-id eng-3240-auth-fork \
  --json
```

The response gives `sourceMountId`, the new `mount`, its `operationId` and `requiresNewTurn: true`. After a successful fork, stop working in the current turn. Goodboy queues one more turn on the new mount and directory. That turn is told that uncommitted files from the source are not there. It can then cherry-pick the commits it wants and fix conflicts in the new place.

Switch only when the current mount is the same line of work on a different branch.

```
"$GOODBOY_BIN" query mount switch \
  --mount <mount-id> \
  --branch hl/eng-3240-follow-up \
  --create \
  --reason "continue this mount on the follow-up branch" \
  --request-id eng-3240-follow-up-switch \
  --json
```

The response keeps the same `mountId` and `mountPath` and adds `previousBranch`. Request links on the previous branch stay as history.

`mount activate --mount <mount-id> --request-id <id>` only changes which mount the next turn uses. It does not move a git or provider action that is running or queued. Those keep the mount id and revision they had when they were queued.

### Mismatch recovery

A plain `git checkout`, `git switch`, `git branch -m` or detached HEAD is never what the agent is told to use: `mount switch --create` renames or moves a mount under the workspace prefix and `mount fork` splits. When the worktree still lands on another branch, the app follows it on the next status read (`reconcileSessionBranch` adopts the observed branch and logs `branch_switched`). Only a mismatch it cannot adopt, such as a rebase in progress, a branch held by another mount or a detached HEAD, is noted at inspection. Writes on that mount then refuse with `branch_mismatch` until `mount resolve` says which branch is right.

```
"$GOODBOY_BIN" query mount resolve \
  --mount <mount-id> \
  --intent switch \
  --reason "the checkout replaced this line of work" \
  --request-id resolve-eng-3240-switch \
  --json

"$GOODBOY_BIN" query mount resolve \
  --mount <mount-id> \
  --intent fork \
  --reason "both the recorded and checked out branches must survive" \
  --request-id resolve-eng-3240-fork \
  --json
```

- `switch` keeps the mount and takes on the branch that is checked out now
- `fork` keeps the checked-out branch in the existing directory, and creates a second mount for the branch Goodboy had on record

Both return the updated `mounts` array. Finish any merge, rebase or cherry-pick in progress before you resolve a mismatch.

### Pull requests and series

Opening a pull request or merge request always happens on one mount. `github pr-create` and `gitlab mr-create` need an explicit `--mount`. They open a draft unless you pass `--ready`, and they refresh from the provider first. Sometimes the remote accepts the request but the answer never comes back. A retry then finds the existing request and attaches it, instead of opening a duplicate. These two are the only verbs that create a request. Bitbucket reads know about mounts, but Bitbucket has no `pr-create`.

```
"$GOODBOY_BIN" query github pr-create \
  --mount <mount-id> \
  --title "Extract authentication" \
  --body "Moves the authentication boundary." \
  --base main \
  --reference-mode part-of \
  --request-id eng-3240-auth-pr \
  --json

"$GOODBOY_BIN" query gitlab mr-create \
  --mount <mount-id> \
  --title "Extract authentication" \
  --body "Moves the authentication boundary." \
  --base main \
  --reference-mode part-of \
  --request-id eng-3240-auth-mr \
  --json
```

The result contains `mountId`, `provider`, `host`, `repo`, `number`, `url`, `state` and `created`.

Tell Goodboy about a split and its order. Do not expect it to work out a stack from git.

```
"$GOODBOY_BIN" query series create \
  --project api \
  --name "ENG-3240 split" \
  --total 6 \
  --work-item ENG-3240 \
  --parent-provider github \
  --parent-host github.com \
  --parent-repo acme/api \
  --parent-number 90 \
  --request-id eng-3240-series \
  --json

"$GOODBOY_BIN" query series set-member \
  --series <series-id> \
  --position 1 \
  --mount <mount-id> \
  --request-id eng-3240-series-1 \
  --json

"$GOODBOY_BIN" query series set-member \
  --series <series-id> \
  --position 5 \
  --request-id eng-3240-series-5 \
  --json

"$GOODBOY_BIN" query series list --project api --json
```

A member with a mount is active. A member set without `--mount` is a planned spot in the order. The request text Goodboy writes for a series member includes `Part of ENG-3240` and its position. It never adds a reference that would close the work item of that series.

### Retry and cleanup

Every command that changes something takes a `--reason` and a `--request-id`. Goodboy records the request id before the app does anything. So a socket timeout returns `operation_pending`, not a failure, because the filesystem or the provider may already have changed.

- After a timeout, reuse the exact `--request-id`. Never pick a new one for the same attempt
- A request id that already finished returns the original result
- The same id with different input is refused with `request_conflict`
- At startup, Goodboy brings recorded operations back in line with the worktree and the database

Read the record back before deciding what to do next:

```
"$GOODBOY_BIN" query mount operation --request-id eng-3240-auth-fork --json
```

Unmount through the bridge instead of deleting a folder:

```
"$GOODBOY_BIN" query mount unmount \
  --mount <mount-id> \
  --reason "merged and approved for cleanup" \
  --request-id eng-3240-auth-unmount \
  --json
```

The response sets `disposition` to `removed`, `missing` or `kept`, with a reason when it is kept. `--keep` detaches the mount and leaves its directory on disk.

Cleanup includes dependency directories in its size estimate. It refuses when any of these is using the directory:

- A running agent or a bound terminal
- A writer lease or a lock
- A git operation in progress
- Uncommitted changes, tracked or untracked

Archive, delete, **Settings** cleanup, merge cleanup, unmount and orphan cleanup all follow these same rules. Sometimes a directory with uncommitted work has to be detached. Then Goodboy keeps a record of who owns that path, so it stays visible for a later cleanup.

Removing a worktree never deletes its local branch. So `mount attach` can give an unmounted mount a new worktree from that branch.

### Restart and restore

Mount rows, request links, operations and series all survive a restart. When the app loads its state back, a missing folder is marked unavailable. It is never offered as a mount an agent can run in. If the branch still exists, `mount attach` recreates its worktree.

Goodboy attaches a pull request to a mount only when two things are true. First, a lookup at the provider confirmed the provider, host, repository, request number and head branch. Second, someone chose the mount and branch explicitly. A matching branch name alone does not prove what the user meant earlier.

### Socket lifecycle

Goodboy creates the socket when the app starts and removes it when the app stops. The socket belongs to the current OS user and stays on one machine. It answers only while the process that owns it is running. Unix socket paths have a length limit set by the platform, so a very long state directory path can stop the listener from binding.

**One socket per running instance.** The file is `query-<pid>.sock` in `~/.goodboy/query`, named after the process that opens it. That folder holds only sockets and is owner-only (`0700`). It is the only part of `~/.goodboy` Goodboy names as a writable directory (`--add-dir`) for a turn. That scoping confines only turns with an OS sandbox or a permission check: Codex in `workspace-write` and Claude outside `bypassPermissions`. Claude in `bypassPermissions` (the default mode), Cursor (`--force`), OpenCode and Antigravity (`--dangerously-skip-permissions`, Full access only for OpenCode) run without an OS sandbox and can write anywhere your user can, including the database. With a fixed name, the file would belong to whichever instance started last, and nobody would notice. Agents of the first instance would talk to a bridge that answers from another database with other credentials. Naming the file after its owner makes that clash impossible, so there is nothing to detect.

**No manual cleanup.** A crash can leave old socket files behind. Before it binds, a starting instance removes every socket whose owner pid no longer exists, in that folder and directly in `~/.goodboy`. It never touches a socket whose owner is still alive, and that includes another running instance. A socket with the fixed name `query.sock` (`LEGACY_SOCKET_FILE`) in either folder is removed only when nothing answers on it, so a running build that still uses that fixed name keeps working.

**The prompt and the env follow the same check.** A connected integration does not mean the bridge is reachable. If the prompt names a command the agent cannot run, the agent reads a shell error instead of an answer. So credentials alone do not decide whether the block appears. The env injection and the prompt both use one check. It passes when this process owns a bound listener and its socket file still exists. The frontend asks through `query_bridge_serving` and treats a failed call as false. The agent gets the path this process bound, so it never inherits another instance's address.

Because of this check, the block does not appear before the listener is up or after it is gone, or on a platform where nothing binds.

**On Windows, a named pipe.** The same newline framed JSON runs over `\\.\pipe\goodboy-query-<random id>`, and `GOODBOY_QUERY_SOCKET` holds that name. The pipe is created as the first instance of its name, rejects remote clients and carries a protected DACL that grants only the current user, so another user cannot even open it. A name someone else already holds is never served. After each connect the app reads the pid of the caller from the pipe and drops the connection unless that process runs as the same user; the CLI opens the pipe at identification level and checks the server the same way. There is no folder and no sweep: a pipe goes away with its process, and a turn gets no `--add-dir` for it. The serving check reads only the listener flag, because opening the pipe name to test it would take a connection.

**Codex can't call Goodboy on Windows.** Its sandbox runs a command with a restricted token, and the DACL of the pipe names the user alone, so the call ends with `Access is denied`. Codex 0.180.0 answers this in its read only sandbox and in the one that writes to the workspace. The pipe stays as narrow as it is. `canCallGoodboyOnWindows` in `PROVIDER_FLAGS` holds this one fact and `canCallGoodboy` reads it: the turn then gets no list of verbs, one line tells the agent not to run the call, and the model picker says that Codex can't use your connected tools. A report to the Lead still works, because it travels in the agent's own text.

**A reading role on Codex can't call it on macOS either.** `-s read-only` refuses the socket with `Operation not permitted (os error 1)`. Cursor's plan mode rejects the command before it runs. Browser work leaves both out ([auto/providers.md](auto/providers.md)).

**On Windows a caller is known by its job, not by its parents.** Every run is a [Job Object](architecture/processes.md) that holds what it starts, and a caller belongs to the turn whose job it is in (`Watch` in `proc/tree/windows.rs`). A shell, a Node script or a parent that already ended makes no difference. A process in no job of a turn gets `caller_unknown`, like one outside every tree on macOS.

### Code map

- `apps/desktop/src-tauri/src/query_bridge/protocol.rs`: request and response types, env var names, error codes, `CATALOG`, argv parsing and help text
- `apps/desktop/src-tauri/src/query_bridge/dispatch.rs`: checks the connection, picks the mount scope, and runs the read and write arms
- `apps/desktop/src-tauri/src/query_bridge/slack.rs`: Slack verbs and their door, with `query_bridge/untrusted.rs` for the frame and `query_bridge/harmless_mentions.rs` for the mentions
- `apps/desktop/src-tauri/src/query_bridge/github.rs`: GitHub verbs over `gh`, using the workspace token or the CLI login
- `apps/desktop/src-tauri/src/query_bridge/mount.rs`: mount verbs and request creation, passed to the frontend on `query-bridge://mount-command`
- `apps/desktop/src-tauri/src/query_bridge/series.rs`: series verbs
- `apps/desktop/src-tauri/src/query_bridge/tool_need.rs`: a tool that is not connected, passed to the frontend on `query-bridge://tool-need` and answered by `tool_need_answer`
- `apps/desktop/src-tauri/src/query_bridge/project.rs`: `project materialize`, passed to the frontend on `query-bridge://project-materialize`
- `apps/desktop/src-tauri/src/query_bridge/program.rs`: which program answers `query`, and its folder in the PATH on Windows
- `apps/desktop/src-tauri/src/query_bridge/long_text.rs`: the texts that come in by file or standard input, and what the answer says of them
- `packages/core/src/query-call/`: the call as an agent types it, for every prompt and every rule
- `apps/desktop/src-tauri/src/query_bridge/cli.rs`: the `query` entry point that `run_cli` runs
- `apps/desktop/src-tauri/agent-program/main.rs`: `goodboy.exe`, the program of Windows
- `apps/desktop/src-tauri/src/query_bridge/mod.rs`: socket path, sweep of stale sockets, listener, `query_bridge_serving`, `apply_turn_env`
- `apps/desktop/src-tauri/src/query_bridge/pipe.rs`: the Windows client
- `apps/desktop/src-tauri/src/proc/windows_pipe.rs`: a pipe only its user can open: names, listener, client and the process on the other end
- `apps/desktop/src-tauri/src/query_bridge/auto_child.rs`: the record of every turn process and the caller checks (`caller_unknown`, `auto_child_act`, `scope_mismatch`)
- `apps/desktop/src-tauri/src/query_bridge/limits.rs`: the line, connection and timeout limits of the socket
- `apps/desktop/src-tauri/src/lib.rs`: runs the CLI before any window opens, and starts and stops the listener
- `apps/desktop/src-tauri/src/turn.rs`: adds the bridge env to each turn Goodboy starts
- `apps/desktop/src/store/slices/turn/integrationsGuard.ts`: `QUERY_BRIDGE_VERBS` and the `[integrations]` guard block, tested against `protocol.rs`
- `apps/desktop/src/features/integrations/queryBridge.ts`: `isQueryBridgeServing`
- `apps/desktop/src/features/session/mountQueryBridge/`: frontend executor for mount and series commands
- `apps/desktop/src/features/session/projectMaterializeBridge.ts`: frontend executor for `project materialize`
