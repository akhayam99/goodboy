# Workflow rules

> **Read this when** you change the run defaults a new run
> copies, the instructions every agent gets, run and session limits, or how steps pick a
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

The rules live in the **Rules** tab of the Workspace page, in **Initiative**,
**Instructions** and **About you**. Settings has no
Runs page: every link to the run defaults (`openRunDefaults`, a search hit, the
section id `general` or `workflow_orchestrator`) opens Rules, Initiative on the
Workspace page (`workspaceAddressOf`), with the searched row in view
(`SettingRowFocusContext`). `⌘K` finds that section by its earlier names too (Runs, Run
defaults, Rules, Workflow rules, Start as, Every run; `WORKSPACE_SEARCH_PLACES`).
Lead and workflows finds the **Workflows** tab. Copy settings
and Put every rule back, in the menu of the page, still carry the run defaults and
list them as Every run.

Each section holds its bands (`RulesSectionBody`): `AskingBand`, `SpendBand` and
`InstructionsBand` from `WorkflowRulesPanel/`. **Older plan runs**
(`OlderPlanRunsBand`, only while `useHasPlanRuns`) sits at the bottom of the
Models tab. A failed save keeps the old value and shows the error under its
row.

Three stored values have no control, because a new run ignores them: a Lead
always pauses at its limit (`spendLimitMode`), hands the guidance to every child
(`guidanceRoles`) and never fans out a child (`parallelAgents`,
`completeResolvedAgent`). They stay readable: a run started before keeps its own
copy, and `scoutTree` still reads `parallelAgents` for one.

### Initiative

**Runs with a Lead** (`DefaultLevelSetting`, `useStopsLevel`) offers the five levels of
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
data-changed bus (`announceWorkspaceChange`, `listenSettingChanges`), and so do
the overrides and the profile of a workspace. `saveWorkspaceInstructions` reads
both again before it writes, and answers `changed` instead of writing over a
text this window never showed.
`auto.permissions` is not touched.

## Limits

Each run can have a limit in dollars, and pauses at it. **Pause runs** or **Warn
only** is a choice of the session's limit (`SpendLimitFields`).

- The run limit starts at the **Limit for each run** of the workspace. A workspace that never saved
  rules reads $5 (`DEFAULT_RUN_LIMIT_USD`), shown in the field too; saved rules with
  a blank amount are No limit (`runLimitOf`). You change it on the run or in Start a run.
- The orchestrator decides how many steps to plan based on the goal.
- **Limit for each run** (`DefaultLimitSetting`) applies on Enter or when the
  field loses focus (`useLimitAmountDraft` in `shared/hooks`).
- One limit covers every run, the Lead included: Start a run, `moveToAuto` and
  the Auto runtime all read it.
- A value left under `auto.treeLimitUsd` is folded in once at boot
  (`foldAutoLimitsAtBoot`, `foldAutoLimitIntoRunDefaults`). The smaller stays
  and the key is cleared once the Limit is saved; a failed save keeps both and
  reports the error.
- Every limit field is a text field with a decimal keypad, so `2.50` or `2,50`
  goes through and Enter is never stopped by a browser step rule.
  `parseSpendLimit` in `shared/utils/spendLimit/` is the one rule for an
  amount. A point or a comma can start the cents, and both can group thousands
  when only one reading is left (`1,000.50`, `1.000.000`). `1,000` and `1.000`
  read two ways, so they are refused and the field says both amounts
  (`spendLimitDoubtOf`).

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

The rules carry a markdown text every new run starts with, called **Instructions** on
the page. An empty text adds nothing.

- It is one text with two old homes: `standingGuidance` of the rules and `workingRules`
  of the profile. `workspaceInstructionsOf` joins them for every reader, and keeps the longer one
  when it holds the other whole (`holdsWholeText`). Nothing else is dropped. The first save
  (`saveWorkspaceInstructions`) writes the whole text to `standingGuidance`, adds the old
  `workingRules` to every open run that holds a text (`addRulesToOpenRuns`), then clears
  them; when a later write fails the first is put back, so both stay. Copy settings and
  the way back to the defaults go through `writeWorkspaceSettings`, one transaction
- An agent gets the text once (`turnProfileOf`): a run carries it as its guidance, and an
  agent outside a run reads it with the profile, for the roles that read working rules
  (`PROFILE_ACCESS`). A workspace chat gets it in `buildChatSystemPrompt`
- `spawnAgent` gives the text to a Lead started without any (a mail, Start new Lead),
  and `moveToAuto` to one that takes over an agent. An empty entry means the person
  cleared it for that run, and nothing is added. A Lead with no entry reads it live

- A run started before the Lead ran every start keeps the roles of its own copy
  of the rules (`guidanceRoles`).
- A run started with its own guidance snapshots that text instead.
- A lone agent gets a **Guidance** section ahead of its ask. An Auto agent
  keeps it in the `run.guidance` workspace value and sends it to every child
  ([../auto.md](../auto.md)).

Steps whose role got it show a **Guidance** tag. **Polish** uses `polishWorkflowGuidance` in `packages/core`: one rule per
line, the input's language, every rule kept and none added.

## Provider priority for steps

Workflow and orchestrated steps start on the same candidates as the Lead's
helpers: `buildCandidates` in `packages/core/src/providers/candidates/`, with
scope `step` (no writer guard). The rule is always by order: your provider
order wins, and a provider is skipped only when its real reading (not an
estimate) is 80% of a limit or more (`bestCandidate`).

`spreadByHeadroom` is retired: nothing reads it, `WorkflowRules` no longer has
the field, and a stored `"spreadByHeadroom"` key is ignored on read and dropped
on the next write. The Rust settings and the migrations keep writing the key, so
no migration was needed. The Models page orders the providers and nothing else
([../providers.md](../providers.md#defaults-and-weights)).
