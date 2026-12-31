# Traps in launch and loading

> **Read this when** you change what the app reads at launch, the board's
> first paint, the boot order, or a drawer that loads its code on first
> open. **Not for** the boot path itself
> ([../architecture.md](../architecture.md) → Boot path) or bundle budgets
> ([../ratchets.md](../ratchets.md)).

## The first paint

### Three frames paint the same chrome

The native window, the `index.html` shell and React paint before the splash, all with the same chrome. `backgroundColor` in `tauri.conf.json` is the dark chrome (`#0d0e10`), and the shell restates the `styles.css` chrome as a literal since the stylesheet is not loaded yet; `boot-shell-paints-the-chrome.test.ts` fails until `index.html` follows a token change. The window starts hidden and `useRevealWindow` shows it after first paint; showing it in Rust setup makes light users see dark first.

### The setup wizard decides once per window

`AppOverlayRouter` mounts the wizard in two layouts, and the first session swaps layout right after Start, so a new host could read the saved state before the `done` write and reopen setup. `useOnboardingWizard` records the first open or close in `WIZARD_WINDOW_DECISION` (`OnboardingWizard/wizardWindowDecision.ts`); after that, only an explicit open event opens it. The hook test "keeps a second host closed" pins it.

Both branches of `App.tsx` wrap the `layers` fragment in the same providers, in the same order, so creating the first workspace keeps the open wizard mounted on its step. A provider added to only one branch remounts it, and the wizard closes after Create workspace; the onboarding navigation rows fail.

## Reads at launch

### The launch reads once and hands the answers down

The order and `LaunchReads` are in [architecture.md](../architecture.md) → Boot path, and `bootBudgets.test.ts` holds each read at 1. Pass `launch` to `setCurrentWorkspace` only from the launch chain: a later switch reusing it cancels or keeps runs on a stale live set. Inside the group's `Promise.all`, `launchOrder.test.ts` pins two orders, with the restart restore and the error screen:

1. The ghost reconcile finishes before `setCurrentWorkspace` reads the agents.
2. `runDbMigrations` (which also purges step agents of deleted workflows) finishes before any member starts.

A new step that reads agents or projects goes after the group. One that writes what the workspace load reads goes into `runDbMigrations` or the group, never after ready. Prune-only hygiene goes to `runEachOnIdle` after ready.

### The background gate also opens on the launcher

`firstWorkspacePaint` opens when a workspace has painted, and also at the first idle slot after ready when no workspace is opening ([architecture/boot.md](../architecture/boot.md) → After the first workspace paint). So a background task can hold the connection when you pick a workspace from the launcher: keep each task in short batches, as hygiene does, so the open waits at most one batch. A path that ends a load without a paint (a refused switch, the launcher) opens the gate too, or the tasks never run.

### No query runs before the migrations of this build

`App` starts its subscriptions (the resolve drain, the Auto runtime, the polls) in the render that calls `hydrate`, before migrations finish. Without the schema gate ([architecture.md](../architecture.md) → Database migrations) the first launch after an update reads the old schema, crash capture saves the "no such table" or "no such column" rejection, and the next launch says "The app hit an error last time".

Only the migration runner and its version probe use `migrationDatabase`, which never waits; elsewhere it can see the old schema, and `tauriDatabase` inside the migration path never returns. The gate covers window SQL only, not a Rust command that reads a table. Tests and the mock entry run with the gate open; a gate test closes and reopens it in `afterEach` (`dbBoot.test.ts`).

### A board fact read after the first paint moves cards

`stageInfoOf` reads only memory, so a fact loaded on session open is empty at launch and the session jumps lanes when opened. `loadWorkspaceFacts` reads every session's open questions, Not now and Auto trees inside `loadBoardSnapshot` (`setCurrentWorkspace.ts`), in the same `set` as `boardReady`. A new `stageInfoOf` input is read there too, in one query for all sessions (like `listOpenQuestionsForSessions`), and counted in `loadWorkspaceFacts.sqlite.test.ts`. Resolve threads, Slack drafts and artifacts still load on open.

Only `listAutoTreesToRecover` sessions get an Auto view at load, because `autoWaitRootsOf` never waits on a resting tree. A board input that needs a resting tree's view is read there too.

### A session you did not open holds light agent rows

