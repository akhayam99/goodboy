# Workflows

A workflow runs several agents in one session, each step with its own role, model and effort. Use it to split a job into steps such as scout, plan, implement and review, and to steer the run while it goes. You choose how much it asks you and how much it may spend.

### Run a preset

To run a preset, pick it in the **Workflow** pill of **Start a run**, or type `~` and its name. The run gets a Lead with the preset as its plan, and its row reads "Lead · plan Fix a layout". You edit a preset's steps, roles and models in the Workflows studio.

### Older runs

A run started before every run had a Lead is kept as a note.

- The first launch of 0.51.0 saves each older run as a read only note in the Artifacts of its session. The note is a report titled "Older run" and the run's goal. It holds the goal, the summary, why the run stopped and every step with its status and what it wrote.
- The run reads Done with the line "Saved as a note", and its page has an **Open the note** button. The steps that had not started are skipped. A step that failed, stopped or waited for you keeps that status. You can't restart it: neither the run nor a step has **Continue**, **Start**, **Retry**, **Skip and go on**, an answer field or a hint box. To go on, start a new run and let the Lead read the note.
- Goodboy saves each session all at once. If the save fails, the session keeps its runs as they were and the next launch tries again. The other sessions aren't held back.
- A session whose step is still working at that launch waits for a later launch. A run you start after the first launch of 0.51.0 is never touched.
- New runs never start the orchestrator. A draft left on **Orchestrated** opens on **Lead**.
- A later release removes the orchestrator engine, and the rows stay readable after that.

### A preset as the plan a run starts from

A preset you pick in **Start a run** starts a Lead with that preset as its plan. The run's line reads "Lead · plan Fix a layout". The Lead reads your ask first, then the preset's steps.

The run's line says how close the Lead keeps to the steps:

- **Keep steps** runs the saved steps in their order. The Lead asks before it adds, skips or moves one. A preset you name with `~` starts this way.
- **May change steps** lets the Lead add, skip or move a step, and it says why.

### The Lead follows the workflow

The Lead reads the workflow's **First, check** and **Stop and ask when** on every turn. No agent writes code before the Lead reports the first check.

When the check fails, the run stops and the Lead page shows one card:

- **Switch to Plan and ship** starts a new run on the suggested workflow, with what the Lead found, and stops this one.
- **Continue with Fix a bug** keeps this workflow. Any message to the Lead does the same.
- **Stop the run** ends it.

On the Board the stopped run is one card, and clicking it opens this choice. Under the Lead page header, **Usual steps** marks each step done, running, skipped, added or moved.

### Preset and Custom

A preset is a ready sequence of steps, each with its role and model, kept in the Workflows studio. A run started from it follows it as a plan, as above. A run you like can be saved as a preset from its page with **Save as workflow**.

### Built-in workflows

Start from **Refactor**, **Plan and ship** or **Fix a bug**. A built-in you delete stays deleted until you press **Restore built-in workflows**, which keeps your existing workflows as they are.

### Runs of a workflow

The Workflows list is one grid, and each row shows:

- the name, with its **Use it when** line, and **Built in** or **Edited** in gray;
- the roles of its steps in gray ("Scout, Implementer +1");
- the step count and when it last ran;
- a link with its run count ("3 runs", "No runs").

The row opens the workflow.

The run count link opens the runs of that workflow beside the list, newest first. Each shows a state dot, its session, its spend and its age, and a row opens that run in its session. A run where the Lead followed the workflow counts too, and its row opens the Lead. Past ten runs, **All**, **Running** and **Failed** narrow the list. If the runs can't load, the pane says so with **Retry**.

**Import workflows…** and **Restore built-in workflows…** sit in the page menu.

A run moves its session to the top of **Running** on the board and under **Needs you** in Sessions. It does that when the run stops on a failure, pauses at its limit, or finishes a step and waits to continue. Both places use the same words as the run's row.

### Create and edit a workflow

**New workflow** and **Duplicate workflow** open the same page, "Workflows / New workflow". It starts from **Every run**: initiative, limit, reply length and every role's model read "Same as Every run" until you change them.

The page asks, in order:

- **Name**.
- **Use it when**, and **First, check**: what the Lead confirms before it starts.
- **Stop and ask when**, and **Then suggest**: another workflow to offer when this one stops.
- **Usual steps**. **Draft steps** writes them from **Use it when** and **First, check**.
- **Keep steps in order**: **The Lead may adapt** or **Keep this order**.
- **Models**, one line, "Same as Every run", with **Change**.

