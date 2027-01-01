# Query bridge

> **Read this when** you want to know what an agent can read or do in your
> connected tools, or you change what it can ask and how. **Not for** connecting
> a tool in the app, see [connections.md](navigation/connections.md), or how
> Goodboy starts an agent, see [processes.md](architecture/processes.md).

The query bridge lets an agent in a Goodboy session use the tools your workspace
is connected to. The agent asks Goodboy, Goodboy makes the call with your
connection, and the answer comes back to the agent.

Your provider keys and the credentials of the bridge stay inside Goodboy. There
is one exception: a turn you start by hand whose goal reaches a pull request
gets the token of your GitHub connection in its environment, so `gh` and
`git push` work in it. Every other turn has the host tokens removed.

A Lead hands work to other agents with a block at the end of its turn, not
through the bridge ([auto.md](auto.md)).

## Pages

- [rules.md](query-bridge/rules.md): you add a verb, or change who may call one.
- [calling.md](query-bridge/calling.md): how a call is written, its flags and
  environment, the error codes, who may use a lent tab.
- [agent-verbs.md](mounts/agent-verbs.md): the commands on worktrees, pull
  requests and series.
- [socket.md](query-bridge/socket.md): the bridge does not answer, or the
  Windows pipe.

The code is in `apps/desktop/src-tauri/src/query_bridge/`: `protocol.rs`
declares the verbs, `dispatch.rs` checks and runs them, and each tool has its
file. `apps/desktop/src/store/slices/turn/integrationsGuard.ts` writes the block
of the prompt. The verbs on mounts and projects run in the frontend
(`features/session/mountQueryBridge/`,
`features/session/projectMaterializeBridge.ts`).

## What agents can do

They read issues, pull requests with their diffs, checks and review threads,
errors, and Slack threads. They can also act, the same way you can from Goodboy:

- Comment, reply in a review thread, resolve a thread
- Update an issue or move it through a transition
- Approve, request changes, mark ready, merge or decline
- Push their branch and open a pull request or merge request
- List, fork, switch and unmount their checkouts
- Group their work into an ordered series of pull requests

An agent that a Lead started may not do all of this: see
[What you control](#what-you-control).

Per tool:

- **GitHub:** pull requests, diffs, checks, threads, issues; comment, resolve,
  merge, push, open.
- **GitLab:** merge requests, diffs, discussions, approvals, issues; note,
  reply, resolve, approve, merge, open.
- **Bitbucket:** pull requests, diffs, comments, build statuses; comment,
  approve, request changes, merge, decline. It can't open one.
- **Jira:** issues, comments, transitions; comment, update, transition.
- **Linear:** issues, comment threads; comment, reply, update the description.
- **Sentry:** issues of any linked project and their detail; nothing to act on.
- **Slack:** channels, threads, users, permalinks; reply, add a reaction.
- **Browser:** the text, the console and the controls of a tab you opened for a
  Scout, and its clicks and typing.

## What you control

- **Which tools.** An agent is told only about the integrations this workspace
  has connected through **Connect an integration**. With nothing connected, the
  agent hears nothing about the bridge.
- **Which account.** Each connection belongs to the workspace, and a project can
  override it with its own account. GitHub also works with your `gh` CLI login
  when the workspace has no GitHub token.
- **What the agents of a Lead can publish.** Goodboy refuses an agent that a
  Lead started when it asks the bridge to push, open a pull or merge request,
  approve, request changes, decline, mark ready or merge, gives it no git host
  token and makes a plain `git push` fail. It can read, comment, reply and
  resolve a thread. Goodboy does the publishing itself after its own steps. An
  agent with a shell still runs as your OS user, so it could reach your git host
  with your own CLI login; Goodboy shows on its card when the branch changed
  online.
- **A lent tab.** The Scout and the Reviewer of a Lead read a browser tab only
  after you press the button that opens it on the Lead's card, in this job or an
  earlier one of the session ([doors.md](browser/doors.md)), and only that tab,
  only while it is on that site and only until you press **Take back**, close
  it, or the Lead finishes or stops. They read its text, its console and its
  controls, with keys and tokens hidden. The Scout, and no other role, can also
  click, type, choose, press Enter, attach a file of the session and scroll
  there. What it asks first depends on what the card said. The tab shows the
  last act. See [SECURITY.md](../SECURITY.md).
- **The connection itself.** Only you can connect, disconnect or check a
  connection. No agent can.
- **Draft first.** Pull requests and merge requests an agent opens start as
  drafts unless it asks for ready. Slack works the same way: in Connections >
  Slack, set replies and reactions to Allowed, Ask first or Never. Ask first
  queues the message instead of posting it.
- **A lost answer from Slack.** When Slack doesn't answer an allowed reply,
  Goodboy looks in the thread once. The agent hears that the reply was sent, or
  that it may have been sent and must not go out again.
- **Slack channels and scope.** An agent only reads the channels you share with
  it, never the rest of your workspace, and never starts a new conversation or
  sends a direct message.
- **Public channels only.** Goodboy asks Slack what a channel is before an agent
  reads or writes there. A private channel, a group message and a direct message
  are refused, and so is a channel Slack can't tell about.
- **No crowd woken up.** In a reply of an agent, a mention of everyone, of the
  channel or of a group becomes plain words.

## What you see

- Comments, replies, approvals and merges show up in the tool itself, and in
  Goodboy wherever you read that tool
- A pull request an agent opens is linked to the checkout it came from in the
  session
- When an agent forks or switches a checkout, you see it in the session. After a
  fork, the work goes on in a new turn on the new checkout
- A Slack reply queued under Ask first shows up as an editable draft where you
  already read that thread in Goodboy, with Send and Discard

## Where it runs

The bridge runs only while Goodboy is open: over a Unix socket on macOS and
Linux, over a named pipe on Windows. When you quit, agents started by that
instance get a clear error instead of waiting.

Each running copy of Goodboy has its own bridge, so an installed build and a
development build side by side never answer each other's agents.
