# Lists of choices and menus

> **Read this when** you build a select, a picker or a menu of actions. **Not
> for** where the layer opens (see [floating.md](floating.md)).

## Listbox

`Listbox` is the one control for picking a value from a list. There is no
native `<select>`: the WebKit menu ignores theme, density and keyboard.
`no-token-bypass.test.ts` fails on `<select` and on any import of `Select`.

- **Trigger**: `field` in forms and Settings (`border-control`, the container's
  fill, 28px `sm` (the default) or 32px `md`, 12px text, `rounded-md`), `quiet`
  for a value inside a row (muted text, `bg-hover` on hover), `chip` inside
  cards and steps (`chipClasses`). Open, the border goes to `border-strong` and
  the chevron turns 180 degrees in 120ms. Disabled, the text is
  `disabled-foreground` and `disabledReason` shows in a tooltip.
- **Popover**: level 4 (`floating`, `shadow-lg`, `floating-edge`, `rounded-lg`),
  padding 4, at least the trigger's width and at most 360 by 320, scrolling in a
  `ScrollFade`. It opens below and flips above with `useDropdown`, entering in
  120ms (opacity and a 0.98 scale, `animate-popover-in`). Every select, picker
  and filter opens under its trigger, start aligned (`side` `bottom`, `align`
  `start`, the hook's defaults), and clamps inside the window. The hook measures
  the trigger itself when the anchor wrapper holds one element, so a wrapper
  stretched by a column never pushes the popover to the far edge. `side:
'right'` opens beside the trigger (the terminal picker, the bug report) and
  flips left when the right is short; `side: 'left'` is the mirror. `align` is
  `start` or `end`, never centred. An override of either needs a reason in
  `regressions/popover-anchoring.baseline.json`, which only falls. It keeps 12px
  from the viewport edge. `popupWidth="trigger"` fixes the width to the
  trigger's (160px at least) so a long title truncates instead of widening the
  popover; use it with an `isBlock` trigger in a drawer or a form. The 360 cap
  is a `maxWidth` passed to `useDropdown`, because the inline `max-width` the
  hook writes would beat a `max-w-*` class. Popovers stop above the status bar:
  the hook subtracts `--dropdown-bottom-inset` (36px, set in `styles.css`) from
  the room below the trigger, so a popover shrinks or flips instead of covering
  it. A list of long identifiers passes `maxPopupWidth` to raise the 360 cap:
  the branch pickers (`BranchCombobox`, `BaseBranchSelect`) pass
  `BRANCH_PICKER_MAX_WIDTH` (480), wide enough for a ticket-prefixed branch and
  its pull request note on one line.
- **Option**: 32px on one line, or two lines with an 11/16 faint description; a
  16px leading slot, `text-body`, meta on the right. The cursor, mouse or
  keyboard, is `bg-selected`; the current value is a check on the right and
  `text-ui`. No primary tint. A blocked option stays visible in
  `disabled-foreground` and says why on its second line. A group label is a
  muted `Eyebrow`. A label that can outgrow the popup is cut at the end with
  `truncate`, in the row and the trigger; text never stays after the ellipsis.
  Names that share a start are told apart by what the row carries beside them (a
  pull request number), and the full name sits in the tooltip. A name in a row
  is cut at the end too, except a branch, a file name and a path: `MiddleText`
  keeps the end of the branch, the extension or the last segment after the
  ellipsis. The folders of a path give way to its file name. With no room for
  that end, and for eight characters of any other name, the end goes and the
  start keeps the dots.
- **Search** appears on its own above 8 options (or with `searchable`): a flush
  row (search icon, no box, a hairline divider below, no focus ring of its own),
  a fuzzy filter, the match underlined (the list itself shows the matches, so no
  "3 of 41" count), and an empty state in one sentence plus the `create` row
  when the caller can make the value.
- **Multiple**: a checkbox in the leading slot with the row icon beside it,
  Enter toggles and stays open, a footer reading "2 selected" (nothing at 0)
  and Clear.
- **Star**: an option with `star` (`ListboxStar`) ends in a `StarToggle`,
  filled on starred rows and shown on the others only on the cursor row.
  Clicking it never picks the row, and ⌘S (Ctrl+S off macOS) toggles the
  cursor row from the keyboard, since Tab closes the list. `isBusy` disables
  both while the caller saves. The `Listbox` prop `isBusy` draws the busy ring on
  the trigger and keeps the list closed while the caller works.
- **Empty copy**: `emptyLabel` and `noMatchLabel` replace the default "No
  {noun}s yet" and "No {noun} matches" sentences when the list has its own
  words ("No sessions match").
- **Keyboard and ARIA**: the APG select-only combobox. Enter, Space and the
  arrows open on the current value; arrows, Home, End, PageUp and PageDown move;
  letters run typeahead; Enter chooses; Escape and a click outside close and
  give focus back to the trigger; Tab closes and moves on. The trigger is
  `role="combobox"` with `aria-activedescendant` (the search field takes it
  when it shows), the list `role="listbox"`, each row `role="option"`.

`ListboxList` and `ListboxOptionRow` are the headless list and row for a list
that lives inside another popover (chips input suggestions, a preset list with
its own actions), so every value list draws the same row. Menus of actions stay
on `MenuList` (object menus, page menus and the `OverflowMenu` body), and inline
choice rows stay inline.

## Menus

`MenuList` is the one body for a menu of actions on an object; `ContextMenu`
places it at the pointer, and an overflow trigger places it in an
`AnchoredPopover`. The desktop feeds both from the action registry, so the two
never differ
([docs/navigation/context-menus.md](../../../docs/navigation/context-menus.md)).

What goes in a menu:

- **A row earns its place.** A verb enters a menu only when it is not already a
  visible control on the same screen (the toolbar, the head, a banner, the row
  itself), and a repair verb (refresh, resync) stays out when a key already
  runs it on the same object. The screen's primary action is never in its own
  `⋯`.
- **Order.** Open first, then the verbs of the object, then Copy, then stop,
  archive and delete.
- **Names.** A verb and an object from `NAMES`. The menu of the object itself
  says the bare verb; the palette always names the object. A label ends in `…`
  only when an input follows the click.
- **Shape.** At most five rows under a `⋯`, from an explicit list per state,
  never what a cut left over; a session, an agent and a port may hold six, the
  branch menu holds seven. An object kind has one list: the right click and the
  `⋯` draw the same rows, with no submenu. Dividers sit between groups, in a
  short menu too. An icon sits on every row or on none.
- **Guard.** `menuShape.test.ts` draws every kind in every state the menu state
  helpers know (session, agent, run, artifact, branch, commit, worktree and port
  rows) and counts the rows off the rule: over five, a repair verb, a divider
  under five rows, mixed icons, rows out of order. Its baseline only falls.

- **Surface**: level 4 (`FLOATING_SURFACE`: `floating`, `shadow-lg`,
  `floating-edge`, `rounded-lg`), 240px wide with a 200px floor and a 384px
  ceiling (`MENU_MAX_WIDTH`, passed as `maxWidth` to `useDropdown` because the
  inline `max-width` the hook writes would beat a `max-w-*` class; a long row
  truncates its label and clamps its description at three lines), padding 4,
  rows at `rounded-sm`, scrolling in a `ScrollFade`. It enters with
  `animate-popover-in` (120ms, opacity and a 0.98 scale). `ContextMenu` opens at
  the pointer, flips left at the right edge and slides up to stay 8px inside the
  window, its height capped to the window (`placeFloating`).
- **Row**: a 16px leading slot for the icon, the label, the shortcut glyphs on
  the right in `text-meta text-faint-foreground`, and a chevron when the row
  opens a submenu. Verb groups are split by a hairline, never by headers. A
  blocked row stays in `disabled-foreground` with its reason on a second faint
  line, is `aria-disabled`, and keeps focus so the reason can be read. Only a
  verb whose confirm is destructive takes the danger tint.
- **One submenu level**: `choices` open a second panel beside the row (right,
  or left when there is no room), with a check on the current value. A choice
  with a `description` or a `hint` draws them under its label (two lines of
  description, one of hint) in a wider panel, so a choice can be read before it
  is picked. Nothing nests deeper.
- **Radio group**: a `kind: 'radio'` entry is a named set of choices drawn in
  the menu itself (`MenuRadioGroup`): a `role="group"` with the label as an
  eyebrow, one `menuitemradio` row per choice with `aria-checked`, and a primary
  check in the leading slot of the current one. Choosing closes the menu and
  runs `onSelect` with the choice id. A disabled group stays visible and
  `aria-disabled`. A choice can carry a `hint` (a count, drawn after the label
  in `text-meta`, as the diff filter does) and a `tooltip` (also its
  `aria-description`, as the run autonomy menu does). Every value picker is a
  radio group.
- **Labeled group**: a `kind: 'group'` entry holds items under an eyebrow
  label in a `role="group"` named by it, for a list of places split by owner
  (the New terminal picker groups its folders by session). Radio groups and
  labeled groups are the only places a menu shows a header, because the label
  names what the rows belong to.
- **Item extras**: `tooltip` draws a tooltip on the row (the terminal picker's
  full path), `isActive` paints the row hovered while focus stays in a filter
  field (the row Enter would open), and `shouldStayOpen` keeps the menu open
  after a choice so its owner closes it once the write succeeds and shows a
  refusal inline (the Jira moves and assignee). `shouldStayOpen` works on a
  radio entry too.
- **Confirm in place**: a verb with a confirm swaps the menu body for
  `InlineConfirm`, in the same place; Escape cancels the confirm first, then
  closes.
- **Keyboard and ARIA**: `role="menu"` with `menuitem` rows (`menuitemradio` in
  a submenu and a radio group). The first row takes focus on open; the arrows,
  Home and End move; letters run typeahead; Enter and Space run; ArrowRight
  opens the submenu and ArrowLeft or Escape leaves it; Tab and a click outside
  close. Every `AnchoredPopover` with `role="menu"` gets the same arrow keys and
  typeahead through `useMenuKeys`, so every overflow menu moves the same way.
  There is one menu body: `OverflowMenu` takes `entries` (`MenuEntry`) and draws
  them with `MenuList`, so a menu opened from a `+` and the object `⋯` share
  padding, icon size and row.
- **No hand-built roles**: only the primitives in this package write `menu`,
  `menuitem`, `menuitemradio` or `menuitemcheckbox`. The desktop renders every
  menu through `AppMenuList`, with no allowlist
  (`apps/desktop/src/__tests__/actions/handBuiltMenus.test.ts`). A picker with a
  filter field puts the field above the list and passes `isAutoFocus={false}` so
  typing stays in the field.
