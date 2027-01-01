# Mounts

> **Read this when** you change where a session works on disk: its worktree, its
> branch, or what happens to them. It says which page to open. **Not for** what
> a session or a project means, see [concepts.md](concepts.md), or how Rust runs
> git, see [git.md](architecture/git.md).

A mount is one checkout of a project in a session: a folder and a branch. It is
stored in the table `session_worktrees`, other tables point at it as `mount_id`,
and the Rust module is called `worktree`. The code is in
`apps/desktop/src/store/slices/project-mounts/` and
`apps/desktop/src/store/slices/mount-cleanup/`.

## What always holds

- A mount is named, never guessed: a session can hold several of the same
  project.
- Every lifecycle write is a compare-and-set on the revision of the row, and
  every mutation holds the lock of the repository, then the lock of the mount.
- `mount_operations` is written before the disk is touched, so a restart knows
  what was under way.
- A folder with work that is nowhere else is never deleted without the person. A
  folder that can't be read counts as in use.
- Removing a worktree keeps its local branch, apart from the after-merge rule.
- A plain folder gets no mount: the session writes in the folder itself.

## Pages

- [location.md](mounts/location.md): the folder of a worktree, a folder the
  person chose, `.goodboy` in git.
- [naming.md](mounts/naming.md): the name of a new branch.
- [existing-branches.md](mounts/existing-branches.md): a branch that is only on
  origin, or that somebody else made.
- [new-worktree.md](mounts/new-worktree.md): which folders a session starts
  with, carried files, the setup command, the port.
- [lifecycle.md](mounts/lifecycle.md): attach, switch, fork, close, remove, the
  log, recovery, the base branch.
- [cleanup.md](mounts/cleanup.md): what is deleted after a merge, an archive or
  a close, and what stops it.
- [refresh.md](mounts/refresh.md): a request or a push count on screen is old.
- [agent-verbs.md](mounts/agent-verbs.md): `mount`, `series`, `pr-create` and
  `mr-create` from the terminal of an agent.
- [overlaps.md](mounts/overlaps.md): two branches change the same file.
- [screens.md](mounts/screens.md): the branch rows and notices of the Overview.
- [plain-folders.md](mounts/plain-folders.md): a folder without git gets git.

Which folder a turn writes in is in
[write-destination.md](turns/write-destination.md), and moving a whole project
on disk in [project-move.md](architecture/project-move.md).
