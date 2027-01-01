# Overview and activity

Open a session to see what it is for, what needs you and what happened so far.

### Session overview

Read a session as one page, with its goal, what needs you, what runs and where each branch stands.

#### The head and the tabs

The tabs of a session share one head. The title row holds the session name, then **New** and **⋯**, which holds Ask, pin, refresh, archive and delete. A click on the name opens the Overview from another tab. F2 renames it in place. Enter saves and Escape cancels.

A Lead, agent, branch, pull request, diff, review or artifact page has its own head. It starts with one back button above the title, then the title, state, actions, details and tabs of the page. The button names the page it opens: the one you came from in this session, or the page above it. **Esc** and **⌘↑** do the same.

**Close** at the right end of the title row on a tab, or ⌘W on a tab, leaves the session for Home. It stops nothing and archives nothing, so the session stays on the Board and an agent keeps running. Back opens the session again where you left it. Escape doesn't close it.

One line under the title starts with the state of the session, in its colour. Then it says where the session came from, what it cost and how long its agents worked. It reads like **1 question for you · HBL-412 · $3.47 of $10.00 · 5h 48m of agent time**. The key opens the task, and a right click on it holds **Open in Linear**, or the tracker the task lives in. With more linked tasks, **+2** opens the list under the line. The small **+** beside it links another task, and with none it says **Link a task**. The spend opens its limit.

The state names what it is about, such as **New reply from Scribe**, **3 new replies** or **Checks failed**. Point at it, or reach it with Tab, to see who wrote, when, with which model and the first lines. Press it to go there: the reply, the question or the checks of that branch. Once you have read a reply, the state moves on to the next thing.

Under the title sit the tabs **Overview**, **Runs**, **Artifacts**, **Questions** and **Context**, and Runs, Artifacts and Questions show a count. There is no Changes tab, because changes belong to a branch and its pull request. They open from the row of the branch under **Branches**.

**New** in the header starts an agent, a workflow or a write-up. **Ask about this session** in the **⋯**, or ⌘L, opens the Ask pane beside the page. Your Ask conversations also show in Chat.

#### What the Overview shows

The page opens with one line on where the session stands, such as **The double credit is fixed. Support can't see yet why a delivery waits.** It is in the language you use in the session, and its age stands at the right. The goal is one line under it, and a click opens it whole. Until a first summary says where things stand, the goal opens the page. The page opens once what it needs from the session is read. The Overview then reads top to bottom, always in this order:

