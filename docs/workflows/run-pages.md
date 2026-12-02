# Run pages

> **Read this when** you change the page of a run (orchestrated or preset),
> its header, its settings line, its step list, its tail, its composer or its
> menu. **Not for** the list of runs ([runs-list.md](runs-list.md)), the plan
> drawer ([plans.md](plans.md)) or the workflow header and back row
> ([../navigation/session-rail.md](../navigation/session-rail.md)).

A run's steps are progress you watch, not places you go. The session rail
stays on the session level and the center is one document
(`OrchestratedRunPage`, in `features/session/components/OrchestratedRun`). A
preset run draws the same page: one head (`RunPageHead`), the goal
(`OrchestratedGoal`), the step list (`OrchestratedChecklist`), then what only
that kind has. A step opens one way for every kind, as its page
(`presetRunFocusOf`, `RunStepPage`).

## The header

The header holds the run title and one primary (`runHeaderPrimaryOf`), picked
in this order:

1. An open question: **Answer** (it goes to the question's tile on the Overview).
2. A run paused at the limit: **Raise limit**.
3. The `runPrimaryOf` verb, such as **Review plan**, **Approve and continue**,
   **Decide next step**, **Start step 2**, **Retry** or **Restore**. Every verb
   goes through `RunPrimaryAction`, so the gates and confirms are the same.
4. Else **Pause run**, or **Continue** once paused (`workflowRun.resume`), as a
   quiet word (`RunLiveVerbs`). The tail then says Paused by you with no verb.

- A run the orchestrator stopped on a human call has no header button and no
  field.
- A halted step (failed, or blocked on a question or an ended turn) makes the
  primary **Open step 3** (`runPrimaryOf` kind `open-step`, the number from
  `OrchestratorState.haltedStepNumber`, or `haltedStepOf` on a preset run).
- While the plan pane is open, **Review plan** goes quiet.
- An archived run shows **Restore**, reads dimmed and has no composer.

The right click on the title lists the run `⋯` items.

## The goal and the settings line

`OrchestratedGoal` shows the goal, then one glance line (`RunGlanceLine`): the
state word, one sentence from `runGlanceOf`, the spend of the limit and the run
settings. Every run kind uses it.

While the run lives, each setting is one word (`RunSettingsLine`), such as
"Stops after the plan", "Limit $5.00" or "Auto on Claude". Its accessible name
holds its label and where it comes from. A word opens its own popover
(`AnchoredPopover`): the control, one line of help, and where the value comes
from (`runSettingsOf`).

- The limit word reads the limit that comes first, never the spend, so a number
  shows once: "Limit $20.00", named "Limit: $20.00, from session", the popover
  explaining "$17.00 spent, $2.00 of it this run".
- There is no Save: a choice applies on click, the limit on Enter or on close.
  A failed write keeps the old value and shows the error, in the log when the
  popover already closed.
- **Models** switches each provider the run may use
  (`setWorkflowRunProviderPool`, latest answer wins, Undo puts the old
  providers back). A change applies from the next step.

Under the line sit the preset the run came from and the time left while the
run lives (`useRunTimeLeft`).

**Show guidance** holds the one text the orchestrator reads
(`orchestratorProcessText`), so guidance saved in both the workflow and the run
shows once. The goal attachments follow. The write destination shows while 2 or
more worktrees can be written (`RunWriteDestination`).

## Plan and progress

`OrchestratedChecklist` lists the decided steps in execution order on the run
step tree (`RunTree` with density `checklist`). The glyph slot is fixed at two
levels (`RUN_TREE_SLOT_WIDTH`), so nesting shows only on the tracks and in the
"3.1" label. A row opens the step's page with the orchestrator's reason at the
top (`stepReasonOf`).

- While no step runs and the orchestrator chooses (`isBetweenStepsPhase`), one
  row after the last step shows the running node and the phrase
  (`OrchestratedNowRow`, `Choosing the next step` or `Continuing
automatically`). The tail then draws no line of its own.
- The recap's **Left** items that name a role follow as dashed rows, so plan
  and progress are one list (`orchestratedChecklistOf`). A role comes from
  `{"text": ..., "role": "tester"}` in the run summary, kept in `leftRoles`; an
  unknown role is dropped. A plain string entry leaves the role column empty.
- A Left entry with no role is not a step. It sits in a folded **Left open**
  list (`OrchestratedNotes`).
- An entry that repeats a step already listed, or one listed before it, shows
  once (`isSameIntent`: same
  text apart from case, spacing and punctuation). A reworded entry is never
  hidden.

Each read hint is one row (`OrchestratedHintRow`) before the step whose
decision read it: the text in a bubble on one line, **Show more** when the line
is cut or the hint has a second line, image thumbnails, and "You · read at step
4". "read at step 4" focuses that step, or opens it in the drawer when its row
is not on screen. While that step has no row, or the hint has no recorded step,
the hint sits after the steps.

## The tail

The tail (`OrchestratedTail`, phrases in `orchestratedTailOf`) speaks the phase
of `resolveOrchestratorState` once, at the end. The move each phase waits for
is the header primary, never a second button on the tail.

- "Step 3 is running: Tester" with the step's active time. A running step reads
  as working; "Waiting" is kept for a run that waits on you. The one Stop is in
  the dock, and **Continue** brings the cut step back.
- "Step 4 starts next: Tester" for a pending step.
- "Waiting for your go", "Waiting for your answer on step 4" and "Paused at the
  limit".
- A failed decision shows the stop message, or "no reason was recorded."
  (`decisionFailureOf`), with model ids as display names (`modelNamesIn`) and
  **Open transcript**.
- A run the orchestrator stopped on a human call shows its reason inline, with
  **Open transcript** to the last step's page, which carries it as its "Why:"
  line.
- Queued hints on a finished run add **Read 2 queued**, or **Continue and read
  2 queued** after a stop.
- A finished or archived run has no tail.

A step's reason reads on the step's page, never on the run page.

### A halted step

A halted step reads **Needs you** once on the run page (the glance; the tail
stays out, `phase` `step-failed`) with **Open step 3** in the header, and no
reason, field or step verb.

The step page keeps the question once, in the transcript, and one state line in
the conversation dock (`ConversationDock/DockStepLine`, the word from
`runStateFromKind` `halted-blocked`) with **Retry** and **Continue**
([step-end.md](step-end.md#the-dock-of-a-blocked-step)). The restart prompt
asks the agent to repeat a question it had asked.

### An open question

A real open question (phase `needs-answer`, a preset run's tail too) shows the
transcript's card (`RunOpenQuestion` renders `OpenQuestionCluster`).

- **Something else** keeps the option row when it opens: the field grows under
  its label.
- An answered or resolved card shows the answer on one line (cut, full text on
  hover), then the quiet status and **Undo** (`QuestionAnswerDone`).
- Several open questions from one agent page as "1 of 3" in creation order
  (`askingAgentBatch`). **Answer** keeps each pick, the pager says how many are
  left ("2 left" jumps to the next unanswered one, `questionsLeft`), and the
  last **Answer** sends every pick in one call, so the agent resumes once.
  Another agent's questions wait for the next batch.
- A question an agent is already answering for you shows as waiting and never
  counts toward the send (`partitionDelegatedQuestions`).
- A send that fails before the answers are saved keeps every pick, unstages
  the card you pressed and reports "Couldn't send your answers"; **Answer**
  sends the same batch again
  (`useAnswerQuestion`).
- A send that fails after they are saved keeps the batch in the store
  (`pendingOpenQuestionDeliveries`), and the tail shows **Retry**
  (`RunPendingDelivery`) until the agent gets them. Retry only sends again and
  never saves twice.

A step that stops while one of its blocking questions is open is never nudged
to continue. A step that asks again in a later turn replaces its earlier
blocking questions of that run: they close as "Resolved by the agent" and are
never sent (`holdForUserQuestion`, `supersedeEarlierBlockingQuestions`).

## The result

`OrchestratedResult` shows on a finished run of any kind: the closing reason
and the recap, or the last finished step's summary on a preset run
(`runOutcomeTextOf`), then the report, wireframe and branch actions. A finished run hides Settings.

An orchestrated run never offers **Add step**: the orchestrator picks the
steps. **Add step** stays on preset runs, finished ones too, but not on a
retired one: `addStepToWorkflowRun` refuses it (`isRunRetired`) so the run
stays retired.

## A finished or blocked run

Nothing docks on a complete run or on one the orchestrator stopped on a human
call. Boot retires every older run that was open (`retireOpenWorkflowRuns`).
Its steps keep the statuses they had, and the page says "Older run, read only".
A retired or closed run (`isRunReadOnly`) offers no restart: the header has no
button, the dock has no step line or answer field (`useBlockedStepAnswer`), a
step row has no **Skip and go on** or **Keep working** (`stuckActionOf`), and
`continueWorkflowRun`, `retryWorkflowOrchestration`, `startWorkflowRun`,
`recoverStuckStep`, `skipStuckStepAndAdvance`, `readNow`,
`continueStoppedAgent`, `answerBlockedStep` and the phone's Continue handlers
refuse it (`readOnlyRun.test.ts`). A hint is marked read only once a step
started with it.

## The composer

`OrchestratedComposer` docks while the run lives. Enter queues, **Send now**
(⌘Enter) reads it now (`readNowCopy` tooltips).

- Queued hints sit under the steps, each with **Remove**, disabled while a
  decision reads it.
- While the queue is out of view (`useIsQueueOutOfView`) one line counts it
  (`hintQueueOf`, a hint being read left out).
- The orchestrator's model pill sits only in the composer's footer
  (`OrchestratorRoutingRow`).

What a hint does to the run is in [orchestrator.md](orchestrator.md#hints).

## The run menu

The run `⋯` is the `workflowRun` registry minus the verbs the tail and header
carry, five rows at most (`RunPageActions`).

- While a run lives: **Skip step N**, Rename, Step routing
  (`OrchestratedRouting`), Stop run, Archive run.
- Once it ended: Rename, Open in Changes, Save as workflow, Archive run, Delete
  run.
- The rest stays on the right click of the title, which takes focus, so ⇧F10
  opens it.
- An ended run never offers Stop run, also when its steps are done but a helper
  failed. Stops is left out: its chip holds it.

What Stop run, Archive run and Delete run do is in
[advancing.md](advancing.md#closing-a-run).

## Only on a preset run

- **Overview** (`RunOverviewPage`): the head, the goal, the write destination
  ("Writes to ...") while 2 or more worktrees can be written
  (`RunWriteDestination`), the step list with **Add step**, the result, then
  the run tail. An archived run shows **Restore** as its one header primary and
  reads dimmed.
- **A step** (`RunStepPage`): the step's conversation, embedded
  (`AgentDetailPane` with a `runStep` frame), for every run kind. The header
  reads "Step 2 · Implementer" with the provider mark.
- The step `⋯` (`RunStepActions`) holds Open transcript and Skip step N. Open
  transcript opens the agent's page and closes the drawer; a helper's page has
  the helper's own. On a helper's page Skip skips the step the helper belongs
  to.
- The thinking line ends in **Stop step 2** (`stepStopLabelOf`, through
  `RunStepFrame.stopLabel`).
- On a step page the run's next move reads on the quiet line at the end, such
  as "Step 2 done" with **Start step 3**. There is no next action card and no
  Start chip. The agent's own menu stays on the right click of the title.

`RunTail` (phrases in `runTailOf`) speaks for a preset run once, at the end,
and says nothing while the step on screen runs. Else it reads one of:

- "Step 2 · Implementer is working" with **Open step 2**.
- "No output for 15 min" with **Continue**.
- The open question.
- A halted step with **Open step N** and the word **Needs you**. On its step
  page a blocked one reads **Not finished** with **Retry**: its reason is on
  its step page.
- "Paused at the limit". A step that never started also reads "Not started,
  the run paused at the limit."
- The step that is ready.
- A stopped step with **Continue**, or "Stopped by you" with no verb.

On the overview the header holds the primary (with `StartStepPrimary` and its
Start anyway confirm, and `WorkflowRunStartButton`). On a step page the same
verb sits on the tail as a secondary button.

The moves of an orchestrated run stay on its run page. On one of its step pages
the tail reads one word, **Stopped**, **Failed**, **Needs you** or **Ready**,
with **Open run** (`runTailOf`, `openRun`).
