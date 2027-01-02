# Versioning

> **Read this when** you pick the number for the next release, wonder why a pull
> request waits for a minor, go back to an older version, or change state that
> lives outside SQLite. **Not for** how a release is built
> ([release.md](release.md)).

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

### The one-way doors so far

One line for each release from 0.70 on that closed the way back. A patch gets no
line, and neither does a minor without a one-way door. For an older release, its
section of the changelog says "updates your data in one direction" when it holds
a migration.

| Release | What changed                                                     | What the older build does                                     | Before you go back                   |
| ------- | ---------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------ |
| 0.70.0  | a queued writer waits in the database                            | starts it at once, and is refused because the folder is taken | let the queue empty                  |
| 0.71.0  | migrations m272 and m273                                         | refuses the database                                          | restore the copy                     |
| 0.72.0  | migration m274                                                   | refuses the database                                          | restore the copy                     |
| 0.73.0  | setting key `voice.words`                                        | ignores it, hears learned names as before                     | nothing                              |
| 0.75.0  | setting key `slack.way:<team>:<user>`                            | ignores it, writes drafts without the note                    | nothing                              |
| 0.76.0  | turn event `browser_step`                                        | ignores it, shows no browser steps                            | nothing                              |
| 0.77.0  | setting key `worktree.places`                                    | can't remove those worktrees, makes new ones in its own place | finish agents that wait for a folder |
| 0.78.0  | setting key `repo_trust.skills_seeded`                           | ignores it, asks about fewer files                            | nothing                              |
| 0.79.0  | layout `shell.stage` with one session and a tool, or with a page | reads no layout, opens the session alone                      | nothing                              |

One patch asks for a step too: before you go from 0.73.1 back to 0.73.0, remove
Goose, because 0.73.0 doesn't know the mode in which it asks.

"The copy" is the one Goodboy takes before it migrates. Data an older build
ignores stays in the database and is found again after the update.

An older build refuses to open a database that a newer one migrated. It shows
a screen that offers to restore the copy taken before the migration, or to
quit. See [migrations.md](architecture/migrations.md).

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

The stage tree (`shell.stage`) saves as `v: 2` while it holds a tool beside the sessions; a build
that reads only `v: 1` sees no stage then and keeps every session open. It counts as a one-way
door of 0.62.0. Since 0.79.0 a `v: 2` tree can hold one session and a tool. Older builds want two
sessions, so they read that tree as no stage, open the session alone and put the tool back in the dock. A tree with a page beside
a session is `v: 3`, written only while the page is there; every build before it reads no stage. If you lay out the page
again on the older build, that layout replaces the newer one.

## Retired state

A state shape that Goodboy still reads, or that it stopped reading, has a row
here. The row names the release that writes the new shape and the release that
stops reading the old one. `legacy-state-sunset.test.ts` fails when the
running version reaches that release while the row is still listed: remove the
read in the code, then delete the row.

A new row uses the columns State, Old shape, New shape written since and Old
shape read until (excluded).

| State | Old shape | New shape written since | Old shape read until (excluded) |
| ----- | --------- | ----------------------- | ------------------------------- |

Gone already, listed because their rows or keys stay behind. Nothing deletes them
unless the line says so:

- `session_dock_grids`, the dock rows of a session: not read since 0.67.0. A window with no `shell.dock` value opens with the default layout.
- A saved window layout whose studio is `terminal`, `browser`, `monitoring` or `workflow`: not read since 0.58.0.
- `home.layout` and `home.tip.<id>`, the Home layout and its closed tips: not read since 0.68.0.
- The stop kind `retired` of an older run: not read since 0.51.0, which saves each older run as a note in its session's Artifacts. The rows of a session with the marker `workflow.older-runs-exported:<session id>` are deleted. A copy from 0.50 or older gets its markers only at the first launch, after the migrations, so every launch drops the rows of the marked sessions again, after the export. A session with no marker keeps its rows, and a step with no run is read only and never counts as a conversation.
- The pull request row in `auto.permissions` and `auto_trees.permissions`: not read since 0.52.0. Version 257 turned a stored **ask** into the threshold `reach.pullRequest` **Never**.
- `allow_list` in `~/.goodboy/companion.json`: not read since 0.45.0. A file that holds only that lists no paired phone, and each iPhone pairs again.
- A Lead `user` outbox row with no `origin`: shows no note since 0.45.0.
- `runs.defaultShape.<workspaceId>` and `runs.defaultShape.session.<sessionId>`: not read since 0.41.0.
- `goodboy:right-drawer-width:v1`, `goodboy:reader-drawer-width:v1` and `goodboy:browser-drawer-width:v1`: start no dock column and no detail panel since 0.42.0. They stay the width of the one dock a page without a session grid shows.
- `goodboy:left-sidebar-width:v3` and `goodboy:sessions-sidebar-collapsed`: not read since 0.40.0. The rail saves under `goodboy:left-sidebar-width:v4`, never under the old key, so a return to 0.39 finds its sidebar as it was (`restore-previous-build.test.ts`).
- The `skills` tables and `<project-root>/.kay/skills`: not read since 0.31.0. The tables stay, so a downgrade still finds them.
- `context.roleMap`: not read since 0.28.8, and a stored `false` changes nothing (`store.sqlite-context-items.test.ts`).

A change to derived state that reshuffles what an existing user sees, such as a
lane or a sort order computed on launch, carries one line in the changelog.

## How a one-way door is spotted

- A new migration file under `packages/db/src/migrations/` counts on its own.
  Pull requests that touch a migration file get the `db-migration` label and
  wait for the next minor release.
- For a new on-disk format or a higher minimum CLI version, add a
  `One-way-door: <what changed>` line to the commit message body.

When a release has one, it gets its line in
[the table](#the-one-way-doors-so-far). A release without one adds nothing here:
this page is not a diary of releases.

`node scripts/release-kind.mjs` reads both since the last tag that is not an
rc and prints `minor` or `patch` with the reason. Pass `--requested patch` and
it exits with an error when a one-way door is present.

## Major

`1.0.0` comes only when the maintainer asks for a major release in those words.
