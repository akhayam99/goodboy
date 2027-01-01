# Workflow code map

> **Read this when** you change the workflow tables, how a built-in workflow is
> seeded or restored, how a run creates its agents, or wonder why a step role or a
> `phase*` name looks the way it does. **Not for** how to write a migration, see
> [../recipes/migration.md](../recipes/migration.md), or the screens, see
> [studio.md](studio.md).

## Who writes

- `packages/db/src/queries/workflow.ts` writes workflows and steps for edits
  (`saveWorkflow`, `removeWorkflow`). The seeder
  (`packages/core/src/workflows/seeder.ts`) writes the shipped presets through
  `upsertWorkflow` and `restoreSeededWorkflow` in the same file. Rust does not write
  them, except the backup import. It reads them and writes `step_library`
  (`apps/desktop/src-tauri/src/workflows.rs`).
- `packages/db/src/queries/agent-write.ts` writes `agents`, and `recordAgentStatus`
  is the one status writer.
- `apps/desktop/src/features/workflows/runProviderPool.ts` holds the provider pool of a
  run, which wins. Outside a run a caller may pass the pool of the workspace.
- The shipped presets are `WORKFLOW_LIBRARY` and the built-in steps `BUILTIN_STEPS`, both
  in `packages/core/src/workflows/`. They live in code, not in a table. `ROLE_REGISTRY`
  (`packages/core/src/roles.ts`) holds the roles a step can take.

## Core

`packages/core/src/summarizer/step-output.ts` holds the rules every handoff follows.

## `phaseTemplate*` means workflow

Any `phase*` name in the store, the workflow slices and `workflows.rs`
(`phaseTemplates`, `savePhaseTemplate`, `sessionPhaseRuns`) names a workflow or
its run. There is no `phase_templates` table and no second system to look for:
`packages/db/src/migrations/m014-rename-domain.ts` dropped it.

## The tables

The schema is in `packages/db/src/migrations/`. A few things it does not tell
you:

- A run is keyed by `workflow_run_id`, not by workflow. That is how one
  workflow can be added to a session many times.
- Every per-run flag lives on `session_workflows`. The agents of a run carry
  the same id.
- A run's plan and open questions belong to the run, not the session. Two runs
  on one session never read each other's state. A question blocks a run when it
  carries that run's id, or, for old rows with no run id, that run's workflow
  id. A question with neither blocks only the
  agent that asked it.
- `is_preset = 0` marks a one-off run. It does not show in the preset picker.
- Expected output belongs to a workflow's own steps and to saved steps
  (`step_library.expected_output`). A row can have none: only the seeded
  example steps were backfilled.

### Built-in rows

- `step_library` holds only workspace steps. The rows with a `NULL`
  `workspace_id` are soft-deleted anchors (`m180`) that keep the `seed_*` ids
  `steps.library_step_id` points at valid. `step_def_list` never returns them,
  and `step_def_upsert` and `step_def_delete` refuse them. A new built-in step
  needs an anchor row in a migration, or a workflow step that links to it
  fails the foreign key.
- A built-in workflow has the id `wf_seed_<slug>_<workspace id>`, so a restore
  only reaches its own workspace. The slug stays when the name changes
  (`Refactor` keeps `refactor-example`).
- The Studio compares each seeded row with its `WORKFLOW_LIBRARY` entry
  (`restorableBuiltins`). A restore goes through `restoreSeededWorkflow`, which
  also clears `deleted_at` and soft-deletes the steps the user added.
- Every launch runs `seedMissingBuiltinWorkflows` after the migrations. It
  inserts a built-in only where its `wf_seed_*` id has no row at all and the
  name is free among the live presets.
- Deleting a built-in keeps its row with `deleted_at` set. That is how the
  Studio tells "deleted" (`listRemovedSeededWorkflowIds`) from "never had", and
  why a launch never brings a deleted one back.

### How a run is created

Adding a workflow creates every agent of the run at once, each one `pending`.
Each step's settings are worked out per agent; when a step sets nothing, the
role's recommended model fills in. So the shape of a run is fixed the moment
you add it.

Every screen that creates or edits a workflow saves it through the same upsert
command. A second way of saving could create a workflow the picker cannot see.

## Resolve inside a workflow

The Resolve agent answers review threads with a `comment-resolved` or
`comment-wontfix` marker per thread id. A step has no thread ids and waits for
the step-done marker, so a workflow never runs it.

- `ROLE_REGISTRY.resolver.workflowEligible` is `false`, so no planner,
  orchestrator or formatter offers the role. `normalizeWorkflowRole` turns a
  `resolver` role they still emit into `implementer`, and the role picker
  (`visibleWorkflowRoles`) lists workflow roles only.
- There is no built-in Resolve comments step. A saved workflow keeps its
  `resolver` rows on disk: `rowToStep` and `rowToStepDef` read them as
  `implementer`, and the next save writes the new role.
- `classifyStep` maps a step to the Implement kind when its role or name says
  resolve. `classifyAgent` does the same for an agent row with both a
  `workflowRunId` and a `stepId`. So a stored `resolver` step takes the
  Implement prompt, model and step-done boundary on its next turn.
- `withoutWorkflowStepAttempts` keeps the failed attempts of such rows out of
  the review facts, so the run tree shows the step state.
- Branch, Comments and the resolve lane still run the Resolve agent, one fix
  run per review thread.
