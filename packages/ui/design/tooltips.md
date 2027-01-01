# Tooltips and fact cards

> **Read this when** you add a tooltip, name a shortcut on a control or show two
> facts or more on hover. **Not for** a surface that opens on a press (see
> [floating.md](floating.md)).

## Tooltips

The label tooltip is `FLOATING_SURFACE` with the `md` radius and a soft border:
foreground text in `text-meta` medium, `px-2 py-1`, at most 280px wide, fading
in over 120ms when motion is allowed. Its shortcut is a plain `Kbd` in the faint
color. The shared `Tooltip` gives its node an `id` and sets `aria-describedby`
on the trigger while it is open, unless its text equals the trigger's
`aria-label`, so a screen reader never hears a name twice. `Tooltip` has no
variant; a mark with two facts or more uses the fact card below. It opens on the
side it is given and flips to the other side when it would cross the window edge
by the gap, so it never sits under the edge or over its own target; along the
edge it shifts instead. A trigger that opens a popover passes `isSuppressed`
with the popover state, so its label never lies over the popover it opened.

### One hover shows one thing

A floating surface that opens on hover (`FactCard`, the session hover card)
registers with `useHoverSurface({ isActive })` and marks its element
`data-hover-surface`. While one is open, every `Tooltip` outside it stays quiet
and one already up closes, so a card never carries a label on top of it; a
`Tooltip` inside the surface keeps working. A `Tooltip` placed inside another
`Tooltip`'s trigger returns its bare child, so the outer label is the only one
(a `StatusDot` `title` in a labelled button never stacks a second label). A
caller that wants its own label over a card pauses the card instead: the board
card pauses its hover card while the pointer is on its quick action or on the
unreachable mark. A new hover surface must call the hook;
`hover-surfaces-register` fails otherwise. Text that feeds a `Tooltip` is plain:
a session title or an agent summary goes through `plainText` (`shared/utils`)
first, because `Tooltip` itself never strips markdown (a path or code may hold
`*` or `_`).

### A control whose only content is an icon carries a tooltip, everywhere

The `aria-label` names the control for assistive tech but gives the mouse user
nothing. So `IconButton`, `OverflowMenu`, `CopyButton` and `RefreshIconButton`
wrap themselves, and a hand-rolled icon button wraps itself in `Tooltip`. The
native `title` waits a second, shows in the OS style and not ours, and cannot be
positioned or styled. Pass `tooltip` when the control needs to say more than its
accessible name. `IconButton` refuses a `title` at the type level.

An icon-only control is an `IconButton` by construction: the
`hand-rolled-icon-buttons` ratchet counts a `<button>` whose only child is an
icon outside `packages/ui`, and its baseline only falls. Convert such a button to
`IconButton` (`tooltipSide` moves its tooltip to the side of a rail).

### One shortcut format

A tooltip that names a key takes `shortcut="<id>"`, a registry id, on `Tooltip`,
`IconButton` or a wrapper. The tooltip draws the label, then the keys from
`shortcutGlyphs` as faint `Kbd` text a `gap-2` after it: `Start an agent  ⌘L`,
two nodes, never `Start an agent (⌘L)` and never a key typed into the string.
`tooltip-shortcuts-use-the-prop` fails on a key written into a `tooltip`,
`content` or `title` string and on a `shortcut` literal that is not an id. A key
with no registered keys prints the label alone.

### No native `title` on a DOM node

`native-title` counts `title=` on a lowercase element in `apps/desktop/src` and
`packages/ui/src` (an `<iframe title>` is its accessible name and is not
counted), and its baseline is empty, so a new one fails the guard. A control or
a label with a different meaning goes behind `Tooltip`. Text that a `truncate`
cuts goes behind `TruncatedText`: it renders the element (`as` takes `span`,
`div`, `p`, `h3`, `code`, `li`, `dd` or `td`; a page `h1` stays an `h1` inside
`Tooltip`), measures it when the pointer enters, and shows its text (or
`tooltip`) only when `scrollWidth` is wider than `clientWidth` or `scrollHeight`
is taller than `clientHeight`. A control with a `title` prop (`Chip`,
`StatusDot`, `GhostActionButton`, `SelectableRow`, a `SegmentedTabs` option, a
`SelectionBar` verb) shows it in a `Tooltip`, never as an attribute;
`SelectableRow` also takes the tooltip's `shortcut` and `tooltipSide`, and
`isPressed` for a row that toggles a pane (the session tools). An empty tooltip
shows nothing, so a conditional reason is `content={reason}` with `reason`
possibly `undefined`. A long label wraps at 28rem and keeps a line break it is
given. `Button` still forwards a `title` as the native attribute, so a `Button`
that needs a reason stands inside a `Tooltip` instead.

