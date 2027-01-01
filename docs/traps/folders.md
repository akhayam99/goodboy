# Traps in plain folders, session files and attachments

> **Read this when** you change a plain-folder session, its marker, its saved
> versions, or where an attachment or a dropped file is stored and read. **Not
> for** worktrees and branches ([git.md](git.md)) or the folder version design
> ([data-layout.md](../architecture/data-layout.md)).

## Session folders

### A plain-folder session marker has two shapes

It is `.goodboy/session.json` inside a `.goodboy` folder; older sessions may
hold `.goodboy` as one file. Only `marker_read` in `session_dir.rs` knows both,
and `file_versions.rs` reads the marker through it: a second reader testing
`.goodboy.is_file()` breaks file versions in every plain-folder turn. Tests
build session folders with `session_dir_create_blocking`, in the test-only
`session_dir/testing.rs`, so no creation code ships.

### A session marker is never missing

Moving a legacy marker file into `.goodboy/session.json`:

1. Stage a synced copy as `.goodboy-session.json`.
2. Remove the old file.
3. Rename the copy into place.

`marker_read` reads the staged copy too, so a crash between steps never leaves a
folder Goodboy no longer knows as its own.

### A session folder is removed only by its own session

`session_dir_remove` refuses a folder whose marker names another session or that
has no marker, so a legacy folder that lost its marker is kept and the error
shown. A test that removes one builds it with `session_dir_create_blocking` and
the same session id.

An old session folder can be somebody's project by now. `ProjectRoots`
(`worktree/project_roots.rs`) reads the roots of every project, disconnected
ones and other workspaces included, and the command keeps the folder when one is
at it, in it or around it (`project_folder`). Only its old parent, the project
whose `sessions` folder holds it, does not count. It also keeps a folder that
still holds a linked worktree (`holds_worktree`), so `deleteTask` removes
worktrees first, each with its own git check.

### A worktree can be a project too

`worktree_remove_checked`, `worktree_folder_remove` and `bootstrap_rollback` ask
the same `ProjectRoots` first, in every mode, and answer `used-by-project`. A
project around the worktree does not count when it is a checkout of its own
repository or is around that repository too: with `~/code` and
`~/code/ledger-core` both added, the worktrees of ledger-core still go. It does
not count either when the worktree is in a place for worktrees, the one chosen
now or one used before. Projects removed from the app still count, except when
Storage asks (`still_in_the_app`, `isFromStorage`). A new command that removes a
worktree asks it too: a test reads the source. The callers then only detach the
mount, with no notice and no question: compare with `USED_BY_PROJECT_REASON`.

### Windows moves a folder whole or keeps it

The monitor lists no processes there (`isPlatformSupported: false`), so
`storageFolderBlockOf` can't say who works in a folder. Windows says it instead:
it refuses to move a folder while a program holds a file in it or sits in it. So
every removal there starts with a move of the whole folder
(`remove_through_trash`, `move_or_copy`), and a refused move keeps it. Never
delete a folder file by file on Windows: half of it would be gone before the
first refusal.

## Turns in a folder that is gone

### A missing working folder is not the provider failing

`turn_spawn` answers `working_dir_missing` before it starts a process, and the
turn fails on its own cause: the mount is marked `missing` through
`markWorktreeMissing`, and a fix run's attempt stores `copy_missing`. Never map
it back to the provider's text (`io error: No such file or directory` reads as
"The reply failed.") or let it reach the provider fallback, which would spawn
the same missing folder on another model.

## Going online

### An address is not online

`git remote add` makes no remote branch, and a push can fail after it. Read
`hasRemoteBranch` from the probe before you say a folder is online or cut a
branch from `origin`. A folder with only an address keeps working in place, and
Publish goes on from there.

### A secret in an old commit goes up with the push

Leaving `.env` out of the next commit is not enough: a push takes every commit.
The check reads the names in the whole history (`folder_git/history.rs`) before
a repository is created, and once more before the push. It opens only the files
whose name may hold a secret, in every version, up to 64 MB each. So a key
pasted in a source file is not found.

### An empty mount point answers like a folder

An unplugged disk can leave an empty folder at the same path, and the probe then
says there is no git. So a probe never turns a `repo` project into a `folder`;
only a person or a repository with no commit and no branch open does.

## Saved versions of a plain folder

### The before copies keep their old place

They stay at `file-versions/<session-id>/<version-id>-<name>` with a
`file_versions` row. Everything new (the first copy, the index, staged runs,
turn manifests) lives in `folder-versions/`, which older builds never read. A
new place or name for the before copies is a new on-disk format and a minor
release.

Nothing is written inside the user's folder: a restore writes a temporary file
beside the target and renames it over. It never removes a folder: when one now
sits at the path of the file, the restore refuses with `FolderInTheWay` before
it changes anything, forced or not. Startup finishes a staged run only when it
is not live and older than a minute, so a second window booting mid-turn never
ends that turn early.

