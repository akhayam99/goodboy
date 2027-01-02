# Rules of the bridge

> **Read this when** you add a verb, or change who may call one, what a turn
> gets in its environment, or what the prompt says about the bridge. **Not for**
> how a call is written and its error codes, see [calling.md](calling.md).

These hold for every verb.

## A secret never leaves the Goodboy process, except one

For every verb the agent names a workspace, a provider and a verb, and Goodboy
finds the credential, makes the call and returns the result. No new verb may
hand an agent a usable credential, not even indirectly.

The one exception is the GitHub token of a hand started turn whose goal reaches
a pull request: `canReachPullRequest`
(`store/slices/turn/reach/canReachPullRequest.ts`) reads the goal, the message
and the run's workflow guidance for the words, and says yes in a workspace whose
merging choice is Merge when green (`readReachSources`), sends
`canReachPullRequest` with the spawn, and `apply_git_host_access` in `turn.rs`
puts the token in `GH_TOKEN` and `GITHUB_TOKEN` only then. An Auto child, a turn
whose push is blocked and a turn that cannot reach a pull request have every
host token removed, and a test pins all four kinds. Each use is one log line
with the run, the workspace and the reason, never the value.

That is why the bridge is not an MCP server or an injected environment variable.
It talks over a Unix socket, or a named pipe on Windows, that only your OS user
can open. So the line of trust is your OS account, not a token the agent could
copy, log or forward.

## One catalog, three readers

Each verb is declared once, in `CATALOG`. The dispatcher routes it, the CLI
parses and prints it, and the prompt advertises it. One test fails when the
prompt lists something the dispatcher cannot serve. Another fails when a verb in
the catalog is never dispatched.

## No second implementation

Every verb calls the same function the app already uses for that integration. A
fix to a query reaches the UI and the agent at the same time. There is no second
GraphQL document to keep in sync.

## Read and write are separate paths

Reading an issue changes nothing. Posting a comment, merging, approving or
moving a ticket is visible to other people. Running the command again does not
undo it. Each verb declares its `Access`. Reads and writes go through separate
arms of the dispatcher, so no write can come in through the read path.

## The bridge decides who is calling

The bridge never takes the caller's word for who it is. `turn_spawn` records the
pid of every turn process it starts, Auto child or hand started, under one lock
held across the spawn (`spawn_turn` in `query_bridge/auto_child.rs`). On each
connection the listener reads the pid of the process on the other end from the
socket itself (`peer_cred`), walks its parent chain and takes the first recorded
turn it meets, with the start time checked so a reused pid does not count. The
record holds the turn's kind, its workspace and its session.

`dispatch` then refuses, before the arm for the verb's access runs:

- **`caller_unknown`**, every verb: the chain reaches no recorded turn (a
  process that left the tree of its turn, or anything outside Goodboy), so no
  credential or mount verb is served to an unknown caller.
- **`auto_child_act`**, every verb declared `Access::Publish`: the caller
  descends from an Auto child.
- **`scope_mismatch`**, any request whose workspace or session is not the
  recorded one, so a turn in workspace Acme cannot use the credentials of
  workspace Northwind by passing `--workspace`.

Only a descendant of a hand started turn publishes. `GOODBOY_RUN_ID` and `--run`
play no part in this. The publishing set is not a second list: it is every
`VerbSpec` declared `Access::Publish`, and a test names each one, so a new
publishing verb is a conscious addition.

## A permission rule holds a publishing verb

A turn you started by hand may publish, so `dispatch` asks your permission rules first
(`query_bridge/rule_door.rs`). It covers every provider's agent, since the CLI of the agent
only knows rules on `git push` itself.

- `github push` is judged as a push. `github pr-create` and `gitlab mr-create` are judged as
  a pull request and as a push, because both push the branch. `github pr-merge`,
  `gitlab mr-merge` and `bitbucket pr-merge` are judged as a merge.
- The match is the one a run uses, `ruleAgainstOf`
  ([pushing.md](../auto/pushing.md#a-permission-rule-that-says-no)): the main window reads
  the rules and answers over the same handoff as the mount verbs
  (`mountQueryBridge/rules.ts`). There is no matcher in Rust.
- A deny and an ask hold alike: the verb does not run, and `rule_holds` names the rule and
  tells the agent to leave the act to the person. An allow rule opens nothing.
- With no deny and no ask rule saved anywhere, the verb runs at once and no window is asked.
- It fails closed. Rules that can't be read, an answer that says nothing of the rule, or no
  answer in 20 seconds hold the verb.
- Approve, request changes, decline and mark ready are not judged, since no rule on a
  command names them. A test lists them, so a new publishing verb is a choice.

The socket has limits too. A line is read up to 1 MiB and a longer one is
refused with an error and the connection closed. A connection from another user
id than the app's effective one is dropped, at most 32 connections are served at
once, and a connection that sends no complete line within 5 minutes is closed
(`query_bridge/limits.rs`).

## The Slack door asks before it opens

`Door::open` in `query_bridge/slack.rs` is the one way to a channel, for reads
and for writes. It checks the shared channels, then asks `conversations.info`
and keeps the answer for one minute. No answer means no. What agents read comes
in the frame of [untrusted-text.md](../architecture/untrusted-text.md), and
`query_bridge/harmless_mentions.rs` cleans a reply before it is posted or
drafted. A post is noted before it goes out
([team-reader.md](../architecture/team-reader.md)).

## The credential stays with the person

Connect, disconnect and validate are left out of the catalog on purpose.

## The advertisement is a cost

The `[integrations]` block goes into every prompt of every turn. So it names
only the providers this workspace connected, one line each. The details live in
the CLI's `--help`, which costs nothing until an agent asks. A workspace with no
connection gets no block.

## Same text for every provider

The block reaches Claude, Codex, Cursor, Gemini, Copilot and opencode through
the guard-block channel. One provider is left out on one system: on Windows
Codex runs every command in a sandbox that the pipe refuses.

## No verb writes an event

There is no `session event` command. Typed actions record their own events
inside the transaction that did the work. Polling records the requests it finds
on the host. An agent that could write a lifecycle event could claim a merge
that never happened.
