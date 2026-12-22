# Start a task

Begin from an issue, a workflow or a question. Everything starts as one draft, and it becomes a session only when you press Start, so empty sessions don't pile up.

### Start a run

Write what you want done and press Start. A Lead runs it: it plans only when the work has parts, then starts the agents it needs.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/start-story-plan-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/start-story-plan-light.webp" alt="The Overview of Retried webhooks post a second credit: Needs you with the Lead plan to approve and Review plan, then Next and Projects">
</picture>

<sub>Screenshot from Goodboy 0.63.0</sub>

#### Where the field is

- On a session's Runs place, the **Start a run** field is the page while it has no run. With runs, Runs lists them and **Start a run** at the top of the list starts one.
- **Start** in a session's New menu, and ⌘K, open the field. ⌘K also offers **Start from** each preset, which opens the field with that workflow already taken.
- The last step of setup shows this field too, for a first task the Lead plans.

#### Write the ask

- Under the box, a line reads "Starts as ..." with the reason. It changes as you type, before you press Start.
- A `~` or an `@` in the field is plain text for the Lead. Workflows come from the suggestion row or from **Use a workflow** in the **+** menu.
- The paperclip, paste and drop attach files and images, whatever the kind. They go with the run to its first agent. A file that can't be attached says why on the box, and the text and the other files stay.
- Press ↵ to start and ⇧↵ to add a line.

#### How Goodboy picks

The pick is a rule table in the app, with no model call. Goodboy reads it top to bottom until a row holds.

| Order | If                                                                                                 | Goodboy starts                        |
| ----- | -------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 1     | You said it: `~Fix a layout`                                                                       | A Lead with that workflow as its plan |
| 2     | A task is linked, or the ask is a list or names many places ("every page")                         | A Lead                                |
| 3     | The session's open pull request fails its checks or has changes requested, and the ask is about it | A Lead                                |
| 4     | A question, a check or one file                                                                    | A Lead                                |
| 5     | Nothing above                                                                                      | A Lead                                |

- A Lead never follows a workflow you didn't pick.
- When the ask names a saved workflow, or shares two words of its description and steps, the **Workflow** pill reads "Auto · likely Fix a layout".
- Picking it from the pill makes it the plan. The Lead may change its steps.
- A workflow you pick becomes the Lead's plan, with **Keep steps** or **May change steps**. The first message is your ask with the process text the workflow holds, and every turn the Lead reads each step with its brief and its pinned model.
- A step pinned to a model keeps that model.
- Every start makes a Lead with the level and the limit you chose. A role name in the text never starts a lone agent.
- Goodboy keeps the reason with the run.
- If the start fails, the field keeps your text and Start becomes **Retry**.

#### Start on a branch

On a session's Runs page the settings row holds a **Branch** chip with the session's branches. It reads **Any branch** until you pick one, and shows the branch alone when the session has one.

The run starts on the picked branch and keeps it for good: it stays under that branch when the worktree moves to another branch or leaves the session. A failed start keeps the pick for Retry. A successful start clears it.

### One start form

Every place you can start from shows the same form. These are the New session page, a session's Runs page (and so the New menu's **Start**), ⌘K and the setup first task. The comment drawer of the Branch page shows it too.

The form is one box. The goal comes first, and one footer sits inside the box. On the New session page the footer has two rows. The first row says what to work on: files, Pick from Tasks, the projects and the workflow. The second row says how to run it: the initiative, the limit, the hint, the model and Start at the right. A row that runs out of room wraps to the next line and never cuts a label. A session's Runs page keeps one row. There is no summary line and no **Change** button. A new session always opens on the Lead. It doesn't reopen on the plan or workflow you used last.

#### From a comment

- The goal comes written from the comment, and you can edit it.
- The goal box holds the settings and the model in its footer. **Cancel** and **Start** close it, on the right of the same footer.
- Under the box the comments sit as chips of one look, with the host named once. The run reads them word for word. Open comments from the same folder wait under **Add**, and one click adds one.
- The line under the box counts one project, the one the comments belong to, whatever else the run's workspace has mounted.
- The branch is the comment's branch and can't change.
- **Cancel** keeps the goal and the chips for the next time you open it.

