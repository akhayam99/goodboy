# Controls

> **Read this when** you build or change a button, a chip, a field, a switch, a question or decision card, or you print a key. **Not for** where a button goes (see [actions.md](actions.md)) or a list of choices (see [menus.md](menus.md)).

## Primitives

The register taxonomy, and the rule that all registers share one family, live in
[DESIGN.md](../../../DESIGN.md). The barrel file is the list of primitives.
`src/index.ts` cannot go stale, and an export nobody reads is deleted with its
test and its doc line (`ui-exports-have-consumers.test.ts`). If a register needs
a shape the family does not have, add it to the family. A register never keeps a
private one.

## Control scale

One ladder of control heights runs through every register: **24** (`xs`),
**28** (`sm`, the default), **32** (`md`). Nothing else is a control height.

- **`Button`**: `xs` 24 (icon 12, gap 4), `sm` 28 (icon 12, gap 8), `md` 32
  (icon 14, gap 8). Variants `primary`, `secondary`, `ghost`, `quiet` (a ghost
  with muted text), `danger`, `ghost-danger`, and `word` for `SentenceWord`.
  Solid `danger` is the confirm button of `InlineConfirm` only: no other first
  click is solid red. Disabled is the `fill` background with the
  `disabled-foreground` label, never `opacity-50`. `Chip`, `Switch`,
  `CardAction`, `SegmentedTabs`, `ChoiceCards`, `Listbox` rows and `IconButton`
  share the `DISABLED` string (`disabled-foreground` label, not-allowed cursor).
  `Skeleton` fills with the `skeleton` token.
- **`IconButton`**: `xs` 24, `sm` 28, `md` 32 squares, `rounded-full`, glyph 12,
  14, 14. Ghost by default. A border only for `variant="outline"`. A smaller
  glyph sits inside the 24 target. Every icon-only control keeps its tooltip.
- **`Chip`**: `kind="state"` pill 20 (11/16), `reference` badge 24 (12/16,
  clickable), `id` 4px mono badge 20. The kind is the meaning and the only
  geometry prop: a chip names a `kind`, never a size or a shape, and none named
  is a `state` pill. `StateBadge` is `Chip kind="state"`. A routing chip
  (effort, reply length, mode) is neutral and selected by fill. A span chip
  takes `onRemove` and `removeLabel` and ends in a 16 px **×** button
  (`ChipRemoveButton`); a button chip takes neither.
- **`Meter`**: `xs` 4 track, `sm` 6 track; the fill is a tone, default
  `primary`. A bar that draws a number. It is `role="meter"` with a required
  label, a value and a max, so the caption never carries the only reading. The
  track is `METER_TRACK`, which a stacked bar shares. A hand-made track beside a
  styled width is counted by `hand-made-meters.test.ts`.
- **`StatusDot`**: `sm` 6, `md` 8; the fill is a tone. A small round status
  mark. A hand-made round span with a status fill is counted by
  `hand-made-dots.test.ts`; a labelled dot takes `ariaLabel` and gets its role
  and name.
- **`SegmentedTabs`**: `xs` frame 28 (inside a title row that also holds
  actions), `sm` frame 32 (page-level tabs on their own row). The tab keeps one
  weight selected or not; selection is a fill. A group of two to four choices is
  `SegmentedTabs`; a group of cards with a description is `ChoiceCards`.
- **`Input`, `Textarea`, `Listbox` field**: `sm` 28 (default), `md` 32. 13px
  `text-ui` text, `rounded-md`. `SearchField` (28, a capsule, search icon, clear
  button, `ariaLabel` required) is the one search input, with one focus ring on
  its container and none on the inner input; it takes a `hint` for a registered
  shortcut.
- **`Checkbox`**: 16 box, 4px radius, inside a 24 hit area. A disabled box takes
  the quiet fill only while unchecked; a checked one keeps the primary fill so
  its tick reads in both themes. `look="round"` is an 18 circle that fills with
  success: it ticks a thing off a list, and never picks a row.
- **`Switch`**: 16 by 28 track inside a 24 target. The label names the setting
  and never says On or Off: the setting goes in `ariaLabel`. The thumb moves on
  `translate` (`switch-thumb`), stretches while pressed and settles on
  `--ease-settle`.

