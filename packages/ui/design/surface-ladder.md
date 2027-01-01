# Surfaces, borders and elevation

> **Read this when** you choose a background, a border, a radius, a shadow or a
> layer, or you touch the glass material. **Not for** a colour that says
> something (see [color.md](color.md)) or where a popover opens (see
> [floating.md](floating.md)).

## Surface ladder

Six opaque roles, from the back of the window to the eye. Components step
between them instead of mixing one surface through opacity.

| step | role     | class           | holds                                                 |
| ---- | -------- | --------------- | ----------------------------------------------------- |
| 0    | chrome   | `bg-chrome`     | the app frame: top bar, footer, left column and rail  |
| 1    | sheet    | `bg-background` | the content sheet, a studio's detail, viewer dialogs  |
| 2    | panel    | `bg-subtle`     | grouped content on the sheet                          |
| 2b   | nested   | `bg-nested`     | a row inside a panel or a card                        |
| 3    | inset    | `bg-muted`      | opaque rails, highlighted code rows                   |
| 4    | raised   | `bg-elevated`   | a card on a band                                      |
| 5    | floating | `bg-floating`   | popovers, menus, centred dialogs, toasts, the palette |
| 6    | tooltip  | `bg-floating`   | the label tooltip, one line on the floating surface   |

The neutrals are one cool gray scale (hue 264, chroma under 0.014), twelve
steps per theme in `--gray-1` to `--gray-12`, and the surface and text tokens
take their values from it. Dark mode brightens one step at a time, at least
1.04:1 between neighbours. Light mode is ink on paper, read on two axes. On the
elevation axis (what sits in front) chrome < content < raised = floating:
nothing is brighter than white, so above raised the lift is `shadow-lg`, whose
first layer is a 1px ring. On the nesting axis (what sits inside) content >
panel > inset: the deeper, the darker. The sheet sits near white (`0.984`) and
the chrome (`0.94`) clearly under it, so the left column reads as a frame and
the white pill stands on it; panel and inset step down from the sheet at 1.04:1
or more (`token-contrast-floor.test.ts`). Nothing on the page has a shadow.

Each level has one cue and never two. A row inside a panel or a card paints
`bg-nested`, a veil over whatever holds it: white at 4% in dark, so the row
lifts above the panel instead of sinking to the sheet, and ink at 3.5% in
light. A text field inside a panel keeps `bg-background`: it is a well, not a
row.

Every shadow step (`shadow-md` to `shadow-xl`, for what floats or is dragged)
reads a per-theme `--elevation-*` variable. Tailwind writes a theme shadow into
its utility, so a light value declared under the same name would never reach the
class; the indirection is what lets light draw its own shadows, cool ink at 6 to
18% instead of the dark black.

The window backdrop is step 0 and flat: `bg-backdrop` paints `chrome` under the
top bar and the left column, and only `AppShell` (and the c02 levels scene that
stands in for it) paints it; the sheet, the session rail and every drawer stay
opaque and flat. The boot splash and the first run page that follows it paint
`bg-backdrop-cover`, the same chrome, so the handoff has no seam. No glow sits
behind the window, unless the glass material is on. On macOS the window is clear
over the native sidebar material (`transparent` and `windowEffects` in
`tauri.conf.json`, which needs `macOSPrivateApi`); the boot marks the root
`data-vibrancy`, and in glass the root goes clear and `bg-backdrop` paints
`--material-canvas`, a tint over that material, so the desktop shows through
blurred. Without glass, or with reduced transparency, the canvas stays opaque
chrome. A layer that only sets the canvas (a cover studio, a studio rail, the
slot behind a studio sheet) uses `bg-canvas`, which is chrome and goes clear
under vibrancy in glass, so no opaque square shows behind a rounded sheet; under
vibrancy the page under an open studio is hidden for the same reason. Only the
main window is marked `data-vibrancy`. A content sheet (the page, the detail
panel, help, a studio body) is `bg-background`: solid in both materials, one
`frame-edge` line, a 14px radius and no shadow.

