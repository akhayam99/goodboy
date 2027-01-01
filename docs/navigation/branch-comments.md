# The Comments tab

> **Read this when** you change the Comments tab of the Branch page: what a
> comment or a note is, its word and group, the list, the open comment and its
> keys, the drawer of a fix run, what git says about a comment, or a count of
> comments. **Not for** how a fix starts, lands and is pushed, see
> [fix-runs.md](../concepts/fix-runs.md), a run started from comments, see
> [comment-runs.md](comment-runs.md), or threads drawn in the diff, see
> [diff-notes.md](diff-notes.md).

Comments is one flow: the list across the page, and the open comment in the
drawer beside it (kind `conversation`, side tier).

- The tab exists when a pull request exists or any comment does, a note or a
  thread, open or resolved.
- Everything it shows comes from one saved model and everything it sends goes
  through one publisher, so a restart finds the same rows in the same states and
  no second path pushes a reply or closes a thread.
- "Resolve" names the area in the code, never a button. "Review" is the former
  name of the tab.

## Notes and threads

A **note** is a comment on a line of the diff that stays in Goodboy: yours, or one
an agent reviewer left. A note never publishes on its own.

A `resolve_threads` row (`packages/db/src/queries/resolve-thread.ts`) is the saved
record of one review thread, issue comment or note. It keeps its state, its
verdict, its draft reply and the commits that answer it. Every open review thread
gets one as soon as Goodboy reads the pull request, and so does every open note.

- An agent reviewer's comments on a branch without a pull request are kept as
  notes, and stay notes when one arrives. Only `Post to GitHub` turns a note into a
  draft review comment and closes it.
- A note has no reply to write: `Apply fix` keeps the fix and closes the note.
  Reopening a closed note opens a new generation of the record, so the resolved
  history stays beside it.
- A note shows even while the host is still loading or failed.

## Reading the pull request

Goodboy reads every page of threads GitHub returns. If the read fails, the tab
shows the error from `gh` instead of an empty list.

The detail reads reviews, review requests and checks in three separate `gh pr
view` calls, so a field the access cannot read never hides the others. Each read
comes back `ok`, `denied` or `failed` (`checksRead`, `reviewsRead`,
`reviewRequestsRead`) with the first line of the error.

- `classifyGhFailure` decides `denied`. It mirrors the marker lists in
  `apps/desktop/src-tauri/src/github.rs`, and a parity test fails when they
  drift.
- When GitHub denies the checks rollup, the list and view calls ask again
  without it and the pull request carries `checksUnknown`. The Checks tab and
  the merge gates then say Checks unknown, never no checks.

## The word of a comment

Every comment shows one word, the same on every surface. One pure projection owns
it (`apps/desktop/src/features/resolve/commentProjection.ts`):
`RESOLVE_WORD_LABEL` holds the words, `RESOLVE_GROUP_OF_WORD` the group of each and
`RESOLVE_WORD_RANK` the order. The groups are **Needs you**, **Working**, **Done**
and **Left open on** the host. A comment nobody started reads **Open** and sits in
Needs you.

What the words do not say by themselves:

- **Fix ready** and **Answered** wait for you: a fix, or a reply with no change.
- **Applied** means accepted and not pushed. **Fixed** means the fix is on the
  branch and the reply is not sent. **Replied** means delivered and resolved on the
  host.
- **Left open** is a comment you skipped. It never blocks the push.
- **Done** also covers a thread that somebody else closed on the host.
- A finished turn with no result for a comment reads Failed with Retry, never a
  question.
- **Queued**, **Pushing**, **Stopped** and **Needs a run** replace the word while
  they hold.
- What git says, `Comment changed` and `Checks failed` are chips beside the word,
  never in place of it.

Needs you is the only warning tone, and Failed the danger one, except a stop by
you. `useHeldReviewGroups` keeps each comment in its group while the tab stays
open, so no row jumps under the pointer.

### Why a fix failed

