# Add or change a command

> **Read this when** you add a command to the map, change its risk, its undo or
> its phrases, or `commandMap.coverage.test.ts` fails. **Not for** how a plan
> runs the command, see [plans.md](plans.md), or how the model finds it, see
> [tools.md](tools.md).

## One command, four fields that matter

- **Arguments** are typed by kind (`session`, `project`, `pullRequest`, `agent`,
  `place`, `text`, `number`, `money`, `choice` and the rest). An object argument
  arrives as `{ spoken }` or `{ from: "stepN" }` (steps count from one) and
  reaches `run` as ids, through the `ResolveArgs` port. A command never reads a
  name.
- **Risk** is derived by `riskOf`, the strictest of four: what the command
  declares, the floor of its effect (delete, host, send, permission and spend
  are always `confirm`), the floor of a wrapped registry action (a `confirm` or
  a `danger` group is `confirm` unless the action has Undo), and the floor of
  its id: a push, force, merge, delete, remove, send, message, answer, allow or
  raise verb, `createPullRequest`, or the closing of a pull request or a mount,
  is `confirm` whatever the command declares and whether or not it has Undo.
  Closing a panel, a pane or an agent is not.
- **Undo** is `toast` (the wrapped action already registered one on the undo
  stack), `{ inverse }` (the outcome carries the arguments of the inverse
  command) or `none`.
- **Outcome** says what was touched or created, so a later step can say "that
  one", or says why it failed in plain words.

A command that depends on the state it finds can also ask at run time
(`confirmNow`): archive asks only when agents are running. A `setting.set` of
`afterMerge` or `resolveOnGithub` always asks, and its undo does not
(`canUndoUnasked`).

A command can hand its step to another command once the arguments are resolved
(`movesTo`, applied by `settledCommandOf` before `pre`). `record.launch` on an
issue that has a session becomes `record.openSession`, which opens at once.

## Run without a question

A command can skip the question it would ask: `canRunWhenSaid`, on
`session.start`, `session.startRun` and `home.answer` only. `saidStepOf`
confirms the step by the phrase itself when the phrase was held or typed
(`isOpenMic` is false) and `isSaid` finds the goal in the words of the person. A
goal with words nobody said, an open microphone or a plan with no phrase asks as
before. Never set it on a command that merges, pushes, deletes or allows.

`home.answer` is the only command that sends and may skip the question. All of
these must hold:

- The talk key was held. `isHeldKeyOnly` makes `saidStepOf` ask for `isHeldKey`,
  which `startPlan` sets for a held phrase only. A typed phrase, an open
  microphone and a step the model chose all ask.
- The words are one answer of the card, all of it, or its place
  (`replyOptionOf`). Part of one answer asks for a yes, and part of two asks
  which one.
- The card was in view for `DECISION_KEYS_AFTER_MS` before the words began
  (`inViewSinceMs` and the `startedAtMs` of the phrase).
- The answer goes to `holdAnswer`, so Undo works for five seconds.

`homeRouteOf` matches the words on this Mac before any model reads them.
`lead.answer`, `lead.allow` and `plan.approve` ask as before.

## What the person saw

A command that writes what the user saw declares `seen`: the card computes it
when it is shown (the plan version, the question, the send count, the limit, the
agent state) and the step keeps it until the yes. The run compares it with the
store and refuses in plain words when it changed. A run with no seen value
refuses instead of reading the store again. Every confirm has a second guard
with no declaration: the step keeps the text of the question (`askedText`), and
`gateStep` refuses when the text it would show at the yes is another one. A
question asked in one workspace is hidden in another (`askedIn`, `planHereOf`).
An undo is a new decision: both undo paths (`registerUndo`, `undoHistoryEntry`)
read the inverse's `seen` at the moment of the undo and run it under a key of
its own (`runInverse`). A command that needs data the store loads lazily
declares `prepare`, which runs before the arguments resolve.

## Words that start a command

Every command carries `phrases`, at least one Italian and one English way to say
it, and may add Spanish, French and German. A test requires them and fails when
two commands share one. The fast lane (`features/commands/fastLane/`) matches
the phrases of a command that needs no name, and the `{slot}` phrases in its
`patterns/` folder for the rest; the resolver does not read them. A phrase that
names an example object stays out of the fast lane, so "delete the parquet
session" never deletes the session on the screen. An argument marked
`isOptional` may be absent (the reason of a denial). A wrapped action that
offers choices (a settings page, a model) takes the spoken choice and fails in
plain words when the screen does not offer it.

The start words of a typed phrase come from `COMMAND_STARTS`, the first word of
every `phrases` entry, less the words that are not verbs.

## The fast lane