There is no exception for a control that can go `disabled`, and no native
`title` for that state either. A disabled element sends no mouse events and cuts
the event path above itself. So listeners on the control stop working in exactly
the state where the user most needs to know why nothing happens. `Tooltip`
handles that itself. When a trigger declares `disabled`, `Tooltip` adds an
anchor span. The span carries the listeners and takes `pointer-events` away from
the disabled control. So the hover lands on the anchor, and the tooltip still
opens. If a trigger needs its anchor shaped (because it is out of flow or
stretches), pass `anchorClassName`. Do not hand-roll a wrapper, because a
wrapper between `Tooltip` and the control hides the `disabled` the primitive
checks. Keyboard focus still cannot reach the control while it is `disabled`.
`Tooltip` has one look, the label on `FLOATING_SURFACE`, and no `variant`. A
tooltip that has to show several facts (a provider limits card) is a `FactCard`,
not a `Tooltip`. A card that must not open while the pointer only passes over a
dense list passes `restDelayMs` (the Activity feed uses 800): the pointer has to
rest, each move restarts the wait, focus does not open it, and every other
tooltip keeps its 400ms. `isOpen` forces a tooltip open from the outside, as `i`
does on an Activity row. A tooltip never sits on top of what its control opened.
`isSuppressed` hides it and keeps it from opening: `MenuTriggerButton` passes
its open state, and `IconButton` takes `isTooltipSuppressed` for a trigger that
opens a popover (the Explore ask button). A press on the control and Esc close
an open tooltip, and the focus a closing menu hands back to its trigger does not
reopen it. An open hover surface suppresses tooltips outside that surface.
`Tooltip` retains a pending hover or focus and starts its full delay when
suppression ends. Leaving, blurring or pressing the trigger cancels that pending
request. Keyboard focus (`:focus-visible`) opens the tooltip at once, and so
does any tooltip that opens less than 300ms after another one closed, so a row
of icons reads as one hover and not as four waits. A card with `restDelayMs`
keeps its rest. The overflow tooltip always says `More actions`: `OverflowMenu`
and `ObjectOverflowMenu` take no `tooltip`, and the contextual name stays in
`aria-label`. Only a choice menu that is not an overflow (`ObjectChoiceMenu`)
names itself. `icon-only-controls-carry-a-tooltip` enforces the rule for
`<button>`, `<a>` and `<Button>` controls, and sees icons written as member
expressions such as `<CONCEPT_ICONS.agents />`.

### Text that is already visible

A tooltip never repeats what the screen shows. A branch name, a title or a row
label that fits has no tooltip; one that can be cut goes through
`TruncatedText`, which opens the full text only when the element is cut. A
reason that must stay readable (the Auto blocked tail) passes `lines={2}`: it
wraps to two lines before it is cut, and `isFocusable` puts it in the tab order
only while it is cut so the keyboard opens the same tooltip. A title cut inside
an `InteractiveRow` (the Auto child card, a run tree row, an artifact row, a
plan part) opens its tooltip like any other: the row lets `TruncatedText` take
the pointer and passes a click on it to the row, so the row stays one click
target. A cell of a `ListGridRow` without its own tooltip is a `TruncatedText`
too, so a cut cell shows its whole text. A control that falls back to its own
visible text (`MessageAction`, `RecordActions`) shows a tooltip only when it has
something else to say, such as a blocked reason, through `OptionalTooltip`. A
native `title` attribute is never used: the `native-title` baseline is empty and
the guard is a ban, so a reason on a disabled control or a status line goes
through `Tooltip`. Where the state word sits inside a row that already has its
own tooltip, only the inner mark keeps it. A definition with facts is a
`FactCard` with one row.