A crash can leave that temporary file, `.gb-<uuid>.tmp`, in the person's folder.
`settle_left_temps` (`folder_links.rs`) runs before each undo in that folder,
when no reply is open there, and removes the ones over 10 minutes old. A
version, the list of a reply and Publish leave them out. Keep the exact form of
the name: a looser one could take a file of the person.

### A path that answers may be another name

A Mac and Windows disk opens `README.md` also when it is asked for in small
letters, so `exists` is no proof that a file has that name. After a rename by
case, removing the new name would delete the only file. Ask
`util/path_spelling.rs`: `path_on_disk` gives the name the disk holds,
`is_spelled_so` checks it and `give_spelling` renames to the wanted one. A
case-sensitive Mac disk takes two spellings of an accent for one name and a
rename between them for nothing, so `give_spelling` goes through a third name
there. A restore takes both halves of such a rename together, removes first and
then writes. The restore of one file from git does the same and answers
`heldAs`, the name Undo gives back. When a person renames by case in the file
manager, git keeps the old name and reports no rename, so the files of a turn
ask `NamesOnDisk` (`worktree/names_on_disk.rs`): a name is gone only when git
holds the new one.

### A name may be a link now

A person moves a file and leaves a link at its old name, so the file behind a
name may be one the list never showed. `resolve_session_path` never follows a
link, and `folder_links.rs` replaces or removes the link itself:

- A link counts as changed since, so the restore asks. Its target is kept in the
  turn record (`before_link`), and **Undo restore** makes the link again.
- A file whose folder is a link now is left alone and the other files of the
  reply go back. The answer is still `restored`, with that file in
  `leftBehindLinks`, so the screen says **Restored 1 of 2 files** and Undo
  restore works. When no file went back the status is `leftBehindLinks` and the
  screen says that it failed.
- `file_versions_restore` can't ask, so it refuses a link.

Windows reads a junction as a link too, and only `remove_dir` takes one away.

### History of a folder is not where an agent may write

`inPlaceFoldersOf` answers where an agent may write now: unmounted projects of
kind `folder`. Tracking a folder with git turns it into a repo whose old
sessions still own saved turns, so every view of past changes (Changes, the turn
card, the turn list load) goes through `historyFoldersOf` and
`historyCandidatesOf`. Reading history through the writable selector loses it
silently on conversion.

### The materialize bridge needs the folder's saved copy

It hands a plain folder to the agent only when the session holds its saved copy
(`holdsFolderCapture`, kept by `createFolderSnapshotPort`). A turn started on a
repository mount has no writer lease or copy on the folder, so it is refused
with a pointer to the next turn.

### Unlinking a folder waits for its open turn

Unlinking forgets the first copy and staging, so `removeProject` reads
`isTurnOpen` first, and `forget_folder` returns `FolderBusy` under the folder
lock. A turn started in another window keeps its staging.

## Attachments and dropped files

### Attachments are checked twice

The size ceiling and type whitelist run in the composer and again in
`attachment.rs`, because paths also come from persisted turn events and an OS
drop skips the picker. A stored name is reduced to `[A-Za-z0-9._-]` with no
folder part, against traversal and shell-hostile names.

### A sent file outlives its message box

The composer and the sent message share one file, under one id, in
`.goodboy/attachments` of the mount. A send clears the draft and never deletes
the file: the transcript, Retry and the agent read it later.
`attachment_cleanup_orphans` removes what neither `goal_attachments` nor a
message in `turn_events` names, and only when the file is a day old, because a
file is written before the row that names it. A new place that stores a
`relPath` joins `referenced_paths` in `attachment.rs`.

### A dropped file is read through its handle

Read it through the handle `DroppedPaths` opened in the drop handler, never by
path when the page asks. Screenshot tools drag a temporary file and remove it
when the drag ends, before `attachment_read_dropped` arrives, so a read by path
fails for every screenshot.

### Attachments never need a worktree

A session gets its worktree at the first write, so a read-only run has none, yet
its goal or hint files must still save and reach the orchestrator.

- `saveGoalAttachments` writes into the worktree when there is one, else into
  the session scratch dir (`scratchDirPrepare`, as chat turns and Auto runs
  use). A scratch file is named `scratch-<id>-<name>`, so its `relPath` says
  where it lives without a column or migration.
- `attachmentDirOf` is the one function that says which dir holds a row, and
  `attachmentAbsolutePathOf` builds the path; thumbnails,
  `removeGoalAttachment`, `hintImagePaths` and the kickoff block all use it.
  Never join `sessionWorktrees[id][0]` and a `relPath`: a file saved before the
  worktree existed stays in scratch.
- `sessionScratchDirs` caches the scratch path, filled by `loadGoalAttachments`
  for a scratch row; a reader gets `null` until then.
- The scratch dir is under the Goodboy root, so it survives a restart and an
  archive, and `deleteTask` removes it. Its cache lives as long as
  `workflowRunAttachments`, until delete, so restored rows still resolve, and
  `sessionIdOfOwner` looks in archived sessions too.
- The artifact creation pane still needs a worktree: its paths go into the scout
  pack relative to the scout's cwd, a mount worktree.
