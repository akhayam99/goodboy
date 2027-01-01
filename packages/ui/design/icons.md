# Icon sizes and status marks

> **Read this when** you size an icon or draw the mark of a state, a progress
> ring or a usage gauge. **Not for** which glyph a concept owns (see
> [iconography.md](../../../docs/iconography.md)).

## Icon ladder and row scale

An icon is one of five sizes, `ICON_SIZE` in `packages/ui/src/iconSize.ts`
(imported from `@goodboy/ui`, never re-exported from a domain file), and nothing
else: no numeric `size=` on an icon, in a prop, a default parameter or a
ternary. `icon-size-uses-a-token.test.ts` scans the app and `packages/ui`. An
icon never shrinks in a flex row (the base layer sets `flex-shrink: 0` on every
`svg`). Beside text that can wrap, the row is `items-start` and the icon sits in
a `h-[1lh]` box, so it lines up with the first line.

| token               | px  | used for                                                  |
| ------------------- | --- | --------------------------------------------------------- |
| `ICON_SIZE.mark`    | 10  | a glyph inside a chip, a dot, the xs and 3xs controls     |
| `ICON_SIZE.row`     | 12  | the leading or trailing glyph of a row, a trigger chevron |
| `ICON_SIZE.control` | 14  | buttons, menu triggers, rail tabs, form adornments        |
| `ICON_SIZE.notice`  | 16  | the tone icon of a `Notice`, the `DogMascot` default      |
| `ICON_SIZE.hero`    | 18  | empty states, studio headers, choice tiles                |

