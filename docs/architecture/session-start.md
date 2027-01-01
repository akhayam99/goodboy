# Starting a run

> **Read this when** you change the start form, what **Start** sends, or the
> limit, hint, level, model or workflow a run begins with. **Not for** the New
> session draft and its page, see
> [home-and-drawer.md](../navigation/home-and-drawer.md#creating-a-session),
> which folders it mounts, see [mounts.md](../mounts.md), or how the Lead works
> after it, see [auto.md](../auto.md).

Every door draws one form, `StartForm`, and every start ends in `startRoutedRun`
(`features/session/startRun/`). The forms differ only in what feeds them:
`NewSessionStartForm` reads the session draft, `RunsStartForm` reads
`useStartRun`, and the comment drawer adds its comments through
`StartRunFromSources`.

## What holds

- **Every start is a Lead.** The form holds a `RunAs`, and `runAsRouteOf` turns
  it into the route. No token in the text is read, and no workflow is picked for
  the person: `suggestedWorkflowOf` only offers one.
- **The form shows what the run gets.** The chip, its help and the start read
  one source for each value, so a run never has a limit, a hint or a model the
  form did not show.
- **Everything is refused before the first write.** A plan start with comments,
  a branch that left the session, and a comment another run holds all throw
  first.
- **What a Lead needs on its first turn is written before its agent row
  exists**: `run.limit`, `run.locks`, `run.guidance` and the route.
- **A pick is for this run.** A failed start keeps it for **Retry**, and a good
  start clears it. Nothing a person picks here changes a default, apart from
  **Make this the default**.
- **Start writes no tool mode.** The session keeps the mode of its workspace,
  and `readSessionReach` takes the stricter of mode and level at every turn.
  `modeHoldLineOf` says it on the form.

## The branch

`startRunBranchOptionsOf` lists the attached mounts, and the chip names project
and branch, so two projects on one branch name stay apart. The form keeps the
mount id, only while that mount is in the session. The first agent records it
with its branch and project. Comments fix the branch to theirs
(`isFromSources`).

## A workflow

- `useWorkflowSuggestion` keys the offer by the text it was asked for, waits 500
  ms, and drops it when the text moved on or the person hid it.
- The Lead gets the text of the workflow in its first message
  (`workflowNotesOf`) and reads the steps, their briefs and their models from
  its guide record every turn
  ([workflows-and-plans.md](../auto/workflows-and-plans.md#following-a-workflow)).
- A locked step goes along as `stepLocks`. `resolveDelegateChild` reads the lock
  of the first step with the role of the child, so that child runs on that
  provider, model and effort.

## The limit

- `runDefaultLimitOf` reads the one default, from the rules of the workspace.
  `autoLimitOf` returns the amount, its source and the default.
- `startLimitOf` builds the `StartLimit` at start time from the facts the chip
  shows. The same amount goes in `rulesSnapshot`.
- For a Lead it lands in `run.limit`, or `null` for **No limit**. A lower
  session limit still wins.
- A start that passes nothing, such as a workflow from the chat prefix, copies
  the limit of the workspace instead.

## The hint

`guidanceShownOf` is the text on screen and `guidanceToSendOf` the text a start
sends, and both read one pick. `null` keeps the value of the workspace, and `''`
starts without any. A Lead gets it in its system prompt on every turn, and each
child gets it in front of its task. An unset hint leaves every prompt as it was.
`changeRunRoute` and `moveToAuto` carry it to the run they start.

## The model

`RunWeightChip` is the one control. A weight goes through `resolveRunWeight` and
pins its result on the slot, and the chip reads the weight back from the pin
(`weightOfPin`), so no weight is stored apart. The page of an agent has a picker
of its own in the message box.

## The level

`LevelChip` is shared with the message box of the Lead. `startRoutedRun` writes
the pick with `changeAutoLevel` before the Lead starts. What a level allows is
`LEAD_PERMISSION_PRESETS` in `packages/core/src/auto/permissions.ts`, and no row
is stored per level. The pull request row comes from its own setting.

## Files

`usePromptFiles` stages them. `startRoutedRun` saves them as attachments of the
goal before the first agent starts, and a Lead start removes them only once it
went through.

## Pick from Tasks

`taskPickerView` owns the open tasks, the groups, the search and every count.
The cursor follows the key of a task (`useTaskPickerCursor`), so a source that
answers late keeps it on the same one. The source stays per workspace
(`taskPickerSourcePref`).

## Linked tasks of a session

`LinkedWork` owns the line under the title and its list, and `useLinkedWork` the
tasks and their count. `buildWorkItems` compares a link with every branch of the
session, so only work of a branch that is gone or merged goes under **Earlier**.
