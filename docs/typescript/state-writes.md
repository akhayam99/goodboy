# State writes

> **Read this when** you write a store action, a navigation address, a loader,
> an undo or a retry. **Not for** how to declare a type
> ([data.md](data.md)) or how to write a test ([../testing.md](../testing.md)).

Eight rules cover the review findings that come back most often. Each has a
helper or a pattern, and a test that shows it working. The rules card in
[AGENTS.md](../../AGENTS.md) (rules 12 to 16 and 20) points here.

## 1. A write names its target

A write takes the workspace, project or mount it acts on from its own request,
never from "the current one". Reading `currentWorkspaceId`, `diffMountPath` or
the active mount inside a store action after an `await` can name a different
target than the one the user clicked.

- The workspace of a session comes from the session (`session.workspaceId`).
- A navigation address that writes carries its mount. `canonicalLocation`
  fills nothing: `branchPlace({ sessionId, mountPath })` and
  `lensPlace({ state, sessionId, lens, mountPath })` take the mount from the
  caller. A caller that acts on mount B passes B. A page door that opens on
  "the mount you are looking at" lets `lensPlace` read it once, at the moment
  of the click, through `doorMountPath` (the mount on screen, else the active
  one, else the first).
- A request with no mount stays without one: the page resolves it when it
  renders. Back and a reload never move the write destination, whether the
  address names a mount or not: the page shows the mount of the address and
  writes go where the write destination says, and a confirm names its repo.
- Guard: the `ambient-target` ratchet counts those reads inside
  `store/slices/**` and `store/runtime/**` and only falls. `ambient-target-session`
  does the same for `currentSessionId`, `selectedAgentId` and `activeProjectId`.
  `optional-mount-param` counts every `mountId?:` in a store file: a write verb takes the mount it acts
  on as a required `mountId`, and a helper that reads may keep an optional one
  until its caller names the mount. All of them live in
  `store-writes-hold-the-line.test.ts` and only fall.
- Test: `__tests__/surfaces/navigation-flows/target-identity.rows.tsx`, rows
  "view mount A, act on mount B".

## 2. Commit after confirm

State changes only after the async step succeeded. A failure leaves the old
state and shows the error.

- Helper: `commitAfterConfirm({ get, failureTitle, target, step, commit })` in
  `store/runtime/state-writes/commitAfterConfirm.ts`. It runs `step`, calls
  `commit` with the result only on success, reports a failure through
  `reportError` (on the `target` session or workspace) and returns
  `{ isOk: true, value }` or `{ isOk: false, error }`. An error that was already
  shown (`ReportedError`) is not reported twice.
- `usePendingAction` is the UI half: it tracks the pending keys and disables
  the control.
- A bare `.catch(() => undefined)`, `null` or `{}` hides the failure. The
  `catch-swallow` ratchet counts them and only falls; `catch-return` counts
  a `catch` block that only returns, and `set-before-await` counts the store
  files whose first `set(` comes before their first `await` (a file-level
  heuristic). Both only fall.
- In use: `pinPort`, `unpinPort`, `hidePort` and `unhidePort` in `store/slices/monitoring/`.
- One exception, decided by the owner: the layout of Home (`useHomeLayout`). A drag or a hide the person just watched does not snap back when the write fails; the layout stays on screen with a visible Retry. No other write on Home keeps a failed state.
- Test: `commitAfterConfirm.sqlite.test.ts` (nothing committed while pending,
  nothing committed on failure, the error stored on the target).

## 3. Latest only

A response applies only while it is the answer to the newest request.

- Helper: `createLatestOnly()` in `store/runtime/state-writes/latestOnly.ts`.
  One instance per loader; `run({ key, request, apply })` takes a token per
  key and drops a late result as `'stale'`. A stale failure is dropped too;
  the latest failure is thrown. `cancel({ key })` invalidates a pending request.
- `claim({ key })` takes a token without running anything and returns
  `isCurrent()`, for a loader that applies several fields in one `set`.
