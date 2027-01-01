# Comments, threads and review in the diff

> **Read this when** you change how a comment reads in the diff, a note on a file or
> a line, unassigned notes, Write review, host threads under their line, unchanged
> context or the identifier popover. **Not for** the Comments tab, see
> [branch-comments.md](branch-comments.md), how a fix lands, see
> [fix-runs.md](../concepts/fix-runs.md), or the Changes layout and loading, see
> [branch-changes.md](branch-changes.md).

## A comment reads the same everywhere

A comment reads the same in the diff, the review pane and the page.

- `CommentBody` (`shared/components/CommentBody`) draws every body at
  `text-prose`, 14/22.
- The diff sets `font-sans` once on the container that holds its threads
  (`DiffFile`), so a thread and a composer inside a mono row never undo it. The
  `diff-font-sans` guard counts `font-sans` written under `features/diff` and only
  falls.

## A comment on a file

`Comment on this file` in the menu of the file header opens a box under the header.

- It always saves a comment of your own, without an anchor, with a pull request or
  without one.
- The comment sits under the file header, counts in the tree row, and lists in
  Review with the file path and no line.
- **Reaching the pull request is explicit.** `Post to GitHub` under the comment in
  Review turns it into a `pr_review_drafts` row with `line` 0 (no migration), sent
  with the next review as a GitHub `FILE` thread (pending review,
  `addPullRequestReviewThread` with `subjectType: FILE`, then submit) or a GitLab
  discussion with `position_type: file`.
- A file draft is stale, and skipped on submit, only when its file leaves the pull
  request.

## A comment on a line

Rows are a CSS grid with `role="grid"`, never a table.

1. Click a line number to comment; drag or shift-click to cover a range. The box
   and the comments sit under the last line of the range.
2. `Add comment` (⌘Enter) saves. `Fix now` saves, then starts the fix at once
   (`useFixNow`, over `startFixes`). When only the start fails, the comment stays
   with the reason and `Fix`.
3. Esc closes the box and keeps its text for that line until the page closes
   (`LineDraftsContext`); `Cancel` drops it. The box closes when the save is done, not
   before: a failed save keeps the box and the text with the reason under it
   (`NewCommentComposer`). A box closed during the save tells a failure in a notice.
4. The save stores the project and branch of the active mount
   (`diff_comments.project_id` and `branch`, m223).

### What a comment shows

A comment is one block on its line: who, when, the text, then what happens with it.
There is no kind chip, no colour bar and no `Open` word (`CommentThread`).

| State                | Under the text                                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Open                 | `Fix`, `Edit`, `Delete`                                                                                                                         |
| Waits for its turn   | `Goes next, after the fix that runs now`, `Take back`                                                                                           |
| Waits for a decision | `Goes next, after you decide on the fix before it`, `Show that fix`, `Take back`                                                                |
| At work              | the role, what it does now, the time, `Stop`; a press opens the transcript (`ThreadWorkLine`)                                                   |
| Question             | the question with its choices or a field                                                                                                        |
| Answered             | the answer, `Reply`, `Close comment`                                                                                                            |
| Fix ready            | the answer, the changed lines only (`ChangedLines`), `Apply`, `Reply`, `Discard`                                                                |
| Not applied          | the reason, the same lines, `Apply again`, `Reply`, `Discard`                                                                                   |
| Failed               | the reason, `Retry`, `Reply`, `Open transcript`                                                                                                 |
| Applied or closed    | one line with the first words of the comment and, while the fix can be taken back, `Undo` (`ThreadFold`); a press opens it when it has a result |

- `ChangedLines` shows the first 12 changed lines of the commented file, then `Show
all N lines`. Another file of the same fix is one row that opens in the side panel.
- **A comment that waits for you never folds away.** `waiting` on a thread names the
  reason (`fix`, `answer`, `question`, `failed`). Its file stays open even when it is
  marked viewed, the key N goes to it first, and a screen reader hears it once
  (`useAnnounceWaiting`).
- The line numbers of the commented lines have the fill of a selected line. No bar stands
  beside the code.
- An applied fix whose lines are not in a commit yet reads `Applied, not committed`. Undo
  goes away once the fix is committed with other work or pushed (`useFixLandings`), and a
  refusal says why on the line.
- On a focused comment A applies, F fixes or retries, R replies and U undoes
  (`useThreadKeys` presses the button on screen, so a key never does what no button
  offers).
- `Edit` rewrites the text through `updateDiffCommentBody`. `Delete` acts at once and
  offers Undo, which posts the same comment again.

### Unassigned notes

The Changes tab shows only the notes of its own branch. A note written before m223
is assigned to a branch only when a resolver run on a known mount used it; the rest
wait in `Unassigned notes` on the Session overview, each with `Move to` and
`Discard`.

