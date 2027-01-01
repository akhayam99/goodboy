# Storage

Free disk space and clean up branches, with what is safe to remove spelled out. Goodboy tells you why each folder or branch exists and what removing it costs, so you can clear space without guessing. **Transcripts and app data** at the foot of the page covers the rest, including one **Saved versions** row for the files agents changed in your folders. Those versions delete themselves 30 days after each session ends.

The transcript of an archived session deletes itself 90 days after you archive it. When archived sessions hold more than 200,000 events together, those archived for over 30 days go sooner, oldest first. An open session keeps its transcript, however old. A chat that lost its transcript, or the start of it, says so.

Open the page at **Settings › This Mac › Storage**, or from **Clean up in Storage** on a project's worktrees.

### Cleanup

Clean every other leftover from one list. **Cleanup** sits under **Worktrees** and **Branch cleanup** in **Storage**. It lists the worktrees of merged pull requests, temporary folders, safety copies, test copies and browser data. The folders of archived and deleted sessions are only in **Worktrees**, so nothing is offered twice. It follows the workspace you picked at the top and never ticks anything outside it. **Show the whole Mac** opens the rest. With nothing else to clean the section is not there. Each row says what it is, why it's offered and how big it is. Transcription models show under **Kept** and stay.

- Every row starts ticked. Untick what you want to keep, then click **Clean 5 items · 1.2 GB**. Nothing goes until you click.
- Everything cleaned goes to the Trash, and **Undo** on the notice puts it back. A worktree is registered again on its branch.
- While it works, the button counts the worktrees, **Cleaning 3 of 8**, and says only **Cleaning** while the other leftovers move. It shows that only for the run you started, and stays off while an **Undo** or a row's **Retry** runs. If you leave and come back, the run goes on and the button still counts.
- A row that fails stays in the list with the reason and **Retry**. When a move stops half way, the row names what moved and what stayed.
- Goodboy never offers a worktree with unpushed commits, changes, ignored files of its own, an open terminal or a running process.
- It never offers a live session either, or the newest copy before a migration, which is your only way back from one.
- The scratch folder of an archived session shows in the list, and the **Next** row for a merged worktree opens it.

### Worktrees of a project

Manage the worktrees of a project from a session. In the menu of a branch on the Overview, the entry with the name of the project holds **Worktrees**. It opens a sheet with one row per worktree, from every session.

- Each row shows the branch, the session, the size, the last change and the state, which is **Clean**, **2 ahead** or **Unsaved changes**.
- Click a row to open its session. **Open in Terminal** and **Remove** sit at its end, and **Remove** asks in the row first. The branch stays.
- **Remove 2 safe · 1.2 GB** at the foot removes only the folders Goodboy can remove safely. It names each one with its size before it removes them, and offers **Undo**.
- **Clean up in Storage** opens this page.

⌘K finds the sheet as **Worktrees in ledger-core**.

### Worktree folders

Free disk space from the checkout folders of archived, deleted or gone sessions. **Worktrees** lists each one with its size and a check glyph when it's safe to remove, and the tooltip gives the reason.

- **Remove** for one folder sits in its **⋯**, and **Remove 3 safe folders in Harborline** clears them together.
- Goodboy skips folders with changes, running agents or a process inside, and says why.
- It also skips a folder with ignored files that exist only there, such as `.env.local` or a local database. **Remove anyway** names them first. Dependencies, build output and exact copies from the main checkout don't count.
- A folder that is one of your projects, or has one inside or around it, stays. It sits under **In use** and names the project, such as **ledger-exports uses this folder**. Its own repository, a project around that repository, and a project around the folder you picked for worktrees don't count.
- Once you remove that project from Goodboy, **Remove** is on the row of its folder. The folder never counts as safe to remove and never shows in **Cleanup**, so it goes only when you pick it.
- Goodboy only proposes and never removes anything by itself. Nothing goes until you click, and a notice after a removal names what it freed.
- **Suggest cleanup after**, the last row of **Worktrees**, sets how long a clean folder sits idle before it counts as safe to remove.
- **Folder for new worktrees**, in **Settings › Editor, terminal, git**, keeps new worktrees in a folder you pick, on another disk too. The ones you have stay where they are, and the row can go back to the default.
- If that disk isn't connected, Goodboy says so. It makes no worktree elsewhere and removes nothing.
- If the disk won't come back, **Forget worktree** on the row frees the branch. It asks in the row first, and the files on that disk stay.
- A clean folder with a terminal open in it reads **A terminal is open here** and leaves the safe list. **Close terminals** names each terminal and asks first.

#### Undo a removal

**Undo** on the notice puts every removed folder back on its branch, with the commits the branch kept. It also puts the folder back in its session when it had one, and it never overwrites a folder that's already there.

If a folder couldn't come back, the notice says which one and why, and offers **Retry** for those. Ignored files such as `node_modules` aren't restored.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/storage-worktrees-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/storage-worktrees-light.webp" width="792" alt="The Worktrees section of Settings › Storage, 3 safe to remove, with the filters To review, In use and Kept and the button Remove 3 safe folders · 5.0 GB, listing hl/flaky-retry-test 2.5 GB and hl/retire-export-cron 1.8 GB under ledger-core and hl/receipt-email-retry 700 MB under notify-relay, each with a green check, then Scan another repository and Suggest cleanup after 30 days">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Branches

