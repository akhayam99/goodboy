# Providers, limits and cost

Goodboy runs the agents you already pay for. You sign in to each from the app, or paste its key, and keys stay in your system's password store. Copilot is billed in premium requests, so its turns show that count in place of a cost.

Watch how much of each plan is left, keep work moving when a provider runs out, and see what it all costs. Goodboy shows a ring for each provider in the top bar and spend in Impact. Decide where work goes before a limit stops it.

### Usage limits chip

See how much of your Claude and Codex plans is left before a run stops. The **Now** pill in the top bar shows the provider closest to its cap. One bar draws the tighter of the 5-hour window and the week, and its percent shows once it passes 70%. Click the pill to read every provider's usage with its reset time. A row opens that provider's page in **Accounts**. A provider's own page names its plan and who is signed in once, under **Account**. A provider that shares no usage has no **Usage** group.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-limits-chip-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-limits-chip-light.webp" width="442" alt="The top bar with the Claude limits chip at 100% and its card open: Claude max, Claude is out. Back today 18:20, 5-hour window 100% used, Weekly 84% used, and Updated 2m ago. Click for details">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

### Use reset

Spend a free Codex reset at the right moment. When Codex offers one, its page shows the expiry and **Use reset**, and Goodboy asks you to confirm. If spending it now would waste most of the week, **Save reset for later** is the default.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-codex-reset-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-codex-reset-light.webp" alt="The Codex provider page, Usage group: 5-hour window 41% used, Weekly 58% used, a row reading 1 free reset that expires Oct 3 with the Use reset button, and Open in Impact">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

### Fallback when a limit is hit

Keep a task moving when a provider runs out. With another eligible provider connected, the turn can move there, and the chat records where it went.

When no provider can take the turn, because you pinned the model or only one provider is connected, the stopped turn offers **Continue at 18:40** (the reset time the provider gave) next to **Retry**. Nothing starts until you click it. After the click the turn waits and starts at that time, and **Cancel** takes it back. Goodboy has to stay open for it to start, and a new message to the same agent drops the offer.

### Provider order and Auto

Choose which providers a workspace uses and in what order. Open **Settings › This workspace › Models**.

#### Provider order

**Provider order** lists your providers. Set each one to **On**, **Backup only** or **Off**.

**Provider priority** decides which provider wins when several fit:

- **By order** lets your order win, and a provider at 80% of its limit goes after the rest. New workspaces start here.
- **By load** picks the provider that has used the least of its limit, then the one with fewer recent agents, then your order.

Under the order, three lines help you read the state:

- **Room right now** shows how much each provider has used, marked estimated when it gives no reading.
- **Never picked** lists what a pick can never land on.
- **Last 5 hours** counts the agents on each provider.

#### What Auto picks

Each role shows what Auto picks for it: the model with its mark, the effort, and Auto or Pinned. A pin that can't run shows a warning glyph with the reason in its tooltip. One line above the roles offers **Back to Auto** for those pins.

Auto also sizes each agent by its step. Open a role to read what a small, a normal and a large step run. The same view lists the candidates the Lead picks from right now, with a check on the one your priority prefers. Each background task shows the model it uses.

#### Older plan runs

While the workspace has an older plan run, the **Older plan runs** band of **Workflows › Every run** sets its orchestrator's model. **Models in older plan runs** in the same band is off by default. Turn it on to let that orchestrator name the model of each step. Otherwise it says how hard the step is and Goodboy picks.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-fallback-auto-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-fallback-auto-light.webp" alt="Settings › Models: the line When a provider is out with Claude, Codex and Cursor as backup, the New chats row, and the agents Scout, Debugger and Planner, Implementer, Tester and Resolver, then Reviewer, Docs, Report and Wireframe, each with its model, effort and an Auto picker">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

### Your own provider

Add any service that answers like the OpenAI API, such as a gateway, a hosted model or a local server. Open **Connections**, **Providers**, then **Add a provider**, and give it a name, a base URL and a key. **Test the key** asks the service for its models first. When it refuses, you see its host and status and nothing is saved. Then untick or rename models, and add a price per million tokens if you know it. Without a price, spend says price unknown.

The key stays in your system keychain, and a provider you add stays off for Auto until you turn it on in **Provider order**.

### Custom agents

Run any agent that speaks the Agent Client Protocol. Open **Connections**, **Providers**, then **Add an agent**, and give it a name, a command and its arguments. **Test the agent** starts it once. If it isn't found, isn't an agent, needs a sign in or never asks before it changes something, you see why and nothing is saved.

Under the list, the line **Add one you use** offers **Grok Build**, **Droid** and **Kimi Code**, the ones you haven't added yet. Pick one and the name, the command and the arguments are filled in for you. If the agent isn't installed, or needs a sign in, the message names the step to take and nothing is saved.

The agent runs in the safest mode it offers, and your level decides each ask. Spend says price unknown, and the agent stays off for Auto.

### Model picker

Pick a model with the reason next to it. The picker leads with **Auto** and what it resolves to now, then the provider, model family, version and effort. When a provider isn't a plain choice, it says why, such as **Backup only** or **At limit until 18:40**.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-model-picker-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-model-picker-light.webp" alt="The model picker opened on the Orchestrator row in Models: Auto with what it resolves to now, then Provider icons, Model chips Haiku, Sonnet, Opus and Fable, Version 4.6, 5 and 5.5, and Effort from Low to Max">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

### Impact

See what Goodboy got done and what it cost over **7 days**, **30 days** or **All time**. Impact has three tabs: **Overview**, **Spend** and **Agents**. **Overview** shows sessions, merged pull requests, resolved reviews and runs by workflows, then **Shipped** and **Flow** as sections below. A tile jumps to the section it counts. The top bar doesn't show the cost, but **Spend** does. A provider or a session opened from **Spend** names itself in the studio bar as **Impact › Spend › Claude**. There, **Spend** goes back to the list and **Impact** goes back to the overview.

**Agents** shows which roles did the work, on which models, at which effort and for what cost. Open a role to see its models. **Pinned** is the share of turns that ran on a model you pinned. Goodboy records how each turn was picked as it starts: the Lead's pick, a fallback, a pin or the best candidate. A turn stays pinned after you remove the pin. Turns from before that stay not known, and a line says so. Its cost counts agent turns only, so it is lower than **Spend**, and a turn with no recorded cost is left out of the cost instead of counted as free.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-impact-overview-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-impact-overview-light.webp" alt="Impact, Overview, over 30 days: the tiles Sessions 24, Pull requests merged 17, Reviews resolved 46, Run by workflows 63% and Median session 1.4h, and the sessions that shipped the most">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

### Monthly cap and budget alert

Set a monthly cap per provider and hear about it before you reach it. In **Spend**, open a provider, enter the cap and the share of it where Goodboy warns you. Past that share, the next turn goes to another provider with room. Spend that reaches the cap counts as over it, and the month follows your local calendar. A session limit and a workflow limit trip at the same point, with the session warning at 80 percent.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-monthly-cap-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/providers-monthly-cap-light.webp" alt="Impact, Spend, Claude: $151.72 spent in 30 days, then 89% of the limit with $151.72 spent this month, a $170.00 limit and $18.28 left, and the Monthly limit form with a $170 limit, a warning at 80%, and the note that Goodboy warns you and tries another provider">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>
