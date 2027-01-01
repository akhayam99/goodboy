# The level of a Lead

> **Read this when** you change where a level is read or stored, the level chip,
> the mode that holds a level back, or who answers a doubt. **Not for** what
> each level opens ([permissions.md](../permissions.md#the-levels)) or how a
> mode becomes flags of a CLI
> ([permission-modes.md](../../providers/permission-modes.md)).

## The mode a person chose wins when it is stricter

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
  [permission-modes.md](../../providers/permission-modes.md#what-holds-read-only).

The Lead's composer shows the mode picker only while a chosen mode holds the run
back (`LeadModePicker`). An agent you started beside a Lead shows the mode it
really gets.

## Doubts

A level also says where a doubt goes first (`levelGateOf` on a product choice):
at 1 and 2 to you, at 3 and 4 to a reading agent that knows the product and then
to you, at 5 to that agent only. The Lead prompt says the same per level: a
question is the Lead's own search first, then a light scout from level 3, and
level 5 never asks the user inside the goal.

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

## Where a level is stored

`store/runtime/auto/level/` keeps session overrides and a workspace default in
the workspace value `auto.level` (key registered in
`packages/db/src/queries/entity-value.ts`). A session falls back to the
workspace, then 3; an invalid value falls through, and `parseAutoLevel` reads
the old words step, plan and run as 1, 3 and 3. A write names its session or
workspace, compares and swaps, retries one lost race and reports a failure
without touching window state. A workspace moved from the older settings keeps
one note in `auto.levelNotice`, drawn in the level menu until you hide it
(`LevelUpgradeNotice`, `useLevelNotice`). `changeAutoLevel` queues picks per
workspace, so the last pick wins.

## The level chip

`LevelChip` (`features/auto/level/`) shows the level as a number. The name and
its help are in the tooltip and the accessible name. Its menu lists the five
levels; hovering one swaps the help text with a soft fade and leaving returns to
the picked one. The menu's reach line follows the workspace's merging choice
(`LEVEL_REACH`, `shared/hooks/useMergeReachSetting/`) on the Lead and on Start.
A second line says whether the hovered level opens a pull request by itself
(`pullRequestLineOf`, `shared/hooks/usePullRequestFromSetting/`).

- `LevelSetting` sits in the composer toolbar of the Lead; ⌘⇧P
  (`session.permissions`) opens it. A plain agent keeps its tool mode picker on
  the same key.
- Start shows the chip in its settings (`startSettingItemsOf`); a picked level
  is written by `startRoutedRun` before the Lead starts. When the Lead fails to
  start, `restoreStartLevel` puts back the session's own level, or none, so
  the workspace default applies again.
  A failed restore is logged and never replaces the start error the person sees.
- The workspace default is the **Runs with a Lead** row of Rules › **Initiative**,
  shared with workflows (`changeStopsLevel`, [workflows.md](../../workflows.md)).
- `useAutoLevel` (`shared/hooks/`) reads `auto.level` and writes through
  `changeAutoLevel`. It keeps only the latest pick; a failed write keeps the old
  level and calls `reportError`.
