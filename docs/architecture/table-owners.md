# Table owners: who writes each table

> **Read this when** you add a table, a table gets a new writer, Rust or
> TypeScript gains a write on a table, or you rename a column Rust reads.
> **Not for** adding the migration itself, see
> [recipes/migration.md](../recipes/migration.md), or how migrations run, see
> [migrations.md](migrations.md).

To look up one table, run ``grep -A8 '^- `agents`' docs/architecture/table-owners.md``.

## The rule

Each table has one writer, and the default writer is `packages/db`: the
migrations, the schema tests and the queries live there, and the frontend
reaches SQLite through them. The owner defines the columns, the migrations,
the row type and every write; the other side reads with a query that names its
columns and never writes outside a listed exception.

Rust writes a table only when the write must happen without the webview or
inside one Rust transaction: the backup import, a project move, the permission
audit, integration credentials, the budget checks, the recorder, and the work
ledger (a script run is born in a Rust process, so Rust writes its row once,
whatever the number of windows). The unit is the command or the transaction,
not the table.

- **Agent operations** stay with the agents: the routing gate, the fan-out of
  a delegated batch and the status stamps are guarded statements in
  `packages/db/src/queries/agent-write.ts`, and a workflow save is one
  transaction in `saveWorkflow`.
- **A column both sides must agree on** (a status word, a kind) is a constant
  with a twin in the other language;
  `apps/desktop/src/__tests__/regressions/rust-twin-constants.test.ts` fails
  when they differ.
- **Migrations stay in TypeScript.** Rust carries no second copy of the
  schema.
- **Rust reads tables it does not own.** Before you rename or drop a column,
  grep the table name in `apps/desktop/src-tauri/src/` and change those
  queries in the same commit.

## The ratchet

`packages/db/src/migrations/rust-writer-map.test.ts` reads the map below and
guards both directions. Its counts only fall: remove a line when a write moves
behind its owner.

- It fails when Rust's production SQL gains an `INSERT`, `UPDATE` or `DELETE`
  on a `ts` table beyond `RUST_WRITES_TO_TS_TABLES`.
- It fails when a query in `packages/db/src/queries/` gains one on a `rust`
  table beyond `TS_WRITES_TO_RUST_TABLES`.
- It fails on a table the map does not name, so a new table goes in the map
  first.

## The map

One line per table, in order of name: the table, its writer (`ts` is
`packages/db`, `rust` is the desktop shell), then what is worth knowing. A
table with nothing after it has no exception.

- `acp_agents` (ts): An agent the user runs over the Agent Client Protocol:
  name, command and a JSON list of arguments. The store loads them into
  `MODEL_CATALOGS.acp`; Rust only receives the command at spawn.
- `agent_handoffs` (ts)
- `agent_queued_messages` (ts)
- `agent_turn_picks` (ts): One row per agent turn whose model has a known cause,
  written by `recordTurnPick` after the span: `lead`, `fallback` (the guard
  replaced the pick of the Lead), `pinned` (a role pin or a lock) or `best` (no
  pick named). Goes with its span.
- `agent_turn_spans` (ts)
- `agents` (ts): Through `agent-write.ts`; Move to Auto inserts the Auto agent
  in its transfer. `mount_id`, `branch` and `project_id` are written once at
  insert, from that worktree row when it exists. Removing the worktree sets
  `mount_id` to NULL and keeps the rest, so a run keeps its branch.
- `artifact_comments` (ts)
- `artifact_provenance` (ts)
- `artifact_revisions` (ts)
- `auto_artifact_versions` (ts)
- `auto_artifacts` (ts)
- `auto_attempts` (ts)
- `auto_delegations` (ts): One row per child the Lead delegates
  ([auto.md](../auto.md)). `spawned_by_run_id` holds the Lead run that admitted
  it; continue and adopted rows keep it NULL.
- `auto_attachment_resolved` (ts): One row per image of a Lead chat that an
  agent addressed or the user marked done
  ([attachments.md](../auto/attachments.md)). Absent means open. Goes with the
  tree.