- In use: `refreshMonitorSnapshot` in `store/slices/monitoring/`; the run of a
  registry button, through `runAction` in `store/slices/action-runs/` (each
  claim takes a token per target key, and a finish whose token is no longer
  current is dropped, outcome and failure alike. A run on a shared target key
  is dropped when its last surface unmounts or its session is deleted, and a
  run on an instance key when its hook unmounts); `sessionReads` in
  `store/runtime/state-writes/sessionReads.ts`, one sequence for the plans and
  one for the artifacts of each session, shared by every loader that writes
  `sessionPlans` or `sessionArtifacts`. A new loader of either claims right
  before its read and applies only while `isCurrent()`. The same module holds
  one sequence for the full agent rows of each session (`loadFullAgentRows`,
  also dropped after a workspace switch) and one for the open itself:
  `setCurrentSession` claims `sessionReads.open()` on every switch, so the full
  rows `openSessionAgents` asked for are dropped once the user left the
  session, and the session stays light until it opens again. A row a live
  write changed while the list loaded keeps its live fields
  (`upgradeAgentRows`). A failed list keeps the light rows and shows the error
  with Retry in the session rail. `sessionReads.picks` is the sequence of the
  agent picks of a session: `loadPhaseRunsForSession` claims it before its read,
  and `setAgentConfig` claims it before and after its save, so a read that saw
  the old row is dropped (test: `loadPhaseRunsForSession.test.ts`).
  `useAutoPlanApproval` claims one token per plan for an approve and cancels it
  when the shown version moves, so an answer for an older version is dropped.
  `selectAgent` in `store/slices/agents/` claims one token per agent for its
  two transcript reads (`transcriptReads`) and drops either answer, or a
  failure, once a newer read of the same agent started. A pick while the whole
  read runs claims nothing, so it never cancels that read. `useSettingSave` in
  `features/settings/hooks/` claims one token per settings row and queues the
  row's writes: an older answer is dropped, the latest failure puts the old
  value back under the row with Retry, and a toast shows only when the page
  closed first (test: `workspaceSaveErrors.test.tsx`).
- Worked example: `setCurrentWorkspace` in `store/slices/workspaces/`. It
  claims one token per switch, names the target on screen with its skeletons,
  then reads the board and the detail, checking `isCurrent()` after each await.
  Each phase lands in one `set()` only once its reads succeeded, so a failed
  read leaves the skeletons and names the error with a retry. A switch that
  lost to a newer one returns without writing.
- Test: `setCurrentWorkspace.test.ts` and `openWorkspaceFirstPaint.test.ts` (a
  late answer for an older workspace is dropped, a failed read stays on the
  target with its error, the retry fills it);
  `latestOnly.test.ts` (a newer request wins, tokens are per key, a stale
  error is dropped, a claim loses to a newer one);
  `store.sqlite-auto-plan-consumed.test.ts` (a late session load and a late
  Auto refresh are both dropped).

## 4. Two writers compare and swap

When two windows or two processes can write the same setting, read the old
value and write only if it is still the old value.

- Pattern: `replaceSettingIfUnchanged` and `insertSettingIfAbsent` from
  `@goodboy/db`, as in `store/slices/session-pins/changeSessionPins.ts`. A lost
  race reads again and tries once more; after the second loss it returns
  `null` and the caller reports, it never overwrites.
- Test: `packages/db/src/queries/settings.test.ts` (the swap only writes when
  the stored value still equals the expected one).
- Two writes from one window are queued, not raced: `createSerialQueue()` in
  `store/runtime/state-writes/serialQueue.ts` runs the tasks of one key in call
  order, so the last pick wins instead of an older pick retrying over a newer
  one. In use: `changeAutoLevel` in `store/slices/settings/` (test:
  `changeAutoLevel.sqlite.test.ts`, two quick picks). `updateSlackConfig` queues the
  Slack writes of a workspace and applies each change to the latest saved config, so two
  quick edits both land (test: `integrations/index.test.ts`). `addGoalAttachments` and
  `removeGoalAttachment` share one queue per owner (`attachmentWrites`), so a
  remove never cancels the refresh of an add that already committed (test:
  `loadGoalAttachments.test.ts`, an add and a remove overlapping).

## 5. Undo and retry carry their own target

An undo entry is a store operation that holds the ids it acts on. It is never
a component setter, which is gone when the component unmounts. A retry resends
the text and target of the request that failed, not whatever the composer
holds now.

Every retry, undo and resume path gets three tests:

- the state changed since the entry was made;
- the outcome was uncertain (the write may or may not have landed);
- part of it succeeded.

A Retry on a log row runs once at a time: the toast and the bell share one run per retry, and a Retry that worked is gone (`runActionRetry`, test: `recoveryActions.test.ts`). A report with a `coalesceKey` keeps its Retry under that key, so an attempt that fails again replaces the row and what its Retry targets (`deleteMergedBranches.test.ts`). A step that already landed is not run again: a switch of a held run that started the new run retries only the end of the old one (`useHoldActions`), and a backup Retry resends the file and choices of its own request (`store/slices/backup/index.test.ts`).

