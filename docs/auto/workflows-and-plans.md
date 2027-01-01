# Workflows, plans and confirming

> **Read this when** you change a Lead run that follows a workflow, the hold
> card, how a plan is approved and used, or the **Next step** card that
> confirms a child. **Not for** the plan card in the chat
> ([plan.md](chat/plan.md#the-plan-in-the-chat)), the permission rows that turn these
> gates on ([permissions.md](permissions.md)) or the workflows themselves
> ([workflows.md](../workflows.md)).

## Following a workflow

A Lead run started on a workflow keeps one record on its tree
(`auto_trees.guide`, the `GuideRecord` of `guideSpec.ts`): the workflow's name,
first check, stop rule, suggestion and steps (each with its role, brief and
pinned model), whether its order is kept, the
workflows the Lead may suggest, the check state (`pending`, `passed`, `held`,
`continued`), the hold reason and suggestion, and the deviations. A run with no
workflow has no record, and nothing here applies.

`ensureRunGuide` (`store/runtime/runGuide/`) writes it once, on the first turn or
admission, from the Lead's run route (`runs.routes.<session>`: its `workflowId`,
or the preset name of an older route) and the workflow row. It starts `passed`
when the workflow has no check and no stop rule, or when the tree already has
agents. Every write goes through `changeRunGuide`, a compare and swap that names
its tree; a block's write also names its turn (generation, run, not stopped,
still deciding) and is dropped once that turn is not current.

Each turn the prompt carries a **Workflow for this run** section from the record
(`guideSectionOf`, passed to `buildAutoSystemPrompt` as `guide`), read again by
`autoSystemPromptOf` each turn. The candidates block and the delegation line are
not part of it.

### The gate

The gate lives in `diagnoseAdmission` (`guideGateOf`). While the check is
`pending` a writer is refused `check_pending`, named per child, and readers
pass. While it is `held` every new child is refused `held`. The refusal reaches
the Lead at its next turn like any other, so it reports the check.

### The blocks

Handled by `applyGuideBlock` (`store/runtime/auto/guide/`); `applyAutoBlock`
runs a turn's earlier `follow` and `deviate` blocks first.

- `follow` (`check`) reports the first check once: it turns `pending` into
  `passed` and keeps its note.
- `hold` (`reason`, an optional `suggest`) stops the run: it turns any state
  into `held`, keeps the reason and resolves `suggest`
  against the stored list (a name outside it gives no suggestion).
- `deviate` (`change`: added, skipped or moved; `step`; `reason`) adds one line
  to the record, once.
- On a run with no record they are refused `spec_invalid` with a sentence.

### A held run

A held run reads **Needs you**: `AutoTreeView.hold` carries the reason and
suggestion, `autoTreeWordOf` passes it to `leadStopOf` as `isHeld`, and a rested
Lead with a hold waits like any ask (`autoWaitRootsOf`, `auto-needs-you`). The
Lead's message above the block is the question. Any message to the Lead lifts the
hold into `continued`: `submitUserMessage` adds `liftRunHoldStatement` to the
transaction that queues it, so the answer and the release commit together.

A rested Lead with a hold shows **the hold card** at the end of the chat (`LeadHold`,
`holdCardOf`): the reason, **Switch to <suggestion>**, **Continue with
<workflow>** and **Stop the run** (no Switch without a suggestion). A waiting plan and a
next step stay out while it shows, and it takes neither the focus nor the scroll.
Each button is busy while it runs; a second click does nothing.

- **Switch** (`switchHeldRun`): `changeRunRoute` starts a second Lead on the
  suggestion with the first run's findings and guidance (`changeLeadRun`), then
  `endHeldRun` stops the held run. The new run takes no provider, model or effort
  from the first, so its helpers go through the Lead's pick; the first run's
  agents keep their stored picks. A failed start changes nothing and offers Retry; a stop that
  fails after it keeps the new run and offers a Retry that only stops the old
  one (`OldRunLeftError`).
- **Continue** sends one message through the user turn port, lifting the hold.
  A lost run or missing port shows the error with Retry.
- **Stop the run** is the tree stop; a refusal shows its notice.

### The plan in the head

