# Surviving a reload or a restart

> **Read this when** you change what happens to a running turn when a window
> reloads, another window loads, or the app quits, updates or crashes: the
> backlog, delivery ids, re-attach, resume and turn admission. **Not for** how
> Auto recovers its tree
> ([auto-tree-registry.md](../architecture/auto-tree-registry.md#recovery-after-a-restart)).

Rust owns every CLI process, so the webview can go away while a turn runs.

## The backlog

`turn_backlog.rs` keeps each run's envelopes (16 MiB per run, the newest 16
ended runs), and every `turn_event` carries its `seq`. `turn_attach(runId,
afterSeq)` returns what came after a cursor and whether the run is still live.
`turn_release` drops an ended backlog, which `runTurn` does when its stream
closes.

## One delivery starts one run

A spawn may carry a `deliveryId`. `turn_spawn` records it in
`turn_delivery.rs` and refuses a second run for the same id with
`delivery_duplicate`, naming the first run. A spawn that fails gives the id
back. `turn_delivery_lookup(deliveryId)` (`lookupDeliveryRun`) answers the run
and whether it is live, for the life of the app process: the newest 2048 are
remembered, and a live run is never forgotten.
Auto asks it every 50 ms, then every 500 ms after two seconds, and refuses a
start only once its window has passed on the clock (`startDeliveredTurn`), so a
sleep that returns early never shortens the window.

- `sendTurn` mints `hand:<uuid>` for a turn the caller gave none, and for every
  fallback retry, which is a new attempt.
- A caller that sends the same message twice gives the same id. The queue
  sends `queue:<id>`.
- Auto sends its own ids. A queued message to Auto hands its `queue:<id>` to
  the Auto outbox as the join key (`user:<delivery id>`, unique per tree), so a
  resend after a crash writes no second echo.

### A second send of a known id

`sendTurn` first asks `turn_delivery_lookup` and keeps the ids it is sending in
this window, and answers `isAlreadySent` without a second user message. When
the backend still refuses with `delivery_duplicate` (another window won), the
transcript says "This message was already sent." and no fallback starts.

There is no outbox table for a hand-sent turn: a crash ends as "Stopped by
restart" with Continue.

### A queued row across a restart

The registry forgets every id at restart, so the saved `user_text` event
carries the `deliveryId` too, and `deliverQueuedTurn` asks
`countUserTextEvents` for it before it sends. If that check fails, the message
stays queued and the error shows.

- Just before `startTurnRun` writes the `user_text` (after a first start
  cancel check), the row saves `writtenTexts`, the count of its texts no start
  followed. If that save fails, the send stops and the row is held.
- The message counts as delivered only when more texts exist than that, so a
  text left by a cancel or a throw before the start never removes the row.
- The row leaves on `onStarted`, which `sendTurn` fires once after
  `turn_spawn` resolved (`onSpawned` on `runTurn`), across a fallback, and on
  `delivery_duplicate`, since that run has the message.
- A failed spawn fires nothing: the row stays Not delivered, and its
  transcript error offers no second Retry.

### A message that waits for a folder

Before a turn waits for a busy folder or for a first copy, `waitingTurnRow.hold`
saves its queue row with the reason "The app closed while this waited for
harborline." After a restart the row is Not delivered with that reason and waits
for the person.

- The first message of a new agent has no composer row, so `spawnAgent` gives
  its turn a `queue:<id>` delivery and `hold` creates the row. It leaves when the
  turn starts, and stays with the reason when the turn does not.
- When the row cannot be saved, the turn leaves the line and the message is not
  sent.

### Exits before the start

- Every exit before the start resets a `starting` or own `running` state
  (`releaseUnstartedTurn`).
- A throw in the prompt or spawn build also writes back the agent row, the
  provider run and the session and forgets the run id (`closeUnspawnedRun`),
  so Stop has nothing to chase and Retry keeps the handoff.
- A Stop during the build finds no process, so `sendTurn` checks
  `cancelledRunIds` right before the spawn and takes the cancelled path.
- A Stop during `turn_spawn` kills the process once it exists.
- Neither Stop fires `onStarted`.

### Turns started for Auto

A turn started for Auto passes `SendTurnInput.origin: 'delegation'` with the
planned `runId`, the `deliveryId` (the outbox row id of an Auto turn, the
attempt id of a child) and `onSettled`. `settleTurn` calls `onSettled` once
with the text, the failure or cancel flag and the files the turn touched.
`store/runtime/auto/startAutoTurn.ts` waits for the delivery to appear in
`turn_delivery_lookup` before it calls the turn accepted.

## A window reload re-attaches

`runTurn` and `attachTurn` share one stream core (`features/chat/turn.ts`).
After every event it hands on, it writes a cursor (`seq`, the index inside that
line, and the turn's owner: span fields, working directory, mount) to session
storage (`features/chat/turnCursor.ts`). Session storage survives only a window
reload (View > Reload Goodboy), so a cursor means "this window was streaming this run".

1. When a workspace loads, `reconcileLoadedAgent` keeps a running agent whose
   run has a cursor here (or a stream still open in this window).
2. `reattachLiveTurn` asks Rust for what came after the cursor, skips the
   events it already stored, drops live lines it already replayed and stores
   the rest.
   When the chat was not loaded, these are its only rows in memory, so they are
   marked `unread` and opening the chat reads the rest ([stream.md](stream.md)).
3. When the run ends it settles like `sendTurn`: span, provider run, step
   completion, message, summary, artifacts, materialize requests and autorun.
   The summary takes the request from the whole transcript (`fullTranscriptOf`).

A re-attached run does not plan a fallback, settle a scribe, rewriter or
resolve attempt, capture file versions, or send drift and nudge notices. If
Rust already evicted part of the output, a note says so. If the run is gone,
the agent fails with a retryable error.

## A waiting permission survives a load

A permission ask arrives in the run's final result, so the run is over while
its agent row still says `running`.

- The boot sweep (`reconcileGhostAgents`) keeps every run with an undecided
  ask, in every workspace.
- On a workspace load, `reconcileLoadedAgent` reads the run's saved events
  (`findUndecidedPermissionAsk`). A `permission_request` with no
  `permission_decision` keeps the agent and puts a `blocked` turn state back,
  so Needs you and the ask card read as before.
- A decided ask, or one the load cannot read, stops the agent.

## The watchdog while the app runs

A reload or a launch is not the only time a row and its process can part. A
stream that broke, or a turn left `running`, would read running until the next
launch. `watchLiveRuns` (`store/runtime/live-work/watchLiveRuns/`, mounted in
`useBackgroundBridges`) compares the rows with `turn_list_live` every 15 s.

- It starts when an agent runs or a turn is live, and stops when nothing is.
  While nothing runs there is no timer; a run still live under a finished row
  keeps it until that run ends.
- A running agent whose run is not live goes through `reconcileLoadedAgent`,
  the same guarded stop as a load: a held admission (120 s), a run this window
  streams and an undecided permission ask are kept, and the stop is one
  statement, so with two windows exactly one settles the run. The other window
  reads the row and adopts it.
- A run another window started reaches this window through `refreshRunState`
  with its run id, so the same check settles it when its own window closed
  before writing the end. A running row with no run id is read from the stored
  row first: a settled row is adopted, a running one is left while its run is
  live and goes through the same guarded stop once it is not.
- A turn state left `running` for a run that is not live goes to idle, and the
  session's `running` state is written back to idle only by the window that won
  the stop (`writeOwnedSessionState`).
- A live run under a failed or stopped row is cancelled on the second look, 15
  s after the first, so a run that is just ending is never cut.
- A run that Rust still lists under a running row is never touched.
- A turn this window still writes is left alone, from before the spawn until
  its last write, even after the stream ended and the run left the list. The
  turn registry (`turnSettled.ts`) holds it and `isTurnSettling` is the one
  reader, used for ghost rows, stale turn states and runs under finished rows.
  A phase agent resolved inside the turn is bound to the turn's entry. A turn
  whose promise hangs is protected for 5 minutes after the first look that
  finds its run gone, then the sweep treats it as any other ghost. Seeing the
  run alive again starts those 5 minutes over.

## Quit, update and relaunch

On app exit, and in `restart_prepare` before the updater relaunches, Rust
writes the live run ids to `restart.interrupted_runs` in the settings table and
stops sending end and error envelopes, so a dying window never settles those
runs as failed. The next load marks those agents `stopped_by = app`.

### The next launch resumes them

When a workspace loads, `resumeInterruptedAgents` resumes every
`stopped_by = app` agent the marker names and takes it off the marker with a
compare-and-swap (`replaceSettingIfUnchanged`), so each run is resumed by
exactly one window or load. `planRestartResume` picks how, from the whole
transcript (`fullTranscriptOf`), so a last turn longer than the first page
still resumes:

| Provider                                  | Resume                                                               |
| ----------------------------------------- | -------------------------------------------------------------------- |
| Claude, the opencode family               | Its own session, with a short "check before you run it again" prompt |
| Codex, Cursor, Gemini                     | The same prompt plus the prior turns block                           |
| A turn cut before Claude opened a session | Sent again as it was, plus any earlier turns                         |

A `decision_note` goes first ("Resumed after Goodboy restarted." or
"updated."), naming any tool call that had started and not ended. The turn goes
through `sendTurn`, so budgets, limits and pins apply, and a resumed step
completes like any other.

A quit confirmed in the sheet stops each Lead at work with its agents, so its tree is `stopped` and
the next launch starts nothing. A tree that an update, a crash or a quit without the sheet cut is not
stopped, and `recoverTree` picks its work up.

### Anything else stays Stopped by restart

An agent whose work the Lead already took is not cut. See
[Work that was delivered](#work-that-was-delivered-is-never-stopped).

An agent the marker does not name (a crash, a force quit), or one whose
provider is disconnected, shows "Stopped by restart" with **Continue**, which
runs the same resume (`continueStoppedAgent`). Nothing restarts on its own
after a crash.

Next steps offers one **Continue all** per session, and the Lead's tail offers
**Continue** or **Continue all**. Both run `resumeStoppedAgents`, which resumes each
`isStoppedByRestart` agent (never one you stopped), resumes the children
instead of a fan-out container with an unfinished child, skips an agent a
second click is already resuming, and reports a failure only after trying the
rest.

### A continue after a usage limit

The offer and the click live in `limit_continuations`, one row per agent
(`offered`, `scheduled`, `starting`), so they survive a restart, a sleep and a
workspace switch. `startDueLimitStops` looks at the clock when a workspace
loads and, only while a stop waits (`isLimitClockOn`), every 30 seconds and when
the window gets focus (`app/hooks/useLimitContinueClock`). With no stop waiting
there is no timer and no read. It starts a `scheduled` row one minute after its
reset, only in a window that shows the row's workspace, and only once the
provider sign-ins are read. So a continue starts while the app is open on that
workspace, or when the person next opens that workspace.

- The clock, **Retry** and a new message to the agent all take the row before they
  send (`claimLimitStop`, `sendHoldingLimitStop`). When the row cannot be read, a
  **Retry** or a message is still sent. `claimLimitContinuation` moves it to `starting` in one
  statement that also checks the agent did not run again, was not finished or
  stopped by hand, and that its session is neither deleted nor archived. A
  **Retry** that finds it `starting` sends nothing.
- `onStarted` deletes the row. A refusal or an error before that puts it back:
  to `offered` after a start of the clock, which says why, and to what it was
  after a **Retry** or a message. Nothing is retried on its own.
- When the folder of the turn moved or is gone (`TurnTargetGone`, or
  `working_dir_missing` at the spawn) the row is deleted, since every start would
  fail the same way. One line says so, and **Retry** works in the current folder.
- `claimed_by` names the launch and the window. A row stays `starting` for as long
  as its window waits for a busy folder. It goes back to
  `offered` once that window closed, reloaded or belongs to an earlier launch
  (`releaseDeadLimitStops`): the turn may have started, so a person decides.
- More than 24 hours after the reset (or after the click, if later) the row
  goes back to `offered` with a notice.
- The stored request never holds `force` or the one time permissions. What
  the person denied is read from the chat again (`storedDenialsOf`). A
  resumed turn passes the budget check like any other.
- A step of a closed or saved run (`isRunReadOnlyIn`) loses its row at the next
  read. A turn that the run of a Lead owns never gets one, while a helper of a
  finished tree that a person writes to does.
- The main window says once per launch when a due row belongs to another
  workspace. It learns of rows scheduled in other windows when it next reads.

### An Auto child never gets a plain turn

Continue on an agent Auto started goes through Auto (`autoRetryRouteOf`): it
sends Auto "Continue the Implementer that stopped (delegation <id>) from where
it left off: <task>", so the tree continues the same agent with `retryOf`.

- `resumeStoppedAgents` skips Auto children: the tree recovers its own work.
- The child is found from the tree view, or from its parent being the Auto
  root when the view has not loaded.
- A message you type on such a child goes from `sendTurn` to
  `routeAutoChildTurn`, which continues its delegation through Auto
  ([auto/children.md](../auto/children.md)) before any spawn.
- Only a child of a finished, stopped or detached tree keeps the plain
  confined turn.

## Turn admission

A turn marks its agent running before it spawns, with the prompt build in
between. Another window that loads in that gap sees a running agent with no
live run and no cursor of its own. The admission row keeps it from stopping
that agent.

### The claim

- `claimTurnAdmission` writes `turn_admissions` (agent, run, the app launch
  from `turn_launch_id`, the claim time) in the transaction that marks the
  agent running.
- `sendTurn` deletes it once `turn_spawn` resolved, or when the turn ends
  without a spawn. `revertAgentStart` deletes it with the claim it gives back.
- The claim refuses with `turn_running` while the agent runs on a pending or
  streaming run, which covers a held row. Two processes never run for one
  agent.

### Work that was delivered is never stopped

An agent can end its turn with a permission ask still open. `completeResolvedAgent`
leaves its row `running`, so the ask can still be answered. When the Lead takes the
work, `retireAsks` denies the ask and the row has nothing left to wait for.

How that run ended decides what the row says, in one place (`agent-ending.ts` in
`packages/db`):

| The attempt of this run ended | The row reads                               |
| ----------------------------- | ------------------------------------------- |
| `completed`                   | Done, with the time the work ended          |
| `blocked`                     | Stopped because it was blocked, never done  |
| Anything else, or no attempt  | Stopped, with who stopped it (`stopped_by`) |

The two cleanups (`stopGhostAgent`, `stopGhostAgents`) write a delivered run as
`completed`. Every reader of an agent goes through `settledRowOf`, so a row an older
version wrote as stopped reads right too. A stop that came before the work ended keeps
its author, and so does a later run of the same agent. A run another window started right
after the cleanup is shown as it is stored (`withStoredEnding`).

### Held, stopped or cleared

- **Held.** A row is held while the newer of `spawned_at` and `claimed_at` is
  younger than 120 s (`TURN_ADMISSION_HOLD_MS`) and it comes from this launch.
  `reconcileLoadedAgent` and the launch sweep (`stopGhostAgents`) leave its
  agent alone. The stop is one statement that also checks the run and the row,
  so a claim that lands between the read and the write wins.
- **Live check.** The stop statement also asks Rust, through the SQL function
  `turn_is_live` (`turn_live.rs`), whether the run is spawning or live, and
  leaves the agent running when it is. So a run that spawned after a window
  read `turn_list_live` is never marked stopped, adopted or claimed again. Only
  a run the same window cancelled skips the check.
- **Abandoned.** A row from an earlier launch is cleared at the next launch,
  and one older than the hold by whichever window reconciles next. When the
  launch cannot be read, the age alone decides.

### The spawn checks it

1. Right before `turn_spawn`, `readTurnStream` publishes `spawned_at` on the
   row (`publishTurnSpawn`), which renews the hold, so expiry cannot clear it
   between that write and the spawn.
2. A spawn from a claimed turn carries `hasAdmission`. `turn_spawn` refuses it
   with `admission_lost` when the row is gone or names another run.
3. The check and the mark that makes the run read as spawning happen under the
   database lock, so a stop runs either before the check (the spawn is
   refused) or after it (`turn_is_live` keeps the agent).

The publish lives in TypeScript because `turn_admissions` belongs to
`packages/db` in the writer map. An adoption or a detach is refused with
`turn_running` while a held row stands.

### A refused spawn has lost the agent

`recoverTurnFailure` treats `admission_lost` as loss of ownership
(`settleLostAdmission`): it marks only its own run failed, gives the agent back
only while the row still names its run (`revertAgentStart`), writes no session
state while another run holds the agent, and never plans a fallback.

Every failure write that targets the agent or the session is conditioned on
the failing run (`runOwnership/failOwnedRun`,
`runOwnership/writeOwnedSessionState`). A window that wakes after its claim
expired never marks another window's live run failed, and the next claim
still sees `turn_running`.
