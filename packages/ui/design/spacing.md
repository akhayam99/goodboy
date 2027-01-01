# Spacing, edges and alignment

> **Read this when** you set a gap, a padding, a row height or a column edge, or
> text has to cut. **Not for** the frame and the width of a page (see
> [layout.md](layout.md)).

## Spacing scale

The base is `4px`, set in px and never in rem. Every utility comes out as
`calc(4px * n)`. So the smallest step on the scale (`0.5`, a 2px gap) is still
a whole pixel, and so is every step above it.

A rem base breaks that. The root font size is 15px, which turns the same scale
into a 3.75px grid and puts most boxes on a fractional pixel. You cannot see
it until something animates. An element with a running transition gets its own
compositing layer and is drawn on the device pixel grid. So a fractional box
snaps to whole pixels when the transition starts, and snaps back when it ends.
That shows up as a one pixel bounce on every icon in the column.

On top of the base sit six roles. Each has a name, and a name says the role to
whoever reads the diff.

| Role     | px  | Written as                               | Used for                                                                                   |
| -------- | --- | ---------------------------------------- | ------------------------------------------------------------------------------------------ |
| hairline | 2   | `gap-0.5`, raw                           | stacked rows that almost touch                                                             |
| inner    | 4   | `gap-1`, raw                             | an icon and its text inside one control                                                    |
| tight    | 8   | `gap-tight`                              | a label and its field or value, rows of one list, chips, a section heading and its content |
| default  | 16  | `gap-default`, `p-default`, `pb-default` | fields of a form, cards in a grid, related blocks, the padding of a card or a drawer       |
| section  | 32  | `gap-section`, `pb-section`              | between sections, a reading page head and its body                                         |
| inset    | 24  | `px-inset`, `pb-inset`, `py-inset`       | the side and the bottom of a page, the top and bottom of a dialog                          |

The names live in the `@theme` block of `apps/desktop/src/styles.css`
(`--spacing-tight`, `--spacing-default`, `--spacing-section`,
`--spacing-inset`), which is the one source. `SPACE_PX` in
`packages/ui/src/paneRhythm.ts` mirrors them for code that does arithmetic, and
`cn` knows them, so `cn('gap-2', 'gap-tight')` keeps one class.
`spacing-tokens.test.ts` compares the three.

### The spacing rules

Five rules cover every box on a page. Each one names the guard that fails the
build, or says there is none.

| Rule                                                                                                                                                                                                | Guard                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Space between blocks and inside a surface comes from three named steps: tight (8), default (16) and section (32). Write the name (`gap-tight`, `p-default`, `pb-section`), never the raw number.    | `raw-layout-spacing`, `spacing-tokens.test.ts`, `page-gap-values`                     |
| No `gap-3` (12px) and no in-between value: 12, 20, 24, 28, 40 and 48 are not steps between siblings. The 12 stays only as the lateral `px-3`, `pl-3` or `pr-3` of a control or a one-line row.      | `gap-off-scale`, `padding-off-scale`, `scale-rules.test.ts`                           |
| A heading sits tight (8) above the content it names, and section (32) below the previous section, so it belongs to what follows.                                                                    | no guard yet                                                                          |
| Spacing is checked on both axes. Gaps give the vertical rhythm; edges give the horizontal one: items in a column start on the same left edge, and blocks in a row share their top edge.             | `column-edges.test.ts` for the left edge, no guard yet for the top edge of a row      |
| The parent's `gap` owns the space between siblings. Padding is only the inner space of a surface (a card 16, a body row 8 to 12, a page head the 24 inset with 32 under the title), never a spacer. | `sibling-margin` for margins and `space-*`, no guard yet for padding used as a spacer |

The names of hairline (2) and inner (4) belong to the inside of one control, and
the inset (24) is where a page edge sits, so none of them is a step between
blocks. Two sections never sit 24 and 32 apart on one screen. The window's own
side margin follows the same names: the shell's right inset and the top bar's
side padding are both `tight`.

A spacing name is a gap or a padding, never a size: `size-tight` and `w-section`
fail.

The guards `gap-off-scale`, `padding-off-scale` and `raw-layout-spacing`
(`scripts/rules/spacing.mjs`) count what is off the scale, and their baselines
only fall. `page-gap-values.test.ts` fails a page folder with more than three
gap values between blocks. `scripts/spacing-codemod.mjs` renames the on scale
classes folder by folder: it is a dry run unless you pass `--write`.

### The grid and the row heights

Spacing sits on a 4px grid. A half step (`py-1.5`, `gap-2.5`, `px-3.5`) is out,
and `0.5` stays only for a hairline: `half-step-spacing` in
`forbidden-patterns.test.ts` allows none, and no baseline lists it.
`spacing-grid.test.ts` reads `paneRhythm.ts` and `workMetaSpec.ts` and fails on
a half step, or on a row height outside 24, 28, 32, 36, 40 and 48. A one-line
rail row is `navRail.row` (32px), a two-line one `navRail.rowTwo` (48px). A
property list is `PANE_RHYTHM.property`: an 88px label column and a value
column, the label and the value's first line both 28px so their centres match, a
wrapping value flowing below, groups 32px apart (`gap-section`).

