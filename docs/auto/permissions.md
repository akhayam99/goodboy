# Lead permissions

> **Read this when** you change what a Lead may do without asking: the five
> levels, the rows each level presets, or you look for the page of an ask. **Not
> for** the publish step that enforces the push, force push and pull request
> rows ([publish.md](publish.md)) or the launch guard that enforces the
> dependency and protected file rows ([launch-guard.md](launch-guard.md)).

## Pages

- [permissions/level.md](permissions/level.md): where the level is stored, the
  level chip, the mode that wins when it is stricter, who answers a doubt.
- [permissions/admission.md](permissions/admission.md): whether an agent starts or
  waits for a yes.
- [permissions/asks.md](permissions/asks.md): the id of an ask, grants, answering
  once, the cards.
- [permissions/tool-asks.md](permissions/tool-asks.md): an agent that meets a
  tool it may not run.
- [permissions/pull-request-row.md](permissions/pull-request-row.md): when a Lead
  opens a pull request without asking, read from your words.

## The levels

A Lead and a workflow run hold one level of initiative from 1 to 5
(`AutoLevel`, `packages/core/src/auto/level.ts`). The level is initiative inside
the goal: no level releases or deploys, and every level reaches at most a pull
request. From which level the Lead opens it without asking is the workspace's
open choice (`reach.pullRequest`, [below](#permission-rows)). Whether it merges
is the workspace's merging choice ([publish.md](publish.md#merging)), never the
level. The default is 3 (`DEFAULT_AUTO_LEVEL`).

| Level | Name                    | Rows it opens                                                                       |
| ----- | ----------------------- | ----------------------------------------------------------------------------------- |
| 1     | Asks often              | None: the plan, every agent, push, dependencies, files and projects ask             |
| 2     | Asks before risky steps | Agents that read start freely                                                       |
| 3     | Works on its own        | Writers after the approved plan, push (own branch force push too), allowed projects |
| 4     | Asks only when unclear  | Approves its own plan, dependencies, protected files                                |
| 5     | Free to act             | The Lead also closes the work                                                       |

Each level adds to the one below it, so a higher level never asks for more
(`LEAD_PERMISSION_PRESETS`). The level decides one thing: how much the Lead and
its children do without asking you, on a permission or on a product choice.
`levelGateOf` (`packages/core/src/auto/levelGate.ts`) is the one function that
answers it, from the level, the kind of decision and, for a start, the job:
readers read the reader row, every other job the builder row. It also holds two
rows the presets do not: pull request text, comments and replies are free from
level 3, and closing or retargeting a pull request is free from level 4. Model,
provider, tier and writing never read the level
(`apps/desktop/src/__tests__/regressions/level-gate-is-one-function.test.ts`).

Each turn reads the session's level (`autoSystemPromptOf` through
`readAutoLevel`), and a read that fails fails the turn instead of guessing. The
prompt names the level as "Initiative N of 5" (`buildAutoSystemPrompt`), and the
level's planning text beats the role guidance ([roles.md](roles.md)).

The level also sets the agent tool mode of a session with a Lead
(`toolModeOfLevel`, read at turn time by `readSessionToolMode`): 1 asks for
edits, 2 accepts edits, 3 to 5 bypass the tool prompts. A failed read falls back
to `FAIL_CLOSED_PERMISSION_MODE`.

## Permission rows

A Lead has ten rows (`packages/core/src/auto/permissions.ts`, values in
`LEAD_PERMISSION_VALUES`). The level presets nine of them. The pull request row
comes from a choice of the workspace. No row is stored on a Lead.

| Row                           | Values                                 |
| ----------------------------- | -------------------------------------- |
| Approve the plan              | ask, skip                              |
| Start agents that read        | ask, free                              |
| Start agents that write       | ask, after the plan, free              |
| Push a branch                 | ask, when checks pass                  |
| Force push                    | ask, own branch                        |
| Open or update a pull request | ask, allow each                        |
| Add or upgrade dependencies   | ask, allow each                        |
| Change protected files        | ask, allow each                        |
| Add a project                 | ask, when the session allows it, allow |
| Close the work                | you, Lead                              |

Force push at own branch goes without asking only on the branch the run created
(`readIsOwnBranch`: branch origin `created`, the same branch, not the base
branch). Any other force push asks with a backup. The row comes from the level
alone (3 to 5: own branch; 1 and 2: ask) and is not stored. The spend limit is
the tree's `cap_usd`. The locked rows are not stored: agents never push and the
Lead never writes. Merging is the workspace's own row, never a level row.
