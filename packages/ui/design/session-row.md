# Session rows

> **Read this when** you draw a session in the sidebar, the switcher, a hover
> card or a count, or you change when it counts as seen. **Not for** what each
> state means for the product (see
> [sessions.md](../../../docs/concepts/sessions.md)).

## Session row, hover card and switcher

A session row in Sessions is one line that ends in one `StatusMark` (the full
row is below). It has no second line, no `ToneBar`, no age and no cost.
`sessionNodeOf` picks the node (kind, tone, words, unread) from the stage and,
under needs you, from the winning reason, and every surface that says why a
session waits reads the same table, `ATTENTION_REASON_META` in
`features/session/session-stage.ts`: one mark, one tone and one sentence per
reason. A state has one glyph: `attentionMarkOf` turns a reason into its
`StatusMark`, and `sessionMarkOf` turns a session into its mark through it. The
Sessions row, the switcher row, the hover card, the Board card signal, the Now
chip rows, the palette's Needs you rows and the Guide legend all draw that
`StatusMark`, so a Lead that needs you is the same amber hand everywhere, and
the node's accessible label is the sentence.

Every row of that family reads its facts from `useSessionRowFacts` (summary,
node, mark, row title, task keys and plain title): a surface never repeats the
three calls, and a surface that prints a session name uses `sessionTitle`, so a
blank goal reads `Untitled session` on the rail, the switcher, the Now popover
and a toast. A workspace row reads `useWorkspaceRowFacts` (last seen through
`formatAdaptiveAge`, unread) and `NEW_WINDOW_TOOLTIP`. A suggestion card in the
transcript (`NudgeCard`) draws its actions with `Button` and its dismiss with
`IconButton`.

Red means broken, amber means you must answer, approve or act, green means ready
to merge, violet means done, cyan (`info`) means moving, and the quieter blue of
`unread` means new. A `WorkNode` in a tree draws the same meaning inside its
ring, typographic or 12px: `?`, `!`, the approval hand, the check and the
half-filled core of the queue.

The words and the tone of each reason live in that table and nowhere else. What
the marks mean:

- **`failed`, danger**: something broke. An agent, a run, the checks or a push.
- **`question`, warning**: you have to answer, a question or a comment.
- **`approval`, warning**: you have to allow something. A permission, a plan, a
  step that is ready, the Lead, a Slack reply, a browser tab.
- **`alert`, warning**: nothing is broken and you have to act. A run paused at
  its limit, changes requested, a comment whose fix failed.
- **`merging`**: a pull request in the merge queue. The mark turns in `primary`,
  the word and the dot take `warning`, the tone of a queue everywhere.
- **`approved`, success**: ready to merge.
- **the unread dot**: a new reply.

`pr-queued` is the one reason in the table that does not need you. It ranks
below the needs-you reasons and above `pr-approved`, and it excludes it: a pull
request in the merge queue is never also ready to merge, whatever its review
decision. The session stays in the review stage, so the Board card sits in In
review, the Sessions row, the switcher and the hover card draw the `merging`
mark and the words, and the Now chip and the palette's Needs you rows never list
it. With several mounts, a mount in review or approved speaks for the session
ahead of a mount in the queue, and failing checks speak ahead of both.

Two reasons are read from the predicate that already draws them elsewhere, so
the number is computed once: `auto-needs-you` from `autoTreeWordOf` or a stuck
child, and `slack-reply-waiting` from a pending Slack draft. Each reason opens
its page (`attentionPlace`). A reason the person put away with Not now (failed
checks, an approved pull request) leaves the counted set while the dismissed
fingerprint of its suggestion holds, and a reason that asks for input is never
deferred. A session waiting for you also carries `attentionSince`, the time its
winning reason became true when the store keeps one (a blocked turn, a question,
a failed turn, an unread reply, a Slack draft), and the Needs you order follows
it, falling back to the last edit.

Mark as unread stamps the latest finished agent unseen (`markAgentUnviewed`,
`lastViewedAt` cleared in the store and the database) and never the agent on
screen in the open session, which counts as seen; Mark as read and Mark all as
read stamp every unread agent (`markAllAgentsSeen`, `markSessionsRead`), and
`sessionHasUnread` is the one test for a row's dot. An unread reply is not a
mark: in a Sessions row it is the row's 6px dot alone in the mark box, unless
the session asks you, failed or runs, which outranks it (`sessionMarkOf`), and
the switcher and the hover card draw the same mark.