- `auto_grants` (ts): One row per ask of a Lead for a dependency, a protected
  file or a pull request. Goes with the tree.
- `auto_outbox` (ts)
- `auto_reservations` (ts)
- `auto_trees` (ts): The Auto tree registry (`store/runtime/auto/`,
  [auto-tree-registry.md](auto-tree-registry.md)).
- `browser_tabs` (rust): `browser/tab_rows.rs`. Url and title only, never
  cookies or page content ([tab-rows.md](../browser/tab-rows.md)). Rows of a
  session go with it; a pin goes with its project.
- `browser_visits` (rust): `browser/visit_rows.rs`. Url, title and last visit,
  at most 200 per session. Goes with the session, and with its tab rows on
  archive.
- `budget_alerts` (rust): `budget.rs`
- `budget_rules` (rust): `budget.rs`, and the backup import
- `calendar_roles` (ts): How each calendar of a source shows: show, busy, focus
  or hide (`queries/calendar-source.ts`). A calendar with no row shows. Goes
  with its source.
- `calendar_sources` (ts): One row per connected source: the calendars on this
  Mac, at most one, or a calendar link. Holds a label and the link host only;
  the link stays in the Keychain ([calendar-sources.md](calendar-sources.md)).
- `chat_message_attachments` (ts): Go in with their message through
  `insertChatMessage`. Rust reads them to build the image root of a turn.
- `chat_messages` (ts)
- `chat_session_links` (ts)
- `chats` (ts)
- `context_slot_history` (ts)
- `context_slots` (ts)
- `custom_providers` (ts)
- `custom_provider_models` (ts)
- `deleted_branches` (ts)
- `diff_comments` (ts)
- `file_versions` (ts)
- `github_pr_cache` (ts)
- `goal_attachments` (ts)
- `handoff_prompts` (ts)
- `history_plans` (ts)
- `integration_bindings` (rust): `integration_credentials.rs`, and the backup
  import
- `integration_credentials` (rust): `integration_credentials.rs`, and the backup
  import
- `integration_drafts` (ts): Exception: the query bridge saves a draft an agent
  proposes (`query_bridge/dispatch.rs`).
- `limit_continuations` (ts): `replaceLimitContinuation` in
  `queries/limit-continuation.ts`. One row per agent stopped at a usage limit:
  the message to send again, the reset time and whether it is offered, scheduled
  or starting. Never holds an over budget choice or a one time permission. Goes
  with its agent and its session.
- `mail_accounts` (ts): `queries/mail.ts`. One row per connected mailbox:
  address, host, port, `source` (`imap` or `mac`) and `mac_id`, the id of the
  account in the Mail app. An app password stays in the system password store, a
  `mac` row has none, and no mail text reaches the database.
- `mail_hides` (ts): What the person hid from Mail: a sender, a pile or a zone.
- `mail_marks` (ts): Done, later and seen, keyed by a hash of the mail row.
  Holds no subject and no address.
- `mail_workspace_accounts` (ts): Which mailboxes a workspace shows. A merge
  moves them to the target.
- `meeting_captures` (rust): One row per recording, written by the recording
  code. Goes with its meeting by cascade, which is a foreign key action and not
  a counted write.
- `meeting_reports` (ts): `queries/meetingReport.ts`. At most one saved report
  per meeting: provider, model, the words sent, the question asked, the sections
  chosen, the summary, the decisions and the actions. Goes with its meeting.
- `meeting_search` (ts): The search over titles, reports and transcript lines of
  meetings, apart from `search_index` so that no meeting text shows in the
  search of the app. Only Fido asks it, through `searchMeetings` in
  `queries/meetingSearch.ts`. It deletes for real (`secure-delete`), so a
  deleted transcript leaves no word in it.