Every button, every icon button, menu triggers, the search field, quiet select
triggers, the find bar, the selection bar, reference chips, the segmented track
and its segments, the page tabs and the top bar search are capsules
(`rounded-full`). A button that draws its own radius (a tile, a card) keeps it.
Every text token stays at 4.5:1 on the floating material over every surface it
can cover. With reduced transparency, reduced motion or forced colors, and on a
system with no native material, the frame is opaque chrome and a floating layer
is an opaque fill with no blur.

### Disabled

**Disabled is one string.** `DISABLED` from `@goodboy/ui` (the
`disabled-foreground` label and a not-allowed cursor) styles a disabled
control. Opacity steps are not a disabled state: `disabled-opacity.test.ts`
holds a baseline that only falls.

### Flush buttons

A text button that stands on the edge of a column takes
`isFlush`: its words, face or chevron keep the edge at rest, and one shape 8px
past them on each side draws the hover, the focus ring and the busy ring. Never
write `px-0` on a button that has a hover shape. Two flush buttons on one line
sit 16px apart, so their shapes never meet.

### Controls in a bar, a card and a rail

A bar has one control height. Every control in the top bar is 28 and round: it
takes `TOP_BAR_CONTROL` (`h-7`, square `size-7`, `rounded-full`) and
`FOCUS_RING` (`topBarControls.test.ts`). The bar itself is `h-10`. What sits in
it is in [docs/navigation/shell.md](../../../docs/navigation/shell.md): what
happens now, movement, search, and never a place, a tool or money.

Rail and tree-row buttons are 24.

A task chip reserves a 16px trailing slot that shows the unlink on hover, so
the button never covers the last character of the label.

