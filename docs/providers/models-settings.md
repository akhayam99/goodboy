# Models settings

> **Read this when** you change the Models page or the older plan runs row on
> Every run: the provider order, the weights and the Lead.
> **Not for** how the answer is worked out ([routing.md](routing.md)).

Open **Workspace › Models** to choose what a workspace uses when
you leave a model on **Auto**. Every model a row prints is the answer of the one
resolver ([routing.md](routing.md#one-resolver)), never a second computation.

## The two pages

- **Models**: Who works with what (`LeadBand`), Order (`ProvidersBand`), Models by
  weight (`WeightsBand`) with its Off list, then the saved models notice
- **Every run**, on Workflows (`EveryRunModels`): no role or task models. It
  mounts `OlderPlanRunsBand` through `defaultsPanelSurfaces.ts`, only while a
  plan run is not discarded (`useHasPlanRuns`)
- The header names the workspace, or **All workspaces**, and carries no count

## Order

The row sums up the policy ("Claude, Codex · Cursor as backup") and opens the list
in place: drag a provider by its handle or move it with Alt and an arrow. This
band is the one home of the policy and the priority rule.

- **On**: the first On provider is the default for new work, so moving another
  to the top changes the default in the same write
- **Backup**: runs only when no On provider can work. A pin on it waits too
  (skipped as `backup-idle`)
- **Off**: binds every saved pin, and Auto takes over. Only an explicit pick (one
  turn or one agent chosen by hand) runs there, and the transcript says so once
- **New**: a provider connected later shows last, unused until turned on
- **Keep using after the limit** keeps a provider in the order at its limit.
  **Back to the connected order** turns every connected provider On, and shows only
  after a change
- A session reads the policy live and ignores the `enabledProviders` it stored

A row prints the usage of the provider, or "Doesn't share usage". The band lists only
the providers the Lead can run on, in order. One fold follows with a count: **Not
connected**, which holds **Open Accounts**.
`useProviderPolicy` takes the provider ids to list.

The order is the priority rule for the work the Lead hands out. The first provider
with room runs it, and one that has used 80% of its limit or more goes after the
others.

## Models by weight

Three columns, Heavy, Standard and Light, list the models that are on
(`weightViewOf`). A model sits in the column of its own weight (`weightClassOf`: your
move, then the shipped exception, then its cost). A model has one place: a column, or
**Off** under them.

- The menu of a model (kind `model`, on right click, Shift F10 and its ⋯) moves it to
  the two other weights, puts a moved one back, and turns it off. **Turn off** says "In
  every workspace", because it writes `providers.hiddenModels`, one value for the app
  and the one the pickers read. The last model of a provider can't be turned off, and
  the menu says why
- Alt and the left arrow (heavier) or the right arrow (lighter) move the focused model.
  A move is stored in the workspace (`modelWeights`, `useModelWeights`). **Reset to
  shipped weights** drops every move
- **Off** starts closed with its count. Older versions wait behind **Show 9 older
  versions**, because only the newest version of a line starts on
  (`defaultHiddenModels`). A model of an added provider is its own line
- Only connected providers that run the Lead show models. The page of a provider in
  Accounts counts its models and opens this list (`ModelsLine`), and so does the gear in
  a model picker (`ModelVisibilityLink`)

## Who works with what

**The Lead** writes `roleModels.auto`, narrowed to the providers the Lead runs
on, with no effort control. **New chats** is the chat default
(`useChatDefaultModel`). **Fido, when you speak** is the task model
`voice_coordinator`, the same value as the picker in its panel (`VoiceRoutingPicker`).
All three end in **Back to Auto**. The row Agents has no control: it says how the Lead
picks.

## Roles and tasks

No page sets a model or an effort for a role or a background task. The Lead asks
for a weight and an effort when it delegates, and Goodboy picks a model of that
weight by availability ([routing.md](routing.md)). A pin on a single agent from
the composer, or on the Lead row, still wins.

The **Older plan runs** band, shown only while a plan run exists, holds
**Models in older plan runs**, off by default (`canOrchestratorPickModel` in
`workflowRules`, read from the run's `rulesSnapshot`). The Lead starts on the
request as typed; a `models.classifyRequests` row in the settings table is never
read.

## Saved models notice

`SavedModelsNotice` shows under the header while pins from the old page are
still saved: the role and task pins of the workspace (the Lead pin is not one)
and the ones a project once had ([routing.md](routing.md#project-model-settings)).
The title counts them ("3 pins from the old page are no longer used."). **Show**
lists the page and each folder; **Discard** deletes the pins of one row behind a
confirm anchored to its button. Nothing is applied: the pins are no longer read.
A failed write shows its reason and keeps the pins.
