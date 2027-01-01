# Actions

> **Read this when** you place a button, a header action, a confirm, a row verb
> or a selection bar, or you choose its intent. **Not for** the rows of a menu
> (see [menus.md](menus.md)) or the end of a form (see [forms.md](forms.md)).

## Action intent

A `Button` carries an `intent` next to its variant. One map, `actionIntentOf({
verb })` in `features/actions/actionIntentOf.ts`, gives every action verb its
intent, and `actionButtonLookOf` turns it into the intent and variant a call
site passes. The `action-intents` scene shows every pair.

`isBusy` on a `Button` keeps the variant's live colours and draws the busy ring
of [feedback.md](feedback.md#action-feedback): `aria-busy` and `aria-disabled`,
no `disabled` attribute, and `busyLabel` in place of the label.

| Intent        | Verbs                                         | Filled                                 | Outline | Quiet |
| ------------- | --------------------------------------------- | -------------------------------------- | ------- | ----- |
| `primary`     | push, open PR, merge, review, run, continue   | the one next step of the row or header | no      | no    |
| `neutral`     | everything else                               | no                                     | yes     | yes   |
| `caution`     | rebase, force push, reset, rewrite history    | only inside a confirm                  | default | yes   |
| `destructive` | remove worktree, delete branch, discard, stop | only inside a confirm                  | default | yes   |

A word that deletes (`isDestroyingLabel`: Delete, Remove, Discard, Erase, Forget,
Drop) is destructive with no entry in a list: `actionIntentOf` reads it for a
button and `MenuRow` for every menu row, so a new one can't be gray.

A new action verb is added to the sets in `actionIntentOf.ts` in the same change
as its label, and its label follows the rule in
[docs/concepts.md](../../../docs/concepts.md) (a verb and an object, never a
metaphor). A call site never picks an intent by hand: it asks `actionIntentOf`
or `actionButtonLookOf`.

Stop has one look everywhere: destructive and quiet, whatever variant the call
site asks for (`isStopVerb`). A neutral intent never fills: `Button` draws a
`primary` variant with the `neutral` intent as the outline. A caution confirm
(rebase, reset) passes `role="caution"` to `ConfirmPopover`, which fills its
confirm button in the caution tone and focuses Cancel first. When the safe
answer is to stay, such as a link of a mail that looks wrong, `isCancelLeading`
fills Cancel and draws the confirm button quiet. The
`toned-verbs-take-their-intent` guard fails a Rebase, Reset, Discard, Delete or
Stop button that takes no intent.

Success is a state, never a button. Only caution and destructive use a tone,
and only on the outline or quiet variant at rest. A row and a header hold at
most one filled button. `ButtonVariant` `primary` is the filled look, `secondary`
the outline look, `ghost` and `quiet` the quiet look.

## Action zones

Actions sit with the object they affect.

- **Object actions live on the context row.** The fixed object-title row holds
  generic object actions (open folder, archive, restore, delete) at its far end.
  Lifecycle actions (close, reopen) sit there too, because they change the
  object, not the current section. A destructive action confirms in a popover
  anchored to its trigger.
- **The focused object's primary action sits in the fixed header.** It is the
  action that moves the object forward.
- **A creation or edit flow commits in the flow.** Its one action row follows
  the last section, at the width of the content it commits, the way the new
  workflow form ends with Discard and Start workflow on the right. There is no
  footer bar and no divider above it. A chat composer is the only row that
  stays pinned under content.
- **Section actions stay in their section.**

Object actions never scroll away with the content. They do not belong at the
bottom of a transcript, a detail body or a long form, and a footer is not a
second home for them.

The slots that carry it:

- Primary actions are visible, labeled buttons. Overflow holds copy and rare
  actions. Reversible removals act immediately, offer an Undo toast for about 10
  seconds, and join app Undo outside text fields. Only an action that loses work
  asks for inline confirmation. Linked task chips open their task and reveal a
  separate unlink control on hover or focus; they have no overflow trigger.
- The fixed chrome row has one flexible context region, followed by one action
  region that never shrinks away. It is pushed to the far end and stays outside
  the content scroller. `StudioShell` exposes it as `headerAccessory`,
  `PaneTitleRow` as `actions`, and `DrawerFrame` as its one `action`. The
  focused object's primary action uses it too. A drawer whose header carries a
  state and verbs, like the plan drawer, adds one second row through
  `DrawerFrame`'s `toolbar`, and its title may then take two lines; expanded,
  the same content goes into the one `action` and the header is one row.
- A creation or edit flow's action row is the one of [One creation
  grammar](#one-creation-grammar). It is never stretched across a shell or
  container that also holds unrelated content.
- A blocked object's way out is one next action strip in the `banner` slot of
  the detail layout: under the header, above the tabs, outside every scroll
  region, so every tab sees the same copy. Its tone sits on the left rail only
  (danger for a failed step, warning for a question, info for a wait), with a
  sentence that names the object, a muted cause, the technical detail behind a
  disclosure, one primary action and at most two secondary ones. It never
  repeats at the bottom of a transcript.
- A status row that describes the same block stays on a neutral rail, so only
  the next action strip carries the tone.
- The `tabs` slot of the detail layout keeps the tab strip at its own width. It
  never stretches across the header.
- A section-scoped action uses `SectionHeader.action`. A field control uses
  `FieldRow`. Neither one moves itself up into global chrome.
- A region that can start several kinds of work shows one primary, never a row
  of peer buttons. The less frequent starts sit behind an `OverflowMenu`. Each
  menu item names the kind and carries a one-line `description` and a concept
  colour on its icon (`iconClassName`), and `OverflowMenu` renders its `entries`
  through `MenuList`.
- The New session page asks for no plan: a workflow is offered inside the box,
  never as a choice above it, and it keeps one primary. A grid of tiles is not
  an action zone.
- An overflow menu that has to confirm one of its items in place gives the entry
  a `confirm`: `MenuList` swaps the list for a plain `InlineConfirm` in its own
  popover.
- An on or off setting is a `Switch`: the label names the setting and the knob
  says its state, so the label never reads "on" or "off". A page header holds no
  switch.

### Header actions

Every page header and drawer header draws its actions through `HeaderActions`
(`packages/ui/src/components/HeaderActions.tsx`), one slot in one order, left to
right: secondary controls (a segmented control, a filter, the Details toggle),
at most one secondary button, at most one filled primary, the overflow. An empty
slot draws nothing, and an overflow with fewer than two drawn items draws
nothing and, outside production, logs `OverflowMenu needs two items`, so a page
with no actions shows no lone `...` and a lone action is a visible quiet control
(`GuardedObjectOverflowMenu` and `BranchOverflow` count what is left after
`omit`; `handBuiltMenus.test.ts` bans a literal `items={[` with one item). Every
child is 28 tall (`Button` `sm`, `MenuTriggerButton size="control"`), and the
last child ends on the column edge. An overflow, like every menu the app draws,
holds five rows at most in any state; more becomes a page, a submenu or a list
(`overflowRows.test.ts` and `overflowRows.drawer.test.tsx` measure each state,
`menu-row-budget.test.ts` counts the rows of the hand written menus). The
overflow glyph is `Ellipsis` (`CONCEPT_ICONS.more`) everywhere and the vertical
dots glyph is imported nowhere (`moreVertical-banned.test.ts`). The trigger is
one `size` prop: `control` is a 28 square in a page header or a drawer header,
`compact` is a 24 square in a list row, and a trigger never takes padding
classes to find its size. Delete and Archive are never icons at rest in a
header: they are overflow items, and Delete asks in a `ConfirmPopover` anchored
to the overflow trigger (focus lands on Cancel, Escape and Cancel close it and
give focus back to the trigger). When a page has no second rare verb, so its
overflow would hold one item, the verb stays a quiet text button instead
(`ObjectActionVerb` over its registry kind, which keeps the confirm, now
anchored to the word). A row or strip whose registry kind may resolve to one
action wraps its `⋯` in `ObjectMenuOrVerb`, which draws the menu from two
actions and the lone action as a quiet word: the diff file header and the
terminal tab strip. A header button keeps its word at every width; below 560px
the one secondary button folds into the overflow instead of turning into an icon
with no word.

### Stop and Close

A run page shows the verbs of the run in its header, and Stop run confirms. The
tail never repeats them. A page opened over the window (Settings, the Guide)
keeps Close in its band; a place page has no Close.

### One filled primary per surface

A page header region, a drawer, a card and an `InlineConfirm` each hold at most
one `Button variant="primary"` (the `data-variant` attribute is how the ratchet
counts them, `scene-primaries.test.tsx`). While a header's own confirm is open
the header primary turns `secondary` (`BranchHeader` `isPrimaryYielding`, also
while an action confirm of the page is armed) and the confirm's button is the
one primary. `InlineConfirm` has no card of its own: a host that wants a surface
(the push banner) gives it `bg-subtle`, never a tinted fill or border. A card
that opens a drawer keeps a ghost Open, and the drawer takes its action in its
header. A retry says what it retries, and only one Retry is filled.

### Record actions

A record from a connected tool (issue, merge or pull request, thread, error) has
four fixed places, whatever the tool:

| Place     | What goes there                                                      | Shape                                              |
| --------- | -------------------------------------------------------------------- | -------------------------------------------------- |
| Primary   | Start from HBL-412, Review pull request, or Open session once linked | one filled button, first in the action row         |
| Secondary | at most two tool verbs that move the record forward, picked by state | neutral `secondary` buttons, tone only in the icon |
| Overflow  | rare tool verbs, Refresh and Copy link                               | the `⋯` menu on the identity line                  |
| Utilities | Open in the tool, `⋯`, close                                         | icon buttons at the end of the identity line       |

A verb blocked for a moment stays visible with its reason in the tooltip; a verb
the tool refuses is not shown. Merge confirms in a `ConfirmPopover` on its
button, and a destructive verb confirms in its menu with a plain menu swap.
Properties that can change (state, assignee) change from the control that shows
them, never from a button. `RecordHeader` and the `RecordVerbs` type own the
contract.

### Row verbs

The action ladder of a row in a list of objects (the Overview's worktrees) has
three rungs, left to right: the verb the state asks for as a quiet text button
(Rebase, Push, Create PR, Reopen), the one verb every row can need as a quiet
`IconButton` that asks in a `ConfirmPopover` (Close branch; a closed row keeps
Unmount in its menu), then the `...` with the rare verbs. The menu does not
exist when it would hold fewer than two.

### One placement for a confirm

It is anchored. A destructive or one-shot trigger (icon button, sidebar row
action, header action, rail row, a text button) opens `ConfirmPopover`, which
draws the `plain` surface of `InlineConfirm` in an `AnchoredPopover` beside the
trigger, so the page under it never moves. Anything restorable does not ask: it
acts at once and offers Undo. Archiving a session asks only when an agent is
running, because it stops it (`archiveConfirmOf`), and still offers Undo. A
confirmation detached in the body, or a destructive footer dock, is not another
zone. Push review stays in its banner.

- **Focus**: on open it lands on Cancel for `role="danger"` and on the confirm
  button for `primary` and `alert`. Enter activates the focused button,
  `Cmd+Enter` confirms from anywhere inside, Tab cycles between the buttons,
  Escape and a click outside cancel. After the confirm, if the trigger is gone,
  `returnFocusTo={{ rowSelector }}` puts focus on the next row, else the
  previous one, else the list, never past the row's landmark; otherwise it
  returns to the trigger.
- **Trigger**: it takes the open state (`aria-expanded`), so a hover-revealed
  trigger stays visible while its popover is open
  (`group-has-[[aria-expanded=true]]/slot:opacity-100`, as in `ChatListRow`).
- **States**: busy keeps the popover open with the confirm busy, Cancel disabled
  and Escape ignored; failed keeps it open with the reason under the text in
  `role="alert"`; done closes it and shows no toast.

There is no card confirm: `InlineConfirm` draws one plain surface (no border, no
fill, no tone line), and the one placement is the anchored `ConfirmPopover`.
`InlineConfirm` stays for in-place confirms that never move the page: a plain
menu swap inside a popover, the row of a palette, a banner that is itself a
review step (the push review), and the floating confirm above a selection bar.
`inline-confirm-placement.baseline.json` is empty and
`inline-confirm-placement.test.ts` fails any confirm that asks for a card
surface or a delay, and `absolute top-full` next to a confirm stays banned
(`confirmpopover` scenes check that arming moves nothing). The trigger is ghost
or secondary with danger text. The solid danger fill shows only on the confirm
button. The title says what will happen. The description says what survives and
how to undo it. Reversible actions use `role="alert"`, irreversible ones
`role="danger"`. When confirmation fails, `InlineConfirm` stays open and shows
the formatted reason with `role="alert"`. The same controls become available for
a retry. A confirm never disarms by itself: it waits for Cancel, Escape or a
click outside.

### Copy feedback lives on the control

`useCopyLink().copy({ text, key })` keys the copied state, so in a list only the
row whose `key` matches flips to "Copied". A successful copy never toasts; a
failure shows inline while the control stays mounted, and only a menu item,
which unmounts on click, reports a failure through a toast. `CopyButton` reads
"Copy", "Copied", "Copy failed".

## Card action grammar and creation grammar

### One card action grammar

Two fixed slots. Navigation sits top right and is always visible. Lifecycle and
destructive actions sit bottom right, visible at rest. A Board card says what
happens now with one dot: the quick action stays `muted-foreground` at rest and
takes its tone only on hover. A pull request number is quiet, and the icon
beside it has the colour of its state. `CardAction` has no resting tint unless a
caller passes `highlighted` for a state of its own (an inspected or armed row).
The warning line paints with `warning-mark` (the same amber as `warning` in
dark, a lighter amber in light), because the text amber reads brick red as a
line. Icon actions use the shared `Tooltip`, never the native `title`. No action
shows only on hover: hover may add a tooltip, a fill or a hover card, never the
only way to do something. `no-hover-only-actions.test.ts` fails on an
`opacity-0`, `invisible` or `hidden` element that a `hover:` or `group-hover:`
class reveals, outside its short list of decorative marks (an aria-hidden hint
inside a button that is itself the action) and second ways (the multi select
tick, entered by Cmd or Shift click).

### A list row leads with one action

A row in a list (the Artifacts list, the Scripts list) leads with its
state-driven primary and the open control: no trash column, no second text
button. Secondary actions (Edit, Copy, Pin, Run) sit after them, visible at
rest. Destructive and rare actions (Delete, Rename) live in the row's overflow
menu, drawn as a horizontal `Ellipsis` in a `row-actions` cell
([docs/styling.md](../../../docs/styling.md#row-actions-rest-quiet)): empty at
rest on a row that is not current, shown on hover, on focus inside the row and
while its menu is open, always drawn on the current row, and every verb also
opens from a right click and Shift+F10. A running Stop is the exception: it
stays visible. Every control of a list, row actions and group header refresh
alike, sits in a 28px slot on the same right edge.

### A header row has one control height

Title row and page header rows that hold several controls draw them all at 28px:
`SegmentedTabs` `xs`, `Button` `sm`, and an icon-only menu trigger as a 28px
centred square (`MenuTriggerButton size="control"`, which `OverflowMenu
size="control"` and the Branch header's Branch actions both draw). The compact
trigger (21px, the default) is for the end of a row of text, never beside a
button. `Button`, `SegmentedTabs` and the trigger carry `data-size`, so a
screen's test asserts the sizes it chose without reading a class. A primary and
its overflow share one baseline, primary first and overflow last, and a Branch
header shows one primary only.

### One creation grammar

Bare sections stacked in one column, never a bordered box around the whole
thing. Secondary controls go in `SectionHeader`'s `action` slot. Related options
sit in one container, not one card each. One action row comes right after the
last section: error on the left, exactly one primary button on the right, cancel
and alternates as ghost or secondary.

## One way to ask

Four rules keep the same intent in the same shape.

- **One verb per intent, one button variant per verb.** **Done** finishes an
  edit in place (`secondary`, `sm`). **Close** leaves a panel (`ghost`, `sm`),
  including the studio band. **Dismiss** hides a notice (`ghost`, `sm`).
  **Discard** abandons an unsaved draft (`ghost`, `sm`), the way the New
  workflow form does. **Delete** removes an object and confirms first. A verb is
  never drawn with a hand-made `<button>`.
- **Choosing a value.** Up to four options that fit the row are a
  `SegmentedTabs`. Five or more, or a list that depends on data, is a `Listbox`.
  A segmented control never carries a More segment. Reply verbosity and Theme
  are segmented, the default editor is a list.
- **Two kinds of field, one key each.** A message sends with Enter, goes to a
  new line with Shift+Enter and sends now with ⌘↵. A document takes a new line on
  Enter and saves or sends with ⌘↵. Every ⌘↵ check reads the `composer.submit`
  id through `isSubmitChord`, and every hint prints `shortcutGlyphs`.
- **A key you can see works.** The rail hints, the pills and the Keyboard
  shortcuts page read the registry. `navigation-flows/keys.test.tsx` presses
  every id on the real app and has a short exemption list that may only shrink.

## Selection bar

`SelectionBar` is the one bar of every list that can pick rows (Board, session
list, Review, Branches, Storage). It is a `floating` surface (level 4) of
`rounded-lg` that sits at the bottom centre of the surface that owns the
selection: `placement="overlay"` inside a `relative` region, `"sticky"` inside a
scrolling page, `"flow"` where neither fits. Left to right it holds the X
(Clear, tooltip with Esc), the count, `Select all N` while some rows are left,
and the verbs as ghost buttons. A verb that undoes runs at once; a verb that
does not passes a `confirm` node, which renders above the bar, takes focus on
Cancel and gives it back to the verb when it closes. Escape closes the
confirmation first, then clears the selection, through the escape stack. Rows
carry `SelectionCheckbox`: a 16px box in a 20px target, revealed by
`group/select-row` hover or focus and on every row once the list carries
`group/select-list` with `data-selecting`, never a tab stop (the keys are X,
Cmd+A, Esc and Delete, in the `selection` group of the shortcut registry). On a
Board card the box sits out of the title row (`absolute`) in a 28px left gutter
(`pl-7`), 6px from the card edge and from the title, and the tone rail starts
below it (`top-9`) whenever the box shows, so the title lines up with the meta
line and nothing moves when the box appears. The row element carries
`data-select-id` so the lasso and the keys find it, and the scroller takes
`pb-24` while something is selected, so the bar never covers the last row. A
list whose bar can grow taller than that (a narrow column wraps it, a note
stacks above it) passes `onHeightChange` and ends its scroll content with a
spacer of that height plus 24px, so the last row always scrolls clear. A surface
fed by the action registry renders `ObjectSelectionBar`, so the bar's words are
the menu's words. A list of rows picks through `useListSelection` and draws its
drag with `SelectionMarquee`; a `ListGridRow` takes a `selection` (checkbox in
the first gutter column, `CHECKED_ROW_CLASSES` for the checked state, distinct
from the open row), and a surface that holds the confirm inside the bar uses
`BulkSelectionBar` in the app.
