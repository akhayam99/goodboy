# Two branches that change the same file

> **Read this when** you change the overlap read, the overlap card or the merge
> order it proposes. **Not for** merging a declared series in order, see
> [agent-verbs.md](agent-verbs.md#how-a-series-shows-and-merges).

Two sessions on one repo never write over each other: each has its own worktree.
They meet at the merge. The overlap read says it earlier. For every live mount
it lists the files the branch changed since its merge base with the base branch,
committed, edited or new. Two mounts of the same project that list the same file
overlap. The source is git on disk, never a table, and nothing is stored
(`overlap_read` in `overlap.rs`: `git diff --name-only --no-renames` against the
merge base, so a rename lists the old path and the new one, plus untracked
files, at most 2000 paths per mount). A mount with no base lists nothing; a git
read that fails fails the whole read, and the chip keeps the last good answer
while a warning offers Retry.

The read runs while a page shows a branch. The first one covers every project,
and so does one every five minutes. The ones between, every 30 seconds, cover
only the projects of the branches on screen (`mountIds` of `overlap_read`), and
`liveMounts` keeps the rows of the others. Four mounts are read side by side,
with three git processes each when `origin` has the base. The first read of a
page waits until all its branches are in, and a branch of a project that the
last read left out is read at once. The poll starts no read while one runs, so a
slow git never has two from it. Retry in the warning and `liveMounts.refresh`
start theirs at once, and the older answer is dropped.

The overlap card warns and proposes an order; it never blocks a merge. It exists
only when the mount shares a file with another mount. It opens from the state
word of the row, or from the Merge order row of the row menu. One function,
`overlapGroupOf`, takes the mount and every mount it shares a file with, one
step per branch, and orders them: fewer changed files first, on a tie the older
mount. Each step carries its reason (fewest files, fewer files, started earlier,
most files, started later) and the files it shares. The card reads it. The card
says how many branches change the same files, lists the merge order with this
branch marked, then the shared files once: the first three, cut in the middle
with the full path on hover, and Show N more in place. Its foot holds Message
the Implementers, which queues one message to the Implementer of every step that
has one, naming the order, with Undo while none has read it, and Open in
Changes, which opens this branch's files on the first shared file when the
session's worktree is known. The notes wait held in their queues for the ten
seconds of Undo, so a finishing turn delivers none; a note that can't be saved
or withdrawn stays held, and Retry sends the same notes to the same
Implementers. Inside a session every branch row of the Overview with an
overlapping mount opens it from its word (`BranchRow`). The Merge button of a
branch carries a caution only while another branch of the group is ready,
approved or queued (`overlapCautionOf`).