#### A workflow for the goal

The goal comes first. There is no Plan row, no role picker and no pill above the box: every start is a Lead, and nothing picks a workflow for you.

- After a short pause in typing, a row inside the box offers the saved workflow that fits the text best, with its step count. **Use it** or Tab takes it. Esc or the x hides it for this goal.
- An offer made for older text never shows on newer text.
- **Use a workflow** in the **+** menu lists every saved workflow. Each row shows what the workflow is for and a line such as "3 steps: Scout, Implementer, Tester", so you can read it before you pick. Setup has no workflow offer.
- A workflow you took shows on the first footer row as a **Workflow** control with its name and a small x that removes it. Its popover shows the description, the steps, **Keep its steps as written** (on by default) and **Remove the workflow**. Without a workflow the footer shows no such control.
- With the box empty, the Lead may change a step and says why.
- A line under the box says what the Lead does, or what the picked workflow checks first.
- Start is off until there is a goal. Its tooltip says why. A comment another run already holds keeps its reason as a line under the box.

#### The settings in the footer

Each setting shows its value only, such as 3, $8.00 or a branch name. The full sentence is its name and its tooltip. A value you changed from the default reads brighter. The defaults are the ones on **Workflows › Every run**, and each popover ends with a line that names the default and links to it.

**Projects** shows on the New session page, **Branch** on a session's Runs page.

