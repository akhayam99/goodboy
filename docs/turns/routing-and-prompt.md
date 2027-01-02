# Route and prompt

> **Read this when** you change the order in which one turn takes its provider,
> model and effort (retry, your pick, the agent's own), which run the model chip
> names, or what the prompt and system prompt carry. **Not for** how Auto picks
> among providers ([providers/routing.md](../providers/routing.md)), an agent's
> first message ([handoffs.md](handoffs.md)) or the per-provider flags
> ([cli-flags.md](../providers/cli-flags.md)).

## Which provider and model

The route is resolved once per turn, in this precedence: a fallback retry, a
model the user explicitly picked for this turn, the workflow node's routing,
the turn override, then the agent's own pin. `resolveProviderForTurn` then
applies limits and cooldowns.

- When every provider is over its limit, the turn does not start and says so.
- When budget moved it to another provider, the transcript carries a notice.
- A turn that ran on anything other than the model the user picked raises a
  warning notification naming both.
- A disconnected provider with no bound API key stops the turn with a connect
  prompt instead of spawning.

`runRouting` records the route that ran per run (agent and run id) the moment
the run id exists: provider, model and the effort flag passed (null when
none). `executedAgentRouting` reads an agent's newest run from its telemetry
and falls back to that record, so the chip names the running model before any
usage lands. It answers nothing when the agent row names a newer run this window
has not read, so an older run never speaks for it. Telemetry has no effort, so effort always comes from
`runRouting`. The record is memory only and evicted with the agent; opening a
session seeds it from the turn spans (`seedRunRoutingFromSpans`), and a record
a live turn already wrote wins.

`agentRoutingOf` is the one answer to who runs an agent: the turn that runs now,
else the last turn, else the choice for the first one. The choice of a Lead
child is the routing of its newest delegation (`chosenAgentRouting`), of any other
agent its row. A surface that names the provider or model of an agent reads it
through `useAgentRouting` or `useAgentRoutings`, never from `providerOverride` or
the last ended span. Before the first turn nothing is recorded: the message box and the
page head then ask `nextTurnRoutingOf` (the choice, the pick in the box, the default of
the session), so the head names the model the box will use.

## What the prompt carries

`renderHandoff` (`@goodboy/core`) owns the stacking. From the composed message
out it adds the context slots, the child routing menu (never for a Lead
child), the cluster boundary,
the goal attachments, the prior turns and the verbosity line, then places the
guards and the kind prompt per provider. A retry carries what the earlier
attempt had done right after the request
([failure-and-fallback.md](failure-and-fallback.md#a-retry-of-work-already-started)).

### The linked Figma frame

A session with a linked frame (`figma_frame` in `context_slots`) gets one line
after the shared context (`figmaFramePromptLine`), for every agent and for the
Lead. The line always carries the url, the file key and the node id, so the
link reaches the Lead and every child whatever the provider can do.

The rest of the line depends on `figma_reach` and then on Goodboy's own reader
(`figmaFrameAccessOf`, three answers). The provider comes first: when the run has
the server, the line names the figma MCP read tools and no writes, and a Lead is
asked to copy the link and node id into the task of an agent it hands design work
to. Only when the run has not (not connected, Cursor Full access, or a
repository rule that blocks MCP) does Goodboy read the frame itself.

The reader opens the frame in a hidden tab of the workspace's browser profile,
where the user is signed in to figma.com, waits for the page, takes its text and
a picture of the view, and closes the tab (`readFigmaFrameInBrowser`). Both go to
the session as goal attachments (`figma-frame-<file>-<node>.png` and `.md`), so
they sit with the files the composer attaches and survive a restart. The line then
names the two paths and a Lead copies them into the task of an agent it hands
design work to. A picture that comes back blank (empty, not a png, or a few hundred bytes) is never attached: the text file says "Image not captured, text only." and the line names only the text path. Linking a different frame, or removing the link, deletes the files of the old one, so the Lead and the children read only the current frame. The read runs once per session and link: the next turn, the
Lead's and every child's, finds the files and reads nothing. A turn waits for it
at most about 40 seconds.

When the read fails the line says why (`figmaReadFailureText`: not signed in, no
access, network, nothing readable, not saved), tells the agent to go on without
the frame and not to repeat the reason, and never says that agents cannot open
Figma. The user sees the same reason once, with one action, next to the Figma
chip (`FigmaReadNotice`). A failed read is not retried by the next turn: the
action reads again, and when that read succeeds the Lead gets a short follow-up message through its agent queue (`deliverFigmaFrameToLead`), so the user sends nothing. A late answer for a link that was removed or changed, or
for a read that a newer one replaced, is dropped (`figma-reads` slice).

`figma_reach` is true for Claude when the run config holds a Figma server: the
user's `.claude.json` `figma` entry (the worktree's own entry, else the owning
repository's, else the user's), or the `figma` plugin installed in Claude Code
(`installed_plugins.json`, then that plugin's `.mcp.json`, kept under the key
`plugin:figma:figma`). A Figma connector added in claude.ai is not a local
server, so a strict run cannot load it. For Cursor it is true when
`cursor-agent mcp list` shows a `figma` or `plugin-figma-figma` server that is not
disabled (a Full access Cursor turn still calls no MCP tool), and for Codex when
`codex mcp list` shows an enabled `figma` server. Any other provider has no gate
and reads nothing.

### History for a turn that resumes no session

Claude, Copilot and the opencode family resume the provider's own session when
the agent's stored session belongs to the same provider (`resumeSessionIdOf`,
read by the prompt and by the spawn). A mount continuation never resumes,
because it runs in another directory.

`isHistoryReplayed` decides per turn who gets a block of prior turns:

- Cursor, Codex, Gemini and the ACP agents (`shouldReplayHistoryAsText` in
  `providerFlags.ts`), on every turn but a delivery to the Lead
  (`isTextHistorySent`). Their block also holds the request being sent. They
  never resume, even with a stored session id.
- Any other provider, only on a turn with no session to resume: a fallback or a
  change of model from another provider, also back to one used before, and a
  mount continuation. Their block stops before the request being sent
  (`turnsBeforeRequest`), so a first message gets none. It also leaves out the
  `step_transition` of that request, which the prompt already carries.
- Never a delivery to the Lead, on any provider, nor a turn Auto delivers
  (`origin: 'delegation'`) on those other providers: Auto writes what they need
  into the message
  ([auto/providers.md](../auto/providers.md#a-provider-that-stops-mid-work)).

The block (`buildPriorTurnsBlock`) is capped at
`PRIOR_TURNS_BUDGET_TOKENS` (`preamble.ts`) and walked newest first. The cap is
32,000 characters on purpose, not a token count: a truer count of tokens would
only send less of the chat.

**Context near the limit.** On a turn that resumes a chat the provider holds,
`contextWarningOf` adds the new prompt to the real count of the last turn
(`lastTurnTokensOf`). With no count, after a change of provider or on a provider
that gets the prior turns as text, it estimates the prompt alone. The limit is the
point where the provider shortens the chat (`chatRoomOf`): `autoCompactWindow` of the
catalog where a model has one (400,000 tokens on the newer Claude models with a window of
1M), else the window of the model. A chat that already holds more than that point counts
against the whole window.

**Keys on a move.** `maskCarriedKeys` is the one door: `buildTurnSpawn` passes it the
finished system prompt and message, so the prior turns, the notes, the plan, the run
ledger and the whole text of a Lead are all covered, on every later turn too. It hides a
key unless this same provider was already sent it (`keysSentTo`, read from the stored
turns, or typed in the message being sent). Words typed for one provider do not count when
a limit moves the turn to another. Two ACP agents, or two custom endpoints, count as two
providers (`companyOf`). When the stored turns cannot be read, the text Goodboy wrote for an
agent is no proof that its provider had the key, so the key is hidden.

A Lead and its agents are read together (`treeKeysSentTo`). A key in a task for an agent
on another provider is hidden, and so is a key in a report that comes back from one. The
provider has it when the person typed it to an agent there, an agent there said it, or the
Lead wrote it in a task while it ran there. A Lead and agents that stay on one provider
see their text as it is. Where a key was hidden, one line says so and tells the agent to
ask the person to type it in its chat.

`keysIn` takes only real key shapes, private keys (also inside JSON, quoted or with
headers), a password in an address, and a label, bold or escaped too, followed by `:` or
`=` with a value that looks like a key. A sentence about passwords or tokens arrives as
written. The stored rows are not changed. Text is cut at a word (`cutAtWord`), so half a
key never passes.

- The first user message is always carried, shortened to a quarter of the
  budget when longer.
- A newest message that alone is over the budget is carried cut, ending with
  `[shortened: n characters left out]`. A fenced block the cut left open is
  closed first (`closeOpenFence`), so an untrusted block never swallows the rest.
  The label of a cut message, or of one that opens with a fence, stands on a line
  of its own, so the fence still opens.
- A gap in the middle reads `[n older turns left out]`, then lists what the user asked in
  them, one short line each, in an eighth of the room. Older ones are counted.
- After the turns comes the work done so far: the files edited and the last commands with
  how each ended, never their output (`workSoFarBlockOf`).
- It returns `{ text, carried, leftOut, isShortened }`, never an empty block
  with nothing said.
- The turns come from `fullTranscriptOf`: the transcript in memory when it is
  whole, else the stored rows joined with the live events not stored yet. A
  chat never opened since the restart carries its history too. If the stored
  rows cannot be read, the turn fails before the spawn.

When a turn moves to another provider, or starts a handoff agent, and something
was left out, `handoffNoticeMessage` adds a note: "Carried over: 6 turns, the
plan, 2 notes; left out: 14 older turns."

### The system prompt

The system prompt is the guards (write scope, session language, connected
integrations, workspace profile) then the agent kind's prompt. Claude receives
it as an appended system prompt. Every other CLI receives it at the top of the
prompt, with the kind prompt fenced as a role boundary.

The session-language guard quotes the operator's last message and, after a
reload, the first message the operator wrote (`sessionOwnWordsOf`, read from
the session's agents by `sessionTranscriptOf`), then the goal slot, then the
title only when the operator typed or edited it. A generated title never fixes
the language. It names the language ("Write every reply, question, suggestion and summary in
Italian.") when `detectSessionLanguage` reads one. It scores stopwords for en,
es, pt, fr and de after cutting code spans, paths and identifiers. Under 3
words, under 2 hits, under 15% hits or a winner less than 1.5 times the
runner-up gives no name, and the rule then names no language. The Auto prompt and the orchestrator brief name it the
same way.

The workspace value `session.language` (**Language** in About you, an ISO code, no row for Auto) wins over detection.
`resolveSessionLanguage` in `@goodboy/core/language` is the one place that decides: a set language, else the detected
one, else none. `sessionLanguageTurnRule` and `sessionLanguageRule` render its answer, so the guard, the Auto prompt, the
title prompts (`titleReplyRulesOf`, checked by `parseGeneratedTitle` against the set language), the Ask system prompt and
the work brief all read it. `loadPreferredLanguage` reads it for the target workspace of the turn, never the current
one. The rule never translates the operator's words, code or commit messages. The slot summarizer stays English by
contract, whatever the language, except its line for the person ([context-updates.md](context-updates.md#the-line-for-the-person)). The Cursor parser holds a half-read "> Auto routed to ..." line
until it ends and emits it as its own `decision_note`, keeping the text around
it as it was.

### The write-scope guard

`buildScopeGuard` is where every agent learns how to get a branch.

- `mount fork` is the one way to make a branch or worktree for a session.
  `git worktree add`, `git checkout -b`, `git switch -c` and
  `git branch <name>` are forbidden, because Goodboy never sees what they make.
- A writing turn gets the rule once the bridge serves and a mount exists. A
  read-only role such as the planner gets the planning half: it names each new
  branch `<type>/<kebab-desc>` and leaves creation to the step that writes.
- A guard that names a worktree or mount forbids linking or copying
  `node_modules`, `.next`, `dist` or other build output from another folder. A
  missing dependency is installed without asking, with the lockfile's command
  (`pnpm install`, `yarn install`, `npm ci`, `bun install`), plus the repo's
  build step when typecheck needs a workspace library's dist. The agent asks
  only when there is no lockfile and no setup command.

### Context slots and role notes

The session's context slots are prepended, filtered by the role
(`ROLE_SLOTS` in `slotRouting.ts`, one entry per role, so a new role does not
compile without one). The role is the step's role, or the one the agent kind
maps to, and it also picks the profile fields. Active `session_context_items`
whose audience names the role follow as "notes for your role". Both are
resolved once per turn. A stored `context.roleMap` is ignored (see
[../versioning.md](../versioning.md), Retired state).

An Auto child of brief version 2 (`briefVersion` in the turn input, from
`request_json.briefVersion` of its delegation, see [../auto.md](../auto.md))
reads only the goal slot. `briefSlotsOf` replaces the role's slots, so the
decisions, open questions, files touched and session summary never reach it;
the profile, role instructions, scope rules, images and role notes stay. A turn
without the version (a hand started agent, an older delegation and its
retries and resumes) keeps the role's slots.

### Steps and size

- A workflow step's first turn carries its predecessors' handoff summaries and
  the step prompt. First means no reply in the whole transcript
  (`fullTranscriptOf`), not only in the part in memory. A retry leaves out what
  the stopped attempt wrote, so a step that moves to another provider in its
  first turn carries the summaries again. It emits
  `step_transition`, flagged `degraded` when the inherited handoff was a
  fallback summary. A fallback rerun does not emit it
  again, and the transcript shows one row for a transition repeated with only
  failure notices between.
- A turn estimated at 85% or more of the model's context window raises a
  warning before it spawns.

## Under the hood

- `scopeGuard.test.ts` pins the write-scope guard text.
- `store.handoff-sent-text.test.ts` pins the exact text sent for Claude and
  Codex.