A selected card is a fill plus a check: never a ring, a border and a wash
together.
A `ChoiceCards` option may carry `facts` (label and text pairs, the New
session page's Example line). While nothing is picked the cards are explained:
each card has a soft border and draws its facts under the hint. Once one is
picked every card folds back to the one-line card, so the form under it has
the room. A focus ring appears on keyboard focus (`focus-visible`) only.

Icons, type, rows and gaps take their own scales
([DESIGN-SYSTEM.md](../DESIGN-SYSTEM.md)). A file never keeps its own alias of a
step (`const KIND_ICON_SIZE = 10`): `scale-rules.test.ts` counts it.
`control-heights.test.ts`, `kbd-overrides.test.ts`,
`hand-rolled-radio-groups.test.ts`, `switch-labels-name-the-setting.test.ts` and
`row-heights-on-the-scale.test.ts` hold the line, and the scenes
`design-scale-ladders` and `design-controls-scale` draw every step.

## Decisions

A card in a chat means that the person is needed, and nothing else is a card.
`DecisionCard` draws it: who asks, the question, what it means, the body and the
answers. It is a `group` named by its question, it takes focus only from code,
and a failure is an alert inside it. `ChoiceRows` are its numbered answers, a
`radiogroup` where a click, an arrow or a number marks a row and never sends it;
`ChoiceRow` is one row, shared with the voice chat, where a click answers at
once. `FoldLine` is what is over: a glyph, one sentence, an optional action
beside it and an optional body behind a chevron, indented to the text unless
`isBodyFlush` (a body with marks of its own, such as the rows of a group).
`look="row"` is the narrow glyph slot inside another row. A marked number is
`Kbd` with `isMarked`.

The desktop composes them in `features/decisions` (`DecisionAsk`,
`DecisionLine`), with the key rules of the box
([docs/auto/chat.md](../../../docs/auto/chat.md#decisions)).

## Setting chip

`SettingChip` is the one setting of a header line: a faint label and a
`text-meta` value at level 5, no border and no chevron at rest. Hover and
keyboard focus draw the 1px border and the chevron, and an open popover keeps
both. The line sits under the title, the model in the same line. In the
status line of a run or an agent page the same setting is a fact instead: the
`fact` Button variant, a muted word with a dotted underline, the hover fill on
point and while its menu is open, no label and no border, a faint `·` before
it ("Stops after the plan · Ask first · Limit $10.00"). `SettingLookContext`
picks the look, so one setting component serves both; its tooltip says what the
word changes.
A page uses the five levels: its title is level 1 (or `text-heading` in a list
surface), its sections are level 2, its prose is level 3, its names are level
4 (`text-ui`) and its second lines, times, counts and costs are level 5. Weight
is 400, 500 or 600 and comes with the role, never a `font-*` utility. Colour
follows the three grays of the text hierarchy. A branch or a path in such a
surface is `text-ui font-mono`, listed in `scale-rules.mono-code.json` like
any other code. `levels.test.ts` reads the five sizes from `styles.css` and
fails when a file that renders `ListGrid` reaches for `text-display`,
`text-body` or `text-meta`. Scene `u31-text-levels` shows the five levels
on a title, a list with times, counts and costs, a chip and a meta line.

## Question card

An open question is a decision to take, not a message to write, so it has one
card (`PlainQuestion`, in `features/context/components/QuestionsTab`) on Home, on
the Overview, in a chat and beside a plan.

- **Top line.** The question mark, who asks, since when, and "The work waits for
  this." when it blocks.
- **Question.** The first line is the title (`text-title`, `text-prose` when it is
  long), the rest is context in `text-body`.
- **Answers.** Short ones are buttons in a row, the recommended one `primary`.
  Long ones are numbered rows (`AnswerRow`), with "Recommended" after the words. One
  press sends. When more than one can be picked, rows tick and **Answer** sends.
- **Own words** go in one field under the answers (`OwnAnswer`), with **Send** once
  there is text.
- **Under it** stand the quiet actions: **Let an agent decide**, **Send as message**
  and **Dismiss question** (`QuestionOffers`).
- **Answered.** The card folds to one line with the answer and what happens to it
  (`AnsweredLine`).

## Key hints

`Kbd` in `packages/ui/src/components/Kbd.tsx` draws every key hint, in one of
two looks.

- **`inline`** is the default. A chord inside a control ("Ask ⌘L", "Search
  ⌘K") is bare `font-sans text-meta text-faint-foreground`: no border, no fill,
  no fixed height. It sits 4px after the label, which is the control's own
  `gap-1`, never a margin on the hint. It is `aria-hidden` when the control
  already says the shortcut in its tooltip, its `aria-label` or
  `aria-keyshortcuts`.
- **`cap`** is the boxed 20px `rounded-sm` mono cap. A single key inside a
  button (Accept A, Reply only R, Skip S) takes it, because a bare letter reads
  as part of the label. The shortcut sheet and the Esc of a sheet header take it
  too.

Inside a filled button a hint takes the button's `on-tone` text (`isOnTone` on
`Kbd`, `KeyHint` and `KbdPill`), never an opacity step. `KeyHint` is the one
component for a hint inside a control: a chord (`⌘↵`) is drawn bare, a single
key (`F`, `Esc`) is drawn as the small cap, and the hint is `aria-hidden`.
`KbdPill` is `Kbd look="cap"` and takes no `className`; `kbd-overrides.test.ts`
holds it. A hint shows only on a control whose shortcut is registered. A control
that lists a shortcut in its tooltip does not repeat it as a cap. `Kbd` sets
`data-look` and, on a filled button, `data-on-tone`, so a test names the look
without reading a class.

### Footer of keys

`KeyFooter` is the one foot of a floating list: 40px tall,
`px-default`, a `KbdPill` and its word for each key in `text-meta` faint, and an
optional `status` at the end edge (`role="status"`, truncated). The palette
(Commands and Search) draws it and nothing else: a surface
never writes its own row of key chips. A footer has no divider and no fill, and
it lists only the keys the current row can use.

### A word in a sentence

`SentenceWord`
(`packages/ui/src/components/SentenceWord.tsx`) is the one button inside running
text: the word that opens a list, in the colour of the state it names,
underlined so colour is never the only sign. It takes its size from the
sentence. Home uses it in its two sentences, and the head of a session for its
state. With a `card` it shows that `FactCard` on hover and on keyboard focus,
and the press still acts. It is a `Button` with the variant and the size `word`,
which exist only for it.
