# Agents and questions

> **Read this when** you change how an agent starts, ends, is marked done or
> queues a message, which kinds of agent exist, how a kind is guessed, or how an
> open question is answered and delivered. **Not for** how the Lead hands out
> work, see [../auto.md](../auto.md), or the code of the chats, see
> [../architecture/agents.md](../architecture/agents.md).

An **agent** is a separate chat inside a session, with its own provider, model,
effort, verbosity and kind. A workflow run and a Lead start several, next to any
you started yourself.

## How an agent ends

- **Start**: every start from the screen is a **Lead** with the ask as its first
  message. An agent with no first message yet reads "Write to start" and does not
  count as needing you.
- **It finishes by itself** once its last turn succeeded, it has no open question,
  no turn is starting or running and no child still works. A new message opens it
  again.
- **Mark done** (`agent.done`) is for an agent outside a workflow that stopped,
  failed or waits on its own question, and for a Lead at rest. It means "stop
  waiting on this agent". The agent reads "Closed by you" and **Reopen** takes it
  back. A workflow step never has it, because the run would stay blocked: a stuck
  step is passed with **Skip step**. `isAgentClosable` and `isAgentClosedByUser` in
  `apps/desktop/src/features/session/agent-lifecycle.ts` hold the rule.

## The queue

While a turn runs, Enter queues your message until the turn
ends, and ⌘Enter sends it now, which stops the turn, keeps what it wrote and
continues with your message. Queued messages sit at the end of the chat, reading
**Waits for this reply** or **Sending now**, and can be edited, removed or sent
now. The Lead shows its unread messages in the same list
([../auto/messages.md](../auto/messages.md#one-queue)).

- Messages are saved in `agent_queued_messages`, survive a restart and go out
  one per turn in order.
- A window saves each message by id and deletes only what it removed, so two
  windows never erase each other's messages.
- A stopped agent keeps its queue until you continue it or send one now.
- A message leaves the queue, and the saved copy, only once the provider
  accepted it (the turn started, or the Resolve lane took it over). A send that
  ends before a provider turn starts (an error, a cancelled start, an unresolved
  step agent, a refused lease) puts it back at the head.
- When the queue cannot be saved, an error says so and the messages stay for
  this session.
- Once sent, the bubble in the chat says "Queued" or "Sent now".

## Agent kinds

The **kind** decides what an agent may change and what it gives back. Each kind has
a default model, an effort and sometimes its own system prompt. `AGENT_KIND_META`
(`apps/desktop/src/features/session/agent-kind.ts`) lists them with their labels.
No menu picks a kind: every start is a Lead, and the Lead picks the job
([../auto/roles.md](../auto/roles.md)). Some kinds start in one place only:

- `pr-reviewer`: a session that reviews someone else's pull request
- `report` and `wireframe`: a workflow step, or **New**
- `resolver`: the Comments tab, never a workflow step
- `rewriter`: a history replay that conflicts
- `scribe`: pull request text and commit messages
- `ci-debugger` and `ci-fixer`: a failing check. The fixer makes one local commit
  and never pushes
- `git`: history and branches, started by the Lead
- `auto`: the Lead. The screens say Lead, the code says auto

### How a kind is guessed

Only three functions guess from a name, so no screen picks a kind its own way:

- a started agent (`classifyAgent`): the override, then the saved kind (old role
  names such as `investigator` map to their kind), then the name
- a workflow step (`classifyStep`): the step role, then the step name
- an agent not saved yet (`resolveAgentKind`): the override, the name, then the
  first user message

### History rewriter

Goodboy starts it only when an Edit commits plan hits a conflict git cannot
settle and you press **Rewrite with an agent**. A rebase on main never starts
it: a conflict there stops and asks, and **Send to Lead** hands it to the Lead of the session (**Start new Lead** when there is none).

- It works in a throwaway copy of the branch, never in a mount, with `origin`
  pointed at a push URL that always fails, no GitHub token and no bridge mount.
- It reports with `<<history-step>>`, `<<history-done>>` or `<<history-stuck>>`.
  The engine rebuilds the commits with the plan's messages and authors, checks
  the count, and moves the branch itself.
- When the checked result changes files outside the plan, the copy is kept 24
  hours from that check. The deadline survives restart, cleanup respects it,
  reviewing does not extend it, and a review accepts only the head it showed
  while the copy lives. `apps/desktop/src-tauri/src/history/copies.rs` owns
  retention; [Branch history](../features/branch-history.md) owns the review.

### Scribe

Scribe writes text about the code, never code: a pull request title and body, a
commit message for a squash or a reword, a changelog entry. It answers only with
`<<pr-title>>`, `<<pr-body>>`, `<<commit-message>>` and `<<changelog-entry>>`,
runs with push blocked, and Goodboy opens or edits the pull request itself.

1. `Write with Scribe` in the create form starts a text-only job (`isTextOnly`):
   after its first turn the work is `ready` and `settleScribe` stops, so writing
   never creates.
2. The form fills its fields from `scribeWork[key]`, so leaving and coming back
   shows the same state. `stopScribe` drops a running job.
3. Creating is the form's own step: `createPrForSession`, or
   `createMrForSession` on GitLab. `createPrForSession` pushes with
   `--set-upstream` first, for every writer (the form, the suggestion, an agent
   through the bridge).

A Scribe started from its own chat card still opens the request: `settleScribe`
hands the text to `openScribePullRequest`, and the work moves `writing`,
`creating`, then `created`, or `failed` with the reason and the text kept, where
`Retry` runs the step again. The Next row's Create pull request only opens the
form; while the job writes or creates, its line shows the state with no button,
then `Review text`.

- Its agent stays a scribe after the first turn. A follow-up with new blocks
  merges into the proposal (a block it leaves out stays) and reaches the request
  while the body still carries the signature.
- The proposal is read back from the transcript (`scribeProposal`), so it
  survives a reload with no table of its own; only `creating` and `failed` are
  in memory.
- A body Scribe wrote ends with an invisible `goodboy-scribe` signature. After
  Goodboy pushes new history it rewrites the body only while that signature
  still matches, so a body you edited stays yours.

## Open questions

An open question is something an agent cannot decide for you: the question,
suggested answers, an optional recommended answer, and whether one or several
answers apply.

- **Blocking**: it stops the work that asked and holds its workflow run. It
  cannot be dismissed, only answered or closed with **Send as message**, which
  sends your text as a normal message and closes the question once it went
  through (`sendQuestionAsMessage`). If that turn is refused (budget, a folder
  held by another agent) or fails, the question stays open with your text and
  the reason.
- **Non-blocking**: it can be dismissed. One asked while an agent drafts an
  artifact is saved in its history as an assumption, with the recommended
  answer.
- **Delegated**: an agent can answer for you, with optional hints and a model.
  Its answer counts as yours, and the asking agent is told an agent gave it. A
  delegate that answers nothing is nudged once, then fails. Answering yourself,
  or taking it back, stops the delegate, and a delegate's own question is never
  delegated again.

### Held, saved, then delivered

1. Answering holds the answer for five seconds, with Undo (`holdAnswer`), on
   Home, the Overview and in a chat alike.
2. Then it is saved. While the same agent still has another question waiting on
   you, it says **sends with the rest** and can be taken back.
3. The answers reach the agent in one turn once it has no open question left
   (one handed to a delegate still counts).
4. They are marked delivered once that agent's process runs, one agent at a
   time, so a reload or a provider error never offers them again.

Answered and delivered are two facts: an answer saved but never sent reads not
delivered, with Retry, when you open the session.
