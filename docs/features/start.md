# Start a task

Begin from an issue, a workflow or a question. Everything starts as one draft, and it becomes a session only when you press Start, so empty sessions do not pile up.

### Start a run

Write what you want done and press Start. A Lead runs it: it plans first, then starts the agents it needs.

#### Where the field is

- On a session's Runs page, the **Start a run** field is the page while it has no run. With runs, **New** in the head starts one.
- **Start a run** in a session's New menu and ⌘K opens the field. ⌘K also offers **Start from** each preset, which opens it with `~` and the preset name.
- Outside a session, ⌘K **Start a run** opens the New session page on Auto picks.
- The branch page header has **Start a run on this branch**. It opens the field on Runs with that branch picked.
- Setup's last step draws this field too, for a first task the Lead plans, so the first start teaches the second.

#### Write the ask

- Under the box, a line reads "Starts as ..." with the reason. It changes as you type, before you press Start.
- Typing `~` or `@` in an empty field opens the same menu as the chat box. Pick a workflow or a role and the **Plan** row shows it. A name typed in the text still wins over the Plan row.
- The paperclip, paste and drop attach files and images, whatever the kind. They go with the run to its first agent. A file that cannot be attached says why on the box, and the text and the other files stay.
- ↵ starts, ⇧↵ adds a line.

#### How Goodboy picks

The pick is a rule table in the app, with no model call. Goodboy reads it top to bottom until a row holds.

| Order | If                                                                                                 | Goodboy starts                                              |
| ----- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 1     | You said it: `~Fix a layout` or `@Scout`                                                           | A Lead with that workflow as its plan, or that role at once |
| 2     | A task is linked, or the ask is a list or names many places ("every page")                         | A Lead                                                      |
| 3     | The session's open pull request fails its checks or has changes requested, and the ask is about it | A Lead                                                      |
| 4     | A question, a check or one file                                                                    | A Lead                                                      |
| 5     | Nothing above                                                                                      | A Lead                                                      |

- A Lead never follows a workflow you did not pick.
- When the ask names a saved workflow, or shares two words of its description and steps, the **Workflow** pill reads "Auto · likely Fix a layout".
- Picking it from the pill makes it the plan. The Lead may change its steps.
- A workflow you pick becomes the Lead's plan. The Lead reads its steps every turn, with **Keep steps** or **May change steps**. The first message is your ask, with the process text the workflow holds. The Lead reads each step with its brief and its pinned model every turn.
- A step pinned to a model keeps that model.
- A role you named starts that one agent, with no Lead.
- The reason is kept with the run.
- If the start fails, the field keeps your text and Start becomes **Retry**.

#### Start on a branch

On a session's Runs page the settings row holds a **Branch** chip with the session's branches. It reads **Any branch** until you pick one, and shows the branch alone when the session has one.

The run starts on the picked branch and keeps it for good: it stays under that branch when the worktree moves to another branch or leaves the session. A failed start keeps the pick for Retry. A successful start clears it.

### One start form

Every door draws the same form: the New session page, a session's Runs page (and so the New menu's **Start a run**), ⌘K, and the setup first task. The comment drawer of the Branch page draws it too.

The New session page and the setup first task show the goal, Pick from Tasks, files and Start, and one line under the goal. Everything else waits behind **Change**. A new session always opens on the Lead. It does not reopen on the plan or workflow you used last.

#### From a comment

- The goal comes written from the comment, and you can edit it.
- Below the goal the form reads top to bottom in five labeled sections: **What**, **Plan**, **Rules**, **Model** and **Scope**. **Cancel** and **Start** close it, on one row at the end.
- **What** holds the comments as chips of one look, with the host named once. The run reads them word for word. Open comments from the same folder wait under **Add**, and one click adds one.
- **Rules** and **Model** each show their words with **Change** on the same row.
- **Scope** counts one project, the one the comments belong to, whatever else the run's workspace has mounted.
- The branch is the comment's branch and cannot change.
- **Cancel** keeps the goal and the chips for the next time you open it.

#### The Plan row

The goal comes first. On the New session page and in setup, the **Plan** row sits behind **Change**. One line says who plans: "Lead plans it", "One agent works", or "Workflow" with its name. A model you picked for this run ends that line.

