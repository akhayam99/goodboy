# A new worktree: which folders, and how it gets ready

> **Read this when** you change which folders a session starts with, the files
> carried into a new worktree, its setup command, or its port. **Not for** where
> the folder is, see [location.md](location.md).

## Who picks the folders

A new session starts from its task, not from a folder. With nothing pinned in
**Projects**, `mountTaskFolders`
(`store/slices/project-mounts/mountTaskFolders.ts`) mounts at start the folders
the task needs, and it is the one rule for this: `createSession` runs it when
`startSessionFromDraft` passes `shouldPickFolders`, and Auto runs it for a
writer with no folder (`pickChildMount`, [projects.md](../auto/projects.md)).

- **Which folders.** `taskFolderCandidates` picks the workspace's only repo when
  it has one; otherwise the repo of a linked GitHub or GitLab issue
  (`issueRepoProjectIds`, the remote host and path must both match, an SSH or
  https remote alike, through `recordRepoProjectIds`) and every repo the task
  text names. The linked repos are the task's own project plus the ones its
  issue URLs name (`taskLinkedProjectIds`), at start and for an Auto writer
  alike, so a task linked by URL only still mounts its repo. A name matches only
  as a whole word of the workspace's own project names, compared without case:
  `ledger-cores` and `billing-core` mount nothing. A name shorter than four
  characters (`web`, `app`) matches only in backticks or as `owner/repo`, so a
  plain word in the task mounts nothing. The match is a plain index scan, no
  regex.
- **A pin wins.** Any folder pinned in **Projects** turns the rule off; only the
  pins are mounted.
- **One allowance.** Each candidate goes through `admitProjectMount`, the same
  gate and proposal step an agent's `<<materialize>>` uses
  (`materializationGate`): the active project, task-linked projects and two more
  per session mount at once, and the next becomes a mount proposal the user
  accepts. At start the issue is not linked to the session yet, so
  `mountTaskFolders` hands the linked repos to the gate (`linkedProjectIds`):
  they are allowed by themselves and never spend one of the two.
- **A failure keeps the session.** A folder that cannot be mounted leaves the
  session on the workspace and reports "Couldn't add <folder> to this session";
  the agent can still ask for it later. A `folder` project is never picked: it
  has nothing to mount.
- A blank session (`startBlankSession`) does not pass `shouldPickFolders` and
  starts with nothing mounted.

## What a new worktree lacks

A new worktree is a clean checkout, so it lacks what git ignores: the `.env`,
the local config, the installed dependencies. Each repository has a **Worktree
setup** section in Settings, Workspace, Projects (`NewWorktreesField`) with two
settings rows per project, never columns:

- **Carry into every new branch** (`worktree.carry` in `project_values`, a JSON
  list). The page lists the files and folders git ignores
  (`worktree_carry_candidates`), none ticked. A secret (`is_secret_name`) reads
  **secret: only when ticked**; dependency and build folders are left out, and a
  large tree cannot be ticked.
- **Setup after creation** (`worktree.setup` in `project_values`), prefilled
  from a lockfile next to its manifest (`worktree_setup_proposal`) with
  **proposed from pnpm-lock.yaml** until you save. A saved empty value means no
  setup, an unsaved one means the proposal.

## The files carried over

When a session cuts a worktree (`createProjectMount`, `forkMount`),
`prepareNewWorktree` runs `worktree_carry_into` with exactly the ticked paths.
Reattaching a removed worktree, or reusing one, carries nothing. The command
only works on a registered worktree that is not the main checkout, and each path
obeys these rules (`worktree/carry.rs`):

- Git must ignore it. A file or folder already there is never overwritten or
  merged into.
- A link is never followed, in the main checkout or among the folders of the
  target.
- A path that is absolute, climbs with `..` or enters `.git` or `.goodboy` is
  refused.
- A file over 5 MiB, a dependency folder, and a folder with a dependency folder,
  more than 500 files or more than 10 MiB are never copied. They are left to the
  setup.
- Inside a ticked folder, a file with a secret name stays behind unless its own
  path is ticked.

Each path comes back `copied` or `skipped` with its reason, and a failure never
fails the mount.