Nothing is written until **Create workflow**. The button says why it is off: "Name it first", "Add one step or draft them", "Steps are being drafted". A name another workflow holds shows "A workflow named Fix a bug exists" under the field. If the write fails, the error shows under the form with every field kept, and **Retry** writes again. **Discard** goes back to the list and a toast offers **Undo**, which brings the draft back. A draft you leave stays open when you come back.

**Duplicate workflow** sits in the menu of a workflow page and as a button on each list row. It fills the same page with a copy, "Fix a bug copy", and writes nothing until **Create workflow**.

After **Create workflow** the page is that workflow's page, and it saves as you type. On it, **Models** shows each role in use: muted when it follows Every run, in full with **Reset** when this workflow pins a model.

### Saved steps

Reuse steps across workflows. The built-in steps are read-only, and **Save a copy** makes your own.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-studio-steps-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-studio-steps-light.webp" alt="The Workflows studio on the Saved steps tab: the 7 built-in steps Scout, Investigate, Plan, Implement, Test, Review and Update docs, each with its role, a short description and the model setting Auto, and an empty This workspace list with a New step button">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

### Model per step

Put a light model on a scout and a strong one on the planner. A step follows its role by default, and **Pin a model** gives it its own provider, model and effort, with the same compact provider row as the model picker. Goodboy records what actually ran.

### Initiative

Choose how much a run does on its own, from 1 to 5:

- **1** stops at each step.
- **2** and **3** ask you to approve the plan once, then run on.
- **4** and **5** go on until the run is done or reaches its limit. No level merges, releases or deploys.

That limit is on the run, the session, or a monthly limit on every provider the run can use.

With no limit, an agent that ran 4 times in an hour without you shows **Needs you**. A notice says "Ran 4 times in an hour with no limit set.", and so does its page. Anything you write to it resets the count.

### Pause, resume and skip

#### Pause and continue

**Pause** lets the step in flight finish and starts nothing new, even after a restart. **Continue** picks up from there.

#### Stop

**Stop** in the dock waits until the step has really ended. The run reads **Stopping**, then **Stopped**, and the step reads **Not finished**. **Continue** picks that same step up. If the step doesn't stop, the run stays running and says so.

#### Skip a step

**Skip** passes a step that hasn't finished and keeps what it already wrote.

- If a step says nothing for 15 minutes, the run offers **Continue**.
- When an agent stops without saying it is done and without asking you anything, the agent page reads "This step ended without a result". It offers **Mark step done**.
- The run page shows its state, here **Needs you**, once, as a chip under the title, with **Open step 3**.
- On the step page the dock holds one state line, **Not finished**, with **Retry** and **Continue**. The composer reads "Answer the step".

### Steps that cannot finish

A step that can't finish ends as **Not finished**, and the level you picked decides if the run goes on.

An agent that can't finish a step says so. Goodboy also decides it for an agent that forgets to say so, because a step that stops twice without saying it is done isn't finished.

#### With level 2 to 5

- The step ends as **Not finished** in amber, the run goes on, and the next steps are told what is missing.
- The rows after it say "without step 2", and a part that depends on it doesn't start.
- The run ends as "Finished, 1 step not finished", never plain Done, with a link to the step.
- **Keep working** on the row sends the same agent back to the step.
- **Skipped** stays the word for a step you skipped yourself.

#### With level 1

- The step stops as blocked and **Skip step** sits on its row.
- The field on the step page, whose button reads **Continue**, is the only place to type.

Two steps in a row that don't finish stop the run at any level, and it asks. The reason shows only on the agent's own page, never on the run page or in a notification.

### Every run

Set what every new run starts with on the **Every run** tab of Workflows, between **Workflows** and **Saved steps**. These rows live only here. Settings has no Runs page, and its last row, **Run defaults are in Workflows**, opens this tab.

- **Agents** holds the models, **Reply length** and **Preferred language**. **Runs** holds the Lead, and **Roles** holds each role.
- **Older plan runs** holds the Orchestrator and **Models in older plan runs**, while the workspace has a plan run that isn't discarded.
- **Initiative** holds **New runs**, one level for workflows and the Lead.
- **Spending** holds the **Limit** with **Pause** or **Warn only**.
- **Guidance** is one field for the agents that write code, with **Polish**.
- **Advanced** stays closed and holds **Parallel agents**. It says so while they are on.

