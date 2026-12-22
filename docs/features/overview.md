# Overview and activity

Open a session to see what it is for, what needs you and what happened so far.

### Session overview

Read a session as one page, with its goal, what needs you, what runs and where each branch stands.

#### The head and the tabs

Every page of a session shares one head. The title row holds the session name, with its linked issue key in gray before it, then **New** and **⋯**, which holds Ask, pin, refresh, archive and delete. A click on the name opens the Overview, on every page. F2 renames it in place. Enter saves and Escape cancels.

A Lead, agent, branch, pull request, diff, review or artifact page keeps that head. Under the crumbs it adds its own title, state, actions, details and tabs. The Lead and agent pages have no second head of their own.

**Close** at the right end of the title row, or ⌘W, leaves the session for Home. It stops nothing and archives nothing, so the session stays on the Board and an agent keeps running. Back opens the session again where you left it. Escape doesn't close it.

Under the title sit the tabs **Overview**, **Runs**, **Artifacts**, **Questions** and **Context**, and Runs, Artifacts and Questions show a count. There is no Changes tab, because changes belong to a branch and its pull request. They open from the pull request row under **Projects**.

**New** in the header starts an agent, a workflow or a write-up. **Ask about this session** in the **⋯**, or ⌘L, opens the Ask pane beside the page. While the pane is closed, the foot of the Overview keeps one **Ask about this session** button, which opens the pane for you to type. Your Ask conversations also show in Chat. A branch, a pull request, an artifact or a run opens under the same head, and crumbs such as **Overview › Artifacts › Plan** replace the tabs. Each crumb is a link, and Esc goes up one crumb.

#### What the Overview shows

The goal sits above the page when it says more than the title. The page opens once what it needs from the session is read, so a section never slides in above Next after you can click. Under the pointer, nothing moves until you leave. The Overview then reads top to bottom, always in this order:

- **The facts** are one quiet line with the ticket the session came from, the spend, which opens its limit, and the agent time. The ticket opens the task, and its **⋯** holds **Open in Linear**, or the tracker the task lives in. With more linked work, **+2** opens the Linked list in Context. **Summary, 5m ago** opens the written summary in Context.
- **Notices** appear when a branch needs a decision, for example a branch that moved, a branch off its pull request's commits, a project not yet published or a stopped rebase. A closed worktree shows a notice with **Reopen**. A branch you deleted here leaves the session instead, and Goodboy never suggests a rebase or a push for a folder that is gone.
- **Needs you** is a yellow dot and one row per item, like Projects. A row says what happened, adds one quiet line with who, where and when, and ends with its verbs. The first verb is filled. An open question sits there too, as a tile you answer in place. It also opens in place wherever it shows: the dock, the chat and a document. A question of an older run with no asker opens on the Overview. A Lead that waits on a permission gets one row, with **Allow and continue**. The row goes once you answer, and **Show full request** reads the whole call before you allow it. The project row of that Lead stays quiet about it.
- **Now** lists each agent once, with a live turn that shows who, the project, what it's doing right now and for how long. It shows three rows and **N more**, and a click on a row opens that agent.
- **Next** holds up to three moves.
- **Projects** has one block per project, with its branches inside.
- **Activity** shows the last three rows of the log.

A session with no agent, no run and no branch shows the start form and nothing else. The decisions and the summary live in the **Context** tab.

#### Projects

The head of a project block shows the project name, one door, the worktrees and their size, **New branch** and **Unmount**. The door is **Merge in order** for a series, or else **Delete local branches** for two or more merged ones. One merged branch has its own **Delete local branch** on its row and no door. It asks first, and the branch leaves the session in the same step. The toast offers Undo, which brings the branch, its row and its folder back.

**Unmount** stays off while a branch of the project is attached. Its tooltip says "You can't unmount a project while branches are attached. Close them first."

**Mount a project** sits at the head of Projects. It lists the folders an agent asked for, then the workspace, then **Choose a folder…**, which adds a folder to the workspace and mounts it in one step. Agents of the session read and write a mounted folder, and Undo takes back what the mount added.

