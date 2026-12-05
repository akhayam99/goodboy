# Runs and the run switcher

> **Read this when** you change how the Runs tab lands, the run switcher in the
> title, the list of runs it holds, or how a run is started from a session.
> **Not for** the page a run opens ([run-pages.md](run-pages.md)) or the Branch
> page itself ([../navigation/branch-page.md](../navigation/branch-page.md)).

There is no list page. The Runs tab, ⌘⌥A, a saved Runs address and every
`lensPlace` call for `workflows` open the newest Lead of the session
(`latestRunOf`, from `autoRootsOf`), else the newest run that is not archived.
`lensPlace` resolves it when the place is built, so a press lands once and never
shows a list in between. A place saved before this (Runs with no run open) is
resolved the same way when it is restored (`withLatestRun` in `restoreLocation`).
When the agents of the session were not loaded yet, or the place came from a call
that names no run, `RunsLanding` waits on the agents and replaces the entry with
the newest run, so Back never returns to an empty Runs page. It never acts while
the page is hidden under an agent or a run page (`isShown`).

A session with no run shows the **Start a run** field alone, on the same place.
With runs, **New** in the head opens the field there (`runs.start` in
`focus.returnRows`, written by `openStartRun` and cleared once the run starts).
Going up from a Lead, an agent or a run lands on the Overview; the Runs crumb is
gone, so a page is never two levels under it.

## The switcher

The session title and the run title sit in one row on the Lead page
([../auto/lead-page.md](../auto/lead-page.md)). When the session has two runs or
more (`sessionRunCountsOf`), a chevron after the run title opens **Runs**
(`LeadRunMenu`): every run that is not archived, newest first, with its state
dot and word (`SessionRun.dot`, `stateWord`, both from `runRowFactsOf`). A pick
opens the run (`openSessionRun`): a Lead or agent on its page, a workflow run on
its run page. The row of the open Lead is current. Archived runs stay out; the
timeline keeps them and the run page restores them.

The rows come from `sessionRunsOf`: preset runs, orchestrated runs, Auto
conversations and the agents you started by hand. Older engine runs stay there
until their export.

## Which branches a row names

A run has one branch, written when it starts. `agents.branch` and
`agents.project_id` (m249) are copied from the mount at insert, with `mount_id`
(`insertAgent`, and the first turn of a step through `recordAgentStatus`, which
never overwrites them). `startRoutedRun` takes the mount the Branch chip
names (`startRunMountIdOf`), `spawnAgent` falls back to the only writable mount
of the session, `createSession` names the project's mount, and a Lead's tree
takes `primaryMountId` from the Lead's own mount (`primaryMountIdOf`).
`prepareTurn` aims every agent at its own mount, not the active one.

`workBranchesOf` (`features/session`) reads the head agent of a row: the
branch it recorded, found again through its project and branch name on the
session's mounts, so a mount that switched branch or left the session does not
move the run. Only the head counts, so a Lead whose child works on another
branch still sits on one. A row whose head recorded no branch falls back to
its agents' mounts (`Agent.mountId`), the mount a step inherits from the step
before (`inheritedMountIdOf`, shared with `selectRunStepMountId`) and the Auto
tree (`placedAgentsOf`: the Lead takes the tree's `primaryMountId`, a child its
delegation target; the Overview board reads it too). Rows from before m249 that
named no mount stay under **No branch**: nothing guesses a branch from the only
mount. A read only agent counts.

A detached mount, a removed worktree or a branch the mount left moves the
branch to `SessionRun.goneBranches` (its mount id is `gone:<project>:<branch>`
when no mount holds the name), so the run keeps its group.
`SessionRun.branches` carries the attached result, which the row chips read.
The groups, the count behind the switch and the **Also on** chip read both
lists (`runBranchMembershipOf`), so a removed branch keeps its group even when
the run also works on an attached one.

## Grouping

The Branch page Runs tab, Questions and Artifacts group by branch or by state. The
choice is remembered per session across reloads (`storedGroupBy` under
`goodboy:session-grouping:v1:<sessionId>`, dropped with the session).
`selectGroupBy` serves all three.

**By branch** (`branchGroupsOf`) draws one group per branch, one per pull
request series (`store/slices/pr-series`), and **No branch**.

- A group whose pull requests are all merged or closed, or whose branch is
  gone, with no live run, folds under one **Finished** row.
- Inside a group live runs come first; finished runs fold into **N finished**.
- A run on several branches stands in each group, keyed by group and run, with
  an **Also on** chip that reveals it in its next group.

### The Branch page Runs tab