### Tooltip kinds guard

`tooltip-kinds` counts, per file, a `Tooltip` or `OptionalTooltip` whose
`content` is JSX (inline or a variable declared in the file), a `content` that
joins facts (`·`, `joinFacts(`, `.join(`), a `content` that greys its text
(`text-faint-foreground`, `text-muted-foreground`), and `variant="card"`. It is
a plain ban with no baseline: any count fails the test, with the kind to use in
the message. A `Tooltip` has no `variant`, so a hand built card has no primitive
to hide in. Two facts on one label go on two lines (`\n`, the label keeps line
breaks) or into a `FactCard`. `floating-surface-is-one-constant` covers the
label `Tooltip` and `FactCard` too: both paint `FLOATING_SURFACE` and neither
sets a `bg-floating` fill (the `FactCard` parts set no fill or shadow at all).

## Fact cards

### Fact card

`FactCard` (`packages/ui/src/components/FactCard`) is the hover card for a mark
that has two facts or more, built from the session hover card:
`FLOATING_SURFACE`, `p-3`, `gap-3` between parts, 320px wide, `z-tooltip`, with
`pointer-events-none` so it never covers the next row. It takes data, never JSX:
a `FactCardSpec` of an optional decorative glyph, a title with an optional sub,
an optional state (a tone dot, the words, a pulse only for running work;
`FactCardState` takes `isGlyphTrailing` to put its glyph after the words, so
they start at the left edge of the title and the footnote, as the session hover
card does), one to six facts (label in muted, value in foreground with tabular
numbers, an optional faint note, an optional tone) and an optional faint
footnote. The label column is `fit-content(40%)`: a short label takes its width,
a long one (a session title) cuts at 40% of the card so the value stays in view.
More than six facts throws in development and names the card; a production build
shows the first six. One sentence is a `Tooltip`, text that is already visible
needs nothing or `TruncatedText`. A fact card holds no buttons: the click on the
trigger acts and the footnote says what it does. It opens after 500ms of rest,
closes after 180ms of grace, opens at once within 300ms of another card closing
(`useRestHover`, shared with the session hover card), and opens at once on
keyboard focus (the rested-focus prop makes a list with arrow keys wait the rest
instead). Escape closes it and still reaches the layer beneath. A touch never
opens it, so the tap does what the trigger does; the tap-open prop is for a
trigger whose only job is the card, and a tap outside closes it. The suppressed
prop keeps it shut under an open menu. The card is `aria-hidden`:
`factCardSentence` writes one sentence from the data into a node that is always
mounted, and the trigger points at it with `aria-describedby`, so a screen
reader hears the card once, even before it opens. The trigger must be a native
element or a component that forwards `ref`, the pointer, focus and click
handlers and `aria-describedby`.

A trigger wraps itself in a `FactCard` and sends data only: a pure function next
to the component builds the `FactCardSpec` (`checkCardOf`, `fileCardOf`,
`chatSessionCardOf`). `fitCardRows` (`shared/utils`) is the one place that keeps
a card at six rows. A footnote says where the click leads, or the plain reason,
and wraps onto a second line instead of cutting.

### Role card

A role chip opens the one role card, a `FactCard` that also takes a `task`, a
`stateGlyph` and `models`. Under the header the task reads in full in `text-ui`,
four lines at most, two with `isTaskShort` (`FactCardTask`), with the state line
under it: the caller's node, the word in its tone (muted when quiet) and the
time in faint. The facts start with one line per model (`FactCardModels`): the
provider mark, the name, then an `EffortMeter` and the effort word in faint on
the right. The meter is one 6 by 4px segment per level the model offers, filled
in `muted-foreground` to the level used, `faint-foreground` while the effort is
only planned, `border` for the rest; it never takes a tone, and a model with no
axis draws none. The model lines count toward the six rows: three models or more
show the first and the last, the last labelled "+ N models" (`cappedModels`).
The sentence a screen reader hears reads the task, the state and "Effort High, 3
of 5" for each model.