- **The Lead plans it** is the default, with the **Workflow** pill beside it.
- The pill reads **Auto**: the Lead picks a workflow or plans alone. It names the one that fits your ask.
- Open the pill to pick a workflow, each with its "use it when" line. **Auto** writes no workflow. A pick writes that workflow.
- A pick shows the box **Keep its steps as written** and the steps below. Empty, the Lead may change a step and says why.
- **One agent** shows the role picker in the same row.
- The line by Start gives one hint on a session's Runs page: what the Lead does, or what the picked workflow checks first. The New session page shows it only for a picked workflow.
- Start says why it is off, on the New session page and on a session's Runs page alike.

#### The settings row

Under the goal the settings read as one line, such as "Lead plans it · Stops after the plan · Limit $8.00, then pause · harbor-portal". On a session's Runs page the line also names Edits and Replies. The values are the ones on **Workflows › Every run**. **Change** opens the controls under it, with one link back to Every run, and **Done** closes them. Each control is written "Label: value" and opens its own popover.

A plan shows only the settings it uses. **Projects** shows on the New session page, **Branch** on a session's Runs page. **Limit** and **Stops** do not show on One agent. A plain agent has no limit to enforce and no step to stop at.

- **Stops** is the Lead's level, when the Lead plans and when it follows a workflow. It is the same word on both pages.
- **Edits** is what agents may do in the session: **Read only**, **Ask first**, **Edits allowed** or **Full access**. It reads the workspace default until you pick, and a start never writes a mode you did not pick. A pick applies to the whole session, and is set before the first agent starts.
- **Replies** shows the reply length from Every run. It opens Every run to change it.
- **Guidance** shows on every kind. It starts as the workspace guidance, with a quiet "from Harborline" tag. Once you edit it the tag reads "this run", and "None" when you clear it.
- **Limit** reads "Limit: $5.00" ("Limit: none" without one). A Lead run pauses at its limit, and the line says so.

Every **Change the default** link opens Every run.

#### Where it runs

Behind **Change** on the New session page, and under the settings elsewhere, a line reads "Lead on Claude · Sonnet 5.5 · Medium · the Lead picks helpers, by load". It names the model of the Lead, or of the one agent, for this run. **Change** opens the model for this run only. It reads **Auto** until you pick one. The way helpers are shared follows **Provider priority** in **Settings › This workspace › Models**. The launcher adds no provider choice.

#### Guidance

- The popover says who reads it: the Lead and the agents it starts, or the one agent.
- The chip shows the start of the text, and a tooltip shows all of it.
- The popover has the text, **Use workspace guidance** and **No guidance**.
- Switching the plan keeps the guidance you wrote. A start that fails keeps it, and Retry sends it again.

#### Limit

The chip shows a quiet "default" while the amount is the one the kind starts from. Every kind starts from the limit on **Workflows › Every run**.

- The popover lists $5, $10 and $25 beside the default and your typed amount, with an **Other amount** field and **No limit**.
- Under the amounts it names the limits that still apply: the session limit, then each provider's monthly limit. Each shows what is spent, as in "Session $0 of $20.00 · Claude $41.20 of $200.00 this month".
- The run gets exactly the amount the chip shows. **No limit** means no limit, even when the workspace has a default. A start never adds a limit you did not see.
- An amount you type applies to the run you start and never changes the default limit. A failed start keeps it for Retry, and the next start begins from the default again.
- The run page shows the same amount with its source, **default** or **this run**.

#### Switch the plan, and start from chat

- Switching the plan keeps what you typed and the values that still apply.
- Start work from chat drafts the brief in the drawer, makes the session, then opens this form on the session with the goal filled in.

#### If a start fails

A failed start keeps the goal and settings. Its cause appears above the form actions, and starting again retries. A missing provider offers Connect a provider. Other failures offer Copy details.

### Permission rows

A Lead's autonomy is nine rows you can read and change.

