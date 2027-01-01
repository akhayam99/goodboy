# Where a session writes on disk

> **Read this when** you change the folder of a worktree, the folder a person
> chose for worktrees, or how `.goodboy` stays out of git. **Not for** which of
> them a turn writes in, see
> [write-destination.md](../turns/write-destination.md), or the name of the
> branch, see [naming.md](naming.md).

## Before any mount

- Before any mount, a turn runs in `~/.goodboy/scratch/<session-id>`. The
  directory is created by the first turn that needs it and removed when the
  session is deleted. An archived session's folder shows in the Storage Cleanup
  list.

## A worktree of a repository

- A repository mount is a git worktree at
  `<repo>/.goodboy/worktrees/gb-<6 chars>`, where the six characters are
  lowercase base36 (for example `gb-7k2q9x`). The folder name carries no session
  and no mount id: the session and the branch are shown next to it.
  `allocateMountDirName` draws the name from a source seeded with the mount id,
  so a retried request lands in the same folder. If the folder exists and is not
  a worktree of the repository, it draws again, up to eight times, then takes a
  12 character name. An older worktree keeps its `<session-slug>-<mount-id>`
  folder: the path is stored in `session_worktrees.worktree_path` and in the
  mount row, and nothing recomputes it. Re-attaching a removed mount reuses the
  folder name of its last stored path. The local branch outlives the worktree.
- On Windows the worktree lives at `~\.goodboy\wt\<8 chars>\gb-<6 chars>`
  instead, so a deep repository stays under the 260 character limit that some
  tools still keep. The eight characters come from the repository's own path.
  The app still asks for `<repo>/.goodboy/worktrees` and Rust moves that request
  to the short folder (`worktree/root.rs`). The Path row in the mount preview
  asks Rust for the real parent (`worktree_new_parent`). Windows keeps names
  like `aux` and `con` for itself, so a session with one of them gets the folder
  and the branch `aux-` (`folder_name_of`).

## A folder the person chose for worktrees

- The person can choose another folder for new worktrees, on any system. They go
  to `<folder>/<8 chars>/gb-<6 chars>`, with the same eight characters. The
  settings row `worktree.places` holds the chosen folder and every folder ever
  used, so older worktrees keep working and Storage keeps finding them. Rust
  holds a copy (`worktree/places.rs`): it reads the row at start and again on
  `worktree_places_reload`.
- A chosen folder holds a `.goodboy-worktrees` file. Without it the folder
  counts as away, since a disk that is not connected can leave an empty folder
  behind. While it is away nothing is created there or anywhere else, its
  worktrees read `place-away` and keep their rows, and nothing is removed or
  forgotten by itself.
- A folder that holds files but not that one asks to be chosen again. Worktrees
  made there are locked in git with a reason, so a prune by hand keeps them, and
  our own removal unlocks them. While the folder is away, only **Forget
  worktree** in Storage makes git forget one.
- On Windows, and on any system once a folder was chosen, a worktree goes by a
  rename, then a delete, since a folder a program still uses can't be renamed.
  While the rename waits, the checks run again before each new try, so a file
  written meanwhile keeps the folder (`remove_by_rename_with`). Git then forgets
  that worktree only, never every one whose folder is missing: another may be on
  a disk that is not connected.

## A plain folder

- A plain folder gets no mount and no session folder. A new session writes in
  the folder itself: its turns get a write destination of kind `root` with no
  branch, one session writes in a folder at a time under the write set lease,
  and the guard keeps every write inside it
  ([write-destination.md](../turns/write-destination.md)). `ensureProjectMounted` answers
  `in-place` for a folder project and `createProjectMount` refuses one, so no
  path cuts a `sessions/` folder. A Lead sends its agents there as a place
  ([auto/projects.md](../auto/projects.md#a-project-that-works-in-its-folder)).
- A session an older build gave a folder mount at
  `<project-root>/sessions/<name>` keeps it and keeps writing there: moving an
  agent's earlier output into the user's files would be a write nobody asked
  for. Folder projects always keep that directory; no Goodboy action deletes it.

## The folder a person confirmed

A manual mount preview allocates its directory before enabling confirmation.
Creation uses that same directory, including on Retry. If another writer takes
it meanwhile, creation reports the failure instead of choosing a different
folder (`useMountPreflight`, `ensureProjectMounted`, `createProjectMount`).

## Hiding .goodboy from git

`goodboy_ignore_status` (`apps/desktop/src-tauri/src/goodboy_ignore.rs`) checks
whether git already ignores `.goodboy` before anything writes to it: it runs
`git check-ignore -v --no-index .goodboy/worktrees/probe`, never a bare
`.goodboy` probe, since a trailing-slash rule (`.goodboy/`) only matches a probe
path that is clearly inside the folder. The check classifies the hit as the
project's `.gitignore`, `.git/info/exclude`, or the user's global ignore file,
and the result is stored on `projects.goodboy_ignore` so a re-check on every
render is never needed. When nothing already ignores it, `goodboy_ignore_apply`
writes `/.goodboy/` to one of those three places, never more than one at a time,
and removes the `.git/info/exclude` entry when the project switches to the
project or global choice. Adopting a repository that already has commits never
touches its `.gitignore` (`repo.rs::adopt_repo`); only a still-commit-less repo
gets the bootstrap write, matching `create_repo`.

Every ignore-file write goes through `ignore_file.rs`, which has one spelling of
the entry (`GOODBOY_IGNORE_ENTRY`, `/.goodboy/`) and reads the older spellings
(`.goodboy/`, `.goodboy`, `/.goodboy`) as the same line. It works on bytes, so a
file that is not UTF-8 keeps every byte; it writes a temp file and renames it,
through a link to the real file; and it refuses, leaving the file as it was,
when the file cannot be read, is read only, or is a link to nowhere. The refusal
shows as `read_only` or `io` in the Git band. Only the global ignore file may be
a link: git does not read a linked `.gitignore`, so the first commit, Publish,
**Start a repository** and the project choice all refuse one and write nothing.