## Column edges

A page lines up on both axes. The gaps give the vertical rhythm. The column
edges give the horizontal one: the head title, the section headings, the text of
a row, the content of a card and the right edge of the actions all sit on the
same x. `EDGE_PX` in `packages/ui/src/paneRhythm.ts` holds the numbers, measured
from the edge of the pane.

| Token                | px  | Who uses it                                                                                            |
| -------------------- | --- | ------------------------------------------------------------------------------------------------------ |
| `EDGE_PX.text`       | 24  | the x of the head title, the first tab label, a section heading and the text of a row (`px-inset`)     |
| `EDGE_PX.actionsEnd` | 24  | the right edge of the actions column of a head, a row or a card, from the right edge of the pane       |
| `EDGE_PX.rowBleed`   | 12  | how far a row hover fill reaches past the text x: the row padding (`px-3`), so the fill starts at x 12 |

The rule is one sentence: text starts on the page edge, and a hover fill or a tab
fill grows outward from it. A filled block (a notice, the question tile, a card)
starts on the same edge and holds its text inside its own padding.

`PageTabs` and `ListGrid` do this themselves, with `relative`, a negative `left`
and the width to match. A row outside a grid bleeds with an inset layer,
`before:absolute before:-inset-x-3`. Nothing bleeds with a margin, because
`sibling-margin` counts a negative margin like any other. The row height stays
28, 32 or 48, and every block still ends on the 8px grid. In the title row, icon
buttons sit 8px out so the glyph ends on the edge; a filled button at the end
stops on the edge itself.

`column-edges.test.ts` reads source for each folder that holds a `<PaneShell`.
It counts the side padding a page file sets that is not `px-inset`, and a
`px-3`, `pl-3` or `pr-3` on a `button`, `Button` or `IconButton`. Each count has
a baseline per folder that only falls.

## Alignment and truncation

### Truncation order is designed, not accidental

In the top bar, only the left column can shrink to nothing (`minmax(0,1fr)` in
the `AppTopBar` grid), and the right cluster never drops under its content width
(`minmax(max-content,1fr)`), so signals and controls keep their click areas. In
the rail, the label truncates and the count is `shrink-0`, so a long label loses
characters before a count disappears.

### The top bar's left edge belongs to the window

Its left zone starts at `--titlebar-inset`, which clears the macOS traffic
lights.

### Every dock panel starts with one head

`DockPanelHead` is 40px (`h-10 px-2 pt-2`): title or tab strip, at most two icon
actions, a menu, and Close last. The whole head is the drag handle with a grab
cursor and there is no grip icon. A panel opens `DrawerFrame` with `isDock`
instead of drawing its own head, and keeps its own tools as the first row of its
body. A name that may share a prefix with another (a worktree or branch) cuts in
the middle and keeps its last 12 characters (`MidTruncate`, `midTruncate`), with
the full name as its tooltip and accessible name.

**An inline trigger inside `AnchoredPopover` passes `anchorClassName="flex"`.**
The anchor is a block `div`, so an `inline-flex` trigger (a `Chip`, a pill) sits
on a line box as tall as the inherited body line height and lands on its
baseline, 1 to 2px under the center of a flex cell. A trigger that is already
`flex` is block level and needs nothing. Never correct the drift with
`translate-y`.

### A repeated row is read down a column, not across a line

Anything whose width follows its content breaks the column for every row under
it.

- A label chip in a repeated row has a fixed width (`Chip`'s `width` prop).
  `auto` is for one-off chips in a detail panel, never a column. A fixed-width
  wrapper around the chip does not count. It aligns what comes after the chip
  and leaves the chip ragged.
- The exception is a chip that leads a title (the role chip of an agent, the
  Workflow chip of a run): it is part of the label, so it hugs its word and
  the title follows it. The column a reader scans in those rows is the state
  slot and the meta on the right. Every such chip is `Chip`, a pill tinted in
  its role colour; `hand-made-chips.test.ts` counts hand-rolled pills per file
  and the count only goes down.
- A chip that works as a control next to buttons (the session overview's
  context, attention, linked-work and branch chips) is `Chip kind="reference"`.
  That gives the `h-6` control height, the focus ring, and a tone hover. A
  custom element that needs the same frame (a popover trigger with its own ref)
  takes `chipClasses`, never a local class string.
- In a right-aligned cluster, variable text comes first and glyphs last. What
  sits nearest the edge must be constant-width, or it wanders from row to row.
  In a left-aligned cluster the glyph comes first. The test is where the group
  is anchored, not what looks tidy in one row.
