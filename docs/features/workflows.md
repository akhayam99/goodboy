# Workflows

A workflow runs several agents in one session, each step with its own role, weight and effort. Use it to split a job into steps such as scout, plan, implement and review, and to steer the run while it goes. You choose how much it asks you and how much it may spend.

### Run a preset

Run a preset from **Use a workflow** in the **+** menu, or take the one **Start a run** offers. The run gets a Lead with the preset as its plan, and its row reads "Lead · plan Fix a layout". You edit a preset's steps, roles and models on the **Workflows** tab of **Workspace**. Open it from Workspace, or from the **Workflow** chip beside the message box of a new session.

A workflow you open is a page under the tab. Its head has one back button, **Back to Workflows**, then the workflow's name. The button and **Esc** go back to the list. **New workflow** is the one filled button of the tab.

### Older runs

A run started before runs had a Lead is kept as a note. You read it in the Artifacts of its session. To go on, start a new run and let the Lead read the note.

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

On the Board the stopped run is one card, and clicking it opens this choice. Under the title of the run, **Usual steps** says how many are done. Hover it for the steps and each change.

### Preset and Custom

A preset is a ready sequence of steps, each with its role and weight, kept on the **Workflows** tab of **Workspace**.

### Built-in workflows

Start from **Refactor**, **Plan and ship** or **Fix a bug**. A built-in you delete stays deleted until you press **Restore built-in workflows**, which keeps your existing workflows as they are.

### Runs of a workflow

The Workflows list is one grid, and each row shows:

- the name, with its **Use it when** line, and **Edited** in gray when you changed a built-in;
- the step count;
- a link with its run count and last run ("3 runs, last 2d ago", "No runs yet");
- **Start a run**, which opens a new session that follows the workflow. The page of a workflow has the same button in its head. While it can't start, the button says why on hover and on focus.

The row opens the workflow. **New workflow** sits at the right of the page head, next to the guide button.

The run link opens the runs of that workflow beside the list, newest first. Each shows a state dot, its session, its spend and its age, and a row opens that run in its session. A run where the Lead followed the workflow counts too, and its row opens the Lead. Past ten runs, **All**, **Running** and **Failed** narrow the list. If the runs can't load, the pane says so with **Retry**.

**Import workflows…** and **Restore built-in workflows…** sit in the page menu.

A run moves its session to the top of **Running** on the board and under **Needs you** in Sessions. It does that when the run stops on a failure, pauses at its limit, or finishes a step and waits to continue. Both places use the same words as the run's row.

### Create and edit a workflow

**New workflow** and **Duplicate** open the same page, "Workflows / New workflow". It starts from the rules of the workspace: initiative, limit and reply length follow them until you change them.

The page asks, in order:

- **Name**, **Use it when**, **First, check**, **Stop and ask when** and **Then suggest**, one group.
- **Usual steps**. **Draft steps** shows once **Use it when** or **First, check** has text, and writes the steps from them.
- **Step order**: **Lead may adapt** or **Fixed**.

Nothing is written until **Create workflow**. The button says why it is off: "Name it first", "Add one step or draft them", "Steps are being drafted". A name another workflow holds shows "A workflow named Fix a bug exists" under the field. If the write fails, the error shows under the form with every field kept, and **Retry** writes again. **Discard** goes back to the list and a toast offers **Undo**, which brings the draft back. A draft you leave stays open when you come back.

The menu of a list row has **Start a run**, **Duplicate** and, on a workflow of yours, **Delete** with Undo. **Start a run** opens a new session with that workflow picked. **Duplicate** fills the same page with a copy, "Fix a bug copy", and writes nothing until **Create workflow**.

After **Create workflow** the page is that workflow's page, and it saves as you type.

### Saved steps

Reuse steps across workflows. **Open saved steps** under the list opens them as a page of the tab, "Harborline › Workflows › Saved steps". The built-in steps are read-only, and **Save a copy** makes your own.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-studio-steps-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-studio-steps-light.webp" alt="The Saved steps page: the 7 built-in steps Scout, Investigate, Plan, Implement, Test, Review and Update docs, each with a short description and the model setting Auto, and a New step button">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Weight per step

Put a light weight on a scout and a heavy one on the planner. A step follows its role by default, and **Weight** gives it **Heavy**, **Standard** or **Light**, with an optional **Effort** from the levels the models of that weight offer. Goodboy picks the model when the step runs, among the providers that are on and connected, and lowers the effort to what that model supports. A step never runs on a provider that is Off. A step that used to pin a model keeps the pin in its file, reads it as the weight of that model and runs on a model of that weight. Goodboy records what actually ran.

### Rules for every run

