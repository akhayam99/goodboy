# When a session needs you, and when it stops

> **Read this when** a session counts as needs you and should not, a merged
> branch still asks, or you add a reason. **Not for** the order of the reasons,
> see [identifiers.md](../../concepts/identifiers.md#attention-reasons), or how
> a card draws one, see [board.md](../board.md#cards).

`attentionFactsOf` says which reasons hold, `deriveSessionStage` takes the
first.

## One count

- `attentionCountOf` is the count of the sidebar, the lanes, the Now chip, Home
  and the Dock. `needsYouOf` turns each loud reason into moves, one per open
  question, and each session into one card.
- `pr-approved` stays out and lands in `readyToMergeOf`, which also needs the
  checks to read `success`.
- A reason that sends a banner has `isBlocking` in `ATTENTION_REASON_META`.
- The sidebar and the Dock say "sessions need you", the bell says "notices".
  They are two numbers and never share a name.

## A merge settles a branch

- `isSettledOf` needs at least one branch, and a merged or closed request on
  every one. No request, a failed fetch or an open request is not settled. No
  thread may be in `needs_answer` or `failed`, and no agent may have started
  after the merge.
- `settledAtOf` is the latest merge time. A closed request and a Bitbucket merge
  carry no time, so a failure beside them stays.
- A settled session drops `run-stopped` and `unread-reply` that are older than
  the merge, and the reasons bound to a run while no run is live. Every other
  reason stays, an open question first.
- `sessionSettleOf` reads every mount, removed ones too, with the stored links.
- `liveThreadsOf` is the one filter that drops a review thread whose request is
  known to be merged or closed, or held only by a removed branch. A thread whose
  request is unknown and a note on the diff stay.

## When a failure ends

- `failureStandingOf` reads `Agent` rows, never the times of a turn. A failed
  row ends when its slot ran again and completed, its Lead delegation was
  replaced, or it is older than the settle time. Another agent that finishes
  never ends it.
- A `failure` stop of a run ends when the run goes on or the same step is
  retried and completes (`workflowRunStateOf`).
- A blocked Lead reads as at rest when `isAutoBlockRecovered` finds a later
  delegation for the same role and step that completed. A Lead at its limit
  stays.
- `settleAttention` runs on agent end, merge and archive. It writes `state_kind`
  back from `error` and then runs the sweep of the bell, so the card and the
  bell clear together. A failed write keeps the old state and shows the error.
- `deriveSessionState` keeps the error of any agent nobody can prove over.
  `deleteAgent` and `detachWorkflowFromSession` call the same function.
- `repairErroredSessions` runs once at launch, after the ghost reconcile. It
  leaves `updated_at` and `last_activity_at` alone, or the order of the lists
  would jump, and refuses while an agent runs.

## The same rule in Rust

`attention.rs` counts the workspaces no window shows, with the same rule in SQL
(`LIVE_THREAD_SQL` for the threads). `attention/parity.json` holds the cases and
both sides run them. It lists the reasons SQL counts under `reasons` and the
others under `memoryOnly`: a reason in neither or in both fails the test.

- The window that shows a workspace sends its count to the others on
  `goodboy:attention`.
- `loadOtherWorkspaceScope` loads the mounts, the stored links and the threads
  of each live session of another workspace, so a merged branch settles there
  too.