Weight is one rule, `ICON_WEIGHT` in the same file: bold at `mark` and `row` and
on a check mark, regular at `control`, `notice` and `hero`, so every icon draws
a line about 1px wide. Bold is drawn as the regular outline widened by a round
stroke ([iconography.md](../../../docs/iconography.md#drawing-a-glyph)). A call
site passes the token, never a literal; `iconWeightOf({ size })` picks it from
the size, and `IconButton` uses it.

One size per place, so a column never mixes sizes:

| Place                                        | Size      | Notes                                    |
| -------------------------------------------- | --------- | ---------------------------------------- |
| Sidebar rows (New session, places, Settings) | `row`     | `ShellRailItem` in its `sidebar` form    |
| Sessions row trailing marks                  | `row`     | `StatusMark` glyphs in the 16px box      |
| Footer tools (`RAIL_TOOLS`)                  | `row`     | icon beside its name, in a 28px button   |
| Page and session header actions              | `control` | `IconButton` `sm` and `md`               |
| List and table rows                          | `row`     | leading and trailing glyphs              |
| State icon of an Overview row                | `notice`  | Next, Branches and the marks of Activity |

## Status marks

`StatusMark` (`packages/ui/src/components/StatusMark/`) is the one trailing mark
of a session row: every Sessions row and switcher row draw it, and other
surfaces take it as they move to it. It is one 16px box (`size-4`), the drawing
centred in it on both axes, and one mark per box: never a glyph inside a second
ring, never a dot on its corner. The spec is `{ kind: 'state', state }`, `{
kind: 'dot', tone }`, `{ kind: 'count', tone, text }` `{ kind: 'share', part,
whole }` or `{ kind: 'empty' }`; `label` names it (`role="img"`), otherwise it
is hidden from the reader. `STATUS_MARK_DRAWING` in `statusMarkSpec.ts` is the
table.

| Family        | Meaning        | Mark       | Drawing                                       | Tone                                      |
| ------------- | -------------- | ---------- | --------------------------------------------- | ----------------------------------------- |
| Ring          | still moving   | `running`  | 12px ring, info arc turns (`spin-border`)     | info                                      |
| Ring          | still moving   | `merging`  | 12px ring, primary arc turns                  | primary                                   |
| Ring          | not started    | `queued`   | `CircleDashed`                                | faint                                     |
| Bare glyph    | asks you       | `question` | `MessageCircleQuestionMark`                   | warning                                   |
| Bare glyph    | asks you       | `approval` | `Hand`                                        | warning                                   |
| Bare glyph    | asks you       | `budget`   | `Wallet`                                      | warning                                   |
| Bare glyph    | asks you       | `alert`    | `TriangleAlert`                               | warning                                   |
| Bare glyph    | asks you       | `ready`    | `Play`                                        | warning                                   |
| Circled glyph | settled        | `failed`   | `CircleX`                                     | danger                                    |
| Circled glyph | settled        | `done`     | `CircleCheck`                                 | success                                   |
| Circled glyph | settled        | `approved` | `CircleCheck`                                 | success                                   |
| Circled glyph | settled        | `merged`   | `CircleCheck`                                 | merged                                    |
| Circled glyph | settled        | `closed`   | `CircleSlash`                                 | faint                                     |
| Circled glyph | settled        | `stopped`  | `CircleStop`                                  | muted                                     |
| Circled glyph | settled        | `skipped`  | `CircleMinus`                                 | faint                                     |
| Dot           | something new  | `dot`      | 6px dot                                       | unread, primary, warning, danger, neutral |
| Count         | how many       | `count`    | the number alone, `text-chip` tabular, no dot | warning, danger, or faint for neutral     |
| Share         | how far along  | `share`    | a disc filled by the part that is merged      | merged                                    |
| Empty         | nothing to say | `empty`    | the empty box, so titles keep one right edge  |                                           |

The circle carries meaning only where something moves: a ring is progress. A
mark that asks you is one bare glyph in warning; a settled outcome is a single
circled glyph, the circle part of the glyph, never a container. Glyphs are
`ICON_SIZE.row` with the row weight.

A session row picks one mark (`sessionMarkOf`): what asks you or failed, then
running, then the unread dot, then the settled glyph, then the share of its pull
requests that are merged, then empty. The sidebar draws it calmer
(`columnMarkOf`). A place on the rail picks one (`railMarkOf`): Board's
needs-you count, Team's count, Tasks' unread dot, else nothing.

A row of an activity log does not take a `StatusMark`: its state is the
`WorkNode` on the rail, drawn with the quiet look, and the row is an
`ActivityRow` ([work-rows.md](work-rows.md#quiet-nodes)).

One glyph has one import spelling, the one `conceptIcons.ts` uses
(`TriangleAlert`, `CircleAlert`, `CircleX`, `CircleCheck`,
`SquareArrowOutUpRight`). `lucide-one-spelling-per-glyph.test.ts` fails on the
old aliases. Three glyphs mean failure, each in one place: `CircleAlert` for a
`Notice` of tone danger, `TriangleAlert` for a danger zone, `CircleX` for a
failed run. `ArrowUpRight` means open in a larger view (a drawer's open as page)
and is never an external link: that is `SquareArrowOutUpRight`.

A brand mark (`DogMascot`, `IntegrationGlyph`, `BrandGlyph`) takes its own pixel
size and is not an icon here. A row, one line or a menu row, is 24, 28, 32, 36,
40 or 48px high, and a resized row keeps its hover and focus states
(`ROW_INTERACTIVE`). `row-heights-on-the-scale.test.ts` fails on a height between
22 and 48px that is not on that list.

### Ring

`Ring` (`packages/ui/src/components/Ring.tsx`) is the one progress ring: a track
and a clockwise arc from the top around the children it receives, 24px by
default and any `size` for a bigger mark. It has three modes. A `fraction` from
0 to 1 draws a determinate arc that eases with `--duration-base` and
`--ease-enter`. `isIndeterminate` draws a quarter arc that turns once per
`--loop-spin` and stays still under reduced motion. A null `fraction` draws the
track alone. The `tone` is neutral, info, success, warning or danger. A feature
never draws its own ring: the usage gauge and the agent rows of a Lead chat use
this one.

### Usage gauge

`UsageGauge` (`packages/ui/src/components/UsageGauge.tsx`) is the one reading of
how much of a provider window is used: a `Ring` around the logo it receives as
children, with no text. The ring stays neutral, turns warning from 80% (the
`LIMITS_WARNING_FRACTION` of Impact) and danger when the provider is out, drawn
as a full ring. A null share draws an empty neutral ring. The caller passes the
share, the tone and a label (`role="img"`, the tooltip); the arc's easing
belongs to `Ring`, and a caller never adds its own transition. A feature never
draws its own ring.
