# Workflows

A workflow runs several agents in one session, each step with its own role, weight and effort. Use it to split a job into steps such as scout, plan, implement and review, and to steer the run while it goes. You choose how much it asks you and how much it may spend.

### Run a preset

Run a preset from **Use a workflow** in the **+** menu, or take the one **Start a run** offers. The run gets a Lead with the preset as its plan, and its row reads "Lead · plan Fix a layout". You edit a preset's steps, roles and models on the **Workflows** tab of **Workspace**. Open it from Workspace, from the **Workflow** chip beside the message box of a new session, or with ⌃6.

A workflow you open is a page under the tab. Its crumbs read "Harborline › Workflows › Fix a bug". **Esc** and the crumbs go up one step, to the list, and the first crumb opens the Workspace page. **New workflow** is the one filled button of the tab.

### Older runs

A run started before runs had a Lead is kept as a note.

- The first launch of 0.51.0 saves each older run as a read only note in the Artifacts of its session. The note is a report titled "Older run" and the run's goal. It holds the goal, the summary, why the run stopped and every step with its status and what it wrote.
- Since 0.52.0 the run is gone once its note is saved, on every launch, whichever version the copy came from. The steps that had not started are skipped. A step that failed, stopped or waited for you keeps that status and stays readable as an agent. You can't restart it: neither the run nor a step has **Continue**, **Start**, **Retry**, **Skip and go on**, an answer field or a hint box. To go on, start a new run and let the Lead read the note.
- Goodboy saves each session all at once. If the save fails, the session keeps its runs as they were and the next launch tries again. The other sessions aren't held back.
- A session whose step is still working at that launch waits for a later launch. A run you start after the first launch of 0.51.0 is never touched.
- New runs never start the orchestrator.
- The orchestrator engine is gone. The notes stay readable.
- An older run has no page of its own. A link to it opens the Overview, a step of it opens as its agent, read only, and **Up** goes back to the Overview.

### A preset as the plan a run starts from

A preset you pick in **Start a run** starts a Lead with that preset as its plan. The run's line reads "Lead · plan Fix a layout". The Lead reads your ask first, then the preset's steps.

The run's line says how close the Lead keeps to the steps:

- **Keep steps** runs the saved steps in their order. The Lead asks before it adds, skips or moves one. A taken preset starts this way unless you turn it off.
- **May change steps** lets the Lead add, skip or move a step, and it says why.

### The Lead follows the workflow

The Lead reads the workflow's **First, check** and **Stop and ask when** on every turn. No agent writes code before the Lead reports the first check.

When the check fails, the run stops and the Lead page shows one card:

- **Switch to Plan and ship** starts a new run on the suggested workflow, with what the Lead found, and stops this one.
- **Continue with Fix a bug** keeps this workflow. Any message to the Lead does the same.
- **Stop the run** ends it.

On the Board the stopped run is one card, and clicking it opens this choice. Under the Lead page header, **Usual steps** marks each step done, running, skipped, added or moved.

### Preset and Custom

A preset is a ready sequence of steps, each with its role and weight, kept on the **Workflows** tab of **Workspace**. A run started from it follows it as a plan, as above. A run you like can be saved as a preset from its page with **Save as workflow**.

### Built-in workflows

Start from **Refactor**, **Plan and ship** or **Fix a bug**. A built-in you delete stays deleted until you press **Restore built-in workflows**, which keeps your existing workflows as they are.

### Runs of a workflow

The Workflows list is one grid, and each row shows:

- the name, with its **Use it when** line, and **Edited** in gray when you changed a built-in;
- the step count;
- a link with its run count and last run ("3 runs, last 2d ago", "No runs yet").

The row opens the workflow. **New workflow** sits at the right of the page head, next to the guide button.

The run link opens the runs of that workflow beside the list, newest first. Each shows a state dot, its session, its spend and its age, and a row opens that run in its session. A run where the Lead followed the workflow counts too, and its row opens the Lead. Past ten runs, **All**, **Running** and **Failed** narrow the list. If the runs can't load, the pane says so with **Retry**.

**Import workflows…** and **Restore built-in workflows…** sit in the page menu.

A run moves its session to the top of **Running** on the board and under **Needs you** in Sessions. It does that when the run stops on a failure, pauses at its limit, or finishes a step and waits to continue. Both places use the same words as the run's row.