#### Read a task without a diff

You can tell where a task stands from the page alone, without a raw diff or a file list.

1. **The goal.** The page opens on what the task is for, in the words you gave it.
2. **What waits for you.** **Needs you** comes next, and each move says why in words.
3. **Where each branch stands.** Every row in a project block names the step its branch is at.
4. **What it costs.** The facts line adds up the spend and the agent time of every branch.

#### Archived sessions

An archived session keeps the same overview, read only. Its branches and their pull requests stay on it, with the pull request state, even after their worktree folders were removed.

**Restore** brings back the worktree of each branch whose pull request is still open, from the remote when the branch is gone on this Mac. When a worktree can't come back, a message says why and the closed worktree stays on the overview with **Reopen**.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/overview-session-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/overview-session-light.webp" alt="The overview of Stop retried webhooks posting a second credit: the goal, that payments-api credits a redelivered event once and ledger-core shows one posting per event id, the facts line with HBL-412, $3.47 and 5h 48m agent time, Needs you with a blocking question, Which failures should count toward a stuck delivery, with six choices and Answer, then Next with Review the payments-api worktree and Open Storage">
</picture>

<sub>Screenshot from Goodboy 0.63.0</sub>

### Refresh a session

Pull requests opened outside Goodboy, by an agent or from a terminal, show up when a turn ends or when you come back to the window. **Refresh session** in ⌘K, or **⌘R**, re-reads projects, branches and pull requests right away.

### Activity

Follow what happened in a session in one list. **Activity** on the Overview shows the last three rows, and **Open activity** opens the Activity page under the Overview, with the crumbs Overview › Activity. **Open › Activity** in the Board card's menu and **Open activity** in ⌘K open it too.

#### What a row shows

- Each agent, workflow run or fix run gets one row on one line, with its time, its role glyph, its task, then a state and model column. The glyph is tinted by the state and is the row's only marker, with no node, no connector and no link icon. The role is the glyph's tooltip, and its number is for screen readers only. The cost sits in the card on the time.
- Plain facts get a row too, such as context changes, branch events and links.
- A script you ran gets a row with its result, such as `test:integration failed (exit 2) in payments-api`.
- Done is a small green check, and only a row that waits on you or failed stands out.
- Rows hold no buttons. A row that waits on your answer shows **Answer** in its state column, and the row opens the agent that asks. The next step for a row, such as **Push** or **Apply fix**, stays on its branch row above.

#### Find a row

- Rows go newest first, and a search box finds one.
- You can filter by kind (All, Agents, Branches, Checks, Scripts, Context) and, when the session has two projects or more, by project.
- The log shows the newest 50 rows, and **Show 50 older rows** adds the next 50.
- **Mark as read** clears the unread marks.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/overview-activity-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/overview-activity-light.webp" alt="The Overview of Per-tenant limits on payouts with its Activity and a search box: under Today, now, Harden retries in payments-api running with its Implementer and Reviewer, Fix the duplicate credit on retried webhooks waiting on its agents with each step and a refused Tester, then Add the limit check to payout creation running and two steps done, each row with a link to open it">
</picture>

<sub>Screenshot from Goodboy 0.63.0</sub>

### Cards

See where each branch of each project stands, and what finished, under **Projects**.

Each project is one block with its name in the head. Its branches sit inside by state, with what needs you first, then what is in progress, then merged and closed. Work with no branch sits in a **Not on a branch** block.

#### A branch tile

Each branch is one tile, like a pull request in a list.

