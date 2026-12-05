# Versioning

> **Read this when** you pick the number for the next release or wonder why a
> pull request waits for a minor release. **Not for** the release steps
> themselves ([release-command.md](release-command.md)).

Goodboy is on `0.x`. The number tells you one thing: can you go back to the
version you had before?

## Patch: you can go back

A patch release (`0.5.0` to `0.5.1`) is anything you can undo by installing
the previous version. New features, fixes, and redesigns are patches. So is a
removed screen, because the previous version brings it back.

Patch is the default.

A patch never writes data the patch before it cannot read. A new word stored in
a row, a new state value or a new setting key waits for a minor release, or
ships in a patch only when the previous patch already reads it. A test that
pins a stored sentence moves in the same change, and the changelog says what
an older build shows for the new data.

## Minor: a one-way door

A minor release (`0.5.x` to `0.6.0`) holds at least one change the previous
version cannot live with:

- a database migration
- a new on-disk format, a file under `~/.goodboy` that older builds cannot
  read
- a higher minimum version for an agent CLI

An older build refuses to open a database that a newer one migrated. It shows
a screen that offers to restore the copy taken before the migration, or to
quit. See [architecture.md](architecture.md) → Database migrations.

## State outside SQLite

Database migrations have a runner, a backup and convergence tests. State kept
anywhere else has none of that, so it follows one rule. It covers browser
local and session storage, the keychain, files under `~/.goodboy` or inside a
repository checkout, and settings keys.

A change that moves, renames or reshapes such state:

- reads the old shape for two minor releases after the one that writes the new
  shape, and writes only the new shape;
- names the release that stops reading the old shape, in the code and in the
  doc that owns the state;
- ships a test that boots from the old shape and finds the same value in the
  new one;
- counts as a one-way door when an older build cannot read the new shape (add
  the `One-way-door:` line below).

## Retired state

A state shape that Goodboy still reads, or that it stopped reading, has a row
here. The row names the release that writes the new shape and the release that
stops reading the old one. `legacy-state-sunset.test.ts` fails when the
running version reaches that release while the row is still listed: remove the
read in the code, then delete the row.

| State                                                                                           | Old shape                                               | New shape written since | Old shape read until (excluded) |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------- | ------------------------------- |
| Older runs: `session_workflows` rows with an unfinished step or an orchestrator with no outcome | open, so Continue and Start finish it on the old engine | 0.49.0                  | 0.51.0                          |
| Saved dock grid: `session_dock_grids` rows with no bottom region                                | version 2                                               | 0.51.0 (version 3)      | 0.53.0                          |

Older runs: boot retires each open one created before the first 0.49.0 launch
(`retireOpenWorkflowRuns`, called from `store/slices/boot/retireOlderRuns.ts`)
and skips its pending steps. The row stays in the database with the stop kind
`retired`, reads "Older run, read only" and offers no restart. Its steps keep
the statuses they had, and the stored error and reason stay. Remove the call,
the query, the `retired` kind and this row in 0.51.0.

Gone already, listed because their rows or keys stay behind:

- The companion pairing file `~/.goodboy/companion.json` no longer reads the bare
  `allow_list` of phone keys since 0.45.0. A file that still holds one lists no
  paired phone, and each iPhone pairs again.
- A stored session dock grid of version 1 (three tools, written until 0.43.0) is
  not read since 0.45.0. That session opens with the default layout, and the row
  stays in the database.
- A Lead `user` outbox row with no `origin` (written until 0.43.1) shows no note
  since 0.45.0. The row stays in the database.
- The settings `runs.defaultShape.<workspaceId>` and
  `runs.defaultShape.session.<sessionId>` (Start as in Run defaults, written
  until 0.39.0) are not read since 0.41.0. A saved `lead` or `plan` no longer
  hides the workflow suggestion or sets the session to After the plan; the
  Plan row of the start form chooses per run. The rows stay in the database.
- The local storage keys `goodboy:right-drawer-width:v1`,
  `goodboy:reader-drawer-width:v1` and `goodboy:browser-drawer-width:v1` no
  longer start a dock column or a detail panel since 0.42.0. A column with no
  width saved on the session grid (`session_dock_grids`, written since 0.40.0)
  and a detail kind with no width of its own start at their tier default. The
  keys stay the width of the one dock a page without a session grid shows.
- The sidebar is gone in 0.40.0. The local storage keys
  `goodboy:left-sidebar-width:v3` and `goodboy:sessions-sidebar-collapsed`
  (written by 0.39 and earlier) size and fold nothing since 0.40.0: the places
  rail has no width and no fold. Neither key is deleted, so a return to
  0.39 finds its sidebar as it was. `restore-previous-build.test.ts` boots from
  a folded sidebar 320 wide and finds the rail at 64px with both keys untouched.
- The Skills feature is removed in 0.31.0, with the `<project-root>/.kay/skills`
  read. Skill files in a project folder are no longer scanned or run. The
  `skills` tables stay in the database so a downgrade still finds them.
- The setting `context.roleMap` (introduced in 0.16.0) switched the role map off
  for a person who edited the database by hand; no screen set it. It is not
  read since 0.28.8, a stored `false` changes nothing, and the row stays in
  the database untouched. `store.sqlite-context-items.test.ts` boots from that
  old value.

A change to derived state that reshuffles what an existing user sees, such as a
lane or a sort order computed on launch, carries one line in the changelog.

## How a one-way door is spotted

- A new migration file under `packages/db/src/migrations/` counts on its own.
  Pull requests that touch a migration file get the `db-migration` label and
  wait for the next minor release.
- For a new on-disk format or a higher minimum CLI version, add a
  `One-way-door: <what changed>` line to the commit message body.

`node scripts/release-kind.mjs` reads both since the last tag that is not an
rc and prints `minor` or `patch` with the reason. Pass `--requested patch` and
it exits with an error when a one-way door is present.

## Major

`1.0.0` comes only when the owner asks for a major release in those words.
