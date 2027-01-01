# Mounts

> **Read this when** changing where a session writes on disk, how a mount is
> attached, removed or recovered, what the mount operation log records, or
> what a bridge mount verb does.
> **Not for** the product meaning of a session or project
> ([concepts.md](concepts.md)) or the migration rules
> ([architecture.md](architecture.md)).

Owns the on-disk layout of session mounts, the mount lifecycle, the operation
log and recovery.

Names differ by layer. The entity is a mount; it is stored in the table
`session_worktrees`, referenced from other tables as `mount_id`, and served by
the Rust module `worktree`. No rename is planned ([ADR 001](adr/001-workspace-project-rename.md)
settled the earlier one); renaming the table is an owner question. Code lives in `apps/desktop/src/store/slices/project-mounts/`
and `apps/desktop/src/store/slices/mount-cleanup/`.

## Where a session writes

- Before any mount, a turn runs in `~/.goodboy/scratch/<session-id>`. The
  directory is created by the first turn that needs it and removed when the
  session is deleted. An archived session's folder shows in the Storage
  Cleanup list.
- A repository mount is a git worktree at `<repo>/.goodboy/worktrees/gb-<6 chars>`,
  where the six characters are lowercase base36 (for example `gb-7k2q9x`). The
  folder name carries no session and no mount id: the session and the branch
  are shown next to it. `allocateMountDirName` draws the name from a source
  seeded with the mount id, so a retried request lands in the same folder. If
  the folder exists and is not a worktree of the repository, it draws again, up
  to eight times, then takes a 12 character name. An older worktree keeps its
  `<session-slug>-<mount-id>` folder: the path is stored in
  `session_worktrees.worktree_path` and in the mount row, and nothing
  recomputes it. Re-attaching a removed mount reuses the folder name of its
  last stored path. The local branch outlives the worktree.
- On Windows the worktree lives at `~\.goodboy\wt\<8 chars>\gb-<6 chars>`
  instead, so a deep repository stays under the 260 character limit that
  some tools still keep. The eight characters come from the repository's own
  path. The app still asks for `<repo>/.goodboy/worktrees` and Rust moves that
  request to the short folder (`worktree/root.rs`). The Path row in the mount
  preview asks Rust for the real parent (`worktree_new_parent`).
  Windows keeps names like `aux` and `con` for itself, so a session with one of
  them gets the folder and the branch `aux-` (`folder_name_of`).
- The person can choose another folder for new worktrees, on any system. They go
  to `<folder>/<8 chars>/gb-<6 chars>`, with the same eight characters. The
  settings row `worktree.places` holds the chosen folder and every folder ever
  used, so older worktrees keep working and Storage keeps finding them. Rust
  holds a copy (`worktree/places.rs`): it reads the row at start and again on
  `worktree_places_reload`.
- A chosen folder holds a `.goodboy-worktrees` file. Without it the folder counts
  as away, since a disk that is not connected can leave an empty folder behind.
  While it is away nothing is created there or anywhere else, its worktrees read
  `place-away` and keep their rows, and nothing is removed or forgotten by itself.
- A folder that holds files but not that one asks to be chosen again. Worktrees
  made there are locked in git with a reason, so a prune by hand keeps them, and
  our own removal unlocks them. While the folder is away, only **Forget worktree**
  in Storage makes git forget one.
- On Windows, and on any system once a folder was chosen, a worktree goes by a rename, then a delete, since a folder a program
  still uses can't be renamed. While the rename waits, the checks run again
  before each new try, so a file written meanwhile keeps the folder
  (`remove_by_rename_with`). Git then forgets that worktree only, never every
  one whose folder is missing: another may be on a disk that is not connected.
- Branch and directory names come from one slug rule: ASCII letters and digits,
  everything else becomes a dash, at most 48 characters, and a short hash when
  nothing is left. `slugify` in `@goodboy/core` and `slugify` in `worktree/slug.rs`
  give the same result for the same input.
- The branch name comes from one builder, `buildBranchName` in `@goodboy/core`,
  and the workspace template (Settings > This workspace > Branches > Branch
  name). The default is `{prefix}/{task-id}-{slug}`. The placeholders are `{prefix}`,
  `{task-id}`, `{slug}` and `{user}` (the GitHub login). A placeholder with no
  value disappears with the separator next to it, so a session without a task
  gets `<prefix>/<slug>`. The task id only enters when the session starts from a
  task: a task linked later never renames the branch. The prefix may hold `/`
  (`team/ak`); the worktree folder stays flat because `/` becomes `-`.
- The branch starts with a change type, `<prefix>/<type>-...`: `fix`, `feat`,
  `chore`, `refactor`, `docs` or `test`, read from the words of the goal
  (`branchTypeOf`, a bug word such as "crash", "errore" or "perde" gives `fix`,
  no match gives `feat`). With a task and the default template the key follows
  the type (`ak/fix-acme-142-questionnaire-lost`); `sessionBranchNaming` joins
  both into one slug. A custom template keeps its own `{task-id}` placement and
  gets `<type>-<words>` as `{slug}`. Existing branches are never renamed.
- The words keep 2 to 5 meaningful words of the goal (`goalBranchSlug`,
  read by `sessionBranchNaming`): English and Italian filler is dropped
  ("devo fare la", "I need to", "please"), accents fold, and the whole slug,
  type and key included, stops at 40 characters on a word boundary. A goal
  with no meaningful word falls back to the plain slug. The
  title written later never renames the branch: it lands during the first turn,
  and a switch then would bump the mount revision under running agents.
- The default branch name is always English, whatever language the goal is in.
  Before the branch is cut, a goal that is not clearly English (the cheap local
  check in `isEnglishGoal`: `detectSessionLanguage` answering `en`, or, when it
  cannot tell, one common English function word such as "the" or "with") goes to
  the Agent naming task model, the same helper path that names sessions
  (`runHelperTask` with `runAuxOneShot`, in `resolveEnglishGoalSlug`), which
  answers a 3 to 5 word English slug. The answer is accepted only as dashed
  `a-z0-9` words (`parseEnglishSlug`); a ticket id of the goal stays in front.
  The call has a 3 second budget: a timeout, an error or an answer that is not a
  slug leaves the local slug above, so a session never waits longer or fails on
  this. An English goal makes no call. An explicit slug and the task id part
  are untouched, and a branch that already exists is never renamed. The answer
  is kept in memory per goal text (`englishSlugCache`, a failure for 60 seconds
  only), and `sessionBranchNaming` reads it, so the start preview, the Settings
  preview and the branch cut agree. `createProjectMount`, `forkMount`, the mount
  preflight and the Settings Branch name preview ask before they read it.
- A child of a Lead gets a short scope instead of the mount commands:
  `buildScopeGuard` with `isAutoChild` lists the folder it writes, the mounts it only reads and what
  it never touches (another session's worktree, the git directory by hand,
  generated output). It has no `mount fork`, `mount switch` or push line.
- A name an agent asks for (`mount fork`, `mount switch --create`) or the New branch form gives goes through the same
  prefix (project, then workspace, then the default). A name that already
  starts with `<prefix>/` stays as it is, `feat/x` becomes `<prefix>/feat-x`
  and a bare `x` becomes `<prefix>/x` (`prefixedBranchName` in
  `resolveMountNaming.ts`). A branch adopted with `existing` keeps its name;
  only when it is not there does the fork cut a new branch, under the prefix.