- The first line names the branch. The second line holds a few quiet facts. They are the pull request, such as **PR #12**, then one word for where the branch stands, then the lines added and removed and the runs.
- The word is always on the second line, never on the right, and it takes the tone of an alert when the branch needs you. Examples are **Asks you**, **Rebase stopped**, **Needs permission**, **Checks failing**, **Running** and **Ready to merge**.
- A merged or closed branch says **Merged** or **Closed** in the same place. The pull request number there opens the pull request, even after the branch is removed. When a check fails, the word names the check, such as **integration-tests failed**.
- The right side holds one button, or nothing, and the button always belongs to the word.
- **Answer** goes with **Asks you**. **Open rebase** goes with **Rebase stopped**, **Open** with **Needs permission**, **Rebase** with **Conflicts**, **Merge** with **Ready to merge**, and **Push** with **Not pushed**.
- A branch that only waits or runs has no button. A merged branch offers **Remove worktree** once its cleanup is proposed.
- The word on the second line opens a card with what else is true of the branch.
- When another session changes the same file, the card lists the branches in a suggested merge order and names the shared files. It offers **Message the Implementers** and **Open in Changes**. The row menu holds **Merge order** with the count, which opens the same card.
- **Merge** carries a caution when another branch that shares files is ready, approved or queued. It reads "3 shared files. Merge Northwind invoice cleanup first." It warns and never blocks.
- A Lead counts as work on its own branch. A working Lead shows that branch **Running**, and a Lead that waits for you or failed puts it under **Needs you**.

A click on the tile opens the page of its branch, and a click on the lines added and removed opens the **Changes** tab. The tabs of the branch page hold the conversation, changes, commits, checks and runs.

The run count of a tile includes every run that worked on its worktree, even a run that wasn't started on it and only touched it.

#### The tile menu

Drag a branch tile to the right, and it opens in the dock where the pointer lands. A pull request opens as a page with its title, checks, files and conversation. A branch with no pull request opens a terminal in its folder. **Files** opens the diff inside the page, with a way back. The same drop rules as a tool's head apply, so **Esc** cancels and ⌘Z undoes. A tool that is already open flashes and gets no second copy. A click still opens the tile as before.

Every tile has the same **⋯** menu as the branch on the **Projects** card, with open, terminal, editor, copy the name, push, close the branch and the rest. A right click on the tile opens the full menu at the pointer.

**Close branch** is red and asks first, inside the menu. A clean branch offers **Remove the folder** and **Keep the folder**. A branch with uncommitted changes or commits not pushed says so and offers only **Keep the folder**. The branch and any pull request stay. When the folder can't be removed, the branch stays attached and a message says why.

#### Not on a branch and long lists

A Lead sits on every branch row it worked on, and it counts once in the totals. Its own spend and time go on its branch when it worked on one. With several or none they go on the **Not on a branch** line. Rows and that line add up to the session total.

The **Not on a branch** tile holds work that has no branch. It takes its name from its next step, such as the open question. A click on it opens the session Overview, never the Lead's page. It shows only while that work runs or needs you. Its second line never repeats the name.

With many tiles, merged and closed branches fold after the first few, and **Show 4 more** opens the rest of that block. The head of the first block with a merged branch holds one button that removes every merged worktree. A failed removal keeps its reason and offers a retry for what is left.

#### Merge in order

- Two or more branches that an agent declared a series show **Merge ledger-rounding in order** in the head of the first block.
- It asks for confirmation, merges the bottom part first and re-reads each part right before it merges.
- It stops at the first part that can't merge, and the reason sits under the row: checks failing, conflicts, draft, changes requested, closed or a host error. Run it again after fixing the problem, and it carries on from that part.
- It shows only on hosts that can merge with a chosen method (GitHub, GitLab and Bitbucket today).

### Next

Know the moves that unblock the task, such as answering a question, fixing a failing check or opening a pull request.

**Next** shows the first three moves, each with its reason. The rest stay on their branch rows as one short button such as **Start**, **Analyze** or **Push**. A move with no branch row waits under **Next**, in **More next steps**.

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
- A folder no turn touched for 7 days offers **Unmount**. A clean worktree with nothing to push, no pull request and no change for 7 days offers **Remove the ledger-core worktree**.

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

In a plain folder, agents edit in place. Every writing turn saves what it may change first, including shell commands such as `rm` and `mv` and new files.

#### Review and restore

1. Press **⌘⌥F** to open the session's file versions. They show each turn, newest first, with the files it added, changed or removed and their line counts.
2. Pick a file to see its text before and after, with the changed words marked.
3. Restore it:
   - **Restore to before reply 3** puts one file back.
   - **Undo changes from this reply** puts back the whole reply.
   - **Remove this new file** takes out a file the agent created.