### The Board count

The Board item of the sidebar, the Needs you cards at the top of the Board's
Running lane (one card per counted session, `needsYouOf`) and the Needs you
group of the session order (`sessionOrderOf`) say how many sessions need you
with one function, `attentionCountOf` (read through `useWorkspaceAttention`),
over every session of the workspace and never the project filter. The Running
lane's own count adds those cards to its running sessions. A session counts when
its stage is needs you and one of its reasons is `warning` or `danger`; a
session waiting only on `unread-reply` or `pr-approved` is quiet and does not
count. On the places rail the Board item wears the count as a `CountBadge` dot
on its glyph (`railMarkOf`), in `warning`, or `danger` as soon as one counted
session has a danger reason (`agent-error`, `run-stopped`, `push-failed`,
`ci-failed`); with only quiet sessions it wears no mark. The tooltip and the
label keep the reasons ("3 need you: Checks failed, 1 question for you"). The
top bar has no count of its own: the Board badge is the one source of Needs you.
The Now pill holds what runs (`NowChip/index.test.tsx`). The next session that
needs you is the `session.nextNeedsYou` shortcut (`goToNextNeedsYou`).
`NeedsYouFeedback` is the inline status line in the top bar: it says "Nothing
needs you in <workspace>", "This is the only one" or "Opened <session>, outside
your project filter" for two seconds, never in a toast.

A state has one colour in the whole app: `WORK_STATE_TONE`
(`apps/desktop/src/shared/utils/workStateTone.ts`). Branch rows, the pull
request icon and word (`PULL_REQUEST_PRESENTATION`, `pullRequestStateToneOf`),
the lanes of the Board (`STAGE_TONE`) and the attention reasons above all read
it, and none keeps a table of its own. The colour sits on the icon and on the
word of the state, never on a box, a border or a side bar.
`stateToneMap.test.ts` walks every map and fails on a disagreement.

| state                                            | tone    | words                             |
| ------------------------------------------------ | ------- | --------------------------------- |
| draft                                            | draft   | Draft, gray                       |
| open, in review, approved, ready to merge        | success | Open, In review, Approved, green  |
| in merge queue                                   | warning | In merge queue, amber             |
| merged                                           | merged  | Merged, purple                    |
| closed, checks failed, failed                    | danger  | Closed, Checks failed, red        |
| running, checks running, rebasing                | info    | Running, Checks running, blue     |
| waits for you                                    | warning | Needs you, yellow                 |
| changes requested, conflicts, remote branch gone | warning | Changes requested, Conflicts      |
| no pull request, not pushed, nothing committed   | neutral | No pull request, Not pushed, gray |
| done agent or step                               | neutral | a muted check, never green        |

Open and approved are both green: the word and the check tell them apart. Lines
added are `success` and lines removed `danger` (`text-success`, `text-danger`).

The run step meter paints by state only: a done segment fills
`muted-foreground`, the running segment `primary` with a soft pulse, a step at a
ready gate or a question `warning`, a failed one `danger` and one not started
`border`. The role never colors a segment, it stays on the row icon, and green
never appears, so the bar cannot read as a passed test. A run of two steps or
fewer draws a tiny count (`1/2`, steps started over steps) instead of bars. The
children of a Running row hang from one 1px `border` lane with a quarter elbow
each; the shared `WorkNode` done node keeps its violet disc.

The other marks are the stage's own. Running is the turning ring, done is the
`merged` check (a session whose pull request closed unmerged keeps `closed`,
the faint slash), and in review, building and archived leave the box empty; the
words name the stage (never "Idle").

The reasons that wait for a person (a question, an approval, a limit) outrank
running: the stage is needs you and, while an agent works, the row keeps the
reason's mark, the Board card breathes as a running card, and the hover card
adds a line with what the agent is doing, such as "Running pnpm test in
payments-api". An agent error and a stopped run keep their place above running.
Failed checks, changes requested, a comment whose fix failed, approved and
unread rank below running, because an agent may be working on exactly that.

