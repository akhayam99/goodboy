# Images and files a child gets

> **Read this when** you change which images or files an agent receives from
> the Lead chat, how one becomes done, the `attachments` field of a delegate
> spec, the report an agent gives about them, or the dock line that lists them.
> **Not for** how a message stores its files ([messages.md](messages.md#images-and-files)).

A child never gets the whole history of the chat. Each image of a user message
has one state, read from the tree, never from who looked at it.

## The three states

| State      | Meaning                                                          | A new child gets it                                       | Moves on                                                                            |
| ---------- | ---------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `open`     | New, or still needed                                             | Yes, the newest `AUTO_ATTACH_MAX` (6)                     | `planned` when the approved plan names it; `resolved` by an agent or the user       |
| `planned`  | The approved Lead plan names its id or file name                 | Only a step of that plan whose title or task names it     | Back to `open` when the plan no longer names it; `resolved` by an agent or the user |
| `resolved` | A writer finished and said it acted on it, or the user marked it | No. Only an explicit `"attachments"` in the delegate spec | `open` when the user reopens it                                                     |

An explicit list wins over the states: `"attachments":["<id or file name>"]` on a
child gives exactly those, a resolved one included. A name that matches nothing
gives nothing.

Exposure never moves an image. A run that failed, was stopped or refused, a
reading role (scout, planner, investigator, reviewer, tester), and an agent that
saw an image and did nothing leave it as it was.

## Who reads and writes the state

- Selection: `attachmentsForChildOf` (`packages/core/src/auto/attachmentStates.ts`),
  called by `childAttachmentsOf` (`store/runtime/auto/attachments/`) from
  `launchSnapshotFor` when an attempt starts, and from `childImagesOf` for an
  attempt with no snapshot. The candidates are the images of the accepted user
  rows of the tree's generation up to the delegation.
- Planned is derived, never stored: `readAttachmentLedger` finds the images the
  approved plan names (`attachmentsCitedIn`). A plan that is not approved, or that
  was dropped, names none.
- Resolved is stored in `auto_attachment_resolved` (m261), one row per tree and
  image, with who resolved it (`agent` or `user`). No row means open. Rows go with
  the tree.
- The report: a writer (implementer, CI fixer, docs, scribe) ends with
  `<<step-done id="..." addressed="a.png, b.png" not_relevant="c.png">>`
  (`ATTACHMENT_REPORT_RULE` in its brief, parsed by `parseChildClosing` into
  `ChildClosing.attachments`). Only `addressed`, with a completed outcome and an ok
  verdict, resolves (`attachmentsResolvedBy`, written by
  `resolveAddressedAttachments` right after the attempt settles). `not_relevant`
  and silence change nothing. A name matches an id, a file name or a path.
- The Lead: each delivery names the images of a new user message by id and file
  name (`attachments:` under the message), and lists the open and planned images
  that remain (`attachmentsOutlineOf`, the `attachments` delivery part). It never
  gets image bytes again: the Lead reads a message's images once, in the turn that
  delivers it, and a resolved image is never listed.
- The user: the dock line "N of M images still in play" opens a list with
  **Mark image done** and **Reopen image** (`AutoDockAttachments`,
  `setAttachmentResolved`). With no image in play the line reads Show images and still opens the list, so a done image can be reopened; with no image at all it is hidden. The Lead
  cannot mark an image done.

## Tests

`attachmentStates.test.ts` holds the selection and the report parsing;
`attachments.sqlite.test.ts` runs each transition (explicit pass, open only, a plan
step, resolved on addressed plus success, unchanged after a failed or stopped run,
a reading role, `not_relevant`, silence, reopen, reload);
`AutoDockAttachments/index.test.tsx` and `AutoChildBrief/index.test.tsx` hold the screen.