- The rows are: approve the plan, start agents that read, start agents that write, push, and open a pull request. The rest are add dependencies, change protected files, add a project and close the work.
- The three levels, **Every step**, **After the plan** and **Never**, set all the rows at once. When a row differs from its level, the level reads **Custom**, with how many details differ and **Reset** to go back.
- Each row answers **Ask first** or **Go ahead**, with **After the plan**, **When checks pass** or **When allowed** where a row needs it. The rows sit under Agents, Git and publishing, and Project, and one line under them says what never changes.

#### On a run

- **Stops** opens a menu: the three levels, one line each, and **Fine-tune this run** last. Fine-tune opens the Lead's details beside the chat, for this run only.
- Before a Lead exists the last row is **Fine-tune in Settings**.
- A row you tighten while an agent runs applies to its next start. One you loosen never releases a start that already waits.
- An older workflow run keeps the level it started with.

#### As a default

- **Stops for your OK** on **Workflows › Every run** sets the level for workflows and the Lead.
- **Fine-tune what the Lead does alone** opens the details for new runs in the page. Picking a level there clears the details, and Reset does the same.
- A run never changes the workspace default.
- A row saves the moment you change it. A failed save keeps the old value and shows the error under the row.

The limit shows under Finish, read only. Four rules never change, listed under Always on: a force push asks and takes a backup, you merge, agents never push, and the Lead never writes code.

### The Kind chip

Every run started from the field or the New session page leads its settings line with a **Kind** chip that names what runs. It uses the words of its row on Runs: "Lead", "Lead · plan Fix a layout" and "Agent · Scout". A run started before keeps its name, such as "Workflow · Orchestrated" or "Workflow · Preset Fix a layout".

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
- An older orchestrated run shows **Orchestrator** with its model, **Auto** while the run follows the default. A pick is for this run only, and **Auto** in the picker goes back to the default.
- The default of each is in **Workflows › Every run**.

### The New session page

Start a session from your goal: write it or pick an issue, then choose the kind of run.

#### Goal and tasks

- The first field is **Goal** ("Describe the goal, or pick one from Tasks"). Write it, or press **Pick from Tasks** in its bottom row to pick an open issue. The issue fills the goal when it is empty and links to the session.
- **Pick from Tasks** lists your open tasks by source, newest first. Tabs on top narrow it to one source (Linear, GitHub, Sentry, whatever is connected) and count what matches the search.
- Each row shows the key, the title, its state and its repo or project. Arrows move, Enter picks, Tab reaches the source tabs.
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

- The page opens on Lead every time. It does not remember the kind you started last.
- ⌘K **New workflow session**, **New agent session** and **Start a run** open the page on Lead.
- The goal is required on every kind. If the start fails, the page keeps everything and Start becomes **Retry**.
- Start sends the kind you pressed, so the router does not guess. The run's line says "you picked it".
- After a start, if the new worktree reads its dependencies from another folder, a warning says to reinstall before the agent runs checks. The Branch page keeps its own notice.
- A session with no run shows this form inline on its Overview, so the first action is on the page.

#### Leave the page

**Start blank** sits in the page header, and **Discard** sits next to Start once you wrote something. Esc closes the page and takes you back to where you were. If you wrote something, Esc asks whether to keep the draft or discard it, and keeping it leaves **New session** ready with your text. The text you typed survives a reload too.

### Start from a task

Start a session from an issue in Tasks, with the issue linked and its goal written in. **Start session** on an issue (or **Start from HBL-412** in its menu) opens the New session page. The issue sits above the goal field, and you can remove it with its ×. The goal is written in, and the Lead plans it.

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

**New** in a session opens a menu: **Start a run**, **Write a report** and **Draw a wireframe**.

- **Start a run** opens Runs with the field focused.
- Report and Wireframe draft one from the session in the drawer.
- Inside a session the field keeps routing on its own. Write the ask, or type `@Scout` or `~Fix a layout` in the field.
- ⌘K offers the same **Start a run** and **Start from** each preset.
- A run you like can be kept from its page with **Save as preset**.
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
| **Runs › Running**   | ⌘⌥A |
| Changes on All files | ⌘⌥X |
| **Scripts**          | ⌘⌥S |

**Context** opens on Goal. Its cards share one menu for editing, versions and who reads them.

#### Agents