Providers and their priority stay on the **Models** page. A change reaches new runs only. Searching Runs, Run defaults or Start as in Settings finds the link here.

The limit here applies to a run started from a chat prefix or a suggestion, and the run page names it **default**. Every kind starts from this one limit.

### Limit

Cap what a run or a session can spend, and choose **Pause runs** or **Warn only**. Amounts take cents, such as `2.50`, and Enter applies them. A paused run offers **Raise limit**.

A workspace that never set a limit starts every new Lead or preset run on $5 and pauses there. A One agent start has no limit chip and no limit. Clear the amount to choose No limit.

### Workflow run

Follow a run step by step, with its sub-agents under their agent and one button that moves it on.

#### The run page

A preset run and an orchestrated run share one page. It shows the goal, one status line and the steps top down, and on a preset run **Add step** under them.

- **Agents** beside the page holds the same steps with their sub-agents.
- Pick a step and it opens as its page, with **Back** to the run.
- A sub-agent that carries a part of a plan names its wave, such as **Runs first** or **Then, in parallel**.
- The line at the end says what the run waits for.
- After a restart, **Continue all** restarts every stopped agent.

A run that stopped, whether at its limit, by you, on a failure or for an approval, still shows the questions its steps asked. Answer them from the run page as anywhere else.

#### Buttons on the run

The run header holds the one button that moves it on, such as **Start step 3**, **Review plan**, **Answer** or **Raise limit**. While nothing waits on you it holds **Pause run**, and once paused **Continue** takes its place.

Everything else sits in the run's **⋯**:

- **Stop run** acts at once, and the toast offers **Continue**.
- **Archive run** acts at once, and the toast offers **Undo**.
- **Delete run** comes last.

#### The branch of a run

Every step stays on the branch the run started on, even when you switch branch. The **Writes to** chip on the run names the branch of the step that is current.

- Closing or removing a branch that a run still uses asks first: **Stop run first** or **Unmount anyway**.
- A step whose branch was detached shows as blocked and names that branch. Its line offers **Reattach**, **Use** the branch you write to, or **Pick a branch**, and your choice starts the step.
- With no other branch to write to, it offers **Add a project**. Pick one and **Add** it, and the step starts on it. A failed add keeps the line and shows the error.

#### An orchestrated run

An orchestrated run opens from **Runs** in the session and reads as one document:

- the goal, with one chip each for when it asks you, its limit and its models, each opening only its own setting;
- one checklist of the steps it decided, the hints it read and what is left;
- the line that says what the orchestrator does now, with the reason for its last choice;
- the result once done, and the hint box at the bottom.

The checklist sits under a **Steps** label and reads top down. Each step is one quiet line: **Step 3**, the role icon, the task, the state and the time.

- The step that works now says **Running**, and a queued step says **Queued**.
- Only a step that needs you or failed takes a colored node and a thin bar at its edge.
- Hover the role icon to see the role card.
- A set of finished sub-agents folds to one line, such as **3 scouts**, with a check. A step opens beside it.
- The time on a step row and on the line at the end counts only the time the agents worked, never the time a step waited for you.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-run-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-run-light.webp" alt="The Runs page of a finished run, Duplicate credit fix, writing to payments-api on hl/fix-duplicate-credit, Done with 5 steps done, three scouts under step 1, a planner, two implementers and a tester, the hints read at step 1 and step 2, two hints queued for the next decision, the summary and the Create report and Create wireframe buttons">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

#### Runs

Runs opens your newest Lead. The other runs sit in the switcher after the run title, newest first. Each shows its state dot and word, and a run from an older release carries an **older run** tag.

**New** in the head starts the next run. **Start a run** from ⌘K opens the field, where **Esc** closes it. With no run yet the field is the page. Back and **Esc** from a run return to the Overview.

A row reads **Stopped** for an agent you stopped and **Ready** for a preset that hasn't started. A saved Runs address opens the newest Lead too.

A row's branch chip opens the Branch page, and a title click opens the run at once. Right click a row and pick **Rename** to edit its title.

The Branch page has a **Runs** tab with the runs of that branch in one list: the ones that need you first, then the ones working, then **N finished**. A run that waits on a question shows **Answer** on its row. **Open branch** on a group opens that tab, and Back from a run returns to it.

When something listens on a port on this branch, the line under the branch name shows up to two ports with a live dot and their name, then **+1 more**. A click on a port opens it. **Ports** opens Ports on this branch.

