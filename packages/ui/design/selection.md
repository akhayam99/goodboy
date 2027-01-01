# Selected rows, tabs and segments

> **Read this when** you draw a selected row, a tab strip, a segmented filter or
> a row with buttons of its own. **Not for** a list of records (see
> [lists.md](lists.md)) or a menu (see [menus.md](menus.md)).

## Selected rows

A selected row on the page has one treatment: `bg-selected`, foreground text and
medium weight, driven by `data-selected` (`selectedRow.ts`, used by
`SelectableRow`). `SegmentedTabs` is the one exception, because a segment that
only darkens read as disabled in light mode: a `fill` track, and the active
segment raised on it (`bg-segment-active`, white in light with a soft
`segment-edge`, white 13% in dark with no edge). A selected nav entry also
lights its icon in its own kind color, never the label: `selectedIconClass`
(`SelectableRow selectedIconTone`, a pressed session tool) over one function,
`navEntryToneOf`, which reads the icon's `CONCEPT_TONE` (Agents and Auto agents
primary, Artifacts draft, questions warning, files and comments info, checks
success) and falls back to `primary` for an entry with no kind color (Overview,
Terminal, Settings).

A selected row adds no hover wash on top of `bg-selected`
(`data-[selected=true]:hover:bg-selected`), and faint text inside it reads as
muted (`[data-selected='true'] .text-faint-foreground` in `styles.css`), so
every line of a selected row clears 4.5:1 on every surface step in both themes.
A tinted chip keeps its rest fill at hover and draws its ring stronger
(`hoverRing`); a tone's `hoverBg` is the neutral `bg-hover` overlay, never a
stronger tint, because a 20% tint under tone text fell under 4.5:1. Text never
takes an `opacity-*` step: a quiet model label is the muted variant of
`RoutingLabel` (name in `muted-foreground`, provider mark in its color). The
composed cases (tint, selected row) live in `token-contrast-floor.test.ts`,
Composed contrast.

### You are here is one light pill

The left column says where you are with `place-pill` (`SelectableRow
selectedLook="place"`): a solid light fill (`pill`, near white in dark, white
with a hairline in light) with dark ink (`on-pill`) and no weight change. It is
the brightest thing in the window, so there is one, always one, and nothing else
uses that look (`railRowOf` gives every page one row). The pill is light in both
themes, so everything inside it reads the light palette: `place-pill` swaps the
grays and the tones for its subtree (`place-pill.test.ts`). Keyboard focus draws
the ring inside the pill, as on every row of the column, so the scroll edge of
the list never cuts it.

A row that holds its own links or buttons is `InteractiveRow`: one overlay
button stretched over the row opens it, and the inner controls sit above it. A
card shaped row passes `radius="lg"` so the focus ring follows its corners. A
`role="button"` div with its own key handler and propagation stopping is not
another pattern. A rail entry is a `SelectableRow`; the row never indents
itself. The Settings navigation rows are one 28px line of icon and word
(`SettingsNavRow` in the desktop app), a 6px `StatusDot` at the end names a row
that needs attention, and the sentence lives on the page.

## Tabs and segments

`PageTabs` is the page tab row. It draws its own 36px row (no `SegmentedTabs`,
no underline, no hairline): 28px pill tabs, each a label with its count beside
it as a quiet number. The row reaches 12px out to the left, so the first label
starts on the edge of the title and the fill grows outward. One `bg-selected`
fill under the selected tab that slides there on `--ease-settle` over
`--duration-settle` (it follows the tab's box through a resize observer, so a
count or a live dot that changes a width moves it too, it never slides on first
paint, and reduced motion swaps it at once). The row is a `tablist` with roving
focus: Left, Right, Home and End select and focus, a disabled tab is skipped. A
label over 200px truncates with its name in a tooltip, and the row scrolls the
selected tab into view. Every page tab row (session, branch, Connections,
Impact, Workflows, Meeting) is this one primitive, and there is no underline
variant. A folded session head shows the current tab as a quiet `bg-selected`
pill after the title. Tabs change what the page is and sit under the page title;
the boxed `SegmentedTabs` filters what a page lists. A page never stacks two
boxed groups.

`SegmentedTabs` has three sizes: `xs` (28px strip, for a header row that also
holds the title and actions), `sm` (36px) and `md`; the tablist carries
`data-size` so a test can check it against its neighbours. The track hugs its
tabs (`w-fit`) unless it `fill`s the row. A count badge (a string or a number)
never reads 0 and never sits on the selected tab, where the list under it
already shows the rows; a node badge (a changed dot) stays; a caller shows the
switch only when two or more options have content (one option is a disabled
select, not a switch), and never inside a pane. No ring and no primary tint mark
a selection; the focus ring stays the only ring, so focus and selection read
apart. An option with a `node` draws its own tabs (the terminals of the Terminal
dock, each with a close button). Then the track is no tablist: a hidden tablist
owns the plain tabs through `aria-owns`, and the node owns its tabs the same
way, so no button or status dot ever sits inside a tablist.

### Tabs and counts

Moving between the pages of one object is `PageTabs`, pills with a sliding fill,
in the tab row. A `SegmentedTabs` pill is only a filter or a mode inside a page,
at one size in a panel. A count on a tab stays when the tab is picked. Counts
have two looks: `CountBadge`, a tone dot with the number beside it, for
attention (the bar, a corner dot, a filter, "N similar") and a muted
`tabular-nums` number for tabs, groups and facets (`MutedCount`, which
`SegmentedTabs` draws for a number badge and `FacetRow` for its count). Groups
and facets hide 0, never 1. The tone of a session count (Needs you in amber)
stays.

`ChoiceRows` is the compact choice of a decision in a chat: numbered rows, one
marked ([controls.md](../design/controls.md#decisions)).
