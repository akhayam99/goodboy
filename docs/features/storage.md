# Storage

Free disk space and clean up branches, with what is safe to remove spelled out. Goodboy tells you why each folder or branch exists and what removing it costs, so you can clear space without guessing. **Transcripts and app data** at the foot of the page covers the rest, with one **Saved versions** row for the files agents changed in your folders. Those versions go by themselves 30 days after each session ends.

Open the page at **Settings › This Mac › Storage and search**, or from **Clean up in Storage** on a project's worktrees.

### Cleanup

Clean every leftover from one list. **Cleanup**, the first section of **Storage**, lists worktrees past a merged pull request or an archived session. It also lists scratch folders, database snapshots, dev copies and browser stores that nothing uses. Each row says what it is, why it is offered and its size. Transcription models show under **Kept** and stay.

- Every row starts ticked. Untick what you want to keep, then **Clean 5 items · 1.2 GB**. Nothing goes until you click.
- Everything cleaned goes to the Trash, and **Undo** on the notice puts it back. A worktree is registered again on its branch.
- A row that fails stays in the list with the reason and **Retry**. When a move stops half way, the row names what moved and what stayed.
- Never offered: a worktree with unpushed commits, changes, an open terminal or a running process.
- Never offered either: a live session, and the newest copy before a migration, your only way back from one.
- Archiving a session moves its scratch folder to the Trash. The **Next** row for a merged worktree opens this list.

### Worktrees of a project

Manage the worktrees of a project from its block on the session overview. **3 worktrees · 1.1 GB** on the block opens a sheet with one row per worktree, from every session.

- Each row shows the branch, the session, the size, the last change and the state: **Clean**, **2 ahead** or **Unsaved changes**.
- The row opens its session. **Open in Terminal** and **Remove** sit at its end. **Remove** asks in the row first, and the branch stays.
- **Remove 2 safe · 1.2 GB** at the foot lists only the folders Goodboy can remove safely, names each one with its size before it removes them, and offers **Undo**.
- **Clean up in Storage** opens this page. **New branch** sits on the block head, next to the worktrees.

⌘K finds the sheet as **Worktrees in ledger-core**.

### Worktree folders

Free disk space from the checkout folders of archived, deleted or gone sessions. **Worktrees** lists each with its size and a check glyph when it is safe to remove. The reason is in its tooltip.

- **Remove** for one folder sits in its **⋯**. **Remove 3 safe folders in Harborline** clears them together.
- Folders with changes, running agents or a process inside are skipped, with the reason.
- Goodboy proposes and never removes by itself: nothing goes until you click, and a notice after a removal names what it freed.
- **Suggest cleanup after**, the last row of **Worktrees**, sets how long a clean folder sits idle before it counts as safe to remove.
- A clean folder with a terminal open in it reads **A terminal is open here** and leaves the safe list. **Close terminals** names each terminal and asks first.

#### Undo a removal

**Undo** on the notice puts every folder it removed back on its branch, with the commits the branch kept. It puts the folder back in its session when it had one, and never overwrites a folder that is already there.

If a folder couldn't come back, the notice says which one and why, and offers **Retry** for those. Ignored files such as `node_modules` aren't restored.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/storage-worktrees-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/storage-worktrees-light.webp" alt="Settings › App › Storage: 5.0 GB in Harborline under the title, the Worktrees section with the filters To review, In use and Kept, and the table with hl/flaky-retry-test 2.5 GB and hl/retire-export-cron 1.8 GB in ledger-core and hl/receipt-email-retry 700 MB in notify-relay, each marked safe to remove, and the button Remove 3 safe folders · 5.0 GB">
</picture>

<sub>Screenshot from Goodboy 0.40.1</sub>

### Branches

Delete old branches with confidence. **Branches**, under **Worktrees** in **Storage**, lists the branches that are **Safe to delete** in the picked scope and shows how each was merged. **Check again** in the page header reads the branches again with the sizes.

Deleted branches wait in **Recently deleted** with **Restore**, and a merged branch can be removed with **Undo**. The **Branches** page in the settings of a workspace keeps the branch name and the **After merge** rule.

### Storage scope

Clean up this workspace, other workspaces, removed ones or all of them, from the picker in the page header. Bulk actions name the scope they act on.

### Artifacts from deleted sessions

Decide what to keep from sessions you deleted: their plans, reports and wireframes, with **Keep** or **Delete**.

### N GB can be freed

Hear about reclaimable space once, when idle safe folders pass 10 GB or the disk runs low. After a notice it waits 14 days and another 10 GB before speaking again.

### Other tools

See how much space the other coding tools keep, without risking their history. **Other tools** at the foot of **Storage** lists Claude Code, Codex and Cursor with their size and how much comes from Goodboy sessions.

- The sizes are each tool's saved sessions (transcripts), not worktrees.
- The Claude Code share includes the sessions Goodboy runs in its scratch folders and the history copies it makes.
- It is read only, and Goodboy measures sizes and names, never the files inside.

## Under the hood

This part is for contributors and agents who change the feature.

- Folder verdict: `folder_verdict` in `apps/desktop/src-tauri/src/worktree/remove.rs`, sent as `verdict` by `worktree_folder_facts`. `loadStorage` asks it for every mount, the ones in use too.
- Worktrees sheet: `features/storage/components/ProjectWorktrees/`, its rows and every count from `tracksOfWorkspace` in `features/track/`. A folder in use goes through `removeMountWorktree` with the path, branch and revision Storage read, and is kept when the mount no longer matches them; its undo reloads the session with `loadSessionMounts`.
- Sizes on open: `loadStorage({ shouldMeasureAll: false })`, then `measureStorageSizes({ paths })` measures only the sheet's folders.
- Every window: `worktreesChannel` emits `goodboy:worktrees-changed` from `forkMount`, `removeMountWorktree` and a Storage removal or undo; a closed project block reads its count again without measuring.
- Open terminals: `terminalsInFolder` is the test the removal uses.
- Undo of a removal: `worktree_folder_restore`.
- Branch verdict: `is_safe_to_delete` on each scanned branch.
- Cleanup list: `store/slices/cleanup/` (`loadCleanup`, `runCleanup`, `undoCleanup`), shown by `CleanupSection`. `cleanupItemsOf` decides which worktrees are offered. Files and folders go through `cleanup_scan`, `cleanup_trash` and `cleanup_restore` in `storage/cleanup.rs`, which scans again at trash time and refuses what it no longer offers.
- Worktree trash: `worktree_cleanup_trash` copies the checkout and its git admin folder to the Trash, then `removeStorageFolder` runs `git worktree remove`. `worktree_cleanup_restore` moves both back and runs `git worktree repair`; `worktree_cleanup_discard` drops a copy when the removal failed.
- Scratch on archive: `archiveTask` calls `trashSessionScratch`. The Trash is the system Trash on macOS and `<data>/trash` elsewhere.
- Next row: `closeWorktreeAction` calls `openStorageCleanup`.
