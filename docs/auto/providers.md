# Lead providers and routing

> **Read this when** you change where the Lead or one of its children may run,
> or how each helper's provider and model is picked: the weight and effort the
> Lead gives, the guards on a pick, a pick that moves, or the routing a helper keeps. **Not
> for** installing or connecting a provider ([providers.md](../providers.md))
> or the provider pool of a run ([workflows.md](../workflows.md)).

## Where the Lead and its children run

Auto and its children run on every connected provider, for every job except
two. The git job runs only on Claude, the one CLI whose shell can be limited to
git commands. The routing leaves the other providers out for it (`autoChildPool`,
`isAutoGitConfined`) and says "cannot limit its shell to git commands". A Scout
that works in the browser never runs on Codex, Copilot or Cursor, where a reading role
can't call Goodboy: Codex's read-only sandbox refuses the socket (`Operation not permitted`),
Copilot denies the shell (`--deny-tool=shell`) and Cursor's plan mode rejects every command.
The routing takes the next provider (`BROWSERLESS_PROVIDERS`, cause `no-browser`), and with no
other the Lead gets that reason to pass on. A job
carries its limits (what it may change), not the provider. Where a CLI offers a
read-only or a sandbox flag, the app passes it. Where it does not, the job runs
on its brief alone, and the scope check (`scopeVerdictOf`) notes any file
outside the job's kinds and files a handover, leaving the files in place; see
[results.md](results.md). The composer lists every connected provider; with none
connected, `autoUnavailableReason` says "Connect a provider to use the Lead."
`turn_spawn` still refuses a child turn that carries no role, and the git job on
a CLI that cannot limit its shell to git commands.

## The Lead names a weight and an effort, the app picks

The Lead gives each child a role, a `weight` (light, standard or heavy, written
`difficulty` by an older Lead) and an optional `effort`, and leaves `provider`,
`model` and `modelReason` out; the app picks. A turn without a weight asks for
standard. The prompt of every turn carries a weights menu (`weightsMenuOf`):
for each weight, the model of that weight on each provider that can run now, the
efforts it offers and its default effort. The spec reads `effort` only when it is
an effort level (`isEffortLevel`); any other word is dropped, stored as
`effortIgnored` and said on the decision line. The spec still reads
`provider` and `model`, so an older Lead block that carries them is checked as
below.

## Which model a helper gets

