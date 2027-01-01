# Activity, lanes and the history graph

> **Read this when** you draw the Activity feed, its lanes and folds, the
> history graph or the plan of a workflow. **Not for** one row of it (see
> [work-rows.md](work-rows.md)) or a session (see
> [session-row.md](session-row.md)).

## Activity and Needs you

The Activity page is one list, newest first: an entry for each thing asked, a
row for each fact.
[docs/concepts/activity.md](../../../docs/concepts/activity.md) owns what each
row says.

**Needs you** is a block on top of Activity, drawn only while it is not empty: a
card on `bg-subtle` with one inner `warning` `ToneBar`, a neutral eyebrow and
one row per owner, never one per child. The line is the only amber on the card:
no ring, no triangle, muted row icons. A row is an icon, one line of text (`#318
· 1 question · 2 fixes ready`, `Retry policy · 1 question`, `Rebase of
feat/export stopped ×2`) and a ghost `xs` **Open** that goes to whoever owns the
action: the first comment that waits on you (the question before the reviews,
the reviews before the failures), the exact question, the branch. A pull request
is one row however many fix runs it had. It never offers Push or Answer, because
the verb stays with its owner. The owners come from the same row states as the
rows themselves (`needsYouOwners`), so a question is counted once however many
rows could show it.

A fix run is one row, `Fix run · #318 · 9 comments`: the resolver agent's own
row, with the tally of its comments (`resolveWordCountText`, such as `2 fixes
ready · 1 failed`) as its state line, the model cell, and the time over the
cost. A fix run is one agent, and a follow-up or a retry is another turn of that
agent. The row opens the run's page, and the comments stay in the Comments tab,
one click away. The title and the tally count comments, never agents.

One waiting launch is marked once. The agent or run row keeps the amber question
node and "Needs you" and its one Answer, and everything around it stays quiet:
only a row whose `rowStateTone` is warning gets the soft warning wash. A
question asked inside a launch has no row of its own in Activity, and a question
without a launch has none until it is answered, when it becomes one muted row of
the Log. What waits on you is gathered in the **Needs you** block, not in a
chip: see [Activity and Needs
you](../design/rail-and-work.md#activity-and-needs-you).

## Rail vocabulary

A feed reads up, a recipe reads down. Activity is a feed: newest first at every
level, like a git graph, so a child sits above its parent and the clock never
rises going down. The workflow run page is a recipe: steps in the order they
run, top down. Both draw their structure with the same four ingredients.

| ingredient | value                                                                              | meaning                                     |
| ---------- | ---------------------------------------------------------------------------------- | ------------------------------------------- |
| spine      | 1px, `--color-border-soft`, solid, unbroken on every row, column 0                 | the session's own thread                    |
| lane       | 2px in the run's identity hue, one 16px column per run, a child lane one column in | a launch's members, each at its own time    |
| pattern    | solid or dashed                                                                    | solid happened, dashed has not happened yet |
| count row  | hollow 10px node on the lane, muted text on the label column, 24px high            | a finished branch, folded                   |

Content hugs its marker. The label of a row (ordinal, role glyph and title, a
fact row's words, a count row's summary) starts a fixed 10px after the right
edge of that row's own marker: label x is the marker column's x plus the marker
radius (10px, 5px for the count node) plus 10px. The rail space of a row ends
where its label starts, so depth 0, 1 and 2 indent by exactly one 16px column
each and no row has a wide empty gap between ball and text. The right-hand
columns (state, model cell, duration over cost) hang on the row's right edge and
stay aligned across rows; the time gutter is unchanged. A lane of another group
beside the marker that runs through a row and would touch the label (the next
column over for the 5px count node, two columns or more for a full node) pushes
that row's label to 10px past the lane, for every row kind. The run page keeps
its one global rail width. The step ordinal is left-aligned in a 16px slot.

A lane starts at its origin marker with a quarter curve out of the column of the
row above it in the hierarchy and climbs through its members. The origin row
(the Workflow row) sits at the run's start time, at the bottom of its members;
the steps stand above it, newest on top. The subagents of a step open upward
from the step's own marker: the child lane branches from that marker, never from
the lane beside it. The lane takes the run's identity hue ([one of
eight](identity.md#identity-palettes), never red or amber: status colour stays
on the markers), a child lane the same hue. A discarded run dims its lane.

Time rules. Rows are in one time order whatever their level: a launch that
started while a run was working sits at its own time between the steps and the
lane passes beside it. Day rules sit between any two rows of different days,
inside a run that crossed midnight too, and the lane runs through them. The
newest group gets its day label unless it is from today. A queued step has no
clock; it sits on the dashed stretch above the newest dated row, under NOW.
While a run is live its lane continues dashed from its newest dated member up
through the NOW row, so the line itself says the work is live; a finished lane
ends on its newest member.

Folding. A branch folds only when it is finished. A live branch (a run that is
not finished or asks you something, a step with a running, queued or failed
subagent, a launch still working) shows all its members and has no control to
fold it. A finished branch folds by default, whatever its size, into one count
row that sits on its lane exactly where its children would be, above the parent:
`6 steps · 1 question answered` over a run, `3 subagents` over a step, `2
outputs` over a launch. A tally follows the total only when not everything is
done (`3 subagents · 1 closed`). A click on the count row, or Right on it, opens
the branch; the count row stays as the top cap of the lane and a second click,
or Left, folds it again. There is no chevron and no chip at the right of a feed
row; the run tree's fold row is the one exception and ends in a chevron, down
while it is folded and up while it is open. Right and Left work on every
expandable row too: Right opens the branch the row carries, Left folds it, and
Left on a child folds the branch it hangs in and moves the focus to its count
row. A run that finishes while you watch it stays open until you fold it.

