# Work nodes and work rows

> **Read this when** you draw an agent, a step or a run in a list: its node, its state word, its time and cost. **Not for** the order and the lanes of the feed (see [rail-and-work.md](rail-and-work.md)) or a session (see [session-row.md](session-row.md)).

## Work nodes and row states

Every surface that draws a sequence of work (the activity feed, the workflow
run tree, the agents on a project, the transcript's status column) draws its
nodes with one primitive, `WorkNode` in `packages/ui/src/components/WorkTree/`.
It knows nothing about agents: the caller hands it a state, a mark, a label
and a `size` (`md`, 20px, the default; `sm`, 14px, for a transcript row's
icon column), and sits on the canvas so the lane never shows through it.

| node       | ring                                    | centre                    |
| ---------- | --------------------------------------- | ------------------------- |
| `queued`   | 1.5px dashed, `faint-foreground`        | local index, faint        |
| `ready`    | 1.5px dashed, `warning`                 | play triangle, warning    |
| `running`  | 2px `border-soft` track + `spin-border` | local index, or info dot  |
| `question` | 1.5px `warning`                         | `?`, warning              |
| `budget`   | 1.5px `warning`                         | `$`, warning              |
| `approval` | 1.5px `warning`                         | hand, warning             |
| `alert`    | 1.5px `warning`                         | `!`, warning              |
| `failed`   | 1.5px `danger`                          | `!`, danger               |
| `approved` | 1px over a solid `success-solid` disc   | check, `on-success`       |
| `merging`  | 1.5px `primary`                         | half-filled core, primary |
| `done`     | 1px `success` over a `success/18` fill  | check, success            |
| `closed`   | 1px `border`                            | check, muted              |
| `stopped`  | 1px `border`                            | small square, muted       |
| `skipped`  | 1px `border-soft`                       | dash, faint               |
| `marker`   | `ring-1` in the concept tone            | the concept glyph         |
| `mixed`    | arcs per state, 2px, 1.5px gap          | the state of the children |

`mixed` is the node of a group row (a batch of resolves, a folded run or chain):
the caller passes `parts` (a tone and a count each) and the ring is split into
arcs whose length is proportional to the count, one tone per state, in the order
given, with a 1.5px gap between arcs (none for a single part). The centre is a
dot: a ball shows a state and never a count, because a number in a ball reads as
a step number. It keeps the same 20px box as every other state.

`approval` is a pending permission request without a decision yet: a tool
call waiting on you, distinct from `question` (an open question waiting on
you) even though both use the warning tone. The transcript also gives a
turn's `blocked` state its own node this way instead of sharing `question`'s
glyph.

`failed` is the red `!` and means something broke. `alert` is the same sign in
`warning` for what you must act on while nothing is broken (changes requested, a
comment whose fix failed), so red stays rare. `approved` is a solid
`success-solid` disc with an `on-success` check, 12px at `md` and at `sm`: ready
to merge. `finished` is its twin in `merged-solid` violet: the same solid disc,
ring and 12px `on-merged` check, for a session that is done. `merging` is a pull
request waiting in the merge queue: a hollow `primary` ring around a core filled
on its right half, drawn to the node's own scale, so it reads as in progress and
never as a solid disc, a check or the dashed pending ring. Neither is `done`,
which is an outline with a tinted fill and a `success` check (a finished
workflow step). The glyph inside a node is never under 12px, so the `sm` node
(14px) keeps its ring. Any state can also take `isSpinning`, which draws the
running `spin-border` around the node's own ring and glyph in `spin-border-info`
(motion-gated): the reason holds the session while an agent still works.

A node can also take `progress`, measured active time over the usual time,
from 0 to 1 and clamped. A `running` node with progress draws a 2px `info` arc
from twelve o'clock over the `border-soft` track instead of `spin-border`, and
the `soft-pulse` head sits on the end of the arc. A `question` or `budget` node
keeps the arc frozen in `warning` over a `warning/35` track, with no motion.
A `failed` node never draws the arc. The arc steps with the panel's 5 second
clock and never animates between values: a ring that glides for nine minutes
decorates, it does not confirm. Without progress the node is the table above.

A node never carries a number. The step's full path (`4.2`) is the ordinal
column of the row, always visible, so the node only says the state: a row in a
sequence carries a dot until it has something to say, a fact row (plan,
artifact, event, issue, question) carries its concept glyph, and a state that
asks something or broke has its glyph, so colour never speaks alone.

A comparison of two versions (the wireframe Compare) marks each change with a
glyph and a word, never a colour: `+ Added`, `~ Changed`, `− Removed`,
`= Same`. On the pages, added nodes get a solid outline with `+`, changed nodes
a dashed outline with `~`, and removed nodes, on the older side, an outline
with `−`.

What a row is doing is computed once, as a `RowState` (phase, reason, ask), in
`apps/desktop/src/features/workTreeModel/rowState.ts`. Every surface reads that
value: the node comes from `rowStateNode`, the status in the row's state slot
from `statePresentationOf` (`workTreeModel/statePresentation.ts`), and the
single visible action from the ask. The state slot is a fixed 112px space (96px
under 790px) at the right of the label, right before the meta, so every row says
its state at the same x and the title takes the rest and truncates. Quiet final
states (Pushed, Accepted, Resolved, Reply only, Skipped, Closed) show as an icon
in their tone, with the word in the tooltip and for screen readers; states that
ask you or report trouble (Needs you, Failed, Step 3 ready) stay a word, in
their short form, with the full sentence in the tooltip. A new state is a row in
the `statePresentation` tables, never a branch in the component. When several
conditions hold, failed wins, then waiting (an answer, then the next click, then
the spend limit), then running, then queued, then done. The summarizer briefing
the next step and a chat turn in flight are the machine working: they read as
running, never as "Needs you". A run you stopped reads as `stopped`, an agent
you closed as `closed`: finished is not the same as succeeded.

A fix run is a plain agent row. Its state line is the tally of its comments, and
its row never opens or folds anything: the comments live in the Comments tab and
the Needs you block carries the run when one waits on you.

Subagents have no group row and no chip. A finished step or agent that has
subagents has a count row above it on its own lane: `3 subagents`, with a tally
only when not all of them are done (`3 subagents · 1 closed`), muted, on the
label column right where the first child would be. A step with one subagent has
the same row. The count row opens the children above the step, one column in,
numbered 8.4, 8.3 down to 8.1 over step 8, each with its own time and cost; the
step's time and cost already include them, counted once, and the children show
their own. The row's unread dot covers the hidden children and Needs you
carries the run once, also for a subagent that asks or has failed. A subagent
that is working, queued, failed or waiting on you keeps its branch open: a
branch folds only when everything in it is finished. The outputs of an agent
work the same way: the count row `3 outputs` opens a plan, a report, a
wireframe or a learning as rows above it, on a lane of their own. Children grow
with `Reveal` like a group's, closing runs it backwards, and the lane keeps its
column whether it is open or not. A folded chain or run shows its descendants
when it opens; the trees (the run page and a Brief) always show them.

A resolver takes its row state from the comment it fixes, not from the agent:
the `review` reason carries the state of the review and its word
(`RESOLVE_WORD_LABEL`, or the quiet sub-word of a finished comment such as
Pushed), with its tone and node. An agent that fixes several comments counts
them in comments, never as agents. A comment that needs you, has a ready fix or
failed sets the `reviewComment` ask, so Needs you carries it and the row itself
is not tinted.

## Quiet nodes

An activity log draws its nodes with `look="quiet"`; every other caller keeps
the ringed look of Work nodes and row states, the default. A log of finished
work reads as calm good news, and only what needs you stands out.
`WORK_NODE_QUIET` in `workNodeSpec.ts` is the table:

| node                                      | quiet drawing                                          |
| ----------------------------------------- | ------------------------------------------------------ |
| `done`                                    | a bare `success` check, no ring, no fill               |
| `closed`, `stopped`, `skipped`            | their centre alone, no ring                            |
| `question`, `budget`, `approval`, `alert` | a solid `warning-solid` disc, the sign in `on-warning` |
| `failed`                                  | a solid `danger-solid` disc, `!` in `on-danger`        |
| `queued`                                  | an 11px dashed `faint-foreground` ring, empty          |
| `marker`, neutral tone                    | the glyph on a `fill` pad, no ring                     |
| every other state                         | as in the ringed look                                  |

Needs you and Failed are the only solid nodes, so they outweigh a column of
checks. A solid disc never draws the frozen progress arc; the running ring keeps
its spin and its arc. The disc fills the `sm` node (14px) and is 16px in the
`md` one. The spine draws every node quiet, so the overview, the Activity page
and the run page take it at once.

## Activity row

`ActivityRow` and `ActivityMeta` in
`packages/ui/src/components/ActivityRow/` are the one row grammar of a log. A
surface keeps its own rail, order, folding and heights; the row draws what sits
right of the rail.

- `ActivityRow` lays out the marker, the ordinal (`4.2`), the role glyph, the
  task and the meta. `density="rail"` wraps the task to two lines with every
  slot on the first line (the Agents list); `density="feed"` keeps one line,
  centred in the height the surface gives it.
- `tone` is `quiet`, `live`, `attention`, `failed` or `pending`. Attention
  carries a warning `ToneBar`, failed a danger one, the rest none, and no row is
  ever filled. Pending mutes the task.
- `ActivityMeta` takes the columns a surface declares once (state, model,
  time, cost, in that order). In a feed every declared cell keeps its width,
  empty or not, so rows line up; in a rail an empty cell is dropped. A cost of
  zero or unknown shows nothing.

## Work meta

The right end of a work row is `WorkMeta` in
`packages/ui/src/components/WorkTree/`. Its columns have fixed widths from
`WORK_META_COLUMN`, so every row reads down the same columns and a cost of
`$12.40` never pushes the model of the row above out of line. A row says a
duration one way, minutes and seconds ("4m 40s"), running or done, and so does
every surface that reads `formatActiveTime`.

| column     | width | holds                                                                                                                                                 | in a narrow row                                |
| ---------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| time       | 80px  | measured time or estimate ("~3-7m left", "~6-9m", "4m 40s")                                                                                           | "left" goes under 640px, gone under 500px      |
| cost       | 48px  | what the row has spent, empty before anything is spent                                                                                                | under 620px it leaves the row                  |
| cost range | 72px  | an estimated cost range before a step starts (`isCostRange`)                                                                                          | under 620px it leaves the row                  |
| model      | 136px | `ModelBlock`: a 24px provider glyph cell, then model and version on line 1 (meta size), variant and effort on line 2 (chip size, faint), left aligned | lines hide under 640px, glyphs stay            |
| stack      | 72px  | Activity and Runs: duration on top (meta size, muted), cost under it (chip size, faint)                                                               | cost leaves under 620px, all of it under 500px |
| action     | 80px  | the one verb of the row (`ROW_ACTION_LABEL`, at most nine characters), right aligned; present only in a feed that has an actionable row               | never drops                                    |
| menu       | 24px  | the reorder grip of a workflow builder row                                                                                                            | never drops                                    |

The state slot of a work row (`WORK_ROW.stateSlot`) is not a column: it is
`min-w-28 max-w-64` (112 to 256px), so a long state such as "3 fixes ready · 1
failed" shows whole when the row has room, and the title is what truncates
first. Under 790px of row it narrows to 96px, under 320px it leaves.

A row inside a `WorkTimeProvider` always renders the time column, empty when
it has nothing to say, so the columns stay in line. The cost column follows
the same rule: `cost={null}` keeps an empty column, and leaving `cost` out
drops it, as the builder does for a plan with no measured estimate yet. A
run row takes the time column and the cost column like any other row.

The step rows of the activity timeline and of the run tree (Runs, the run page
and a Brief's Subagents) are one grammar: role icon, step title, model with
effort, then time over cost. Both draw it from the same pieces, so they cannot
drift: the role icon, `TimelineModelCell` and the stacked `TimelineRowMeta`
for the right side.
The role is an icon only, never a coloured role-name pill: the 18px glyph has
the role as its accessible name (`role="img"`) and in the card header. The
workflow builder keeps its role pill because the role is a field there.

The right side uses three columns, in this order after the state word: the model
block (`ModelBlock`, drawn by `TimelineModelCell`), the stacked time and cost
column (`TimelineRowMeta`) and, in a run tree, the action column. `ModelBlock`
is the same trick as the time and cost stack: a 24px glyph cell centred on the
row midline (14px icons, two providers overlap by 6px), then two 16px lines.
Line 1 is the model and version and sits on the baseline of the time, line 2 is
the variant and effort (`Thinking · High`, faint) and sits on the baseline of
the cost; it is left out when empty. The models are read from the turn spans of
the agent in run order. An agent that ran on two models shows the one it ended
on with "from Kimi K3" on line 2, and "3 models" from three. A run row shows the
model with most steps and "+ 2 models" under it. The card lists each model in
order. The name truncates before the title does, and under 640px the lines go
and the glyph cell stays. The title keeps a 160px floor (`WORK_ROW.label`) down
to a 640px row; under it the title truncates first, so a state word never pushes
the model and the stack past the edge the other rows end on. A live agent ends
on its current routing; an agent that has not started shows its planned model in
faint. Every row holds the model and the stack, empty when it has nothing to
say, so duration and cost line up down the feed. The action column of a run tree
is a fixed 80px, `justify-end`, drawn on every row as soon as one row has an
action, so the model and the stack end on the same edge in every row. The log
has no action column. Action labels are verbs from `ROW_ACTION_LABEL`
(`features/workTreeModel/rowActionLabels.ts`): Answer and Open plan. A label
never passes nine characters and the row title names the object. A row has no
menu slot.

The narrow rules are container queries, never window breakpoints, because the
same feed sits in a wide overview and in a split pane. The activity feed puts
the container on each row's content box (`WORK_ROW.container`, right of the time
gutter and the rail), so the widths above are the room the label and the meta
share, not the width of the panel. The label always gets what the meta leaves:
the role and run glyphs are the same 18px circle at every width, the model cell
keeps only its glyphs under 640px, and the state slot always reads the short
form ("Needs you", "Step 3 ready"), with the full sentence in its tooltip. A row
with no state word and no note draws no slot, so a finished row gives that room
to its title. The slot never shrinks. The title keeps about 45% of the row: the
meta gives way first, in this order, the cost leaves under 620px, the time under
500px. Only then does the title truncate, and the label keeps a 160px floor
(`WORK_ROW.label`) until the row is under 440px. Under 320px the row state goes
(the node and the action still say it). The cost stays in the time tooltip. A
folded run or chain keeps its title whole before its summary: the summary takes
the room left beside the title and truncates its tail first, then the title
truncates. A list under 440px also drops the time gutter; the day and Now labels
move beside the rail. Label segments keep their leading words and tokens whole
("Opened #612:") and only the last segment truncates. A row carries no hover
hint on its right; the open target and the keys are read by screen readers
(`aria-description`, `aria-keyshortcuts`). What leaves the row stays in the
routing tooltip, which always reads the whole route ("Claude · Opus 5.5 ·
High"). The builder and the plan parts draw the same block through
`RoutingModelBlock`, with no fill and no chip. Its words come from
`routingLabelParts`, the same function behind the model picker trigger, so a
row, the trigger, the queue and a header say a route the same way: the catalog
label is the model name (`GPT-5.6 Sol`), the Cursor modes and the effort are
details. Planned routing (a step that has not started) is faint; routing that
ran is muted. The detail is faint while the effort is only planned and takes the
row tone once the run reports the effort it was started with. When the run
picked something other than the plan, in model, provider or observed effort, the
whole cell is underlined dotted and its one tooltip names the plan ("Planned
Opus 5 High, routing picked Sonnet 5 Medium", "Planned High, ran Medium").
Nothing is struck through. The activity feed, the workflow run tree and the
Subagents tree of a Brief all end their rows with this meta, so a step and its
sub-agents read the same wherever they appear. Headers, cards, tables and the
queue use the inline `RoutingLabel`. `RoutingLabel` says the effort only when it
is not the default Medium ("Sonnet 5.5 · High", plain "Sonnet 5.5" at Medium),
unless the effort diverged from the plan; its tooltip always reads the whole
route. The picker trigger draws the provider mark in its brand color, reads
"Auto · Sonnet 5.5" while Auto resolves the route (`autoTrigger="resolved"`),
and says a verbosity only when it is not Normal ("Verbose", "Terse"), and a
pinned route as "· pinned" in gray.

## Request entries

One piece draws what was asked and what came of it, on the Agents side of a run and on the
Activity page: `WorkEntryRow` in `apps/desktop/src/features/session/components/`. It is one
grid of two cells, `28px` for the mark and the rest for the text, with a 1px line between the
marks. The head is one disclosure button: the request in `text-body text-strong`, two lines, and
the answer under it, muted, two lines. The results are quiet buttons in one row, the agents a
fold at its right end. Never put a second control inside the head.

A fold of agents (`RunFoldButton`) looks the same open and closed: up to three faces with the
ring of their state, the count, the chevron. Past three agents the faces are those that need
you, then those that went wrong, then those that run.

Agents under a request are 24px rings on one 36px line. A second line stands only while an
agent runs, waits or went wrong. The state sits on the ring and on its word, never on a fill or
a side bar.