### Hints to the orchestrator

Steer a run while it goes with a markdown hint, images included. A run that only reads, and has no worktree yet, still takes the images.

- **Queue** keeps the hint for the next decision. On a finished run, **Read 2 queued** reads them all in one new turn.
- **Send now** stops the step in flight, keeps what it wrote and decides again.

The orchestrator picks the steps, so an orchestrated run has no **Add step**. When the project has more than one mount, it sees each one and sends a step to the mount whose repository the step changes. It also says how hard each step is, and Goodboy picks the model for that role and difficulty on your preferred provider. **Models in older plan runs** in **Every run**, shown while such a run exists, lets the orchestrator name the model itself.

#### How a hint reads

Every hint is your message on the run's line, not a step. Its text sits in a bubble, with **You · read at step 3** at the end.

- Queued hints sit under the steps, under **Queued, read at the next decision**. A queued hint has an outlined bubble and says **You · not read yet**.
- A hint's text sits on one line. A hint that is cut, or has a second line, has **Show more** to read the rest and **Show less** to fold it.
- Its images are small thumbnails at the end of the same line, and a click opens them in the viewer. Esc in an open viewer returns to the thumbnail.
- A read hint sits before the step that read it. Once the step is on the list, **read at step 3** is a link that moves to the step, or opens it when it is out of view.

#### The hint box

The box under the page holds only the input and, while hints wait, one line such as **3 hints queued** with **Show**, which scrolls to them.

When the orchestrator reads a queued hint, it moves to the steps. An image you attach to a hint shows once, on its hint, and not again under the goal. The words you are typing stay in the box when a step ends or the page changes under it, and go only when the hint is saved.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-hints-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-hints-light.webp" alt="The foot of a run: step 5 Tester, one hint queued for the next decision with Remove, above the Hint the orchestrator box with its model GPT-5.6 Sol, High and pinned">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

### Why each step, and the run recap

See why each step was picked. A short **Recap** says what is done and what is left, and it is rewritten after each decision.

### Step handoff summary

Each step starts from a short brief instead of the whole previous chat.

- A step on a model that doesn't keep the conversation (Cursor, Codex, Gemini) gets its history as at most 8,000 estimated tokens. The original request is always included.
- The step's transcript says what was carried over and what was left out.
- If the summary fails, Goodboy tries the other models you allow. Only then does it keep the start and end of the chat and mark the brief as degraded, with **Retry**.

### Open questions

Questions from agents arrive as cards. An open one waits under **Needs you** on the Overview, and the **Activity** page keeps the whole list.

#### The question card

- Each question arrives as one card. It says whether the question is **Blocking** and lists numbered answers, with the recommended one tagged and already picked.
- Press **Enter** to send it, pick another with a number key, or write your own.
- The **More** menu of the card holds **Let an agent decide**, **Send as message** and **Dismiss question**, so **Answer** is the one filled button.
- A blocking question holds its step until you answer or choose **Send as message**.
- When an agent asks again in a later turn, only its newest blocking question stays open.
- A run page shows the same card.
- When one agent asks several questions, they page as "1 of 3" with the number left, and the last **Answer** sends them together.

#### Questions in the Activity

The **Questions** section at the top of the Activity page lists them under **Needs you** and **Answered**, with the answer in gray. A row goes to that question on the Overview, where you answer it. A session has no Questions tab, and the section is hidden until an agent has asked something.

- With two or more branches among the questions the same **By branch** and **By state** switch applies, with the same choice for the session.
- A branch with a waiting question comes first. Its answered questions fold into **2 answered**.
- A question with no agent, or whose branch was detached, sits in **No branch**.
- A question of an agent on two branches is drawn in both groups with **Also on feat/retry-budget**. Answering, handing off or dismissing it in one group moves it in both.
- Every way to a question lands on the Overview with the question open. **Close** goes back to where you came from, even after the last answer.
- The role in the drawer title ("Implementer asks") opens the agent that asked, or its run step when it asked inside a run. **Open agent** in a row's right click menu does the same.

### Let an agent decide

Hand a question to another agent with a hint and a model from **Let an agent decide**, then press **Send to agent**. Its answer counts as yours, and **Answer it yourself** takes it back.