- A goal that names an existing branch adopts it, with no model call
  (`branchNamedInGoal`, read by `mountPlan`). Only an exact, full branch name
  counts, local or on origin, written in any language ("lavora sul branch:
  ak/x"); a partial or fuzzy name never does. A plain word with no `/`, `-`,
  `_` or `.` counts only when quoted or backticked, and the base branch, `main`,
  `master`, `develop`, `development` and `trunk` are never adopted from text.
  Only what the person wrote counts (`ownGoalOf`), never the text of a task.
  It applies to the first repository mount of a session and only when no
  explicit `existingBranch` seed is set; the seed wins. When the goal names
  several branches nothing is adopted: the new branch stays and the start
  confirmation shows "The goal names 2 branches" with one button per branch, and
  a pick is stored as the seed. The confirmation reads "Uses the existing
  branch <name>", and when `worktree_branch_holder` says another worktree has
  the branch checked out it names that path and offers "Open the existing
  worktree" or "Start on a new branch" (`ExistingBranchNotice`, one component
  for the Overview card and the New session start). Opening the worktree sets
  the `existingWorktreePath` seed: `createProjectMount` checks the holder again
  (`existingWorktreeFor`), mounts that path without creating a worktree and
  skips the worktree setup. A new branch sets `isGoalBranchIgnored`, which
  `mountPlan` reads. The New session start has no session yet, so it keeps the
  pick on the draft (`branchChoice`, dropped when the goal or the folder
  changes) and `startSessionFromDraft` turns it into the same seeds through
  `createSession`. A mount whose `branchOrigin` is `adopted` reads "Existing
  branch" in its branch row tooltip.
- When another live session, or the repository itself, already owns the name,
  the plan takes `-2`, `-3` and so on. An adopted branch is never renamed. The
  frontend sends the full name; `worktree_create` and `bootstrap_prepare` check
  it with `branch_name_problem` (`worktree/branch_name.rs`), the same table
  `isValidBranchName` in `@goodboy/core` is tested against
  (`branch-name.fixture.json`), so a name the ref rules refuse fails before
  anything is created.