`matchFastLane` runs a short phrase with no model. It folds accents and case and
drops fillers at the edges. A phrase with a joining word, a comma inside an
object slot or a bulk word goes to the model. The patterns compile once per
command list, with no regex on input. The longest one wins. A tie between
commands, or a name that resolves to nothing, goes to the model too.

`understandUtterance` is the one router: the fast lane, then `ports.understand`,
then `runVoiceLoop`. `settleGuessedSteps` cleans what a model planned: a
repeated step goes, and a plan that starts with a confirm verb but holds no
confirm step is dropped (`isConfirmVerbMiss`).

- **An issue key**: `retargetIssueStep` moves the step to the command that owns
  the key. A linked key is `task.*`, another one is `record.*`, never a session.
  `issueStartStep` moves a start that names only a key to `record.launch`.
- **A site**: `siteAskOf` finds one of `KNOWN_SITES` behind a verb that goes
  there, and a phrase that is only that opens it with no model. `openSiteInView`
  returns true only when `isSiteInView` finds the tab in the panel, so the step
  is never done before the page is in front.
- **Twins**: buttons a person can't tell apart by their words share one voice
  front (`frontCommand`), which runs whichever member the object offers.
- **Nothing fits**: `nearestCommandsOf` scores the phrases of the map and gives
  the two nearest. A pick runs for the same heard phrase only.

## Three ways to wrap

- an action of the registry with a target made of ids only
  (`commandFromAction`);
- a destination (`commandFromDestination`);
- an existing executor or store write (`commandFromStoreWrite`).

The Lead and agent commands reuse the handlers the phone companion already
trusts (`decideShim`) and pass them the seen value of the step, never the
version found at run time, with the plan and step as the action key. A Lead
argument resolves to the Lead of the named session: the live one first, a
clarify when two are live, never the first tree in the list.

A row whose facts a component builds gets a builder on the store side that reads
the same data and binds the same registry actions, such as `diffTargetOf`,
`worktreeTargetOf`, `branchTargetOf` or `taskTargetsOf`. An action whose choice
depends on the store (`task.moveTo`) reads it through the `choice` callback of
`commandFromAction`, which gets the state.

## The map is covered by a test

`commandMap.coverage.test.ts` lists every plain registry action, every kind that
builds actions from facts (`adapted:<noun>`), destination, menu id and shortcut,
plus every store-only write in `commandMap.storeOperations.json` (`store:<op>`),
the ones no button, menu or shortcut reaches. Each is mapped, or listed in
`commandMap.exclusions.json` with a reason from a fixed list or "covered by" an
existing command. A new one in neither fails. A covered pair whose labels share
no word needs a one-line why in `commandMap.coveredWhy.json`, and a why with no
pair fails.

The reason "not by voice: a misheard change costs too much" is kept for the
permission mode and force push keys only.

An action that works on a selection only an open view holds (a diff hunk, a file
row of the tree, a draft line comment, a commit row of the history plan, a next
step card of a session, a row of a menu, a link, a decision or a check in a
list) is excluded with the reason that says so: the voice opens the view, the
keys there do the rest. The one exception is the Next step card: `useVoiceMoves`
registers the cards on screen (`registerShownMoves`), and `suggestion.run`,
`suggestion.notNow` and `suggestion.talkWithAuto` act on them.

`commandMap.confirmGate.test.ts` drives every confirm command and checks nothing
runs before yes.

## Settings, the board filter and reminders

- `setting.set` reads its keys and options from `VOICE_SETTINGS`: a workspace
  part over `fieldDef` and `applyWorkspaceSettings`, and an app part over the
  stores the settings rows use. The inverse carries the old value.
- `reminder.create` and `capture.add` share `captureAddCommand`, and the first
  one forces the reminder kind.
- `browser.reload`, `browser.back` and `browser.forward` act on the tab of
  `browserLiveTabOf`: the named session, or the browser panel on screen.
  `browser.openLink` follows links only, and `browser.clearSite` always asks.
- `session.create` puts the goal in `sessionStartDrafts` and starts nothing:
  `EmptySessionStart` shows it until **Start**.
- `project.updateMain` calls `pullRepoBases`, the action behind the pull of the
  Projects panel. It takes one named project or every repository of the
  workspace, and is `act` with no undo: `checkout_update_base` only fast
  forwards main and never forces, which is why the panel asks nothing either. A
  project where an agent writes on the base branch is refused with the reason
  (`checkoutWriterOf`), from every door. The answer holds one line per project
  from `pullBaseSummary`. A phrase that read text from outside still asks first.

## Where the code is

Types and wraps are in `apps/desktop/src/features/commands/`. The map is in
`features/commands/map/`, one file per command and one array per area.