Set what every new run starts with on the **Rules** tab of **Workspace**. A search for Runs or Run defaults opens **Rules › Initiative**.

- **Runs with a Lead** is the level, one for workflows and the Lead.
- **Limit for each run** is where a new run pauses.
- **How agents answer you**, in **About you**, holds the length and the language.

- **Instructions** is one text for the Lead, every agent it starts and new chats, with **Polish**.

Providers and their priority stay on the **Models** tab. A change reaches new runs only.

The limit here applies to a run started from a chat prefix or a suggestion, and the run page names it **default**. Every kind starts from this one limit.

### Limit

Cap what a run or a session can spend. A run pauses at its limit. For a session you choose **Pause runs** or **Warn only**. Amounts take cents, such as `2.50` or `2,50`, and Enter applies them. An amount that reads two ways, such as `1,000`, is not saved: the field asks for `1000` or `1`. A paused run offers **Raise limit**.

A workspace that never set a limit starts every new Lead or preset run on $5 and pauses there. Clear the amount to choose No limit.

Agents already running finish, so a run can end above its limit. Copilot turns have no price, so a limit can't count them. The spend chip of the Lead says how many turns that leaves out.

### Open questions

Questions from agents arrive as cards. An open one waits under **Needs you** on the Overview, and the **Activity** page keeps the whole list.

#### The question card

- Each question arrives as one card. It says whether the question is **Blocking** and lists numbered answers, with the recommended one tagged and already picked.
- Press **Enter** to send it, pick another with a number key, or write your own.
- The **More** menu of the card holds **Let an agent decide**, **Send as message** and **Dismiss question**, so **Answer** is the one filled button.
- A blocking question holds its step until you answer or choose **Send as message**.
- When an agent asks again in a later turn, only its newest blocking question stays open.
- A run page shows the same card. On the Overview the card is the one of Home, where one press answers and **Undo** has five seconds.
- When one agent asks several questions, they page as "1 of 3" with the number left, and the last **Answer** sends them together.

#### Questions in the Activity

The Activity page starts with **Needs you**: every question that waits, and every permission, plan or OK. A row goes to the place where you answer it. Below it one quiet line says how many were answered, and a click lists them with the answer in gray. A session has no Questions tab, and nothing shows here until an agent has asked something.

- Every way to a question lands where it waits: the page of its run, the page of its agent, or the Overview.
- **Open agent** in a row's right click menu goes to the agent that asked.

### Let an agent decide

Hand a question to another agent with a hint and a model from **Let an agent decide**, then press **Send to agent**. Its answer counts as yours, and **Answer it yourself** takes it back.

From initiative level 3 a new question goes to that agent on its own. At levels 1 and 2 you hand it over yourself, and when that agent can't answer you can hand it over again. Under its answer, **Answer differently** sends yours as the next turn.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-question-agent-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workflow-question-agent-light.webp" alt="The question What should a repeated webhook return? in the chat of a session, open on Let an agent decide: An agent decides with Sonnet 5.6 at Medium, Cancel, a hints box and Send to agent">
</picture>

<sub>Screenshot from Goodboy 0.68.2</sub>

### Import workflows

Bring custom workflows over from your other workspaces with **Import** on the **Workflows** tab of **Workspace**. You can undo edits with the **Undo** toast or **⌘Z** outside text fields.

## Under the hood

The tables, the built-in steps and the run defaults are in [Workflows](../workflows.md), and how the Lead follows a preset is in [Auto](../auto/workflows-and-plans.md#following-a-workflow).

- Older runs: `exportOlderRuns` writes the notes after the migrations at boot, and ends each launch with `dropExportedOlderRuns`. One transaction per session writes the notes and the done marker in `settings`, so a failed one leaves the session as it was.
  - It exports only rows created before a cutoff it stored once. A session whose step holds a live turn waits for a later launch, and one with no agent to own the note stays untouched.
  - Rows are deleted only in a session that holds the marker. `m256` does the same for a copy of the database that comes from an older build.
  - `isRunReadOnlyIn` is the one test the store actions, the dock, the step rows and the phone read.
- New workflow: `create` in `useWorkflowEditor` is the only write, and `useWorkflowAutosave` runs only for a saved one. `startWorkflowGeneration` with `isDraftOnly` drafts steps without a write.
- Weight: a step stores it as its `size`, and `routeTurn` asks `stepWeightRoute` for the model when the step runs.
- The time of a question: `insertOpenQuestion` never dates it before its request, even when the clock goes back, because the chat places its card by that time.
- Re-asked questions: `supersedeEarlierBlockingQuestions` closes the agent's open blocking questions from earlier turns of the run as answered and delivered. A question of the same turn stays.
