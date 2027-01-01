# The Changes tab

> **Read this when** you change the Changes tab of the Branch page: its file rail
> and tree, All files, how the diff loads and scrolls, the file cards or the keys.
> **Not for** notes, threads and review in the diff, see
> [diff-notes.md](diff-notes.md), or the drawer that reads a file, see
> [lens-surfaces.md](lens-surfaces.md#files-of-a-project).

Changes is the branch against its base as one two-column page under the Branch
header (`ChangesPage` in `features/diff/components`, mounted by `BranchFiles`, the
one entry for the pull request page and the Overview's branch row, `BranchRow`). The
header and the diff stay on the 960 column (`PAGE_MEASURE.branchChanges` is
`column`), and the file list is its own full-height column on the left, the only
rail in the session frame. A merged or closed pull request hides Viewed, Comment,
Reply and the other writes. The result under a comment keeps its answer and its
change there, and a question stays as text, with no Apply, Reply, Discard, Retry or
answer form (`readOnlyCommentsOf` marks the comments `isReadOnly`, and
`CommentResult` draws it actionless; `DiffView/readOnlyResults.test.tsx`). The
section carries no Fix, Push, Rewrite or `PR #N` control; Write review opens from
the pull request's action ([diff-notes.md](diff-notes.md#write-review)).

## The file rail

`BranchPaneRoot` reads the frame's left slot through `useBranchRailSlot`
(`data-session-lead` of `SessionHeadFrame`, or the page's own `data-branch-lead`
outside a session frame) and hands it to `ChangesPage` (`BranchRailSlotContext`).

- The rail, a page `StudioRailLayout` (`surface` `changes-files`), is portaled there
  only while the page is on screen (`HeadSlotsGate` gives a hidden layer no slot),
  with a border on its right.
- Its first row sits on the session title line: Hide files and the compare menu
  ([What it compares with](#what-it-compares-with)).
- The size of the change, `6 files +53 −24`, is the first line over the code
  (`ChangeSize`), and it follows the compare menu. On the other tabs of the branch the
  Changes tab carries it.
- Under it `Changed | N left | All files` (`ModeControl`) and the button Find a file
  (`/`). `N left` counts the files you did not view, once on the page, and a click
  keeps only those. The find field opens on that button, and by itself from 13
  changed files (`useFileFind`). Rail and diff scroll on their own.
- It opens at 340px, resizes from 220 to 560 and remembers width and fold per
  surface ([studios.md](studios.md#page-rails)). Hide files folds it to the Show
  files strip; `F` or `/` reopen it. Under a 1060px frame (rail included) it folds
  without saving; `F`, `/` or Show files open it beside the diff, and a pick folds it
  again.
- The tree and the diff share one `useReviewState` (active file, open folders,
  notes, `Viewed`), the keys live in `useDiffKeys`, and
  `features/diff/lib/changeTree.ts` builds the rows. The rail lists rows in a window
  (`useRowWindow`, which moves its window once per 120px of scroll, never per scroll
  event).

## The tree

- Folders first, then files, alphabetical; the diff follows the same order. A chain
  of single-child folders is one row (`src/ledger/export`). Folder ids start with
  `dir:`, so a folder and a file of the same path never share a key.
- **A folder row**: a progress ring (empty, partial, or a check once every file is
  viewed; tooltip `3 of 5 viewed`), the path and its `+N −N`, open or closed.
- **A file row** (28 high, 8 per level with a 1px guide): the viewed toggle (a
  checkbox button, `Viewed: <name>`; an amber dot when the file changed after it was
  viewed; none on a merged or closed pull request), the name (a rename shows `from
<old path>`, a deletion is struck through), a comment count chip whose tooltip
  names the kinds (`2 notes, 1 on GitHub`), `+N −N` only at a rail of 280 or more,
  and the status mark. The count is amber when a comment waits for you and blue while
  an agent works on one (`commentToneOf`).
- `+N` and `−N` sit in two fixed right-aligned columns (`Delta`), green and red on every
  row, and a folder keeps the status slot empty, so counts line up.
- **The status mark** (`FileStatusMark`) is one icon in a 12px slot, in the tree, All
  files (which leaves out the pencil) and the file header: a green plus for a new file, a
  red minus for a deleted one, a purple arrow for a renamed one, a gray pencil for a
  changed one. Amber stays for what needs you and blue for what runs.
- **A long name** keeps its first six characters and its last six with the
  extension chain (`Statem…ceCard.test.tsx`, `cutFileName`); a shorter one keeps its
  first three (`ind…dule.css`). A name is cut in the middle, never at its start; a
  screen reader gets it whole. Rows have no tooltip: the full path is in the file
  header.
- **Keys.** Up and Down move the cursor, Home and End go to the ends, Right and Left
  open, close and climb; `Enter` jumps the diff and keeps focus in the tree; `Space`
  toggles viewed (or folds a folder); `Esc` returns to the diff (folding a rail
  opened on a narrow pane).

### Finding a file

- The find field (`/` opens and focuses it, `Esc` clears, then closes it) matches a
  subsequence of the path. It narrows the diff too, with `Showing n of N` and
  `Clear`.
- A search that hides everything leaves `No files match.` in both panes. With
  `N left` on and nothing left both say `You looked at every file.` with `Show all
changes`.
- Generated files (lockfiles, `dist`, `build`, `vendor`, minified and map files) sit
  in a closed `Generated` row at the bottom and at the end of the diff.

### A big change

From 61 changed files the list is sorted by what matters (`changeGroupsOf`): Code with
the most changed lines first, Tests, Same edit, Config and docs, Moved with nothing
edited, Generated. Only Code starts open.

- `Show folders` gives the folders back, and the choice is kept per person on this Mac
  (`useFilesOrder`).
- **Same edit** holds five files or more whose changed lines are equal, indent apart
  (`changeGroupsOf`). The diff draws it once, as one card with `Viewed, all 212`.
  `Show the 212 files` draws each of them.
- Files that only moved are one card with their old and new paths.
- A card is one stop (`diffStepsOf`): J, K, V, N and its tick act on all its files.
- A file of a card is drawn on its own when it has an open comment or you pick it in the
  list. When the groups appear while you read, the file in view stays where it is.

### Viewed marks, folds and scroll

- Viewed marks are stored per session, mount and view, so two repos keep their own
  (`useViewedMarks`). A mark holds the digest of what the file's part of the patch
  says (`fileContentsOf`), so an edit that keeps both counts makes it stale, and a
  rebase that leaves the change as it was does not. A binary file is told apart by
  the object names in its `index` line.
- The list never waits for the content. Until the patch is read a marked file is
  `checking`: folded, its box off, no `N left` yet. A mark made meanwhile is
  saved when the patch is there.
- Marking a file also keeps the version you saw: `worktree_save_viewed` writes it as
  a git object and the mark holds its name. Nothing is staged and no ref moves, so
  git may clean the object away after a while.
- A file that changed since opens on what is new only, `New since you looked, 12m
ago`, with `Show the whole change` and the count of the comments that stay in it
  (`useSinceViewed`). A thread, a find result or a line that is asked for opens the
  whole change. `Changed since you looked` with the whole change means the saved
  version is gone, was never kept, or the file is over 2 MB, a link or deleted.
- When the version on disk is no longer the one on screen at the moment of the mark
  (`seenBlobOf`), no version is kept: what you did not see is never called seen.
- When the list came and the patch failed (`patchError`), the list stays and a strip
  over the code says why, with Retry. A file then takes its content from its own
  body: once that is loaded it can be marked, and the mark holds after a Retry.
  Until then it is `unread`: open, its box off, never counted as viewed.
- A mark without a digest holds the counts only. It can't say what was read, so the file
  is not viewed.
- A mark merges one file into what is saved at that moment, and a `storage` event or
  a focus reads the map again, so two windows keep each other's marks.
- Folds are remembered per session and project in `localStorage`
  (`goodboy:diff-folds:v1:<session>:<mount>`, only your changes, at most 500
  entries, `useFoldState`).
- A tree click, `N`, `V` and a link from another page open the
  folders above their file; `J`/`K` walk every file in diff order, closed folders
  included, and leave the folds.
- Click a file and the diff scrolls to it. Scrolling the diff highlights the file in
  view but never opens a folder: the outermost closed folder holding it shows a
  small primary dot (`contains the file in view`). The tree scrolls only when the
  file in view changes, just enough to show it; a data refresh never moves it.
- A click, `J`/`K`, `N` and `V` call the diff's scroller directly
  (`registerScroller` on `DiffView`); `focusPath` is only for a link from another
  page such as `Open in Changes`.

## All files

`All files` swaps the list for `AllFilesTree` (`features/diff/components/ChangeTree`):
the worktree in the same tree, 28 high rows.

- A changed file shows counts and status, an unchanged one is muted with no counts,
  a deleted one is struck through, and a closed folder with changes shows its muted
  sum (`folderSumsOf`).
- Folders load when opened (`useExploreListing`), the switch lists only the root,
  and a deleted file or a diff-only folder comes from `allFilesListingOf`.
- A changed or deleted file scrolls to its diff. An unchanged file opens
  `FileReader` in place of the diff (`Unchanged against main`, the line count, `Open
in editor`, `Back to the changes`); a failed read says `Couldn't read this file`
  with Retry.
- The find field searches the loaded and changed files; `N left` and the keys count
  changed files only.
- The mode is kept per session and folder in `exploreChangedView`;
  `PLACE_ROWS.changesMode` opens it on `All files`. With no change, `No changes
against main` offers `All files`.

## Around the code

There is no toolbar and no Next button, the person scrolls. The end of the tab row
holds one control (`TabEnd`, a slot of `BranchPageHead`), and it stays while the
title goes away:

- **One or two columns** (`LayoutButton`), one icon button. Two columns need 640 of
  column content, otherwise the button is disabled and says so. Lines always wrap.

Over the code stand only facts: the branch's worktree setup offer as a slim row
(`WorktreeSetupOffer layout="row"`), a failed read of the commits and, when the page
shows only a part, `ScopeNote` (`Only what isn't committed`, `Only this commit:
<subject>`) with `Show everything`. The note stays when the rail is folded, so a
part is never read as the whole.

Scrolled down, the back button and the title leave and the tab row stays
(`useCondensedHead`, `CondensedHeadContext` of the session frame). At the top they
come back. A change shorter than about half a page keeps them.

### What it compares with

`DiffViewSelector` in the rail head opens a menu of three rows (`compareEntriesOf`) with
the lists under it (`compareListsOf`):

- `Everything against <base>` with its file count and `Not committed` with its own.
  The base is the mount's own, never a fixed `main`. Goodboy has no staging, so an old
  address with a staged or unstaged scope reads `Not committed`.
- `Copy as patch` copies what the page shows.
- With two branches or more in the session, the branches by repository. A pick opens
  Changes of that branch.
- One commit, by subject and age. A search field stands over all of it from ten
  commits.

With no change there is no rail, and the menu stands over the empty page.

### Commit and Restore

- `Commit N files` in the header opens `CommitPanel` over the code, never a dialog: the
  files with a tick, the message, the branch it goes to, `Cancel` and `Commit`. ⌘Enter
  commits, Esc closes.
- The message is written for you only when every ticked file came back with Restore
  (`commitMessageOf`). Else `Commit` waits for your words.
- The list follows the files. One that changed after you opened the panel comes in
  without a tick. When a file changed at the moment of the commit, nothing is committed
  and the list reads again.
- A hook that says no keeps the panel open with its output, `Retry` and `Fix with an
agent`. That agent fixes the files and never commits.
- `Restore from <base>` is in the menu of a file: it puts the version of the base back, or
  takes away a file the branch added. Undo in the toast brings the text back. A renamed
  file and one commit on screen have no Restore.
- While an agent writes in the folder none of them runs, and the page names who writes
  ([git.md](../architecture/git.md#what-a-person-writes-in-their-folder)).
- A merged or closed branch is read only: no Commit, no Restore, no Undo.

### Diff keys

`useDiffKeys` in `ChangesPage`, in tree order, never while typing in a field:

| Key      | Does                                                         |
| -------- | ------------------------------------------------------------ |
| `J`, `K` | next and previous file                                       |
| `V`      | mark the file viewed and go to the next one you did not view |
| `N`      | what waits for you, then the files left                      |
| `C`      | comment on the line, or on the lines you marked              |
| `F`      | focus the tree                                               |
| `/`      | `diff.focusFilter`: open the find field, and a folded rail   |
| ⌥⌘B      | fold and open the rail                                       |

`N` (`useNextStop`) goes first to a comment that waits for you, then to a file that
changed since you viewed it, then to the next file you did not view, and wraps
(`nextStopOf`). It marks the file in view as viewed when it leaves it, never a file with
a comment that waits. On a merged or closed branch it only moves.

The code of a file is one Tab stop (`LineGrid`). Up and Down move by line, Shift
marks lines on the same side, `C` or Enter opens the comment, Esc goes back to the
file's header. Line numbers are never Tab stops. A press inside the code never moves
the focus to a line: on a Mac a pressed button takes no focus, so the grid around it
does, and going to a line there would scroll the button away before the click
(`apps/desktop/e2e/flows/diffPress.spec.ts`). An arrow then goes to the line
you were on, or to the first.

## Loading

On the branch scope the tree and counts come first from one cheap call,
`worktree_diff_files`: `{ path, oldPath, status, additions, deletions, isBinary,
isUntracked }` from `git diff --numstat` and `--name-status` plus `ls-files
--others`, so an untracked file shows as new with its line count.

1. With that list the page is ready: the tree, the file headers and every count come
   from it and never change when a body arrives.
2. A body loads when its card scrolls into view (`worktree_diff_file` with a
   rename's old path, parsed in a worker through `parseDiffAsync`, or on the main
   thread without one). Until then a 96px `Loading diff` skeleton; a failed body says
   so with `Retry`; a binary file asks for nothing.
3. `useDiffBodies` owns the bodies: one that answers after the view or the branch
   changed is dropped, and a refresh keeps them while the list and visible bodies
   reload.
4. A list arriving after the full diff is dropped; an empty or failed list falls back
   to the full diff. The full diff still loads in the background for `patch` (Copy
   patch) but is never parsed when the list answered.

- The diff mounts files in batches of 20 as the browser idles and draws a body only
  near the viewport (`content-visibility`, `useRequestSeenBodies`). While it loads
  both columns show skeletons; the rail's rows are named Loading files for screen
  readers, with no word on screen.
- **The diff follows the disk.** `invokeCommand` raises `raiseWorktreeFilesChanged` after
  each command listed in `worktreeWritePathsOf`, and so does the end of a turn. A new
  command that writes a worktree joins that list, or its change shows late.
  `subscribeWorktreeFiles` adds a tick while the page is visible, which slows down with
  the time of the last read. The patch is applied only when its text differs, and
  `changedPathsOf` names the bodies to read again.
- A refresh keeps the tree and diff on screen (`isRefreshing` on `useSessionDiff`);
  skeletons show only on the first load and a scope change.
- The diff resets its batch, observer and place only when the list of paths changes,
  never on a new array of the same paths, so marking viewed or editing a note never
  shortens the page or drops an open composer.
- The Comments tab asks for a thread's file body before drawing the code around it.

### Big and folded cases

`shared/utils/windowRows.ts`: past 120 visible rows the tree draws only the rows
in view plus a margin (fixed 28px rows, 44px for a rename), so 512 files scroll
like 20. By folder, a change over 300 files starts with its deepest folders over
50 files closed (a parent of a big folder stays open), and again when a
different set of files arrives, not on a reload. The patch parse stays on the
main thread because a 512-file patch parses and becomes a tree in about 2ms
(`largeChange.test.ts` fails over 100ms).

### An empty scope

An empty scope drops the tree for one centred empty state on the page column
(`DiffEmptyState`): what is empty in plain words, the compare menu over it and, when
the other scope has files, one button to it
(`Show everything against main (6 files)`, `Show what isn't committed (2 files)`;
`alternate` on `useSessionDiff` counts them). Changes opens on the branch against
its base when the working tree is clean and the branch has commits ahead, unless a
scope was picked. The `brand-diff-large` scene is the 512-file case,
`brand-diff-many` the 40-file one, `brand-diff-empty` the clean branch and
`brand-diff-edits-only` the one that matches its base but has edits.

### A jump is instant

File bodies keep `content-visibility` with a height estimated from their rows
(`bodyEstimatePx`, see docs/traps.md "Diff file body height"), so for a few frames
the view measures the picked header and snaps it back to the top until heights
settle. While you read, `useScrollAnchor` keeps the file under you still when a body
above changes height, standing down during that snap; it lists the file cards once
per DOM change, not on each scroll. The picked file stays active until you scroll,
so `J` and `K` start from it.

## File cards

Files sit 16 apart on the 960 column (never the pane's width), each with a sticky
36px header and its code under it, with no frame around them:

- the fold chevron, the status mark, the path (folders faint, the name whole, cut
  from the left, with a fact card that names the old path of a rename), `+N −N`;
- `Viewed`, a checkbox with the word: checked folds the file, tooltip `Changed since
you viewed it` when stale. Unmarking reopens it from anywhere; generated and binary
  files start collapsed;
- one `⋯` from the `diffFile` kind: `Open in editor`, `Show whole file`, `Comment on
this file`, `Copy path`. A right click on the header lists the same. Open in editor
  goes to the first line of the file in view (`lineInViewOf`).

`Show whole file` opens a right drawer (`FileWholeDrawer`) with the full file and
the change marked, for the page's view (branch, not committed or commit). It is
always one column.
