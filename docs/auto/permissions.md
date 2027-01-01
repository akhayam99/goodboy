# Lead permissions and asks

> **Read this when** you change what a Lead may do alone: the five levels of
> initiative, the rows each level presets, how admission reads them, an ask and
> its answer by id, or the ask cards in the chat. **Not for** the publish step
> that enforces the push, force push and pull request rows
> ([publish.md](publish.md)) or the launch guard that enforces the dependency
> and protected file rows ([launch-guard.md](launch-guard.md)).

## The levels

A Lead and a workflow run hold one level of initiative from 1 to 5
(`AutoLevel`, `packages/core/src/auto/level.ts`). The level is initiative inside
the goal: no level releases or deploys, and every level reaches at most a pull
request. From which level the Lead opens it without asking is the workspace's
open choice (`reach.pullRequest`, [below](#permission-rows)). Whether it merges
is the workspace's merging choice ([publish.md](publish.md#merging)), never the
level. The default is 3 (`DEFAULT_AUTO_LEVEL`).

| Level | Name                    | Rows it opens                                                                       |
| ----- | ----------------------- | ----------------------------------------------------------------------------------- |
| 1     | Asks often              | None: the plan, every agent, push, dependencies, files and projects ask             |
| 2     | Asks before risky steps | Agents that read start freely                                                       |
| 3     | Works on its own        | Writers after the approved plan, push (own branch force push too), allowed projects |
| 4     | Asks only when unclear  | Approves its own plan, dependencies, protected files                                |
| 5     | Free to act             | The Lead also closes the work                                                       |

Each level adds to the one below it, so a higher level never asks for more
(`LEAD_PERMISSION_PRESETS`). The level decides one thing: how much the Lead and
its children do without asking you, on a permission or on a product choice.
`levelGateOf` (`packages/core/src/auto/levelGate.ts`) is the one function that
answers it, from the level, the kind of decision and, for a start, the job:
readers read the reader row, every other job the builder row. It also holds two
rows the presets do not: pull request text, comments and replies are free from
level 3, and closing or retargeting a pull request is free from level 4. Model, provider,
tier and writing never read the level
(`apps/desktop/src/__tests__/regressions/level-gate-is-one-function.test.ts`).

Each turn reads the session's level (`autoSystemPromptOf` through
`readAutoLevel`), and a read that fails fails the turn instead of guessing. The
prompt names the level as "Initiative N of 5" (`buildAutoSystemPrompt`), and the
level's planning text beats the role guidance ([roles.md](roles.md)).

The level also sets the agent tool mode of a session with a Lead
(`toolModeOfLevel`, read at turn time by `readSessionToolMode`): 1 asks for
edits, 2 accepts edits, 3 to 5 bypass the tool prompts. A failed read falls back
to `FAIL_CLOSED_PERMISSION_MODE`.

### The mode a person chose wins when it is stricter

`readSessionReach` is the one place where a level meets a mode. It reads both
from the database at every turn, so a second window or a child of the Lead never
runs on an old value, and gives the level and the tool mode the run really has:

- **The chosen mode** (`chosenModeOf`, `packages/core/src/auto/modeHold.ts`) is
  the default mode of the workspace. Full access is the factory value and holds
  nothing back, so a mode nobody chose never slows a run. The mode of the session
  counts only when no level gives it (Read only): Start used to write the mode of
  the level on the session, so Ask first or Edits allowed there may be nobody's
  choice.
- **The tool mode** is the stricter of the chosen mode and the mode of the level
  (`stricterModeOf`, the one order of modes).
- **The level** drops to the highest one whose mode is not looser (`levelWithin`):
  Read only and Ask first give 1, Edits allowed gives 2. The gates of plans,
  agents, pushes and projects read that level, so Read only also means no push
  and no new branch without your yes.
- The level you picked stays stored (`readAutoLevel`). Raising it in a session
  gives nothing while the chosen mode holds, and the menu says so
  (`modeHoldLineOf`). Loosen the mode and the picked level counts again.
- In Read only the Lead prompt says that no agent can write, and `applyLeadEdit`
  refuses the Lead's own small edits. What holds it on each provider is in
  [permission-modes.md](../providers/permission-modes.md#what-holds-read-only).

The Lead's composer shows the mode picker only while a chosen mode holds the run
back (`LeadModePicker`). An agent you started beside a Lead shows the mode it
really gets.

### Doubts

A level also says where a doubt goes first (`levelGateOf` on a product choice): at 1 and 2 to
you, at 3 and 4 to a reading agent that knows the product and then to you, at 5
to that agent only. The Lead prompt says the same per level: a question is the
Lead's own search first, then a light scout from level 3, and level 5 never asks
the user inside the goal.

An open question gets the same agent as **Let an agent decide**, by rule.
`finalizeTurnStream` calls `delegateDoubts` after it loads the new questions.
For each open question with no answering agent yet, it reads the asker's level
(a workflow step reads its run, anything else the session) and, from level 3,
spawns one scout through `spawnQuestionDelegates` with the `question_delegate`
model. At 5 the brief forbids asking the user (`canAskUser`). A question that
already had an answering agent is never handed over again, so a failed one
reaches you, and a question the answering agent asked is never handed on.

The answer is a record in the thread with the agent's model. **Answer
differently** (`answerDifferently`) sends your answer to the asker as the next
turn with the agent's answer beside it. Nothing the Lead already did is rolled
back, and the record stays as it was.

### Storage

`store/runtime/auto/level/` keeps session overrides and a workspace default in
the workspace value `auto.level` (key registered in
`packages/db/src/queries/entity-value.ts`). A session falls back to the
workspace, then 3; an invalid value falls through, and `parseAutoLevel` reads
the old words step, plan and run as 1, 3 and 3. A write names its session or
workspace, compares and swaps, retries one lost race and reports a failure
without touching window state. `changeAutoLevel` queues picks per workspace, so
the last pick wins.

### The upgrade to levels

m254 (`packages/db/src/migrations/m254-initiative-levels.ts`) moves every stored
stop, tool mode and permission row to the highest level that grants nothing the
old setting did not. Today's default becomes 3, Edits allowed 2, Every step, Ask
first and Read only 1. The old Never becomes 3, because no old setting allowed a
force push. Workflow rules and every run copy move step to 1, plan and run to 3.
It reads the retired `agents.autoPlanApproval` setting only to compute the old
grants.

m254 writes one note per workspace in `auto.levelNotice`: the new level, the
rows that now ask, and whether the workspace used to run on its own. The note
shows inside the level menu (`LevelUpgradeNotice`, `useLevelNotice`) until you
hide it; **Use level 4** sets the workspace default to 4 and hides it.
`levelUpgrade.sqlite.test.ts` proves, over random mixes of old settings, that no
stored setting gains a grant.

### The level chip

`LevelChip` (`features/auto/level/`) shows the level as a number. The name and
its help are in the tooltip and the accessible name. Its menu lists the five levels; hovering one swaps the help text with a soft fade
and leaving returns to the picked one. The menu's reach line follows the
workspace's merging choice (`LEVEL_REACH`, `shared/hooks/useMergeReachSetting/`) on
the Lead and on Start. A second line says whether the hovered level opens a
pull request by itself (`pullRequestLineOf`, `shared/hooks/usePullRequestFromSetting/`).

- `LevelSetting` sits in the composer toolbar of the Lead; ⌘⇧P
  (`session.permissions`) opens it. A plain agent keeps its tool mode picker on
  the same key.
- Start shows the chip in its settings (`startSettingItemsOf`); a picked level
  is written by `startRoutedRun` before the Lead starts. When the Lead fails to
  start, `restoreStartLevel` puts back the session's own level, or none, so
  the workspace default applies again (`startRoutedRun.level.sqlite.test.ts`).
  A failed restore is logged and never replaces the start error the person sees.
- The workspace default is the **Runs with a Lead** row of Rules › **Initiative**,
  shared with workflows (`changeStopsLevel`, [workflows.md](../workflows.md)).
- `useAutoLevel` (`shared/hooks/`) reads `auto.level` and writes through
  `changeAutoLevel`. It keeps only the latest pick; a failed write keeps the old
  level and calls `reportError`.

## Permission rows

A level presets ten rows (`packages/core/src/auto/permissions.ts`, values in
`LEAD_PERMISSION_VALUES`). The level presets nine of them; the pull request row
is not a preset (below). Only that row can be stored.

| Row                           | Values                                 |
| ----------------------------- | -------------------------------------- |
| Approve the plan              | ask, skip                              |
| Start agents that read        | ask, free                              |
| Start agents that write       | ask, after the plan, free              |
| Push a branch                 | ask, when checks pass                  |
| Force push                    | ask, own branch                        |
| Open or update a pull request | ask, allow each                        |
| Add or upgrade dependencies   | ask, allow each                        |
| Change protected files        | ask, allow each                        |
| Add a project                 | ask, when the session allows it, allow |
| Close the work                | you, Lead                              |

Force push at own branch goes without asking only on the branch the run created
(`readIsOwnBranch`: branch origin `created`, the same branch, not the base
branch). Any other force push asks with a backup. The row comes from the level
alone (3 to 5: own branch; 1 and 2: ask) and is not stored. The spend limit is the tree's
`cap_usd`. The locked rows are not stored: agents never push and the Lead never writes.
Merging is the workspace's own row, never a level row.

The pull request row is decided by one function, `pullRequestRowOf`
(`packages/core/src/auto/pullRequestReach.ts`), through `leadPermissionsOf`:
allow when the person's own words in the goal, the run guidance or the user's
chat ask for a pull request in words (`readIsPullRequestAsked`, the same words
as `canReachPullRequest`), then allow when the run's level is at or above the
workspace threshold (`reach.pullRequest`, a JSON level 1 to 5 or `"never"`,
default 3, `readPullRequestFrom`), otherwise ask. A failed read of the setting
asks. No stored row decides it: m257 turns a stored pull request **ask**, on
the workspace or on any of its Leads, into the threshold **Never**, so the
Settings row shows it and can change it, and drops the old row
(`m257-pull-request-threshold.test.ts`, `leadPermissions.sqlite.test.ts`). The publish path (`scribePublicationOf`, `openOrHoldPullRequest`), the
asks and the level menu all read this one function; no second computation.
`readLeadPermissions.ts` reads a tree, session or workspace target.

The chat counts through `readOperatorTexts`: the user's own messages in the
Lead outbox (origin `operator` or none, never an agent's or a permission note),
without the text of a task, a comment or a log they carry
([untrusted-text.md](../architecture/untrusted-text.md) → Whose words they are),
the last five of them, and only those newer than the latest scribe whose record
is `opened`. The latest sentence that asks for or refuses a pull request decides
(`pullRequestRequestTextOf`): a sentence that only mentions one decides nothing,
so "don't open a PR. Just summarize the PR changes." still refuses. Only an
instruction counts (`pullRequestSentencesOf`), and a polite request such as
"can you open a PR?" or "puoi aprire una PR?" is one. A question such as "did you
open a PR?" or "is the PR ready?" and a how-to such as "explain how to open a PR"
decide nothing, "don't open a PR" turns the row back to ask even when the goal
asked.
A scribe that opens the pull request now stores an `opened` record in its
result, so a request stops authorizing once its pull request exists. When that
sentence names draft or bozza (`isPullRequestDraftIn`), the pull request opens
as a draft whatever the merge choice is; with no chat request the goal decides,
and a chat request that does not say draft overrides a goal that did (`readIsPullRequestDraftAsked`, in
`scribePublicationOf` and `publishHeldPullRequest`). A held pull request is not
opened by a later chat message; the Lead asks a scribe again, or the user opens
it from the card.

## Admission rows

Admission reads four rows of the level
(`store/runtime/auto/admission/readAdmissionPermissions.ts`) for each handoff
after resolving the child.
`readAdmissionSnapshot` reads them and `admit.ts` applies them to the child
state, receipt and plan use.

| Row                     | At admission                                                                                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start agents that read  | Whether a reader waits for your confirmation (`admissionStateOf`, which asks `startWaitOf` with the level)                                                        |
| Start agents that write | The same for a writer; After the plan and Free start it; `confirm: true` still asks                                                                               |
| Approve the plan        | The plan gate for a writer that takes a plan (`isAdmissionPlanGateOn`, which asks `levelGateOf`, also inside the transaction through `inputArtifactStatementsOf`) |
| Add a project           | The mount mode of `applyMountBlock`                                                                                                                               |

`startWaitOf` (`packages/core/src/auto/startWaitOf.ts`) is the one place that
says whether a start waits: the start row of the level, a question
(`"confirm":true` or an ambiguous brief) at every level, and a proposal below
level 5. At level 5 the recommended next step starts at once. Push, force push,
pull request, merge, dependency and delete asks keep their own rows, and the
spend limit still stops the run.

At levels 4 and 5 a writer may use an unapproved plan; revision and artifact
checks still apply ([blocks.md](blocks.md#a-plan-feeds-one-writer-per-role)).

While the plan gate is on and the tree holds an approved plan, a writer that
does not cite it is refused `plan_input_missing`, and the refusal names the
plan id to put in `"artifacts"`. A retry, a revise, a substep and a reader pass
(`planMissingRefusal`, fed by `approvedPlans` of `readAdmissionSnapshot`).

### Changes before the launch or the confirm

Changing the level or a row never starts a waiting child, and never loosens a
proposal.

- When `launchChildren` claims an accepted child, `isStartRowHeld` reads its
  start row again and moves it back to `awaiting_confirm` if it now asks. Only a
  start you confirmed skips this: `confirmDelegation` writes
  `request.isStartConfirmed`, `continueChild` from you carries it, admission
  writes it false, so a retry never inherits it.
- `confirmDelegation` reads Approve the plan again and, if it now asks, checks in
  its transaction that the writer's plan is approved at the revision it took
  (`readPlanApprovalGuards`). If not it returns `refused`, the proposal stays and
  the bar shows `CONFIRM_REFUSED_REASON`; the way out is to decline. Two confirms
  start one child (the second reads `lost`).

## Asks

Every ask has one id. `store/runtime/auto/asks/leadAsksOf.ts` lists them per
tree; a stopped or finished Lead lists none. Counts are by id, and one need named
twice by an attempt is one row (`insertAutoGrantStatement`). The plan and a
project ask have their own flows.

| Ask                                                                | Id                           | Row                                  |
| ------------------------------------------------------------------ | ---------------------------- | ------------------------------------ |
| A start that waits for you                                         | `start:<delegation>`         | Delegation in `awaiting_confirm`     |
| A push that waits                                                  | `push:<delegation>:<commit>` | Publish record in `awaiting_confirm` |
| A dependency, protected file, pull request or remote branch delete | `grant:<id>`                 | One `auto_grants` row                |

### Grant rows

A grant (`packages/db/src/queries/auto-grants.ts`) is asked, allowed, declined or
used. It is bound to the attempt that asked, and is current while that attempt is
its delegation's latest in the tree's generation. A pull request grant is bound
to one version of its text instead, current while its delegation is of the
generation and no newer text was asked for the subject, so Stop makes it stale.

- `answerAutoGrantStatement` moves only a current, asked row, so a second answer
  or one for a superseded attempt or text is dropped.
- An allowance is used up at launch: `markAutoGrantUsedStatement` sits in the
  transaction that inserts the next attempt
  ([launch-guard.md](launch-guard.md#at-the-start)). A crash after Allow
  relaunches with it; a second launch with it aborts.

### Answering

`answerAsk` (`store/runtime/auto/asks/answerAsk.ts`) answers an ask by id in
its window: a start goes to `confirmDelegation`, a push to the publish act once
it still waits for that commit, a grant to `answerGrant` (guards the tree: not
stopped, owner lease; moves the row, bumps the phase revision, drives the tree), and a pull request grant on
to `answerPullRequest` ([publish.md](publish.md#pull-request)).

It returns allowed, declined or settled (dropped). `createAskAnswerer` runs one
answer per id at a time: the same answer shares the result, a different one is
settled. The screens answer through
`features/auto/askAnswerPort.ts`.

### A tool ask of a child

A child that meets a tool it may not run asks, and its ask waits as one card in
**Needs you** with the child's other asks.

**The Lead waits for the answer.** While a settled child has an open ask
(`openAsksOf`), its results row is held (`holdForAsks`): it is not delivered, it counts
as open work and the phase stays `waiting`. A message of the person still wakes the Lead. Its digest then says
which command waits, and `openAskRefusalOf` refuses a `retryOf` or a `replaces` of
that child. `finish` is refused too. The answer, yes or no, continues the same child
(`continueChild`). One transaction starts it, drops the held row and declines every
proposal that would have done the same work (`proposalsOver`). It also takes a
`blocked` tree out of its block. In a window that does not own the tree the answer is stored
and the owner starts the child.

The Lead is held only while the card can be drawn. `readRunAsks` reads both from the
database, so a restart changes nothing: the agent row is still `running`, and its last
run has an undecided ask. A run that failed, was stopped or was tried again
without asking holds nothing. When a run ends in an error, `finishAttempt` moves the
work to another provider or returns it to the Lead, and `closeLeftAsks` closes its asks.

An answer that finds the folder of the child gone closes the ask too (`isPlaceLost`).
While the folder can still come back, a yes keeps the card and offers the restore, and
a no closes it.

When the Lead lets the child go or the tree stops, `retireAsks` closes the ask, and no ask
dies unseen.
`childAskVerdictOf` (`packages/core/src/auto/childAskVerdictOf.ts`) sorts each
open ask by the job that asked:

1. The job's own grants cover it. `childAskVerdictOf` reads the very list
   `roleToolFlagsOf` gives the turn (`bashGrantMatches` is the one matcher), so
   covered means the grant list holds it and no deny does. Each grant of `git`
   also exists as `git -C <mount root> <verb>` for every mount of the session,
   never for another path. A push, a command chained with another, `git
worktree` and `git -C` on any path that is not a mount are never covered.
   A `gh api graphql` ask gets the bridge reads (`query github pr`,
   `pr-checks`, `pr-comments`) as its fact line.
2. A read outside the mounts (read, grep, glob of an absolute path the mounts do
   not hold), for any path except a key or `.env` file.
3. Anything else.

Nothing here runs the command: the ask ends as a `deny` made by `engine`, and no
ask is ever marked allowed or granted. For 1, 2 and the graphql line the Lead gets one app fact
line that says the command was not run, why, and to continue the agent. For 3 the
fact line carries the exact command and says it was denied (a `noted` row,
`joinKey` `ask-denied:<id>`), so a force push is carded or handed over, never
lost. A real grant of a covered command or an outside read comes later. The level
does not change this check.

No ask waits for a yes that can't work. When a child's turn ends, `refuseHopelessAsks`
closes at once every ask that `hopelessAskFactOf`
(`packages/core/src/auto/hopelessAskFactOf.ts`) knows no yes can serve: a command its
job denies, a command outside the grants of a job that only has grants, or a file change
of a job that changes no file. A chained command is read part by part, and the fact line
names the part that stopped it. A `query mount fork`, `switch` or `attach` sends the Lead
to its own mount block. The line reaches the Lead in the wake of that child. It only ever
refuses, so a push, a merge, a delete and a path outside the mounts are as strict as before.

An ask closes when its agent is stopped, let go by the Lead, or a later attempt took
its work (`isAskTakenOver`). A proposal that waits for a yes takes nothing over. A no to a closed ask passes in silence; a yes says that the
request is already closed.
Once the closed ask is saved and the turn has settled, `refreshClosedAsks` reads the
agent again here and in the other windows, so it stops showing as waiting for a permission.

Reads of one folder by one agent, and the very same command asked twice, are one card with
one answer (`sameAskKeyOf`). The card lists every file. A key or an `.env` file, a command
that differs and a request kept only in part stay on their own. A saved rule also answers
the open asks of that agent that it covers, never a chained command, and a yes never a key
or an `.env` file (`answerCoveredAsks`, `isSecretPath`).
In later turns the provider applies a saved read rule, and there it covers every file of that
folder, a key and an `.env` too.
The app's own `query` tool can't be forbidden from a card, because every agent reads through it.

### A remote branch delete

A Git agent that writes `<<branch-delete>>` raises a `branch_delete` grant (m263) bound to its attempt, with the branch as
its subject. The delete is not done until the user allows it: `answerBranchDelete` first claims the grant through `answerGrant`,
which checks that the tree is live, owned and not stopping and that the grant is still current, and only then performs
it through `performHostAction` with `isConfirmed`, which reads the default branch and the open pull requests again
first. A failure puts the grant back to asked and throws, so the ask stays and can be answered again; Keep it declines
the grant and deletes nothing.

## Action bar asks

Each pull request, dependency, protected file or branch delete ask is a card of its own in
the chat (`askBarsOf` in `chat/askBarOf.ts`, `LeadGrant`), with one primary and one quiet
answer. A pull request and a branch delete take no key
([chat.md](chat.md#decisions)).

| Ask                  | Labels                                          |
| -------------------- | ----------------------------------------------- |
| Pull request         | Open the pull request / Not yet                 |
| Dependency, file     | Allow the named package or file / Do it without |
| Remote branch delete | Delete the named branch / Keep it               |

A push or force push is answered on its row in
the chat (`PublishPushAsk`, `data-push-ask`). When that row is out of the
transcript's view, the line over the box says **A push waits for you** or **A force
push waits for you** ([chat.md](chat.md#the-line-over-the-box)). Each chat has its own
desk, so another Lead's push never shows here.

- The answer goes through `answerAsk` by ask id
  (`chat/hooks/useAnswerAsk/index.ts`), so a second answer to the same ask is
  dropped. A failure or a `refused` answer (`CONFIRM_REFUSED_REASON`) keeps the
  ask with the reason; an ask answered elsewhere leaves on the next read.
- A pull request ask whose save threw after Open stays while its record waits,
  and Open again claims it once (`answerPullRequest.ts`).
- `PublishRunRow` draws a held plain push as well as a force push, with Push now
  after a declined plain push.

The scenes are `work-lead-push` and `work-lead-dependency`.

## Tests

- `permissions.test.ts`, `pullRequestReach.test.ts`: each level, the presets only
  open upward, the threshold per level.
- `leadPermissions.sqlite.test.ts`: the rows of each level, pull request reach.
- `levelUpgrade.sqlite.test.ts`, `m254-initiative-levels.test.ts`: the upgrade
  grants nothing new.
- `LevelSetting/index.test.tsx`: ⌘⇧P, the upgrade note, a failed write.
- `PullRequestFromRow/index.test.tsx`, `pullRequestFrom.sqlite.test.ts`: the open
  choice saves at once, a failed save and Retry, ask or open per level and goal.
- `MergeReachSection/index.test.tsx`, `mergeReach.sqlite.test.ts`: the merging choice
  saves at once, a failed save and Retry, the host auto-merge per choice.
- `publishGates.sqlite.test.ts`: force push on the run's own branch per level.
- `admission/admissionRows.sqlite.test.ts`,
  `level/admissionLevels.sqlite.test.ts`,
  `level/confirmationLifecycle.sqlite.test.ts`: admission per row, the level
  with no rows, confirmations.
- `asks.sqlite.test.ts`, `auto-grants.test.ts`: double answers, other windows,
  superseded attempts, the crash before launch.
- `prompt.level.test.ts`, `store.auto-level-prompt.test.ts`: the level text and
  what a turn sends.
