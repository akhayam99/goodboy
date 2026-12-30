# Providers, limits and cost

Goodboy runs the agents you already pay for. You sign in to each from the app, or paste its key, and keys stay in your system's password store. Copilot is billed in premium requests, so its turns show that count in place of a cost.

Watch how much of each plan is left, keep work moving when a provider runs out, and see what it all costs. Goodboy shows a ring for each provider in the top bar and spend in Impact. Decide where work goes before a limit stops it.

### Usage limits chip

See how much of each plan is left before a run stops. The top bar shows one logo for every connected provider, each inside a ring that fills as the plan is used. A full red ring means that provider is out. A grey ring with no fill means the provider doesn't share its usage. After six providers a **+N** keeps the rest.

Click the logos to open **Providers**, which lists each provider with its windows, the percent used and when each resets. A row opens that provider's page in **Accounts**, and **Open Accounts** opens the list. The **Now** pill beside the logos only counts what is running. A provider's own page names its plan and who is signed in once, under **Account**. A provider that shares no usage has no **Usage** group.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-limits-chip-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-limits-chip-light.webp" width="494" alt="The top bar with a ring per provider and the Providers card open: Claude Max weekly 85% used with its reset, Codex Max out until its reset at 100%, and Cursor, Copilot and OpenCode, which don't share usage">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Use reset

Spend a free Codex reset at the right moment. When Codex offers one, its page shows the expiry and **Use reset**, and Goodboy asks you to confirm. If spending it now would waste most of the week, **Save reset for later** is the default.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-codex-reset-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-codex-reset-light.webp" alt="The Codex provider page, Usage group: 5-hour window 41% used, Weekly 58% used, a row reading 1 free reset that expires Oct 3 with the Use reset button, and Open in Impact">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Fallback when a limit is hit

Keep a task moving when a provider runs out. With another eligible provider connected, the turn can move there, and the chat records where it went. If the first model had already started, the next one is told which files, commands and text came before it, and asked to go on from there.

Small jobs, such as titles, summaries and briefs, move to the next provider in your order too. A provider that is out is skipped until it is back, and the notification list says who answered.

When no provider can take the turn, because you pinned the model or only one provider is connected, the stopped turn offers **Continue at 18:40** (the reset time the provider gave) next to **Retry**. Nothing starts until you click it.

After the click the turn starts about a minute after that time, while the app is open on that workspace. If it was not, the turn starts when you next open that workspace. **Cancel** takes it back. A start more than 24 hours late is not made: you get a notice and the button again.

A Lead and the agents working for it have no such button. The Lead moves its agents or hears that one stopped, and a Lead that stopped goes on with **Retry**.

A new message to the same agent drops the offer once its turn starts. If the folder of the turn moved or is gone, one line says so and **Retry** stays.

#### A provider that stops

Goodboy checks every provider on its own, every 15 minutes. A provider out of quota is checked once, when its limit resets. A signed out provider gets no new work, and the list of models weighed for an agent shows it as signed out. It is checked again when you sign in or return to the app. The check asks the CLI and the usage pages, so it costs no tokens. The top bar ring and the provider page show a provider that is signed out, out of quota, rate limited or not reachable.

When a helper of the Lead loses its provider mid-work, the same helper goes on with another provider of the same weight, in the same worktree. Its chat says so in one line, such as "Cursor is signed out. Moved to GPT-5.6 Terra on Codex." Open the line for the error, or press **Sign in** next to it. Failing tests and code errors never move it.

A pinned model is never moved on its own, and a helper moves at most twice. When an account can't run the helper's model, the helper moves once to the next provider in your order, and never a second time. When no other provider can take the work, you get one notification naming the provider to sign in to. The work goes on by itself once it is back.

### Provider order and weights

Choose which providers a workspace uses and in what order, and which models count as heavy, standard or light. Open **Workspace › Models**. The page starts with who works with what, then the order, then the models.

#### Order

**Order** lists the providers the Lead can work on. The first one with room gets the work. Set each one to **On**, **Backup** or **Off**, and drag a row, or press Alt and an arrow, to move it. Each row says how much of its limit is used. A backup takes over when none of your On providers can run the work. One whose usage reading is 80% or more goes after the others. One you haven't connected sits under **Not connected**.

The **Overview** tab of the **Workspace** page repeats what each provider spent against its limit this month, with its role and when the limits reset. The figures are the ones **Impact › Spend** shows.

#### Models by weight

**Models by weight** lists the models that are on in three columns, **Heavy**, **Standard** and **Light**. The menu of a model moves it to another column or turns it off, and **Back to its own weight** undoes a move. A move counts in this workspace. **Turn off** counts in every workspace and in every picker.

The models that are off sit under **Off**, with **Turn on**. Only the newest version of each line starts on, so older versions are there too. The last model of a provider stays on.

#### Who works with what

**The Lead** is the model the Lead runs on, and **New chats** is the model a new chat starts with. **Fido, when you speak** is the model that answers your voice. Each one ends in **Back to Auto**.

#### How the Lead picks

No page sets a model or an effort per role. When the Lead hands work to an agent, it asks for a weight, **Heavy** for a hard job and **Light** for a small one. It also asks for an effort that weight offers. Goodboy picks the first model of that weight with room, in your order, and lowers the effort to what that model supports. The agent's page says what it asked, what ran and why. A row without a usage reading says so, and shows no percent. A model your account refused stays hidden until your plan or account changes, or it runs again. When no model of the weight can run, the Lead hears which weight can.

#### Older plan runs

While the workspace has an older plan run, the end of the **Models** tab of **Workspace** shows **Models in older plan runs**, off by default. Turn it on to let that orchestrator name the model of each step. Otherwise it says how hard the step is and Goodboy picks.

