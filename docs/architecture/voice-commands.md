# The command layer

> **Read this when** you add a command a plan can call, change how a plan runs,
> or add an action, a place or a shortcut that the command map must cover.
> **Not for** how a store action is written
> ([typescript/state-writes.md](../typescript/state-writes.md)). The other pages
> are listed in [architecture.md](../architecture.md).

A command is a typed, named thing the app can do without a click. It sits above
the action registry and never replaces it. The voice never clicks the DOM: it
runs commands, and only commands.

## One command, four fields that matter

- **Arguments** are typed by kind (`session`, `project`, `pullRequest`, `agent`,
  `place`, `text`, `number`, `money`, `choice` and the rest). An object argument
  arrives as `{ spoken }` or `{ from: "stepN" }` and reaches `run` as ids,
  through the `ResolveArgs` port. A command never reads a name.
- **Risk** is derived by `riskOf`, the strictest of three: what the command
  declares, the floor of its effect (delete, host, send, permission and spend
  are always `confirm`), and the floor of a wrapped registry action (a
  `confirm` or a `danger` group is `confirm` unless the action has Undo).
- **Undo** is `toast` (the wrapped action already registered one on the undo
  stack), `{ inverse }` (the outcome carries the arguments of the inverse
  command) or `none`.
- **Outcome** says what was touched or created, so a later step can say "that
  one", or says why it failed in plain words.

A command that depends on the state it finds can also ask at run time
(`confirmNow`): archive asks only when agents are running.

Every command carries `phrases`, at least one Italian and one English way to
say it, which the resolver sees and a test requires. An argument marked
`isOptional` may be absent (the reason of a denial). A wrapped action that
offers choices (a settings page, a model) takes the spoken choice and fails in
plain words when the screen does not offer it.

## Four ways to wrap

- an action of the registry with a target made of ids only
  (`commandFromAction`);
- a destination (`commandFromDestination`);
- an existing executor or store write (`commandFromStoreWrite`);
- a new action with no functions in its target, written once and used by the
  button too (not started).

The Lead and agent commands reuse the handlers the phone companion already
trusts (`decideShim`): they take the version they find in the store, so a
spoken answer or Allow acts on what the screen shows at that moment.

## How a plan runs

`startPlan` stores the plan, reads the screen once, and `runVoicePlan` walks the
steps one by one. For each step it resolves the arguments once and keeps the
ids on the step, checks `pre`, pauses on `needs` for a clarify or a confirm,
then runs through `commitAfterConfirm`. A confirm command cannot run without an
explicit `confirmStep`: the executor throws if it is asked to. The first failure
stops the plan, the later steps are skipped, and `retryStep` reruns only the
failed step on its stored ids. A retry of a confirm step asks again. A new plan
or `cancelPlan` invalidates the claim of the old one: steps that have not
started are skipped, a step that is running finishes and reports into the
history. Every action names its plan id and step index, and an answer for an
old plan id is dropped.

The history is written after each outcome through `writeHistory`, the one
function that owns its storage. `undoHistoryEntry` undoes an entry through the
undo stack.

## The map is covered by a test

`commandMap.coverage.test.ts` lists every registry action, destination, menu id
and shortcut. Each is mapped, listed in `commandMap.exclusions.json` with a
reason, or listed in `command-map-pending.baseline.json`. A new one in none of
the three fails. The pending file only shrinks: a key that gets a command must
leave it.

## Under the hood

- Types and wraps: `apps/desktop/src/features/commands/`; the map is in
  `features/commands/map/`, one file per command and one array per area
  (`navigationCommands`, `sessionCommands`, `leadCommands`, `terminalCommands`,
  `lookCommands`, `voiceCommands`).
- Slice and executor: `apps/desktop/src/store/slices/voice/` (`runVoicePlan`).
- Test double for the resolver and the test commands: `resolveArgsDouble` and
  `voiceTestKit` in `src/test/storyHarness/`.
