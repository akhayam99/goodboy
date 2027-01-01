# Sidebar, page rails and splits

> **Read this when** you draw the sidebar, a rail inside a page or a handle that
> resizes. **Not for** what each place is for (see
> [docs/navigation.md](../../../docs/navigation.md)) or the row of a session
> (see [session-row.md](session-row.md)).

## The left column

`AppShell` takes the sidebar in `leftRail`, and `app/components/ShellLeft/`
fills it with `ShellRail` in its `sidebar` form: the workspace head, New
session, the places, the sessions and the foot. What each row is for and what it
signals is owned by
[docs/navigation/surfaces.md](../../../docs/navigation/surfaces.md).

It is 232px wide by default, drags between 200 and 400 and keeps its width
(`shellRailGeometry`, `SIDEBAR_WIDTH_STORAGE_KEY`). One top bar toggle hides it,
with no peek overlay. Its top is padded by `SHELL_RAIL_EDGE_PX` and its foot is
not (`SHELL_RAIL_FOOT_PX` is 0), so the last row ends on the sheet's bottom
edge, the way the last control of the top bar ends on the sheet's right edge.

`SidebarSection` heads a group with an `Eyebrow`, never a line, and with no
label for the places (`isLabelShown={false}` leaves a 12px gap). It takes
`scroll="cap"` for a bounded list and `scroll="fill"` for the one region that
takes the room left, on `ScrollFade`. Icons, labels and session names start on
one x. The rows draw their hover, selection and motion once, from
`SelectableRow`: a feature never adds a transition class to them.
`places-rail.test.tsx` reads the order and the width.

## Shell rail

`ShellRailItem` is a 32px row: a 12px icon, its name in `text-ui` and at most
one mark at its end, which is a count, a warning `CountBadge` for what needs
you, the quiet `unread` dot or a download percent. The mark's words join the
item's name (`Board, 3 need you`), and the full accessible name stays when a
shorter word is shown. The tooltip says the meaning and the shortcut. `isQuiet`
draws a reference place in the hint tone at rest. Arrow up and down, Home and
End move focus between the rows.

The current place takes `aria-current="page"` and the light pill
(`place-pill`), the one row of the column that does, with its icon in the pill's
ink. While a session is open its own row is the pill and no place is lit.

`PinnedRow` draws a session, pinned (`kind="pinned"`) or open (`kind="open"`):
the title that truncates, then its `StatusMark` at the right end. A session with
nothing to say gives that room to its name. A session on the stage takes the
soft fill and a position glyph (`PinnedPlaceGlyph`), an Option click opens it
beside and a drag lifts it into the stage.

**The foot** is Accounts, Settings, an Update row while one waits, and the
profile row: the name the user typed, or **About you**. With a name its
`leading` is an `Avatar` in its `tone` look, one or two initials on a tone
chosen from the name (`initialsOf`, `personToneOf`), and the neutral person
glyph without one, never the brand mark. An update adds one more row above the
profile row and never replaces it: `tint="primary"` paints it `primary-subtle`
with `primary` text (`danger` on `danger-subtle` when it failed), `isEdged` adds
a `primary-edge` ring once the update is ready, and the `ring` mark shows the
download percent. The card it opens goes to the right of the sidebar through
`placeFloating`. The `rail-foot-*` scenes show every state.

## Page rails

A list that belongs to a page (Chat's chats, the chapters of the Guide, the
releases, the files of a branch) uses `StudioRailLayout` with
`placement="page"`: the rail sits on the page background and the resize handle
draws the only line between it and the detail. A page rail is 288 wide
(`standard`), resizes between 220 and 420 unless the page passes `min` and
`max`, and can take `railHeader` (Settings' search) plus `onCollapsedChange`,
which puts the fold control first in the first row, at its top-left, named "Hide
<rail name>". `rail={null}` draws no rail at all, for a page with nothing to
list (Chat before its first chat). A rail folds on ⌥⌘B (`useInnerColumn`). A
folded rail keeps a 44px strip with "Show <rail name>" at the fold control's x
and height, and the page's `foldedActions` under it. The page owns the folded
state through `useStudioRailFold` (remembered per surface, and forced under
880px of page, measured by `StudioRailLayout` itself; Show then opens the list
over the page).

Every filter trigger renders through `FilterButton`: a 28px secondary button
with the lines icon (`ListFilter`) and the count of active filters, opening the
facets in a popover. `filter-triggers.test.ts` allows only the icon-only `xs`
triggers it lists, and that list only falls.

## Resize handles

### One handle sizes every split

`SplitHandle` is the only resize primitive, for columns and for rows. Its `side`
names where the panel it sizes sits: `left` and `right` make a 6px vertical bar
that follows the pointer's x, `top` and `bottom` a 6px horizontal bar that
follows its y. The handle's edge follows the pointer one to one, so the panel's
far edge (the window side of a right panel) stays where it is. A focused handle
moves 8px per arrow on its own axis, 32 with Shift; a double click returns the
base size. It is a `separator` with the matching `aria-orientation` and its min,
max and current size as values, updated live during a drag. While a drag runs
the body carries `SPLIT_DRAG_ATTRIBUTE` with the axis, so a native web page in
the window hides under its cover and is placed once at the release. The handle
reads its bounds and callbacks from a ref, so a parent render mid drag keeps the
drag, the cursor and the mark.
