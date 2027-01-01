# Traps in SQLite, migrations and Impact reads

> **Read this when** you write a migration, rebuild a table, touch the search
> index, the webview SQL authorizer or an Impact query. **Not for** the
> migration steps ([../recipes/migration.md](../recipes/migration.md)) or
> the runner ([../architecture.md](../architecture.md) → Database migrations).

## Schema and migrations

### Migration versions form one contiguous range

`registry.test.ts` requires versions contiguous from 1. Two open pull requests that each add a migration merge in numeric order; the higher one first leaves a gap and turns `main` red. Renumbering is in [architecture.md](../architecture.md) → Database migrations.

### A shipped migration's SQL is pinned by hash

Every migration is pinned by hash in `SHIPPED_MIGRATION_SQL_SHA256` (`registry.test.ts`), a new one in the change that adds it. Until its release ships, a change needs the new hash pasted there; after, it is immutable.

### `DROP TABLE` keeps the views that read the table

SQLite drops a table a view reads and keeps the view; the next `ALTER TABLE ... RENAME`, on any table, then fails with `error in view <name>: no such table`. A reset that drops tables one by one strands `live_agents` (m156), and the replay dies at m015's rebuild. Reset with `reset_database` in `db.rs`, never a `DROP TABLE` loop. The launch check that heals such a file also needs a missing core table, because a broken view alone is no proof of a wipe and resetting would erase a live database.

### A table rebuild drops its search triggers

The search index (m211) is fed by triggers on fourteen source tables, listed in m211 and its test. A rebuild (`CREATE ..._new`, `DROP`, `RENAME`) drops the dropped table's triggers, so the migration recreates them; `m211-search-index.test.ts` fails on a missing one. A trigger body reads only its own row and the `search_*` tables: naming another source table breaks that table's next rebuild rename, like a view.

### A calendar source delete rewrites a colliding meeting's event id

`meetings.source_id` is `ON DELETE SET NULL`, and a partial unique index allows one unbound meeting per event and occurrence. Two sources that each held a row for the same occurrence would make the second disconnect fail on that index. The trigger `meetings_survive_their_source` (m248) suffixes the colliding meeting's `event_uid` with `#` and its id before the source goes, so the meeting and its transcript stay. The trigger names `meetings`, so a rebuild of `meetings` or of `calendar_sources` recreates it, as in the search trigger trap above.

### An `auto_*` rebuild turns foreign keys off

A rebuild of `auto_delegations` runs inside `PRAGMA foreign_keys = OFF` (m263 is the one to copy), or the drop cascades into `auto_attempts`. Every `auto_*` rebuild does the same, and its test counts the child rows before and after.

### The webview SQL authorizer sees what SQLite runs inside a statement

A write to a searchable table fires the triggers, and the full text index reads `PRAGMA data_version` inside the statement. The authorizer in `db.rs` sees a window pragma there, so a pragma missing from `ALLOWED_PRAGMAS` fails a plain `DELETE` ("authorization denied"), and the boot hygiene `DELETE` on `github_pr_cache` fails every launch. SQLite also runs `PRAGMA quick_check` inside `ALTER TABLE ... DROP COLUMN`, which older migrations use on a fresh install's first boot.

A new window pragma or indexed table needs a `db.rs` test that writes through `run_webview_sql` on the migrated schema. `webview_sql_runs_every_migration_from_an_empty_database` replays `test_support/migrations.json` under the authorizer, and `packages/db/src/migrations/migrations-fixture.test.ts` fails when that file falls behind.

## Impact reads

### Impact counts deleted sessions on purpose

A session delete is soft: `purgeSessionForDelete` frees the transcript, file versions, slots, decisions and images and keeps the row with `deleted_at`. Never add `s.deleted_at IS NULL` to `packages/db/src/queries/impact.ts` or `impact-pull-requests.ts` (`impact-lifecycle.test.ts` fails); the `a.deleted_at` filters stay, as they mean agents removed from a workflow. Windows and durations read `COALESCE(last_activity_at, updated_at)`, and the purge keeps `updated_at`, so a session deleted today stays in its last activity's window.

### Boot hygiene prunes by age only what nobody reads back

`runDatabaseHygiene` never deletes a row that holds spend (`spendHistory.test.ts`). Impact **All time** and the session limit in `budget.rs` sum `telemetry_records` with no window, and agent, model and coverage rows read them one by one. `agent_turn_spans` say which role and workflow run a cost belongs to, so `mergeWorkspaces` moves them before it deletes the source workspace. `reconciled` `auto_reservations` are what a Lead run spent and what its cap counts, also after it stops. It deletes accepted or dropped `auto_outbox` rows and `released` `auto_reservations` older than 30 days, only of a tree that is `finished` or `stopped`. `messages`, `session_decisions` and `agent_handoffs` never go by age: they go with their session and the tombstone sweep. A new prune on a table that a total reads (`summarizeSessionTelemetry`, `budget.rs`) changes that total, so check the readers first.

### Green first time reads the Lead's delegations

`getModelOutcomes` (`packages/db/src/queries/model-outcomes.ts`) reads `auto_trees`, `auto_delegations` and `auto_attempts`, which no prune touches by age. A prune added there shortens its All time (`model-outcomes.test.ts` runs hygiene 200 days later). Three fields mislead:

- `routing_json.$.model` is the catalog key (`sonnet-5.5`), `agent_turn_spans.model` the name the CLI got (`claude-sonnet-5-5`). Join a delegation to its turn through `auto_attempts.run_id`, never by model.
- `settled_at` is when the batch joined, not when the work ended. Order work by `auto_attempts.started_at` and `ended_at`.
- `outcome = 'failed'` with no `run_id` on any attempt is an agent that never started, so no model ran.

### Impact never reads `github_pr_cache`

Boot hygiene (`runDatabaseHygiene`) deletes cache rows whose branch has no live session, which is exactly the shipped work. Merged pull requests come from `mount_pr_links` and `pr_merged` session events, keyed by host, repository and number. A detached project deletes its mount and links, so the same cleanup writes a `pr_merged` event for each merged link without one (`backfillMergedPullRequestEvents`). A merge done in Goodboy carries host and repository (`mountPrEventPayload`), so it and the observed transition dedupe to one event.

### Impact settles a live mount only through the sweep

Only `sweepRequests` settles a live attached mount, never a link write. `refreshDormantPullRequests` writes links straight to the database and the sweep compares against the stored link, so a link it settled first would skip a live worktree's merge cleanup proposal. `listDormantOpenPullRequests` keeps to archived or deleted sessions and detached mounts.

## Chat history

### The chat on screen is `turn_events`, not `messages`

The transcript, the text history a provider replays and the kickoff check all read `turn_events`. `messages` holds what the user sent and the final reply of each turn. Search, run outcomes and review replies read it, and no chat draws it. So a prune of `turn_events` empties the chat even though `messages` stays. `pruneClosedChatEvents` therefore touches only sessions with `archived_at` or `deleted_at` set, counts the 90 days from that moment, and counts only their rows toward the limit, which never touches a session closed in the last 30 days (`closedChatEvents.test.ts`). A session of a disconnected workspace is still open.

`hasTrimmedTranscript` finds a chat that lost its start by comparing the first message with the first event, so a new way to delete `messages` or `turn_events` alone changes what the chat says.
