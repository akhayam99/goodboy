# Models settings

> **Read this when** you change the Models page or the older plan runs row on
> Every run: the provider order, the weights and the Lead.
> **Not for** how the answer is worked out ([routing.md](routing.md)).

Open **Settings › This workspace › Models** to choose what a workspace uses when
you leave a model on **Auto**. Every model a row prints is the answer of the one
resolver ([routing.md](routing.md#one-resolver)), never a second computation.

## The two pages

- **Models**: three bands, Providers (`ProvidersBand`), Models by weight
  (`WeightsBand`) and Lead and chats (`LeadBand`), under the saved models notice
- **Every run**, on Workflows (`EveryRunModels`): no role or task models. It
  mounts `OlderPlanRunsBand` through `defaultsPanelSurfaces.ts`, only while a
  plan run is not discarded (`useHasPlanRuns`)
- The header names the workspace, or **All workspaces**, and carries no count

## Provider order

The row sums up the policy ("Claude, Codex · Cursor as backup") and opens the list
in place: drag a provider by its handle or move it with Alt and an arrow. This
band is the one home of the policy and the priority rule.

- **On**: the first On provider is the default for new work, so moving another
  to the top changes the default in the same write
- **Backup only**: runs only when no On provider can work. A pin on it waits too
  (skipped as `backup-idle`)
- **Off**: binds every saved pin, and Auto takes over. Only an explicit pick (one
  turn or one agent chosen by hand) runs there, and the transcript says so once
- **New**: a provider connected later shows last, unused until turned on
- **Keep using after the limit** keeps a provider in the order at its limit.
  **Reset** turns every connected provider On
- A session reads the policy live and ignores the `enabledProviders` it stored

The Providers band lists only the providers the Lead can run on, in order. Two
folds follow with a count: **Chat only** (connected providers the Lead never runs
agents on) and **Not connected**, which holds **Open Connections**. Cursor and
Gemini carry a **reads only** tag, since only Claude and Codex write code.
`useProviderPolicy` takes the provider ids to list.

The page has no priority rule, room list, guards list or last-hours list. The
order is the rule: the Lead takes the first provider with room, and one past 80%
of its limit goes after the others. The room, load and candidates still come from
one snapshot, `useRoutingSnapshot`, which the role candidates share.

## Models by weight

Three columns, Heavy, Standard and Light, each with one room line ("2 of 8 on have
room, 4 backup", from `roomLineOf`). A model sits in the column of its own weight
(`weightClassOf`: your move, then the shipped exception, then its cost), grouped
by provider and then by line, newest first.

- Only the newest version of each line and variant is on. Older versions sit under
  **Older versions** in each column, off, and are turned on one by one. Off is the
  hidden models setting the pickers read, so a model off here is off there
  (`parseHiddenModels` starts from `defaultHiddenModels`)
- **Move to Heavy, Standard or Light** in a row menu, or Alt and an arrow, stores
  the weight in the workspace (`modelWeights`, `useModelWeights`). **Back to
  shipped weight** drops it, and **Reset to shipped weights** drops every move
- A provider filter shows **All** or the providers you choose
- Only connected providers that run the Lead show models. No effort range is
  printed

## Lead and chats

**Lead model** writes `roleModels.auto`, narrowed to the providers the Lead runs
on, with no effort control. **New chats** is the chat default
(`useChatDefaultModel`). Both end in **Back to Auto**.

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
