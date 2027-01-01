# Week grid

> **Read this when** you change the Week or Day view of the Calendar. **Not
> for** a list of records (see [lists.md](lists.md)).

## Week grid

`WeekGrid` draws one to seven day columns on a real hour axis. The geometry
tokens live in `calendarGeometry.ts` (`CAL_HOUR_PX` 64, `CAL_GUTTER_PX` 52,
`CAL_COL_MIN_PX` 112, `CAL_LANE_MIN_PX` 240, `CAL_BLOCK_MIN_PX` 20,
`CAL_MORE_WIDE_PX` 26). The page hands it its pixel `width`; a column never gets
under the floor because `calendarFitOf` drops days first: 7 days from 724px, 5
from 612, 3 from 400, 1 below, and an empty weekend at half width or hidden.

The head sticks to the top of the one `ScrollFade`: each day as its weekday in
`text-meta` and its date in `text-heading` inside a 24px circle, filled
`bg-primary-solid` for today, then an All day row of 18px full radius pills
tinted like the blocks. The gutter carries one `text-chip` label per hour and the
now time in an 18px `bg-primary-solid` chip, which hides the hour label under
it. A day column is a named region with a faint hour line per hour (42% of
`border-soft`), no half hour line, a weekend tint (`--cal-weekend`) and a 4.5%
primary tint for today. The now line is 1px `bg-primary` across every day, full
over today with its 7px dot and at 30% over the others; it sits behind the
blocks, so it never crosses the time of a card. `danger` never marks time.

A meeting block sits at its start and spans its length at 64px an hour. It has
no border: a flat tint of its identity colour (`--cal-tint`, 30% dark and 21%
light, `--cal-tint-past` 14% and 11%, `--cal-tint-selected` for the open one)
over `bg-background`, a 3px bar on the left, and a 1px `bg-background` ring that
separates stacked blocks. The block is one shape: the fill, the radius, the ring
and the outline all sit on the list item, and the label is only text on it. The
label of a tall block sticks under the day head while the block scrolls by.
Under a block that covers it, the label takes only the room above: one line, no
cut second line. The day head is opaque, so no hour label shows through. The
title is 13/16 at weight 500 and wraps to two lines when the block is tall
enough; the time sits on its own `text-meta` line (tabular, muted) from 44px of
height, and follows the title when the block is shorter. A block up to 34px tall
is one row with no fill, and takes the fill only when it overlaps another block
or is selected. A lane under 104px drops the inline time. The state is a dot
mark with a tooltip, never a word. `hasCallLink` draws the link mark at rest,
and transcript and report marks follow the time; marks drop under 60px of lane.
`isJoinable` with `onJoin` draws Join on a block over 42px tall and 176px of
lane. `phase` and `reply` set the look through `blockLookOf`: past is the
lighter tint with `muted-foreground` text and a bar at 55% (never an opacity on
the block), live is a `primary` tint and bar with a pulse and Join, soon a
`warning` tint and bar with its minutes and Join, waiting and maybe are diagonal
stripes in the identity colour with a 1px outline and a full bar, declined and
cancelled are struck, with no fill and a muted bar. A block with `isBand` (busy
and focus time) is a neutral band the full width of the day behind the meetings:
it never takes a lane, it names itself only where no meeting covers it, and its
tooltip says the rest. `blockLayoutOf` places the meetings by the `overlap` mode
of the fit. In Week blocks that overlap stack: the first takes the column, the
second sits above it 16px to the right (6px in a column under 140px) and ends on
the same edge, and it drops up to 24px so the title of the first stays whole.
Past two, a `+N` pill (26px wide, 20px in a narrow column) sits at the top of
the pile, 4px from it. In Day blocks sit in lanes of at least 240px, four at
most, with the same pill for the rest. The pill and the all day `+N` are one
primitive, `WeekGridMoreButton`: it owns an anchored popover of 328px that
`renderMore` fills, and closes on a pick. With `onSelect` each block is a button
named by its `ariaLabel` that hands back its element, and `selectedKey` marks
the open one. A day's `lines` are reminders: 22px tall, a bell and a title in a
1px outline, drawn once `onSelectLine` is passed. A line has no length, so it
never takes a lane from a meeting. Alone it runs the width of the day. Where it
meets a meeting or a band, those give up room at the right edge: 24px in a week
column, where only the bell shows, and 220px from a column of 480px. The
viewport opens at `scrollToMinute` and again when `scrollKey` changes. The
Calendar Week and Day views are its one reader; scenes `week-grid-dark` and
`week-grid-light` show it.