When the Lead has a plan, `LeadSteps` says how far it is on the quiet line under the
title of the Lead page, after the model: "Plan, 1 of 6 done, 1 needs you". The chat
holds the steps, one row each, and the head names none of them. Both counts come
from `traceCountsOf` and are worded by `stepCountParts`, so they never disagree. A
step that needs you, one that came back blocked included, is amber, a failed one is red.
A finished step whose agent still asks you needs you until you answer.

- It is text, never a button. Hover, keyboard focus or a tap opens a `FactCard`
  (`runStepsCardOf`) with the steps and their states: six at most, first the ones
  that need you or failed, then the ones at work, and a count of the rest.
- A step whose writer went back with a part it could not do reads **Not finished** and is
  not counted as done until a later agent finishes it (`traceIsOwedOf`).
- A dropped step leaves the count, and its reason closes the card.
- A plan with one step has no group in the chat and nothing in the head.
- The head is as tall with a plan as without one. Under 512px the word **Plan** goes
  and the count stays.

### Usual steps

`AutoTreeView.guide` carries the name, steps and deviations. A run with no plan of
its own says **Usual steps** in the same place (`guideRunStepsOf`). The n-th step of a role
is done or running by the n-th delegation of that role. A skipped or an added step is
not counted, and the card says the reason of each change. A held check marks the first
waiting step as needing you.

## Plans

A Planner's plan opens in the right drawer. Its second row shows **Needs
approval**, **Approved** or **Revising to v2**, the version, **Ask for changes**
and **Approve and build**.

Approval is a compare and swap on the version the drawer shows, then Auto is told
once ("Approved plan v1."). A newer version, a used or a discarded plan refuse it
with a sentence and the drawer stays open. A revise in progress does not refuse
it: approving the latest version clears the revise and stops it (a waiting one
settles as declined, a running one is cancelled), and a late landing of that
revise is dropped. A second click or window on an approved version does not tell
Auto again. **Ask for changes** on the plan page opens Auto's chat, where a change in words
makes Auto rework the plan into the next version. The chat asks for the newest waiting
plan, never a discarded one (`planAwaitsYou` reads only `active` plans).

A revise whose text equals its base publishes no version: it fails as `no new
version`.

### A message while a plan waits

A bare message sent while one plan waits is never a change request. The Lead gets
the plan, its version and the message id as a neutral fact, and reads the
intent: an approval, a question or a change. Only an explicit change action sets
`explicitChange`, which orders a revise.