### Glass material

The Glass switch in Settings, and **Turn on glass** in Search or run, put
`data-material="glass"` on the root (off by default, kept in local storage like
the theme). Glass sits in two places only: the frame (left column, top bar,
footer bar) and the layers that float (menus, popovers, tooltips, toasts,
dialogs, the voice card). Everything on the page is flat and looks the same with
glass on and off: buttons, tabs, selected rows, fields, cards and the sheet keep
their shape and their fill, and have no gloss, rim or glow. This is on purpose:
with every control shining, nothing came first.
`glass-stays-on-the-frame.test.ts` fails when a control names a material, forks
on glass or takes a resting shadow.

- **The frame.** `--material-canvas` tints the native sidebar material: near black
  at 34% in dark, near white at 74% in light. The desktop shows through and the
  text still reads. `glass-material-contrast.test.ts` runs the recipe of the macOS
  sidebar material (a fill at 80% in dark and 84% in light, then a floor or a
  ceiling) over white, black and six full colours, and holds 4.5:1 for text, at
  rest and under a hover, and 3:1 for a state mark and the focus ring. In dark a
  white desktop is the hard case: at 22% a hovered gray count fell to 4.0:1, so
  the tint is 34%.
- **The ink of the frame.** `frame-ink` on the three frame slots of `AppShell`
  gives the text there one step more: `frame-foreground`, `frame-muted` and
  `frame-faint` stand in for the three grays. It is the same with glass off.
- **The native material follows the theme of the app.** macOS picks the light or
  the dark material from the appearance of the app, so `matchNativeAppearance`
  sets it with every theme change (`null` for System). Dark text on a dark
  material, or light on light, would read at 1:1. If the window refuses, the root
  loses `data-vibrancy` and the frame turns opaque.
- `material-floating` is the fill of `FLOATING_SURFACE` (menus, tooltips,
  toasts) and of the floating `Dialog`: floating at 80% over an 18px blur with
  1.4 saturation, so it frosts the content it covers without lighting up a
  vivid wallpaper. Glass has two thicknesses and no third: this one, and
  `--material-blur-thin` (8px, 1.2) for the sticky bars over content
  (`sticky-surface`, `sticky-surface-subtle`, `sticky-surface-panel`). A popover
  grows from `--popover-origin` (its top by default, since most open under
  their trigger) and closes on the same ease-out curve it opened with, faster.
  In glass a floating layer also gets a brighter edge and a half-pixel highlight.

### The drawer surface

`drawer` sits beside the page surface, not on the ladder: a right drawer is its
own container next to the sheet and is painted one step quieter than
`background`, between `chrome` and `background` in both themes (dark
`oklch(0.174 0.004 264)`, light `oklch(0.972 0.002 264)`: the same hue and no
more chroma than `background`, so it recedes and never tints). It carries every
text token at 4.5:1 and every border at the floors of the ladder, held by
`token-contrast-floor.test.ts`. A drawer container never fakes the difference
with a border.

### Fill and idle

Two tokens are relations, not steps. `fill` is one step inside whatever parent
it sits on (white 6% in dark, ink 6% in light), so a neutral chip or a skeleton
moves the right way on any surface. The secondary button paints
`button-secondary`, a flat veil (white 7% in dark, ink 6% in light), and its
border `button-edge` is clear until More contrast draws it. `idle` is the single
grey for "not yet" and "off": pending and queued dots, an off switch track,
inactive bars. States that share it differ by shape (filled, ring, dash), never
by another opacity.

### Borders

Four borders, each with one job:

| token            | job                                                              | floor                           |
| ---------------- | ---------------------------------------------------------------- | ------------------------------- |
| `border-soft`    | decorative hairline: dividers, image frames, resting raised card | 1.2:1, 1.3:1 on raised/floating |
| `border`         | the quiet box edge: card hover, dark floating                    | 1.4:1, above `border-soft`      |
| `border-control` | fields, checkboxes, search and listbox fields, listbox ticks     | 3:1 on every step               |
| `border-strong`  | emphasis: control hover                                          | 4.5:1 on every step             |

