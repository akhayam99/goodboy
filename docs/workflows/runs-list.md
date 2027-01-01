# Runs

> **Read this when** you change the list of runs of a session, where the Runs tab
> lands, which branches a run belongs to, how runs and artifacts group by branch, or
> how a run is started. **Not for** the Runs tab of the Branch page itself, see
> [../navigation/branch-work.md](../navigation/branch-work.md#runs), or what happens
> after the Lead starts, see [../auto/starting.md](../auto/starting.md).

The Runs tab, ⌘⌥A, a saved Runs address and every `lensPlace` call for `workflows`
open the list of runs (`RunsLanding`, then `RunsList`), even when the session has
one run. A click on a row opens that Lead or agent (`openSessionRun`). Nothing
replaces the place with the newest run.

`RunsList` shows every run that is not archived, from `useSessionRuns`, grouped
**Needs you**, **Running**, **Idle** and **Finished** (`runGroupsOf`), with a state
dot, kind, name, origin, state word, agent count and age. **Start a run** at the top
opens the field. The Runs count in the tab is `sessionRunCountsOf`: it counts Lead
roots and standalone agents that are not archived, and reads "N running" while any
of them runs. It never counts the agents under a Lead.

A session with no run shows the **Start a run** field alone, on the same place.
With runs, **Start a run** opens the field there (`runs.start` in
`focus.returnRows`, written by `openStartRun` and cleared once the run starts).
Going up from a Lead, an agent or a run lands on the Overview.

The rows come from `sessionRunsOf`: workflow runs, Lead conversations and the agents
you started by hand, newest first. Archived runs stay out; the Branch page keeps them.
This is the only list of runs: a run page has no switch between them.

## Which branches a row names

A run has one branch, written when it starts. `insertAgent` copies `agents.branch`,
`agents.project_id` and `mount_id` from the mount, and nothing overwrites them.
`prepareTurn` aims every agent at its own mount, not the active one.
`primaryMountId` is only a default for new agents: no display reads it, so a Lead with
no folder of its own shows only the branches its agents used.

`workBranchesOf` (`features/session`) lists every branch the agents of a row worked on:

1. The recorded branch of the head agent comes first, found again through its project
   and branch name on the mounts of the session. A mount that switched branch or left
   the session does not move the run.
2. The other agents follow in the order they first used a branch: their mounts, the
   mount a step inherits from the step before, the worktrees their turns touched, and
   the targets of their delegations (`workedMountIdsOf`, `placedAgentsOf`, which the
   Overview reads too).
3. An agent that recorded a branch resolves that name first: the live mount that holds
   it, else a gone branch, listed once per run. Only an agent with no recorded branch
   uses its mount. A delegation counts for the project and branch its target names.

A read only agent counts. Rows that never named a mount stay under **No branch**:
nothing guesses a branch from the only mount. On the Overview, `placedAgentsOf` puts an
agent of a Lead that recorded no branch on the mount of its tree.

A detached mount, a removed worktree or a branch the mount left moves the branch to
`SessionRun.goneBranches`, so the run keeps its group. `SessionRun.branches` carries the
attached ones, which the row chips read. The groups, the count and the **Also on** chip
read both lists (`runBranchMembershipOf`).

## Grouping

Two places group by branch: the Runs tab of the Branch page, always, and Artifacts, which
has a switch **By branch** or **By state** (`useGroupBy`). The choice is remembered per
session (`storedGroupBy`) and dropped with it.

**By branch** (`branchGroupsOf`) draws one group per branch, one per pull
request series (`store/slices/pr-series`), and **No branch**.

- A group whose pull requests are all merged or closed, or whose branch is
  gone, with no live run, folds under one **Finished** row.
- Inside a group live runs come first; finished runs fold into **N finished**.
- A run on several branches stands in each group, keyed by group and run, with
  an **Also on** chip that reveals it in its next group.

The Branch page draws the runs of the same group on its own tab
([branch-work.md](../navigation/branch-work.md#runs)).

### Artifacts by branch

Artifacts group with `branchKeyedGroupsOf` (`branchGroupsOf.ts`).

- An artifact finds its branches from `ArtifactProvenance.mountIds`
  (`useArtifactMountIds`), else the agent, else the run
  (`artifactBranchesOf`). `groupArtifactRowsByBranch` runs after
  `filterArtifactRows`, keeps the trash apart and leaves the state groups
  untouched.
- A replicated row has one key per group (`artifactBranchRowKeyOf`).

## Starting a run

**New** in the head and the `session.startRun` verb (⌘K, the sidebar row) open the
field (`StartRun`, see [Start a run](../features/start.md#start-a-run)) on the
Runs place through `openStartRun`; a started run closes it and the place then
opens that run. A session with no run shows the field alone.

`startRoutedRun` (`features/session/startRun/`) goes one of two ways:

- **Start a run** always routes to the `lead` shape (`runRouteOf`) and goes to
  `spawnAgent` as the Lead (`kindOverride` `auto`). An `@` is plain words.
- `changeRunRoute` starts a second Lead run from a finished one.

The route (`RunRoute`) rides in the run's rules snapshot as `rules.route`,
parsed by `parseWorkflowRules`. A run with no rules snapshot keeps its route in the
settings key `runs.routes.<sessionId>`, written compare and swap (`writeRunRoute`),
so two windows starting at once both keep theirs. The route also keeps the ask, so
a second run can start from it.

A route saved with a `role` still reads: `parseRunRoute` opens it as a Lead route, and the
role is never written again. An agent row
of a role kind opens its agent page with the helper composer. Nothing is migrated
(`runRoutesSetting.sqlite.test.ts`).

The router never adopts a workflow. Only a taken one counts;
`suggestedWorkflowOf` only offers the best match in a row under the goal
(`WorkflowSuggestion`). The `runs.defaultShape.*` keys are never read
([../versioning.md](../versioning.md#retired-state)).

### Switching a held run

`switchHeldRun` (the hold card's switch action, `useHoldActions`) calls
`changeRunRoute` to start the held run again as a workflow.

- The same workflow changes nothing. A step still going refuses the change.
- Else it calls `startRoutedRun` with the findings of the first run
  (`runFindingsOf`) and its guidance.
- The first run is then closed, so two runs never edit one branch. If it can't
  be closed, the new run keeps going and the failure offers a retry that ends
  only the old run (`OldRunLeftError`).
