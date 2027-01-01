# What the Lead does itself

> **Read this when** you change the model or the tools of the Lead, when it
> hands work to an agent, or the small change that ends a run with no Lead turn.
> **Not for** the block it ends a turn with ([blocks.md](../blocks.md)) or the
> small text edits it sends ([blocks.md](../blocks.md#edit)).

## Its model

On Claude a new Lead starts on Sonnet 5.5 at medium effort (the `auto` slot is
the `standard` rung of the effort ladder). A model set for the Lead role in
Settings, or picked on one Lead, wins. The pick is saved on the agent row.
`startAutoTurn` reads the session's saved picks (`loadAgentPicks`) before every
Lead turn, so the pick holds after a restart. When that read fails no turn is
sent and the run is blocked with the error. The read counts toward the 20 second
start deadline: a read that is still out then refuses the turn before anything
is sent, and its late answer starts nothing. A read that began before a pick was
saved is dropped (`sessionReads.picks`), so a cleared pick never comes back.

## Its tools

The Lead orients and hands the reading on. On Claude its tools are `Grep` and
`Glob` (`LEAD_SEARCH_CLAUDE_TOOLS` in `providers/cli_args.rs`), and the prompt
caps it at three searches a turn. `Read` is added only on a turn whose message
carries a file the user attached (`isAttachmentReadNeeded`, set in
`readTurnStream`), so the Lead can open that file and nothing else. The Claude
CLI has no per-turn cap on a tool, so the app drops the tool instead of counting
calls: a Lead that wants to read code has no way to, and sends a Scout (or a
Reviewer for a diff or pull request) that reads in its own context and returns a
summary. It has no shell and never edits a file itself: a typo or a short wording
goes through the `edit` block, which the app applies and commits
([blocks.md](../blocks.md#edit)). On the other providers the CLI keeps its
read-only mode, and the prompt carries the same rule.

## What goes to agents

The size rule in its prompt (`packages/core/src/auto/prompt.ts`) says what goes
to agents. Long work (many files, or more than about 10 minutes), parallel work
(two or more independent parts), work that needs its own isolation (a new branch
or worktree, a history rewrite, a push, a pull request) and work that needs
another model (a heavy plan, a review of a large diff) is handed over. A small
change is at most 2 known files, about 30 changed lines, no new file, no
dependency and no protected file.

No level forces a Planner: the Lead writes its own plan for three or more jobs
in order, two repos or two writers, and a Planner is only for a deep plan the
user asks for.

A block that puts a Planner or a Reviewer beside a writer the Lead weighed
`light`, or a second Planner beside the first in the same block, starts anyway
and the Lead is told it was more agents than the work needs (`crew_too_big`,
`floorRefusalsOf`, [advice](../blocks.md#what-the-app-changes)); the floor reads
one block, never a later one, a replay or a propose block.

## A small change ends without the Lead

The Lead hands it to one agent (Implementer, Docs, Tester or CI fixer) alone, at
every level: no Planner, no Reviewer and no Lead turn after it. The app decides
solo from the facts (`runMoveOf`), not from a weight the Lead writes: the agent
is a writer with no `publish`, no other agent is open or in its batch, and a
continued agent (`retryOf`) counts as the same agent. Its stored result must
also measure small (`isSmallChange`): at most 2 files it changed itself and 30
committed lines (none means not measured), no file moved outside its job, no
remote moved, and no check failed or asked for and not run. A result with no
measure never ends the run. The run ends only when this writer, with its
continuations, is the only agent started since the latest user message
(`readLatestUserAt`, the newest `user` outbox row of the generation), and it
reads no plan: no plan step (`planRevision`) and no artifact. The Lead can also
say more follows with `"more":true` on the child. So the first small step of a
longer job, a writer after an investigator for the same message, and a writer
the user wrote past all reach the Lead. An agent that settled before the latest
user message does not count, so a second small change after a new message ends
the run too. Results of another agent that still wait for the Lead stop it as
well: the Lead hears them first.

When the small change is done, `joinReady` settles it without a results row and
`advancePhase` moves the tree to `done`, or to `finished` when the Lead closes
the work (`isSoloFinish`). A failed, blocked or stopped solo agent, or one that
completed with a `not_ok` or `blocked` verdict (`isDeclaredNotOk`), wakes the
Lead as usual: the Lead continues the same agent once with the reason, and when
the continued agent is ok the run ends. A second not ok, a declared one
included, is refused `second_not_ok` so the Lead asks you (`isSecondNotOk`); a
retry from you is never refused. A message from the user after it wakes the Lead
too. The plan gate for a writer only applies to a writer that reads a plan
artifact, so a solo writer never waits for a plan.
