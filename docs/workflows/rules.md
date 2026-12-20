# Workflow rules

> **Read this when** you change the Every run tab, the run defaults a new run
> copies, standing guidance, run and session limits, or how steps pick a
> provider. **Not for** the provider order and limits themselves
> ([../providers.md](../providers.md)) or how the Lead routes its helpers
> ([../auto.md](../auto.md#providers)).

Rules are the workspace defaults every new run starts from. A run copies them
when it is attached (`session_workflows.rules_snapshot`, written by
`attachWorkflowToSession`), so a later change never touches a run that already
started, even after a restart. The workspace rules are one JSON column,
`workspaces.workflow_rules`; `null` means the defaults. Runs attached from
elsewhere (palette, chat, suggestions) copy the rules with the autonomy their
caller asked for.

## The rules for every run

The rules live in the **Rules** tab of the Workspace page, one section per
group (**Initiative**, **Spending**, **Guidance**, **About you**). Settings has no
Runs page: every link to the run defaults (`openRunDefaults`, a search hit, the
section id `general` or `workflow_orchestrator`) opens Rules, Initiative on the
Workspace page (`workspaceAddressOf`), with the searched row in view
(`SettingRowFocusContext`). `⌘K` finds that section by its earlier names too (Runs, Run
defaults, Rules, Workflow rules, Start as, Every run; `WORKSPACE_SEARCH_PLACES`).
Lead and workflows finds the **Workflows** tab. The all-pages Restore defaults
and Copy from on the Rules tab still carry the run defaults and list them as
Every run.

Each section is a band (`RulesSectionBody`): `LevelBand`, `SpendBand` and
`GuidanceBand` from `WorkflowRulesPanel/`, and last and closed **Advanced** with
**Parallel agents** (`RunsAdvancedBand`). **Older plan runs**
(`OlderPlanRunsBand`, only while `useHasPlanRuns`) sits at the bottom of the
Models tab. Advanced says **Parallel agents on** beside its title while the
switch is on. A failed save keeps the old value and shows the error under its
row.

### Initiative

**New runs** (`DefaultLevelSetting`, `useStopsLevel`) offers the five levels of
initiative ([auto/permissions.md](../auto/permissions.md)), one level for
workflows and the Lead. The menu also holds the upgrade note.

1. A pick runs `changeStopsLevel`. It is one write of the workspace
   `auto.level` for the named workspace, through `changeAutoLevel`.
2. If the write fails, nothing changes and the error shows.
3. The chip keeps the old level until the write lands. A second pick waits for
   the first.

`useStopsLevel` reads that one key, an unsaved key as the Lead default (3).
Workflows and the Lead read the same value. A run keeps the copy of its rules
it started with. m266 removed the old `WorkflowRules.autonomy` copy from the
workspace and kept the Lead's value. The key reaches other windows on the
data-changed bus (`announceWorkspaceChange`, `listenSettingChanges`).
`auto.permissions` is not touched.

## Limits

Each run can have a limit in dollars and a choice of **Pause runs** or **Warn
only** at it, in the same editor as the session's (`SpendLimitFields`).

- The run limit starts at the **Limit** of Every run. A workspace that never saved
  rules reads $5 (`DEFAULT_RUN_LIMIT_USD`), shown in the field too; saved rules with
  a blank amount are No limit (`runLimitOf`). You change it on the run or in Start a run.
- The orchestrator decides how many steps to plan based on the goal.
- **Limit** on Every run (`DefaultLimitSetting`) applies on Enter or when the
  field loses focus (`useLimitAmountDraft` in `shared/hooks`).
- One limit covers every run, the Lead included: Start a run, `moveToAuto` and
  the Auto runtime all read it.
- A value left under `auto.treeLimitUsd` is folded in once at boot
  (`foldAutoLimitsAtBoot`, `foldAutoLimitIntoRunDefaults`). The smaller stays
  and the key is cleared once the Limit is saved; a failed save keeps both and
  reports the error.
- Every limit field is a text field with a decimal keypad, so `2.50` or `2,50`
  goes through and Enter is never stopped by a browser step rule.
  `parseSpendLimit` in `features/budget/` is the one rule for an
  amount.

A session has its own limit, from the spend popover or an agent page's
**Limit** chip.

- **Pause runs** (the default): every workflow of the session stops at the
  limit, and its strip says `Paused at the $10.00 limit for this session.`
  with **Raise limit**, which opens the spend popover on the editor.
- **Warn only**: nothing stops; one notification says the session passed its
  limit.
- A run that pauses at its own limit says `Paused at the $3.00 limit for this
run.` and notifies "Run is over its limit"
  (`budgetBlock.ts`).
- Single agents are never stopped by it.

## Guidance

The rules carry a markdown text every new run starts with. An empty text adds
nothing.

- A custom or preset run adds it to the brief of the roles in the run's copy of
  the rules, Implementer and Docs by default. The tester or the reviewer get it
  only when you pick them.
- A run started with its own guidance snapshots that text instead.
- A lone agent gets a **Guidance** section ahead of its ask. An Auto agent
  keeps it in the `run.guidance` workspace value and sends it to every child
  ([../auto.md](../auto.md)).

Steps whose role got it show a **Guidance** tag. **Polish** uses `polishWorkflowGuidance` in `packages/core`: one rule per
line, the input's language, every rule kept and none added. The band
(`RulesGuidanceBand`) names who gets the text (`guidanceRoleNames`,
`guidanceLeftOutText`) and which roles never read the profile's working rules
(from `PROFILE_ACCESS`).

## Provider priority for steps

Workflow and orchestrated steps start on the same candidates as the Lead's
helpers: `buildCandidates` in `packages/core/src/providers/candidates/`, with
scope `step` (no writer guard). The run's copy of `spreadByHeadroom` picks the
rule:

- **By order** (off, the default, `DEFAULT_WORKFLOW_RULES.spreadByHeadroom` is
  `false`): your provider order wins, and a provider at 80% of a limit or more
  is skipped. A run with no copy is By order.
- **By load** (on): the provider with the most room left wins.

No page has this switch any more: the Models page orders the providers and
nothing else ([../providers.md](../providers.md#defaults-and-weights)). A value
already stored is still read. The Lead's helpers read the workspace rule, not a
run copy.