The first three are alpha overlays of one ink (white in dark, `gray-12` in
light), never a solid value, so each keeps its floor on every step from
`chrome` to `floating`: `border-soft` at 9% and 13.5%, `border` at 15% and 20%,
`border-control` at 40% and 52%. A box reads by its quiet edge; only a control
the user acts on carries the 3:1 edge (`token-contrast-floor.test.ts`).

Three translucent tokens paint over whatever sits below them: `frame-edge`
(white 10% in dark, ink 10.5% in light) draws the content sheet and the right
drawer container at 1.2:1 or more on chrome and background, and
`scrollbar-thumb` and `scrollbar-thumb-active` clear 1.8:1 and 3:1 on
background, panel and floating.

### Sticky headers

A sticky header is a surface, never a shadow. `sticky-surface` paints the
background at 80% over `--material-blur-thin` (`blur(8px) saturate(1.2)`), so
content that passes under it shows through frosted. Page content scrolls under
the pinned back row of every `PaneShell`, a self-scrolling one included, so the
frosted row is what the reader sees there. `sticky-surface-subtle` is the light
frost (the role at 90% over the same blur) for a header on `subtle` (a drawer's
pinned title row included) and for a diff file header, which parks right under
the pinned zone, so a long diff never stacks two strong frosts on every scroll
frame. Under a session head the whole head (title row, tabs, the page's pinned
rows) is one surface: `sticky-surface-head`, the opaque `background` with no
blur, painted once by the page's `RevealRegion` overlay from the top of the head
to the bottom of its pinned rows. The head holds controls (the run settings row,
Stop, the chips), and a transcript blurred behind them made them hard to read,
so nothing shows through it; the hairline marks where content passes under. Text
on the two frosts holds 4.5:1 over any surface or half-inked text under it
(`sticky-surface.test.ts`). Under `prefers-reduced-transparency: reduce` both
frosts are the opaque role and the blur is off. A sticky header draws no
`shadow-*` and no gradient band; the only edge is the 1px `border-soft` hairline
of `ScrollFade edge="line"`, lit once content is scrolled under it. Its block
padding leaves more room below than above, from the spacing scale
(`PANE_RHYTHM.pinnedInset` is `pt-inset pb-default` for the pinned back row).
Features use the two utilities and never write their own blur, alpha or shadow.

### Clickable cards, hover and selection

A clickable card at rest carries two signals together (a fill one step above its
parent plus the hairline). Its states: hover `border`, selection `bg-selected`,
focus ring at 3:1. `token-contrast-floor.test.ts` holds the ladder order and
every floor on all six steps, and `no-token-bypass.test.ts` fails on any colour
class with no `--color-*` token behind it.

`bg-hover` and `bg-selected` are interaction overlays painted as a
background-image layer, so they stack on whatever fill the element rests on
instead of replacing it, and `cn` keeps them beside a surface class. Hover is
8.5% white in dark and 8.8% ink in light, about 19 of 255 levels on a row and on
a waiting or unread row (`warning-wash`, `primary-wash`), enough to notice while
moving down a list; selected is 13% and 12.5%, so a selected row always reads
above a hovered one. `row-hover-wash.test.ts` holds both floors. `scrim` is
reserved for modal backdrops; a drawer over the page draws none.

### More contrast

It is one switch, not a slider. `data-contrast="more"` on the root, set by
`prefers-contrast: more` or by the More contrast switch on the same Settings
page, moves the soft border to the control border value, lifts the hover and
selected washes one step, draws idle marks and disabled text at the faint text
color and the frame edge at 2:1. It overrides tokens only, in both themes;
`more-contrast-tokens.test.ts` holds the floors for each.

## Radius scale

One concentric family: an inner radius is the outer radius minus the padding
between them, so a popover at 8 with 4 of padding holds rows at 4.
`no-token-bypass.test.ts` rejects bare `rounded` and arbitrary `rounded-[Npx]`.
Bare `rounded` comes out at 3.75px on the 15px root, so it is always written
`rounded-sm`.