Each restore first saves the text you have now, so **Undo restore** puts it back. A restore over text that changed after the turn asks in place before it writes. When a later turn of another agent wrote the same file, the question names that agent (**Scout wrote there after turn 3.**).

Each writing turn in the chat ends in a card with **Open in Changes** and **Undo changes from this reply**.

#### What is kept

- Versions are kept until 30 days after the session ends. The cap per folder is 1 GB or the folder's own size, whichever is larger.
- The page shows how much space they use and what was left out, which is files over 15 MB, links that leave the folder, dependencies and build output.
- Storage shows their size under **Saved versions**.

## Under the hood

This part is for contributors and agents who change the feature.

- Session head: `SessionHead` (`app/components/SessionHead`) is drawn once by `SessionWorkspace` through `SessionHeadContext`. It draws the tabs on a tab view (`isTabView`) and the crumbs from `crumbsOf` otherwise. Esc goes up through `parentPlace`. The `session.ask` verb opens the Ask pane from the palette. `AskFoot` ends `CentralColumn` while `selectIsAskOpen` is false, draws `AskStarters` and `AskComposer`, and sends through `openAsk` then `sendAskQuestion`; `CentralColumn.askFoot.test.tsx` proves it.
- Close a session: `SessionCloseButton` calls `closeSession` (`store/slices/navigation/`), which runs `upTo` with the Home place; `closePlaceOf` is the parent a session tab takes for ⌘↑ and ⌘W. `closeSession.test.ts` pins Back, no archive and the id it names.
- Reading order: `CentralColumn` draws `OverviewFacts`, the notices, `NeedsYouSection`, `NowSection`, `NextSection`, `ProjectBlocks` and `OverviewLog`, spaced with `PANE_RHYTHM.stack`. `CentralColumn.readingOrder.test.tsx` pins the order.
- Facts: `OverviewFacts` leads with `OverviewTicket`. It reads `sessionExternalTasks` with no fetch and no tracker state, and names the first session part-of task. Its menu verb is `task.openInTracker`, and `+N` opens the `context` lens (`OverviewFacts/index.test.tsx`, u50 overview scene). Then `SessionCostChip` (the one spend number), the agent time from `sessionKpisOf`, and the summary age from `summarizerStatus`. The head draws no project state; the pull request state lives on the `ProjectBlocks` rows.
- Goal: `GoalTeaser` reads the goal as flat text (`inlineMarkdownText`), so a goal of only spaces or markup that renders to nothing offers **Add a goal** instead of an empty row.
- Permission wait: `useSessionPermissionAsk` finds the first agent with an open ask through `openPermissionAsksOf`. `NeedsYouSection` draws it as `NeedsYouPermission`. The button runs `usePermissionAsk().allow`, the `allowAndContinue` of the dock card. `useOverviewModel.hasNeedsYou` counts it. `ProjectBlocks` passes `permissionMount`, so `branchRowOf` drops the permission word on the row of that mount only. A blocked agent with no transcript loads it first. `NeedsYouPermission/index.test.tsx` and the `lead-permission-wait` scene cover it.
- Moves: `overviewMovesOf` splits the cards once. Band 0 goes to Needs you, the next three to Next, and the rest to the branch rows. An open question no move covers joins Needs you as `NeedsYouQuestion`. `shownAskIds` keeps an **Answer** off a row whose question Needs you already shows. `MoveCard` draws a move in two densities, `needs` for a Needs you row (`needsYouLinesOf` words its title and meta line) and `row` elsewhere. It uses `MoveVerb` and `MoveEvidenceChips`, and reads the reason and evidence of the move (`actionCardsOf`). Tones come from `STAGE_TONE`.
- Now: `useSessionWork` reads `live_work` through `readLiveWork` and `listenWorkChanged`, at most once a second. `liveGroupsOf` keeps the latest delegation of an agent the Lead retried. `nowRowsOf` places each live agent once under its Lead and caps the list at `NOW_LIMIT`. It turns `agentWriterWait` into a warm wait line. `useNowModel` gathers the agent nouns and waits.
- Tile facts while running: `BoardTileFacts` drops the line counts while the branch runs.
- Branch row: `branchRowOf` owns the word and the button of a tile. It returns the rung, the word with its tone, the action and the hover facts.
- The first rung that matches wins, so the word and the action never come from two rungs.
- The rungs, in order: settled, asked, stopped, permission, blocked, running, waiting, ready, your move, and a tile with no branch.
- Settled says Merged or Closed, with **Remove worktree** on a merged tile. Asked says **Asks you**, with **Answer**.
- Stopped says **Rebase stopped**, with **Open rebase**. `BoardTile` reads it from `hasOpenRebaseStopOf`, so a stop with a pull request or a saved stop counts. The button opens the tab its fact names (`tabForFactOf`), as **Open check** and **Open comments** do.
- Permission says **Needs approval** or **Needs permission**, with **Open**. Blocked says the failing check, **Conflicts**, **Changes requested** or **Branch gone**. Its button is the card of that state, **Open check** or **Open comments**.
- Waiting says **Checks running**, **In review**, **In merge queue** or **PR open**. Ready says **Ready to merge** or **Approved**, with the merge card. Your move says **Not pushed**, **No pull request**, **Draft** or **N behind main**, with its card.
- `BoardTile` calls it once. It hands the word to `BoardTileFacts` (`data-board-word`) and the action to `BoardTileAction`.
- `branch-row-has-one-owner.test.ts` fails when a second picker of the word or the button comes back. `branchRowOf.test.ts` and the `u50-branch-rows` scene cover the rungs.
- Activity: `OverviewRecentRows` draws the newest three top-level rows of `useActivitySpine` (`recentRowsOf`, lanes shut) through `ActivitySpine`, deferred like `LogPane`.
  - A long branch name is cut in the middle (`splitMiddleOf`, `BoardBranchName`) so its end stays readable.
  - A card with a branch verb and no branch (`cardRowIdOf`) never sits on the **Not on a branch** row. A rebase with one target belongs to that branch's row.