On "approve", "go" or "run it yourself" in any language the Lead sends the
`approve` block ([blocks.md](blocks.md#approve)). The app checks the cited message
and records the approval as yours with the line "Approved v3 from your
message". It writes what the button writes, so the writers start as after a
press. There is no undo once a writer took the plan.

### The plan gate

A writer, which is any job whose set is not `read` (`isAutoWriterRole`), taking a
plan needs its current revision approved while Approve the plan reads Ask
(`isAdmissionPlanGateOn`). Levels 4 and 5 read Skip (`levelGateOf` on the plan approval).
The admission snapshot carries the level for every handoff.

A writer the gate refuses never starts, and the Lead is woken at once with the
refusal (`artifact_unapproved`, [blocks.md](blocks.md#refusals)). It tells
you when it had said the writer started, and with your word in chat it
approves and starts the writer in the next turn. While a helper runs, the
Lead hears the same refusal once after your last message; the same refusal
again waits for the next step. A new message from you resets that.

### The Lead's own plan

The Lead writes a plan only for three or more jobs in order, two repos, two writers, or
when you ask for one. Code and its tests in one area are one job. One job, and one look
followed by one job, take none. If you ask for the plan before anything changes, it sends
the plan alone and waits for your yes.

Each step has a number id ("1", "3a"), and each child that works a step carries
`"step":"<id>"`. A chain with no plan is numbered by the app from the order of the batch.

A plan the Lead writes with a `plan` block ([blocks.md](blocks.md#plan)) is a
plan artifact owned by the Lead's agent, registered like a Planner's (its owner
role reads `planner` because the registry has no other value for it). Approval
and the card in the chat work as for any plan, and the Lead can approve
on your word with `approve`.

It differs in three ways.

- **The gate counts it once for the tree.** While Approve the plan reads Ask
  (`isAdmissionPlanGateOn`) and the current version is not approved, a writer
  start is refused `artifact_unapproved` (`leadPlanRefusal`), whether it names a
  step or not. Readers, retries and revises pass. A guard in the admission
  transaction aborts the write when the plan moved after the snapshot.
- **It is never used up.** Children cite it by `"step"`, not by `artifacts`, so
  the plan stays active and several writers can work its steps together. It is
  left out of `approvedPlans`, so no writer is asked to cite it.
- **A change is a patch.** Only dropping keeps your approval of the
  version; adding or splitting a step asks again. With Approve the plan on
  Auto, **Your plan** never says it waits (`isApprovalAsked`). The Lead reads the plan again every turn
  under **Your plan** (`leadPlanSectionOf`, the `plan` part of the delivery), with
  each step's agents.

### A used plan

A writer admitted with a plan marks it used in the admission transaction; a
reader (Reviewer, Scout) leaves it ready. That SQL write does not reach the
store by itself, so:

1. `delegate` calls the `refreshSessionArtifacts` port after an accepted or
   replayed admission, and `reviseFailure/landAttemptRevision` after a revise lands (the
   revise turn skips the usual capture).
2. The port (`store/runtime/auto/makeRefreshSessionArtifacts.ts`) reloads the
   plans and artifacts of the session the grant names and reports a failed read without undoing the
   admission.
3. It emits `goodboy:auto-artifacts-changed` on the Auto bridge bus; a detached
   window reloads through `followArtifactAnnouncements`.

Every loader of `sessionPlans` and `sessionArtifacts` claims a read from
`sessionReads` ([typescript/state-writes.md](../typescript/state-writes.md) →
Latest only), so a late session load cannot bring a used plan back and a late
refresh cannot undo a saved edit. Without this the Next box keeps offering
**Start implementer** on a used plan.

## Confirming

A child that waits for an OK shows one **Next step** card under its line, never a
Confirm row (`LeadNextStep`, from `nextActionOf`): the proposed child as the primary tile
("Start implementer", "Revise Retry-safe credit retries to v3"), the
alternatives as tiles 2 and 3, and an optional hint field. The button reads
**Continue** (**Retry** after a failure). Keys 1 to 3 pick a tile while focus is
in the card; Enter in the hint runs it. The card has the question colour
(`AUTO_STATE_TONE.waitingOnYou`) with an inner tone bar, not a side border.

The text of this card and of the browser card is `ProposalText`, from `proposalWordsOf`: a goal
of one sentence, at most five steps with the count of the others, and the whole brief behind
**Show the full brief**, which opens in place. The words are the `goal` and `outline` of the
Lead ([blocks.md](blocks.md#child-spec-fields)). Without them, as on a stored card, the goal is
the first sentence of the brief and the steps are its numbered ones (`briefStepsOf`), also when
the brief is one block. A text shortened on the card is whole in the brief, and a brief of one
short line shows as it is with nothing to open. A continue shows the new instructions, and the
first brief of that agent under **Before**.

- **The primary** confirms through `registerDelegationDecisionPort` with the
  hint; no model turn runs.
- **An alternative** declines the primary, then sends the root one message:
  `Next step: <role>`, then the hint. If the decline lost, nothing is sent. If
  the message fails, the card reads "Declined. Couldn't send it to Lead." with
  **Resend answer**, which sends only the message.
- **Decline** declines and tells nothing.
- A failed start keeps the pick and hint, shows the reason and reads **Retry** on
  the same delegation.
  A `lost` answer reads "No longer open". Without a port the card says so.

The hint uses the same port in every window.

### confirmDelegation

`confirmDelegation` saves the trimmed hint and adds it to the task and kickoff in
the transaction that accepts the child, so no extra Auto turn is needed and a
retry keeps it.

- A failed save leaves the request pending. A competing decision, stop, new
  generation or lost owner returns `lost` without saving.
- A decline stores a full result with reason `declined`, because the delivery
  reads every result in the batch; it ignores hints. `storedResultOf` guards each
  reader, so a bad entry reaches Auto as one line and never stops a delivery.
- Confirm and decline check the pending state inside their transaction, so a
  late decline cannot cancel a confirmed child.
- A row changed after the proposal never loosens it
  ([admission.md](permissions/admission.md#changes-before-the-launch-or-the-confirm)).