| token           | value | used for                                                             |
| --------------- | ----- | -------------------------------------------------------------------- |
| `rounded-frame` | 14px  | only the content sheet and the right drawer container                |
| `rounded-lg`    | 8px   | surfaces: cards, popovers, menus, bands, notices, toasts             |
| `rounded-md`    | 6px   | inputs, sidebar rows; buttons, triggers and chips are `rounded-full` |
| `rounded-sm`    | 4px   | role pill, kbd, inline code, checkbox, rows inside a popover         |
| `rounded-full`  | n/a   | buttons, icon buttons, triggers, chips, segments, page tabs, avatars |

## Elevation

Five levels plus the tooltip. A level sets surface, shadow, border and radius
together, and there is no arbitrary shadow.

| level      | surface                     | shadow      | border                        | radius                     | holds                            |
| ---------- | --------------------------- | ----------- | ----------------------------- | -------------------------- | -------------------------------- |
| 0 frame    | `chrome`                    | none        | none                          | n/a                        | top bar, left column, rail       |
| 1 sheet    | `background`                | none        | `frame-edge`                  | `frame` where chrome wraps | content, studio detail           |
| 2 band     | `subtle` (band card, panel) | none        | none                          | `lg`                       | groups, panels, board cards      |
| 3 card     | `elevated`                  | none        | `border-soft`, hover `border` | `lg`                       | a card on a band                 |
| 4 floating | `floating`                  | `shadow-lg` | `floating-edge`               | `lg`                       | popovers, menus, toasts, dialogs |
| 5 tooltip  | `floating`                  | `shadow-lg` | `border-soft`                 | `md`                       | label tooltips                   |

Outside the tooltip, `shadow-md` belongs only to a dragged card.

## z-index tokens

Named tokens in `apps/desktop/src/styles.css` under `@theme`, with keys
`--z-index-*`. Tailwind v4 turns each key into a `z-<name>` utility. The order
is a precedence chain (each layer must sit above the one below).
`docs/styling.md` owns the reasoning. This table is only the registry.

| token                        | value | who                                                                                   |
| ---------------------------- | ----- | ------------------------------------------------------------------------------------- |
| `--z-index-studio`           | 50    | the studio layer in the sheet, the peek, and the app studios over Home: never lowered |
| `--z-index-popover-backdrop` | 55    | click-catcher behind the app-global popovers                                          |
| `--z-index-onboarding`       | 60    | the first run page over a studio                                                      |
| `--z-index-drag`             | 62    | the workflow studio drag ghost                                                        |
| `--z-index-popover`          | 65    | the app-global popovers                                                               |
| `--z-index-command-palette`  | 70    | ⌘K, which fires whatever else is open                                                 |
| `--z-index-tooltip`          | 75    | triggerable from inside a popover or the palette                                      |
| `--z-index-toast`            | 85    | the toast stack                                                                       |
| `--z-index-lightbox`         | 90    | the image lightbox, above everything z-indexed                                        |
| `--z-index-boot`             | 95    | the boot splash fade-out cover, above everything z-indexed                            |
| (native `<dialog>`)          | n/a   | the browser's top layer, above every z-indexed element                                |

A popover opened from inside the command palette does not need a higher token.
`PopoverPortalProvider` gives `useDropdown` a portal target inside the
palette's own layer, so the popover stacks at `z-popover` within the palette's
`z-command-palette` context and renders above its panel.

`useDropdown` also holds an escape layer while its popover is open, so Esc closes
the popover before whatever it opened from, and it returns focus to the trigger
when Esc closed it from inside. Pass `isEscapeEnabled: false` only when the
surface must keep Esc for itself.

A press inside a popover opened from within another popover (a `Listbox` in an
`AnchoredPopover`) counts as inside the outer one, so choosing an option does not
close it. `AnchoredPopover` marks the press on its surface through
`dropdown.markPress`, and React carries it across the portal; a press outside
both still closes both.