- `Move to` names the branch when the session has one, and opens an inline row of
  branches (the active one first, one per project and branch, no dialog) when it
  has several. The move goes through `assignDiffComment(sessionId, noteId,
mountId)`.
- `Discard` goes through `discardDiffComments`: it deletes the rows at once and
  registers one `undoable` ("Note discarded" or "N notes discarded"), whose Undo
  and ⌘Z re-insert the same rows with the same ids (`restoreDiffComment`). A status
  `discarded` would need a migration because `diff_comments.status` is a CHECK
  list.
- With two or more notes the section header has `Discard all`.

## Comments and host threads in Changes

The diff draws both under their line with the same block (`CommentThread`).

- A host thread says where it lives after its age (`2h on GitHub`), shows its replies,
  and has `Reply` where the host can take one, `Resolve` where it can resolve, and
  `Open in Comments`.
- Bitbucket has no `Resolve` and takes no comment on a file.
- A comment on a line that is gone folds at the end of its file (`1 comment on lines
that are gone`), and one on a file that is gone at the end of the page. The fold says
  how many wait for you, and the key N or a door opens it (`OutdatedThreads`).
- Threads of every host show, not only GitHub's. `useDiffReviewThreads` reads those of the
  branch on screen and asks for them when they are not loaded. `placeThreads` splits them
  into line, file and outdated ones.
- A note's home is its line, and Comments lists every thread.
- **A door to a note lands on the note**: Changes at its card (the card scrolls
  into view and takes focus) when the branch has no pull request, its thread in
  Comments when it has one (`openReviewTarget` for a `notes` destination,
  `reviewRequest` for a compose request, `Open in Changes` from a thread).
- Opening the run transcript of a note keeps its drawer beside Changes.

## Write review

`Write review` is a child state of Changes, opened from the pull request's `Write
review` action: it swaps the tab body for the review form with line drafts. The
mode lives in the store per session and drops back when the page closes.

- It is the page of Changes (`FilesDiff`): the file list, `Viewed` and the same
  keys. Its marks are kept per request, apart from the ones of Changes, because it reads
  the diff of the host. There is no `All files`, and the box says `Add to review`.
- The form sits under the last file: the line comments with Edit and Delete visible
  at rest (Delete offers Undo), the verdict, the summary, and one primary that says
  the verdict (`Approve`, `Request changes`, `Submit comments`), ⌘↵ from the
  summary.
- The form's `⋯` at the end of the tab row holds Discard review, which confirms.
- `mountReviewOf` gives the request of the branch on screen, its pick
  (`mountSelectedPr`) before its canonical one, never a request of another branch. A
  branch without one gets the linked requests of its repository, and
  `ReviewTargetChooser` asks when there are several.
- `addReviewDraft` stamps the target on the draft and `publishPrReview` sends only the
  drafts stamped with its target, so a comment never lands on another request.
- The actions are the `writeReview` kind of the action registry.

## Unchanged context

Files can reveal unchanged context.

- Each hidden range offers the next 20 lines beside either hunk, or all of its
  lines. Small ranges use one action.
- The file's final range stays uncounted until its sides load.
- Expansion stays with the file while scrolling and resets on a diff refresh.
- A failed read keeps the existing lines and offers Retry; oversized files offer
  the editor.
- The per-file expand-all registration in `features/diff/components/DiffView` lets
  file actions reveal the whole file.

## Where a name is defined

A double click on a name in a diff line shows where it is defined and used; Alt
click does the same. This contract lives in
`features/diff/components/IdentifierPeek`.

### The popover

- It shows project constants, functions, methods and types. A word without a
  project definition reads "Not defined in this project" and lists no uses.
- It shows the symbol kind and the definition, use and change counts.
- Groups: Defined in first, then Changed on this branch with changed lines first
  and tagged, then Unchanged files with five references and Show more. A file
  appears under one group only: the file that holds the definition lists all its
  uses under Defined in, so Changed on this branch holds the other changed files.
- A long directory drops its leading segments behind a `…/` and keeps the segments
  next to the file whole, dimmed and joined to the filename with no gap. The file
  name is never truncated, the directory shrinks first, and the full path is the
  row's title.
- It says when it shows only the first 300.

### The drawer

Every result opens the right drawer (`identifier-peek`, in
`features/diff/components/IdentifierPeekDrawer`) and never moves the page: its
scroll and selection stay.

- The drawer lists the same files in the same three groups, one row per file with
  one row selected; a definition file the branch changed carries a Changed tag. The
  list scrolls and shows five to six rows.
- A file changed on this branch shows its whole-file diff scrolled to the match. An
  unchanged file shows its source around the match under its full path and a
  one-line note, with an info icon, that it has no changes here.
- Choosing another file swaps the view and keeps the drawer open. A failed search
  or diff load has a Retry in the drawer.
- The drawer is keyed by worktree and word, so a late answer for an old word is
  dropped.
- The commit view has no peek, because its lines are not the working tree's.