The sentence (`failureSentence`) comes from `resolve_attempts.failure_cause`: the
fix didn't start, the provider stopped, every provider is over its limit, you
stopped it, the app closed while it worked, it conflicts with a fix you accepted,
the worktree is gone, or the fix couldn't be saved from its copy. A failed run also
shows the last command it ran with its result and a link to the transcript.

## The list

`ReviewToolbar` holds the source switch (`All`, `Notes`, `On GitHub`, only while
both kinds exist), `Open` and `Resolved` with their counts, and the fix run on the
same row: its count, its bulk buttons and the fixes that are ready. The verb that
fixes everything is the step of the Branch header
([branch-page.md](branch-page.md#the-one-step)), not a button of the list.

- A row: the author and age, `path:line`, the body's first line (`commentPreviewOf`
  drops heading hashes, HTML comments, severity badges, images and bot boilerplate)
  and a chip for a note only while sources mix.
- The work shows on the row. `commentWorkOf` says Fixing, or Queued with its place,
  and `CommentWorkLine` draws it with Stop and Open transcript. A result opens under
  the row in the one `CommentResult` block, with `Apply`, `Reply` and `Discard`.
- One full-width list at every width; the last row opened stays marked after the
  drawer closes.

## The open comment

`ReviewCommentDrawer` ([drawer-kinds.md](drawer-kinds.md#conversation)), from top to
bottom: the author row, the file and line, the code around the line (`hunkAround`,
linking to Changes), the thread, the proposed change as a file card, the properties
inline, and the actions at the end of the content through `FormActions`
(`CommentDrawerActions`), never a bar pinned to the page bottom. `⋯` in the header
holds the rarer verbs and shows only with two or more.

Accepting, replying, editing and Push live in Comments, never in a fix run drawer.

### Verbs and keys

`reviewBarPlanOf` picks the verbs for the word of the comment, the primary last on
the right, each with its single key (`review.*` in
`apps/desktop/src/shared/keyboard/registry.ts`). A verb that fails says why there,
and its button reads Retry.

- `Fix` (F) starts one fix at once, on the comment you are on, with no drawer first.
- `Apply fix` (A) marks the comment for the push and lands the commit on the local
  branch. It never talks to GitHub.
- `Edit` (E) reads `Answer` when the agent asked and `Redraft with the new comment`
  when the reviewer changed the comment.
- `Reply only` (R) drops the change and sends a reply.
- `Skip` (S), and `Undo` (U) until the push.
- Apply fix and Skip move to the next open comment. J and K, or the arrows, move;
  Escape closes the drawer on the row you were on.
- Edit, Answer and Reply share one text box: ⌘Enter sends, Esc cancels.
- A hover checkbox picks comments: X toggles, ⌘A picks every fixable one (it is not
  in the shortcut table, the system reserves it), Esc clears. The bar `N selected`
  opens the Fix comments drawer with them.

The actions are the `review` and `reviewComment` kinds of the action registry
(`features/actions/kinds/`), so the buttons, `⋯`, the right click and Search or run
list the same set.

## The resolver stays on its comment

A resolver exists for one comment, so its home is that comment, never Runs, and it
has no page. Its transcript is a drawer on the Comments tab, so the Branch page
stays on screen.

- The comment shows its agent in one line from the first paint: model, age, state
  word, and while it drafts the last thing it said.
- The transcript opens as a `transcript` drawer on its Branch's Comments tab, the
  list and thread staying put. Doors: the row while it works (**Open transcript**),
  the batch count's menu, `…` → Agent transcript on a thread,
  a fix run row in Activity (`Fix run · #318 · 9 comments`), a notification, the
  agent-started toast and Search or run.
- `fixRunTranscript({ sessionId, agentId, threadId })` builds the move (the Comments
  place with that thread, plus the drawer), on the thread the address named or the
  attempt's first. `canonicalLocation` rewrites every older address to it (an
  `agentPlace` for a resolver, the former `lens: 'review'` with the resolver and a
  `thread` target, `.../review/t/{thread}/agent`), on a move and on a restore, which
  reopens the drawer.

### The fix run drawer

The saved drawer width, like Ask, and two tabs under the title, a `SegmentedTabs`:
Fix and Transcript (`FixRunTranscriptDrawer` in `app/components`, handing
`AgentTranscriptDrawer` a `lead`; no `lead`, no tabs). Only the shown tab mounts.

- **Fix** is the run summary at full height (`FixRunSummary`), in this order:
  - one status line saying each shared fact once
    (`Working · 2m 48s · Opus 5.5 · High`, then
    `Done · 8m · 8 fix ready · Opus 5.5 · High`) and a question the run waits on;
  - Covers, the one filled section: the comments it covers, each with author,
    file, line and first sentence, a link that keeps the drawer open on it, and the
    comments fixed together, opened filtered in Comments (a state chip per row only
    while states differ, else in the status line);
  - after it ends, What it did (never while working) and its commits as
    `sha message` rows, both quiet labels, with a note when a rewrite folded one,
    nothing while working with none, `No commits yet` once ended without any
    (`fixRunCommitsViewOf`).

  Drawer and run banner count comments with `fixRunThreadIdsOf`.

- **Transcript** is one stream plus the field to write to the agent (never on Fix).
  The raw brief is one closed card (`BriefCard`, `FIX_RUN_COPY.briefCard`,
  `4 comments from #318`).
- The drawer reads **Steps** (tool rows only) while the agent's conversation is the
  page beside it; otherwise it holds the whole record, never repeating the page.
- **The tab follows the run** until picked (`useDrawerTabs`): Transcript while it
  works, Fix once `fixRunStatusOf` says ended or while a resolver question waits
  (`fixRunAskingOf`). A pick holds for that drawer instance; a new drawer starts
  unpicked. A dot marks the hidden tab: Transcript when its event count grew (`New
activity`), Fix in warning when waiting questions grew (`Question waiting`). Arrow
  keys move between tabs; no global shortcut. The scenes
  `resolve-transcript-drawer-multi` and `resolve-transcript-drawer-multi-done` show
  one run over four comments, working and finished. The question card also stays in its
  thread.

### Other agents and destinations

- Any other agent keeps its page, one conversation with no tabs (`AgentDetailPane`),
  its address naming only the agent (`agentPlace({ sessionId, agentId })`); its steps
  open beside it in the `transcript` drawer from a turn's summary line and **Open
  transcript** on a failure.
- The Needs you row for the pull request calls `openReview` with `{ kind: 'threads',
mountId, threadIds: [first comment that waits on you] }`. A `threads` destination
  needs no mount or pull request: Comments focuses the set's first thread, and the set
  stays in `reviewSelections[sessionId]`.
- `{ kind: 'notes', threadIds }` lands on the first note (`noteLandingPlace`): the
  Changes card, scrolled to it, without a pull request; its thread in Comments with
  one. No drawer opens.
- Back, or Up when Comments is below, returns to Comments with that comment focused; Up
  from a page reached otherwise opens Comments on it. No return pills: the Diff and a
  fix run transcript come back through Back.

## Git state of a comment

The tab reads git after a fetch when it opens and again before every push, and
keeps one state per thread in `resolve_threads.git_state`: `local`, `on_origin`,
`fixed_elsewhere`, `folded` or `missing`. The facts live in `sessionThreadGit`,
the per-thread computation in `store/slices/resolve/threadGitState.ts`, the git
side in `src-tauri/src/thread_git.rs`.

- **Already on origin**: the fix sha is already on `origin/<branch>`. It offers
  `Reply and resolve`, the header Push does not count it, and
  `preparePublication` pushes only the local threads.
- **Looks fixed**: no fix of ours, and a commit on origin that Goodboy did not
  make changed the commented line, or `git cherry` finds the fix under another
  sha. It shows the commit, its author and a few lines of its change, read in
  the thread's own worktree (`useOriginCommitDiff`, never the mount that takes
  the writes), or **Couldn't read this commit**. `Reply and resolve` posts
  "Handled in <sha> by @<author>", and `Fix anyway` returns to the normal flow.
  It is always a suggestion, never an automatic resolve.
- **Folded in** (`folded`): `computeThreadGitFacts` first asks
  `worktree_locate_fix`, and the same patch on HEAD under another sha folds the
  thread. It stays in the push with the remapped sha, and the push flow posts
  "Fixed in <old>, squashed into <new>" after the push lands. Only `on_origin`
  skips the push.
- **Fix went missing**: a fix sha on neither the branch nor origin, or a pushed
  sha origin lost. It has its own detail, and the `missing_commit` push blocker
  points to it.
- **You replied**: a reply you wrote by hand after the draft, whatever its text.
  `Resolve only` posts nothing, and `reconcileReplyOperation` recognises it too.

### Re-check

If git cannot answer, **Re-check** (`recheckThread`) spawns a read-only scout
(`sourceKind` `comment_recheck`, FixMode `recheck`) on the provider's cheapest
model. It ends with `<<comment-verdict threadId verdict sha evidence>>`
(`fixed-here`, `not-relevant`, `still-needed`), parsed by `extractCommentVerdict`
into `resolve_threads.verdict_json`.

The verdict offers one action (Reply and resolve, Close with this reply, Fix
again) and never acts alone. Where `canResolve` is false, as on Bitbucket, they
read `Reply` and `Post this reply`, with no `Resolve only`. `settleItemAnswered`
takes `allowIntegrated`, so a missing fix can be answered without undoing its
accepted decision.

## Comment changed

A comment turns to Comment changed only when the reviewer edits the original.
Every refresh compares the root comment's fingerprint with the one in
`resolve_threads.source_snapshot_json`, and a mismatch stores the new text, its
author and when Goodboy saw it.

- A plain write to the thread (a resolved flag, a phase, a stage) never marks
  it. The store moves the open item and its ready candidate to the new thread
  revision in the same transaction, as long as the reply, the commits, the
  question and the outcome are unchanged. A write that changes any of those
  leaves the item behind on purpose.
- Accept and Won't fix that miss on the revision reload the item. If the answer
  on screen is unchanged they retry once with the fresh revision; otherwise the
  buttons say "This answer changed since you opened it. Review it again."
- Opening a session moves any open item whose revision lags its thread, when its
  candidate is still ready and the thread is not working, asking or failed.
- `Keep the draft` adopts the new text as the baseline. `Redraft with the new
comment` moves the baseline when the agent starts.

GitHub's outdated flag (The line moved) and a new reply after the draft (New
reply from the author) are facts on the comment, not states, and never block
Accept.