From initiative level 3 a new question goes to that agent on its own. At levels 1 and 2 you hand it over yourself, and when that agent can't answer you can hand it over again. Under its answer, **Answer differently** sends yours as the next turn.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-question-agent-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-question-agent-light.webp" alt="A session with Which queue should the delivery retries run on? open in the drawer on Let an agent decide: An agent decides with GPT-5.6 Sol, a hints box, Cancel, Skip and Send to agent">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

### Import workflows

Bring custom workflows over from your other workspaces with **Import** in the Workflows studio. You can undo edits with the **Undo** toast or **⌘Z** outside text fields.

## Under the hood

- Provider routing: `workflowRoutingCodec.ts` reads provider ids and effort levels from the shared registry. `orchestratedRun.sqlite.test.tsx` covers a Copilot step starting and Retry after its agent write failed. Stored rows need no repair.
- Older runs: the rows stay in `session_workflows` with their `execution_mode` (`m091-workflow-execution-mode.ts`), and no migration touches them. `exportOlderRuns` runs `listSessionsWithOlderRuns` and `exportOlderRunsOfSession` after the migrations at boot (`older-runs-export.test.ts`, `boot/index.test.ts`).
  - It stores a cutoff once (`workflow.older-runs-cutoff`) and exports only rows created before it.
  - One transaction per session writes a `report` artifact per run. Its id is `older-run-<run id>`, its `reportType` is `older-run`, and `olderRunMarkdownOf` writes the Markdown.
  - The same transaction sets the stop kind `saved` and the `done` outcome on the open runs, and skips their pending steps.
  - It ends by writing the done marker `workflow.older-runs-exported:<session id>` in `settings`. A failed transaction writes none of it.
  - A session whose step holds a live turn (`turn_is_live`) is deferred, and a session with no agent to own the note stays unmarked and untouched.
  - The next release drops engine rows only for sessions that hold the done marker.
  - `isRunReadOnly` is the one test the store actions, the dock, the step rows and the phone handlers read (`readOnlyRun.test.ts`).
  - `sessionRunsOf` keeps the `orchestrated` and `preset` kinds, `runKindLineOf` words their line, and `LeadRunMenu` adds the `NAMES.runKind.olderRun` tag.
- Preset as a plan: `runRouteOf` sends a named preset to `presetRouteOf` with `follow` and a matched one with `adapt`. `startRoutedRun` spawns the Lead with the ask and the process text, and passes the route to the spawn. The Lead reads the steps, their briefs, their pinned models and the closeness from its guide record each turn (`ensureRunGuide`). The chip words are `START_KIND_COPY.closeness` and the route words `RUN_ROUTE_COPY.closeness` (`startRoutedRun.test.ts`).
- Run transcript doors: `workflowRun.stepTranscript` and `OrchestratedTailVerb` navigate to the step agent page and close the drawer, keeping one composer (`workflowRun.subagent.test.ts`, `run-pages.test.tsx`, `failure-links.test.tsx`).
- Create and edit: `useWorkflowEditor` holds the draft; `create` is the only write of a new workflow, and `useWorkflowAutosave` runs only for a saved one. `createBlockOf` words the reason under **Create workflow**, and `startWorkflowGeneration` with `isDraftOnly` drafts steps without a write (`createWorkflow.test.tsx`, `createFlow.test.ts`, `startWorkflowGeneration.draft.test.ts`). **Models** pins steps through `pinRoleSteps` and reads them with `rolePinOf`, so a pin reaches step routing as a step pin (`stepRouting.test.tsx`). Scenes: `u52-workflow-create-*`.

This part is for contributors and agents who change the feature.

