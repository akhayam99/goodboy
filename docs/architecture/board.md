# The Board

> **Read this when** you change the lanes of the Board, a card, the motion of
> cards, the first paint or the merge train. **Not for** Home, see
> [home.md](board/home.md), why a session needs you or stops needing you, see
> [attention.md](board/attention.md), or what a person sees, see
> [the guide](../features/board.md).

The code is in `features/workspace/components/StageBoard/`, `features/board/`
and `shared/components/BoardCard`.

## Pages

- [home.md](board/home.md): the two sentences of Home, the request between them,
  the start box, the last five sessions.
- [answers.md](board/answers.md): the five seconds an answer waits, and how it
  reaches the agent once.
- [attention.md](board/attention.md): what counts as needs you, when a merge or
  a later run ends a failure, the same count in Rust.

## Lanes

- `boardByStageOf` takes every session `attentionCountOf` counts out of the
  lanes. A quiet reason stays in its own lane: `review` when the session has a
  pull request, else `building`, shown as **Open**.
- `NeedsYouCards` draws one card per session that needs you. `BoardLanes` hands
  them to the running `StageColumn` as its `lead` and adds them to its count. A
  click goes through `openAttentionTarget` with no reason, so it lands on the
  Overview, and another workspace goes through `attentionTargetChannel`.
- `boardLayoutOf` gives four lanes and their width, or four that scroll when one
  would fall under `BOARD_LANE_MIN_REM`.
- A done or archived lane draws 50 cards (`LANE_WINDOW`). Selection reads the
  whole list, a folded archive too, so Select all never misses a session.
- `loadArchivedSessions` serves its cache and reads again only when the window
  takes focus. A read that overlapped an archive, a restore or a delete is
  dropped (`archivedCacheVersion`), or the older read would undo the action on
  screen.

## First paint

- `setCurrentWorkspace` shows the sessions before `openWorkspaceDetail` reads
  the folders, the saved requests and the agents left running.
  `unplacedSessionsOf` names the sessions whose lane that read can still change.
  They show as `CardPlaceholder` and stay out of every count, so no card jumps.
  The list empties when the read ends, a failed one too.
- `boardReady` is set with the rows, never by the sweep of the pull requests.
  While a host has not answered, the card adds no line, so it does not grow and
  shrink on load.
- `loadWorkspaceFacts` reads the open questions, the dismissed suggestions and
  the Lead trees that are not at rest in one query each, and lands them with
  `boardReady`. Each fact keeps its own failure. `BoardFactsFrame` shows
  `workspaceFactsError` with **Retry**.
- `loadWorkspaceMountHistory` reads the removed mounts and the links of every
  branch, so a cold board sees the request of a deleted branch.

## Cards

- `useCardStory` says what a card tells. `BoardCardLines` stacks the title,
  `CardMetaLine` and `CardNowLine`, for a session card and for a needs-you card.
- **The line about now.** `cardNowOf` reads `attentionWordsOf` and the tone of
  `ATTENTION_REASON_META`, so a new reason needs no second table. `cardLineOf`
  decides which action its words press and which one stays beside them.
- **What an agent does.** `useFleetPhrase` reads `live_work` for every session
  in one call that all its readers share, on `work-changed` or every
  `FLEET_EVERY_MS`, only while the window shows. A phrase stays `FLEET_MIN_MS`,
  and only the newest waiting one follows. A failed read keeps the last line.
- **Size and checks.** `useSessionDiffTotal` reads three folders at a time and
  again when a turn ends, never on a timer. If one folder can't be read the card
  shows no size, since a partial sum would be wrong. `checksSummaryOf` counts
  the checks only when the runs of that same pull request are loaded.
- **Several pull requests.** `sessionStageRequestOf` returns the live ones, then
  merged, then closed. `deriveSessionStage` owns the share: merged over merged
  plus live. The disc of the sidebar, the card and the phone read it.
- **Two Leads held at once.** `attentionPlace` opens the held one first.
- **Where a click lands.** The card opens the Overview (`lensPlace`). Only the
  line about now, a request number and a quick action open their own place.
- **Rename.** `renameTask` writes first. A failure keeps the old title and
  leaves the field open.
- **Mark as read** stamps the agents that finished by `seenUpTo`, the newest
  finish the log shows (`markAllAgentsSeen`), so a reply that landed after it
  stays unread. It writes first and announces `agent-seen`. The loaders drop a
  late answer (`createLatestOnly`), and a seen or unseen write cancels the reads
  in flight.

## Motion

- `StageColumn` draws its cards through `useListMotion`. A reset of the view, a
  change of more than 20 cards and reduced motion update in place.
- A card that changes lane slides there (`useLaneTravel`), with fewer than
  `LANE_TRAVEL_MAX_CARDS` on the board and both places in view.
- While another page covers the Board a card changes lane at once. A hidden page
  runs no timers, and the old card would stay.
- `PaneSwap` keeps the Board mounted under the session, so it comes back with
  its scroll and its selected cards and without a new read. It keeps each offset
  by itself, because a hidden layer has no scroll. `Activity` runs the effect
  cleanups of a hidden layer, so the hover card closes there.

## Merge train

- `mergeOrderOf` proposes the order from `readyCarsOf`: the mount, the base
  branch and the file count of a cached view.
- `startMergeTrain` keeps one `mergeTrain` in the store, so the line survives
  leaving the Board. A second start answers `busy`. The train lives in the
  window that started it.
- `mergeInOrder` serves the train and `mergeSeriesInOrder`. It reads each
  request again before it updates or merges it, rebases the next branch on the
  base of its own request when the repository moved, and waits for checks if the
  request had some (`MERGE_WAIT`). A read after `mergePr` confirms the merge
  landed.
- A conflict goes to the Lead (`resolveRebaseWithAuto`). Every way to stop has
  its case in `mergeInOrder.test.ts`.
- **Merge when checks pass** is GitHub only (`canMergeWhenGreen`). It hands the
  merge over with the head the person reviewed (`--match-head-commit`).