### Create and edit a workflow

**New workflow** and **Duplicate workflow** open the same page, "Workflows / New workflow". It starts from the rules of the workspace: initiative, limit and reply length follow them until you change them.

The page asks, in order:

- **Name**, **Use it when**, **First, check**, **Stop and ask when** and **Then suggest**, one group.
- **Usual steps**. **Draft steps** shows once **Use it when** or **First, check** has text, and writes the steps from them.
- **Step order**: **Lead may adapt** or **Fixed**.

Nothing is written until **Create workflow**. The button says why it is off: "Name it first", "Add one step or draft them", "Steps are being drafted". A name another workflow holds shows "A workflow named Fix a bug exists" under the field. If the write fails, the error shows under the form with every field kept, and **Retry** writes again. **Discard** goes back to the list and a toast offers **Undo**, which brings the draft back. A draft you leave stays open when you come back.

**Duplicate workflow** sits in the menu of a workflow page and as a button on each list row. It fills the same page with a copy, "Fix a bug copy", and writes nothing until **Create workflow**.

After **Create workflow** the page is that workflow's page, and it saves as you type.

### Saved steps

Reuse steps across workflows. **Open saved steps** under the list opens them as a page of the tab, "Harborline › Workflows › Saved steps". The built-in steps are read-only, and **Save a copy** makes your own.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-studio-steps-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-studio-steps-light.webp" alt="The Workflows studio on the Saved steps tab: the 7 built-in steps Scout, Investigate, Plan, Implement, Test, Review and Update docs, each with its role, a short description and the model setting Auto, and an empty This workspace list with a New step button">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

### Weight per step

Put a light weight on a scout and a heavy one on the planner. A step follows its role by default, and **Weight** gives it **Heavy**, **Standard** or **Light**, with an optional **Effort** from the levels the models of that weight offer. Goodboy picks the model when the step runs, among the providers that are on and connected, and lowers the effort to what that model supports. A step never runs on a provider that is Off. A step that used to pin a model keeps the pin in its file, reads it as the weight of that model and runs on a model of that weight. Goodboy records what actually ran.

### Rules for every run

Set what every new run starts with on the **Rules** tab of **Workspace**. Settings has no Runs page. A search for Runs or Run defaults, and any older link to them, opens **Rules › Initiative**.

- **New runs** holds the **Level**, one level for workflows and the Lead.
- **Each new run** holds the **Limit** with **Pause the run** or **Warn only**. It used to be called Limit.
- **How agents answer you** holds **Reply length** and **Preferred language**. It used to be called Replies.
- **Models in older plan runs** shows only while the workspace has a plan run that isn't discarded. Models are chosen on the **Models** page, by weight.
- **Guidance** is one field for the agents that write code, with **Polish**.
- **Advanced** stays closed and holds **Parallel agents**. It says so while they are on.

Providers and their priority stay on the **Models** tab. A change reaches new runs only.

The limit here applies to a run started from a chat prefix or a suggestion, and the run page names it **default**. Every kind starts from this one limit.

### Limit

Cap what a run or a session can spend, and choose **Pause runs** or **Warn only**. Amounts take cents, such as `2.50`, and Enter applies them. A paused run offers **Raise limit**.

A workspace that never set a limit starts every new Lead or preset run on $5 and pauses there. Clear the amount to choose No limit.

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
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-question-agent-light.webp" alt="A session with What should a repeated webhook return? open on Let an agent decide: An agent decides with GPT-5.6 Sol, a hints box, Cancel, Skip and Send to agent">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

### Import workflows

Bring custom workflows over from your other workspaces with **Import** on the **Workflows** tab of **Workspace**. You can undo edits with the **Undo** toast or **⌘Z** outside text fields.

## Under the hood