- Stopped run questions: `runQuestionsPlacementOf` decides if `OrchestratedTail` and `RunTail` draw the run's open questions, and where. It reads the phase and the run stop. The questions show in the paused, limit, failed, stopped, needs-approval and plan-approval phases. They also show on any stop other than `questions`, whatever the phase. In `plan-question` and `plan-revising` the planner's tail and the header Answer own the questions, so the cluster stays hidden. They sit before the state line when one question `isBlocking`, else after it. A finished run and the in-flight phases with no stop hide them.
- Stopped run questions are the same cards as in Needs you. `answerOpenQuestions`, `sendQuestionAsMessage` and `spawnQuestionDelegates` take no stop into account, so an answer reaches the asking agent as it does from the drawer.
- Stopped run tail of a preset run: `RunTail` draws the cluster from the run stop, whatever the tail verb. A step still running or an agent stopped by a restart does not hide it. `stoppedQuestionTailOf` gives each non-question stop kind its own word, so no stop reads "Waiting for your answer".
- Run tail words: `runTailOf` says one word of `NAMES` (Running, Needs you, Needs approval, Stopped, Paused, Failed, Not finished, Ready, Queued) and at most one verb. The sentence of a stop sits at the head of the agent page (`NextActionStrip`, `QuietStepStrip`), never on the tail (`runTailOf.test.ts`).
- Turn breaker: every workflow turn passes `admitWorkflowTurn`. `readAgentRunLimit` reads the session budget and the monthly rules fresh, and a failed read is reported and leaves the breaker on. A limit is a run or session limit in pause mode, or a monthly rule on every provider the agent can route to. With one, `admitRunBudget` refuses a turn past it and saves the run stop. With none, the turn claims `claimWorkflowTurn`. `haltRunawayWorkflowAgent` writes `blocked` with `stoppedBy: 'breaker'` and posts "Ran 4 times in an hour with no limit set." `resolveNextAction` reads `breaker` back as that sentence on the agent page (`resolveNextAction.test.ts`). A failed write is reported and the turn is still not sent (`store.workflow-turn-breaker.test.ts`).
- Run page checklist: `RunTreeRow` draws every step on `ActivityRow` `density="feed"`, with the step label in the `wide` ordinal slot. `runStepTone` picks the tone, so the bar shows only on attention and failed. No title is bold (`RunTree/index.test.tsx`).
- Step state: `RunTreeChecklistCells` puts `RunTreeStepState` in the `ActivityMeta` state column, then the stuck action and the time. The column says `NAMES.running`, `NAMES.queued`, or the word of a step that did not finish. A step that waits or failed shows it by node and bar only, so **Needs you** stays once on the page.
- Fold row: `RunTreeFoldRow` draws the quiet done `WorkNode` and shows the summary without its trailing **done**, which stays in the button's name (`index.folds.test.tsx`).
- Planned steps: `OrchestratedPlanRow` keeps the step columns (`w-12` ordinal, the role glyph), so its label lines up with the task of a step.
- `OrchestratedChecklist` draws the **Steps** label with `SectionLabel` and counts the top-level agents once.
- Hint node: `OrchestratedHintRow` draws a queued, reading or read hint as `ActivityMessage` `density="feed"`. The quiet message `WorkNode` sits in the `OrchestratedPlanSlot` column, and `OrchestratedHintByline` writes the byline (`hintRows.test.tsx`). `OrchestratedChecklist` draws all three states: read ones before their step or in `trailing`, queued and reading ones through `OrchestratedQueue` in `trailing`, after the read ones. `OrchestratedComposer` holds only the input and the `data-hint-queue-line` with **Show**, which scrolls `[data-hint-queue]` into view. The line floats over the input in `AnchoredLayer`.
- Hint thumbnails: the row gives `AttachmentStrip` `size="compact"` (24px, from `stripLayout`) right after the bubble. `GoalAttachmentsStrip` leaves out ids in any `hint.attachmentIds` of the run (`useRunHintAttachmentIds`).
- Hint draft: `OrchestratedComposer` keeps the unsent text in `orchestratorHintDrafts` (slice `store/slices/orchestratorHintDrafts`), keyed by run id and evicted with the run, and hands it to `OrchestratorHintComposer` as `draft`. Text typed before the swap carries over. It empties the entry only after a successful send. The composer empties it on send. If the save fails, it calls `restoreOrchestratorHintDraft`. That writes the text only while the entry for the submitted run is empty. A newer draft is never overwritten. Staged files stay in `usePromptFiles` local state and do not survive a remount.
- Hint state: `HintRowStateProvider` in `OrchestratedRunPage` keeps its expansion and open image by run and hint id. `useHintRowState` moves focus to the same control when the row moves.
- Hint line: `RunTreeRows` hands each hint the ink of the segment above it (`railInkAbove`), and `OrchestratedHintRow` draws it through the row with `railThroughOf` and `TimelineRail`, at the height `useMeasuredNode` measures. The last hint gets no line below.
- Hint text: `useMeasuredNode` measures the bubble. Open, the body shows the lines after the first, or the whole text of a one line hint. `hintIsLong` adds the newline rule to decide when **Show more** shows.
- Hint list: `orchestratedChecklistOf` gives one read hint per row. It sends a hint read with no recorded step to the trailing hints.
- Hint images: `useHintImageItems` asks `loadGoalAttachments` once per run. A failed load is reported on the session and shows **Retry**.
- Hint figure: the `workflow-hints` figure in `docs/figures.json` still shows the old queued chip with its line count.
- Carried history: `PRIOR_TURNS_BUDGET_TOKENS` sets the 8,000 token budget.
- Run step mount: a step agent is created with `mountId` from `selectRunStepMountId`. It is the mount the orchestrator names in `step.mountId`. Else it is the mount of the run's latest step agent that has one. An id that is not a writable mount of the session is ignored, so a made-up id never starts a step elsewhere.
- Orchestrator mounts: `orchestrateNextStep` puts the writable mounts of the session in `OrchestratorInput.mounts` (id, project name, branch), for preset runs too. With two or more, `buildOrchestratorUserPrompt` lists them and `orchestratorSystemPromptFor` adds the rule that teaches the `mountId` step field. With one mount the prompts do not change.
- `prepareTurn` aims every agent at its own mount, and a run step else at that latest pin, and uses the active mount only when the agent has none yet. `resolvePhaseAgent` then writes the mount the turn ran in to `agents.mount_id`, so the first step pins it.
- Not finished is `skipped` with a non-empty `outputSummary`: `notFinishedKindOf` (`@goodboy/core/workflows`) reads it, and a user skip writes no summary. A part that did not start carries the `Did not start: ` prefix and is never counted as stuck. `continueOrPause` returns `stuck` for a hands-free agent (autoRun on) that sent `<<step-stuck>>` or `<<cluster-stuck>>`, or stopped after the retry, and `finalizeWorkflowStep` or `advanceClusterImplementation` then ends it through `skipStuckStepAndAdvance` with `agentId` and `reason`. A silent stop stores `SILENT_STUCK_REASON`. `isAfterStuckAgent` blocks the second one in a row. `keepWorkingOnStep` reopens a not finished step, `composeMissingStepsSection` lists what is missing in the next kickoff, and `RunNotFinishedLinks` draws the links of the end line.
- A pinned mount that is gone blocks the step: `blockRunStepOnGoneMount` marks it `blocked` and throws `RunStepMountBlockedError`, which `orchestrateNextStep` swallows. An explicit mount on the turn overrides the pin and replaces it.
- `selectMountBlockedStep` derives the block from the store state it is given: the first root step that is `blocked` and whose pin (`pinnedMountIdOf`) is not a writable mount. It carries the branch, whether the row and the folder still allow a reattach, the active mount as the suggestion and the other writable mounts. `OrchestratedMountBlock` draws it in the run tail, with `StepProjectAdd` (it shares `ProjectPickList` with `AutoProjectAsk`) when there is no reattach and no other writable mount: it calls `ensureProjectMounted` for the session, then `resolveMountBlockedStep` with `use` on the new mount, and shows a failure inline, `orchestratedTailOf` keeps nothing beside it, and `AgentStepRow` drops the estimate of a blocked step that never started.
- `resolveMountBlockedStep` runs the three choices. It re-checks the block, attaches the mount for **Reattach**, writes `pending` and the chosen `mountId` with `invokeAgentUpdateStatus`, then calls `activateWorkflowAgent`. A failed start writes `blocked` back and rethrows.
- While a block exists, `orchestrateNextStep` returns before it decides and `addWorkflowOrchestratorHint` queues the hint, so the run never makes a second step on the same pin. `recoverStuckStep` returns for the blocked step: the block stays the one ask.
- `selectCurrentStepPin` gives the run header chip (`RunWriteDestination`): the pin of the first unsettled root step, else the last one. It replaces the session's active mount only when they differ or the pin is gone.
- The detach guard reuses the `forgetMount` check: `pinnedRunsOf` lists the open runs with a step on the mount. `mount.close` (`pinnedRunIds`, `pinnedRunLabel` on `MountFacts`) and `DetachConfirm` show **Stop run first** and **Unmount anyway**; `forgetMount` still refuses.
- Auto children already launch on the mount of their delegation.
- Re-asked questions: `autoPopulateContext` calls `supersedeEarlierBlockingQuestions`. It closes the agent's open blocking questions from earlier turns of the run. They become answered with `[resolved by agent]`, already delivered. No schema change. A question of the same turn stays.
- `holdForUserQuestion` holds a step whose agent has an open blocking question in `sessionOpenQuestions`. `continueOrPause` then never sends the continue prompt.
