# A folder that gets git later

> **Read this when** you change Track with git, the first commit, or how git set
> up outside the app is noticed. **Not for** what a folder without git can do,
> see [workspaces.md](../concepts/workspaces.md#where-a-folder-works), or
> putting it online, see [publish.md](../architecture/git/publish.md).

A plain folder gets git only when you ask, or when git shows up by itself.

- **Track with git** (Workspace, Projects, the Git band) reads a first commit
  plan first, read only: `folder_git_first_commit_plan`
  (`src-tauri/src/folder_git.rs`) lists what `git add` would take through a
  scratch git dir outside the folder, so the folder's own `.gitignore` and git's
  global excludes count, and groups it into what goes in, dependency and build
  folders left out by default (they can be ticked back in), and files that look
  like secrets (every name that starts with `.env`, `*.pem`, `*.key`, `id_rsa`
  and the like), which are always left out and never offered. A name that may
  hold a secret (`secrets.yaml`, `prod.env`, `kubeconfig`) is left out in a row
  of its own and can be ticked, unless it holds a real key. An env file that is
  an example by its name (`.env.example`, `.env.local.example`, and the same
  with `.sample`, `.template` or `.dist`) goes in like any other file
  (`is_secret_to_commit`), and it does not stop a publish. An agent still asks
  before it reads one. Goodboy's own `.goodboy` and old `sessions/` folders stay
  out too.
- `Make the first commit` (`folder_git_make_first_commit`) runs `git init` on
  `main` (an empty repository keeps its branch), writes the left out paths to
  `.gitignore`, checks git really ignores them, stages, refuses if a staged path
  still looks like a secret, and commits as git's own identity, or as
  `Goodboy <goodboy@localhost>` when git has none. Any failure removes the new
  `.git` and restores `.gitignore` (or the index of an empty repository). No
  remote is set.
- Tracking keeps the folder a folder: `trackFolderWithGit` holds the folder,
  makes the commit and leaves the kind alone. **Publish** and **Work on
  branches** are the two ways to branches
  ([publish.md](../architecture/git/publish.md),
  [concepts/workspaces.md](../concepts/workspaces.md#where-a-folder-works)).
- Git set up outside the app is noticed by `probeFolderGit` (`folder_git_probe`,
  read only) on workspace open, on window focus, when a turn ends and when the
  Git line opens. Its `hasRemoteBranch` is true only when git has a remote
  branch in the folder: an address alone is not online. The probe never moves a
  folder to branches: it saves `folder.git` = `in-place`. A folder inside
  another repository asks once (`FolderGitNotice`).

## The bootstrap move

Older versions moved a project into a worktree session named `bootstrap`. No
screen starts that move. `convertFirstLaps` turns a project that never began it
into a folder that works in place, and `resumeBootstrapMove` finishes or undoes
one saved as `moving`; the folder is untouched until the copy is verified. An
undo deletes the branch it cut only while that branch still points at the tip
the move recorded. A branch that gained commits stays with its worktree, and one
whose tip was never recorded stays too (`bootstrap_rollback`).
