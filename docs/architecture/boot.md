# Boot path

> **Read this when** you change what happens between launch and the first idle
> moment. **Not for** the migration runner boot calls first
> ([migrations.md](migrations.md)) or a launch trap ([traps.md](../traps.md)).
> The other pages are listed in [architecture.md](../architecture.md).

## Two rules

- **No command on the boot path blocks the UI thread.** Every Tauri command
  the boot sequence reaches that touches the database, the file system, a lock
  or a subprocess is async where it is declared
  ([ADR 002](../adr/002-boot-path-leaves-the-ui-thread.md),
  [commands.md](commands.md)).
- **The boot path starts no provider process, and `ready` says nothing about
  providers.** Providers start as `unknown` and are detected after boot,
  through one refresh entry point
  ([ADR 003](../adr/003-provider-detection-leaves-the-boot-path.md)).

## Launch order

`hydrate` (`store/slices/boot/hydrate.ts`) awaits six steps in a row
(`BOOT_BUDGETS.awaitedStepsBeforeHydrated`), and the app shows after three
(`BOOT_BUDGETS.awaitedStepsBeforeShell`).

1. Migrations. `runDbMigrations` (`shared/lib/dbBoot.ts`) also purges the step
   agents a deleted workflow left behind, with their slot questions, and seeds
   missing built-in workflows.
2. One group that runs together: the boot settings with the onboarding and the
   four settings hydrations, provider credentials, workspaces with their
   projects, the integration keys, staged file version recovery, the ghost
   reconcile and the QA preview.
3. The workspace and session restore.
4. `ready`.

The ghost reconcile reads `turn_list_live` once. That set and the projects
reach `setCurrentWorkspace` as `LaunchReads`, so the first workspace load reads
neither again. A failed member names its phase in `bootFailedPhase` on the
launch error screen.

## Shell before data

Every open shows the workspace before its data, the launch open and a pick in
the launcher or the switcher alike.

`openLaunchWorkspace` (`store/slices/boot/openLaunchWorkspace.ts`) opens the
launch workspace, whether the reload intent, the saved layout, the window hash
or the last workspace picked it. It commits the shell first (`showLaunchShell`:
that workspace id, `boardReady` false, `isShellReady` true), so `App` mounts
with skeletons.

`setCurrentWorkspace` (`store/slices/workspaces/setCurrentWorkspace.ts`) then
loads in priority order. The id is passed down, never read back after an await.

1. A pick of another workspace commits that id with the cleared state and
   `boardReady` false before any read, so the workspace screen shows at once
   with the Board skeletons. The projects the store holds stay on screen; the
   detail read refreshes them (from `LaunchReads` on launch).
2. The board read: sessions, the live run reconcile, the agents and the facts
   that place a card in its lane (`loadBoardSnapshot`). One set commits rows
   and cards with `boardReady`.
3. The detail read after that set: integrations, worktrees, linked issues,
   mount history, the per-session mount repair and agent reconcile
   (`loadWorkspaceDetail`). `workspaceDetailPatchOf` compares the state with
   the one right after the board set and patches only what is unchanged: an
   agent row, a session's folders, a project or a linked task written in
   between is kept (linked tasks merge with the saved ones).

- **A switch during the load** claims the latest (`switchEpoch`): a late board
  or detail read of the older workspace is dropped. On launch the last session
  is not restored, and neither is it when you opened a session or a page
  between the board set and the end of the load (`boardPaintNav`); if the switch fails, its error stays in
  `workspaceSwitchError` and the launch shell is put back.
- **A board read that fails after a pick** keeps the workspace screen on its
  skeletons and sets `workspaceSwitchError`; the rail shows the error with
  Retry, which opens the same workspace again.
- **A detail read that fails** keeps the board and sets `workspaceDetailError`
  for that workspace; the rail shows it with Retry, which runs only the detail
  read again (`setCurrentWorkspace` with `isDetailRetry`). A switch before it
  answers drops the late answer.
- **A launch load that fails or does not commit** puts the shell back (id
  null, `isShellReady` false), and `openWorkspaceOrFail` throws to the launch
  error screen.

Each window runs its own chain. `isShellReady` is reset when `hydrate` starts
and set again on `ready`, so a launch with no workspace shows the launcher.
`hydrated` still means the launch is done: the layout save, the onboarding
decision, the artifact mirror and the port signal wait for it.

## What launch loads of the agents

`loadLaunchAgents` (`store/slices/workspaces/loadLaunchAgents.ts`) reads a
light row per agent (`listAgentSummariesForSessions` in
`packages/db/src/queries/agent-summary.ts`): the plain columns, with no summary
text and no JSON column (domains, thread ids, routing).

- A session with live work (an agent pending, running, blocked or stopped by
  the restart, per `needsFullAgentRows`) gets full rows at launch.
- Every other session is marked in `lightAgentSessions` and carries only the
  summary text of its newest unread agent, for the sidebar label
  (`BOOT_BUDGETS.summaryTextsPerUnopenedSessionAtLaunch`).

Opening the session replaces the light rows (`openSessionAgents`); a turn, a
workflow advance and an orchestration step load them first
(`ensureFullAgents`). The stage, the "needs you" reasons and the unread label
read only light fields, so they do not change on open.

## After the first workspace paint, one at a time

All database work in the background shares the one connection with the open,
so none starts before a workspace has loaded. `firstWorkspacePaint`
(`store/slices/boot/firstWorkspacePaint.ts`) closes when `hydrate` starts and
opens when `setCurrentWorkspace` has committed a workspace (or failed, was
refused, or went back to the launcher). A launch that stays on the launcher
opens it at the first idle slot after ready, unless a workspace is opening by
then (`switchingToWorkspaceId`), in which case that open opens it.

`runEachOnIdle` then runs one task per idle slot (`waitForIdle`) and awaits
each before the next: ended work, orphan worktrees, provider limits and their
probe, the audit retry drain, stale browser tabs, `runDbHygiene` (retention
pruning and orphan attachments), the export of older runs as notes
(`exportOlderRuns`, then the drop of the exported rows), then the search
backfill. The export never runs before the first workspace paint, so it never
blocks the launch reads. Hygiene deletes in
batches so it never holds the connection for long: unused handoff prompts go
`HANDOFF_PROMPT_BATCH_ROWS` at a time, picked with one list read of
`agent_handoffs` instead of one scan per prompt. A hygiene failure is a warning
notification, never the launch error screen. The first pull request sweep
(`sweepRequests({ isCurrentFirst: true })` from `useGithubPolling`) refreshes
the open session at once and the others on idle.

## Tests

- `bootBudgets.test.ts` holds the store commits before idle work starts.
- `openWorkspaceFirstPaint.test.ts` holds the paint before the data, the
  dropped late read, the failure with Retry, and a held tidy that does not
  stop the open.
- `store.sqlite-light-agents.test.ts` holds the light fields equal before and
  after a session opens.
