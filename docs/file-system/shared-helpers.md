# Shared helpers

> **Read this when** you are about to write a helper, a formatter, a poll, a
> clipboard call or a saved preference in `apps/desktop/src/`: the job may have
> one implementation already. **Not for** where a new file goes
> ([../file-system.md](../file-system.md)) or how a store action writes
> ([../typescript/state-writes.md](../typescript/state-writes.md)).

Search `shared/utils/`, `shared/hooks/` and `shared/lib/` too: this page holds
only the jobs that come with a rule. `isRecord`, `isProviderId` and `isoNow` come
from `@goodboy/types/helpers`, never a private copy.

## Jobs with one implementation

- Copy text: `copyToClipboard` in `packages/ui` writes through the async clipboard, falls back to a selected textarea and rejects when both fail. `useCopyText` in `shared/hooks/` calls it and shows a "Copy failed" toast. A caller that has its own error surface (the bug report, artifact export, `useCopyLink`) catches the rejection and shows it there. Never call `navigator.clipboard` directly.
- Pick a folder: `usePickFolder` in `shared/hooks/` wraps `pickFolder` in `shared/lib/` and reports a refused dialog through `reportError`. No component imports the dialog plugin for a folder.
- Reload where you are: a surface registers its own reload with `useReloadSurface` in `shared/hooks/`, and `reloadWhereYouAre` in `shared/keyboard/reload/` picks one for ⌘R. No surface binds ⌘R itself, and nothing but the Reload Goodboy menu row (`goodboy:reload-app`) reloads the window.
- Is the user typing: `isTypingTarget` in `shared/keyboard/` counts input, textarea, select and contentEditable. `isTextEntryTarget` is the same without select, for the few rules where a focused select must not count.
- Saved preferences: `persistedPref({ key, parse, fallback })` in `shared/lib/storage-keys.ts` reads, validates and writes one local or session storage value, and never throws when storage is blocked. Its key comes from `STORAGE_KEYS` or `STORAGE_PREFIXES`, never a string literal in the feature.
- Answer a request from Rust: `serveHandoff({ event, command, label, execute, replyOf })` in `shared/lib/serveHandoff/` listens in the main window only, runs `execute`, replies with the result command keyed by the request id and logs a reply that could not be sent. The mount query bridge and the project materialize bridge are two calls on it; a new reverse request is a third call, never a new listener. The webview-side guard is `isTauriRuntime` in `shared/lib/`, and no file keeps its own copy of the `__TAURI_INTERNALS__` check.
- Send a window event: `dispatchWindowEvent({ name, detail })` in `shared/lib/dispatchWindowEvent/` (the name union is `windowEvents.ts`), and `openSettings` for the settings studio. Tell the other windows a fact changed: `announceDataChanged` in `shared/lib/dataChanged/`. See [event-bus.md](../event-bus.md).
- Read or write nudge events: the `nudges` slice (`recordNudgeShown`, `recordNudgeOutcome`), never `@goodboy/db` from a hook.
- A value that belongs to one workspace or one project: `workspace_values` and `project_values`, read and written through `queries/entity-value.ts` in `@goodboy/db`. Its key is registered there (`WORKSPACE_VALUE_KEYS`, `PROJECT_VALUE_KEYS`), the row goes when the workspace or the folder goes, and the store caches it in `workspaceValues` when a screen needs it live. Never build a `settings` key from a workspace, project or session id: the `entity-keyed-setting` ratchet counts the builders left and only falls.
- A clock that keeps counting: `useNow`, see [Dates and durations](#dates-and-durations).
- A highlighted row in a listbox: `useListboxCursor({ ids, listRef, listboxId, defaultId })` in `shared/hooks/` keeps the selected id, clamps `move({ delta })`, names each option and scrolls the active one into view. The command and search modes each keep their own key switch and never write the cursor again.
- Async work with a cap: `runWithLimit({ tasks, limit })` in `shared/utils/`; there is no second pool. A last assistant message of an agent transcript is `lastAssistantMessage({ events })` in `shared/utils/`, read by both the report and the wireframe context builders.
- Poll on a timer: `usePoll({ run, everyMs, gate, isEnabled })` in `shared/lib/usePoll/`, and `startPoll({ run, everyMs, gate, isImmediate })` beside it for code outside a hook. A `visible` gate runs only while the window is visible (`focused` also needs focus) and runs again when the window returns; `always` is for heartbeats and watchdogs that must tick in a hidden window. It clears its timer and listeners when stopped. No product code calls `setInterval` itself: the `raw-set-interval` ratchet counts what is left (the mock scenes) and only falls. Several screens that poll the same data share one poll, as `useProjectGitStatuses` does.
- Markdown as plain text: `shared/utils/plainText.ts` uses `inlineMarkdownText` with `shouldStripUnmatchedMarkers` to remove stray delimiters from text nodes before flattening. Code spans keep their literal values, including identifiers such as `__init__.py`.

## Git status of a worktree

`store/runtime/worktreeStatuses/cache.ts` holds the git status of each worktree.
Slices refresh it, and the `useWorktreeStatuses` hook reads it. Nothing else
reads that fact: `worktree-status-reads-go-through-the-cache.test.ts` fails on a
new direct call of the `worktreeStatus` command.

- `read({ key, freshness })` answers `known` (the status and the time of the
  read) or `unknown` (never read, failed, or older than the freshness asked for).
- A flow that must see the repository now calls `readWorktreeStatusNow`, which
  reads again and shares the answer with every surface.
- Reads asked while a batch is pending join it. The batch lands at once, when its
  last answer arrives or 1500 ms after it opened, so no surface shows a set half
  old and half new. A read still out lands alone when it answers.
- `behindBranchesOf` counts nothing until every target of the set is read, and
  `useWorktreeStatuses` drops a shown status whose base branch changed until the
  new read lands.
- An answer that lands after `resetWorktreeStatusCache` is dropped.

## Where a preference lives

Where a preference is stored depends on what it describes, never on who wrote it. Memory of this window or this machine (a sidebar width, a fold, a sort) is browser storage through `persistedPref`. A choice that is global to the app is one row of the `settings` table; the store keeps it in `settings`, boot reads the keys it needs in one call, `getSettings({ db, keys })`, and `saveSetting` writes it. A value that belongs to one workspace or one folder is a row of `workspace_values` or `project_values`, through `queries/entity-value.ts`. A new preference picks one of the three and never a second copy in another.
[add-a-setting.md](../recipes/add-a-setting.md) has the steps for one a person
sets on a screen.

## Dates and durations

Dates, times, durations and ages live in `shared/utils/time/`, one file per formatter: `formatClock` (14:30, 24 hour), `formatDayMonth` (Sep 29), `formatDate` (Sep 29, 2026), `formatDateTime`, `formatWeekday`, `formatDuration` (1h 5m), `formatSpan` (5m), `formatAge` (5m ago), `formatAdaptiveAge` and `dayLabelOf` (Today, Yesterday, a weekday, then a date; `casing: 'inline'` lowercases the first two inside a sentence). `formatIntl.ts` holds the only `Intl.DateTimeFormat` call: it pins `en-US` and a 24 hour clock, so the output never depends on the machine locale. A relative label takes `now` from `useNow` (`shared/hooks/useNow`) so it keeps counting, and a day title takes it from `useDayClock` (`shared/hooks/useDayClock`), which ticks at local midnight so Today becomes Yesterday on its own; `RelativeTime` does that for a bare label. An age in words always comes from `formatAge` or `formatAdaptiveAge`; the `hand-written-age` ratchet counts a hand-written "ago". Never call `toLocaleTimeString`, `toLocaleDateString` or `Intl.DateTimeFormat` in a feature.
