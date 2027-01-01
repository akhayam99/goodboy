# Recipe: a database migration

> **Read this when** you add or change a table, a column or a stored value in
> SQLite. **Not for** how the runner works
> ([migrations.md](../architecture/migrations.md)).

## Steps

1. Take the next free number in `packages/db/src/migrations/`. A version is never reused and never skipped. Look at the number again right before the merge: two branches can take the same one, and the second never runs on a machine that ran the first.
2. Create `mNNN-kebab-name.ts` exporting one SQL string named `mNNNName`, and register it in `packages/db/src/migrations/index.ts` with the number from its filename.
3. Never edit a shipped migration; write a new one.
4. Run `registry.test.ts`. It fails and prints the new version's SHA-256 line; paste it into `SHIPPED_MIGRATION_SQL_SHA256` in that file, above the manifest head. A pinned body never changes again.
5. Add or change the queries in `packages/db/src/queries/` and the types in `packages/types`.
6. Regenerate the Rust schema fixture: `GOODBOY_UPDATE_SCHEMA_FIXTURE=1 pnpm --filter @goodboy/db exec vitest run src/migrations/schema-fixture.test.ts`, then commit `apps/desktop/src-tauri/src/test_support/migrated_schema.sql`. Rust tests load it with `crate::test_support::migrated_connection()`; never write a `CREATE TABLE` of a real table by hand in a Rust test. A new string `CHECK` list needs its constant in `check-parity.test.ts`. Regenerate `apps/desktop/src-tauri/src/test_support/migrations.json` the same way with `GOODBOY_UPDATE_MIGRATIONS_FIXTURE=1` and `src/migrations/migrations-fixture.test.ts`. A new table with a `workspace_id` or `project_id` gets its fate on a workspace merge in `queries/workspace-ownership.test.ts`.
7. Squash migrations of the same feature before their first release: one migration per shipped change, not one per commit. A rebuild of a table that an earlier migration of the same unreleased feature rebuilt is one migration.
8. Set `LATEST_MIGRATION_VERSION` in `apps/desktop/src/shared/lib/latestMigrationVersion.ts` to the new number. Boot skips loading the migration chunk when `schema_version` already holds that version; `dbBoot.test.ts` fails when the constant and the registry disagree.
9. If the change moves state that lives outside SQLite, follow [versioning.md](../versioning.md#state-outside-sqlite).

## Label and release

A pull request that adds a file `mNNN-*.ts` gets the `db-migration` label from the `db-migration label` workflow, with nothing to do by hand, and waits for the next minor release ([versioning.md](../versioning.md)). A version above `ALREADY_EXISTS_TOLERATED_THROUGH_VERSION` in `runner.ts` fails on "already exists" instead of skipping the statement, so a new migration cannot lean on that tolerance.

## Test

- A test that migrates a database to your own version and checks the result, and `registry.test.ts`, which pins every shipped body by SHA-256 and compares an upgrade from twelve sampled older versions, plus the oldest and the newest, with a fresh install. The other versions are covered by the pin, not by a run.
- By hand, on real data: run it on a copy of a database with years of rows in it, not only on the fixture. Make the copy with `VACUUM INTO`: copying the file of a running app gives a broken copy. Keep the copy out of the repository and delete it when you finish.
- By hand, half done: stop the app half way through the migration and start it again. It resumes at the part where it stopped ([migrations.md](../architecture/migrations.md#parts-and-statements)), and the unfinished part was rolled back. Then open the migrated file with the version before. It must refuse it with the message for a newer database, and offer the copy. Write in the pull request what a person has to do to go back.

## Docs that move

[table-owners.md](../architecture/table-owners.md) for a new table (one list line with its writer) or a new writer, [versioning.md](../versioning.md#the-one-way-doors-so-far) for the line of the release, and [traps/database.md](../traps/database.md) for a trap.

## Failure-mode rows that apply

Resume after a half run, second window, the rollback copy.

## Guards

`registry.test.ts` (duplicate, gap, filename, SHA pin, sampled convergence), `schema-fixture.test.ts` (the generated Rust fixture is current), `check-parity.test.ts` (CHECK lists against their constants), the Rust schema tests, `pnpm run check:baselines`.