A sidebar session row (`PinnedSessionRow`, on `PinnedRow`) is a 32px
`SelectableRow`: the keys of its tasks in mono, the title in `text-ui` that
truncates, then the mark at the right end. In the sidebar the mark is calmer
(`columnMarkOf`): a row that needs you draws an amber dot and a running row a
blue one, while a red `failed` mark stays. Its hover wash and focus ring come
from `ROW_INTERACTIVE` through `SelectableRow`, never a copy.

The hover card is `bg-floating`, `floating-edge`, `shadow-lg`, 320px wide and
`p-3`, and its title row, state rows and facts line are the `FactCard` parts
(`FactCardHeader`, `FactCardState`, `FactCardFootnote`), so it and every fact
card share one anatomy and cannot drift; only its chips and actions are its own,
at `z-popover`, 8px to the right of its board card and aligned to its top, with
a `gap-3` between its blocks: the title in `text-heading`, the node with the
stage word and its reason in `text-meta` (under needs you, the winning reason's
words, then each other reason that holds on its own line behind a small tone
dot, so a red mark is always explained), the run progress, the chips (`Chip`
`xs`: the pull request in its presentation tone, linked tasks as the compact
task chip, projects with the folder glyph), a `text-meta` line of agents, spend
and age in `faint-foreground`. It holds facts only. It opens after a 500ms rest
or keyboard focus, swaps at once between cards, and enters with `popover-in`
once, never on a swap.

The switcher is the palette frame (`z-command-palette`, a scrim, the floating
surface) at `max-w-105`. Its rows are 36px `SelectableRow` options: node, title
and age. Its foot shows two gestures, `⌃Tab next` (the real control glyph from
`shortcutGlyphs('session.switcher')`) and `Release to open`; back and Esc still
work and live in the Keyboard shortcuts list. It stays hidden for the first
120ms of a hold, so a quick tap flips sessions without drawing it. With pins it
adds a `Pinned` eyebrow and listbox of up to eight sessions above `Recent
sessions`; the first `Tab` still selects the previous session wherever it sits.

## Row hover and focus

Every row that can be clicked reads as clickable in three ways at once: the
pointer turns to a hand, `bg-hover` washes it, and a keyboard focus draws the
focus ring. The three live in one string, `ROW_INTERACTIVE`
(`packages/ui/src/rowInteractive.ts`), and a row never copies it. `bg-hover` is
a `background-image` layer, so a waiting or unread row keeps its tint and shows
the wash on top of it. `SelectableRow` carries the whole string on its one
clickable element. `InteractiveRow` splits it, because its frame is not the
control: the frame takes `ROW_HOVER` so the wash stays while the pointer is over
an inner link or button, and the overlay button that opens the row takes the
ring. A row that opens nothing carries none of it, and no pseudo-element stands
in for the layer. The Files tree rows of a diff (`ChangeTree`) take the shared
string; a Board card washes whole through `boardCardShell` and its title button
shows the pointer. `row-interactive-is-shared.test.ts` holds the listed rows to
the shared string.

A tree indents by one step. `treeIndentPx({ depth })` (12px a level on an 8px
base) is the only source: the Changes tree and the All files tree set their row
padding with it, so a user moving between them sees the same indent. Arrow keys
in the Changes and Files trees are one pure function, `treeKeyMove` in
`shared/utils`: Down and Up move a row, Right opens a branch and then enters its
first child, Left closes an open branch and then goes to the parent, Enter and
Space act on the row, Home and End jump. Each tree maps its rows to that shape
and its result back to its own action. `hand-indent.test.ts` counts a `pl-5`,
`pl-7` or `pl-9` and an inline `paddingLeft` that does not come from
`treeIndentPx`.

## The rule of seen

An agent is seen when it is open and the window is in front: visible and
focused. Opening it (`selectAgent`) stamps it, and the agent it replaces, only
while the window is in front. Opening one in a window that is hidden or behind
another stamps nothing, so a reply that arrived meanwhile keeps its dot; the
stamp comes when the window returns, from one hook (`useViewedOnReturn`, on
focus and on becoming visible) that marks the open agent seen. While an agent
stays open and the window is in front, a child that finishes under it is seen
too (`useMarkAgentViewed`), as it is when the agent is opened. Hover stays a
second proof, as above. One test reads the window, `isWindowInFront` in
`shared/lib/`, and `store.viewed-stamping.test.ts` holds each case.