- A plain folder gets no mount and no session folder. A new session writes in
  the folder itself: its turns get a write destination of kind `root` with no
  branch, one session writes in a folder at a time under the write set lease,
  and the guard keeps every write inside it ([turns.md](turns.md#where-a-turn-writes)).
  `ensureProjectMounted` answers `in-place` for a folder project and
  `createProjectMount` refuses one, so no path cuts a `sessions/` folder.
  A Lead sends its agents there as a place
  ([auto/projects.md](auto/projects.md#a-project-that-works-in-its-folder)).
- A session an older build gave a folder mount at
  `<project-root>/sessions/<name>` keeps it and keeps writing there: moving an
  agent's earlier output into the user's files would be a write nobody asked
  for. Folder projects always keep that directory; no Goodboy action deletes it.

## Who picks the folders

A new session starts from its task, not from a folder. With nothing pinned in **Projects**,
`mountTaskFolders` (`store/slices/project-mounts/mountTaskFolders.ts`) mounts at start the
folders the task needs, and it is the one rule for this: `createSession` runs it when
`startSessionFromDraft` passes `shouldPickFolders`, and Auto runs it for a writer with no folder
(`pickChildMount`, [auto.md](auto.md)).

- **Which folders.** `taskFolderCandidates` picks the workspace's only repo when it has one;
  otherwise the repo of a linked GitHub or GitLab issue (`issueRepoProjectIds`, the remote host
  and path must both match, an SSH or https remote alike, through `recordRepoProjectIds`) and
  every repo the task text names. The linked repos are the task's own project plus the ones its
  issue URLs name (`taskLinkedProjectIds`), at start and for an Auto writer alike, so a task
  linked by URL only still mounts its repo. A name matches only as a whole word of
  the workspace's own project names, compared without case: `ledger-cores` and `billing-core`
  mount nothing. A name shorter than four characters (`web`, `app`) matches only in backticks
  or as `owner/repo`, so a plain word in the task mounts nothing. The match is a plain index
  scan, no regex.
- **A pin wins.** Any folder pinned in **Projects** turns the rule off; only the pins are mounted.
- **One allowance.** Each candidate goes through `admitProjectMount`, the same gate and proposal
  step an agent's `<<materialize>>` uses (`materializationGate`): the active project, task-linked
  projects and two more per session mount at once, and the next becomes a mount proposal the
  user accepts. At start the issue is not linked to the session yet, so `mountTaskFolders` hands
  the linked repos to the gate (`linkedProjectIds`): they are allowed by themselves and never
  spend one of the two.
- **A failure keeps the session.** A folder that cannot be mounted leaves the session on the
  workspace and reports "Couldn't add <folder> to this session"; the agent can still ask for it
  later. A project in its first lap is never picked, and neither is a `folder` project: it has
  nothing to mount.
- The first-lap session and a blank session (`startBlankSession`) do not pass
  `shouldPickFolders` and start with nothing mounted.

## A new worktree starts usable

A new worktree is a clean checkout, so it lacks what git ignores: the `.env`, the local config, the installed dependencies. Each repository folder has a **Worktree setup** section in Settings, Workspace, Projects (`NewWorktreesField`) with two settings rows per project, never columns, like the first lap phase:

- **Carry into every new branch** (`worktree.carry` in `project_values`, a JSON list). The page lists the git-ignored files and folders at the repository (`worktree_carry_candidates`), none ticked. A secret (`is_secret_name`: `.env`, `.env.*`, `*.pem`, `*.key`, `id_rsa` and the like) reads **secret: only when ticked**; dependency and build folders are left out, and a large tree cannot be ticked.
- **Setup after creation** (`worktree.setup` in `project_values`), prefilled from a lockfile next to its manifest (`worktree_setup_proposal`: `pnpm install`, `yarn install`, `npm install`, `bun install`, `composer install`) with **proposed from pnpm-lock.yaml** until you save. A saved empty value means no setup, an unsaved one means the proposal.

When a session cuts a worktree for a project (`createProjectMount`, `forkMount`; reattaching a removed one carries nothing), `prepareNewWorktree` runs `worktree_carry_into` with exactly the ticked paths and never for a reused worktree. The command only works on a registered worktree of that repository that is not the main checkout, and each path obeys these rules (`worktree/carry.rs`): git must ignore it; a file or folder already there is never overwritten or merged into; a link is never followed, in the main checkout or among the folders of the target; a path that is absolute, climbs with `..` or enters `.git` or `.goodboy` is refused; a file over 5 MiB, a dependency folder, and a folder holding a dependency folder, more than 500 files or more than 10 MiB are never byte copied and are left to the setup step; inside a ticked folder, files with a secret name stay behind unless their own path is ticked. Each path comes back `copied` or `skipped` with its reason, and a failure never fails the mount.

A branch that already exists gets the same files with **Copy setup files** (`copySetupFiles` in `features/worktree`), from the branch menu (`diff.copySetupFiles`), the palette (`session.copySetupFiles`) or a phrase (`mount.copySetupFiles`). It copies the ticked paths of that project through the same command and the same rules, and says in one line which files were copied, how many were already there, why the others were left and which secret files stayed out of a ticked folder (`setupCopyLineOf`). The line holds file names only, never their content. With nothing ticked it opens the project in Settings and says so. A branch with no folder on disk and the main checkout are told apart by `worktree_inspect`, and nothing is copied. Only the person starts it: no agent verb reaches it (`setup-files-only-by-the-person.test.ts`).

The result is saved as `worktree.setup-offer.<mount-id>` and shows at the top of the Branch page, beside the stale dependencies notice (`WorktreeSetupOffer` in `features/worktree`, placed by `BranchSetupOffer`): **Worktree payments-api/retry-webhook is ready.** with what was copied and **Setup proposed: pnpm install.**, then **Run** and **Not now**. Nothing runs until **Run**; it starts the command as the script `setup:<mount-id>` in the worktree (`runDiscoveredScript`), reads **Running pnpm install...** while it works, says nothing once it exits 0 (the offer is saved as done and a finished line shows nowhere), and offers **Retry** with the last line of the error when it does not. An offer that is still waiting closes for good once an agent has worked in that folder (`hasAgentWorked` in `WorktreeSetupOffer`, read from the session's agents by mount id): the folder is in use, so the proposal is moot. The component saves the offer as done on that first sight, so deleting the agent never brings it back. Other places that draw the same offer each close the same way; there is still one copy per surface, not one shared row.

A mount an agent asked for is ready before that agent starts. `mountAutoProject` and `mountAutoTaskFolders` (the Lead's delegation, by name or by named area) and the agent's own mount request (`projectMaterializeBridge`) call `ensureProjectMounted` with `isReadyForAgent`, and `ensureProjectMounted` then waits for `prepareNewWorktree` to finish, after the repository lock and the session lock are released, so a slow install never holds another mount operation of the repository: it carries the ticked paths, runs the setup command (the saved one, else the lockfile proposal, and only when the project may run it, see below, so `pnpm install` and its kin read the lockfile and run the repository's `prepare` script, which turns the git hooks on) as the script `setup:<mount-id>`, and saves the offer as done when it exits 0. Nothing is copied from the main checkout beyond the ticked paths, and a `.env` never travels on an agent's word. A repository with no lockfile and no saved setup runs nothing. A mount opened by hand keeps the offer and waits for **Run**. When the setup fails or takes longer than ten minutes (the app then stops the script), the offer stays open, the mount still opens, and one line (`setupFailureLineOf`) is kept in the offer (`fact`) and in `mountSetupFacts` under the mount id. The offer is saved before the setup starts too, with a line that says it did not finish (`setupUnfinishedLineOf`), so a restart in the middle leaves the offer open and the next agent knows (`readMountSetupFact`). Every kickoff for an agent in that mount carries it as a fact (`PickableMount.setupFact`), so the agent knows to install itself, and the job brief's dependencies rule lets it do so even when its task says not to (`AUTO_DEPENDENCIES_RULE`).

The app runs that setup by itself only in a project the person allowed (`readSetupTrust` in `features/repoTrust`). The answer lives with the trust records in `repo_trust.entries`, per repository: the latest record decides, so **Trust** allows it and **Stop trusting** takes it back. Those buttons exist only for a repository that ships an agent config; in any other, an empty **Setup after creation** stops the setup. Clicking **Run** on the offer, or saving a command in **Setup after creation**, adds a record with the digest `setup` (`trustSetup`), which says nothing about the agent config. Projects that were in the app before this rule got that record once at launch (`seedSetupTrust`), except one whose agent config was refused or still waits for an answer: its setup waits too. In any other project nothing runs: the offer is saved with `isHeld` and reads **Setup waits for you: pnpm install.**, it stays open even after an agent worked in the folder, and the agent gets one line that says so (`setupHeldLineOf`). An agent can still install through its own permission mode, so on the levels that never ask it may do it alone.

A folder with code from outside the repository ([cli-flags.md](providers/cli-flags.md#repository-agent-config)) gets no setup and none of the ticked files, in an allowed project too. Its agent is told not to install unless the person asks for it, and **Run** there allows nothing for the project.

## The first lap and the bootstrap move

A project made from the empty screen starts in its **first lap**. The phase is
one settings row per project (`bootstrap.phase.<project-id>`: `first-lap`,
`moving`, `done`), never a column, and it only moves forward. While it is
`first-lap`:

- One session, the first lap session, writes directly in the project folder
  on `main`. Its turns get a write destination of kind `root`
  (`writeDestination.ts`), and the scope guard says nothing is committed or
  pushed for it. There is no mount and no worktree.
- Files you attach to its messages are written to the session's scratch
  folder (`scratch_dir_prepare`), never under the project folder, and the
  prompt names them by full path (`persistAttachments`, `attachmentDir`), so
  the bootstrap move never picks up an attachment as work.
- Every path that cuts a worktree for that project refuses with one typed
  message (`ensureProjectMounted`, `FIRST_LAP_REFUSAL`): the first-turn rule,
  the + project chip, workflow steps and the query bridge. Starting a session
  opens the first lap session instead of a draft.

Publishing pushes `main` with an upstream and sets `origin/HEAD`
(`project_publish_main`). `project_remote_probe` answers `no-remote`,
`unreachable`, `reachable-no-main` or `main-present` and never acts on a guess.
Once `main` is on the remote, the bootstrap move runs on one click. Uncommitted
work goes into a worktree session named `bootstrap` in this order, and the
project folder is untouched until the copy is verified:

1. A temporary index records the folder as one commit object (`refs/goodboy/bootstrap/<project>` keeps it).
2. A branch named by the workspace template with the slug `bootstrap` and no task (`<prefix>/bootstrap` by default) is cut from `origin/<default branch>` and nothing else changes.
3. A session named `bootstrap` adopts that branch, so its worktree is an ordinary mount.
4. The snapshot is applied in that worktree with a three-way pick and every listed path is hashed against the snapshot. A conflict or a mismatch undoes the session, the worktree and the branch.
5. The folder is cleared by exact paths whose content still matches the snapshot. A file edited since stays and is listed. `git clean` and `git stash` never run.
6. Local `main` is aligned only when it is still Goodboy's single `.gitignore` commit.

A crash leaves the phase at `moving`; the next start verifies the copy and
finishes, or undoes it. A second move is not possible: the phase ends at `done`.

Undoing is as careful as doing. `bootstrap_prepare` returns the tip of the
branch it cut (`branchTip`) and the phase row keeps it. `bootstrap_rollback`
takes that tip and deletes the branch only when the branch still points at it
(`update-ref -d` with the old value); a branch that gained commits is kept with
its worktree, and a phase saved before the tip was recorded keeps the branch
too. The answer is a typed list of what could not be undone (`branch-moved`,
`branch-tip-unknown`, `worktree-not-removed`, `folder-not-removed`,
`prune-failed`, `branch-not-deleted`), and the failure message names each
leftover instead of hiding it.

A writer lease is re-entrant for the holder that has the token: it is granted
again even while another attempt waits in the queue, and the queue keeps its
order.

Only the queue of fixes stands in line (`isInLine`, `drainResolveQueue`). Everybody
else asks once: a refused Apply, push or commit leaves nothing behind, also when its
window reloads or closes. A place in line ends three minutes after the last question.

## Git later

A plain folder gets git only when you ask, or when git shows up by itself.

- **Track with git** (Workspace, Projects, the Git band) reads a first commit
  plan first, read only: `folder_git_first_commit_plan`
  (`src-tauri/src/folder_git.rs`) lists what `git add` would take through a
  scratch git dir outside the folder, so the folder's own `.gitignore` and
  git's global excludes count, and groups it into what goes in, dependency and
  build folders left out by default (they can be ticked back in), and files
  that look like secrets (`.env`, `.env.*`, `*.pem`, `*.key`, `id_rsa` and the like),
  which are always left out and never offered. An env file that is an example by its
  name (`.env.example`, `.env.local.example`, and the same with `.sample`, `.template`
  or `.dist`) goes in like any other file (`is_secret_to_commit`), and it does not stop
  a publish. An agent still asks before it reads one. Goodboy's own `.goodboy` and
  old `sessions/` folders stay out too.
- `Make the first commit` (`folder_git_make_first_commit`) runs `git init` on
  `main` (an empty repository keeps its branch), writes the left out paths to
  `.gitignore`, checks git really ignores them, stages, refuses if a staged
  path still looks like a secret, and commits as git's own identity, or as
  `Goodboy <goodboy@localhost>` when git has none, the same fallback the
  first lap uses. Any failure removes the new `.git` and restores
  `.gitignore` (or the index of an empty repository). No remote is set.
- `convertProjectToRepo` takes the folder's write lease first, so the commit
  never runs while a session writes in place; the error names that session.
  The project becomes `repo` only after the commit and `validate_git_repo`
  resolved. New sessions then cut their branch from local `main`, which works
  with no `origin` (`worktree/create.rs` falls back to the local branch).
  A `repo` project whose git status is `unborn` (no commit yet) takes the same
  path, only to make the first commit: its kind stays `repo` and the status is
  read again. The empty board offers it as **Make the first commit**.
- **Publish to GitHub** on a repository with no remote is the first lap's
  `PublishPanel` and `publishFirstLap`: create on GitHub or link an address,
  then push `main`.
- Git set up outside the app is noticed by `probeFolderGit`
  (`folder_git_probe`, read only) on workspace open, on window focus, when a
  turn ends and when the Git band opens (`useFolderGitProbe`). Its
  `hasRemoteBranch` is true only when git has a remote branch in the folder: an
  address alone is not online. A code folder with commits becomes `repo` by itself,
  only while no session holds its write lease, and the band says so with
  `Keep editing in place`. A documents folder, or a folder inside another
  repository, keeps writing in place and asks once. The answer to keep
  editing in place is one `project_values` row, key `folder.git` =
  `in-place`, and the probe leaves that folder alone after it.

## Hiding .goodboy from git

`goodboy_ignore_status` (`apps/desktop/src-tauri/src/goodboy_ignore.rs`) checks
whether git already ignores `.goodboy` before anything writes to it: it runs
`git check-ignore -v --no-index .goodboy/worktrees/probe`, never a bare
`.goodboy` probe, since a trailing-slash rule (`.goodboy/`) only matches a
probe path that is clearly inside the folder. The check classifies the hit as
the project's `.gitignore`, `.git/info/exclude`, or the user's global ignore
file, and the result is stored on `projects.goodboy_ignore` so a re-check on
every render is never needed. When nothing already ignores it,
`goodboy_ignore_apply` writes `/.goodboy/` to one of those three places, never
more than one at a time, and removes the `.git/info/exclude` entry when the
project switches to the project or global choice. Adopting a repository that
already has commits never touches its `.gitignore` (`repo.rs::adopt_repo`);
only a still-commit-less repo gets the bootstrap write, matching
`create_repo`.

Every ignore-file write goes through `ignore_file.rs`, which has one spelling of
the entry (`GOODBOY_IGNORE_ENTRY`, `/.goodboy/`) and reads the older spellings
(`.goodboy/`, `.goodboy`, `/.goodboy`) as the same line. It works on bytes, so a
file that is not UTF-8 keeps every byte; it writes a temp file and renames it,
through a link to the real file; and it refuses, leaving the file as it was,
when the file cannot be read, is read only, or is a link to nowhere. The refusal
shows as `read_only` or `io` in the Git band.

## Rows and disk

`session_worktrees` is the mount table. The row id is the mount identity; a
project id names the repository that owns the mount, never one checkout. Each
row owns its current branch, nullable current path, last path, attachment,
disk observation and a revision. Every lifecycle write is a compare-and-set on
that revision, so a write that loses a race reports it instead of overwriting.

Pull request ownership lives in `mount_pr_links`, independently of the
branch-keyed provider caches, so a switch can clear the current provider
projection without deleting request history. `pr_series` and
`pr_series_members` store explicit grouping and order; they never infer a
stack from commits.

Hydration and archive restoration inspect every stored repository worktree
before projecting it as writable. Disk states:

- `present`: the worktree was seen registered.
- `missing`: git reported the path gone. The row detaches and keeps the last
  path; when that write loses a revision race, the rendered view still says
  `missing`, because git's answer does not depend on the row.
- `removed`: a Goodboy action removed the directory.
- `unchecked`: the repository could not be read (unplugged volume, git
  error), and only then. The mount renders unavailable but is never treated
  as gone, so cleanup cannot mistake an unmounted drive for a deleted
  worktree.

## Lifecycle

- **Attach** creates or adopts a worktree and inserts the row.
- **Switch** changes the branch of one mount in place, and a mount follows by itself when its worktree lands on another branch (a rename or a checkout), adopting it unless git is mid-operation or another mount holds that branch.
- **Fork** creates another mount from an explicit base and leaves the source
  intact.
- **Close branch** (`unmountMount`) detaches one branch and keeps the row. Its
  confirm (`mountCloseConfirm`) offers **Remove the folder** and **Keep the
  folder** on a clean branch, and only **Keep the folder** while the folder holds
  uncommitted changes or commits not pushed. Remove passes
  `onKeptFolder: 'refuse'`: when git keeps the folder the operation fails and the
  row stays attached as it was. Keep passes `keepDirectory`. A branch a run still
  uses keeps the older close, which detaches even when the folder stays.
- **Remove** removes the worktree of a mount whose work is complete, from its
  row or, for archived sessions, from storage settings, and keeps the row.
- **Remove from session** on a project (`detachProject`) takes a project out of the session: every mount
  of that project is cleaned up per the chosen disposition and its row deleted,
  unless the mount has a pull request (a stored `mount_pr_links` row or live
  host data). That row is the record of the work: it stays, detached, with its
  last path, and only the folder goes, because deleting the row cascades to the
  link. Undo then attaches that same mount (`attachMount`) instead of creating
  a second one. Each mount is its own removal; one that fails is reported with its reason, the
  rest still go, and the write destination is always handed over afterwards.
  The confirm asks "Remove ledger-core from the session?" and offers Remove and keep
  files, Remove and delete worktree, or Remove and delete files for unsaved work. When the project had one mount, the
  toast carries Undo (`announceUnmount`): `remountAfterUnmount` mounts the
  project again, on the kept folder when the files stayed, otherwise on the
  same branch in a new worktree. A failed Undo leaves the project unmounted and
  says "Couldn't undo the operation". With two or more mounts the toast has no
  Undo, because one mount call cannot restore several. Undo passes the branch
  and kept folder as `restore` to `ensureProjectMounted`, which
  `createProjectMount` honors even when another repository of the session is
  still mounted (the branch seed only applies to the first repository).
- **Mount** from the picker (`mountWithUndo`) offers Undo only for what that
  request changed: the mount it created and, for a folder added with Choose a
  folder, the workspace entry. A plain folder that works in place, or a project
  that was already mounted, gets a toast without Undo. Undo removes only the
  created mount, after a fresh read shows it at the revision it was created
  with; a dirty worktree or a failed removal keeps the mount and the Undo. The
  stages it finished are remembered, so a retry after a failed workspace
  removal only retries that step, and a folder another session uses by then
  stays in the workspace.
- **Forget** deletes the row of a mount that is already off disk or kept on
  purpose; it never touches the directory. **Remove from session** on a closed or
  deleted branch (`mount.forget`, `mount.removeGone`) runs at once with Undo, and asks
  only when a kept folder goes too: `restoreMountRow`
  puts the deleted row back as it was. A deleted branch whose kept folder was
  removed comes back without it, and the toast says so.
- **Remove from session** on an idle folder (the next step) offers Undo, which attaches
  the same mount again at the revision the removal left (`attachMount`).

Removal always goes through the checked Rust removal boundary: safe mode
refuses dirty work, locks and open users, and local branches are preserved.
Every mutation of one mount holds the repository lock, then the mount lock,
so two operations on one repository never interleave.

## Operation log

`mount_operations` records filesystem and provider mutations under a
caller-owned request id, before the external action runs. Statuses: `pending`
(a cleanup proposal waiting for the user), `running`, `succeeded`, `failed`,
and `uncertain` (the external action may have happened but the row write did
not land). A retried request whose operation `succeeded` reuses its result,
which makes retry idempotent across the observable interruption points. It
cannot infer a request that was never recorded.

Every directory removal outside unmount runs through `runMountRemoval` as a
`remove` operation: it is logged `running` before the disk is touched, with
the mount id, path, whether the directory was meant to stay, and how the row
finishes (`clear-path` keeps the row without a path, `drop-row` deletes it).
A cleanup that fails closes the operation `failed` with the row untouched; a
row write that throws or loses its revision leaves it `uncertain`. A cleanup
proposal is also a `remove` operation, but it only ever sits in `pending`,
which is what keeps the two apart.

## Recovery

Loading a session's mounts runs recovery once per session, and again on the
next load after any operation turns `uncertain` (marking one re-arms the
session; recovery's own `uncertain` marks do not, so an unreadable repository
is not retried on every load). There are no timers. Each operation is handled
under its repository lock and re-read once the lock is held, so recovery never
touches an operation that is still in flight, and skips one that settled while
it waited. Recovery reads every unsettled operation and finishes the database
step when the disk
already reached the target: a forked worktree that exists gets its row, an
unmounted worktree that is gone gets its row cleared. An operation whose
repository cannot be read stays `uncertain`.

A `remove` operation is finished from its recorded input, never from a live
closure: a row that is already gone closes it; a path git reports missing gets
the recorded finish applied (a `drop-row` settles the mount's cleanup
proposals before deleting the row, since the proposal's mount link is cleared
on delete); a directory that was meant to stay lets a `drop-row` delete the
row; any other directory still there closes the operation `failed` and stays
on disk for the user to retry. Recovery never deletes a directory.

A mount can also go `unavailable` because its project's whole folder moved,
not because the mount itself was touched. That is not a recovery case: the
fix is `Locate moved folders` (`features/workspace/components/
LocateMovedProjects/`), which rewrites the project's and its mounts' paths
and repairs git's worktree links; see
[architecture.md](architecture.md#moving-a-projects-folder). Once the
project's `root_path` is corrected, the next git status read clears the
mount's `disk_state` on its own.

## Base branch

Every call that compares a mount with its base passes one name: the mount's
own base, then its project's, then nothing. `resolveMountBaseBranch` and
`selectMountBaseBranch` make that choice, and no caller writes `main` itself.
With no name, Rust finds the repo default in one ordered list: `origin/HEAD`,
then `main`, `master` and `develop` (the remote copy first), then the branch
the main checkout sits on. A checkout never becomes its own base, whatever
the name, so a repo with no default at all stays unknown and branch cleanup keeps
what it cannot place. Creating a mount may cut from the main checkout branch.
The rebase plan and the history graph take the same optional name.

Goodboy talks to one remote per project, and it is named `origin`. That is a
written decision, not a default: `remote::resolve(root)` answers `origin` when
the repository has it and nothing otherwise, and the probe, the publish push,
the project fetch, the base fetch and the branch cleanup pushes all ask it. A
project whose only remote is called `upstream` reads as having no remote
(`no-remote`), and Publish adds `origin` for it; Goodboy never probes one remote
and pushes to another. Every git network call runs through
`remote_auth::run_git_authenticated` (the credential helper table lives there,
today `github.com` through `gh`), which returns the real `GitError`: a refused
push is a `git` error with git's own text, and only a call that ran out of time
is a `timeout`. The cleanup pushes (`branch_delete_checked` with `alsoOrigin`
and `branch_restore` with `pushToOrigin`) use it too, with the workspace's
token, and lease the remote branch by its qualified name
(`refs/heads/<branch>`).

## Cleanup proposals

When a lifecycle step must continue but a directory cannot go (dirty, locked,
in use), cleanup records a `pending` proposal instead of deleting. Archiving a
session never deletes either: it proposes cleanup for every mount still on
disk. Archive evicts the mount views and host data from the store; opening the
archived session reads them back (`loadSessionWorkRecord`): every mount row,
detached ones included, and the latest stored pull request link of each
(`canonicalPullRequestLinkOf`: last observed, then newest created), which
the mount rows show when no live host data exists (`buildMountRows`). Next
treats every retained mount whose request is merged or closed as settled work,
attached or not (`settledMountIdsOf`), so unmounting a merged branch never
brings Review the changes back. Restore (`unarchiveTask`) reads the work record
first, then (`reopenArchivedWork`) attaches again each detached repository mount
whose latest link is still open, with `canFetchRemote`: the worktree is created
from the remote branch when the local one is gone, or from the pull request head
(`pull/<n>/head` on GitHub, `merge-requests/<n>/head` on GitLab); a local
branch that still exists is checked out as recorded. A mount that cannot come
back keeps its row, the failure is reported with its reason, and the closed
worktree notice on the overview offers Reopen, which takes the same recovery
(`recoveryAttachOptionsOf`). When the branch was deleted, Reopen stays offered
only while the stored link is open on a host with a pull request head ref
(GitHub or GitLab, `fetchableRequestOf`). Merged and closed work is not attached again. Deleting a directory is always a named user action (unmount, remove,
detach). A proposal reaches the Overview Next slot (`cleanupSuggestionOf`) as
one row `Review the <project> worktree` with the reason and the size
(`#418 merged · 412 MB`, or `Session archived`), or one row `Review 2 merged
worktrees` for several. The row only opens the Cleanup list in Storage
(`openStorageCleanup`); it removes nothing. There the worktree goes with
`git worktree remove` after its folder and its git admin folder are copied to
the Trash (`worktree_cleanup_trash`), and Undo moves both back and registers
the worktree again (`worktree_cleanup_restore`). On Windows the copy and the
Undo are the same, and the worktree goes by the rename. A proposal settles when its
worktree is removed (`settleMountCleanup`). The list never offers a worktree
that has unpushed commits, changes, an open terminal, a running process or an
agent still using it (`isMountInUse`, shared with Delete folder and branch). A live
Lead holds the folder it works in and every folder a child of its current
generation worked on, settled or not, also with no primary mount; a Lead that
only talked holds nothing. The primary mount is never read. The hold is read
again from the database right before a folder moves or goes, after a merge too
(`leadHoldBlockOf`, `readHeldMountIds`); state that cannot be read keeps the
folder. A worktree in use
is offered only once its pull request is merged. Remove from session keeps its own removal,
since it is the act itself. `Not now` hides the row with Undo
(the proposal stays pending, keyed by its request ids). Paths that
outlive their row move to `retained_worktree_paths` and are probed later;
anything a worktree scan finds that no row, retained path or unsettled
operation owns is reported as an orphan.

`retained_worktree_paths` is the ledger of every folder Goodboy no longer
uses. A row may have no session, mount or workspace: an orphan the scan found
is written with `reason = 'orphan'` and `first_seen_at` set to the first scan
that saw it, and deleting a workspace sets `workspace_id` to null instead of
dropping the row. The scan walks `worktree_roots`, the registry of every
repository where Goodboy created a worktree. A root is written for each repo
project, disconnected ones included, and by `createProjectMount`, `forkMount`
and `attachMount` before `createWorktree` runs, so a crash between the
folder and its row still leaves the root registered. The registry has no
foreign key, so a root outlives its project and its workspace. An orphan row
never blocks a mount or a retained transfer from taking its path: the owner
replaces it.

Removing an orphan only touches a direct child of `<repo>/.goodboy/worktrees/`
(on Windows, of the repository's short folder) or of the repository's folder in
a place that was chosen.
A symlink, a nested path, a folder in any other worktree root and a clone of
another repository are refused. On Windows the short folder outlives the
repository, and a second repository at the same place gets the same one. Git's
own link tells them apart: a folder with a `.git` that git doesn't list for this
repository is kept, because it may belong to another (`different-repository`).
A folder git still registers goes through the
same checked removal as an unmount, so uncommitted work keeps it. So do
commits that no remote branch and no default branch contain, unless the caller
passes `allowLocalCommits`: the Storage page does, because the branch keeps
those commits, and its confirm says how many folders have them. A folder git
no longer tracks cannot be checked for changes, so the bulk action keeps it
too. Either one is removed only after the user confirms that folder on its own.

The Storage page does not poll the process monitor, so each removal first
refreshes the snapshot (`refreshMonitorSnapshot`) and fails closed: when the
read fails, or the platform cannot list processes (`isPlatformSupported` is
false), the folder is kept with the reason "Could not check for running
processes". The ledger alone never decides, because an unreadable monitor
reads as "no processes" and would delete a worktree something still runs in.

## Driving mounts from an agent

A turn drives its mounts through the bridge's `mount` and `series` verbs and
the two request-create verbs. The transport, the refusal codes and the rule
that a mount is named, never guessed, are
[query-bridge.md](query-bridge.md#mounts)'s. A spawned
turn already carries `GOODBOY_WORKSPACE_ID`, `GOODBOY_SESSION_ID`,
`GOODBOY_MOUNT_ID` and `GOODBOY_RUN_ID`; `--mount` addresses any other mount.

- **Read before writing.** `mount list` returns each mount's id, project,
  branch, base, path, attachment, disk state and revision. `mount inspect`
  adds the observed head, the removal safety with its blockers and, on
  request, the size. A turn checks that the head matches the mount before
  changing files, and that removal is safe before asking for it.
- **Fork keeps both lines of work.** The new branch is cut from the named
  base; the source mount, directory, branch and request links do not change.
  Fork is also the only way an agent makes a branch or worktree for the
  session: it cuts the worktree under `<repo>/.goodboy/worktrees`, attaches it
  and answers with the mount id and path. Agents are told never to run
  `git worktree add` or `git checkout -b` for session work.
  `--existing` attaches a branch that already exists, checked out as it is and
  never renamed. Creating a mount for a branch name that already exists locally
  attaches that branch (`worktree add <path> <branch>`), a branch only on origin is
  tracked, and `-b` cuts a new branch only when neither exists
  (`attachable_source`).
  The answer asks for a new turn: the current one stops, and Goodboy queues
  one continuation turn bound to the new mount, told that uncommitted source
  files are absent so it cherry-picks what it needs. A Lead child with no open
  attempt gets none, and the fork is refused while a Lead tree of the session is live.
- **Switch moves one line of work.** The mount keeps its id and path, and
  request links on the previous branch stay as history. `mount activate`
  changes only the mount the next turn uses; a running or queued git or
  provider action keeps the mount id and revision it captured when queued.
- **A mismatch is resolved by intent.** A raw checkout, switch or detached
  HEAD never rewrites stored ownership: inspection records the mismatch and
  mount-scoped writes refuse until `mount resolve` names an intent. `switch`
  adopts the observed branch on the existing mount; `fork` adopts it on the
  existing directory and creates a second mount for the recorded branch. An
  in-progress merge, rebase or cherry-pick is finished first.
- **A stopped rebase says so in the Overview notices.** Only `rebase-merge/` or
  `rebase-apply/` count, as git reads them. The Overview notices slot
  (`OverviewNotices`, one `MountNotices` per open mount) shows a
  `Rebase stopped` notice with `Fix with an agent` (a `Rebase on <base>`
  agent on that mount finishes it), `Open in Terminal`, and `Abort rebase`
  behind an inline confirm (`worktree_abort_rebase`, which refuses when no
  rebase is stopped).
- **A finished worktree is one whose request merged or closed**
  (`isCompletedRequest` in `buildMountRows`, `mountRowModel.ts`). Ancestry never
  decides it, so a row never moves when its worktree status arrives.
- **A GitLab row reads the same facts as a GitHub one.** `refreshSessionMr`
  fills the `gitlab` entry of `mountRequests` per mount and, for an open merge request only, reads it
  once more (`gitlab_get_mr`: the head pipeline and the merge status) with its
  approvals (`gitlab_mr_approval_state`), at the cadence of the refresh and in
  no loop of its own. `mapMrToPullRequestState` turns them into `checks`
  (`success`, `failure`, `pending`, or null with no pipeline), `mergeable`
  (false on conflicts, null while GitLab is still checking) and
  `reviewDecision` (`approved` once approvals are met, otherwise
  `review_required`; GitLab has no changes requested), so the sidebar glyphs,
  the readiness and the Board read a real state. A failed extra read leaves the
  fields null and never fails the refresh.
- **Requests are created per mount.** Creation refreshes the provider first,
  so a retry after the remote accepted a request attaches the existing one
  instead of opening a duplicate. GitHub and GitLab requests open as drafts
  unless the turn asks for ready.
- **A row reads its request from `mountGithub`, and every git action refreshes
  it.** `refreshSessionPr` fills the entry per mount (`gh pr list --head
<branch>`). Creating, merging, closing, reopening, marking ready or draft
  and editing a request refresh it forced. So do a push (`pushBranch`, the one store verb
  the header, the suggestion, the resolve push, Auto and the history family share, and which also
  re-reads that worktree's status so the ahead count drops at once), a history push
  (rebase or rewrite) and a branch switch on any mount. Changes made outside
  the app (an agent that ran `gh`, a terminal) are caught cheaply:
  `recheckSessionMounts` runs when an agent turn ends and when the window
  regains focus (`useSessionFocusRecheck`, debounced 400ms, current session
  only). It makes at most one refresh per mount, skips a mount that is loading
  or whose request merged or closed, and skips a mount fetched in the last 5s
  (turn end) or 60s (focus). The five-minute sweep (`sweepRequests`,
  run by `useGithubPolling`) and the PR watch are described in
  [hosts.md](./hosts.md#how-the-store-keeps-every-host-fresh). When a sweep holds two or more GitHub mounts of one repo, it reads every branch
  of that repo with one batched `gh api graphql` request (`listPrsForBranches`,
  20 branches per request, behind the `gh_run` allowlist) and hands each mount
  its answer; if that request fails, each mount asks on its own. The sweep's timer and its visibility sweep
  skip mounts already fetched with no request, so only the recheck finds a PR
  opened outside the app. There is no faster global poll.
- **The push count re-reads with the request.** Every push surface (the
  suggestion, the branch word, the sync control, the Diff's `Push branch`,
  Rewrite history's on-origin commits) reads one state, `branchPushStateOf`
  over `worktree_status`, which compares HEAD with the branch's own
  `<remote>/<branch>` ref ([traps.md](./traps.md)). An in-app push or history
  push re-reads the worktree status at once (`refreshWorktreeStatuses`).
  `recheckSessionMounts` re-reads the session's worktree statuses first, on
  turn end and on focus, with or without GitHub, so a push by an agent or a
  terminal, which moves the shared tracking ref, clears the count. A push
  from another clone does not move that ref: when a request refresh returns
  a head sha that differs from it, `syncBranchRefToPr` fetches that one ref
  (`worktree_sync_branch_ref`) and re-reads the status. No other fetch runs.
  The command answers `updated`, `unchanged` or `failed` with git's message
  (credentials redacted): a failed fetch is never read as "nothing changed".
- **Refresh re-reads a session on demand.** The header's Refresh button
  (before Archive and Delete, hidden on an archived session), ⌘R and the
  palette's `Refresh session` run `resyncSession`: mounts and branches from
  disk, the local branch and worktree status caches, linked work items, and
  every provider request and the review threads of the open session forced,
  all through `sweepRequests` for that session. The
  glyph pulses in place while it runs (`sessionSyncing`), the page stays live,
  and a failure raises an error notification with the provider's message.
- **A series is declared, never inferred.** `series create` names the split
  and its size; `series set-member` places a mount at a position, or reserves
  a planned position when no mount is given. Generated request text carries
  a "Part of" line with the work item and the position, never a closing
  reference for the series. The Branches block shows what was declared and
  nothing else: **Part 2 of 3** on the row, one strip per series, and the
  planned positions with no mount named as planned. **Merge in order**
  (`mergeSeriesInOrder`) walks the parts by ordinal, re-reads each request
  through its host port, stops at the first part that is closed, draft,
  conflicting, failing or waiting for changes, and merges through the same
  `mergePr` verb as a single request, so a refusal reaches the person with the
  host's words and a second run resumes at the first part still open. It runs
  on `mergeInOrder`, the engine of the Board's merge train
  ([board.md](./features/board.md)), with no update, no wait and no Lead: a
  series stops where the train would rebase or wait.
- **Retry reuses the request id.** After a timeout the turn reads the
  operation back before acting again; recovery reconciles what the disk and
  the database reached.
- **Directories go through unmount.** An agent unmounts through the bridge
  instead of deleting a folder and gets back `removed`, `missing` or `kept`
  with a reason. Archive, delete, storage settings, merge cleanup, unmount and
  orphan cleanup share one refusal policy: a running agent, a bound terminal,
  a writer lease, a lock, a git operation in progress, dirty tracked or
  untracked work, or ignored files that exist only there, such as a local
  `.env` or database (`ignored_files_at_risk`, unread counts as present).
  Folders a tool rebuilds and copies identical to the main checkout never
  block. The local branch survives every one of them except the
  after-merge rule below, and `mount attach` recreates a worktree from it.
- **After a pull request merges, a rule decides.** Workspace settings carry
  `After a pull request merges` (`workspaces.after_merge`): `Ask first`,
  `Delete folder and branch on this Mac` or `Also delete the branch on
origin`. A repo project can override it from its row editor
  (`projects.after_merge`, `Same as workspace · …` first). A workspace that
  existed when the rule shipped was migrated to `Ask first`; a workspace with no
  saved choice deletes on this Mac. When polling sees the merge and the rule is not `Ask first`,
  `runAfterMergeCleanup` deletes only a branch Goodboy created
  (`session_worktrees.branch_origin = 'created'`; older rows read `unknown`
  and are never deleted by the rule), only if `branch_merge_state` says it
  is merged or has no commits of its own, and only after the folder
  unmounts cleanly. Polling stores the head at merge on the request link
  (`mount_pr_links.merged_head_sha` and `merged_at`: GitHub `headRefOid`
  and `mergedAt`, GitLab `sha` and `merged_at`, Bitbucket the source
  commit), and a later poll without it keeps the stored one. A Bitbucket mount
  also keeps the `checks` and `reviewDecision` of its open pull request in the
  mount slice, refreshed with the request (one extra statuses call per refresh,
  open requests only), so the sidebar, the Board and the Now chip see a failed
  status or a requested change. A squash merge
  is read only from that record: its `merged_head_sha` is merged when the local tip (and
  `origin/<branch>`, if any) is an ancestor of it, and `Merged, then N new
commits` otherwise. Without a record, only a merge commit or a rebase
  counts. The tip is parked
  under `refs/goodboy/deleted/<branch>`, then `git update-ref -d` deletes
  the branch only if it still points at the checked sha. The origin choice
  runs `git push origin --delete` with `--force-with-lease` (on the merged
  head when the link has one, so a push after the merge refuses) and is off
  when
  GitHub already deletes merged branches (`delete_branch_on_merge`, read
  once a day). Anything kept falls back to the merge cleanup proposal with
  the reason (`Kept goodboy/fx-rates: 2 new commits after the merge.`).
  Each deletion is a `deleted_branches` row and a `branch_deleted` Activity
  row with `Restore`; the parked ref and the row go after 14 days.
- **Request identity is verified, never guessed.** A request missing from the
  database is attached to a mount only after a provider lookup confirms its
  provider, host, repository, number and head branch. A branch name alone
  does not prove earlier intent.

## Branches that are not the owner's

The branch pickers (New branch `Existing branch`, New branch for a task) list three groups from `useBranchChoices`:
`On this Mac` (local branches), `Open pull requests` (open requests of the
repository, from `gh pr list`, fork heads left out) and `On origin` (remote
branches nobody has locally, from `worktree_list_remote_branches`). Each entry
carries the request number and its author when known, and the search matches
the name, the number, the author and the request title. The list opens on the
branches already read and refreshes after a background `git fetch --prune
origin` (`worktree_fetch_remote_branches`). `mergeBranchChoices` merges the
three sources; a request whose branch was never fetched is still offered.

Choosing a branch that exists on origin and not locally checks out a local
branch tracking `origin/<name>`, never one cut from the base. The guard lives in
Rust, so it holds for typed names too:

- `worktree_change_branch` with `createNew` and `worktree_create` for a new
  branch name first fetch that one ref. When `origin/<name>` exists and no local
  branch has the name, the worktree is added or switched with `--track` on it.
  When a local branch with the name points at the same commit, it is used as it
  is. When the local branch differs, the call fails with the typed error
  `local_branch_differs` and nothing is overwritten; the form shows the message
  inline. Switching onto an existing name that is only on origin does the same
  `--track`.
- The fetch decides. When it says origin has no such branch, a cached
  `origin/<name>` is stale and is ignored. When origin cannot be reached and a
  cached `origin/<name>` exists, the call fails with a "could not look up"
  error instead of adopting what may be old commits; with nothing cached a
  fresh branch is still cut, so work offline keeps going. The fetch passes `--`
  before the branch name, and the two commands that take a branch from the
  frontend refuse a name that starts with `-`.
- A mount made this way is `branch_origin = 'adopted'`: `worktree_create`
  answers `trackedRemote`, `worktree_change_branch` answers `adopted`, and
  `updateSessionMountBranch` writes the origin with the branch. Only a switch
  onto a fresh name keeps `created`, so the after-merge rule never deletes a
  teammate's branch. An adopted fork keeps the name as typed, without the
  workspace prefix.

A mount that was stranded before the guard (the branch was cut from the base
while `origin/<name>` has the commits) is repaired in place. A row whose
worktree has nothing past the base and either an open request or an upstream of
its own name that is behind runs `worktree_remote_branch_state` once per head
(one fetch of that ref). When origin has commits the local branch lacks and
contains the local tip, the row shows one notice with `Use the PR's commits`
(`ForeignCommitsNotice`). The button is disabled with the reason while the
worktree has local changes. `moveMountToRemoteCommits` runs
`worktree_use_remote_commits`: it refuses a dirty tree and a local branch with
commits of its own (`local_branch_differs`), then fast-forwards to
`origin/<name>` with `merge --ff-only` and sets the upstream. It never resets or
rewrites anything. The row then records `adopted` and re-reads its status. No
migration is involved.

## Rendered view is not the row

`verifyMountViews` patches the rendered view (unavailable, detached) without
writing the row when git cannot confirm a worktree. A guard on an action the
UI offers reads the rendered view, not a fresh DB row; otherwise it refuses an
action the user can see, or allows one on a mount the user sees as gone.

## Worktree rows and the Overview notices

The Overview shows one block per project ([features/overview.md](features/overview.md)).
A branch is one row of its Branches section, whose pages (Pull request, Comments,
Changes, Commits, Checks) are the tab strip of the Branch page. Its row menu (the `⋯`, a right click, Shift+F10) holds the
`mount` kind of the action registry (`features/actions/kinds/mount.ts`). The
rows per state are in [context-menus.md](navigation/context-menus.md#what-each-object-offers).
The delete of a merged branch offers Close branch instead in its confirm
(`altActionId`), and Close branch is hidden on a merged or a gone branch (`placement`). Close branch
is a danger row. Its Keep the folder outcome is `mount.closeKeepFolder`, kept
out of menus (`placement: 'palette'`) and reached as the confirm's alternative.
The navigation rules live in [navigation/session-rail.md](navigation/session-rail.md#session-page-tabs).

What a worktree asks the user to decide shows once, as the first rows of Next on
the Overview (`OverviewNotices`, one `MountNotices` per open mount, the first lap
`LapPublishNotice` with Publish before any mount exists). A closed worktree and the
**Also in** chip sit under Branches:

- **A closed worktree** keeps its row under Branches. `useClosedBranch` words its state:
  `Closed, folder kept`, `Folder removed` or, when its branch was deleted locally and
  on origin, `Branch deleted` (`checkMountBranchGone`). `ReopenBranch` offers `Reopen` or `Reopen branch`,
  which restores a deleted branch first when Goodboy kept a saved copy
  (`restoreGoneBranch`), and the row menu holds `Remove from session` (`removeGoneMount`, after the
  dirty-files guard).
- **A failed action** of that mount raises `MountActionFailureNotice`
  (`danger`, `Couldn't <verb> <project>`, `Details`, `Retry`); a failure whose
  cause cannot change shows no Retry and can be dismissed.
- **A stopped rebase**, **foreign commits** on origin (`ForeignCommitsNotice`),
  **a branch drift decision** (`MountBranchDecision`: `<project> is on another
branch`, one gray line `Expected <branch>, found <branch>` with each branch in
  truncating mono, `BranchExpectedLine`; the buttons carry the choice) and the
  **Also in** chip of a branch another session holds (`AlsoInNotices`): one
  chip per other session, with the project names when it holds more than one.

Nothing is drawn when nothing is present.

A worktree row of the session level is also a drop target for a linked task
(`data-task-drop="branch"`): dragging a Linked row onto it moves the task to that
branch, Alt copies (`useTaskDrag`, `useTaskDropState`). Every placement change
goes through `moveSessionExternalTask` (`to` a session or a branch of the
task's own project, `isCopy` keeps the source): it computes the next rows of that
task and writes them once, so one Undo restores the exact rows, including
removing a generated session row. `assignSessionExternalTask` and
`takeOffSessionExternalTask` are thin callers of it. A task of another project is
refused. **Link a task to this branch** (`mount.putTaskOnBranch`, in
Search or run) opens the put on a branch picker anchored at the branch row. `forkMount` takes `taskIdentifier` and `taskTitle` so a
worktree made for a task is named `{prefix}/{task-id}-{slug}`. The Linked rows,
the Board card and the sidebar dedupe by provider and external id
(`distinctTasks`); a task only placed on a branch is a Linked row too, named
`on <branch>`.

## On the session overview

The Branches section draws the branch facts, read by `useBranchFacts`
(`features/session/central/branches/`) from `useMountRows` and `mountRequestOf`.

- Every branch is one 40 px row of one list (`BranchList`), so every column lines up:
  the branch name (never the folder), the project, the request with its state word,
  the changed lines and the runs. A row never says it has a card in Next, that a
  question waits or that an agent runs: the sections above say it once. A row opens
  the Branch page of that mount and holds no step: a verb lives only in Next.
- `branchStoryOf` is the one function that turns the facts into the step word,
  the tone, the blocker and the dots. The row
  and the rank read it.
  `useBranchFacts` reads `finishedRows` too, and `branchEntriesOf` hands
  merged and closed branches back as `finished`, outside the list: the Done
  card names them in one line. The story names a `BranchState` and its tone
  comes only from `WORK_STATE_TONE` (`workStateTone.ts`), the table in
  [rail-and-work.md](../packages/ui/design/rail-and-work.md); never from whether the
  branch has a card in Next. An approved branch that cannot merge says
  Conflicts, amber.
- The order is `branchEntriesOf`, one rank table (`RANK_OF_STATE`): blocked
  (checks failing, conflicts, changes requested, remote branch gone), ready to
  merge, your move (not pushed, no pull request, draft, nothing committed),
  a branch where an agent works, waiting on others (in review, checks running,
  in merge queue, open, rebasing, not read yet). Ties keep the order the facts
  came in; a card in Next never lifts a branch. Merged and closed branches come last and fold
  after the newest three (`branchListOf`).
- Check names and open conversations come from `PrDetail`. `useBranchDetails`
  reads it with `refreshSessionPrDetail({ mountId })` only for a GitHub branch
  that is open, fresh and has failing checks or a change request, on the
  existing 30 s detail TTL. It asks again only when the mount, its pull
  request number or the PR snapshot time (`fetchedAt`) changes, never because
  its own detail read changed `mountGithub`. A failed read records
  `mountDetailFailures[mountId]` (time and mount revision) and the same
  revision is not read again for 60 s unless forced; a new revision reads at
  once, and a failure that lands after the revision moved is dropped.
  `branchDetailOf` drops a detail of another pull
  request number. GitLab and Bitbucket, and a read that failed, keep "Failed
  on the last push" and "A reviewer asked for changes"; a read detail says the
  check names ("static-analysis failed") or the threads ("2 threads to
  answer").
- PR cards are gated per branch in every overview: `deriveNextSteps` skips fix
  checks, mark ready, merge, open PR and push on a mount only while an agent
  runs on that mount (`isMountBusyOf`, see Next steps in
  [concepts.md](./concepts.md)). The Open a pull request and single Rebase
  card titles name the branch when two mounts share a folder (`mountLabelOf`).
- Host nouns: `#` for GitHub and Bitbucket, `!` for GitLab. Both read through
  `mountRequestOf`, so `#309` and `!42` sit side by side.
- Behind is `distanceBehind` on `useWorktreeStatuses`, the number the rebase card
  uses (`features/suggestions/useSessionSuggestions/`).
- A stale read is one `isFresh` calls old (`features/suggestions/nextStepGates.ts`,
  8 minutes). Checks is the current stage, the word is Open or Draft and the
  blocker says "Checked 12m ago" (`branchFactsOf`, `branchStoryOf`).
- A step that cannot apply is a short dash (`skipped`) in its slot, never a
  pending circle, so the six slots still line up. Only a fresh read can skip
  (a stale read keeps every circle), and only when the host data proves it
  (`mountRequestOf` projects `isChecksAbsent` and `isReviewOptional`):
  - Checks, GitHub: `checks` is null and `checksUnknown` is not set (the
    `statusCheckRollup` is empty; an unreadable rollup keeps the circle).
    GitLab: the merge request has no `headPipeline`. Bitbucket: never skipped,
    because a null `checks` also means the statuses were not read.
  - Review, GitHub: `reviewDecision` is null and `reviewRequests` (read with
    the PR list, `hasReviewRequests`) is empty; a requested reviewer keeps the
    circle. GitLab: approvals were read, none are left and nobody approved.
    Bitbucket: the pull request is open and has no reviewer, so no decision.
  - A branch with both skipped reads Ready to merge ("No checks or review
    required"). A failing check is never skipped.
  - A queued pull request (merge queue or auto-merge, `queued` in
    `PullRequestStateKind`) shows In merge queue on the Merge stage as the
    current step.
  - Every stage names itself and its state in the shared Tooltip ("Checks
    skipped" for a dash), the track's accessible name lists every stage with
    its state, and the skipped steps (`BranchStep.name`) are named in the row's
    accessible name.
- Only GitHub gets a PR card. `useSessionSuggestions` reads `mountGithub` alone
  for the PR verbs, so a GitLab or Bitbucket branch shows its state in the list
  and has no Mark ready, Merge or Fix checks card.

## One port per worktree

Every live mount (attached, with a folder, in a session that is not deleted) owns
a block of ten ports from 41000, and every new terminal and script opened in its
folder gets the first one as `PORT`. A mount keeps its block while it lives: the
block comes from a hash of the mount id, and an older mount claims first when two
hash to the same block. Once given, a block stays with its mount until the app
quits, even when the older mount that pushed it aside leaves. A terminal or script outside every mount keeps the app's
environment (`mount_port.rs`, read by `terminal_open` and the two script runs).

`PORT` is a promise only to a tool that reads it. A project that writes its port
in code ignores it: a port in a `package.json` script (`vite -p 5173`), in
`vite.config.*` (`server.port`) or in a compose file. Vite reads no `PORT` at
all, so a Vite project needs `--port $PORT` in its dev script. A terminal opened
before the mount was live keeps the environment it started with. The overlap
read carries each mount's port and `hasFixedPort` (`watched::has_fixed_port`),
so a surface can show the mount's own port and say when the code sets it.

## Overlaps between mounts

Two sessions on one repo never write over each other: each has its own
worktree. They meet at the merge. The overlap read says it earlier. For every
live mount it lists the files the branch changed since its merge base with the
base branch, committed, edited or new. Two mounts of the same project that list
the same file overlap. The source is git on disk, never a table, and nothing is
stored (`overlap_read` in `overlap.rs`: `git diff --name-only --no-renames`
against the merge base, so a rename lists the old path and the new one, plus
untracked files, at most 2000 paths per mount). A mount with no base lists
nothing; a git read that fails fails the whole read, and the chip keeps the last
good answer while a warning offers Retry.

The overlap card warns and proposes an order; it never blocks a merge. It exists
only when the mount shares a file with another mount. It opens from the state
word of the row, or from the Merge order row of the row menu. One function,
`overlapGroupOf`, takes the mount and every mount it shares a file with, one
step per branch, and orders them: fewer changed files first, on a tie the older
mount. Each step carries its reason (fewest files, fewer files, started earlier,
most files, started later) and the files it shares. The card reads it. The card says how many branches change the same files,
lists the merge order with this branch marked, then the shared files once:
the first three, cut in the middle with the full path on hover, and Show N more
in place. Its foot holds Message the Implementers, which queues one message
to the Implementer of every step that has one, naming the order, with Undo
while none has read it, and Open in Changes, which opens this branch's files on
the first shared file when the session's worktree is known. The notes wait held
in their queues for the ten seconds of Undo, so a finishing turn delivers none;
a note that can't be saved or withdrawn stays held, and Retry sends the same
notes to the same Implementers. Inside a session every branch row of the
Overview with an overlapping mount opens it from its word (`BranchRow`). The Merge
button of a branch carries a caution only while another branch of the group is
ready, approved or queued (`overlapCautionOf`).

## Confirmed mount folder

A manual mount preview allocates its directory before enabling confirmation.
Creation uses that same directory, including on Retry. If another writer takes
it meanwhile, creation reports the failure instead of choosing a different
folder (`useMountPreflight`, `ensureProjectMounted`, `createProjectMount`).