**Agents** lists every agent of the session as a tree, the same set as the Runs page. Each run sits with its agents under it, a Lead first, and an agent you started yourself is a launch of one row with its state word.

- The tree follows the run you have open, or shows only what is live when nothing is open. **All runs** goes to the Runs page.
- Click an agent, or press Enter on it, to read it in the page beside the tree. The tree stays open with that agent selected.
- **j** and **k** with focus on a row open the next and the previous agent.
- A session with nothing live says "Nothing live right now".
- On a narrow window the panel lies over the page, and Esc closes it.

#### Runs

All the work of a session lives in one rail entry, **Runs**: the runs a Lead leads, older preset and orchestrated runs, and the agents you started. One row per request, newest first.

- Each row says who leads it: "Lead", "Lead · plan Fix flaky tests" when the Lead follows a preset, and "Agent · Scout" for a one agent run. An older row keeps its own line, "Workflow · Preset Fix a layout", and an orchestrated one adds a gray "older run".
- The page says what it holds in one gray line under its title, whether it is empty or full.
- A run's name leads its row. A finished run's name is gray, and a live run keeps its state.
- **By branch** puts what needs you first, then what is running, then open branches with the newest work on top. **No branch** follows the same rules.
- A run sits under the branch it started on, and a Lead and the agents it starts sit under the Lead's branch. A run from before branches were recorded sits under **No branch**.
- A branch whose pull request is merged or closed, or whose worktree is gone, folds under one **Finished** row at the bottom once its runs are done. The row is closed until you press **Show**.
- Archived runs never show on Runs. The timeline keeps them, and the run's page restores them.
- An empty Runs page is the Start a run field alone.

### Start blank

Start from the goal instead. **Start blank** opens the session straight on its Overview, where you add the goal, projects and work. The Overview is as wide as Runs, Artifacts and the branch pages, so nothing shifts as you move between them. Once you link an issue, **Write title and goal** drafts both from it for you to review.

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

- Branch Runs tab: `branchWorkTabRegistration` (`features/session`) gives the Branch page its Runs tab, `useBranchWork` reads the branch group of runs, questions and artifacts once, and `branchWorkCountsOf` turns it into the badge. `components/BranchWork/index.test.tsx` checks that the tab counts what Runs and Questions count for the same branch; `u37-branch-work` is its scene. `placedAgentsOf` puts an agent that recorded no branch on its Lead's tree mount; an older run with no branch stays under **No branch**. Runs and the Overview board both read it. `placedAgentsOf.test.ts` covers two mounts and older rows.
- Agent page menu: `agentHeaderOmitOf` omits Change model because `AgentRunSettings` supplies the model control. `AgentHeaderActions` also omits redundant reply-copy and changes rows when needed. `p10-agent-page.test.tsx` caps child menus at five rows and keeps Copy name.

This part is for contributors and agents who change the feature.

