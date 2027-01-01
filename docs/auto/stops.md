# What stops a Lead

> **Read this when** you change a guard that blocks or pauses a Lead tree,
> Retry, the caps on returns, how many children run at once, the idle clock of
> a child, or deleting the root agent or the session. **Not for** the spend limit itself
> ([limits.md](limits.md)) or how a returned child is decided
> ([returns.md](returns.md)).

## What stops an Auto tree

The size of a tree never stops it. Agents, attempts and turns are counted and
shown, and a tree with 12 agents, 20 attempts or 30 turns keeps going.

What stops it is money or a loop. **The loop caps are deliberate. Never remove
one, and never raise one to let a tree through.** With no spend limit they are
the only thing that ends a Lead that repeats itself.

These block the whole tree until you act:

- **Spend.** Less than `AUTO_TURN_CEILING_USD` (0.50 USD) is left
  ([limits.md](limits.md)).
- **No progress.** The Lead replied `noProgressStreak` (3) times in a row with no
  next step (`turnGate`).
- **Refusals.** Two Lead turns in a row (`refusalsPerUserMessage`) ended in a
  refused block (`refusalGateOf`, [blocks.md](blocks.md#refusals)).
- **Returns.** Six returns in 30 minutes ([caps on returns](#caps-on-returns)).

These close one piece of work, and the tree goes on:

- **Returns of one chain, a light writer not ok twice, a task briefed again too
  often**: the hand over is refused and the Lead reads what to do instead
  ([caps on returns](#caps-on-returns)).
- **Questions.** A child that asks more than `questionCyclesPerDelegation` (3)
  times ends `blocked`, reason `question_limit`.

The values are `AUTO_TREE_LIMITS` in `packages/core/src/auto/limits.ts`.

### Columns kept and not read

`auto_trees` and `auto_delegations` keep columns from older guards, such as
`turn_delegate_calls`, `refusals_used`, `last_refusal_key`, `hard_deadline_at`
and `deadline_at`. Nothing decides on them. Do not start reading them again.
`message_limit` and `substep_cap` stay refusal codes only so stored refusals
still read.

## Caps on returns

Both lineage caps count from the root of the chain down every branch
(`lineageOf`).

| Cap                    | Value                                      | Counts                                                                                                                                   | Over it                                                                                                                                                    |
| ---------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `returnsPerDelegation` | 2                                          | Returns in the `retryOf` lineage (`returnCountOf`)                                                                                       | The third return closes the child; a `retryOf` in its lineage is refused `return_limit`, and Auto is told to hand the task to another role or ask the user |
| light chain not ok     | 2                                          | Not ok returns of a light writer's `retryOf` lineage (`isSecondNotOk`)                                                                   | The second not ok closes it; a `retryOf` from the Lead is refused `second_not_ok` and the Lead asks you                                                    |
| `rebriefsPerTask`      | 3                                          | Replaced agents and continues with a `task`, in the `retryOf` and `replaces` lineage, with the block's other children (`rebriefCountOf`) | The fourth is refused `task_rebrief_limit`, and Auto is told to ask with a propose block                                                                   |
| `returnsPerTreeWindow` | 6 in 30 minutes (`AUTO_RETURNS_WINDOW_MS`) | Returns and repeats of undecided returns, folded ones not                                                                                | The sixth row carries `isOverWindow`, and `deliverNext` blocks with `AUTO_BLOCK_TEXT.limit_returns`                                                        |

- A `retryOf` or `replaces` may name only an undecided return, the latest agent
  of the task (`targetRefusalOf`, else `retry_unavailable`).
- Children of one block may share a `replaces` to split a task and count as one
  hand over; two `retryOf` of one agent in a block are refused.
- A propose block that waits for you is not refused by the lineage caps; its
  child still names the return. At level 5 it starts at once, so the caps apply.
- The Lead's messages to a working child have no cap.
- The window of six returns holds with a spend limit and without one. Retry
  clears the window mark. A tree blocked on its limit whose limit
  is removed while such a return waits moves to the returns block (`blockTree`
  replaces only a budget block), so it reads Retry, not Raise limit.

## Blocked and Retry

A tree is blocked when a guard stops the next delivery (three answers with no
progress, two refused turns, the budget, six returns in 30 minutes), when the
provider refuses the Lead's turn, or when the Lead stopped answering. A tree
still deciding 10 minutes after its delivery (`AUTO_STALE_DECIDE_MS`) with no
live root run settles from what the run left, or with nothing stored blocks with
"The Lead stopped answering before it replied. Retry sends your message again."
and puts the message back.

No clock blocks a tree. A tree stored with "This conversation reached its time
limit." reads **Failed** like any block, and recovery after a restart leaves it
for the user (`isAutoGateBlock`).

### Block texts

The texts live in `turnGate.ts` ("The Lead replied 3 times with no next step.",
"The run reached its limit.", the returns text). A refusal at the streak limit
has its own text ([blocks.md](blocks.md#refusals)). The text is the stored
`blocked_reason`, so every older wording stays in `LEGACY_GATE_TEXTS`
(`packages/core/src/auto/legacyGateTexts.ts`).

- `isAutoGateBlock` and `isAutoBudgetBlock` read old and new texts alike, so an
  old block survives a restart and an old limit block resumes on a raise
  (`legacyGateTexts.sqlite.test.ts`).
- The tail and the line under a waiting message show an old text in current
  words (`autoBlockShownText`) and keep
  the stored one, so its action does not move (`legacyBlockReaders.test.ts`).

### How a block reads

| Block                 | Word                                                            | Raises                                     | Action                         |
| --------------------- | --------------------------------------------------------------- | ------------------------------------------ | ------------------------------ |
| Any guard but a limit | **Failed** on every surface, never **Blocked** or **Needs you** | `agent-error` (`autoFailedRootsOf`)        | **Retry**                      |
| At its limit          | **Needs you**, reason `limit`                                   | `run-paused-at-limit` (`autoLimitRootsOf`) | Raise the limit, no Retry card |

A failed tree is not a wait for you: `autoWaitRootsOf` counts a plan, a project
ask and a stuck child, on the typed `AutoTreeState`, never a display word.

### A tree at its limit

`isAutoPausedAtLimit` is the one function the word, the glance and the row facts
read, whether the budget is spent or a guard blocked for the budget
(`leadStopOf`). Its row sits under Needs you.

### Retry

A blocked tree writes nothing while it waits, and resumes by itself only after a
budget block once the limit is raised. Otherwise **Retry** (`retryBlockedTree`,
through the retry port) clears the reason, resets the no progress streak and
redelivers what waits; at the budget it refuses with the reason. A user message
to a blocked tree is a Retry too, and the first recovery after a restart retries
a block no limit caused.

## A child that returned

A returned child (outcome `blocked`; reasons `command_denied`, `needs_writer`,
`needs_role`, `needs_decision`, `needs_user`, `needs_shell` (the child's own
claim, no denied call recorded), or `declared_blocked` and `no_shell` and
`missing_tool` on older rows) is not an error and not yours to move.

- While Auto decides it reads **Idle**, tail "Returned to the Lead: <its
  request>" (`returnedRequestOf`, else its summary).
- It reads **Done**, with no tail, once Auto continued (`retryOf`), replaced
  (`replaces`) or released it (`isAutoDelegationReplaced` over
  `isAutoReturnDecided`). A later agent on the branch that names it in neither
  field, or a proposal you declined (`declinedTargetsOfRow`), is no decision.
- A row from before the structured return (no `returned`) is decided by any role
  started later on its branch.

`autoSettledStateOf` turns the stored outcome into the word, and
`autoChildWordOf` is the one function the tail, the
delegation card and the Overview read. **Failed** is only a real error (a
process error, a lost report, no closing), with a sentence from
`delegationSentenceOf`. **Needs you** is Auto's alone. The dock draws no red
recovery for a returned child (`useAutoChildRecovery`), and `delegationCardOf`
drops its **Blocked** line and reason.

## Run slots

A batch has any number of children. At most `AUTO_MAX_RUNNING_CHILDREN` (4) run
at once, because each holds memory on the machine.

- A child runs while its latest attempt and its delegation are `starting` or
  `running` (`readAutoRunSlots`). One that ended waits for its batch without a
  slot.
- The rest wait in `accepted` and read **Queued**. The view reads the same slots
  (`runSlots`), so a child a free slot did not start within a minute reads
  **Never started** with its recovery (`autoStartableSinceOf`).
- Each start takes a slot in one guarded update (`autoTakeRunSlotStatement`,
  through `runSlotStatements` in `startAttempt` and `startQueuedAttempt`):
  `accepted` to `starting` only while fewer than four run, this window owns the
  tree and money is left. Two windows or a restart never start one child twice;
  a restarted window starts the waiting ones (`launchChildren` after `recover`).
- `launchChildren` offers `readFreeSlots` children, oldest first, in
  `delegating`, `waiting` and `merging`, never while Auto answers or the tree is
  blocked.
- The idle clock starts when the slot is taken. An answer to a paused child is
  admitted at once and waits in `accepted` for a slot. Stop settles the waiting
  children too.

### One folder, one writer

Two agents that change the files of one worktree path never run at once: implementer,
tester, docs, CI fixer, and Git, whose reset or checkout undoes edits (`folderPathOf`).
`queuedStartableOf` holds the later one in `accepted`, with no slot and no clock, until no attempt in that folder is live; its folder is read again when
it starts. Its row names who holds the folder (`folderWaitTextOf`), it never reads
**Never started** meanwhile (`folderWaitOf`), and the digest of the Lead names the
same agent (`folderHolderOf`). A folder held by another conversation is met later,
by the turn itself (`acquireTurnWriteSet`): the row then says it waits for its folder.

Helpers of a paused parent have their own count
([returns.md](returns.md#running-helpers)).

## Time never cuts a working child

A running child has no wall clock deadline. It is stopped only after
`AUTO_CHILD_IDLE_MINUTES` (30) with no output and no tool activity in its
`turn_events` (`enforceDeadlines`, `readAgentLastEventAt`), a hung CLI.

- Quiet time counts from the latest of the last event, the attempt start and the
  app start, so a row whose `deadline_at` passed while the app was closed never
  expires on load.
- An open tool call (`hasAgentOpenToolCall`, a long build) is activity, bounded
  by the CLI's own tool timeout.
- A child paused on a question has no clock at all.

It settles `timed_out`, reason `no_activity`, and reads **Needs you**, never
**Stopped** (that word means you stopped it), though the cancel marks the agent stopped (`isAgentStopDeliberate`,
`settledStatusOf`). Its page offers **Retry** and says its work is kept. A row
settled `deadline_passed` keeps its sentence.

## Work is kept

A child that ended stopped, timed out, failed or blocked keeps its worktree and
partial output. Auto continues it with `retryOf`: same agent and mount, a
kickoff that says to continue, not start over (`retryNoteOf`), and a first
attempt that carries the stopped one's baseline (`carriedSnapshot`), so the
result counts the earlier commits. Only a retry of a completed child with no
`task` starts again from scratch; with a `task` it keeps the work and follows the
new instructions.

## Deleting the root agent

Deleting a tree's root agent first runs the stop (`stopAutoTreeForDelete`,
through the tree stop port and `stopTree`): the generation advances, running
children are cancelled, and the stop is confirmed only after that cleanup
succeeded.

- If a child does not exit, Auto is not running or another window owns the
  tree, the delete fails with the reason and the agent stays; deleting again
  resumes the stop.
- The purge (`agentPurgeStatements`) never touches the tree. Plans stay readable.
- The lists read only trees whose root is in the session (`liveAutoViewsOf`,
  `useAutoTreeViews`), so a tree left on a deleted or moved agent raises no
  card, line or count.

A child whose agent is gone is not stuck (`isAutoChildStuck`). A child accepted
and not started has no agent yet and still counts, and so does one whose agent
could not be created (`agent_not_created`): its failure and retry card stay.

## Deleting the session

`deleteTask` stops everything before it touches a folder or a row
(`stopSessionForDelete`): first each tree of the session, with the same stop as
above, so no child in the queue starts in the meantime, then every other agent
at work (`stopWork`, [spawn.md](../turns/spawn.md#leaving-everything)). Last come
the runs stored on its agents that are still live but not known to this window,
such as one another window started (`stopStoredRuns`). Live runs that cannot be
read count as running.

- If a tree or an agent does not stop, the delete fails with the reason and the
  session stays with its folders. Deleting again resumes the stop.
- A message on its way when the session is deleted never starts its agent.
  `sendTurn` reads `isSessionDeleted` right before the process starts and again
  once it has started, and the delete looks for live runs once more after its
  write. A run that still does not stop raises a warning.
- A tree still open after its session is gone, for example deleted from another
  window, is closed on the next pass or at the next start, before a child or a
  turn starts (`closeIfSessionGone`). Its reason reads "This task was deleted, so
  its Lead is closed." and holds no id. An agent that does not stop is stopped
  again on each pass.
- A session is gone when its row has `deleted_at` or is missing. The delete is
  soft, so a check for the row alone never sees it
  ([database.md](../traps/database.md#impact-counts-deleted-sessions-on-purpose)).
  `getSessionById` does not return a deleted session.
