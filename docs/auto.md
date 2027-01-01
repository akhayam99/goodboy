# The Lead

> **Read this when** you touch anything of the Lead, the Auto agent in code, and
> need the page that holds it, or the words screens and code use for the same
> thing. **Not for** the tables and the scheduler behind it
> ([auto-tree-registry.md](architecture/auto-tree-registry.md)) or what a role
> is ([concepts.md](concepts.md)).

## Pages

The run on screen:

- [starting.md](auto/starting.md): **Start a run**, moving an agent to the Lead,
  rebase conflicts, what a start stores, which window runs a tree.
- [chat.md](auto/chat.md): the Lead's chat: head, box, rows of agents, cards
  that ask, the plan card, the live row.
- [children.md](auto/children.md): one agent: its line, name, number, result,
  page, and a message typed to it.
- [lead-page.md](auto/lead-page.md): the **Agents** view, the state words, the
  ⌘K rows.
- [messages.md](auto/messages.md): a message to the Lead: queue, Edit, Send now,
  files.
- [attachments.md](auto/attachments.md): which images an agent gets.
- [workflows-and-plans.md](auto/workflows-and-plans.md): a run on a workflow, plan
  approval, the **Next step** card.

What it may do, and what stops it:

- [permissions.md](auto/permissions.md): the five levels, permission rows, asks.
- [stops.md](auto/stops.md): what blocks a tree, Retry, caps on returns, how
  many agents run at once, deleting.
- [limits.md](auto/limits.md): the spend limit and every number of money.
- [launch-guard.md](auto/launch-guard.md): dependencies and protected files.
- [publish.md](auto/publish.md): when a push, a pull request or a merge waits
  for a yes.
- [pushing.md](auto/pushing.md): how Goodboy pushes, force push and its undo.

How it hands out work:

- [blocks.md](auto/blocks.md): the `<<auto>>` block, each action, refusals, the
  text the Lead reads.
- [roles.md](auto/roles.md): the jobs, their commands, the Lead's own tools, the
  Reviewer, the Scribe, the Git job.
- [returns.md](auto/returns.md): the brief an agent reads, how it comes back,
  helpers.
- [results.md](auto/results.md): changed files, checks, the outcome line.
- [projects.md](auto/projects.md): the `mount` block, the folder an agent works
  in.
- [providers.md](auto/providers.md): which provider and model an agent runs on.
- [browser-work.md](auto/browser-work.md): a Scout that works in a browser tab.

## How the Lead works

The Lead answers questions and searches the code by name and pattern, but never
reads code itself: a Scout reads and reports. It hands the work to agents of the
right role, with a model the app picks for each, waits for their results, reads
them and goes on. Agents started by hand keep working beside it.

Each Lead is an Auto tree: the root agent (role `auto`) and the children it
delegated, created at the start. Its phase, generation and spend cap live
in `auto_trees` ([architecture.md](architecture.md)).

1. Everything Auto must read is a row of the tree's outbox: a `user` message, the
   `results` of a batch, a `refusal`. Even the goal is queued there.
2. A delivery claims the pending rows and runs one Auto turn with them.
3. Auto ends the turn with at most one `<<auto>>` block, which the runtime
   applies: admit children, answer, stop, mount a project, or finish.
4. Admitted children start while a run slot is free and settle back to Auto; the
   next delivery carries their results.

A stop moves the generation on, so a late answer for an older generation writes
nothing.

The level of initiative is the rule for everyone
([auto/permissions.md](auto/permissions.md)). The engine reads its rows on every
launch, publish, admission and finish (`readLaunchPermissions`,
`readPublishPermissions`, `readAdmissionPermissions`, `readIsLeadClosing`), and a
message reaches the Lead while its agents work.

## Names

The engine keeps the name auto in code; the screens never say it for the unit of
work. Read this before a rename.

- **Run led by a Lead**: an Auto tree, `auto_trees`, `features/auto/`,
  `store/runtime/auto/`. It is a row of the one **Runs** entry of its session,
  "Lead", or "Lead · plan X" when it follows a preset (kind `auto`, worded by
  `runKindLineOf`).
- **Lead**: the root agent of the tree, role `auto` (`NAMES.role.auto`).
- **Lead asks you, permission rows**: the preset of the level, and the pull
  request row from `reach.pullRequest`.
- **Older run, "Workflow · Orchestrated"**: `session_workflows` with
  `execution_mode`, kind `orchestrated`. It is a read only note and nothing
  starts it again ([features/workflows.md](features/workflows.md#older-runs)).
