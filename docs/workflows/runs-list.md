# Runs and the run switcher

> **Read this when** you change how the Runs tab lands, the run switcher in the
> title, the list of runs it holds, or how a run is started from a session.
> **Not for** the Branch
> page itself ([../navigation/branch-page.md](../navigation/branch-page.md)).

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
Going up from a Lead, an agent or a run lands on the Overview; the Runs crumb is
gone, so a page is never two levels under it.

## The switcher

The session title and the run title sit in one row on the Lead page
([../auto/lead-page.md](../auto/lead-page.md)). When the session has two runs or
more (`sessionRunCountsOf`), a chevron after the run title opens **Runs**
(`LeadRunMenu`): every run that is not archived, newest first, with its state
dot and word (`SessionRun.dot`, `stateWord`). A pick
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
takes `primaryMountId` from the Lead's own mount (`primaryMountIdOf`), a
routing default only.
`prepareTurn` aims every agent at its own mount, not the active one.

`workBranchesOf` (`features/session`) lists every branch a row's agents worked
on. The head agent's recorded branch comes first, found again through its
project and branch name on the session's mounts, so a mount that switched
branch or left the session does not move the run. The other agents follow in
the order they first used a branch: their mounts (`Agent.mountId`), the mount
a step inherits from the step before (`inheritedMountIdOf`, shared with
`selectRunStepMountId`), the worktrees their turns touched, and the targets of
their delegations in any generation (`workedMountIdsOf` and `placedAgentsOf`,
which the Overview board reads too). A mount that is detached or no longer in the
session is read as the mount that holds the same project and branch now
(`currentMountIdOf`, `branchHolderOf`). A delegation counts for the project and
branch its target names, so a folder that switched branch since does not take
the run along. A touched mount whose row is gone gets its project and branch
from the delegation target that names it. Any agent that recorded a branch and project, a child
included, resolves that place first: the live mount that holds that name, else
a gone branch, listed once per run. A mount that now holds another branch does
not replace it. Only an agent with no recorded branch uses its mount. A Lead that started from one branch chip and has a
child on another shows both. `primaryMountId` is a routing default for new
children: no display reads it, so a Lead with no folder of its own shows only
the branches its children used. Rows from before m249 that named no mount stay
under **No branch**: nothing guesses a branch from the only mount. A read only
agent counts.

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

- A question finds its branches through its asker's own branch, else the
  asker's descendants, else its run (`questionBranchesOf`). `questionBranchGroupsOf`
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

- **Start a run** always routes to the `lead` shape (`runRouteOf`) and goes to
  `spawnAgent` as the Lead (`kindOverride` `auto`). An `@` is plain words.
- `changeRunRoute` starts a second Lead run from a finished one; no route
  makes a plan run any more.

The route (`RunRoute`) rides in the run's rules snapshot as `rules.route`,
parsed by `parseWorkflowRules`. A run with no rules snapshot keeps its route in the
settings key `runs.routes.<sessionId>`, written compare and swap (`writeRunRoute`),
so two windows starting at once both keep theirs. The route also keeps the ask, so
a second run can start from it.

A route saved with a `role` by an older release still reads: `parseRunRoute` opens it as
a Lead route and the role is never written again. The reader (`parseRunRoute`)
is removed in 0.54.0, two minors on (`docs/versioning.md`). An agent row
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

## Opening a run

A pick in the switcher opens its run; the session rail stays on the
session and the run's agents are lines in its chat. Esc and Back go up to the Overview.
