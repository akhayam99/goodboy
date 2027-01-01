# The card of a tool call that asks

> **Read this when** you change what a permission card draws, when **Allow**
> works, how a file change is shown, or you add a place that can allow. **Not
> for** what an answer grants and how it reaches the agent, see
> [permissions.md](../permissions.md#answering-an-ask).

## What the card shows

`CommandToAllow` draws the request on every card that can allow one: the docked
and the inline `PermissionRequestCard`, the Overview tile (`NeedsYouPermission`)
and the asks of the Lead for a package, a protected file or a branch
(`LeadGrant`). `useCommandReading` holds what was shown and says when an answer
can allow. `allow-shows-what-runs.test.ts` lists each place that allows, so a
new one can't skip it.

- The text is the one that runs (`requestToReadOf`): the command for Bash, the
  whole input for any other tool. Nothing is trimmed. Above it stand the folder
  and the branch (`runSpotOf`). Under it one line says that a Bash command runs
  in the background or with a timeout (`commandNoteOf`), and one in the warning
  colour that it runs outside the sandbox. A Bash call with a field nobody knows
  shows its whole input.
- `drawnLinesOf` cuts the text into lines as drawn, so one line of 1,200
  characters is long too. A wrapped line has a mark at its start.
- Up to 12 drawn lines show whole. A longer request shows its first 5 lines, how
  many are not shown and its last 4. No answer that allows is on the card then,
  **Always allow** and the menu included; **Deny** is. After **Show all** they
  come. Above 200 lines the text scrolls, and they come once its last line was
  in view. The scroller takes the focus then, so the keys can do it.
- **Show all** counts for one request and one text (`shownKey`). Another text in
  the same card starts again.
- Allow works 400 ms after this very request came in view, whole (`isSettling`).
  In view means it can be read: most of a short one, the end of one taller than
  the window (`useIsTextInView`). A request that waited folded, came next in its
  place or was scrolled away starts again, so a press meant for the one before
  allows nothing. A key held down never allows, and Enter allows only a request
  that was whole from the start, holds no marks and stays in the sandbox.
- Marked with their code: control characters, zero width and direction
  characters, blank signs, codes with no meaning, spaces other than the plain
  one, four combining marks or more in a row, and 24 plain spaces or more
  between two words (`commandPartsOf`). Allow is gray then. A tab is marked
  without a warning, and spaces that start or end a line are not marked. The
  text is always drawn left to right in the order it runs.
- Letters that look like other letters are **not** marked. Read the names in a
  command you don't expect.
- `turn-event.ts` keeps no input when an event is over 64 KB, only
  `TURN_EVENT_CUT_MARK`. `onceRefusalOf` and `allowWithRule` refuse such a
  request, and the card says that only a part was kept.
- By voice, `lead.allow` asks for its yes only when the request fits whole in
  the sentence or is whole and in view in that window (`isAskReadWhole`). It
  checks again after the yes. Otherwise it says to look at it.
- From a phone, an allow is refused when the phone's text isn't the text that
  runs (`phoneRequestOf`,
  [companion.md](../../companion.md#decisions-from-the-phone)).
- An allow has no Undo: the command may have run already.

## A change to a file

An `Edit`, `Write` or `MultiEdit` is drawn as its changed lines under the path
(`editChangesOf`), not as JSON. One of another shape shows its whole input.

- A change that Changes can take back shows up to 40 changed lines, then how
  many are not shown with **Show all**, and Allow is there without it. Over a
  text Git doesn't have as it is now, Allow waits until no changed line is
  hidden.
- Any other change follows the rule of a command, whole first. So does every
  change until the answer came, and one whose check failed.
- `worktree_change_facts` says which it is. Changes can't take back a file
  outside the folder of the run with links followed, one Git ignores, one of
  `.git`, of a submodule or of a repository inside the folder, and a `Write`
  over a text that Git doesn't have as it is now.
- It says so too of a file that acts by itself: the settings and hooks of the
  agents, git hooks and pipelines. The list is `acts_by_itself.rs`, on top of
  the files the trust of a repository counts. It holds for a hooks folder that
  is not there yet, for the file or folder such a path links to, and for a name
  the disk reads as one of them (`as_the_disk_reads`). Windows also drops a dot
  or a space at the end of a name and what follows a `:`, so there those are cut
  first. A script of `package.json` is ordinary code.
- A `Write` over a file shows the lines that go away. Where the text there can't
  be read, or may hold secrets, the card says that they aren't shown.
- Lines far from a change fold to how many stay the same. A screen reader hears
  "Added" or "Removed" before a line.

## Pressing an answer

`usePermissionAsk` is the one hook of the docked ask, the inline ask and the
Overview tile. The pressed button shows `isBusy` at once, the other actions are
disabled, and a second press while one is in flight is ignored (`isInFlight`).
The buttons that allow show disabled for their first 400 ms (`isAllowHeld`)
instead of dropping a press silently; **Deny** works at once. A refused answer
keeps the ask with one error (a `ReportedError` is not reported twice) and a
press works again. A landed answer collapses the ask to a line such as
`Allowed: gh api graphql -f query=…` (the command on one line, clipped, or the
file path). To a Lead child that is mid-turn the answer waits for the turn to
settle ([auto/children.md](../../auto/children.md#talking-to-a-child)).