`resolveWeight` takes the models of the asked weight on each provider that can
run and keeps the first by the rule ([routing.md](../providers/routing.md#candidates)).
The effort never changes the model: it is chosen after, from the asked effort or
the default of the weight (heavy high, standard and light medium), and lowered
to the nearest level the model offers. A role pin does not steer the pick.

## Checking a pick

`resolveChildRouting` builds the candidates for the child's weight
(`buildCandidates`, scope `helper`). With no named model it takes the best
by the rule (`resolveWeight`). A named pick is checked (`checkPick`): one that
passes runs as sent and keeps the Lead's line, and one a guard removes moves to
the best candidate, and the reason says so ("The Lead asked for Cursor Sonnet 5.5: cannot block Cursor's pushes yet, so read-only jobs only. Standard · Sonnet 5.5 · Claude · effort medium. First in your order, 50% used.").
The weight never moves by itself: when no model of it can run, the refusal
names the weight and offers the nearest weight that can.

The decision line of a weight pick reads weight, model, provider and effort, then
why the provider came first, then a word on the effort when it was not asked,
was lowered or was ignored.

The guards: Off, not connected, out of room, cooling down, the writer's family for a review, and a provider where a helper of the same role
did not start in this tree.

- A preset step lock (`stepLock`) wins over all
  ([starting.md](starting.md#what-a-start-stores)).
- The session composer's model steers the Lead only, never a helper.
- A reviewer is routed against the family of the writer of the revision it reads
  (`writerFamilyOf`: that delegation's stored pick, else the owner's); with no
  writer artifact there is no family guard.
- The pick is always by order: `bestCandidate` skips a provider only at a real
  reading of 80% or more, never on an estimate. `selectCandidateInputs` keeps the
  limits reading for room and drops it only when it says reached and the provider
  ran clean since (`providersProvenOpen`). Only Claude and Codex report limits. A
  row with no reading is written "no usage reading", never as a percent
- When nothing passes, `childRoutingRefusal` names each connected provider with
  its reason (usage limit until a time, budget reached, no visible model, reading
  roles only) and points to Workspace, Models.

### A start that failed

An attempt that ended `kickoff_failed` or `model_not_available` is the trace the
next pick reads, and so is a move off a provider for `model_not_available`.
`failedStartsOf` lists those providers for the role in the current generation,
and `resolveDelegateChild` and `recheckQueuedRouting` pass them as
`failedStarts`, so the next helper of that role starts elsewhere (cause
`failed-start`).

- A retry of a helper that did not start drops the failed route: `prepareRetry`
  copies neither pick into `requested` when it names that provider, and no
  `agentLock` holds it.
- Continuing a helper that ran keeps its lock even if a sibling did not start.
- A queued helper whose provider did not start and that has no other left settles
  `blocked` with the refusal instead of starting there.

## A provider that stops mid-work

A helper whose run ends for a provider reason moves to an equivalent model of
another provider and goes on, in the same delegation, with no word from the
person and no wake of the Lead (`failover/tryFailover.ts`, `launchFailover.ts`).

- Classes that move it: `authentication` (signed out), `usage_limit` (quota),
  `rate_limit` and `unreachable` (`PROVIDER_FAILOVER_CLASSES`). Failing tests, code
  errors, refusals and a missing closing line never move it
- The failed attempt ends `failed` with the reason `provider_failover`, and one new
  attempt starts in the same transaction (the close nudge pattern): the same child,
  the same worktree, the run slot kept, the attempt counted. A revise delegation
  does not move
- The router picks again for the same role, weight and effort with the provider
  that stopped left out (`failedStarts`), and the reviewer's family guard holds.
  The new pick and one line, "moved Scout from Claude to Codex: signed out", go into
  `routing_json` (`failovers`). The same transaction moves the provider, model and
  effort of the agent row (`moveLiveAutoDelegation`). After it commits, the store
  follows (`noteAgentMoved`) and the other windows read the row again. The Lead reads the line in the delegation result
  (`DelegationResultV1.failovers`) when it settles
- The transcript of the helper says the move in one line, "Cursor is signed out.
  Moved to GPT-5.6 Terra on Codex.". `foldProviderMoves` puts it in place of the
  refusal when a later run, or the recorded move, is on another provider. The raw
  error and the processes the refused try left running open under it, with **Sign in**
  while the provider is signed out. "refused this run" shows only when nothing took over
- The new provider has no session of the old one, so the kickoff
  (`composeFailoverKickoff`) holds the brief, the reason, the files still in the
  worktree and the tail of what the helper said last
- A pinned or locked route (`source` pin, or the agent's `routing_lock`) is never
  moved, and after 2 moves (`MAX_PROVIDER_MOVES`) the helper stops moving
- When nothing can take it, or a move is not allowed, the attempt waits with
  `isHeld` or no pick and the person gets one notification naming the provider to
  sign in to (`askToSignIn`, once per attempt). The attempt then sits out of the
  launch pass with no timer and no probe of its own. Each runtime tick asks the same
  picker (`failoverPickOf`) again, and the attempt starts when another provider of
  the same weight can take it, still within the 2 moves, or when the original
  provider turns usable (the probe at its reset time, or the person's sign-in). A
  locked route or a reached cap waits for the original provider only
- `model_not_available` moves once (`MAX_MODEL_REFUSAL_MOVES`), to the next provider
  in the user's order, with the same quiet line ("its model isn't on this account").
  `tryFailover` checks that a pick exists before it starts the attempt, and does not
  call `reportProviderFailure`: the provider is healthy, the model is not allowed.
  A second refusal, a pinned route or no other provider ends the delegation
  `failed` with the reason `model_not_available`, and a held move for this cause
  never restarts on the same provider
- The provider is marked at once (`reportProviderFailure`), so the next pick
  skips it and the move happens immediately. A pick runs one fresh availability
  check first only when the state is older than 5 minutes

## The routing a helper keeps

`routing_json` (typed `AutoRouting`, built by `storedRoutingOf`) holds the pick,
the reason, `source` (lead, pin, rule, fallback, lock), the cause of a moved
pick, the Lead's `modelReason` and up to 18 weighed candidates without rates,
struck rows last. A weight pick also holds `weight`, `effortAsked` (null when the
Lead wrote none) and, for an unknown effort word, `effortIgnored`; the reason is
its decision line and the Lead reads it in the receipt of the delegation. Tell
a Lead pick from the rule by `source`, never by `requested` (what the Lead asked
for). A helper that moved also holds `failovers`, one line per move. Rows without these
keys, `source` pin included, still read.

## Picks that change later

- **Queued.** A queued child is checked again when its slot frees
  (`recheckQueuedRouting` in `launchChildren`). If its provider went Off, out of
  room, into cooldown or over budget, it starts on the best candidate (source
  fallback) with the cause and new candidates stored; `modelReason` stays. The
  recheck keeps the reviewer's family guard, the stored weight and the effort the
  Lead asked for. It never ran, so this is no swap.
- **Continue.** A retry with a task, or a message from the person, keeps the
  agent's provider, model and `modelReason` (`agentLock`). A cooling provider
  refuses it with the time to send again (`agentLockWait`).
- **Plain retry.** With no task it picks again: the stored pick is offered as the
  Lead's and moves only when a guard removes it.

## The pool

A tree's pool is the run pool when there is one, else the workspace pool (the
providers the Models page policy does not turn off), else every allowed provider
(`autoChildPool`, `runProviderPool`).