- Deleted branch row: a removed mount keeps its row through `buildMountRows`, which falls back to the stored link (`storedRequestOf`) when no live request is cached. `BoardTileFacts` makes the request word a link (`openLink`) on a settled row, and the menu offers **Reopen** from `mount.reopen` (`fetchableRequestOf`). `loadWorkspaceMountHistory` and `loadMountHistory` read the detached mounts and their links, whatever their disk state. Tested in `ProjectBlocks/index.test.tsx` and `loadSessionMounts.test.ts`.
- Project blocks: `projectBlocksOf` groups the board rows by project ID and keeps the state order of `branchBoardOf` inside a block. It folds the merged and closed rows that `branchBoardOf` hides. `ProjectBlock` draws one block, headed by `BoardProjectHead`. A head only sends `PROJECT_DETACH_EVENT` for its `projectId`. `BoardProjectRemovals` mounts one `MountActionsMenu` per session project (`sessionProjectIdsOf`) outside the blocks, so a folded project or one with all worktrees closed still hears it. The first block with a mount takes the request (`useProjectDetachRequest`). The test is `ProjectBlocks/projectRemoval.test.tsx`.
- Mount and Unmount: `announceUnmount` gives the Unmount toast its Undo through `remountAfterUnmount` when the project had one mount (`ProjectMountRows/unmountUndo.test.tsx`). `BoardProjectHead` turns Unmount off while `attachedBranchCountOf` counts an attached branch of a repo project, with `UNMOUNT_BLOCKED_REASON` as its tooltip, and draws `NewBranchMountAction` after the worktrees door (`ProjectBlocks/projectHead.test.tsx`).
- Close branch: `mountCloseConfirm` picks the outcomes from `hasWorkOnlyInFolderOf`. **Keep the folder** is `mount.closeKeepFolder` (`closeMountKeepingFolder`); **Remove the folder** calls `unmountMount` with `onKeptFolder: 'refuse'`, so a folder git keeps leaves the row as it was (`actions/kinds/mount.close.test.ts`, `ProjectBlocks/projectHead.test.tsx`). `MountProjectAction` heads the Projects section and the folder card. `mountPickerGroups` orders the picker. `mountWithUndo` mounts with Undo, and Undo takes a folder added by Choose a folder… out of the workspace again (`ProjectMountRows/chooseFolder.test.tsx`).
- Tile menu: `useMountRowMenu` (the `mount` target from `useMountMenuTarget` and `useObjectMenuTrigger`) and `MountRowMenuButton` serve both `BoardTile` and the rail's `WorktreeRow`, so the two rows list the same verbs (`ProjectBlocks/rowMenu.test.tsx`). The button lists its rows per state with `mountRowMenuOf`.
- Branch tile: `BoardTile` is a link (`role="link"`) to the Changes tab of its branch (`branchTabPlaceOf` with `files`), addressed by mount id; a tile with no branch opens Runs. The move on the tile opens the tab its fact names (`tabForFactOf`). A failing branch names its first failing check (`failingChecksOf`) in its word.
- Tile overlap: `BoardTileFacts` draws the word through `OverlapCard`, which holds the hover facts and the merge order. The read and the order live in [mounts.md](../mounts.md#overlaps-between-mounts).
- `overlapCautionOf` gives the caution when another branch of the group is ready to land. `useOverlapCaution` (beside `BoardTile`) reads the pull request of the others, and `branchRowOf` puts the sentence on the ready rung only.
- `mount.mergeOrder` is the row menu item. It calls `requestOverlapCard`, and the card of that mount opens.
- Tested in `ProjectBlocks/overlapCard.test.tsx`, `OverlapCard/index.test.tsx`, `overlapCautionOf.test.ts`, `overlapGroupOf.test.ts` and the u50 overlap scene.
- Tile facts: `BoardTileFacts` leads with the request number (`requestShortOf`, PR or MR) and reads the lines from `useMountDiffStats`, the Changes tab owner. Runs come from `branchWorkCountsOf`, the Runs tab badge. The rail's Terminal, Browser and Monitoring tools and the Runs tab hold the doors, so a tile needs none.
- Tile button: `cardsByRowId` gives each tile the cards of its branch; `cardRowIdOf` puts a question card with no branch on the tile that holds its ask. `branchRowOf` picks one from the rung. For an ask it is the answer card, or **Answer** on the first open question that Needs you does not show (it opens the question's own run). Otherwise it is the card of the rung's state. A closed tile takes no button. A merged tile takes **Remove worktree** (`BoardRemoveButton` for its one mount). `BoardTileAction` draws it through `BoardRowAction`, with its confirm and its failure.
- Tile cleanup: a card that fits no tile sits in Next. `BoardMergeInOrder` is the series merge verb. `useRemoveWorktrees` deletes the merged local branches one by one through `deleteMergedBranches`. It keeps a failed one with its reason and offers a retry for what is left. The worktree itself leaves through the Cleanup list in Storage.
- Archive: lives only in the session menu, with its guards. The head draws no Archive button.
- Loading skeleton: `SessionOverviewSkeleton` draws plain blocks and names no section, since it can't know yet which ones the session has. `OverviewEntryGate` shows it through `SkeletonSwap`: nothing for the first 120 ms, then at least 160 ms, with a retry after ten seconds.
- Entry reads: the gate waits until `sessionEntryReadOf` says the entry is read. That means full agent rows, plans, events, open questions, Not now outcomes and the first live work answer, all kept in the store.
- Filled look: `useAtFirstPaint` keeps whether Needs you held something at first paint. A move that lands later never takes the filled look (`no-action-before-read.test.tsx`).
- Held under the pointer: while the pointer is over Next or Needs you, or within 400 ms of a press, their moves keep order and place. Text still updates. A move that goes away stays, disabled, and a move or a notice that lands waits until the pointer leaves (`useHeldSlots`, `usePointerHold`, `NextSection.held.test.tsx`).
- Height slots: the notices slot animates its height with `HeightMotion` and `SPACE_PX.section`. Needs you and Now share one `HeightMotion` slot (`data-overview-lead` in `CentralColumn`). An answered question and the work after it change one height. The slot takes its new height in the frame its content changes. Two sections never move one after the other. The Activity log opens its own slot once the session has content (`CentralColumn.renders.test.tsx`).
- `liveGroupsOf` orders the live groups that feed the board and Now.
- Branch board model: `branchBoardOf` builds one row per branch in any state, plus a row without a branch. It sorts them into Needs you, In progress, Merged, Closed and Not on a branch. `branchFactsFor` feeds `deriveSessionStage` the facts of one branch only, its Leads included, read through the Lead stop model of `autoTreeWordOf` in `boardInputsOf`. `runningByRowIdOf` counts the running agents and Leads of each row. A question on one branch leaves the others alone. `boardRowCellsOf` names a tile with no branch by its next step. `sessionKpisOf` reads the board for the agent time of the facts line and counts Leads, agents and asks by id. Spend comes from `leadSpendByBranchOf`.
- Lead mounts: `runMountIdsOf` lists the branches a Lead's run used. They are its own, its children's, the worktrees their turns touched and every delegation target. `primaryMountId` is never read. `leadOwnMountIdOf` says where the Lead's own spend and time sit.
- Empty session: `useIsEmptySession` is the one rule for the start form, and `CentralColumn` places `FolderCard` after the project blocks.
- Activity page: `OverviewLog` draws the Activity section with `OverviewRecentRows`. **Open activity** and `session.openLog` (`sessionActivity.ts`) open the `activity` lens. `SessionLensPane` draws it as `ActivityPage`, which is `LogPane` in its own `PaneShell` with the search, project filter and **Mark as read** in the head.
- Activity spine: `useActivitySpine` builds the page from `sessionSpineOf`: runs, lane events, request folds, facts and day rules. `spineViewOf` narrows it by search, project and the agent focus of `useAgentFocus` (kept in `Focus.activityAgent`). `ActivitySpine` maps it onto the `run-spine` pieces of `@goodboy/ui`. `activityMountIdsOf` reads a row's project from `mount_id`. `childQuestionEntriesOf` brings the open question of an Auto child into its Lead run, because the timeline hides Auto children.
- Work events: `useWorkEvents` reads `listWorkEvents` when a script run starts, launches (`isLaunched`) and ends, and keeps the latest answer. It asks for the next 200 when the page runs out of rows (`useWorkEvents/index.sqlite.test.tsx`). `workEntriesOf` makes each a `work` timeline entry. `ActivityPage.sqlite.test.tsx` covers the rows, the project filter, an older run past the first page and Retry. `ActivityPage.spine.test.tsx` covers the disclosure head and the agent focus.
- Row state: `rowStatesOf` computes the state word of each agent row once, from the resolver, job and Auto facts. Activity run heads, Now (`liveGroupsOf`) and Needs you (`needsYouOwners`) read it, so the three never disagree. `rowStatesOf.resolveState.test.ts`, `rowStatesOf.jobState.test.ts` and `rowStatesOf.autoState.test.ts` cover it. Scenes `activity`, `activity-groups`, `activity-question`, `activity-log` and their `-light` twins draw it.
- Log paging: `LogPane` paints its head, with the search and **Mark as read**, at once. It draws the spine through `useDeferredValue`, keyed by the session, and pages it with `spinePageOf` and `logPageOf` (`LOG_PAGE_ROWS`), each page in a transition. `renderedUpToOf` reads the newest finish of the runs on screen.
- `useOverviewNotices` holds the dismissals, keyed by `mismatchDismissalKeyOf` so a new mismatch shows again, and the stranded-branch check. A dismissal expires when its observation clears (`liveDismissalsOf`). Unchanged polls stay dismissed. `CentralColumn` draws the notices in one place under the facts.
- `overviewHasContentOf` decides when the start form leaves: a card is drawn, a branch has commits, a request or a run. A folder card, an unassigned note or a closed worktree notice also keeps it away.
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
