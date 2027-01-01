# Workflows

> **Read this when** you want to know what a workflow is, what a step carries, or
> which page to open to change one. **Not for** how the Lead follows a workflow, see
> [workflows-and-plans.md](auto/workflows-and-plans.md#following-a-workflow).

A workflow is a reusable list of steps, such as scout, plan, implement and
test, with a few lines that say when to use it and when to stop. What a person sees is in
[features/workflows.md](features/workflows.md).

## What a workflow is

A workflow holds its steps and its guide fields: **Use it when**, **First,
check**, **Stop and ask when**, **Then suggest** and **Keep steps in order**.
Taken in **Start a run** (the suggestion under the goal, **Use a workflow** in the
**+** menu, or **Start from** in the palette), it starts a Lead that follows it.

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
- **Weight** and **effort**. A step that follows its role takes the weight of
  the role; otherwise it is heavy, standard or light. It starts on the best
  model of that weight, with the effort lowered to what the model offers
  ([Provider priority for steps](#provider-priority-for-steps)). A step saved
  with a pinned model reads it as the weight of that model.

Steps run one after another. Parallel work happens inside a step, where a scout
step can split into several agents.

## Workflow rules

Rules are the workspace defaults every new run copies, on the **Rules** tab of the
Workspace page: the level of initiative, the limit and the instructions.

### Provider priority for steps

Steps start on the same candidates as the Lead's helpers, always by order
([workflows/rules.md](workflows/rules.md#provider-priority-for-steps)).

## Pages in this folder

- [studio.md](workflows/studio.md): you change the list of workflows, the page of one,
  the step editor, saved steps or run titles.
- [rules.md](workflows/rules.md): you change what every new run starts with, a limit, or
  which provider a step starts on.
- [runs-list.md](workflows/runs-list.md): you change the list of runs, which branch a run
  belongs to, or how one starts.
- [code-map.md](workflows/code-map.md): you touch the tables, the seeder or a name that
  starts with `phase`.