The lane is a control: a click on it opens the run page, with the tooltip `Open
workflow: <title>` and its shortcut, Shift+Enter on a focused row does the same
(`activity.openRun` in the shortcut registry), and the lane gets no hover tint.
A row click opens its own leaf: a step its chat, a run its page, a fix run its
page. A count row never navigates; it only folds and opens.

Never delete a rail element without the defect it fixes, and never add one the
grammar already says. The count row is the one mark of a folded group: a head
node with a stub would land on the lane and not on the step's marker. No elbow
rejoins a queued child lane into its parent lane, because the dash up to NOW
says it. The lane has no hover wash and no thicker hover stroke, because they
would light a whole run for a pointer that is only passing.

A node centres on its label's line and not on its row box, and every row
carries the same 20px node.

The direction of time is one rule: the feed is newest first at every level. A
run or an agent sits where its origin started and its members stand above it,
each at its own time, so a step number only ever falls down the list (8, 7, 6
above the run row; 8.4, 8.3 above step 8). Day rules sit between any two rows of
different days.

### A queued step is future, not hidden

It is a row of its own with its own dashed node, on the dashed stretch above the
newest dated row. A failed step or a parent you closed ends there; queued
children of a failed parent cannot start and draw as skipped when you closed the
parent. The row states come from each row's `RowState` (`rowStatesOf`), not from
a second status check.

Suggestions are not scheduled work, so they never draw a dash and never sit in
the activity feed. They live in the **Needs you** and **Next** cards of the
Overview, outside the log, as [next-steps.md](../../../docs/concepts/next-steps.md) describes.

A second rule covers what Activity shows: **a finished launch is one row and
one count row, opened one level**. Nothing inside a finished launch is a row
until you open its count row, and a state that needs you can never hide inside
a folded branch: a branch with something that needs you, or something still
working or failed, is not finished and stays open, and Needs you carries it.

## History graph

Rewrite history draws one branch on the same grammar: newer above older, solid
for what happened, dashed for what has not happened yet. Main is a straight
`idle` trunk with its head node and one dot per commit it gained (the subject on
hover); the branch leaves it with a quarter curve at the real fork point and
climbs in a `muted-foreground` lane, one node per commit. The graph shows the
local branch and updates after each successful edit. There is one full-width
column at every window size. The moved row shows an inline busy state while Git
works; controls ignore further edits until it finishes. Undo and Redo are icon
buttons with tooltips in the Commits header.

Each action has one colour, read only through `HISTORY_ACTION_CLASSES` in
`apps/desktop/src/features/history/historyActionClasses.ts`:

| action                      | git term | colour     | token                      |
| --------------------------- | -------- | ---------- | -------------------------- |
| Keep                        | pick     | green      | `--color-success`          |
| Fold in, keep its title     | fixup    | azure      | `--color-history-fixup`    |
| Combine, keep both messages | squash   | yellow     | `--color-history-squash`   |
| Move                        | reorder  | violet     | `--color-history-move`     |
| Rename                      | reword   | neutral    | `--color-muted-foreground` |
| Remove                      | drop     | red        | `--color-danger`           |
| Rebase on the base branch   | rebase   | trunk grey | `--color-idle`             |

A kept row gets a green node. Warnings keep `warning` and the triangle.
`token-contrast-floor.test.ts` holds the history tokens at 4.5:1 on every
surface and their own marks. Successful row updates settle with `useFlipList`;
reduced motion makes the update instant. Errors and stash consent stay inline
with actions next to their reason.

## The plan in the workflow builder

The builder draws the plan with the same grammar as the run, so a step looks the
same before and after it starts. Every row is future, so every node is `queued`
with its number and the lane is dashed in the run's identity colour. There is no
ordinal column: nothing in the form can turn into a check. Each row draws its
own lane segment over its own height, so an expanded row lengthens its segment
and needs no second lane engine. A recipe reads top down: step 1 is the first
row and **Add step** is the last node, under the last step, so the lane is a
dashed line that ends at that node. The first row is the origin, so the lane
starts at its node, and a drop zone above step 1 draws no lane. The run tree and
the activity timeline keep growing upward to NOW on purpose. The form sits on
the pane measure, the same column as the workflow detail, so the plan keeps its
width when the run starts. The meta columns are `WorkMeta` with no `@container`
above them, so the effort shows at every width, since choosing it is the point
of the form. The row's trailing column is `WORK_META_COLUMN.menu`, sized to the
reorder grip it holds. A row opens in place as one group (the rule in
`docs/styling.md`), and its model axes are the `RoutingPicker` body mounted
inline, not a copy of it. Once the workspace has enough measured steps and at
least one step in the plan has an estimate, each row's time column holds its
usual range and its cost column a cost range, in the same faint as the planned
routing, and the name row carries the plan's total in a muted chip. Nothing in
the form draws a percentage or an arc: nothing has run yet.

An orchestrated plan has no steps yet, so it draws the orchestrator as the
origin node, the guidance disclosure under it and three example rows below:
queued nodes, muted role pills and a bare bar for the title, never text or
routing, under a caption that says they are an example. They enter once, top to
bottom, staggered 120ms apart, with the `fade-in` transition keyframe and
`animation-fill-mode: backwards`. The entry confirms that the mode changed and
that the run grows one step at a time. It never loops, and reduced motion drops
it.