- **Initiative** is the level of the run, from 1 to 5 ([Initiative](#initiative)). It also sets how often the session's agents ask before a tool, before the first agent starts.
- **Hint** shows on every kind as an icon and its name, with no text. A dot after the name means a hint is set, whether it comes from the workspace or from you.
- **Limit** shows the amount, or none. A Lead run pauses at its limit.
- Reply length is a setting on **Workflows › Every run**. The start form has no control for it.

#### The model

The model for this run sits at the right of the second footer row, before Start. It offers four choices only: **Auto**, **Light**, **Standard** and **Heavy**. Auto, the start, lets the Lead decide the weight agent by agent. A weight picks the best model of that weight that can run now for the Lead, and a pick is for this run only. The popover says in one line what each weight is for and which model it picked. When no model of a weight can run, the popover says so and names the nearest weight that can. The launcher has no provider or model list.

#### Hint

- The popover says who reads it: the Lead and the agents it starts.
- A tooltip on the chip shows the whole text.
- The popover has two blocks. **Default** shows the workspace text and where it comes from, and you can't edit it there. **For this session** holds the text this run sends, with a tag that reads Same as the default, Custom for this session or Off for this session.
- **Make this the default** saves your text as the workspace default in one click, and the session follows the default again. If the save fails, your text stays and the popover says so.
- **Use the default** drops your text. **No hint** starts the run without one.
- Switching the workflow keeps the hint you wrote. A start that fails keeps it, and Retry sends it again.

#### Limit

The chip shows a quiet "default" while the amount is the one the kind starts from. Every kind starts from the limit on **Workflows › Every run**.

- The popover lists $5, $10 and $25 beside the default and your typed amount, with an **Other amount** field and **No limit**.
- Under the amounts it names the limits that still apply: the session limit, then each provider's monthly limit. Each shows what is spent, as in "Session $0 of $20.00 · Claude $41.20 of $200.00 this month".
- The run gets exactly the amount the chip shows. **No limit** means no limit, even when the workspace has a default. A start never adds a limit you didn't see.
- An amount you type applies to the run you start and never changes the default limit. A failed start keeps it for Retry, and the next start begins from the default again.
- The run page shows the same amount with its source, **default** or **this run**.

#### Switch the plan, and start from chat

- Switching the plan keeps what you typed and the values that still apply.
- Start work from chat drafts the brief in the drawer, makes the session, then opens this form on the session with the goal filled in.

#### If a start fails

A failed start keeps the goal and settings. Its cause appears above the form actions, only in that workspace. It stays until you edit the goal or start again. A missing provider offers Connect a provider. Other failures offer Copy details.

### Initiative

A run's initiative is one level from 1 to 5: how much the Lead or a workflow does on its own inside the goal. No level merges, releases or deploys. A goal reaches at most a pull request, and merging is yours.

- **1 Asks often**: asks before edits, commands and each agent.
- **2 Asks before risky steps**: edits on its own, and asks before commands that write and before new agents.
- **3 Works on its own**: after you approve the plan, it edits, fixes checks and pushes its own branch. After a rebase it force pushes too, when your files stayed the same.
- **4 Asks only when unclear**: approves its own plan, changes dependencies and edits protected files.
- **5 Free to act**: never asks inside the goal, and closes the work. An agent that knows the product settles doubts.

A higher level never asks for more than a lower one.

From level 3 a doubt goes first to an agent that knows the product. Its answer shows in the thread with its model, and **Answer differently** sends yours as the next turn without undoing what was done. At 3 and 4 you are asked when it can't answer. At 5 it never asks you inside the goal.

#### On a run

- The level chip shows the number and the name. Hovering a level shows what it does, and leaving shows the picked one again.
- **⌘⇧P** opens the chip on a Lead.
- A level you lower while an agent runs applies to its next start. One you raise never releases a start that already waits.
- An older workflow run keeps the level it started with.

#### As a default

- **New runs** on **Workflows › Every run** sets the level for workflows and the Lead.
- A run never changes the workspace default.
- A failed save keeps the old level and says why.

#### After the update

- Each workspace gets the highest level that allows nothing the old settings did not. A workspace that ran without stopping gets 3, and the level menu offers 4.
- One note in the level menu lists what now asks. **Hide this note** removes it.

Four rules never change: a force push off the run's own branch asks and takes a backup, you merge, agents never push, and the Lead never writes code.

### The Kind chip

Every run started from the field or the New session page leads its settings line with a **Kind** chip that names what runs. It uses the words of its row on Runs: "Lead" and "Lead · plan Fix a layout". A run started before keeps its name, such as "Workflow · Orchestrated" or "Workflow · Preset Fix a layout".

The chip opens one popover. It shows:

- the kind and "set at start";
- one line on what that kind does;
- why it was picked ("you picked it" when you chose it on the page), with how many steps Auto changed in the preset;
- **With the workflow** (Keep steps, May change steps) on an older preset run;
- the other kinds a new run can be (Lead, and Lead · plan for each preset).

Its last line says what a pick does, and it depends on the state of the run:

- Before the first step starts, the list reads **Change it to** and a pick applies to the same run, so nothing is spent twice.
- While the run is going, the popover is read-only. It says "Fixed while the run is going. Stop it to restart as something else."
- When the run is stopped, failed or blocked, the list reads **Restart as**. A last line reads "Ends this run and starts a new one with what it did so far." The new run gets the same ask and what the first found, then the first run closes. If the new run fails to start, the popover stays open with the reason and the first run is left as it was.
- Once the run is finished, the list reads **Start a new run as**. A last line reads "Starts a new run with the same goal." and the new run gets what the first found. The finished run stays in the list.

### The model of a run

The settings line of a run names the model that runs it, next to the **Kind** chip.

- An agent or a Lead has its model in its message box, beside **Send**. A pick there applies from the next turn of that agent.
- A pick is for this run only, and **Auto** in the picker goes back to the default.
- The default is in **Workflows › Every run**.

### The New session page

Start a session from your goal: write it or pick an issue, then choose the kind of run.

#### Goal and tasks

- The first field is **Goal** ("Describe the goal, or pick one from Tasks"). Write it, or press **Pick from Tasks** in its bottom row to pick an open issue. The issue fills the goal when it is empty and links to the session.
- **Pick from Tasks** lists your open tasks by source, newest first. Tabs on top narrow it to one source (Linear, GitHub, Sentry, whatever is connected) and count what matches the search.
- Each row shows the key, the title, its state and its repo or project. Use the arrows to move, Enter to pick and Tab to reach the source tabs.
- A source that didn't load says so in the list with **Retry**.
- A picked issue whose repository Goodboy recognizes pins that repository in **Projects**.

#### Projects

**Projects** is optional. It sits in the settings row and reads **Auto picks**. The session runs on the workspace, and agents read every folder.

- On start, Goodboy mounts the folders the goal needs. They are the workspace's only repo, the repo of a linked GitHub or GitLab issue, and the repos the goal names by their exact name.
- Later an agent mounts the folder it must edit by itself.
- Both share one allowance: the active folder, a folder linked by the issue and up to two more per session. More wait for your approval. See [mounts.md](../mounts.md#who-picks-the-folders).
- A Lead that has to write and finds no folder picks one the same way, inside the same allowance. It asks where it should work only when the task names no folder of the workspace or the allowance is spent.

Open **Projects** to pin folders yourself, and clear it to give the choice back. A pin always wins: with a folder pinned, nothing else is mounted on start. The button reads **Auto picks**, the folder you pinned, or how many you pinned.

- Search it by name, even with 50 folders in the workspace.
- The list opens on Starred, then Recent (the folders your latest sessions worked in, five at most), then All projects by name. A folder that matches the picked task leads Recent with the reason under its name.
- The star on a row, or ⌘S on the highlighted row, stars or unstars it. A failed save leaves the star as it was and says why in the list. With nothing starred, one line at the bottom says how.

#### Kind and start

Under the task sits [one start form](#one-start-form).

- The page opens on Lead every time. It doesn't remember the kind you started last.
- ⌘K **New session** opens the page on Lead.
- The goal is required on every kind. If the start fails, the page keeps everything and Start becomes **Retry**.
- Start sends the kind you pressed, so the router doesn't guess. The run's line says "you picked it".
- After a start, if the new worktree reads its dependencies from another folder, a warning says to reinstall before the agent runs checks. The Branch page keeps its own notice.
- A session with no run shows this form inline on its Overview, so the first action is on the page.

#### Leave the page

**Start blank** sits in the page header, and **Reset** sits beside it, with a reset icon, once you wrote or picked something. Reset clears the goal, the task, the workflow and the hint, and you stay on the page. Esc closes the page and takes you back to where you were. If you wrote something, Esc asks whether to keep the draft, and keeping it leaves **New session** ready with your text. The text you typed survives a reload too.

### Start from a task

Start a session from an issue in Tasks, with the issue linked and its goal written in. **Start** on an issue (or **Start from HBL-412** in its menu) opens the New session page. The issue sits above the goal field, and you can remove it with its ×. The goal is written in, and the Lead plans it.

A task is never a kind: **Pick from Tasks** works the same on every kind. Press Start. The session is created with the issue linked. The run starts as the kind you picked, or is routed like any other from Auto picks. If the start fails, the page keeps the issue and your text and Start becomes **Retry**.

#### Linked work

The Linked card in the Context tab holds the linked work list, with older work under **Show history**.

- A row opens its record, with the session title as its first crumb above it.
- Unlink returns there after saving. A failure keeps the record open.
- Sentry rows open in **Tasks**, which their tooltip says, and name their issue, as in **Open PAYMENTS-42 in Tasks**.
- Only work of a branch the session no longer holds, or already merged, goes under history.
- Search or run and provider shortcuts open **Link work** on that provider.

### Review a pull request

A pull request waiting on you in Tasks shows **Review pull request** in place of Start. It opens a session with a read-only PR reviewer and the pull request checked out, on the Branch page where **Write review** waits.

### Start more work in a session

**New** in a session opens a menu: **Start**, **Write a report** and **Draw a wireframe**.

- **Start** opens Runs with the field focused.
- Report and Wireframe each draft one from the session in the drawer.
- Inside a session the field keeps routing on its own. Write the ask, or type `~Fix a layout` in the field.
- ⌘K offers the same **Start** and **Start from** each preset.
- A run you like can be kept from its page with **Save as workflow**.
- While a run lives, **Pause run** (then **Continue** in its place) and **Stop run** sit as buttons in its header.

#### Tools beside the page

A thin column of icons sits at the right of every screen, under the caption **Tools**. It holds **Terminal** (⌃\` or ⌘⌥T) and **Browser**. They open beside whatever you are doing and stay open as you move between pages. Each session keeps its own tools, and they come back when you return to it. With a dock open, the column sits on the dock's left edge. See [Terminal](keyboard.md#terminal) and [Browser](keyboard.md#browser).

Hover a tool to read its name and key.

#### Other views of a session

The other views of a session open from its head and from the keyboard:

| View                 | Key |
| -------------------- | --- |
| **Ask**              | ⌘L  |
| **Context** tab      | ⌘⌥C |
| **Running agents**   | ⌘⌥A |
| Changes on All files | ⌘⌥X |
| **Run menu**         | ⌘⌥S |

**Context** opens on Goal. Its cards share one menu for editing, versions and who reads them.

#### Agents

**Agents** lists every agent of the session as a tree, the same set as the run switcher. Each run sits with its agents under it, a Lead first, and an agent you started yourself shows as one row with its state word.

- The tree follows the run you have open, or shows only what is live when nothing is open. **All runs** opens the list of runs.
- Click an agent, or press Enter on it, to read it in the page beside the tree. The tree stays open with that agent selected.
- **j** and **k** with focus on a row open the next and the previous agent.
- A session with nothing live says "Nothing live right now".
- On a narrow window the panel lies over the page, and Esc closes it.

#### Runs

All the work of a session lives in one rail entry, **Runs**: the runs a Lead leads, older preset and orchestrated runs, and the agents you started. One row per request, newest first.

- Each row says who leads it: "Lead", "Lead · plan Fix flaky tests" when the Lead follows a preset, and "Agent · Scout" for an agent you started before. An older row keeps its own line, "Workflow · Preset Fix a layout", and an orchestrated one adds a gray "older run".
- The page says what it holds in one gray line under its title, whether it is empty or full.
- A run's name leads its row. A finished run's name is gray, and a live run keeps its state.
- **By branch** puts what needs you first, then what is running, then open branches with the newest work on top. **No branch** follows the same rules.
- A run sits under the branch it started on, and a Lead and the agents it starts sit under the Lead's branch. A run from before branches were recorded sits under **No branch**.
- A branch whose pull request is merged or closed, or whose worktree is gone, folds under one **Finished** row at the bottom once its runs are done. The row is closed until you press **Show**.
- Archived runs never show in the run switcher. The timeline keeps them, and the run's page restores them.
- A session with no run shows the Start a run field alone.

### Start blank

Open an empty session and add the goal, projects and work yourself. **Start blank** opens the session straight on its Overview. The Overview is as wide as Runs, Artifacts and the branch pages, so nothing shifts as you move between them. Once you link an issue, **Write title and goal** drafts both from it for you to review. What you type in its Start field stays there when you leave, until you press Start.

### Named by Goodboy

Get a short title without writing one. A new session is named for you and marked **Named by Goodboy** until you rename it.

### Star an issue from Link work

**Link work** links a task to the session only. To keep a tracker issue for the whole workspace, press **Star it** under the issue and find it later in Tasks, under Starred.

### Undo an unlink

Unlinking a task from a session acts at once, with a 10-second **Undo** toast, and **⌘Z** works too. The unlink stays in the log with **Re-link**. Unlinking the issue you have open takes you back to its list. The back row above the issue does the same.

### Move an issue between the session and a branch

Choose where an issue belongs with **Move to** in its chip menu: the session or one of the open branches of its project. You can also drag the chip onto a branch row, and hold ⌥ to copy it instead. Every move has one Undo.

## Under the hood

Overview opening is bounded by `CentralColumn.bigSession.test.tsx`; the responsiveness rule lives in [traps](../traps.md#session-overview-cards).

The state word of an agent row comes from one function, `rowStatesOf` in `features/session/timeline/`. The Overview's Now and Needs you and the Activity run heads read it; nothing else computes a row state.

- Branch Runs tab: `branchWorkTabRegistration` (`features/session`) gives the Branch page its Runs tab, `useBranchWork` reads the branch group of runs once, and `branchWorkCountsOf` turns it into the badge. `components/BranchWork/index.test.tsx` checks that the tab lists one row per run with no other section; `u37-branch-work` is its scene. `placedAgentsOf` puts an agent that recorded no branch on its Lead's tree mount; an older run with no branch stays under **No branch**. Runs and the Overview board both read it. `placedAgentsOf.test.ts` covers two mounts and older rows.
- Agent page menu: `agentHeaderOmitOf` omits Change model because the composer holds the model picker. `AgentHeaderActions` also omits redundant reply-copy and changes rows when needed. `AgentHeaderActions.test.tsx` caps the menu at five rows in every state and keeps Rename.

This part is for contributors and agents who change the feature.

- Start form: `StartForm` draws the box, with `WorkflowSuggestion` inside it and `StartWorkflowControl` in the footer. The box is the door's own `PromptField`, which `StartForm` calls through its `field` function with the footer slots (`StartFieldSlots`: `footerStart`, `model`, `actions`). `StartRun` and `SessionKickoff` (`StartTaskField`) draw the field; `isPlanHidden` drops the offer for setup. A workflow is a taken one, so `startFormKindOfDraft` reads a draft on a workflow shape with no workflow id as Auto. `NewSessionStartForm` feeds it from the session draft and `RunsStartForm` from `useStartRun`. A kind declares the settings it uses in `START_KIND_SETTINGS`, and `startSettingsOf` keeps the order and drops a setting nothing supplies.
- Footer settings: `startSettingItemsOf` builds the controls in the order of `START_KIND_SETTINGS`, on the kit of `ComposerSetting` (`LevelChip`, `AutoLimitChip`, `RunWeightChip`). There is no replies setting. `startFormNoteOf` writes the line under the box: the workflow's first check when it has one. `startReasonOf` is the tooltip of a disabled Start, and the Runs form's blocked reason stays a line under the box.
- Branch chip: `StartRunBranchChip` sits in the Where slot of `RunsStartForm` and lists the attached mounts through `startRunBranchOptionsOf`. `openStartRun` takes the mount id and `startRunMountOf` reads it from the event. Two projects on one branch name stay apart, and the chip names each as project and branch. `startRunMountIdOf` keeps the id only while that attached mount is in the session. `startRoutedRun` takes that mount as `mountId`, and the first agent records it with its branch and project. A branch the session no longer holds stops the start before any write. `startRunDoors.scenes.test.tsx` covers the doors.
- Kind to route: the form holds a `RunAs` (`auto`, `autoAgent` or a workflow) that `runAsRouteOf` turns into the route Start uses. No token in the text is read. `routeLineOf` builds the live "Starts as" line, with no model: the model is in the footer.
- Workflow suggestion: `runRouteOf` never picks a workflow. `suggestedWorkflowOf` scores the saved ones against the ask, and `useStartRun` hands the best one to both forms. `useWorkflowSuggestion` keys it by the text it was asked for, waits 500 ms and drops it when the text moves on or the id was hidden. `useStartWorkflowOffer` takes it on Tab and hides it through `useEscapeLayer`. A take writes the workflow the control shows, with `adapt` (`StartRunSuggestion.test.tsx`, `StartRun.test.tsx`, `newSession.test.tsx`). The palette's Start from sends the workflow id in the open event (`startRunFromPresetEntries.ts`). The old `runs.defaultShape` keys are not read since 0.41.0 (`docs/versioning.md`, Retired state).
- Tool mode: `useStartRun` turns the level into a tool mode (`toolModeOfLevel`), and `applyStartEdits` sets it on the session before the first agent starts.
- Model chip: `RunWeightChip` is the one control on every door. It draws on `ComposerSetting` with a `SegmentedTabs` of Auto and the three weights (`WEIGHT_CLASSES`). A weight goes through `resolveRunWeight`, which calls `resolveWeight` on the candidate inputs of the workspace and pins the result on the slot. The chip reads the weight back from the pin with `weightOfPin`, so there is no weight state of its own. It fills the `model` slot of the footer; `START_KIND_SETTINGS` has no model key. `SessionKickoff` picks the view once and hands it to `NewSessionStartForm`. `useRunModel` resolves the slot default and keeps this start's pins by slot. `runModelSlotOf` maps a plan to the `workflow_orchestrator` task and every other start to `auto`.
- Agent page: an agent page keeps its model in `ComposerToolbar` (`ComposerRoutingPicker`).
- Run from comments: `startRoutedRun` takes `sourceThreadIds` and `sourceMountId`. The Lead starts on that mount with `sourceKind` `comment_run` and the thread ids once each. A plan start with comments, a mount that left the session and a thread a live comment run already holds all throw before any write (`startRoutedRun.test.ts`). The link is described in [concepts.md](../concepts.md).
- Comment door: `CommentRunStart` draws `StartRun` through the flat `startRun/StartRunFromSources` (so resolve imports no session component) in the comment drawer while the `comment-run-start` slice names that thread as open. `runGoalOf` writes the goal, `commentRunQuoteOf` the word for word quote passed as `findings`, and `commentRunSourcesOf` picks the chips and blocks a comment in a run or a fix. `useStartRun` takes `seedText`, `seedMountId` and `sources`; `onLaunched` clears the draft even when the drawer moved on (`CommentRunStart/index.test.tsx`, scenes `u47-comment-run-compose`).
- Comment form layout: `isFromSources` locks the branch and drops Discard; the form is the same box as every other door, with the source chips under it (`between`).
- Comment scope: `useStartRun` counts one mount for the route line whenever `sources` is set, so the line never reads "across N projects" for one branch's comments.
- Model pins: `startRoutedRun` takes `routing` for a lead and `orchestratorRouting` for a plan. `attachWorkflowToSession` stores the second as the run's `orchestratorRouting`. A start clears the pins.
- Plus menu: `startWorkflowPlusOf` builds **Use a workflow** from the saved presets, and `StartPlusMenu` draws it beside Attach files in the `plus` slot of `PromptField`.
- Attachments: `usePromptFiles` stages them. `startRoutedRun` saves them as goal attachments of the session (an agent) or the run (a plan) before the first agent starts. On New session, `SessionKickoff` hands the files `useStartRun` stages to `StartTaskField` and to `useStartShape`. A Lead start sends them and removes them once it went through (`newSessionAttach.test.tsx`).
- Limit chip: `autoLimitOf` returns the amount, its source and the default. `useAutoTreeLimit` returns `view`, `start` and `settle`. Every kind reads the one default, `runDefaultLimitOf`, which reads the workspace rules through `workspaceRulesFor`, the same fn `attachWorkflowToSession` uses. `AUTO_LIMIT_COPY.helpOf` reads whether a limit is set. A limit pauses the run, for this run only. No limit says only session and provider limits apply. The chip, its help and the start read that one source, and the chip links to Every run (Change default, `openRunDefaults`). A typed amount is for that run only and never becomes the default. `useStartRun` and `useStartShape` call `settle` after a successful start, which drops the typed amount.
- Limit at start: `start` returns the `StartLimit` that `startLimitOf` builds from the same facts the chip shows. `useStartRun` and `useStartShape` call it at start time, and pass the result to `startRoutedRun`, which hands `spendLimitUsd` and `limitSource` to `attachWorkflowToSession`. `runLimitOf` there sets the run's own limit and writes the same amount into its `rulesSnapshot`. The snapshot never carries a limit the form did not show. A start that passes nothing, such as a workflow from the chat prefix, copies the workspace limit of the Runs page instead.
- Limit of a Lead: for a Lead, a preset one included, `startRoutedRun` hands the amount to `spawnAgent` as `limitUsd`, or `null` when the person chose No limit. It lands in the `run.limit` workspace value before the agent row exists. `startAutoTree` reads it in place of the workspace default, so the tree starts at that cap, or uncapped. A lower session limit still wins (`startAutoTrees.sqlite.test.ts`, `spawnAgent.limit.sqlite.test.ts`, `runLimit.sqlite.test.ts`).
- Pinned steps of a Lead: the locked steps of a preset go to `spawnAgent` as `stepLocks`. They land in the `run.locks` workspace value before the agent row exists. `resolveDelegateChild` reads the lock of the first step with the child's role (`readRunStepLock`). It passes it as `stepLock`, so the child runs on that provider, model and effort (`runLocks.sqlite.test.ts`, `resolveChildRouting.test.ts`).
- Tiers: `limitTiersOf` words the session and provider month lines, `useAutoTreeLimit` returns them as `tiers`.
- Limit popover: `AutoLimitChip` uses `AnchoredPopover` at the standard popover width, so it flips and shifts inside the window.
- No limit: **No limit** on the chip is for that run only. A start never writes a limit, so the default changes only on Every run.
- Kind chip: `runKindLineOf` words the chip, and the Runs list reads it too.
- Level chip: `LevelChip` (`features/auto/level/`) is shared with the Lead's composer (`LevelSetting`). `startSettingItemsOf` draws it on Start and reads the session level, then the workspace default, through `useAutoLevel`. `startRoutedRun` writes the pick with the `changeAutoLevel` store action before the lead starts. It sends the ask as the first message, with the process text of a picked workflow (`workflowNotesOf`). The Lead reads the steps, their briefs, their pinned models and their order from its guide record every turn (`docs/auto.md`, Following a workflow). The route reaches `spawnAgent` as `runRoute`, so the record exists on the first turn.
- Hint chip: `StartGuidanceSetting` reads the workspace text through `workspaceGuidanceOf` and the pick from the draft (`SessionDraft.guidance`, `null` until edited) or, on a session's Runs page, from `useStartRun`. `StartGuidanceChip` draws it on `ComposerSetting` (its `isMarked` prop is the dot), `hintStateOf` words its label and tag, and `saveWorkspaceGuidance` writes the default behind **Make this the default**. `guidanceShownOf` is the text on screen and `guidanceToSendOf` the text a start sends, so both read one pick.
- Run guidance: `startRoutedRun` takes `guidance`, and `useStartRun` forwards it. A plan writes it to `rulesSnapshot.standingGuidance`, which the orchestrator reads as its Operator process. `null` keeps the workspace value. `''` starts the run without any.
- Agent guidance: an agent gets a `**Guidance**` section ahead of its ask. The Lead keeps its text in the `run.guidance` workspace value, which `spawnAgent` writes before the first turn.
- Auto guidance: `autoSystemPromptOf` adds a guidance block to the system prompt on every turn. `resolveDelegateChild` puts a `**Guidance**` section before the `**Task**` of each child.
- Unset guidance leaves every prompt as it was. `changeRunRoute` and `moveToAuto` carry it to the run they start.
- Setup form: the setup first task is `FirstSessionStep` over `StartRun` with `isPlanHidden`, so it draws the box and no workflow offer.
- A start no longer writes `newSession.lastStart.<workspaceId>`, and the page never reads it. An older value stays in the database, unread.
- Levels: the presets are `LEAD_PERMISSION_PRESETS` in `packages/core/src/auto/permissions.ts`. No row is stored per level: the pull request row comes from the Settings threshold (`reach.pullRequest`), and m257 moved the old stored rows into it. Migration m254 moves the old stops, tool modes and rows to levels and writes the note in `auto.levelNotice` (`LevelUpgradeNotice`). Tests: `levelUpgrade.sqlite.test.ts`, `LevelSetting/index.test.tsx`, `WorkflowRulesPanel/rulesBands.test.tsx`; scene `target-look-level`. The old `work.enabled` setting is never read (`admissionRows.sqlite.test.ts`).
- Runs order: the switcher (`LeadRunMenu`) drops archived runs and lists the rest newest first. A removed worktree keeps its branch in `SessionRun.goneBranches`. `runsOpenLead.test.ts` and `leadHead.sqlite.test.tsx` cover it.

`StartFailure` owns the recovery line shared by `StartForm`.

- Question rows: `QuestionsGridRow` ignores title clicks from nested buttons and links. `QuestionsPane.byBranch.test.tsx` covers Also on without opening the drawer.

- Linked work: `LevelLinked` owns the list and history fold. `IntegrationPane` returns to Overview after unlink succeeds. `openLens` routes provider shortcuts to Link work with the provider as the event source, and `buildWorkItems` compares a link with every mount branch.

- Task picker: `TaskPicker` feeds `useInboxRecords` into `TaskPickerPopover` (`SessionKickoff/TaskPickerPopover/`). `taskPickerView` owns the open tasks, the grouping, the search and every count; done tasks and sources without candidates (Slack, Bitbucket) are left out. `useTaskPickerCursor` follows the task key, so a source that answers late keeps the cursor on the same task. `taskPickerSourcePref` keeps the source per workspace. `TaskPickerPopover/index.test.tsx` and the `u44-task-picker-*` scenes cover it.