### Your own provider

Add any service that answers like the OpenAI API, such as a gateway, a hosted model or a local server. Open **Connections**, **Providers**. Under **Add a provider**, the tiles are grouped by domain.

Pick a tile such as **Groq**, **Vercel AI Gateway** or **Ollama** and its address is filled in. Pick **Custom API** to give a name, a base URL and a key. A local model needs no key.

**Check connection** asks the service for its models first. When it refuses, you see its host and status and nothing is saved. When the service shows its list to any key, the form says **Key not checked** instead of **Connected**. Models that aren't for text are left out. Every model starts off. Turn on the ones you want: only those are saved, and each starts as Standard with its own row in the picker. A long list has a search. You can also rename a model and give a price per million tokens. Without a price, spend says price unknown.

The key stays in your system keychain. All the providers you add share one place in **Order**. If you saved an **Order** before adding the first one, that place starts off.

### Custom agents

Run any agent that speaks the Agent Client Protocol. Open **Connections**, **Providers**. Under **Add a provider**, pick **Custom agent**, then give a name, a command and its arguments.

**Check connection** starts the agent once. If it isn't found, isn't an agent, needs a sign in or never asks before it changes something, you see why and nothing is saved.

Under **Coding agents**, the tiles you haven't added yet are in alphabetical order, such as **Cline**, **Devin** and **Goose**. Pick one and the name, the command and the arguments are filled in. If the agent isn't installed or needs a sign in, the message names the step and nothing is saved.

The agent runs in the safest mode it offers, and your level decides each ask. Spend says price unknown, and the agent stays off for Auto.

### Model picker

Pick a model with the reason next to it. The picker leads with **Auto** and what it resolves to now, then the provider, model family, version and effort. When a provider isn't a plain choice, it says why, such as **Backup only** or **At limit until 18:40**.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-model-picker-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-model-picker-light.webp" alt="The model picker open over the Models tab of the workspace: Auto with what it resolves to now, Claude · Haiku 5.5 · Medium, then the provider icons, the models Haiku, Sonnet, Opus and Fable, and Effort from Low to Max with Medium picked">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Impact

See what Goodboy got done and what it cost over **7 days**, **30 days** or **All time**. Impact has three tabs: **Overview**, **Spend** and **Agents**. **Overview** shows sessions, merged pull requests, resolved reviews and runs by workflows, then **Shipped** and **Flow** as sections below. A tile jumps to the section it counts. The top bar doesn't show the cost, but **Spend** does. **All time** says the first day it counts, because older versions deleted old spend. A provider or a session opened from **Spend** names itself in the studio bar as **Impact › Spend › Claude**. There, **Spend** goes back to the list and **Impact** goes back to the overview.

**Agents** shows which roles did the work, on which models, at which effort and for what cost. Open a role to see its models. **Pinned** is the share of turns that ran on a model you pinned. Goodboy records how each turn was picked as it starts: the Lead's pick, a fallback, a pin or the best candidate. A turn stays pinned after you remove the pin. Turns from before that stay not known, and a line says so. Its cost counts agent turns only, so it is lower than **Spend**, and a turn with no recorded cost is left out of the cost instead of counted as free.

When a role changes files, **Green first time** says on how many of its jobs your Auto checks were green when the agent first handed in the work. A dash means Goodboy has no such result for that model. It isn't a ranking, because the Lead gives harder jobs to stronger models. A job counts only when it changed files and the last checks Goodboy ran on that branch weren't red. A branch that was red before its first job still counts against the model. **Retry checks** replaces the result of a job.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-impact-overview-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-impact-overview-light.webp" alt="Impact, Overview, over 30 days: the tiles Sessions 24, Merged pull requests 17 and Median session 1.4h, then Shipped with Open pull requests 3 and Median resolve 36m">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Monthly cap and budget alert

Set a monthly cap per provider and hear about it before you reach it. In **Spend**, open a provider, enter the cap and the share of it where Goodboy warns you. Past that share, the next turn goes to another provider with room. Spend that reaches the cap counts as over it, and the month follows your local calendar. A session limit and a workflow limit trip at the same point, with the session warning at 80 percent.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-monthly-cap-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-monthly-cap-light.webp" alt="Impact, Spend, Claude: $151.72 spent in 30 days, then Claude this month at 89% of the limit with Spent this month $151.72, Limit $170.00 and Left $18.28, the Monthly limit form with a $170 limit, Warn at 80 percent, Remove limit and Save limit, and the By model table with Sonnet 5, Opus 5 and Haiku 4.5">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

## Under the hood

This part is for contributors and agents who change the feature.

- Green first time: `getModelOutcomes` (`packages/db/src/queries/model-outcomes.ts`) reads `auto_delegations` and `auto_attempts` and returns counts only. A job is the first delegation that ran of a `retry_of` chain, so a later fix never turns its red green. Its provider and model come from the turn (`agent_turn_spans`), because a delegation stores the catalog key and a turn the name the CLI got. A start that never got a run id is not a job. The window counts a job by the end of its last attempt, never by `settled_at`.
- What it leaves out: jobs that did not complete, revisions, adopted chats, work taken over from another agent and a job a provider failover moved. `MODEL_OUTCOME_ROLES` equals the jobs with `set: 'write'`, pinned by `modelOutcomeRoles.test.ts`.
- A branch already red: the last verdict on the same mount and branch whose attempt ended before the job started. It compares attempts, because the delegations of one batch settle together.
- `useImpactRead` reads once per window and drops a late answer, for the roles and for this column.