At launch a session without live work holds light rows in `sessionPhaseRuns` ([architecture.md](../architecture.md) → Boot path): no `outputSummary` (but the newest unread), no `domains`, no `sourceThreadIds`, no routing fields. The `Agent` type keeps them optional, so the compiler cannot tell the rows apart.

Code that may read a heavy field of an unopened session (a turn, a workflow advance, an orchestration step, any background engine) awaits `ensureFullAgents` first, as `sendTurn` and `maybeAutoAdvanceWorkflow` do. A new shell input that needs a heavy field is added to the light row and to `agent-summary.test.ts` instead.

## Code loaded on first open

### Some drawers load on first open

Many drawers, panels, forms and lenses load their code on first open so the first load stays under `bundle-budget.json`: the session surface (`KeepAliveWorkSurface`) and the new session page (`SessionDraftPane`) from `MainRegion`, each behind its own `Suspense` with a `PlaceSkeleton`, and warmed in the first idle slot by `onIdle`, which `MainRegion` cancels when it unmounts, the `Lazy*` drawers (`LazyTerminalDrawer` and the like, one status line while loading), the drawers registered with `lazyNamed` inside a `Suspense`, panels such as `WritePanel`, `PublishPanel` and `ReportStudio` (`SkeletonRows` while loading), the Context, Activity, Files, Questions and tracker lenses from `SessionLensPane` (a lens skeleton), and the reference chips of an answer from `MarkdownReferenceProvider` (the plain label while loading). The pull request dock (`pullRequestDrawerRegistration`), the comment drawer of a run (`ReviewCommentDrawerHost`) and the workspace Ask (`askDrawerRegistration`) load the same way, and so do the call chip window (`main.tsx`), its bridge in the main window (`AwayAlertsBridge`, nothing shown while loading) and the companion projections (`startCompanionBridge`). `prepareArtifactEvidence` imports `buildReportContext` and `buildWireframeContext` when a report or wireframe starts. The Impact agents queries load from `@goodboy/db/turn-role-insight` inside `readTurnRoleInsight` and from `@goodboy/db/model-outcomes` inside `readModelOutcomes`, so the `@goodboy/db` root exports only types.

Store actions that only a press or an opened page needs load the same way, through `onDemandActions` (`store/onDemandActions.ts`): the history of a branch (`historyActions`), opening a pull request (`openRequestActions`), grouping pull requests in a series and merging them in order (`prSeriesActions`), sending replies (`publicationActions`), sending a review (`sendPrReview`), a new workspace with its folders (`createWorkspaceWithFolders`), saving and bringing back a backup (`backupActions`), connecting and disconnecting a tool (`integrationActions`), commit and restore (`folderWriteActions`), the question of Ask (`askActions`), Clean up (`cleanupActions`), Storage (`storageActions`), the mail that Fido reads (`mailLookActions`, with the rows, the rules and the locks it needs), drafting and restoring a workflow (`workflowDraftActions`), starting the work of a Scout in a tab (`browserStartActions`), the steps in the browser (`browserStepActions`), the refresh of the starred issues and the report and wireframe agents (`artifactAgentActions`). The code loads once. When it does not load, the person sees the title of the action, the action rejects with a `ReportedError`, and the next press tries again. A read that a page starts by itself is dropped in silence when its branch goes away while the code loads (`readWhileThere`). An action that a stop, a close, a quit or the end of a turn needs stays in the first load, and so does one that answers at once instead of with a promise. An action that reads its target from what is on screen fixes it at the press and hands it over: Ask passes the thread, `createPrForSession` the mount, `publishPrReview` the repository and the comments.

A test that renders one and queries at once fails on a loaded runner. Await a `findBy` query (`vi.waitFor` under fake timers; `findByTestId('context-tab')` for Context), or import the module in `beforeAll` as `InboxStudio/index.test.tsx` does. Under fake timers always import it in `beforeAll`: the first dynamic import is transformed in real time, which a fake clock never reaches. `apps/desktop/src/test/settleLateImports.ts` waits at the end of every file for the imports still open, so code that a page asked for never lands after its test is over.

### Older runs are saved after the first paint

`exportOlderRuns` is a task of `runEachOnIdle`, so a test that reads its spies right after `hydrate()` sees none. Await them with `vi.waitFor`. Moving it back before the launch reads blocks the first paint.