The Branch page draws the runs of the same group as one flat list on its **Runs**
tab (`BranchWorkRuns`, see [branch-work.md](../navigation/branch-work.md#work)),
and the tab counts what the group header counts (`branchGroupShownCountOf`).
Its rows hold the state dot, title, state word, verb and age (`BranchWorkRunRow`). Finished and archived runs fold apart
(`branchGroupRunsOf`, the one split behind the fold labels, `counts.finished`
and the shown count), so an archived run is still listed there and can be
restored.

- A run that waits shows its reason as the row's verb (`branchRunNeedOf`):
  **Answer** for an open question of that run (the asker or one of its agents),
  whose text is a second line under the title, else the run's own verb
  (**Continue** or **Start**), else **Review**.
- The list draws from the runs alone, with no wait on questions or artifacts.
- The tab loads the open questions when the store has none.
- Back returns to the tab and the row you left (`Focus.runGroup` on the history
  entry, also for a question opened with **Answer**). **Open branch** on a group
  lands on that tab (`openBranchWorkTab`).

### Questions and artifacts by branch

Questions and Artifacts group by the same function (`branchKeyedGroupsOf` in
`branchGroupsOf.ts`) and switch (`useGroupBy`, `GroupBySwitch`). Nothing opens
them on a given branch group any more; the Runs tab of the Branch page is the
way in from a branch.

- A question finds its branches through its asker and the asker's
  descendants, else its run (`questionBranchesOf`). `questionBranchGroupsOf`
  draws the one question model in every group, so a change moves everywhere.
- An artifact finds its branches from `ArtifactProvenance.mountIds`
  (`useArtifactMountIds`), else the agent, else the run
  (`artifactBranchesOf`). `groupArtifactRowsByBranch` runs after
  `filterArtifactRows`, keeps the trash apart and leaves the state groups
  untouched.
- A replicated row has one key per group (`artifactBranchRowKeyOf`,
  `questionBranchRowKeyOf`). The open question is marked only in its first
  group.
- The Runs tab of the Branch page draws no question or artifact group.

## Starting a run

**New** in the head and the `session.startRun` verb (⌘K, the sidebar row) open the
field (`StartRun`, see [Start a run](../features/start.md#start-a-run)) on the
Runs place through `openStartRun`; a started run closes it and the place then
opens that run. A session with no run shows the field alone.

`startRoutedRun` (`features/session/startRun/`) goes one of two ways:

- **Start a run** always routes to the `lead` shape (`runRouteOf`). One agent
  goes to `spawnAgent`: the Lead or, for a role named with `@`, that role
  (`kindOverride`).
- The `plan` shape is reached only when `changeRunRoute` restarts an older run
  as a plan (`olderPlanRouteOf`). It creates an `origin: 'orchestrated'`
  workflow with no steps and attaches it with `executionMode: 'dynamic'`
  ([orchestrator.md](orchestrator.md#plan-from-a-preset)).

The route (`RunRoute`) rides in the run's rules snapshot as `rules.route`,
parsed by `parseWorkflowRules`. One agent keeps its route in the settings key
`runs.routes.<sessionId>`, written compare and swap (`writeRunRoute`), so two
windows starting at once both keep theirs. The route also keeps the ask, so a
second run can start from it.

The router never adopts a workflow. A typed `~name` or the Workflow pill picks
one; `suggestedWorkflowOf` only names the best match on the pill
(`StartWorkflowPill`). The `runs.defaultShape.*` keys are never read
([../versioning.md](../versioning.md#retired-state)).

### The run kind chip

`RunKindChip` (`features/session/components/RunRoute/`) shows the stored route
as the first chip of the settings line and on an agent's page
(`runKindOfRoute`). Its popover holds the why, the count of
`rules.planChanges`, the closeness and the other kinds (`runKindChoicesOf`). A
pick calls `changeRunRoute`.

The popover follows the run (`runKindPhaseOf`): read only while a step runs or
the orchestrator decides, **Restart as** once the run stopped, failed or
blocked, **Start a new run as** once it finished.

- Follow or Adapt, and a new preset before the first step, only rewrite
  `rules.route` and the run's `processText`.
- A change after work started refuses while a step is going, else calls
  `startRoutedRun` with the findings (`runFindingsOf`).
- On a stopped run the first run is then closed (`closeWorkflowRun`), so two
  runs never edit one branch. On a finished run, or an agent that finished,
  nothing is written to the first (`route.changedTo` is only parsed, for older
  runs).

### Writing a run's rules

Every rules write (route, plan changes, the preset answer, autonomy) goes
through `updateWorkflowRunRules`. It keeps one queue per run in this window and
a compare and swap on the stored `rules_snapshot` text
(`replaceWorkflowRunRulesIfUnchanged`). When another window saved first, it
re-reads and re-applies the patch, so no write drops another.

## Opening a run

A pick in the switcher opens [its run page](run-pages.md); the session rail stays on the
session and the run's agents are lines in its chat. A saved `orchestrated` lens opens
Runs (`foldedLensOf`). Esc and Back go up to the Overview (`leaveRunLevel`, `upTo`).
