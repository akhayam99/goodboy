# Versioning

> **Read this when** you pick the number for the next release or wonder why a
> pull request waits for a minor release. **Not for** how a release is
> built ([release.md](release.md)).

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

0.70.0 is a minor with no migration. A writer that waits for a folder now stays queued in
the database for as long as another writer works there. A build before 0.70.0 reads the same
row as ready, tries to start it at once and is refused, because the folder is taken.

0.71.0 is a minor because of two migrations. m272 adds the table `limit_continuations`, for a turn
that continues after a usage limit. m273 adds `team_marks`, `team_channels` and `team_agent_writes`,
for the page Team. Neither touches a row that was there.

0.71.1 is a patch. The new grouping of Tasks is stored as `source` with a flag beside it, so 0.71.0
reads the view and shows Source.

0.71.2 is a patch. A line in the bell about Slack has the action `open-team-thread`. 0.71.1 doesn't
know it, so it shows the line without its button.

0.71.3 is a patch. A session started from a direct message points at the thread `0`, which Slack
doesn't have. 0.71.2 opens the session, but its Slack panel says it couldn't load the conversation.
**Open in Team** there still shows the messages.

0.71.4 is a patch. The key of a task made from a thread or a mail stays in memory, so 0.71.3 finds
nothing new in the data.

0.71.5 is a patch. It changes the title and the branch name of new sessions only, and stores no new
word. 0.71.4 opens what it leaves.

0.72.0 is a minor because of m274, which adds `meeting_search` and `meeting_search_docs`, so that
Fido can look for words in your meetings. It touches no row that was there. The two choices of what
Fido may read are new settings, and a line of the talk can now be a `consent` item. 0.71 refuses a
database with m274 and offers the copy taken before the migration.

0.72.1 is a patch. The **Done**, **Later** and read marks of a mail count from the last mail others
wrote, and name a sender in small letters. 0.72.0 opens the same data, but shows some of those mails
as open or unread again: the ones you answered, and notices from an address with capital letters.

0.73.0 is a minor because of a new setting key, `voice.words`, which holds the names Fido learns when
you correct a dictation. It has no migration. 0.72.1 ignores the row, so it hears those names as it
did before. The row stays in the database, and 0.73.0 finds the names again after you update.

0.73.1 is a patch. An agent or a service you add is an ordinary row, also when its tile is new, so
0.73.0 opens it. That version doesn't know the mode in which Goose asks, so remove Goose before you
go back to it.

0.74.0 is a minor by choice. It has no migration, no new setting key and no new stored word, and
0.73.1 opens the same data.

0.74.1 is a patch. The last line of an answer that Fido couldn't finish is stored with a flag beside
its text. 0.74.0 reads the text and leaves the flag out, so after a restart that line can read as done
there.

0.74.2 is a patch. The routing of an agent can now hold the word `no-browser`, for a provider left
out of browser work. 0.74.1 opens it and shows "not a candidate for this step" there.

0.74.3 is a patch. The request of an agent can now hold a `goal` and an `outline`, the words its card
shows. 0.74.2 opens it, leaves them out and shows the whole brief on the card.

0.75.0 is a minor because of a new setting key, `slack.way:<team>:<user>`, which holds the note on how
you write, one for each Slack person. It has no migration. 0.74.4 ignores the row, so its drafts are
written as before. The row stays in the database, also when you disconnect Slack in that version, and
0.75.0 finds the note again after you update.

0.75.1 is a patch. A line in the bell about an analysis has the action `open-team-look`. 0.75.0
doesn't know it, so it shows the line without its button and marks it as read.

0.76.0 is a minor because of a new stored word, `browser_step`, a turn event with one step of an agent
in the browser. It has no migration. 0.75 opens the same data and shows no steps, and 0.76.0 shows them
again after you update.

