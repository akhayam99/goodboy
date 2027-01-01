# Floating surfaces

> **Read this when** you open a popover, a hover card or any layer over the
> page, or you set its width or place. **Not for** the rows of a menu (see
> [menus.md](menus.md)), a tooltip (see [tooltips.md](tooltips.md)) or the order
> of the layers (see [surface-ladder.md](surface-ladder.md#z-index-tokens)).

## One floating surface

Level 4 is the constant `FLOATING_SURFACE` (`rounded-lg border
border-floating-edge bg-floating shadow-lg`, from
`packages/ui/src/floatingSurface.ts`). `floating-edge` is `border` in dark and
transparent in light, where the 1px ring inside `shadow-lg` draws the edge;
`Dialog` takes the same edge. `Popover`, `ContextMenu`, `MenuChoicePanel`,
`MenuSubmenuPanel` (a row with `children` opens its rows beside it: ArrowRight
opens, ArrowLeft closes and returns focus to the row, Escape closes the whole
menu), the history arrow menu, the session hover card, the session switcher, the
update arrival card and the delete confirm take it as it is; a site adds layout
and padding only, never a border, a fill or a shadow of its own. So do the find
bars, the selection bars and their confirm, the bulk undo bar, the quick actions
popover, the palette panel, the question pill, the toast overflow chip and the
drag ghost of the history. A tone may change the border colour (`border-danger`)
and a pill may change the radius (`rounded-full`); nothing else leaves the
constant. `floating-surface-is-one-constant` fails on any tsx file that writes
`bg-floating` without importing it, bar a fixed list that only falls: the inline
rename field, the `Dialog` surface table and the mock scenes. A box that floats
carries `data-floating-layer`, a role of a menu, dialog or tooltip, or the
dropdown portal, so a Browser page under it hides, and `placeFloating` first
looks for a place beside the page
([placement.md](../../../docs/browser/placement.md#overlays)).
`floating-surfaces-cover-the-page` fails on one with no mark.

## Width and placement

### One width scale

A floating surface is 240px wide when it is a menu (never under 200), 320 or 384
when it is a popover, 500 when it is a studio panel (a form in a popover), 360
when it is a toast, 320 when it is the hover card and 420 when it is the session
switcher. Nothing else. The four popover widths are named once in `@goodboy/ui`:
`POPOVER_WIDTH_PX` and `POPOVER_WIDTH_CLASS` hold `compact` 240, `standard` 320,
`wide` 384 and `studio` 500, and a `useDropdown` call reads its `width` and
`expectedWidth` from them instead of writing a pixel value. A popover never
carries a hand-measured height: `useDropdown` measures the open panel and caps
it with `maxHeight`, so a row or header that changes height cannot leave a gap
or clip. A popover that other places open too (the notes under the pen) passes
`control` with `isOpen` and `onChange`, so its owner holds the state and
`useDropdown` only asks; a press on a toast never closes it, so **Undo** works
beside it. Any other wide panel is the exception, listed in
`regressions/popover-widths.baseline.json`, which counts the off-scale widths
per file and never lets one grow. A suggestion list that sits on top of a
composer is bounded to the studio width and never runs the width of the
composer. A popover opens below its trigger or flips above it when the room
below is smaller, and shifts along the edge to stay at least 8px inside the
window; `tooltips-and-popovers.test.tsx` proves it for the model picker, the run
settings and Asks you, a row menu and the trigger label.

### One placement rule

`placeFloating` places every popover, menu, context menu, tooltip and side card.
The host gives the side: under a bar or a row, above the footer tools, right of
the sidebar. The alignment follows the anchor, start by default and end when the
end edge belongs to the trigger; a popover is never centred on its trigger (a
tooltip is). The surface flips to the opposite side when its side is short and
the other side has more room, slides along the other axis to stay inside the
window margin, and gets the room left as its `maxHeight`, so a long list scrolls
inside while its head and foot stay put. A card that keeps its end on the anchor
grows up from it; taller than that room, it hangs from the anchor top instead.
The margin is the shell gutter, `SHELL_GUTTER_PX` (12px), the same for every
popover, menu, context menu, update card and report sheet; no surface keeps a
margin of its own. Tooltips and side cards keep 8px. `placeFloating.test.ts`
holds the cases: the rail foot, the bell, a flipped menu, a list taller than the
window, a tooltip at the right edge and the pointer menu. `barPopoverGutter.test.ts`
opens every bar popover and both rail foot cards in a 1024 by 700 window and
checks each stays 12px inside every edge, the bell and Now on their end edge,
the history lists on their start edge.

### Side cards place with `useFloatingPlace`

The session hover card opens beside its anchor through `useFloatingPlace`, which
wraps `placeFloating` (side `right`, alignment `start`, an 8px gap and edge,
flipping to the left when the card does not fit). It paints nothing until the
first measurement and measures again on a resize and on a scroll of any ancestor
(capture), skipping a scroll inside the card itself. A new hover card or flyout
calls the hook; it does not copy the clamp.

### A layer that stays open floats through `AnchoredLayer`

A list or a line that hangs off its box while the box shows (the composer quick
actions, the queued hints line, a failed workspace switch) is never `absolute`
inside it: a clipping parent would cut it. `AnchoredLayer` portals it to the
popover layer and places it from the element it is rendered in, through
`useFloatingPlace` with side `top` or `bottom`, start aligned, a 4px gap and
`SHELL_GUTTER_PX` (12px) from every window edge. It can take the width of its
box under a scale width (`isAnchorWidth`, `maxWidth`). The `absolute-popover`
forbidden pattern holds the hand-made kind at zero.

## Popovers

`Popover` is the one floating surface for a menu, a picker or a small form, and
`AnchoredPopover` places it under its trigger. It scrolls by itself: its content
sits in one `ScrollFade` bounded by the room the placement leaves, so a long
menu scrolls and fades its edges and a short one draws no fade. A caller never
wraps the content in a scroller of its own, so one axis has one scroller. A
search above the list or a row under it stays put with `PopoverPin`
(`edge="start"` or `edge="end"`), outside the scroller, the way a picker pins
its search. A picker that keeps its list shorter than the room passes the cap as
`bodyClassName` (`max-h-64`), and one that watches its rows on screen reads the
scroller through `viewportRef`, as the bell does. A focus a pinned field needs
on open comes from `autoFocus`, because a pin mounts one render after the
popover. `Popover.test.tsx` and the `popover-scroll` scene probe hold it.
