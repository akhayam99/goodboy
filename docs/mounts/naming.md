# How a branch gets its name

> **Read this when** you change the name of a new branch, its prefix, type or
> words, or how a goal that names a branch takes it. **Not for** picking a
> branch that is only on origin, see
> [existing-branches.md](existing-branches.md).

## The name of a new branch

- Branch and directory names come from one slug rule: ASCII letters and digits,
  everything else becomes a dash, at most 48 characters, and a short hash when
  nothing is left. `slugify` in `@goodboy/core` and `slugify` in
  `worktree/slug.rs` give the same result for the same input.
- The branch name comes from one builder, `buildBranchName` in `@goodboy/core`,
  and the workspace template (Settings > This workspace > Branches > Branch
  name). The default is `{prefix}/{task-id}-{slug}`. The placeholders are
  `{prefix}`, `{task-id}`, `{slug}` and `{user}` (the GitHub login). A
  placeholder with no value disappears with the separator next to it, so a
  session without a task gets `<prefix>/<slug>`. The task id only enters when
  the session starts from a task: a task linked later never renames the branch.
  The prefix may hold `/` (`team/ak`); the worktree folder stays flat because
  `/` becomes `-`.
- The branch starts with a change type, `<prefix>/<type>-...`: `fix`, `feat`,
  `chore`, `refactor`, `docs` or `test`, read from the words of the goal
  (`branchTypeOf`, a bug word such as "crash", "errore" or "perde" gives `fix`,
  no match gives `feat`). With a task and the default template the key follows
  the type (`ak/fix-acme-142-questionnaire-lost`); `sessionBranchNaming` joins
  both into one slug. A custom template keeps its own `{task-id}` placement and
  gets `<type>-<words>` as `{slug}`. Existing branches are never renamed.
- The words keep 2 to 5 meaningful words of the goal (`goalBranchSlug`, read by
  `sessionBranchNaming`): English and Italian filler is dropped ("devo fare la",
  "I need to", "please"), accents fold, and the whole slug, type and key
  included, stops at 40 characters on a word boundary. A goal with no meaningful
  word falls back to the plain slug. The title written later never renames the
  branch: it lands during the first turn, and a switch then would bump the mount
  revision under running agents.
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
  this. An English goal makes no call. An explicit slug and the task id part are
  untouched, and a branch that already exists is never renamed. The answer is
  kept in memory per goal text (`englishSlugCache`, a failure for 60 seconds
  only), and `sessionBranchNaming` reads it, so the start preview, the Settings
  preview and the branch cut agree. `createProjectMount`, `forkMount`, the mount
  preflight and the Settings Branch name preview ask before they read it.
- A name an agent asks for (`mount fork`, `mount switch --create`) or the New
  branch form gives goes through the same prefix (project, then workspace, then
  the default). A name that already starts with `<prefix>/` stays as it is,
  `feat/x` becomes `<prefix>/feat-x` and a bare `x` becomes `<prefix>/x`
  (`prefixedBranchName` in `resolveMountNaming.ts`). A branch adopted with
  `existing` keeps its name; only when it is not there does the fork cut a new
  branch, under the prefix.
- When another live session, or the repository itself, already owns the name,
  the plan takes `-2`, `-3` and so on. An adopted branch is never renamed. The
  frontend sends the full name; `worktree_create` and `bootstrap_prepare` check
  it with `branch_name_problem` (`worktree/branch_name.rs`), the same table
  `isValidBranchName` in `@goodboy/core` is tested against
  (`branch-name.fixture.json`), so a name the ref rules refuse fails before
  anything is created.

## A goal that names a branch

- A goal that names an existing branch adopts it, with no model call
  (`branchNamedInGoal`, read by `mountPlan`). Only an exact, full branch name
  counts, local or on origin, written in any language ("lavora sul branch:
  ak/x"); a partial or fuzzy name never does. A plain word with no `/`, `-`, `_`
  or `.` counts only when quoted or backticked, and the base branch, `main`,
  `master`, `develop`, `development` and `trunk` are never adopted from text.
  Only what the person wrote counts (`ownGoalOf`), never the text of a task. It
  applies to the first repository mount of a session and only when no explicit
  `existingBranch` seed is set; the seed wins. When the goal names several
  branches nothing is adopted: the new branch stays and the start confirmation
  shows "The goal names 2 branches" with one button per branch, and a pick is
  stored as the seed. The confirmation reads "Uses the existing branch <name>",
  and when `worktree_branch_holder` says another worktree has the branch checked
  out it names that path and offers "Open the existing worktree" or "Start on a
  new branch" (`ExistingBranchNotice`, one component for the Overview card and
  the New session start). Opening the worktree sets the `existingWorktreePath`
  seed: `createProjectMount` checks the holder again (`existingWorktreeFor`),
  mounts that path without creating a worktree and skips the worktree setup. A
  new branch sets `isGoalBranchIgnored`, which `mountPlan` reads. The New
  session start has no session yet, so it keeps the pick on the draft
  (`branchChoice`, dropped when the goal or the folder changes) and
  `startSessionFromDraft` turns it into the same seeds through `createSession`.
  A mount whose `branchOrigin` is `adopted` reads "Existing branch" in its
  branch row tooltip.
