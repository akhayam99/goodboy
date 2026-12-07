# Workflows

> **Read this when** you want to know how workflows work, or you are changing the workflow tables, the studio or the rules a Lead follows.
> **Not for** the workflow header and back row ([navigation/session-rail.md](navigation/session-rail.md)).

A workflow is a reusable list of steps, such as scout, plan, implement and
test, with a few lines that say when to use it and when to stop. The detail
lives in [workflows/](workflows/), what a reader of the app sees in
[features/workflows.md](features/workflows.md), and how the Lead follows a
workflow in [auto.md](auto.md#following-a-workflow). Each object in Goodboy is
explained in [concepts.md](concepts.md).

## What a workflow is

A workflow holds its steps and its guide fields: **Use it when**, **First,
check**, **Stop and ask when**, **Then suggest** and **Keep steps in order**.
It reaches a session in one of two ways:

- Picked in **Start a run** (the **Workflow** pill, or `~` and its name), it
  starts a Lead that follows it.
- Picked with `~` in a chat composer or from a workflow suggestion, it is
  handed to the Lead the same way.

The same workflow can run many times in one session, and each run is separate.
A session does not need a workflow: you can always add free agents next to a
run.

## What a step carries

Each step is one agent with its own brief and model:

- **Name** and **role**: scout, investigator, planner, implementer, reviewer,
  tester, docs, report, wireframe or custom. Resolve is not a workflow role
  ([workflows/code-map.md](workflows/code-map.md#resolve-inside-a-workflow)).
- **Prompt**: the instruction the agent starts from.
- **Expected output**: what this step promised the next one, at the top of the
  handoff.
- **Provider**, **model** and **effort**. A step that follows its role starts
  on the best candidate for it
  ([Provider priority for steps](#provider-priority-for-steps)); a model you
  pin wins.

Steps run one after another. Parallel work happens inside a step, where a scout
step can split into several agents.

## Workflow rules

Rules are the workspace defaults every new run copies, on the **Every run** tab
of the Workflows studio: when a run stops for your OK, the limit, guidance,
roles and parallel agents ([workflows/rules.md](workflows/rules.md)).

### Provider priority for steps

Steps start on the same candidates as the Lead's helpers. The run's copy of the
rules picks **By order** (the default) or **By load**
([workflows/rules.md](workflows/rules.md#provider-priority-for-steps)).

## Pages in this folder

- [studio.md](workflows/studio.md): the workflow list, the workflow page, the
  step editor, saved steps, run titles and when a run starts.
- [rules.md](workflows/rules.md): the Every run tab, limits, guidance and
  provider priority.
- [runs-list.md](workflows/runs-list.md): the Runs tab, the run switcher, its grouping, routed
  starts and the run kind chip.

- [code-map.md](workflows/code-map.md): the files, the tables, and why Resolve
  is not a step role.