## Which branch a comment belongs to

`threadMountIdOf` is the one owner of the mount a comment sits on, and
`commentBranchPlaceOf` turns it into the place of every door.

1. A note matches the mount of its project and branch.
2. A host thread matches the mount that carries its request
   (`reviewSourceEntriesOf`).
3. A project with a single mount is the last resort. With no owner the branch on
   screen stays.

## One function per number

- `commentStateCountsOf` counts threads: `open` is every thread not done or replied,
  one left open on the host included; `need you` the asking, proposed, failed and
  fixable ones.
- **The Comments tab count** is those two over every branch thread, notes included,
  read by `pullRequestThreadCountsOf`, which the list reads too; until the queue
  loads both show the unresolved host thread heads. Its open count is the switch's
  `Open` under `All`; under `Notes` or `On GitHub` the switch counts that source while
  the tab keeps every branch thread.
- **The pull request page** counts the `On GitHub` source (the list, the
  Activity line, the review apps;
  [branch-conversation.md](branch-conversation.md#the-conversation)).
- `commentsCountOf` counts the same open threads for the merge label and actions,
  a thread left open on the host unresolved too.
- **During a fix of two or more comments** the bar reads `Fixing · 2 of 3`
  (`fixRunCountOf`, the comment in work after those finished), and the Comments tab
  dot's tooltip `Fixing 2 of 3 comments` (`fixRunPhraseOf`).
- **The drawer position** `1 of 8 comments` is the length of the walked list: every
  branch thread, notes and threads left open on the host included.
