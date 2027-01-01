# Events

> **Read this when** you add, rename or look for an event: inside one window,
> between windows, or from Rust to the page. Also when you add a timer that
> repeats. **Not for** the verbs an agent calls from its terminal, see
> [query-bridge.md](query-bridge.md), or state one window shares through the
> store, see [state-writes.md](typescript/state-writes.md).

There are three roads:

- **Inside one window:** a browser CustomEvent, named `goodboy:verb-noun`. It
  lets a feature ask the shell, or the owner of an object, to do something
  without importing it.
- **Between windows:** Tauri `emit` and `listen`, each name owned by one file.
- **From Rust:** `AppHandle::emit`.

To find who sends or hears an event, run `git grep '<name>' apps/desktop`. This
page says what each one asks for, and the file that answers.

## Adding an event

- Send it and hear it in the same pull request, and add its line here in the
  same commit. A listener nobody calls is dead code.
- The payload holds only the ids and enums needed to route. Past three fields,
  the routing belongs in a store method.
- An event with a fixed name goes through
  `dispatchWindowEvent({ name, detail })` (`shared/lib/dispatchWindowEvent/`).
  `windowEvents.ts` types its names and payloads, so a wrong one fails to
  compile.
- Open a page with `navigate({ studio })`, never with an event.
- Never add an event for git or request state
  ([below](#git-and-request-state-is-not-on-the-bus)).
- A new fact that other windows show is a new `kind` of `goodboy:data-changed`,
  never a new channel.

## Window events that open something

- `goodboy:new-session`: open the new session draft on the current workspace.
  `NewSessionBridge`, and `useSessionSurfaceEvents`.
- `goodboy:reveal-chat`, `{ intent: 'open-agent' }` or nothing: close the app
  studio and show the conversation of the agent. Every door that opens or
  follows an agent sends the intent, built by `openAgentRevealEvent`; the plain
  form is for a door that points at the chat. `useSessionSurfaceEvents`.
- `goodboy:open-plan-studio`, `{ sessionId, planId? }`: open a plan in the
  drawer, or the plans when none is given. `useSessionSurfaceEvents`.
- `goodboy:open-start-run`, `{ sessionId? }`: open Start a run on Runs. With no
  session open nothing happens, because the drawer needs one.
  `useSessionSurfaceEvents`.
- `goodboy:start-run:<sessionId>`, `{ text, file?, branch? }`: fill the Start a
  run form of that session. The name comes from `startRunEventName`; with no
  session it ends in `new`. `StartRun.tsx`.
- `goodboy:open-folder`, `{ path }`: open a project folder in the editor, or the
  file manager when none is set. `useOpenLinkEvent`.
- `goodboy:open-link`, `{ url, sessionId?, place?, hasMetaKey?, hasCtrlKey? }`:
  open a web address from code that has no component, with the session and the
  command key read at the click. `place: 'outside'` opens your browser. Send it
  with `requestOpenLink.ts`. `useOpenLinkEvent`.
- `goodboy:open-workspace-switcher`: the workspace popover.
  `WorkspaceIdentityRow`.
- `goodboy:open-command-palette`: the command palette. `useAppOverlays`.
- `goodboy:open-run-menu`: the Run menu of the terminal. A request made before
  the menu exists waits in `consumeRunMenuRequest`. `TerminalRunMenu`.
- `goodboy:toggle-update-card`: open the update card, or close and snooze it.
  `useUpdateArrivalCard`.
- `goodboy:open-report-sheet`, `{ notice?, crash? }`: the report sheet, with the
  notification attached. `ReportSheetHost.tsx`.
- `goodboy:open-notifications`: the notifications popover. `NotificationCenter`.
- `goodboy:open-model-picker` and `goodboy:open-effort-picker`: the model
  picker, the second on its effort row. `ComposerRoutingPicker`.
- `goodboy:open-permission-picker`: the permission mode, or the level of a Lead.
  `PermissionModePicker` and `LevelChip.tsx`.
- `goodboy:edit-session-spend-limit`, `{ sessionId }`: the spend popover with
  the limit editor open. `SessionCostChip.tsx`.
- `goodboy:open-onboarding-wizard`: go on with setup. `useOnboardingWizard`.

## Window events that say something happened

- `goodboy:attention-handled`: a tapped notification points at a reason that no
  longer holds, or a session that is gone, so the Already handled toast shows.
  `useAttentionTargets`.
- `goodboy:needs-you-feedback`, `{ text }`: say for two seconds which session
  the shortcut went to. `NeedsYouFeedback.tsx`.
- `goodboy:script-ended`, `{ sessionId, scriptKey, runId }`: a script ended by
  itself, never by a stop or a replay, while its session is not on screen.
  `ScriptEndToastBridge`.
- `goodboy:onboarding-progress`: a setup step is done, or setup was paused,
  finished or resumed. `useOnboardingProgress`.
- `goodboy:cursor-max-mode-advisory`: the Cursor Max Mode advisory changed.
  `cursorMaxModeAdvisory.ts`.
- `goodboy:release-follow`, a DOM event that bubbles from a transcript row: the
  transcript stops following its end before a jump, so it does not snap back to
  the bottom. `listenUserInput.ts`.
- `goodboy:reload-app`: reload Goodboy, or the browser tab without cache when
  the browser holds the keyboard. `useWindowShortcuts`.

## Requests to the owner of an object

A row, a menu or a tour step asks the surface that owns an object to act. The
asker sends with `dispatchAfterNavigation`, which waits for the place to render,
or from a `request*` helper. A name that ends in `:<id>` carries the id of its
session, project, tree or mount, so one open surface answers only its own. A
cancelable event reports `defaultPrevented`, so the asker knows that an owner
took it.

- `goodboy:rename-object`, `{ objectKey, anchorKey }`, cancelable: start the
  inline rename. `useRenameRequest`.
- `goodboy:review-request`, `{ sessionId, request }`, cancelable: compose, edit,
  route or push a review comment. `useReviewCommentController`.
- `goodboy:write-review-edit`, `{ sessionId, draftId }`: open a drafted line
  comment. `LineComment.tsx`.
- `goodboy:ask-focus`: put the cursor in the Ask composer. `AskComposer.tsx`.
- `goodboy:ask-reset`: clear the Ask thread of the open session.
  `useAskResetRequest`.
- `goodboy:artifact-edit`: edit the open artifact document.
  `ArtifactDocumentShell.tsx`.
- `goodboy:artifact-regenerate`, `{ artifactId }`: open the hint field of the
  report. `ReportRegenerateBar`.
- `goodboy:open-new-artifact:<sessionId>`: the new artifact menu. Heard by
  `ArtifactNewMenu.tsx`, sent by nobody.
- `goodboy:diff-change-base` and `goodboy:diff-rebase-onto`: the base control,
  and the branch picker of Rebase on another branch. `useBranchControls`.
- `goodboy:history-show-backups`: the backups of the history.
  `useHistoryVersionsDrawer`.
- `goodboy:history-focus-base`: bring the base row into view.
  `HistoryBaseRow.tsx`.
- `goodboy:link-issue:<sessionId>`: the issue linker. `LinkIssueAction.tsx`.
- `goodboy:write-from-work:<sessionId>`: write the goal from the work done so
  far. `useGoalFromWork`.
- `goodboy:mount-put-task:<mountId>`: the put-task popover of a mount.
  `PutOnBranchPopover.tsx`.
- `goodboy:project-new-branch:<sessionId>:<projectId>`: the new-branch field of
  a project. `NewBranchMountAction.tsx`.
- `goodboy:project-worktrees:<sessionId>:<projectId>`: the worktrees sheet of a
  project. `ProjectWorktrees`.
- `goodboy:project-detach`, `ProjectDetachRequest`: start detaching a project.
  `useProjectDetachRequest`.
- `goodboy:archive-session`, `ArchiveRequest`: archive, asking first while an
  agent works. `SessionArchiveBridge.tsx`.
- `goodboy:move-to-auto`, `{ agentId }`: hand an agent to a Lead.
  `AgentDetailPane`.
- `goodboy:auto-limit-open:<treeId>`: the limit editor of a Lead.
  `LeadSpendChip`.
- `goodboy:port-edit-description`, `{ port }`: describe a pinned port.
  `PinnedRow.tsx`.
- `goodboy:port-force-stop` and `goodboy:port-show-command`, `{ pid }`: the
  force stop strip, or the command line, on the row of a process.
  `useRowRequests`.
- `goodboy:pr-edit-details:<sessionId>` and
  `goodboy:pr-request-review:<sessionId>`: edit the title of the pull request,
  or open its reviewers. `usePullRequestTitleEdit` and `ReviewersProperty.tsx`.

Two names in `windowEvents.ts` have no sender and no listener:
`goodboy:toggle-step-routing` and `goodboy:workflow-step-started`. Never build
on them.

Mock scenes open a model picker with `goodboy:mock-open-cursor-picker`,
`goodboy:mock-open-codex-picker` and `goodboy:mock-open-claude-picker`. Nothing
in the app sends them, on purpose.

## Cross-window events

A window drops the echo of its own event (`source` or `origin`).

- `goodboy:presence`, `goodboy:presence-request` and `goodboy:window-closing`
  (`features/workspace/window.ts`): which workspace each window shows.
- `goodboy:pr-write` (`features/review/prWriteBus.ts`): claims and releases a
  pull request write, so two windows never push the same one at once.
- `goodboy:worktrees-changed`, `{ repoRoots, source }`
  (`features/storage/worktreesChannel.ts`): after a worktree was made, removed
  or put back, every window reads that project again. An open worktrees sheet
  reads and measures; a closed block only reads, so its count stays current.
- `goodboy:auto-artifacts-changed`, `{ sessionId }`
  (`features/auto/bridge/autoBridgeProtocol.ts`): each window runs the Leads of
  the workspace it shows, and tells the others that an admission or a revise
  changed the plans of a session.
- `goodboy:attention-target` (`features/session/attentionTargetChannel.ts`): a
  tap that points at another workspace is written to local storage and sent, and
  the window that shows that workspace takes it once its board is ready.
- `goodboy:studio-target`
  (`features/workspace/studioTarget/studioTargetChannel.ts`): the same channel
  (`createTargetChannel`) for a page, such as a thread of Team or a task.
- `goodboy:data-changed` (`shared/lib/dataChanged/`) and `goodboy:attention`
  (`shared/lib/attentionChannel/`): the next two sections.

### A fact that other windows show

`goodboy:data-changed` carries `{ kind, ..., origin }`. The window that wrote
sends it after the database write committed, and every other window reads that
fact again. A write that failed sends nothing; one that saved only some rows
still sends. Every reload goes through `createLatestOnly()`, so a late answer
for an old request is dropped, and a window that holds nothing for that session
skips it.

- **`setting`**, with `key`: sent by `saveSetting`. `listenSettingChanges` calls
  `loadSetting` for that key.
- **`agent-turn`**, with `sessionId` and `agentId`: sent when a decision of
  yours is saved and when a turn settles. `listenAgentTurnChanges` reads the
  asks again and drains the queue, so the other window learns that you answered.
- **`open-question`, `slack-draft`, `agent-seen`**, with `sessionId`: sent by
  `announceSessionFact`. `listenSessionFactChanges` reads the questions, the
  drafts or the seen time of that session.
- **`run-state`**, with `sessionId`: sent by the Auto scheduler after a phase
  moved. `refreshRunState` merges status, run id and stop facts into the agent
  rows, and adds a run that the other window started.
- **`repo-pull`**, with `projectId` and `pull`: sent when a pull of the base
  branch starts, is refused or ends. A pull that never reports its end is
  dropped after 5 minutes.

### How many things need you

`goodboy:attention` is the one exception, because it carries a value and not a
request to read: `{ workspaceId, count, tone, reasonWords, origin }`, sent when
the count changes and every 30 seconds. A report counts only for a workspace
some window shows (`windowPresence`). For the others the sidebar reads
`attentionFromDatabase`, from the `workspaces_attention` command.
`attentionByWorkspaceOf` is the one place that computes the number.

## Events from Rust

A rename in Rust compiles and then fails in silence on the page, so
`scripts/check-event-names.mjs`, part of `pnpm check:doc-refs`, compares the
three sides: a name here, one in `src-tauri/src` and one in the frontend. An
event whose listener comes later goes in `UNHEARD_REASON_BY_EVENT` with a
reason, and leaves with the listener. A new event uses `kebab-case`; the older
names keep their style.

| Event                                                  | What it carries                                           |
| ------------------------------------------------------ | --------------------------------------------------------- |
| `turn_event`, `chat_event`                             | one event of a run, with `runId` and `seq`                |
| `worktree_writer_event`                                | `{ path, holder, reason }`                                |
| `work-changed`                                         | `{ sessionId, mountId }`, at most one a second            |
| `terminal-output`, `terminal-exit`                     | a terminal                                                |
| `script-output`, `script-exit`                         | a script run                                              |
| `provider-lifecycle-output`, `provider-lifecycle-exit` | an install, login or update                               |
| `orphans-swept`                                        | `{ count }`                                               |
| `clone-progress`                                       | `{ requestId, phase, percent }`                           |
| `goodboy://menu`                                       | `{ id }` of a menu item, to the focused window            |
| `goodboy://quit-ask`                                   | `{ id, count }` of agents at work, to the window in front |
| `goodboy://quit-stop`                                  | stop your agents, then call `app_quit_stopped`            |
| `slack-changed`                                        | ids and `revision`; then ask `slack_snapshot`             |
| `query-bridge://mount-command`                         | answered by `mount_command_result`                        |
| `query-bridge://project-materialize`                   | a run asks for a project                                  |
| `query-bridge://tool-need`                             | a run needs a tool, answered by `tool_need_answer`        |
| `query-bridge://tool-need-settled`                     | `{ ids }` of the reads to drop                            |
| `bridge://command`                                     | a command from the phone                                  |
| `bridge://pairing-request`                             | a new phone waits for Allow                               |
| `bridge://phones-changed`                              | a phone connected or was removed, to every window         |
| `browser://tab-opened`                                 | a popup tab, to the window of its opener                  |
| `browser://tab-ended`                                  | a popup that closed itself                                |
| `browser://popup-refused`                              | `{ openerId, sessionId, reason }`                         |
| `browser://tab-state`                                  | a tab is live, asleep or closed                           |
| `browser://tab-load`                                   | a load `started` or `finished`                            |
| `browser://page-key`                                   | `{ tabId, combo }` of an app chord in a page              |
| `browser://tab-lend`                                   | `lent` or `ended`, never page content                     |
| `browser://step`                                       | names and counts, never the typed text                    |
| `calendar-alert`                                       | a call moment, to the main window                         |
| `calendar-chip-view`                                   | `{ view, canClose }`, to the `call-chip` window           |
| `calendar-chip-action`                                 | `{ kind }` of a click in the chip                         |
| `meeting-recorder-state`                               | the recorder after a change                               |
| `call-presence`                                        | the call presence after a change                          |
| `transcribe-model`                                     | the status of the speech model                            |
| `transcribe-speakers`                                  | `{ captureId, speakers }`                                 |
| `voice-transcript`                                     | the words heard, to the window that listens               |
| `voice-mic-state`                                      | `{ state }`                                               |
| `voice-level`                                          | `{ level }`, at most every 100 ms                         |
| `voice-listen-state`                                   | `{ listenId, state, reason? }`                            |
| `voice-fn-hold`                                        | `{ phase }`: `down`, `up` or `broken`                     |
| `voice-reply-state`                                    | `{ replyId, state, reason? }`                             |
| `voice-reply-model`                                    | `{ language, voice, model }`                              |
| `mail://changed`                                       | `{ accountId }`, at most one every 2 seconds              |

A menu item never adds an event: `app_menu.rs` sends `goodboy://menu` for all of
them, and `useMenuCommands` runs the action of that id.

### One listener per stream

- Rust emits every `turn_event` and `chat_event` to all windows, never to the
  owner only, because a second window reads the same session.
- Each window installs one listener per event name, in
  `features/chat/createRunEventRouter.ts`, and routes by `runId`. The listener
  goes when the last run leaves.
- Whoever stops reading a stream closes it (`return()` on the iterator), or its
  handler keeps the listener alive.
- Terminal, script and provider output follow the same rule through
  `createOutputStream` in `shared/lib/`. A new output stream is one more call of
  it, never a `listen` of your own.

`STREAM_BUDGETS` pins one listener call per envelope, whatever the number of
runs.

## Git and request state is not on the bus

No event announces a push or a new pull request. The store action that changes
git or request state refreshes the mount itself (`refreshSessionPr`, forced, for
that mount), and the screens read the store. Changes made outside the app are
picked up by `recheckSessionMounts` on turn end and on window focus, and by
Refresh in the header. A feature that wants fresh request state calls the store
action.

## Polling

Every repeating timer goes through `startPoll`
(`shared/lib/usePoll/startPoll.ts`), and a hook uses its hook form `usePoll`;
[file-system.md](file-system.md) gives the call. The gate decides when it ticks:

- **`visible`** never ticks while the window is hidden, and reads once when it
  shows again.
- **`focused`** also waits for window focus.
- **`always`** keeps ticking in a hidden window. It is for what must go on
  there: the window heartbeat, the run watchdog, the PR write and worktree
  writer bridges, the resolve heartbeat and the Auto runtime.

The `raw-set-interval` ratchet fails on a `setInterval` anywhere else in product
code.
