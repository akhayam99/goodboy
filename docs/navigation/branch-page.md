# The Branch page

> **Read this when** you change the Branch page: its frame, its address, its header and its one step, its tabs and landing, or the counts on its tabs. **Not for** one tab in detail (the pages listed below).

## The Branch page

One page per branch (`features/branch`) replaces the PR, Review and Diff pages.
Every diff in the app is still one `DiffView` (`features/diff`): the Changes tab,
Write review, the Bitbucket pull request changes and the `file-diff` drawer, each
listing its files through `orderLikeTree` (`features/diff/lib/changeTree.ts`), so
the order is the tree's everywhere. The Rust side runs git with
`core.quotepath=false` and `parseUnifiedDiff` reads quoted headers, so a name with
accents is its own file. A quiet reload finds the changed files through the same
header decoder (`diffHeaderPaths`, used by `patchSectionsOf`), so a name with a
quote, a backslash or a tab shows its new text too (`changedPathsOf.test.ts`).

| Tab          | Page                                                                      |
| ------------ | ------------------------------------------------------------------------- |
| Pull request | [branch-conversation.md](branch-conversation.md)                          |
| Changes      | [branch-changes.md](branch-changes.md) and [diff-notes.md](diff-notes.md) |
| Commits      | [branch-commits.md](branch-commits.md)                                    |
| Checks, Work | [branch-work.md](branch-work.md)                                          |
| Comments     | [branch-comments.md](branch-comments.md)                                  |

Pushing, the push fix agent and stale dependencies are in
[branch-push.md](branch-push.md).

## Frame