Delete old branches with confidence. **Branch cleanup**, under **Worktrees** in **Storage**, lists the branches that are **Safe to delete** in the picked scope and shows how each was merged. **Check again** in the page header reads the branches again, with their sizes.

Deleted branches wait in **Recently deleted** with **Restore**, and you can undo the removal of a merged branch with **Undo**. When origin refuses a delete or a restore, a notice names the branch and says why. The **Branches** page in the settings of a workspace keeps the branch name and the **After merge** rule.

### Storage scope

Use the picker in the page header to clean up this workspace, other workspaces, removed ones or all of them. Bulk actions name the scope they act on. A bulk action touches only the rows you can see. Select all skips folded groups.

### Artifacts from deleted sessions

Decide what to keep from the plans, reports and wireframes of sessions you deleted, with **Keep** or **Delete**.

### N GB can be freed

Goodboy tells you about reclaimable space once, when idle safe folders pass 10 GB or the disk runs low. After a notice, it waits 14 days and another 10 GB before telling you again.

### Other tools

See how much space the other coding tools keep, without risking their history. **Other tools** at the foot of **Storage** lists Claude Code, Codex and Cursor with their size and how much of it comes from Goodboy sessions.

- The sizes are each tool's saved sessions (transcripts), not worktrees.
- The Claude Code share includes the sessions Goodboy runs in its scratch folders and the history copies it makes.
- It's read only, and Goodboy measures sizes and names, never the files inside.

## Under the hood

This part is for contributors and agents who change the feature.

- Folder verdict: `folder_verdict` in `apps/desktop/src-tauri/src/worktree/remove.rs`, sent as `verdict` by `worktree_folder_facts`. Ignored files come from `ignored_files_at_risk` in `apps/desktop/src-tauri/src/worktree/ignored.rs`. `loadStorage` asks it for every mount, the ones in use too. A folder that may belong to another repository (`different-repository`) stays and has no **Remove** (`isOfAnotherRepository`). One a project uses (`used-by-project`) does too (`isUsedByProject`). Only projects still in the app count here (`still_in_the_app`). One that was a project before (`used-by-removed-project`) keeps its own verdict, and `wasProjectFolder` leaves it out of every bulk removal.
- Worktrees sheet: `features/storage/components/ProjectWorktrees/`, its rows and every count from `tracksOfWorkspace` in `features/track/`. A folder in use goes through `removeMountWorktree` with the path, branch and revision Storage read, and is kept when the mount no longer matches them; its undo reloads the session with `loadSessionMounts`.
- Sizes on open: `loadStorage({ shouldMeasureAll: false })`, then `measureStorageSizes({ paths })` measures only the sheet's folders.
- Sizes after launch: `scheduleStorageCheck` measures the archived and left folders whose size is a day old. It never walks the folder of an open session; the Storage page does that when you open it. A left or archived folder that a project uses is measured, though the page lists it under **In use**. Until every folder has a size, `lookStorage` names the missing ones to Fido and calls the total and the biggest ones measured, not complete.
- Every window: `worktreesChannel` emits `goodboy:worktrees-changed` from `forkMount`, `removeMountWorktree` and a Storage removal or undo; an open Worktrees list of a project reads its folders again.
- Open terminals: `terminalsInFolder` is the test the removal uses.
- Undo of a removal: `worktree_folder_restore`.
- Folder for new worktrees: `WorktreePlaceRow` and `changeWorktreePlace` in `store/slices/storage/`, the settings row `worktree.places`, and `apps/desktop/src-tauri/src/worktree/places.rs`.
- Branch verdict: `is_safe_to_delete` on each scanned branch.
- The Trash is the system Trash on macOS and `<data>/trash` elsewhere.
- Work on disk runs through `runAction` under `storage:<path>` or `branches:<projectId>`, read by `useStorageRun`.
- Every surface that shows the folder shows the same busy mark.
- Cleanup list: `store/slices/cleanup/` (`loadCleanup`, `runCleanup`, `undoCleanup`, `cleanupProgress`), shown by `CleanupSection`. `cleanupItemsOf` decides which worktrees are offered. Files and folders go through `cleanup_scan`, `cleanup_trash` and `cleanup_restore` in `storage/cleanup.rs`, which scans again at trash time and refuses what it no longer offers. A worktree with a mount is cleaned under one `withMountsReserved`, from the first Lead check through the copy and the removal (`removeStorageFolder` takes `isReserved` and does not reserve again).
- Worktree trash: `worktree_cleanup_trash` copies the checkout and its git admin folder to the Trash, then `removeStorageFolder` runs `git worktree remove`. `worktree_cleanup_restore` moves both back and runs `git worktree repair`; `worktree_cleanup_discard` drops a copy when the removal failed.
- Next row: `closeWorktreeAction` calls `openStorageCleanup`.