- `meeting_search_docs` (ts): One row per text in `meeting_search`, tied to its
  meeting, report or line by a cascade, so a delete takes the text out and Undo,
  which writes the rows again, brings it back. Triggers keep it current for the
  writers in Rust too. `fillMeetingSearch` adds the meetings older than the
  search on the first question, a few at a time: one with a `title:` row is
  done, unless an old recording moved to it and its lines are still missing.
- `meeting_segments` (rust): The transcript lines, written by the recording
  code. Goes with its capture.
- `meeting_speakers` (ts): `queries/meetingSpeaker.ts`. The name given to a
  speaker key in one meeting. No voice data is stored. Goes with its meeting.
- `meetings` (ts): `queries/meeting.ts`. One row per meeting that holds notes, a
  recording or a report: the calendar source, the event and the original
  occurrence, the title and times at that moment, the Ask choice and the keep
  date. Not owned by a workspace. A calendar source that goes sets its link to
  NULL and keeps the meeting
  ([why](../traps/database.md#a-calendar-source-delete-rewrites-a-colliding-meetings-event-id)).
- `messages` (ts)
- `mount_operations` (ts): Exceptions: a project move rewrites the paths in the
  log, and the query bridge writes it (`query_bridge/mount.rs`).
- `mount_pr_links` (ts)
- `notifications` (ts)
- `nudge_events` (ts)
- `open_questions` (ts)
- `permission_audit_log` (rust): `permissions.rs`, at hook time
- `permission_audit_retry` (rust): `permissions.rs`
- `permission_rules` (rust): `permissions.rs`, and the backup import
- `plan_consumptions` (ts)
- `pr_review_drafts` (ts)
- `pr_series` (ts)
- `pr_series_members` (ts)
- `project_relocations` (rust): `project_relocation.rs`
- `project_scripts` (ts): Exception: the backup import.
- `project_sentry_links` (ts)
- `project_values` (ts): Per-folder values (`folder.purpose`, `folder.git`),
  keys registered in `queries/entity-value.ts`; deleted with the project. The
  backup does not carry them.
- `projects` (ts): Exceptions: the backup import and a project move.
- `provider_credentials` (ts)
- `provider_limits` (ts)
- `provider_runs` (ts)
- `reminders` (ts): `queries/reminder.ts`. Reminders, to dos and notes of a
  workspace: a time, or a trigger with the session, pull request or event it
  waits on. A to do or a note has the trigger `none`, and may link a repository
  and a meeting (NULL when the meeting goes). `listReminders` reads only the
  `reminder` kind. `repeat_rule` is NULL for one time. Done and its undo only
  write when the row is still in the state they expect. A workspace merge moves
  them to the target.
- `resolve_attempts` (ts): Exception: a project move rewrites `worktree_path`.
- `resolve_batches` (ts)
- `resolve_candidate_items` (ts)
- `resolve_candidates` (ts): Exception: a project move rewrites `worktree_path`.
- `resolve_check_runs` (ts)
- `resolve_imports` (ts)
- `resolve_publication_threads` (ts)
- `resolve_publications` (ts): Exception: a project move rewrites
  `worktree_path`.
- `resolve_queue_items` (ts)
- `resolve_threads` (ts)
- `retained_worktree_paths` (ts): Exception: a project move rewrites the paths.
- `schema_migration_segment` (ts)
- `schema_version` (ts)
- `search_docs` (ts)
- `search_excluded_projects` (ts)
- `search_index` (ts)
- `search_index_state` (ts)
- `security_findings` (ts)
- `session_artifacts` (ts)
- `session_budgets` (rust): `budget.rs`
- `session_context_items` (ts): Learnings and role notes. They outlive the
  session; only a workspace delete removes them.
- `session_decisions` (ts)
- `session_dock_grids` (ts): Dead: nothing reads or writes it. The dock lives
  under `shell.dock` in `workspace_values`.
- `session_events` (ts)
- `session_external_tasks` (ts)
- `session_workflows` (ts)
- `session_worktrees` (ts): Exception: a project move rewrites the paths.
- `sessions` (ts)
- `settings` (ts): Exceptions: the backup import and the restart marker
  (`restart_marker.rs`).
- `skills` (rust): Dead: the feature is gone. Only the backup import
  (`config_export/apply.rs`) and a project move still write it, and the rows
  stay for a downgrade.
- `step_library` (rust): `workflows.rs`.
- `steps` (ts): `saveWorkflow`. Exception: the backup import.
- `team_agent_writes` (rust): One row per reply or reaction an agent sends with
  the person's Slack key: the ids, the newest message before it, how far the
  person had read, the emoji and the name of the agent, never the words.
- `team_channels` (ts): One row per followed channel, per person on one Slack:
  `start_ts` is what counts as read since the follow, `read_ts` how far the
  channel and its replies were read (`0` until the first pass is over). Both
  only grow.
- `team_marks` (ts): Seen, done, later and waiting on a thread, per person on
  one Slack, by id and time. `last_ts` keeps the larger text; only an undo
  writes an older one back. The trigger `team_rows_leave` on
  `integration_bindings` deletes the rows of the three `team_` tables when the
  last binding of that person goes, whoever deletes it: a migration that
  rebuilds `integration_bindings` creates it again.
- `telemetry_records` (ts)
- `thread_reads` (ts): One row per review thread shown in the Comments tab. Goes
  with the session.
- `turn_admissions` (ts): One row per agent between the claim of a turn and its
  spawn ([turns.md](../turns.md)). `turn_spawn` refuses a run whose row is gone.
  Goes with the agent.
- `turn_events` (ts)
- `turn_file_sets` (ts): One row per writing turn and git mount, written when
  the turn ends (`recordTurnFileSets`).
- `voice_history` (ts): Dead: `voice_turns` replaced it and holds a copy of its
  rows. Nothing writes it, and no migration drops it yet.
- `voice_threads` (ts): `saveVoiceThread` in `queries/voice-thread.ts`. One row
  per voice conversation: a short summary, the things talked about (kind, id,
  label) and the last six turns as text. Never audio. Keeps the newest 20 per
  workspace.
- `voice_turns` (ts): `saveVoiceTurn` in `queries/voice-turns.ts`. One row per
  spoken or typed phrase: the words, the languages, the place, the outcome, the
  steps with the ids each touched and the call that undoes it, and the items
  Fido showed. Never audio. A turn that read untrusted text is marked tainted.
  Keeps the newest 1,000 per workspace; rows copied from `voice_history` have no
  workspace and show in all. A running turn at boot reads `stopped`.
- `voice_watches` (ts): `saveVoiceWatch` in `queries/voice-watches.ts`. One row
  per watch: the condition, the step to run when it holds and its state. Goes
  with its turn and its workspace.
- `work_events` (rust): `work_ledger.rs`. One row per script run, started and
  then ended by `scripts.rs`. `run_id` is unique, so a second window never
  writes a run twice. `kind` has no CHECK list: `queries/work-events.ts` holds
  the kinds and drops one it does not know. Goes with the session.
- `workflows` (ts): `saveWorkflow` and `removeWorkflow`. Exception: the backup
  import. A save that leaves out `entry_check`, `stop_rule`, `then_suggest_id`
  (no foreign key, a missing one reads as none) or `is_order_kept` keeps the
  stored value. NULL is never set, which the seeder fills on a built in, and
  empty text is cleared.
- `workspace_profiles` (ts): Exception: the backup import.
- `workspace_starred_issues` (ts)
- `workspace_values` (ts): Values per workspace, such as `auto.level`, with the
  keys registered in `queries/entity-value.ts`. Goes with the workspace.
- `workspaces` (ts): Exceptions: the backup import and the override columns,
  which have one writer, `patch_workspace_overrides` in `settings_overrides.rs`.
  It writes only the columns a patch names, refuses a value the column does not
  allow, and returns the stored row; `packages/db` only reads them.
- `worktree_roots` (ts): Exception: a project move rewrites `repo_root`.