The bell sweep is one `UPDATE` whose proof sits in the statement (`settleStaleNotifications` in `packages/db/src/queries/notification.ts`), so it never acts on ids read earlier, and it reads the list again through `loadNotifications`, whose latest request wins, after the write returns. Its undo is Mark as unread: it sets `read = 0` and clears `acted_at`, and it drops from the list a row that was deleted meanwhile instead of bringing it back (`settleStaleNotifications.sqlite.test.ts`: state changed since, a failed write then a repeat, part of the rows gone). A retry row is dead when its time is earlier than the process launch stamp (`process_launch_stamp`, one value for every window), never because this window has no closure for it. A keyed replace moves the row past that stamp, so it keeps its Retry. An emit inserts its row first, then drops the older rows of its key (`deleteOlderNotificationsOfKey`), and sets memory after the insert returned, so a failed write shows no row.

A create is retry-safe by asking the host first: `createPrForSession` and `createMrForSession` adopt the request that already exists for the branch and return the opened number with a warning when only the bookkeeping failed (`createPrForSession.test.ts`, `createMrForSession.test.ts`: uncertain outcome, state changed since, part succeeded).

Example of an undo that holds its own rows:
`store/slices/notifications/notificationUndo.sqlite.test.ts`.

## 6. One owner per number

A count, a total or a label on screen comes from one function. A second
computation drifts. A write path and its read path get one round-trip test:
write through the action, read through the selector the screen uses, compare.

The state of a run is one case. A dot, a word, a group or a count reads
`runStateOf` (`packages/core/src/run-state/`) through `agentStateOf` or
`autoTreeWordOf`, and never compares `status`, a tree phase or the stored session
word itself. `runStateReaders.test.ts` walks every reader over one table.

## 7. Derived facts are kept per session

A session's stage and its "needs you" reasons are derived once, by
`stageInfoOf`, and kept per session by `cachedStageInfoOf`. The first
derivation records what it read: each store key, and for a plain record, each
entry it looked up (`recordStageReads`). The next read compares those values
by reference and allocates nothing (`areStageReadsCurrent`). A record whose
reference changed while the entries the session read did not is kept, so a
write to one agent's turn state re-derives only that agent's session, and an
unrelated write derives nothing. `stageInfosOf` returns the same map while
every session's info is the same object, and `useStageSources` reads it
straight from the store.

A record read whole (`Object.values`, `in`, a spread) is compared whole, and a
derivation that lists the whole state is never kept. A Map, a Set or an array
in the state is compared whole too.

The branch and pull request facts of a session (`branchFactsOf`: its requests,
its mount work, its fetch state) are kept apart by `cachedBranchFactsOf`, with
their own reads. Those keys are compared once per state for every session
together, so an agent write does not re-check each branch of each session. The
stage keeps its derivation while the branch facts are the same object.

Keep the derivation pure: it reads the state it is given and nothing else. A
read of a module variable, the clock or another store is not recorded, and a
change to it never re-derives. Put such a value in the store first.

The budget is held in `app/shellBudgets.test.tsx`: one derivation and the
agents of one session when an agent changes state, none on an unrelated write.

## 8. A control waits for its fact

A control whose presence, label or intent depends on a fact is drawn only when
that fact is read. Unknown is never drawn as no, as zero or as an empty list.

- Helper: `factReadOf({ hasValue, hasError })` in `shared/lib/factRead.ts` gives
  `reading`, `read` or `failed`. A fact that has a value stays `read` while a
  newer read runs or fails; it is `failed` only when there is no value to keep.
  `mountReadOf` folds the git and host reads of one mount into the same type for the rail.
  An action keeps them apart (`FactReads`) and names what it needs in `readNeeds`.
- The entry of a session is one read: `sessionEntryReadOf` in
  `store/slices/session-view/entry/` folds the full agent rows, the plans, the events,
  the open questions, the Not now outcomes and the first live work answer. The
  Overview (`OverviewEntryGate`) draws its skeleton until it is `read`, so the
  first paint already holds Needs you, Now and the right Next cards. A read
  keeps the ten second retry of the skeleton.
- Reads that outlive a screen live in the store, never in component state: a
  revisit paints from `sessionLiveWork` and `sessionNextStepOutcomes` and
  changes in place only when the new answer differs.
- Slow facts (git, host) never gate the page. They own a slot of their own.
- Test: `__tests__/regressions/no-action-before-read.test.tsx` opens a session
  with each entry read delayed through `delayReads` of `storyHarness` and checks
  that no button drawn before a read is absent, renamed, moved or restyled after
  it.
