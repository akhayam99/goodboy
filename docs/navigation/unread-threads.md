# Unread review threads

> **Read this when** you change the count of unread threads, the dots on the
> Comments tab, the `thread_reads` table, or how Goodboy knows your login on
> GitHub, GitLab or Bitbucket. **Not for** the words and groups of a comment, see
> [branch-comments.md](branch-comments.md).

What a person sees is in [features/review.md](../features/review.md#unread-threads).

## What counts

`unreadThreadsOf` is the one function. It joins the threads to the comments of the
selected source, and returns null while the reads or your identity are not loaded, so
"none" and "not known" differ. `useUnreadThreads` feeds the line of the Pull request
tab and the dots (`useThreadVisit`).

`ReviewFlowVisit` mounts the visit above the list and hands its snapshot down through
`ThreadVisitContext`, so the dots survive the Resolved switch and an empty list.
`useThreadVisit` takes `isVisible`, false while the page of an agent covers the tab:
then it takes no snapshot and writes nothing.

## The read record

`thread_reads` (m239) is keyed by session and host thread id, behind the
`store/slices/thread-reads` slice. The conversation of a pull request keeps one row of
its own there ([branch-conversation.md](branch-conversation.md#the-conversation)).

- `read_at` is the latest time of a comment by someone else among the shown ones, and
  the upsert keeps the `MAX`.
- Memory changes only after the write succeeds, and only inside an entry that a load
  created. A load merges with `max` per thread, so a late one never undoes a mark.

## Who you are on the host

Only the canonical login counts, never a display name. `viewerIdentityOf` reads it
from the connection that serves the selected source, and returns null when that one
has none, even if another connection has one:

- GitHub: the status of the workspace, and the default one only when the workspace has
  no token of its own;
- GitLab: `username` of the binding for that workspace, project and host;
- Bitbucket: `nickname` of the binding for that workspace and project.

`identityHealthOf` turns a missing name into the quiet line and the Reconnect action.
`refreshViewerIdentity` reads the name again when `loadIntegrations` runs or a key
check works.
