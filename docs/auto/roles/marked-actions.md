# Scribe and Git: marked actions

> **Read this when** you change the Scribe, the Git job, or an action they mark
> for the app to do: a pull request text, a comment, a reply, a retarget, a
> close, a branch rename or delete, an area drop. **Not for** how a branch is
> pushed ([pushing.md](../pushing.md)) or the commands they run themselves
> ([tools.md](tools.md)).

## Scribe

A Scribe is a `text` job. It
writes `<<pr-title>>` and `<<pr-body>>`, and marked host actions:
`<<pr-comment>>text<</pr-comment>>`,
`<<thread-reply id="PRRT_...">>text<</thread-reply>>` and
`<<thread-resolve id="PRRT_...">><</thread-resolve>>`. It never writes to the
host itself: Goodboy publishes each action through the mount's host with the
workspace credential (`performHostAction`, GitHub first; GitLab and Bitbucket
report the action as unsupported). Each action carries a key over the tree, the
action, its target and its body, written as a marker in the comment, so a retry
finds it and does nothing. The Lead reads one line per action. At most
`AUTO_HOST_ACTIONS_MAX` (20) run in one turn; the rest are not dropped in silence:
`hostActionsLeftOutOf` counts them and the Lead reads how many were not published
and hands them to another scribe. The brief tells the scribe to read thread ids
and their state with `query github pr-comments`, which reads every
page, and never to stop on a list that looks partial. A Scribe that ends with host
actions and no title or body succeeds; one that ends with neither fails. When it
ends completed with text, `finishAttempt` calls the `publishScribePullRequest`
port, through `resumeScribePullRequest` and `openScribePullRequest`, the Branch
page's path (draft, the repository's base, never a second request on a branch
that has one).

- Auto reads "Pull request #421 is open: <url>".
- A failure fails the delegation with `createPrFailureText`, a sentence the
  person can act on, shown with Retry (`delegationReasonTextOf` lets it through
  because it starts with a capital). A retry opens it once.
- The base is a branch name from `requestBaseBranchOf`, so a mount storing
  `origin/main` opens against `main`.
- The push and pull request rows can hold it ([publish.md](../publish.md)).

A marked action runs only when the job's row holds it (`canJobEmitMarker`, read
by `scribeHostActionsOf`): a retarget, close, delete, rename or drop written by
a scribe, or a comment written by git, is not run. A drop never deletes a branch
that holds commits on no remote: it keeps it and names it in the result line.
Rename and drop carry no level gate, as retarget and close carry none at run
time; only a remote branch delete asks.

## Git

The Git job is the `history` set. It moves branches and history and never edits
file contents. It runs every history and branch command itself in its shell: add,
commit, rebase (never interactive), reset, cherry-pick, restore, switch, checkout,
branch (create, move, delete), revert, stash, merge and tag (`HISTORY_GRANTS`),
and it runs checks. A command its grants miss is a bug in the grants, never a
reason to hand the task to another job: a child that returns with `needs="shell"`
and a denied call recorded for its turn gets `command_denied`, with a hint that
does not reroute the task. It does not
push: `"publish":"push"` on its child goes through the publish path,
with the backup and the confirmation when origin must be rewritten
([pushing.md](../pushing.md#a-force-push)), and a raw `git push` stays denied.
`rewriter` is an alias: a task named for it starts as git.

It writes five marked actions. Three go through the mount's host with the
workspace credential (GitHub first; GitLab and Bitbucket report them as
unsupported). Two are local, `<<branch-rename>>` and `<<area-drop>>`, and run on
any host. A scribe's marked actions and the Git job's are
separate: each job runs only its own.

The Git job runs only on Claude, the one CLI whose shell can be limited to git
commands. Another provider would start it read-only, so the routing leaves it out
with the reason "cannot limit its shell to git commands", and the spawn refuses it
there too.

- `<<pr-retarget base="main">><</pr-retarget>>` changes the base of the pull
  request on the mount. A base that already is the target reports `already`, so a
  retry does nothing. The old base is kept and the change shows an **Undo** that
  puts it back only while the new base is still in place.
- `<<pr-close>><</pr-close>>` closes the open pull request of the mount and keeps
  its branch. It runs at once, with no ask, because a closed pull request can be
  reopened. It goes through the same path as the Close button and records
  `pr_closed`. A failure leaves the pull request open and the error goes back to
  the Git job and the Lead. `gh pr close` stays denied for every job; the marker
  is the only way.
- `<<branch-delete name="old-branch">><</branch-delete>>` never deletes at once.
  The host refuses it for the default branch and while an open pull request uses
  the branch as its head or base, and the message tells the Lead to retarget
  first. Otherwise it raises a `branch_delete` ask (Delete / Keep it) that says it
  can't be undone. Allow claims the ask first and deletes after it, so a Stop that
  lands before deletes nothing, and a failure puts the ask back, so it can be
  retried.

- `<<branch-rename mount="m1" from="old-name" to="new-name">><</branch-rename>>`
  renames a local branch through `branch_rename_checked` (`git branch -m`,
  refused when the old name is missing or the new one is taken), also while a
  worktree holds it. The mount that holds the branch keeps it: the app finds it
  by the stored name or by the branch its folder is on, writes the new name and
  keeps the branch origin. The pull request link and the remote copy are not
  renamed. It reports one line, `Renamed the branch a to b in <area>`. `mount`
  takes an id or an area name, as below. Without it (`areaToRename`) the only
  area on that branch is taken, then the one the job works in. When neither
  tells, nothing is renamed and the answer lists the areas by id, so the Lead
  names one.
- `<<area-drop mount="m1">><</area-drop>>` takes a mount id or an area name. It
  unmounts the area (two areas with that name are refused, by id), removes its
  folder (the folder must go, a kept folder fails the action) and deletes its
  run branch, only when the app created that branch and its remote copy is
  absent. A branch that is pushed, adopted or was not created by the app stays,
  and the line says so. A second drop reports `already`. It reports one line,
  `Dropped <area>: ...`.

Every turn the Lead reads each mount's branch from its folder, so after a rename
made by an action or outside the app, MOUNTS, the targets and the facts show the
name the folder is on now. A detached head or a failed read keeps the stored name.

A branch name is checked (`isHostBranchName`) in the marker, in the host call and
in the `gh` allowlist (`api-pull-base`, `api-branch-delete`), so a hostile name
never reaches the host.
