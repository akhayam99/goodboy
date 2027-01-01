# Motion

> **Read this when** you animate something, add a keyframe or a duration, or
> draw a loading state. **Not for** why something may move at all (see
> [DESIGN.md](../../../DESIGN.md#motion)).

## Motion registry

No state changes in one frame. The base layer gives every button, link, tab,
option, menu item, tree item and row a quick fade of colour, fill, edge, shadow
and opacity (`--duration-quick`, `--ease-enter`) under `prefers-reduced-motion:
no-preference`; a class that sets its own transition wins, and a theme switch
still turns every transition off. A list row that appears after its `ListGrid`
settled (a Show all, a new run, a filter) fades in; the rows of the first paint
do not. A page whose tabs swap its body passes the tab as `contentKey` to
`PaneShell`: the body fades in on each change while the head and the tab strip
stay put. The Help sheet slides in from the right edge with `sheet-in` when it
opens.

Four animations, one meaning each: `spin-border`, `soft-pulse`, `cost-tick` and
`text-shimmer`, described below. The Skeleton pulse is `soft-pulse` under the
Tailwind name `animate-pulse` (`--animate-pulse` points at it), so the app has
one breathing animation, not two: a loading skeleton and a running sign share
the same period and dip, and the surface they sit on says which one it is.

Transition keyframes (`reveal-fade`, `fade-in`, `history-arrive`, `nav-step-in`,
`nav-step-in-back`, `pane-in`, `pane-out`, `sheet-in`, `item-out`, `toast-in`, `toast-fade`,
`toast-fade-out`, `studio-in`, `studio-out`, `studio-body-in`, `layer-in`,
`layer-out`, `drawer-fade-out`, `drawer-overlay-in`, `drawer-overlay-out`,
`drawer-dock-in`, `drawer-dock-out`, `drawer-swap`, `mark-pop`, `popover-in`,
`popover-out`, `fold-fade-in`, `fold-fade-out`, `wizard-fade-in`,
`wizard-fade-out`, `wizard-step-in`, `wizard-step-out`) move content between
states and sit outside the meanings. `motion-registry.test.ts` fails on a
`@keyframes` in `styles.css` that this section does not name, and on a name here
that `styles.css` does not define.

### HeightMotion

A closed `HeightMotion` slot may cancel its parent's gap with an animated
negative top margin equal to that gap, so a collapsed slot takes no space. It is
the only outer margin a primitive may carry.

### Skeleton timing

One hook, `useSkeletonGate`, and one swap component, `SkeletonSwap`, in the UI
package hold the rule for every skeleton: nothing shows for the first 150 ms
(`SKELETON_SHOW_AFTER_MS`), a skeleton that has appeared stays at least 160 ms
(`SKELETON_HOLD_MS`), and it fades out over 120 ms (`SKELETON_FADE_MS`) from the
moment the data is there and the hold is met. The rule applies to the first
mount per key: a mount that already has data shows content at once, and a
refresh never brings a skeleton back. Reduced motion swaps in place at the same
times. `ActionSlotSkeleton` follows the same gate for a button that is not known
yet: it holds the height of the button `size` and one of two widths (one word,
two words) from the first frame, so the row does not move when the button lands,
and draws the bar after the 150 ms.

### Three durations, two curves, one spring

Every transition and animation takes one of `--duration-quick` (120ms: a
popover, a fade, anything that leaves), `--duration-base` (200ms: a width, a
drawer, a level, a swap) and `--duration-slow` (280ms: a studio opening), and
one of `--ease-enter` (`cubic-bezier(0.2, 0, 0, 1)`: what arrives) and
`--ease-exit` (`cubic-bezier(0.4, 0, 1, 1)`: what leaves). The switch thumb, the
page tab fill and the segmented track's active fill settle on `--ease-settle`, a
softer `linear()` overshoot, over `--duration-settle` (360ms): the active
segment slides to the one picked instead of swapping in place (a track with a
custom node or an accent colour keeps the swap). A fold that opens a region in
place (details, an editor, an older list) opens through `Reveal`, never by
mounting the body bare. A stagger is `--delay-step` (60ms). Six values sit
outside the scale on purpose: `--duration-slide` (150ms, the fade of a file drop
zone), the three loop periods `--loop-pulse`, `--loop-spin` and
`--loop-shimmer`, `--hold-history-arrive` (the 1.4s fade of a landed history
row) and `--hold-busy-ring` (the 150ms a busy ring waits before it shows). The
fold and level timers are `DURATION_BASE_MS`, `DRAWER_EXIT_MS` is
`DURATION_QUICK_MS`, in `packages/ui/src/motionTimings.ts`;
`motion-registry.test.ts` pins each constant to its token. A literal duration or
`cubic-bezier` in `styles.css` outside the token block fails the same test.

### Motion lives in the primitive

A surface never writes its own transition, animation or duration. It uses the
primitive that owns the move, and the primitive carries the tokens and the
`motion-safe` gate, so every caller gets the move once and the same everywhere.
The utilities are `duration-quick`, `duration-base` and `duration-slow` (one per
token, usable under `motion-safe:`), `ease-enter` and `ease-exit`. Every plain
`transition-*` utility already runs on `--duration-quick` and `--ease-enter`
(`--default-transition-duration` and `--default-transition-timing-function` in
`@theme`), and every `button`, `a[href]`, `summary` and `[role='button' |
'menuitem' | 'tab']` eases its colors on the same pair through one `:where` rule
in `styles.css`, so a hand-built control still hovers like the rest.

- **A popover or menu opens and closes**: `AnchoredPopover` (through `Popover`).
  `popover-in` on mount; on close it stays mounted for `DURATION_QUICK_MS` in
  `popover-out`, `inert` and `pointer-events-none`, then unmounts. `Listbox`,
  `OverflowMenu` and every `useDropdown` caller get it with no class of their
  own. The context menu panels enter with `popover-in` and are dropped by their
  host on close.
- **A find bar opens**: `FindBar`. `popover-in` on mount, in one of three
  placements (`window`, `pane`, `inline`); closing drops it at once, since the
  page under it does not move. The page, the terminal and the Browser all build
  on it.
- **A surface that must outlive its own close**: `usePresence`. `isMounted` and
  `isLeaving` for any surface whose parent drops it on close. It skips the exit
  under reduced motion or with nothing laid out.
- **A panel opens its detail**: `Reveal`, `Collapsible`, `Disclosure`.
  `grid-template-rows` 0fr to 1fr in `--duration-base`.
- **A slot grows or shrinks**: `HeightMotion`. height and the cancelled gap in
  `--duration-base`.
- **A level or a tab swaps**: `PaneSwap`. `pane-in` and `pane-out`, the leaving
  layer held for `DURATION_QUICK_MS`.
- **A drawer or its column opens**: `DrawerColumn`, `DrawerFrame`. width in
  `--duration-base`, content fades in `--duration-quick` after one
  `--delay-step`.
- **A row enters or leaves a list**: `ListItemMotion`. `pane-in` and `item-out`
  with a row collapse in `--duration-base`.
- **A toast enters or leaves the stack**: `ToastItemMotion`. `toast-in` from the
  corner in `--duration-slow`; a leaver fades in `item-out`
  (`--duration-quick`), then its row collapses in `--duration-base`, so the
  others glide to their new place. Reduced motion fades the card in and out in
  `--duration-quick` and moves nothing.
- **Cells make room for a drop**: `useDropMakeRoom`, `DropMarks`. `transform`,
  width and height of the cells that move in `--duration-base`, back on Esc or
  when the pointer leaves; a mark fades in by opacity in `--duration-quick`.
  Reduced motion moves and restores in place.
- **Rows make room for a dragged row**: `rowsMakeRoom`, `RowLift`. `transform`
  of the rows that move and of the lifted row in `--duration-base`. Reduced
  motion changes place at once.
- **A control is hovered or pressed**: `Button`, `IconButton` (`PRESS_MOTION`).
  colors ease in `--duration-quick`; pressed scales to 97%.

A new surface gets its motion by being built from one of these. A popover is an
`AnchoredPopover`, a disclosure is a `Reveal`, a button is a `Button`. A surface
no primitive covers is a new primitive in `packages/ui`, with its enter, its
exit and a test of both, never a copy of the classes in a feature.
`motion-bypass` in `forbidden-patterns.motion-bypass.baseline.json` counts the
lines of `apps/desktop/src` that write a `transition-*`, `duration-*`, `ease-*`
or a transition keyframe `animate-*` class by hand. It only falls, a new file
starts at zero, and the fix for a hit is to move the surface onto its primitive.
The meaning animations (`animate-soft-pulse`, `animate-arrival-breath`) stay
allowed.

### Motion tokens

A width that opens or folds (the session rail, the drawer track, the diff file
rail) eases in `--duration-base` (`DURATION_BASE_MS`); drawer content fades in
`--duration-quick` after one `--delay-step` (`drawer-content-in`) and out in
`--duration-quick` (`drawer-content-out`). Width moves only on the one element
that owns it; what moves inside it is opacity and `transform`, and the content
keeps its final width, so nothing reflows or wraps mid move. Every new keyframe
lives under `prefers-reduced-motion: no-preference`, and the hooks that stage a
move (`useDrawerExit`) check `canAnimate` first: under reduced motion, or with
nothing laid out, the state changes in place.

### A floating control stays mounted and fades

A control that comes and goes with the reader's position (the chat's **Jump to
latest**) is never mounted and unmounted: it stays in the tree, `inert` and
`aria-hidden` while it is not needed, and moves between `opacity-0` and
`opacity-100` with `motion-safe:transition-opacity` on `--duration-quick` and
`--ease-enter`, so it does not pop in during streaming and a screen reader never
lands on it hidden. It is built on `IconButton`, never a hand-made round button.
A mark that shows where unseen content begins is a plain hairline (not a
`Divider`, which sits between chrome) with the word **New** in the muted meta
type, drawn once, never animated.

### A hidden window stands still, and forced colors keep the sign

While the window is hidden or minimised, `useHiddenWindowPause` sets
`data-window-hidden` on `<html>` from one `visibilitychange` listener, and one
rule in `styles.css` pauses every running animation under it: no per-element
observer, nothing to unsubscribe. Under `forced-colors: active` a pulsing dot or
arc takes the system `Highlight` colour and the `spin-border` ring traces in
`Highlight`, so the "who is working" sign never vanishes with the author
palette.

`Reveal` is the one height transition for disclosed content:
`grid-template-rows` from `0fr` to `1fr`, `--duration-base` on `--ease-enter`,
the pair of the `AppShell` columns, behind `motion-safe`. It keeps its children
mounted through the collapse and unmounts them on `transitionend`, or at once
when no transition runs (reduced motion, tests). `Collapsible` opens through it.
A disclosure never mounts and unmounts its panel by hand.

`Disclosure` is the toggle-and-body pair for a row that opens its detail: a 14px
chevron, an 8px gap and a label on one `px-2` line, and a body inside `Reveal`
whose left indent is measured from them (`pl-[calc(8px+14px+8px)]`, never a
typed `pl-5`, `pl-7` or `pl-9`). A body that sits under a control measures its
indent the same way, from that control's own padding, width and gap. The ratchet
`hand-indent.test.ts` counts `pl-5`, `pl-7` and `pl-9` in `features/` and only
falls. Its optional `actions` sit beside the toggle on the same line, never
inside it, so a group header can carry a bulk button (Next's **Retry 3**)
without nesting a button in a button.

A theme switch is one paint, a class swap on `<html>` and nothing else:
`applyDocumentTheme` writes the `light` or `dark` class, `data-theme` and
`color-scheme` once each in a single task, and the CSS variables repaint the
page in that frame. There is no React state for it (the zustand store keeps only
the preference, set in the same call, so the palette and the Settings field
commit once together). Every route into a switch (the palette, Settings, the
system, another window) goes through that one function (`switchTheme`), and it
writes nothing when the resolved theme is already applied.
`html[data-theme-switching]` turns every element transition off from before the
swap until two painted frames later (a timer guards a window that never paints),
so no `transition-colors` surface animates on its own and a state change in the
same click, such as the selected tab, does not fade through the new palette.
Never add a per-element color transition for the theme, and never wrap the swap
in `document.startViewTransition` or fade a cover over it: the switch stays the
instant swap ([docs/traps.md](../../../docs/traps.md) → Theme switch is an
instant swap). The few things that paint with JS colors (the xterm terminal, the
changelog image) listen through `subscribeAppliedTheme` or `useAppliedTheme` and
update only themselves.

- `spin-border`: working, on an element whose own edge carries the signal (a
  `WorkNode`'s ring, and every busy control through `BUSY` in `busyStyle.ts`:
  `Button`, `IconButton`, `GhostActionButton`, `CardAction`, `Switch`,
  `ListboxTrigger`, `MenuTriggerButton`; `spin-border-current` rings a filled
  primary or danger button in its own text colour). A Board card carries its
  tone in the `StatusDot` of its line about now, never in a border or a bar,
  breathing through `soft-pulse` while running. A session row in the column has
  no bar: its `WorkNode` is the sign. Needs you on the Overview, and every move
  that waits on you, takes the same strip: a neutral fill, a warning `ToneBar`
  and a warning dot before its label, never a tone fill. Its state dots read
  `STAGE_TONE`; primary blue stays on the one filled button, links and focus.
- `soft-pulse`: the only animation in the app for a lasting state. It breathes a
  state that holds and is alive: the centre dot of a running `WorkNode` that
  carries no step number, the head of a running `WorkNode`'s progress arc (which
  then replaces the centre dot), a running tool icon or scout dot, the dot of a
  running Board card. On the rail it sits inside the `spin-border` ring, or on
  the arc, so the pair reads as one running state, not two claims. The bar for
  another lasting-state animation is high.
- `cost-tick`: the spend chip's amount just changed. The figure rises 6px into
  place in `--duration-base`; with reduced motion it changes in place.
- `text-shimmer`: a label whose action is in flight, such as a handoff while
  its agent starts. It replaces a spinner next to the label.
- The update pill has no animation of its own. It enters once with
  `studio-body-in` (opacity and 4px) when a new version arrives, then holds
  still in the soft primary tone. The arrival card announces it; nothing
  sweeps, rings or repeats on focus.
- The update mark on the rail foot breathes three times when it appears
  (`animate-arrival-breath`, the `soft-pulse` keyframes at `--loop-pulse` with an
  iteration count of 3, under `motion-safe:`), then holds still in `primary` on
  `primary-subtle`. It never blinks and never repeats; with reduced motion only
  the tint shows. It is a rail item (`ShellRailItem` with `tint`, `isEdged`,
  `isBreathing`), and a download is its `ring` mark.
- Skeleton pulse (`animate-pulse` inside `Skeleton` only): loading.

`no-token-bypass.test.ts` rejects any `animate-pulse` or `animate-ping`
outside `Skeleton`.

Motion-safe gating, "motion confirms, never decorates", "motion names who is
working, and for how long", and "Spinners are forbidden" are product rules and
live in [DESIGN.md](../../../DESIGN.md).

## Loading states

**Loading is a skeleton. Running is a moving border. Spinners are forbidden.**
No `Loader2`, `LoaderCircle` or `animate-spin` anywhere in the app or in
`packages/ui`. `no-token-bypass.test.ts` enforces that in CI. The skeleton
copies the real layout and is part of the component. If you change the layout,
update the skeleton in the same change. The word "Loading" lives in the
`aria-label` of the skeleton, never on screen as text;
`loading-is-a-skeleton.test.ts` counts it. The skeleton fill is the `skeleton`
token (10% white in dark, 8% black in light), one step above `fill` so it shows
on every surface. A page, a drawer or a lazy boundary that is still loading
draws `PlaceSkeleton` (`shared/components/PlaceSkeleton`) in the shape of what
lands: it shows after 150 ms and only when the code or data is not cached, and a
lazy boundary never falls back to nothing.

**A control waits for its fact, and a list holds still under the pointer.** A
button, a label or an intent that depends on a fact is drawn only after the
fact is read (rule 20 on the rules card). While the pointer is over the Next
or Needs you region, or within 400 ms of a press, the slots keep their order
and their place: their text still updates, a move that goes away stays in its
place and draws disabled, and a move or a notice that lands later waits until
the pointer leaves (`useHeldSlots`, `usePointerHold`).