- **Needs you** is the one filled block of the page, and it holds everything that waits for you. A question shows its answers in place, with who asks, since when and what waits for it. It is the card of [Home](board.md#answer-a-request), with the same keys: press an answer to send it, or write your own. **Undo** takes it back for five seconds. **Let an agent decide** and **Dismiss question** stand under it. With more than one, the first is open and each other one is a line with **Answer**.
- **Now** lists each agent at work once, on a branch or not, with what it does right now and for how long. It shows three rows and **N more**, and a click on a row opens that agent.
- **Next** holds the next steps, three at first and the rest behind **N more**.
- **Branches** has one row per branch of the session. A project can have several, each in its own folder.
- **Activity** is the trace of what was done, newest first and by day, and **Open activity** shows it all.

Everything below Needs you is a plain row on one left edge. A section with nothing to say isn't there. A session with no agent, no run and no branch shows the start form and nothing else. The decisions and the summary live in the **Context** tab.

#### What waits for you

A Lead that waits on a permission gets one row, with the whole command, **Allow and continue** and **Deny**. A command longer than 12 lines asks for **Show all** first. A site that waits for your sign in says **Sign in to** and its name, with **Open the tab**. Anything else a Lead waits for, such as your yes to start an agent or to push, or a limit it reached, is a row with **Open the Lead**.

An answered question folds to a line until it goes out. While its agent still waits for another answer, the line says **sends with the rest** and keeps **Undo**. It goes out when the last question closes, dismissed or sent as a message too, in any window.

A question also opens in place in the dock, the chat and a document. A question of an older run with no asker opens on the Overview.

#### While you point at the page

What arrives never moves what is under your pointer. A new item in the section you point at joins at its end. A new item above it waits, and a small pill at the top says what came, such as **A question waits for you**. Press the pill, or move the pointer away, and the page takes the new item in.

#### Read a task without a diff

You can tell where a task stands from the page alone, without a raw diff or a file list.

1. **Where it stands.** The first line says what is done and what is missing, and the goal under it says what the task is for.
2. **What waits for you.** **Needs you** comes next, and each move says why in words.
3. **Where each branch stands.** Every row under **Branches** says the state of its pull request in its colour.
4. **What it costs.** The line under the title adds up the spend and the time of every agent.

#### Archived sessions

An archived session keeps the same overview, read only. Its branches and their pull requests stay on it, with the pull request state, even after their worktree folders were removed.

**Restore** brings back the worktree of each branch whose pull request is still open, from the remote when the branch is gone on this Mac. When a worktree can't come back, a message says why and the branch stays on the overview with **Reopen**.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/overview-session-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/overview-session-light.webp" alt="A session on its Overview: where it stands, the goal, a question with five answers and your own, the next step and the branches">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Refresh a session

Pull requests opened outside Goodboy, by an agent or from a terminal, show up when a turn ends or when you come back to the window. **Refresh session** in ⌘K, or **⌘R**, re-reads projects, branches and pull requests right away.

### Activity

Follow what happened in a session in one list. **Activity** on the Overview shows the last eight rows, and **Open activity** opens the Activity page under the Overview. **Open › Activity** in the Board card's menu and **Open activity** in ⌘K open it too.

#### What a row shows

- Each thing you asked is one row: your words, the answer of the Lead and what came out of it. Press a result, such as **#318** or **7 files**, to open it.
- The agents that did the work are folded at the end of the row. Press **4 agents** to see each one, then press an agent to read its story.
- What waits for you is on top, under **Needs you**: a question, a permission or a plan. Press it to go where you answer.
- A run without a Lead is one row too, with its state and what it made.
- Plain facts keep a small row of their own, such as a merge, a new branch, a linked task or a learning.
- A script you ran gets a row with its result, such as `test:integration failed (exit 2) in payments-api`.
- On the Overview the same rows take one line each. Work that runs or waits is in the sections above it.

#### Find a row

- Rows go newest first, and a search box finds one.
- When the session has two projects or more, you can filter by project.
- The log shows the newest 50 rows, and **Show 50 older entries** adds the next 50.
- A dot beside the time marks an entry with something new. **Mark as read** clears the dots of the rows shown.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/overview-activity-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/overview-activity-light.webp" alt="The Activity page of a session: each thing you asked with its answer, its files, reports or pull request, and the agents that did it">
</picture>

<sub>Screenshot from Goodboy 0.68.2</sub>

### Cards

See where each branch of the session stands, and what finished, under **Branches**.

#### A branch row

Each branch is one row with its name, its project, its pull request and state, the size of its diff and its runs. The size is the number of files, the lines added in green and the lines removed in red.

- The state is about the branch alone, such as **#318 · 1 check failed** or **#57 · Ready to merge**. A branch with no pull request says **3 commits ahead**. A question or a running agent shows once, above, and never on the row.
- When the branch fell behind its base, the row adds it quietly, such as **#318 · No review yet · 4 behind main**.
- The icon of the pull request has the colour of its state: draft gray, in review green, in the queue amber, merged purple and closed red. The word beside the number has the colour of what it says, so a failed check is red.
- The rows that need attention come first, then the rest, then the merged and closed ones.
- A click opens the page of the branch, on its checks when a check failed. A click on the lines opens **Changes**.
- A press on the state opens a card with what else is true, such as the failed checks by name.
- When another session changes the same file, that card lists the branches in a suggested merge order and names the shared files. It offers **Message the Implementers** and **Open in Changes**.
- A branch whose folder is closed says so and offers **Reopen**.

When Goodboy can't read the pull requests, one line above the rows says so, with one **Retry** for all of them. The rows stay.

#### The branch menu

A right click on a row, or its **⋯**, opens the menu of the branch. From there you open its pull request, or open the branch in your editor or in the terminal. You also copy its name or its path, or close it. Rebase, Push and Create PR are buttons on the row. The entry with the name of the project holds **New branch**, **Worktrees** and **Remove from session**.

While a branch of the project is attached, that entry is **Close branch and remove from session**, one act. It asks first, deletes a clean worktree and keeps every folder with work in it.

**Close branch** is red and asks first, inside the menu. A clean branch offers **Remove the folder** and **Keep the folder**. A branch with uncommitted changes or commits not pushed says so and offers only **Keep the folder**. The branch and any pull request stay. When the folder can't be removed, the branch stays attached and a message says why.

Drag a row to the right, and it opens in the dock where the pointer lands. A pull request opens as a page with its title, checks, files and conversation. A branch with no pull request opens a terminal in its folder. **Esc** cancels and ⌘Z undoes.

#### Mount a project

**Mount a project** sits at the head of Branches. It lists the folders an agent asked for, then the workspace, then **Choose a folder…**, which adds a folder to the workspace and mounts it in one step. Agents of the session read and write a mounted folder, and Undo takes back what the mount added. A project that works in its folder isn't listed, because every session already works there. In a workspace with no repository there is no Branches: **Add project**, at the head of Folder, opens the form that adds one.

#### Merged branches

Merged and closed branches fold after the first few, and **Show 4 more** opens the rest. While merged branches are still on this Mac, **Delete 2 merged branches** under the list names them, asks first and deletes them with their folders. They leave the session in the same step, and the toast offers Undo.

#### Merge in order

- Two or more branches that an agent declared a series show **Merge ledger-rounding in order** under **Next**.
- It asks for confirmation, merges the bottom part first and re-reads each part right before it merges.
- It stops at the first part that can't merge and says why: checks failing, conflicts, draft, changes requested, closed or a host error. Run it again after fixing the problem, and it carries on from that part.
- It shows only on hosts that can merge with a chosen method (GitHub, GitLab and Bitbucket today).

### Next

Know the moves that unblock the task, such as answering a question, fixing a failing check or opening a pull request.

**Next** shows the first three moves, each with its reason, and **N more** opens the rest.

A branch that needs a decision comes first there: a branch that moved, a branch off its pull request's commits, a project not yet published or a stopped rebase. A session with a linked issue and no goal also offers **Write title and goal**, with **Not now**.

#### Ship a branch

A finished branch has two moves in **Next**: **Push**, then **Open pull request**. The pull request opens ready for review with the text Scribe writes. **Edit text** opens the branch's pull request tab to change it first, and **Stop** ends the writing while Scribe is at it. If the text or the pull request fails, the card says why, and **Retry** tries again. The pull request card shows only for a branch that is already pushed.

**Push** and **Open pull request** show **Stop** while they run too. A stopped push leaves the branch as it was or fully pushed, and the card reads the real state afterwards.

**Rebase** on a card for one branch that is known to be clean runs the rebase right there. It reads the folder again first, and a folder it cannot read counts as not clean. The card stays and is busy with the word of the run (**Replaying 3 of 7 · 8s**) until it settles. Several branches, uncommitted files, a folder it cannot read or a stopped rebase open the place where you decide.

A busy button on a card stays busy when you leave the overview and come back, until the work ends. A press that ends in a blink never flashes a busy mark.

Next never merges. You merge on the pull request page when you choose. After the merge, removing the worktree and archiving the session are optional suggestions, and they run only when you click them.

#### Dismiss a move

**Not now** puts a suggestion away until the situation changes. One more commit on the branch is not a change. Open pull request, Push and Rebase stay away for that branch. They return when a pull request appears, the branch is merged or the kind of push changes. It says Dismissed with **Undo**, and ⌘Z brings the last one back. You can't put away a question or an approval of your own this way.

#### Checks and scripts

- **Analyze** starts the Debugger on a failing check. Its next moves then sit on that run: open the analysis, **Start fix** and **Push**.
- **Run the failing test** names the test a failed GitHub Actions check points at and writes the command in the terminal of that worktree. It waits for your Enter.
- **Rerun integration-tests** shows when the job log says the check timed out, and it reruns only the failed jobs. A check outside GitHub Actions shows **Open on** and the host instead of a log.
- After a turn that changed a migration, a lockfile or a schema, the script that follows is offered with the file as its reason.
- **db:migrate** is written in the terminal and waits for Enter. An install or a generate runs on the click.

#### Pull requests and cleanup

- **Open a pull request** names the branch it opens. With several branches still without one, the row of the branch furthest ahead offers it.
- Once a pull request merges, **Remove the payments-api worktree** is offered with the reason and its size (`#418 merged · 412 MB`). Goodboy never offers a worktree that a running agent or a working Lead still uses. A Lead that answered and waits for you, or is done, doesn't count, and neither does a finished agent.
- When the last branch is merged or closed and a linked Linear or Jira item isn't done, **Move HBL-412 to Done** is offered. The toast has **Undo**.
- **Archive this session** shows with the reason "All branches merged". It needs every branch merged or closed and nothing running, waiting or asking. The toast offers **Undo**.
- A folder no turn touched for 7 days offers **Remove from session**. A clean worktree with nothing to push, no pull request and no change for 7 days offers **Remove the ledger-core worktree**.

#### Agents that go quiet

**Ask the Implementer what blocks it** shows when an agent has been quiet for 5 minutes. After 30 minutes the question moves to Needs you.

#### A stopped rebase

A stopped rebase sits first in Fix, above **Rerun**, and says how many files conflict. A branch that is only behind stays in Update. A branch with no commit of its own and a clean tree gets no rebase suggestion, since it only moves forward.

- Its row says in one sentence what stopped ("2 files conflict with main: MembersPage.tsx and 1 more. Your branch is as it was.").
- It leads with the verb that fixes it: **Send to Lead** or **Start new Lead**, **Rebase on their commits**, **Retry rebase** or **Fix with an agent**.
- **Resolve in terminal**, **Abort rebase**, **Undo rebase** and **Open branch** sit in its **⋯** menu as they apply.
- A click on its title opens the branch with the rebase panel.

#### Where a click goes

- A stuck agent or a plan opens the Lead step.
- A check, review conversations or a pull request open that tab of the branch.
- Questions open on the Overview, under Needs you.

### Time left

See how long a step has left, estimated from your own past runs. Queued steps show a range, and a run slower than usual shows its time in a warm color. Hover the time for a card with the time running, the usual range, the cost and the basis.

### Changes

See and undo what agents changed in a session without a branch.

In a project that works in its folder, with git or without, agents edit in place. Every writing turn saves what it may change first, including shell commands such as `rm` and `mv` and new files.

#### Review and restore

1. Press **⌘⌥F** to open the session's file versions. They show each turn, newest first, with the files it added, changed or removed and their line counts.
2. Pick a file to see its text before and after, with the changed words marked. **Viewed** ticks it in the list.
3. Restore it:
   - **Restore to before reply 3** puts one file back.
   - **Undo changes from this reply** puts back the whole reply.
   - **Remove this new file** takes out a file the agent created.

Each restore first saves the text you have now, so **Undo restore** puts it back. A file whose folder is a link now is left alone and named, and the others go back. A restore over text that changed after the turn asks in place before it writes. When a later turn of another agent wrote the same file, the question names that agent (**Scout wrote there after turn 3.**).

A file you replaced with a link asks too, and only the link goes: the file it leads to stays as it is.

Each writing turn in the chat ends in a card with **Open in Changes** and **Undo changes from this reply**.

#### What is kept

- Versions are kept until 30 days after the session ends. The cap per folder is 1 GB or the folder's own size, whichever is larger.
- The page shows how much space they use and what was left out, which is files over 15 MB, links that leave the folder, dependencies and build output.
- Storage shows their size under **Saved versions**.

## Under the hood

This part is for contributors and agents who change the feature.

- Session head: `SessionHead` (`app/components/SessionHead`) is drawn once by `SessionWorkspace` through `SessionHeadContext`. It draws the tabs on a tab view (`isTabView`) and one `BackButton` otherwise. The button, Esc and ⌘↑ read `backOf`. The `session.ask` verb opens the Ask pane from the palette.
- Close a session: `SessionCloseButton` calls `closeSession` (`store/slices/navigation/`), which runs `upTo` with the Home place; `closePlaceOf` is the parent a session tab takes for ⌘↑ and ⌘W. `closeSession.test.ts` pins Back, no archive and the id it names.
- Reading order: `CentralColumn` draws `NeedsYouSection`, `NowSection`, `NextSection`, `BranchList`, `FolderCard`, `UnassignedNotes` and `OverviewLog`, spaced with `PANE_RHYTHM.stack`. `CentralColumn.readingOrder.test.tsx` pins the order.
- Facts: `SessionHead` draws `OverviewFacts` as the details line of the title row, on every tab, so the head keeps one height. `LinkedWork` reads the tasks with no fetch and names the first session part-of task (`originOf`). Its menu is the `task` kind, and `+N` and `+` open one list (`OverviewFacts/index.test.tsx`, `LinkedWork/index.test.tsx`). Then come `SessionCostChip`, the one spend number, and the agent time of `sessionAgentTimeOf` (`useSessionAgentTime`), which adds the measured turns of each agent (`sessionTurnSpans`) and the one it works on. An agent with no measured turn counts from its start to its end, or to where it was stopped.
- State word: `SessionStateFact` draws `attentionWordsOf`. `stateWordSubjectOf` picks what the `FactCard` says and `openStateWord` goes there through `openAttentionTarget`, as the bell and the Board do. `attentionAgentsOf` names the agents behind a reason, the first one being the place, and `requestMountIdOf` the branch behind failed checks. `state-word.test.tsx` covers it.
- Where it stands: `WhereWeAre` draws the line of `useStanding` (`standingViewOf`, which Home reads too), the sentence the summary call writes for the person (`standingOf`). A summary from before it gives the first line of its State. With neither, the goal stays whole (`WhereWeAre/index.test.tsx`). `GoalLine` opens the goal in place.
- Goal: `GoalTeaser` reads the goal as flat text (`flatGoalOf`), so a goal of only spaces or markup that renders to nothing counts as no goal. `isGoalRepeated` leaves out a goal that says the title again with other endings. `useGoalOffer` decides the offer from linked work, and `GoalOfferRow` draws it as the last row of Next. Its button sends `writeGoalFromWorkEvent`, which `GoalTeaser` answers with the proposal.
- Permission wait: `useSessionPermissionAsk` finds the first agent with an open ask through `openPermissionAsksOf`. `NeedsYouSection` draws it as `NeedsYouPermission`, whose button runs `usePermissionAsk().allow` once `CommandToAllow` shows all of it. `needsYouItemsOf` drops the `approve-tool` move of the same agent, so one command is asked once. A blocked agent with no transcript loads it first. `NeedsYouPermission/index.test.tsx` and the `lead-permission-wait` scene cover it.
- Moves: `overviewMovesOf` splits the cards once. Band 0 goes to Needs you and the others to Next, where `NEXT_LIMIT` folds the list. `needsYouItemsOf` puts moves, questions, the permission and the browser ask in one list. `MoveCard` draws a move in two densities, `needs` for a Needs you row (`needsYouLinesOf` words its title and meta line) and `row` elsewhere. Tones come from `STAGE_TONE`.
- Questions: `NeedsYouSection` opens the first question with no answer yet, the one you chose, or the one `questionFocusTarget` names, and focuses its first answer. The card is `PlainQuestion`, the one of Home, in `QuestionTurn`. The chat draws the same one through `OpenQuestionRow`. It answers through `holdAnswer`, and `usePressGuard` drops an early press. `GroupedAnswers` draws the saved answers that wait for their group. The section is a `DecisionScope` with its own desk, which gives it the number keys. `questionNoteOf` words who asks, since when and what waits. `NeedsYouSection.rows.test.tsx` covers it.
- Lead that waits: `leadWaitsOf` gives a row to each ask of `leadAsksOf`, to a limit, and to a Lead `autoTreeWordOf` says waits while no other row tells of it. `BoardLead.isPlanWaiting` keeps a plan apart from a permission in `branchFactsFor`.
- No branch: work with no branch has a row in Now, Needs you, Next or Activity (`CentralColumn.noBranch.test.tsx`).
- Now: `useSessionWork` reads `live_work` through `readLiveWork` and `listenWorkChanged`, at most once a second. `liveGroupsOf` keeps the latest delegation of an agent the Lead retried. `nowRowsOf` lists each live agent once, says **Working** for a run with no live turn, and turns `agentWriterWait` into a wait line. `nowItemsOf` puts the waits first, and `NowSection` folds at `NOW_LIMIT`.
- Branch row: `branchRowOf` owns the state word of a row, its tone, the branch tab it opens (`tabForFactOf`) and the hover facts. It knows the branch only, never asks or runs. The first rung that matches wins: settled, stopped, then the rung of the branch state. `branchRowOf.test.ts` and the `u50-branch-rows` scene cover it.
- Branch list: `branchListOf` flattens the groups of `branchBoardOf` into one list of `BranchRow`, on `BRANCH_LIST_COLUMNS`. The runs leave below 760 px, the project below 560 px, the files below 720 px and the lines below 440 px. `BranchName` cuts a long name with `MiddleText`, so it stays inside its cell (`apps/desktop/e2e/flows/branchRows.spec.ts`). `BranchRowState` draws the request icon (`requestStateOf`, `pullRequestStateToneOf`) and the word in its tone (`WORK_STATE_TONE`). Lines come from `useMountDiffStats` and runs from `branchWorkCountsOf`, the owners of the two tabs.
- Runs on a branch: `RebaseAllCard` is the line above the rows. `useBranchRunWord` puts the word of a running rebase or push in the state column, through `branchRunWordOf`. A live row takes a dropped task. Tested in `BranchList/branchRuns.test.tsx`.
- Failed reads: `FailedReads` draws one line for every mount in `failedMountIds` and stays, busy, while `retryingMountIds` holds one (`FailedReads/index.test.tsx`).
- Activity: `OverviewTrail` draws the newest eight rows of `useActivitySpine` (`trailRowsOf`), deferred like `LogPane`. A request of a Lead has one row: its mark, your words (a quote only when it is all you wrote, `ownWordsOf`), the answer and what came out (`TrailResults`). Its click opens that entry on the Agents side of the run. A run without a Lead shows what it made. Work that runs or needs you is left to the sections above when they have a row. `trailMarkOf` picks the icon and tone of a fact, and `AgentWho` shows the provider that ran.
- Deleted branch row: a removed mount keeps its row through `buildMountRows`, which falls back to the stored link (`storedRequestOf`) when no live request is cached. A link counts only on the branch it was opened from (`branchLinkOf`). `BranchRowState` makes the number a link (`openLink`) on a settled row, and `ReopenBranch` offers `mount.reopen` (`fetchableRequestOf`). `loadWorkspaceMountHistory` and `loadMountHistory` read the detached mounts and their links, whatever their disk state. Tested in `BranchList/index.test.tsx` and `loadSessionMounts.test.ts`.
- Project verbs: the menu of a branch row takes a `related` target (`useRelatedEntry`), drawn as one submenu with the `project` actions. `ProjectPopovers` holds the hidden hosts of Remove from session, New branch and Worktrees, one set per session project (`sessionProjectIdsOf`), so a project with every worktree closed still hears `PROJECT_DETACH_EVENT`. Tests: `BranchList/projectMenu.test.tsx` and `BranchList/projectRemoval.test.tsx`.
- Mount and remove a project: `announceUnmount` gives the toast its Undo through `remountAfterUnmount` when the project had one mount (`ProjectMountRows/unmountUndo.test.tsx`). While a branch is attached the menu holds `project.closeAndDetach` in place of `project.detach`. It opens the same question with `isWorkKept`, so `buildDetachPlan` keeps every folder with work in it. `NewBranchButton` heads Branches.
- Close branch: `mountCloseConfirm` picks the outcomes from `hasWorkOnlyInFolderOf`. **Keep the folder** is `mount.closeKeepFolder` (`closeMountKeepingFolder`); **Remove the folder** calls `unmountMount` with `onKeptFolder: 'refuse'`, so a folder git keeps leaves the row as it was (`actions/kinds/mount.close.test.ts`, `BranchList/projectMenu.test.tsx`). `MountProjectAction` heads the Branches section and the folder section. `mountPickerGroups` orders the picker. `mountWithUndo` mounts with Undo, and Undo takes a folder added by Choose a folder… out of the workspace again (`ProjectMountRows/chooseFolder.test.tsx`).
- Branch menu: `useMountRowMenu` (the `mount` target from `useMountMenuTarget` and `useObjectMenuTrigger`) and `MountRowMenuButton` serve `BranchRow` (`BranchList/rowMenu.test.tsx`).
- Overlap: `BranchRowState` draws the word through `OverlapCard`, which holds the hover facts and the merge order. The read and the order live in [mounts.md](../mounts.md#overlaps-between-mounts).
- `overlapCautionOf` gives the caution when another branch of the group is ready to land. `useOverlapCaution` (beside `BranchRow`) reads the pull request of the others, and `branchRowOf` puts the sentence in the hover facts of the ready rung only.
- `mount.mergeOrder` has no row in the menu: the overlap word opens the card. Voice calls `requestOverlapCard`, and the card of that mount opens.
- Tested in `BranchList/overlapCard.test.tsx`, `OverlapCard/index.test.tsx`, `overlapCautionOf.test.ts`, `overlapGroupOf.test.ts` and the u50 overlap scene.
- Merged branches: `MergedBranchesFoot` shows while a merged branch has a cleanup proposal. `useRemoveWorktrees` deletes the merged local branches one by one through `deleteMergedBranches`. It keeps a failed one with its reason and offers a retry for what is left. The worktree itself leaves through the Cleanup list in Storage.
- Archive: lives only in the session menu, with its guards. The head draws no Archive button.
- Loading skeleton: `SessionOverviewSkeleton` draws plain rows with no filled block and names no section, since it can't know yet which ones the session has. `OverviewEntryGate` shows it through `SkeletonSwap`: nothing for the first 120 ms, then at least 160 ms, with a retry after ten seconds. When the agents could not be read, it says why (`sessionAgentsError`), since nothing of the Overview is on the page yet.
- Entry reads: the gate waits until `sessionEntryReadOf` says the entry is read. That means full agent rows, plans, events, open questions, Not now outcomes and the first live work answer, all kept in the store.
- Filled look: `useAtFirstPaint` keeps whether Needs you held something at first paint. A move that lands later never takes the filled look (`no-action-before-read.test.tsx`).
- Held under the pointer: one `usePointerHold` serves every section, and `sectionHoldOf` turns it into a mode per section. A section above the pointer is `frozen`, the one under it is `own` and one below is `free`; for 400 ms after a press all are frozen. `useHeldSlots` defers an arrival when frozen and appends it when `own`. An item that went by itself stays, disabled, until the pointer leaves. One you acted on goes with the press (`useActedSlots`).
- Arrivals: `arrivalOf` names what a frozen section holds back and `ArrivalPill` says it, so nothing stays hidden. Tests: `CentralColumn.arrivals.test.tsx`, `NextSection.held.test.tsx`, `sectionHoldOf.test.ts` and `useHeldSlots/index.test.ts`.
- Height slots: Needs you and Now share one `HeightMotion` slot (`data-overview-lead` in `CentralColumn`). An answered question and the work after it change one height. The slot takes its new height in the frame its content changes. The Activity log opens its own slot once the session has content (`CentralColumn.renders.test.tsx`).
- `liveGroupsOf` orders the live groups that feed the board and Now.
- Branch board model: `branchBoardOf` builds one row per branch in any state, plus a row without a branch. It sorts them into Needs you, In progress, Merged, Closed and Not on a branch. `branchFactsFor` feeds `deriveSessionStage` the facts of one branch only, its Leads included, read through the Lead stop model of `autoTreeWordOf` in `boardInputsOf`. A question on one branch leaves the others alone.
- Lead mounts: `runMountIdsOf` lists the branches a Lead's run used. They are its own, its children's, the worktrees their turns touched and every delegation target. `primaryMountId` is never read.
- Empty session: `useIsEmptySession` is the one rule for the start form, and `CentralColumn` places `FolderCard` after the branches.
- Activity page: `OverviewLog` draws the Activity section with `OverviewTrail`. **Open activity** and `session.openLog` (`sessionActivity.ts`) open the `activity` lens. `SessionLensPane` draws it as `ActivityPage`, which is `LogPane` in its own `PaneShell` with the search, project filter and **Mark as read** in the head.
- Activity list: `useActivitySpine` builds the page from `sessionSpineOf`: requests (`requestItemsOf`), runs without a Lead, facts and day rules. `spineViewOf` narrows it by search, project and the agent focus of `useAgentFocus` (kept in `Focus.activityAgent`). `ActivityList` draws a request with `RunEntry`, the same piece as the Agents side of a run. `useActivityFolds` keeps what is open. `activityMountIdsOf` reads a row's project from `mount_id`.
- Work events: `useWorkEvents` reads `listWorkEvents` when a script run starts, launches (`isLaunched`) and ends, and keeps the latest answer. It asks for the next 200 when the page runs out of rows (`useWorkEvents/index.sqlite.test.tsx`). `workEntriesOf` makes each a `work` timeline entry. `ActivityPage.sqlite.test.tsx` covers the rows, the project filter, an older run past the first page and Retry. `ActivityPage.spine.test.tsx` covers the entry that opens in place and the agent focus.
- Row state: `rowStatesOf` computes the state word of each agent row once, from the resolver, job and Auto facts. Activity run heads, Now (`liveGroupsOf`) and Needs you (`needsYouOwners`) read it, so the three never disagree. `rowStatesOf.resolveState.test.ts`, `rowStatesOf.jobState.test.ts` and `rowStatesOf.autoState.test.ts` cover it. Scenes `activity`, `activity-groups`, `activity-question`, `activity-log` and their `-light` twins draw it.
- Log paging: `LogPane` paints its head, with the search and **Mark as read**, at once. It draws the list through `useDeferredValue`, keyed by the session, and pages it with `spinePageOf` and `logPageOf` (`LOG_PAGE_ROWS`), each page in a transition. `renderedUpToOf` reads the newest finish of the runs on screen.
- `useOverviewNotices` holds the dismissals, keyed by `mismatchDismissalKeyOf` so a new mismatch shows again, and the stranded-branch check. A dismissal expires when its observation clears (`liveDismissalsOf`). Unchanged polls stay dismissed. `OverviewNotices` draws them as the first rows of Next. A stopped rebase leaves out its notice when a move already tells it (`rebaseCardMountIds`).
- `overviewHasContentOf` decides when the start form leaves: a card is drawn, a branch has commits, a request or a run. A folder, an unassigned note or a closed worktree also keeps it away.
- Agent count: `runAgentCountOf` is the one agent count that the Runs grid and the subagent summaries share.
- Branch rows: `RANK_OF_STATE` in `branchStoryOf` orders the rows, `mergeSeriesInOrder` merges a series and `useMountRowMenu` opens the branch menu.
- Tracker move suggestion: `trackerMoveSuggestionOf`.
- Archive suggestion: `archiveSuggestionOf`.
- Archived session: `useArchivedWorkRecord` calls `loadSessionWorkRecord`, which reads every mount row and its latest stored pull request link; `storedRequestOf` turns the link into the row's request. Restore runs `reopenArchivedWork`. Tests: `store.sqlite-archived-work.test.ts` and the `archived-work` scenes.
- Settled work in Next: `deriveNextSteps` drops Review the changes, Fix review conversations and the agent retries when `isSettledWorkOf` finds the branch merged or closed, from `settledMountIds` on any host (`useSessionSuggestions/settledWork.test.tsx`).
- Next rows: `sortNextSteps` orders the moves by `moveGroupOf` first.
- Next row copy: `planSentenceOf` writes the plan sentence and `rebaseStopRowOf` writes a stopped rebase.
- Folded rows: `foldDivergedIntoStops` in `actionCardsOf` folds a diverged card into its stopped rebase, `historyStopDetailOf` and `foldedVerbOf` word the folded stops, and `MENU_MAX_WIDTH` caps that menu.
- Open questions of one Auto run: `askingAutoRootOf` finds the run, from the `rootAgentId` of the answer-questions suggestion.
- Rebase picker: `MoveRebasePicker` lists the branches behind and starts `rebaseAll` for the ones kept checked.
- Time left card: `workTimeCardOf`.
- Changes: `otherWritersOf` names the agent that wrote a file after the turn.
- Files of a turn: no screen reads them. A Done row carries no files, model, cost or full text. The app core still decides the set: `worktree_turn_files`, saved per turn and branch in `turn_file_sets` by `recordTurnFileSets`. It compares the branch with what it held when the turn began and drops what only the base commits changed. A rebase never pours main's work into the turn. A file the turn committed, edited or fixed in a conflict stays. Work that was already uncommitted before the turn is not the turn's. A turn that ran beside another agent in the same branch records nothing, because the files could be theirs.