**Copy setup files** (`copySetupFiles` in `features/worktree`) does the same for
a branch that exists, with the same command and rules. It says in one line which
files were copied, how many were there already, why the others were left and
which secrets stayed out (`setupCopyLineOf`): file names only, never their
content. With nothing ticked it opens the project in Settings. Only the person
starts it, no agent verb reaches it (`setup-files-only-by-the-person.test.ts`).

## The setup command

### A worktree opened by hand

The result is saved as `worktree.setup-offer.<mount-id>` and shows at the top of
the Branch page (`WorktreeSetupOffer`): what was copied, the proposed command,
**Run** and **Not now**.

- Nothing runs until **Run**. It starts the command as the script
  `setup:<mount-id>`, says nothing once it exits 0, and offers **Retry** with
  the last line of the error when it does not.
- An offer that still waits closes for good once an agent has worked in that
  folder (`hasAgentWorked`), because the folder is in use. It is saved as done
  at that moment, so deleting the agent never brings it back.

### A worktree an agent asked for

It is ready before the agent starts. The callers pass `isReadyForAgent` to
`ensureProjectMounted`, which waits for `prepareNewWorktree` after the
repository lock and the session lock are released, so a slow install never holds
another mount of the repository.

- It carries the ticked paths and runs the setup command: the saved one, else
  the proposal of the lockfile, and only when the project may run it (below).
  Nothing else is copied from the main checkout, and a `.env` never travels on
  the word of an agent. A repository with no lockfile and no saved setup runs
  nothing.
- When the setup fails, or takes longer than ten minutes and is stopped, the
  mount still opens and the offer stays. One line (`setupFailureLineOf`) goes in
  the offer and in `mountSetupFacts`.
- The offer is saved before the setup starts, with a line that says it did not
  finish (`setupUnfinishedLineOf`), so a restart in the middle is seen.
- The kickoff of every agent in that mount carries the line
  (`PickableMount.setupFact`), so the agent knows to install by itself, even
  when its task says not to (`AUTO_DEPENDENCIES_RULE`).

### Which project may run it alone

Only one the person allowed (`readSetupTrust` in `features/repoTrust`). The
answer lives with the trust records in `repo_trust.entries`, per repository, and
the latest record decides.

- **Trust** allows it and **Stop trusting** takes it back. Those buttons exist
  only for a repository that ships an agent config; in any other, an empty
  **Setup after creation** stops the setup.
- **Run** on the offer, or a command saved in **Setup after creation**, adds a
  record with the digest `setup` (`trustSetup`), which says nothing about the
  agent config.
- `seedSetupTrust` gave that record once to the projects that were in the app
  before this rule, except one whose agent config was refused or still waits.
- In any other project nothing runs: the offer is saved with `isHeld` and reads
  **Setup waits for you: pnpm install.**, it stays open even after an agent
  worked there, and the agent is told (`setupHeldLineOf`). An agent can still
  install through its own permission mode.

A folder with code from outside the repository
([cli-flags.md](../providers/cli-flags.md#repository-agent-config)) gets no
setup and none of the ticked files, in an allowed project too. Its agent is told
not to install unless the person asks, and **Run** there allows nothing for the
project.

## One port per worktree

Every live mount (attached, with a folder, in a session that is not deleted)
owns a block of ten ports from 41000, and every new terminal and script opened
in its folder gets the first one as `PORT`. A mount keeps its block while it
lives: the block comes from a hash of the mount id, and an older mount claims
first when two hash to the same block. Once given, a block stays with its mount
until the app quits, even when the older mount that pushed it aside leaves. A
terminal or script outside every mount keeps the app's environment
(`mount_port.rs`, read by `terminal_open` and the two script runs).

`PORT` is a promise only to a tool that reads it. A project that writes its port
in code ignores it: a port in a `package.json` script (`vite -p 5173`), in
`vite.config.*` (`server.port`) or in a compose file. Vite reads no `PORT` at
all, so a Vite project needs `--port $PORT` in its dev script. A terminal opened
before the mount was live keeps the environment it started with. The overlap
read carries each mount's port and `hasFixedPort` (`watched::has_fixed_port`),
so a surface can show the mount's own port and say when the code sets it.
