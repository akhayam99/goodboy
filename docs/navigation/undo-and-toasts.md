# Undo and toasts

> **Read this when** an action must be undone, or it starts work or makes something that lives elsewhere and a toast should say so. **Not for** when a verb asks first, see [context-menus.md](context-menus.md#confirm-and-undo), or where toasts sit, see [right-drawer.md](right-drawer.md#toasts-and-floating-surfaces).

## Undo operations

- Reversible removals act at once. The app-wide Undo stack keeps up to 50 operations
  for the window, newest first.
- Each removal offers an Undo toast for 10 seconds; ⌘Z (`app.undo`) undoes the last
  operation outside a text field or terminal. Dismissing the toast keeps the operation,
  and a failed Undo stays retryable.
- Unlinking a task snapshots every placement of that task, every branch included. A move
  (`Move to`, Remove from this branch, Link a task to this branch) is one operation
  replacing the task's rows in one write, so branch to branch is one Undo, and it
  snapshots the session placement it may create.
- Undo compares the current placements with the expected result and restores the snapshot
  in one guarded transaction. A later re-link or changed row makes Undo do nothing and
  say why; other tasks and projects stay untouched. Stop tracking restores only the
  workspace task, never a session link.

## Follow toasts

An action that starts work, or creates something that lives elsewhere, offers Follow once
it returns.

- The toast is `info` (`success` means finished), its title past tense ("Run started"),
  its message only when it adds a fact. The action is `Follow`, or `Follow the run` when
  the target is not what the title names; it pushes, so Back returns, and opens the
  target's drawer when the target is one.
- Pending stays the control's `isBusy` pulse, never a spinner. A failure never becomes a
  Follow toast: it goes to the log (`reportError`) or stays beside the open form.
- **On screen means no toast**: when the target is the current place (and its named
  drawer the open one), with no studio and no overlay drawer covering it
  (`data-drawer-mode="overlay"` on the drawer `aside`; a push drawer does not count). The
  same holds for the rebase start, the composer's `$` picks and a plain Deny; a
  session-long ban is a line on the permission card.

### One toast per start

1. The caller passes a `startKey` (a run or agent id) to `useFollowToast`.
2. The key becomes the `dedupeKey` `follow:<startKey>`, so a repeat start folds into the
   first toast.

`dedupeKey` is one part of a toast's identity with its kind, title and message: an
identical repeat folds into the first with a count, and a different title under the same
key is a second toast. The title reaches assistive tech through the toast card, a polite
`status` region for every non-warning toast. Code that cannot call a hook builds the same
params: `planRunToast` for Run plan, which marks the agent. Starts that already land on
their page raise nothing.