- Provider routing: `workflowRoutingCodec.ts` reads provider ids and effort levels from the shared registry. Stored rows need no repair.
- Older runs: the rows stay in `session_workflows` with their `execution_mode` (`m091-workflow-execution-mode.ts`); only `m256-drop-exported-runs.ts` and `dropExportedOlderRuns` delete them, and only for a session that holds the done marker. `exportOlderRuns` runs `listSessionsWithOlderRuns` and `exportOlderRunsOfSession` after the migrations at boot (`older-runs-export.test.ts`, `boot/index.test.ts`).
  - It stores a cutoff once (`workflow.older-runs-cutoff`) and exports only rows created before it.
  - One transaction per session writes a `report` artifact per run. Its id is `older-run-<run id>`, its `reportType` is `older-run`, and `olderRunMarkdownOf` writes the Markdown.
  - The same transaction sets the stop kind `saved` and the `done` outcome on the open runs, and skips their pending steps.
  - It ends by writing the done marker `workflow.older-runs-exported:<session id>` in `settings`. A failed transaction writes none of it.
  - A session whose step holds a live turn (`turn_is_live`) is deferred, and a session with no agent to own the note stays unmarked and untouched.
  - `m256` deletes the `session_workflows` rows created before the cutoff in each marked session, so its agents, questions, notes and spans lose the run link and its goal files move to the session. `nudge_events` and `plan_consumptions` stay: live code still writes them (`m256-drop-exported-runs.test.ts`).
  - A session with no marker keeps its rows, and a run created after the cutoff stays.
  - A copy from 0.50 or older has no cutoff when `m256` runs. So `exportOlderRuns` ends each launch with `dropExportedOlderRuns`, the same unlinks and delete in one transaction. A second run changes nothing (`m256-drop-exported-runs.test.ts`).
  - The agents of a dropped run keep their `step_id`. `isOrphanStep` names a step with no run, and `isRunReadOnlyIn` treats it as read only (`continueStoppedAgent.test.ts`). Next and the inactivity reader never take it for a conversation (`deriveNextSteps.test.ts`, `inactivityInputsOf.test.ts`).
  - `isRunReadOnlyIn` is the one test the store actions, the dock, the step rows and the phone handlers read (`readOnlyRun.test.ts`).
  - `canonicalLocation` turns a `run` target into the Overview, or into the step's agent place. `parentPlace` sends Up from a step to the Overview. `RunsLanding` shows the list of runs, or the Start a run field when there is none (`RunsLanding/index.test.tsx`).
  - `sessionRunsOf` keeps the `orchestrated` and `preset` kinds, `runKindLineOf` words their line, and `LeadRunMenu` adds the `NAMES.runKind.olderRun` tag.
- The tab: `WorkflowsTab` (`app/components/WorkspacePage/WorkflowsTab/`) frames `WorkflowsPanel`, and `WORKFLOWS_TAB_PLACE` and `RUN_DEFAULTS_PLACE` (`workflowsPlace.ts`) are the two addresses. The `workflows` destination, `openWorkflowsPage`, the changelog screens, the guide link and Search or run open the first. `SettingsStudio` hands the old `workflows` and Run defaults pages to the two places, and a searched row rides along in `everyRunFocusRow` for `RulesRowFocus`. `workflowsTrailHead` draws the first two crumbs of the editor and of Saved steps, and `StudioTrail` makes Esc go up one (`WorkflowsTab/index.test.tsx`).
- Preset as a plan: `runRouteOf` sends a named preset to `presetRouteOf` with `follow` and a matched one with `adapt`. `startRoutedRun` spawns the Lead with the ask and the process text, and passes the route to the spawn. The Lead reads the steps, their briefs, their pinned models and the closeness from its guide record each turn (`ensureRunGuide`). The chip words are `START_KIND_COPY.closeness` and the route words `RUN_ROUTE_COPY.closeness` (`startRoutedRun.test.ts`).
- Create and edit: `useWorkflowEditor` holds the draft; `create` is the only write of a new workflow, and `useWorkflowAutosave` runs only for a saved one. `createBlockOf` words the reason under **Create workflow**, and `startWorkflowGeneration` with `isDraftOnly` drafts steps without a write (`createWorkflow.test.tsx`, `createFlow.test.ts`, `startWorkflowGeneration.draft.test.ts`). A step stores its weight as its `size` (`stepWeightOf`, `weightOfStepSize`, `stepSizeOfWeight`), and `routeTurn` asks `stepWeightRoute` for the model when the step runs (`stepWeightOf.test.ts`, `stepWeightRoute.test.ts`). Scenes: `u52-workflow-create-*`.

This part is for contributors and agents who change the feature.

- Re-asked questions: `autoPopulateContext` calls `supersedeEarlierBlockingQuestions`. It closes the agent's open blocking questions from earlier turns of the run. They become answered with `[resolved by agent]`, already delivered. No schema change. A question of the same turn stays.