- Start form: `StartForm` draws the Plan row (`StartPlanRow`, with `StartWorkflowPill` and `StartWorkflowSteps`), the settings row, the Where it runs line (`StartWhereItRuns`) and the actions. `StartPlanRow` has two kinds, lead and agent; a workflow is the pill's pick, so `startFormKindOfDraft` reads a draft on a workflow shape with no workflow id as Auto. `NewSessionStartForm` feeds it from the session draft and `RunsStartForm` from `useStartRun`. A kind declares the settings it uses in `START_KIND_SETTINGS`, and `startSettingsOf` keeps the order and drops a setting nothing supplies.
- Settings sentence: `StartSettingsRow` reads the words of each setting in `START_SENTENCE_ORDER` and keeps the controls under **Change**. `startSettingWordsOf` writes those words from the values the controls show: `useStartEditsMode` and `useDraftProjects` are shared with `StartEditsSetting` and `WhereChip` (`StartSettingsRow/index.test.tsx`). `startFormNoteOf` writes the line by Start: the workflow's first check when it has one. `useEveryRunFacts` reads the limit mode and the reply length from Every run. `startReasonOf` and the Runs form's blocked reason give both screens one reason when Start is off.
- Branch chip: `StartRunBranchChip` sits in the Where slot of `RunsStartForm` and lists the attached mounts through `startRunBranchOptionsOf`. `openStartRun` takes the branch and `startRunBranchOf` reads it from the event. `startRunMountIdOf` turns it into the attached mount that holds it. `startRoutedRun` takes that mount as `mountId`, and the first agent records it with its branch and project. A branch the session no longer holds stops the start before any write. `BranchTools` is the branch page door; `startRunDoors.scenes.test.tsx` and `BranchPage/overviewDoors.test.tsx` cover the doors.
- Kind to route: `runAsOfStartFormKind` turns a pressed kind into the `RunAs` that `runAsRouteOf` turns into the route Start uses, with a typed token ahead of the kind. `routeLineOf` builds the live "Starts as" line, with no model: the model is on the Where it runs line.
- Workflow suggestion: `runRouteOf` never picks a workflow. `suggestedWorkflowOf` scores the saved ones against the ask, and `useStartRun` hands the best one to both forms. `StartWorkflowPill` names it on the Auto row and in its value. Picking it sets the workflow the pill would, with `adapt` (`runRouteOf.test.ts`, `StartRun.test.tsx`, `newSession.test.tsx`). The old `runs.defaultShape` keys are not read since 0.41.0 (`docs/versioning.md`, Retired state).
- Edits: `StartEditsSetting` reads the draft, or the session on Runs. `applyStartEdits` calls `setSessionPermissionMode` before the first agent starts and does nothing when no mode was picked.
- Model chip: `RunModelChip` is the one control on every door and kind, the Agent kind of the New session page included. Its `change` variant is the **Change** button of `StartWhereItRuns`, which names the model through `recommendedRoutingOf` and the helpers part from `useProviderRule` (`RUN_MODEL_COPY.helpers`, one phrase per rule). The start box has no model slot; `START_KIND_SETTINGS` has no model key. `SessionKickoff` picks the view once and hands it to `NewSessionStartForm`. There `useDraftAgentModel` wraps the `useRunModel` view so a pick lands in the draft's `agentRouting`. `useRunModel` resolves the default of the slot the route lands on and keeps this start's pins by slot. `runModelSlotOf` maps a plan to the `workflow_orchestrator` task and a lead to its role, `auto` by default.
- Run page: `OrchestratorModelChip` reads `useOrchestratorModel`, which writes `setWorkflowOrchestratorRouting`. An agent page keeps its model in `ComposerToolbar` (`ComposerRoutingPicker`); `AgentSettingsLine` draws no model (`modelInComposer.test.tsx`).
- Run from comments: `startRoutedRun` takes `sourceThreadIds` and `sourceMountId`. The Lead, or the one agent of a role run, starts on that mount with `sourceKind` `comment_run` and the thread ids once each. A plan start with comments, a mount that left the session and a thread a live comment run already holds all throw before any write (`startRoutedRun.test.ts`). The link is described in [concepts.md](../concepts.md).
- Comment door: `CommentRunStart` draws `StartRun` through the flat `startRun/StartRunFromSources` (so resolve imports no session component) in the comment drawer while the `comment-run-start` slice names that thread as open. `runGoalOf` writes the goal, `commentRunQuoteOf` the word for word quote passed as `findings`, and `commentRunSourcesOf` picks the chips and blocks a comment in a run or a fix. `useStartRun` takes `seedText`, `seedBranch` and `sources`; `onLaunched` clears the draft even when the drawer moved on (`CommentRunStart.test.tsx`, scenes `u47-comment-run-compose`).
- Comment form layout: `isFromSources` makes `StartForm` draw `isSectioned`, one `FormSection` per job and `FormActions` at the end; the other doors keep the grid.
- Comment scope: `useStartRun` counts one mount for the route line whenever `sources` is set, so Scope never reads "across N projects" for one branch's comments.
- Model pins: `startRoutedRun` takes `routing` for a lead and `orchestratorRouting` for a plan. `attachWorkflowToSession` stores the second as the run's `orchestratorRouting`. A start clears the pins.
- Prefix menu: `useRunPrefixMenu` reuses `QuickActionsPopover` for `~` and `@`. A pick sets the chip and empties the field. The list floats above the field in `AnchoredLayer`, as wide as the field up to 500px.
- Attachments: `usePromptFiles` stages them. `startRoutedRun` saves them as goal attachments of the session (an agent) or the run (a plan) before the first agent starts. On New session, `SessionKickoff` hands the files `useStartRun` stages to `StartTaskField` and to `useStartShape`. An agent or preset start sends them and removes them once it went through (`newSessionAttach.test.tsx`).
- Limit chip: `autoLimitOf` returns the amount, its source and the default. `useAutoTreeLimit` returns `view`, `start` and `settle`. Every kind reads the one default, `runDefaultLimitOf`, which reads the workspace rules through `workspaceRulesFor`, the same fn `attachWorkflowToSession` uses. The chip, its help (`AUTO_LIMIT_COPY.helpOf`) and the start read that one source, and the chip links to Every run (Change default, `openRunDefaults`). A typed amount is for that run only and never becomes the default. `useStartRun` and `useStartShape` call `settle` after a successful start, which drops the typed amount.
- Limit at start: `start` returns the `StartLimit` that `startLimitOf` builds from the same facts the chip shows. `useStartRun` and `useStartShape` call it at start time, and pass the result to `startRoutedRun`, which hands `spendLimitUsd` and `limitSource` to `attachWorkflowToSession`. `runLimitOf` there sets the run's own limit and writes the same amount into its `rulesSnapshot`. The snapshot never carries a limit the form did not show. A start that passes nothing, such as a workflow from the chat prefix, copies the workspace limit of the Runs page instead.
- Limit of a Lead: for a Lead, a preset one included, `startRoutedRun` hands the amount to `spawnAgent` as `limitUsd`, or `null` when the person chose No limit. It lands in the `run.limit` workspace value before the agent row exists. `startAutoTree` reads it in place of the workspace default, so the tree starts at that cap, or uncapped. A lower session limit still wins (`startAutoTrees.sqlite.test.ts`, `spawnAgent.limit.sqlite.test.ts`, `runLimit.sqlite.test.ts`).
- Pinned steps of a Lead: the locked steps of a preset go to `spawnAgent` as `stepLocks`. They land in the `run.locks` workspace value before the agent row exists. `resolveDelegateChild` reads the lock of the first step with the child's role (`readRunStepLock`). It passes it as `stepLock`, so the child runs on that provider, model and effort (`runLocks.sqlite.test.ts`, `resolveChildRouting.test.ts`).
- Tiers: `limitTiersOf` words the session and provider month lines, `useAutoTreeLimit` returns them as `tiers`, and `runSettingsOf` uses the same function for the run's chain. `runLimitSourceOf` reads **default** or **this run** from the run's `limitSource`.
- Limit popover: `AutoLimitChip` uses `AnchoredPopover` at the standard popover width, so it flips and shifts inside the window.
- No limit: **No limit** on the chip is for that run only. A start never writes a limit, so the default changes only on Every run.
- Kind chip: `runKindLineOf` words the chip, and the Runs list reads it too.
- Stops chip: `AsksYouChip` is shared with the run's settings line and takes the launcher's label `NAMES.stops`. For the Lead `AutoLevelChip` wraps it, the same chip the running agent's settings line shows. The chip reads the session level, then the workspace default, through `useAutoLevel`, and `startRoutedRun` writes the pick with the `changeAutoLevel` store action before the lead starts. It sends the ask as the first message, with the process text of a picked workflow (`workflowNotesOf`). The Lead reads the steps, their briefs, their pinned models and their order from its guide record every turn (`docs/auto.md`, Following a workflow). The route reaches `spawnAgent` as `runRoute`, so the record exists on the first turn.
- Guidance chip: `StartGuidanceSetting` reads the workspace text through `workspaceGuidanceOf` and the pick from the draft (`SessionDraft.guidance`, `null` until edited) or, on a session's Runs page, from `useStartRun`. `StartGuidanceChip` draws it on `SettingChip`, and `guidanceWordsOf` words the value and its tag. `guidanceShownOf` is the text on screen and `guidanceToSendOf` the text a start sends, so both read one pick. `startGuidanceReaderOf` picks the line on who reads it.
- Run guidance: `startRoutedRun` takes `guidance`, and `useStartRun` forwards it. A plan writes it to `rulesSnapshot.standingGuidance`, which the orchestrator reads as its Operator process. `null` keeps the workspace value. `''` starts the run without any.
- Agent guidance: an agent gets a `**Guidance**` section ahead of its ask. The Lead keeps its text in the `run.guidance` workspace value, which `spawnAgent` writes before the first turn.
- Auto guidance: `autoSystemPromptOf` adds a guidance block to the system prompt on every turn. `resolveDelegateChild` puts a `**Guidance**` section before the `**Task**` of each child.
- Unset guidance leaves every prompt as it was. `changeRunRoute`, `continueWithRole` and `moveToAuto` carry it to the run they start.
- Quiet form: `StartForm` takes `quiet` words and draws `StartSettingsRow` with the plan row as `before` and the Where it runs line as `after`, so both sit behind its one **Change**. `startWhoWordsOf` words who works and `startModelWordsOf` names a picked model. `START_QUIET_SETTINGS` lists the settings the line keeps. `NewSessionStartForm` and `RunsStartForm` with `isQuiet` use it; the setup first task is `FirstSessionStep` over `StartRun` with `isQuiet`.
- A start no longer writes `newSession.lastStart.<workspaceId>`, and the page never reads it. An older value stays in the database, unread.
- Permission rows: the rows, presets and precedence are `packages/core/src/auto/permissions.ts`. A Lead's own rows live in `auto_trees.permissions` and the default in the workspace value `auto.permissions` (m243). The panel is `LeadPermissionsPanel` in `features/auto/permissions/`; `PERMISSION_GROUPS` holds its three groups. `LeadPermissionsChip` is the **Stops** menu, `leadDetailsDifferOf` the one count behind **Custom**, and `LeadDetailsDrawer` the `lead-details` drawer, which the window layout never saves (`savedLocationOf`) so an older release never meets it. `DefaultAsksSetting` holds the Fine-tune disclosure on Every run. Tests: `LeadPermissionsChip/index.test.tsx`, `LeadDetailsDrawer.test.tsx`, `WorkflowRulesPanel/index.test.tsx`; scenes `lead-permissions-page`, `lead-permissions-level-menu`, `lead-details-drawer`, `settings-runs-tuned`. The old `work.enabled` setting is never read: the rules it turned on are the rules for everyone, pinned by `upgradeFromSwitchOff.sqlite.test.ts`.
- Branch arrival: `openBranchWork` carries the requested group to `useRunsFolds`, which unfolds its finished rows in either grouping, and **Finished** when the group sits there. `rowControls.test.tsx` covers bare state rows past the cap, a merged branch, focus and scrolling.
- Runs order: `branchGroupOrderOf` orders the By branch groups and splits off the finished ones, which `FinishedBranches` folds. A removed worktree keeps its branch in `SessionRun.goneBranches`. `RunsGrid/index.tsx` drops archived runs. `RunsGrid/order.test.tsx` and the `u37-runs-order` scenes cover it.

`StartFailure` owns the recovery line shared by `StartForm`.

- Linked work: `LevelLinked` owns the list and history fold. `IntegrationPane` returns to Overview after unlink succeeds. `openLens` routes provider shortcuts to Link work with the provider as the event source, and `buildWorkItems` compares a link with every mount branch.

- Question arrival: `QuestionsGrid` unfolds Answered and focuses the plain question id in state mode. `QuestionsGridRow` ignores title clicks from nested buttons and links. `apps/desktop/src/features/session/components/SessionWorkspace/parts/QuestionsPane.byBranch.test.tsx` covers answered-only arrival and Also on without opening the drawer.

- Task picker: `TaskPicker` feeds `useInboxRecords` into `TaskPickerPopover` (`SessionKickoff/TaskPickerPopover/`). `taskPickerView` owns the open tasks, the grouping, the search and every count; done tasks and sources without candidates (Slack, Bitbucket) are left out. `useTaskPickerCursor` follows the task key, so a source that answers late keeps the cursor on the same task. `taskPickerSourcePref` keeps the source per workspace. `TaskPickerPopover/index.test.tsx` and the `u44-task-picker-*` scenes cover it.