- The page is the centre of the Projects tree (Context tab): one detail with no
  rail of its own. The branch's tree row has no rows under it, only one pill
  ([projects-card.md](projects-card.md#the-current-branch)).
- **One tab row per page**: its sections are the page tabs under its title
  (`BranchTabStrip`, on `PageTabs`). In a session the head starts with
  the back button, on its own row, in place of the session tabs
  ([session-rail.md](session-rail.md#the-back-button)). A host with no session (a scene, a
  test) shows the page alone.
- The header and every section body sit on the 960px column (`PaneShell
width="column"`, bodies in `PageColumn width="column"`), so nothing moves between
  sections: the head, the tabs and the diff stay in the same column.
- **The header holds three things**, 100px at rest with a pull request: the title
  row (48), one meta line (16) and the tab row (36). The running line, the work
  lines, the notices and the base branch row are the top of the body
  (`BranchBodyTop`, `BranchNotices`), out of the pinned header.
- **The header steps aside while you read** (`PaneShell`, `revealKey` the tab):
  24px of scroll down keeps only the session head pinned; 8px up, the top of the
  section, focus in the header or another tab brings it back. On Changes in
  the session frame the back button and the title leave past 40px and come back at the
  top, and the tab row stays with its two controls
  ([branch-changes.md](branch-changes.md#around-the-code)).

### Every door to the changes lands here

Every door to the session's changes (a branch row of the Overview,
the board row's Changes door, the palette, the chord) opens this page on Changes,
addressed by mount id so a moved worktree still resolves (`branchTabPlaceOf`).
Changes opened without naming a branch lands on the active mount's page. Every door
to a pull request lands here too: the worktree row chip, the board card badge, the
context strip and the Checks chip.

A move on a branch opens the tab the fact names (`tabForFactOf`):

| Fact                                      | Tab          |
| ----------------------------------------- | ------------ |
| a failing or running check                | Checks       |
| requested changes, open threads           | Comments     |
| a diff to check                           | Changes      |
| a conflict, a rebase, commits not pushed  | Commits      |
| anything else; Search, Activity and Tasks | Pull request |

## The Branch address

`s/{session}/branch/{tab}[:{mount}][/t/{thread}]`.

- A section switch and a thread selection replace the entry, so Back never walks
  them. Back and Esc leave the branch in one step, from any section or thread.
- `pr`, `review` and `files` (a mount present) are rewritten to this address by
  `canonicalLocation`, on a move and on a restore
  ([addresses.md](addresses.md#aliases-live-in-canonicallocation)).
- A GitLab or Bitbucket merge request keeps the `pr` page (the old studio stays
  reachable from its strip until the host cleanup); a session without a branch
  keeps its file versions (page id `files`).
- The page shows one branch, chosen in the Projects tree; there are no worktree
  tabs. Every rewrite takes the shown mount's `mountId`, never the active mount.

## One mount, one answer

The page resolves one shown mount (`useBranchIdentity`: the address' mount, else
the active one), and every widget reads it: the host word and new-request link
(`useBitbucketRemote({ mountId })`), the readiness (`usePullRequestReadiness`,
through `pullRequestViewOf`), the checks, the Comments tab and its count
(`branchScopeOf`), the review entries and `Push N fixes` (`useReviewEntries`,
`useReviewPush`). So a workspace with a GitHub and a GitLab repository shows the
nouns, links and checks of the repository on screen. The write destination is a
separate fact: opening a branch, Back and a reload leave it, and the push confirm
names the repository when the session has several.

## Header

1. **The title**, the one h1, on one line and the same on every tab, Changes with a file
   open included: the name of the pull request, or the branch name without one.
2. **The answer** (`BranchHeadLine`). With a pull request the line starts with the
   icon of its state and the verdict ([below](#the-verdict)), then the number, the branch and `into` the base.
   Under 720px the branch leaves first, then the number. Without a pull request it reads
   `3 commits, only on this Mac`, `Up to date with origin` or `Rebasing`. `into
main` is a button (`BranchTarget`) on your own live request where the host can
   move it (`canChangeTarget`: GitHub, GitLab): it lists the branches of the repository
   the request goes into, read from the host (`listTargets`), and runs
   `changePrTarget`, with an Undo that stops when the target moved since or the
   request is closed. The base the branch is compared with stays the mount's own.
   Without a request the button opens the base row (`diff.changeBase`).
3. **One primary and `⋯`**, both 28px, `⋯` last. A blocked primary's reason (`1
check still running.` on Merge) reads in its tooltip.

On a pull request you can edit, a click on the title, or `E` on the first tab (scope
`pullRequest`), makes it an input; `Enter` saves to the host, `Esc` cancels, a failure
is an inline notice with Retry (`BranchTitleNote`).

### The verdict

Calm is no decoration, not no colour. A state shows its colour on the icon and on its
word, never on a box or a border: the icon from `pullRequestStateToneOf`, the word from
the tone of the verdict. Draft is gray, in review, approved and ready green, in the
queue amber, merged purple, closed or failed red, running blue, and what waits for you
yellow. The rows of the first tab, the reviewers and the conversation follow the same
rule.

`requestVerdictOf` gives one answer: a kind, a tone, a long sentence for the line and a
short one for every other place. The Overview row, the Projects row and the Workspace
page read the short form through `requestGlanceOf`, which walks the same steps with the
fewer facts a row has, so two places never disagree. The Board card speaks for a whole
session and takes the same words from `session-stage.ts`.

- **The step decides the kind.** `Ready to merge` shows if and only if the head merges
  (`headAgreesWithVerdict.test.ts` walks every mix of facts).
- `Can't merge yet` names two things at most, comments first, then checks.
- **One count.** What waits for you is `commentsNeedYou` of `sessionMergeFacts`: the
  comments in the queue, or the open threads of the host until the queue has them. The
  box, the step and the merge read that number.
- Until the comments are read (`commentsReadOf`) the line says `Reading the comments` and
  nothing merges. When the read failed it says so, with `Retry`.
- When the host does not answer, the line says it with the time of the last read, `Retry`
  takes the second place, and a step that writes to the host steps away. A step that works
  on this Mac stays.
- The line is a `status` region that speaks only when the kind changes (`VerdictStatus`).

**There is no branch switcher in the header.** Choosing a branch in the Projects
tree (`SessionLevel/WorktreeRow`) makes it the active mount and replaces the address
with its landing tab (`switchBranchMount`), so the header and body follow and
nothing of the old branch carries over. A new branch is the `+` on its folder row
(`project.newBranch`), opening the new branch form (`forkMount` lands on the new
worktree); a folder project cannot fork.

### What a branch says about its remote

- What waits to go online reads the branch's own remote copy
  (`branchPushStateOf`), never its base.
- A branch whose pull request merged reads `Merged` even with no git ancestry (a
  squash merge), everywhere (`isMountRequestMerged`).

## The one step

At most one secondary and one primary (`branchActionsOf`), and the primary is never
disabled. One function picks the step, the same on every tab (`branchStepOf`), first
match wins:

1. a push already going up;
2. `Answer the question` when a fix asks something, opening that comment;
3. no fill while an agent works on the branch;
4. `Apply N fixes`;
5. `Retry push`;
6. `Fix N comments`, which starts at once (`Choose the comments to fix…` in `⋯` opens the
   Fix comments drawer);
7. `Push fix` for a check fix not yet on origin;
8. `Add it under yours` when origin holds a commit of somebody else (`diff.bringOriginIn`),
   with `Replace it` as the second button;
9. `Commit N files` while files are not committed, which opens the panel over Changes
   ([branch-changes.md](branch-changes.md#commit-and-restore)). Not while an agent writes
   in the folder or a rebase is open (`uncommittedCountOf`);
10. `Push N commits`;
11. `Publish N replies`;
12. `Resolve N conflicts` when the host says the request conflicts
    (`diff.resolveConflicts`);
13. `Apply fix` once the Debugger proposed one;
14. `Fix checks` while a check fails, but not while a pushed fix waits for its run
    (`isAwaitingRun`);
15. the pull request's own step. A branch without one commits before it opens it.

Comments come before the push so the branch is pushed once; a conflict is rebased
before the checks, since a host may not re-run a conflicting request.

### Every verb does the work where you stand

- A verb never just opens a tab. `Fix checks`, `Apply fix` and `Push fix` run the
  Overview row's chain (`checkChainActionOf`); `Fix checks` starts one Debugger, its
  tooltip naming the model and effort.
- No line under the tabs says what runs. A comment fix works on its comment row
  (`CommentWorkLine`) and a check agent on its check row
  ([branch-work.md](branch-work.md#checks)); the Comments and Checks tabs carry a
  live dot on every tab (`commentTabLiveOf`, `checkTabLiveOf`).
- **One agent works per branch.** A check agent live on any check of the mount
  (`liveCheckWorkOf`, from the agent rows, so a second window sees it; a fixer that
  ended never counts) draws the dot and no fill, and the other doors that start an
  agent (row Analyze, the Overview card, the Fix comments launch, the Debugger and
  Implementer runners) stay disabled with the name of what runs.

### When the step steps down

- A running push, an open stop or a queued request keeps the push (and `Retry
push`) in the secondary alone, no primary beside it; `Publish N replies` stays in
  the queue.
- While the new pull request form leads, the header draws no push (it waits in
  `⋯`), so the unpushed count is said once, under the title.
- A comment selection takes the fill, and the step steps down until it clears.
- A closed request has no push.
- **An open stop** (`hasOpenRebaseStopOf`: the stop the rebase panel shows, through
  `rebaseStopOf`, live or rebuilt from session events after a restart, or a
  worktree mid rebase, from the live status or, for the registry and the palette,
  the mount's status cache, the write destination's when no mount is named) leaves
  the header with no primary and no push; `Abort rebase` sits in the rebase banner
  only.
- A blocked `Merge`, `Mark ready` or `Reopen` draws no primary. The line says
  why a merge can't run; `Mark ready` waits in `⋯`, disabled with its reason. The
  header never repeats its primary in `⋯`.
- A base that moved is no step: `Rebase…` waits in `⋯`, its one home.

### The pull request's own step

`pullRequestNextStepOf`: `Mark ready for review` on a draft; the first request while
nobody was asked (`Ask for a review`); `Ask omar-t again` once changes were requested and nothing is left
to fix (`pullRequest.askAgain`, one press, no picker, only the people whose last
answer is a request for changes: `askAgainLoginsOf`); the
merge method (`Squash and merge`) once ready; `Reopen` when closed. None while a reviewer, a check or a comment that needs
you is on it (counted for the shown request only, `pullRequestThreadsOf`), on a
queued or merged one, or while a banner holds the next action. On someone else's
open request the step is `Write a review` (`pullRequest.writeReview`).

The second button is `Merge when checks pass` (`pullRequest.mergeWhenGreen`), one press
with the last way to merge and only when nothing else is left, while the
running checks are the one thing missing, on GitHub only: its tooltip and its question
say that GitHub does the merge. While it is on, the same place holds `Cancel
auto-merge` (`autoMergeOf`).

Without a pull request the comment steps come first, then `Open pull request`
(`diff.createPullRequest`), or `Push` when no connected host can open one, or `Resolve N conflicts` when the prediction finds one. On the
first tab the form's own button leads, and the header steps down, unless a text waits.

**`openBranchRequest` is the one store action that opens a request.** The caller names
the branch and the commit the person saw (`seen`), and may ask for a draft (`isDraft`) or
give its own `text`. It reads the folder again and refuses when the branch or the commit
changed, or a rebase runs. Then it pushes exactly that commit and opens the request with
the text the Lead or Scribe left (`branchRequestTextOf`). A pull request the Lead holds
for an answer is answered, not opened twice. With no text, or when the copy online has
other commits, it changes nothing and answers `needs-form`.

### After the merge

The header has no button after a merge. The page goes to the first tab when you merged
here (`useFirstTabAfterMerge`), and `WhatIsLeft` takes the place of the list. Each row
shows only while it is true:

1. **The folder and the branch**: `Delete folder and branch` (`diff.removeWorktree`). It
   asks nothing here, because the row says the size and that installed packages and build output go too, and
   that the branch on origin goes when the after-merge setting says so. In a row menu the
   question stays (`mount.cleanUp`).
2. **The ticket**: `HL-204 is still In progress`, with `Move to Done` (`moveTrackerAction`).
3. **The next one of the series**: `#331 comes next` (`nextInSeriesOf`).
4. **The session**: `Archive session`, only when no other branch is open
   (`hasOtherOpenBranchOf`).

- The delete is `runAfterMergeCleanup`. It refuses, says why and keeps everything when a
  file isn't committed, a file git ignores exists only there (it names it), a commit is not in the base, an agent works there, the branch
  moved, or Goodboy did not create the branch. The other rows still work.
- `DeletedLine` says what went, with `Undo` (`restoreFolderAndBranch`): the branch comes
  back from the keep ref and the folder is made again, so ignored files do not return.
  When the folder fails, the line stays, says that the branch is back and its folder isn't,
  and `Retry` makes the folder.
  When it was not pressed here and the after-merge setting is on, the line names the setting.
- The page stays on the merged branch once its folder is gone (`removedMountOf`).
- With no row it reads `Nothing. This branch is done.`
- A closed request keeps `Reopen` as a grey button in the header, and `Close branch` with
  its question on the page (`ClosedBranch`).

### Merge readiness

One rule decides the step, the line, the list and the merge action
(`evaluatePrMergeReadiness`, `features/review`).

- Blockers: a merged, closed, queued or draft pull request, conflicts, checks
  unknown, failing or running, changes requested, a required review, a write
  already running, GitLab's rule that every comment is resolved (`isMrHeldByThreads`:
  `discussions_not_resolved`, or `blocking_discussions_resolved` false; a comment on no
  line counts, so the list offers `Open on GitLab`), and commits not on origin (`unpushed` in `MergeReadinessFacts`,
  from the push's status: the list reads `3 commits are only on this Mac` and `⋯` shows
  the reason). `useSessionDiff` follows the status cache (`subscribe`), so a push
  reopens the merge without a reload.
- Caveats: comments that need you and a live fix run. The companion's `mergePr`
  asks the same function and refuses on a caveat too, with the same unpushed count.
- The merge confirm is an inline panel with a method picker (`ActionConfirm.choice`,
  `ChoiceCards`): `Squash and merge` (`5 commits become one commit on main`), `Merge with a
merge commit`, `Rebase and merge`. The last way is kept per repository
  (`mergeMethodMemory`, browser storage), else the first one allowed, and a forbidden method
  disabled with its reason (`Turned off in payments-api`). Merging raises one plain
  `info` toast with no Follow. The box is in
  [branch-conversation.md](branch-conversation.md#the-list).

### The `⋯` menu

One fixed list (`BRANCH_MENU`), in one order, so a row never moves and never drops out
for another. An own open pull request always holds seven:

1. Open on GitHub (the host's name and logo), Copy pull request link, Copy branch name;
2. Convert to draft (`Mark ready for review` on a draft), Rebase…, Copy setup files;
3. Close pull request, which asks.

- A row the host or the state lacks is left out: a branch without a pull request has
  Copy branch name, Rebase… and Copy setup files; a merged one adds `Archive session`.
- `Rebase…` opens `RebaseOntoRow` with the branch's own base picked, or pick another.
- The push joins the second group only while the header does not draw it
  (`branchShownIdsOf`), for example while a comment leads.
- `Choose the comments to fix…` comes first while a comment can be fixed.
- `Cancel auto-merge` joins it only while the header can't draw it.
- A merge that is blocked has no row: the line says why. Edit title and
  description is a click on the text, Request review is `+` at Reviewers, Change base
  is the target in the line, and Copy patch is in the palette.

This is the one `⋯` past the five rows of
[lens-surfaces.md](lens-surfaces.md#five-rows-in-a-menu): the owner approved the
fixed seven.

## Sections and landing

`branchTabsOf({ state, hasComments })` (`features/branch/branchTabs.ts`):

| State                                         | Tabs                                                   |
| --------------------------------------------- | ------------------------------------------------------ |
| no pull request, no comment                   | Pull request, Changes, Commits, Runs                   |
| no pull request, a local note or a thread     | Pull request, Changes, Comments, Commits, Runs         |
| Draft, Open, Approved, Queued, Merged, Closed | Pull request, Changes, Comments, Checks, Commits, Runs |

- Comments stays its own tab: it holds the review flow (pick threads, fix them,
  resolve, push) and the notes of a branch with no pull request. The first tab shows
  the threads in its activity and links there.
- The first tab is `Pull request`, `Merge request` on GitLab, so `Overview` names only the
  session overview. Keys: ⌥⌘1, Comments ⌥⌘R, Changes ⌥⌘F, in the row's tooltip.
  Checks never appears without a pull request. A pick replaces the address.
- Merged and Closed make the page read only (`isBranchReadOnly`).

Every "go to the branch" door lands through `branchLandingTabOf`
(`features/branch/branchLandingTab.ts`): an explicit section wins, else
`Pull request` when the active mount has a pull request, else `Changes`; then the
door resolver drops a section the state lacks.

- A Projects tree row, `⌥⌘1`, a mount's `Open PR`, the Board's
  pull request chip, an approved or changes-requested mark and `Create PR` land on
  `Pull request`.
- A comment, a thread, a fix run, a note, ⌥⌘R and a draft comments chip name
  `Comments` (with no pull request and no comment, `Changes`); `Changes` and
  `Commits` doors name theirs. `Not pushed`, `Push`, a run's `Open in Changes` and
  `Read the changes` on the Lead's pull request card open `Changes` on their own
  branch (`tabForFactOf`, `mountChangesPlaceOf`); a CI failure names `Checks` (with no pull request,
  `Pull request`).
- The chosen section is stored per session and read through `branchTabOf`
  (`useBranchTab`), never `branchTab[sessionId]` directly, so a section is only
  remembered once chosen. When the stored one is gone the page shows one the state
  has, without writing history.

## The counts on the tabs

Each tab carries its count in faint ink, with added lines green, removed lines red
and colour for what wants you, computed
once (`branchTabFactsOf`, on `worktreeEntryFactsOf`, for the tab and its page head).

- A slot reads nothing until the current branch's data arrives, and nothing at
  zero. After a switch a count read for the previous target never shows:
  `useSessionDiff` keys commits and status by worktree path and base, and a failed
  read shows the error with no count.
- `BranchPage` loads the mount's history draft (`loadHistoryDraft`) once on open,
  so Commits has a number on every section.

| Tab      | Count                                                                                                                                        |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Comments | the open entries of the branch scope (`useBranchReview().branchEntries`), warning when some need you; the notes alone without a pull request |
| Changes  | the file count and `+added -removed` of the branch                                                                                           |
| Commits  | the commit total (the ahead count); `↑N` (`N not pushed`) only when no total is known                                                        |
| Checks   | failing (danger) or running (info), else passed                                                                                              |
| Work     | [branch-work.md](branch-work.md#the-count)                                                                                                   |

- Inside Changes the rail head counts the loaded diff (`filesHeadFactOf`), while the tab keeps the polled summary.
- The compare menu cuts its commit list at the same base (`listBranchCommits` passes
  `baseBranch` to `worktree_commits`).
- **The unpushed count** is `branchPushFactsOf(...).toPush`: the history draft's
  unpushed commits once the branch has an upstream, else the upstream's ahead count
  (a diverged `2 ahead, 3 behind` reads `↑2`), and for a branch never pushed its
  commits over main. `branchPushFactsOf` in `shared/lib/branchPushState.ts` is the
  one owner of `{ state, toPush, canForce }`, read by the strip, the form, the step,
  the registry and the rail, so a diverged branch never reads `Pushed`.
- The Comments counts are in
  [branch-comments.md](branch-comments.md#one-function-per-number).