0.77.0 is a minor because of a new setting key, `worktree.places`, which holds the folder you picked for
new worktrees. It has no migration. 0.76.0 ignores the key: it opens the worktrees in that folder, can't
remove them, and makes new ones in its own place. A project that works in its folder is a plain folder
there, so it goes on, but the Lead of 0.76.0 refuses an agent that was waiting to start in one. A step
in the browser can hold a new reason, such as `uploadFailed`, and 0.76.0 shows that word as it is. The saved record of an undo can say where a
link led (`before_link`), and 0.76.0 ignores it.

0.78.0 is a minor because of a new setting key, `repo_trust.skills_seeded`. The first launch sets it once the
answers you gave about the agent files of your repositories are carried over to the new rule. It has no
migration. 0.77.0 ignores the key, reads the same answers and asks about fewer files, as it did before.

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

The stage tree (`shell.stage`) saves as `v: 2` while it holds a tool beside the sessions; a build
that reads only `v: 1` sees no stage then and keeps every session open. It counts as a one-way
door of the ux93 minor.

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

Gone already, listed because their rows or keys stay behind:

- The dock rows of a session (`session_dock_grids`, written until 0.64.x) no longer seed the dock of a
  window since 0.67.0. A window with no `shell.dock` value opens with the default layout, and the rows
  stay in the database.
- A saved window layout whose studio is `terminal`, `browser` or `monitoring` (a page of a tool,
  written until 0.57.x) is not read since 0.58.0, and neither is one whose studio is `workflow`
  (the old Workflows page). Open the tool as a panel, and find the Lead and workflows page in Settings.
- The Home layout of a workspace (`home.layout`) and the closed Home tips (`home.tip.<id>`, both
  written until 0.67.x) are not read any more: Home has no cards to arrange. The rows stay in the database.
- A stored session dock grid of version 2 (no bottom region, written until 0.50.x) is
  not read since 0.53.0. That session opens with the default layout, and the row
  stays in the database.
- The stop kind `retired` of an older run (written from 0.49.0 to 0.50.x) is not read since
  0.51.0. The first launch of 0.51.0 saves each older run as a note in its session's
  Artifacts and marks it `saved`. Since 0.52.0 (version 256) the rows of the sessions that hold the done marker
  `workflow.older-runs-exported:<session id>` are deleted. A copy that comes from 0.50 or older gets its
  markers only at the first launch, after the migrations, so every launch drops the rows of the marked sessions
  again, in one transaction, after the export. Both drops land in the same minor as version 256, so the one-way
  line does not change. A session with no marker keeps its rows. The agents of a dropped run keep their step and
  lose the run, and a step with no run is read only and never counts as a conversation.
- The pull request row stored in `auto.permissions` and `auto_trees.permissions` (written until 0.51.x)
  is not read since 0.52.0. Version 257 turns a stored **ask** into the threshold `reach.pullRequest`
  **Never** for its workspace and removes the row, so the Settings row is the one control.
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
  hides the workflow suggestion or sets the session to After the plan; every
  start is a Lead. The rows stay in the database.
- The local storage keys `goodboy:right-drawer-width:v1`,
  `goodboy:reader-drawer-width:v1` and `goodboy:browser-drawer-width:v1` no
  longer start a dock column or a detail panel since 0.42.0. A column with no
  width saved on the session grid (`session_dock_grids`, written since 0.40.0)
  and a detail kind with no width of its own start at their tier default. The
  keys stay the width of the one dock a page without a session grid shows.
- The sidebar is gone in 0.40.0. The local storage keys
  `goodboy:left-sidebar-width:v3` and `goodboy:sessions-sidebar-collapsed`
  (written by 0.39 and earlier) size and fold nothing since 0.40.0: the places
  rail has no fold, and its resize saves under
  `goodboy:left-sidebar-width:v4`, never under the old key. Neither old key is
  deleted, so a return to 0.39 finds its sidebar as it was.
  `restore-previous-build.test.ts` boots from a folded sidebar 320 wide and
  finds the sidebar at 232px with both keys untouched.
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
