# Surfaces

> **Read this when** you change the report sheet, the pull request page or the workspace chat. **Not for** tokens and scales ([DESIGN-SYSTEM.md](../DESIGN-SYSTEM.md)) or intent and product judgment ([DESIGN.md](../../../DESIGN.md)).

## Report sheet

`ReportSheet` is the one shape for reporting a bug. It takes everything from
props and reads no store, so it also renders inside `ErrorBoundary` after the
app below it has crashed.

- **Variants**: `floating` is level 4 (`FLOATING_SURFACE`), placed by the host
  to the right of the rail's Report item (`side: 'right'`, `align: 'end'`, inside
  the window) with no overlay, or at the bottom centre when the icon is not on
  screen. `inline` drops the shadow onto `subtle`, for the crash and startup
  screens. The body scrolls in a `ScrollFade` between the head and the action
  row, so a short window never pushes the sheet off screen.
- **Head**: the bug glyph, a `text-heading` title, an optional type control (a
  `chip` Listbox) and an Esc `KbdPill` when the sheet can close.
- **Line**: one borderless `text-body` input that takes focus on mount, and
  can start selected. ⇥ from the line, or Add detail, opens an autogrowing
  `Textarea` under it. ⌘↵ anywhere in the sheet submits.
- **Match**: an open issue that matches the line sits in a `fill` row with
  Add mine there.
- **Attachments**: one `rounded-full` `fill` chip per part, `text-chip`,
  a 12px glyph and a × with a tooltip. A removed part stays as a dashed chip,
  struck through, that puts it back. The error chip carries the danger ring.
- **What gets sent**: a disclosure row (chevron, shield in success, the
  summary in `faint-foreground`) that opens the exact text in a `muted`
  `ScrollFade` of `text-code`, a copy button, and the line that says what never
  leaves.
- **Error**: a danger `Notice` (`inline`) at the end of the body, above the
  action row.
- **Action row**: `FormActions`, with the destination in `text-meta` on the
  left, Add detail while the detail is closed, and the
  primary button whose label names the destination, with its shortcut in an
  on-tone pill.

## Pull request page

The pull request in the Branch page is a document on the 960px column: the
header with its state chip and one grid that ends at the column's right edge,
with a reading column of at most 680px, a 32px gap and a 280px rail from an
880px page container (`@container` query, not the window). Below it the rail
sits above the reading column. The reading column holds, top to bottom, the
merge box, the description card and the Activity.

The description is a card (`border-soft`, `rounded-lg`): an author row (a 24px
picture, the name in `text-ui text-strong`, "opened" and the age, `Edit` at the
right), the body, a markdown editor with Write and Preview, `Save` and `Cancel`
at its end, and a fold at 320px behind `Show the full description`. The Activity
is one timeline on a 2px `border-soft` spine: each item a 24px picture (a square
glyph tile for a bot, a round tile with a glyph for a thing nobody did), "name
verb" in `text-ui` with the name in `text-strong`, the age at the right in
`tabular-nums`, and a quoted body in a card at `text-body`. Pushes by one person
in a row fold into one line (`pushed 5 commits in 2 pushes`), and every bot
folds into one row behind the Bots filter (`left 1 comment`). The filter is All,
People and Bots, with the pushes and the checks under All only. A row that opens
something takes `ROW_INTERACTIVE` and says what it opens (`Open comments`, `Open
checks`), a row that opens nothing has no hover.

The rail is four sections in one style: a `text-ui` muted label, 8px under it,
rows of 28px. Reviewers (a 20px picture, the name, the state in words at the right:
`Not yet reviewed`, `Asked for changes`, `Approved`), Checks (`6 of 7 passed` at the
label's right, a 4px segmented bar, at most three failing names), People (the
author, and each bot with `Bot · 1 comment`) and Linked issues (a state dot, the
number in mono, the title, cut with the full title in a tooltip). The state is the
chip in the line under the title, never a rail section. The check count of the rail
and of the merge box both come from `checksSummaryOf`, and the comment count of a
bot in the rail and in the timeline from `botCommentCountOf`. The rail sections, the
description card and the timeline take a view model and no host, so the other hosts
adopt them as they are.

Type on the page is three roles: `text-body` for running text and quoted bodies,
`text-ui` for labels and names, `text-meta` for ages, states
and notes. Mono (`text-code`) is for numbers of requests, branches and code only.
The title is the page's `h1` in the fixed 32px title row (`PaneTitleRow`): editing
swaps its content for an input of the same height, so the page never jumps.

The merge box sits at the head of the reading column: one `rounded-lg` `bg-subtle`
frame with a `border-soft` hairline, a verdict (a 32px `bg-fill` round glyph in the
verdict's tone, a `text-heading` sentence and one muted `text-meta` line that says
the next steps or what the header button will do), then one 36px row per thing that
holds the merge, worst tone first (danger, warning, info, neutral), each a tone
glyph, a `text-ui` title, a muted detail and the faint name of where it leads, and
last one quiet line that folds everything that passes and opens in place. A true
"No conflicts" is a passing line, never a row. The box never holds a button that
acts: the header keeps the page's one primary. Tones come from the branch state map
(conflicts `warning`, a failing check `danger`). Labels are not headings, so the
outline reads `h1`, then the `h2` of Activity.

**The capability rule.** The page never branches on the host. It reads the
`ReviewSourceCapabilities` of the active source: a control the host cannot do on
an object that exists is shown disabled with its reason in words (`Bitbucket has
no draft pull requests`, `Turned off in payments-api`, `Set by the project`), a
control for a concept the host does not have is left out. The merge confirm is
an inline panel with one `ChoiceCards` group (`ActionConfirm.choice`): the
option cards carry the effect sentence, draw no icon tile when they have no
icon, and a forbidden one is disabled with its reason. A card hugs its content:
a title line with an optional `badge` tag, then one muted `hint` line. States
follow the five of Empty states: no pull request is the branch page (the branch
as the title, its pushed state and distance as the line under it, the create
form with the Commits and Changes summary cards under it), the activity loads as
a `SkeletonRow`, a failed read is an inline danger `Notice` with Retry.

## Workspace chat

The chat page (`ChatStudio`) is a studio on `StudioRailLayout` with
`placement="page"`: the chat list is the rail, one conversation is the detail
beside it, and "Start work from chat" opens the `DrawerColumn` drawer, never a
dialog.

- **List rows** are `InteractiveRow`s with the title, the last answer as a
  snippet and the time. Groups are Pinned, Today, This week and Idle. An idle
  row keeps its shape and only drops a text step. The verbs of a chat are in the
  menu of its row.
- **The conversation** sits on the centred 720px measure, like an agent
  conversation: the header, the thread and the composer share one left and one
  right edge. The question is a bubble, the answer is `Markdown` in `text-prose`
  with no bubble. Under it, in order: the files it read (a quiet disclosure),
  then one 28px row with **Start work from chat**, who wrote the answer and the
  copy button. A streaming answer with no text yet says what it reads, never
  with a spinner.
- **The header** holds the title, which renames in place, New chat and the menu.
  From two linked sessions on, a chip says how many there are, with the state of
  the most urgent one.
- **The composer** is the only pinned row.
