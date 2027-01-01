# Sidebar, page rails and splits

> **Read this when** you draw the sidebar, a rail inside a page or a handle that resizes. **Not for** what each place is for (see [docs/navigation.md](../../../docs/navigation.md)) or the row of a session (see [session-row.md](session-row.md)).

## The left column

`AppShell` takes the sidebar in `leftRail`, and `app/components/ShellLeft/`
fills it with `ShellRail`: the workspace head (`WorkspaceIdentityRow`), New
session, the places, the sessions and the foot. Its content and signals are
owned by [docs/navigation/surfaces.md](../../../docs/navigation/surfaces.md).

`ShellRail` in its `sidebar` form is 232px wide by default, drags between 200
and 400 and keeps its width (`shellRailGeometry`, `useLeftRailResize`). The
sidebar pads its top by `SHELL_RAIL_EDGE_PX` and has no foot padding
(`SHELL_RAIL_FOOT_PX` is 0), so the last row ends on the sheet's bottom edge,
the way the last control of the top bar ends on the sheet's right edge.
`ShellRailItem` keeps the full accessible name when a shorter word is shown. One
top bar toggle hides it, with no peek overlay.

A studio is a page in the main slot, inside the content sheet beside the live
places rail. `StudioFrame` with `placement="content"` draws its band on that
sheet. Settings keeps its scopes in a page rail beside its detail.

**Sessions open from the sidebar.** `PinnedSessions` and `OpenSessions` list
them, Pinned first, then the open ones, newest activity first. While a session
is open its own row is the light pill and no place is lit. Its pages are tabs
below the title, replaced by one back button on a detail: see [the session page
tabs](../../../docs/navigation/session-rail.md).

The sidebar is `ShellRail` in its `sidebar` form: one column of rows, 232px wide
by default and 200 to 400 by drag, saved in `SIDEBAR_WIDTH_STORAGE_KEY`
(`SidebarRow`, 32px, the icon, the name, one mark at the end), sectioned by
`SidebarSection` (an `Eyebrow`, never a line, and no label for the places:
`isLabelShown={false}` leaves a 12px gap). Icons, labels and session names start
on one x. An item's tooltip is its name and its one-sentence meaning. A pinned
session is a `PinnedRow`: a readable title that truncates, then the `StatusMark`
of its state at the right end; a session with nothing to say gives that room to
its name. The open one is the pill. The same row lists the open sessions under
the Sessions section (`kind="open"`). `SidebarSection` takes `scroll="cap"` for
a bounded list and `scroll="fill"` for the one region that takes the room left,
on `ScrollFade`. The rows draw their hover, selection and motion once, from
`SelectableRow`; a feature never adds a transition class to them.
`places-rail.test.tsx` reads the order and the width in the `r4-column-dark` and
`r4-column-light` scenes.

The foot of the sidebar is Accounts, Settings, an Update row while one waits,
and the profile row. The profile row is a `ShellRailItem` with the neutral
`CircleUser` glyph and the name the user typed, or **About you**; with a name
the row's `leading` is an `Avatar` in its `tone` look: a round tile with one or
two uppercase initials and a tone chosen from the name (`initialsOf`,
`personToneOf`), the neutral person glyph while there is no name; never the
brand mark. It opens About you on the Workspace page. The sidebar has no foot
padding (`SHELL_RAIL_FOOT_PX` is 0), so the profile row ends on the content
sheet's bottom edge. An update adds one more `ShellRailItem` above the profile
row and never replaces it: `tint="primary"` paints the row `primary-subtle` with
`primary` text (`danger` on `danger-subtle` when it failed), `isEdged` adds a
`primary-edge` ring once the update is ready, and the `ring` mark shows the
download percent at the row's end. The card it opens goes to the right of the
sidebar through `placeFloating`, 12px inside the window. `useRailFootEffects`
holds the restart-when-idle and the onboarding re-read. `rail-foot-*` scenes
show the rest state and the six update states. One top bar toggle hides the
sidebar.

## Shell rail

`ShellRail` (in its `sidebar` form) and `ShellRailItem` draw the shell's left
column. An item is a 32px row: a 12px icon, its name in `text-ui` and one mark
at the end. `SidebarSection` heads a group with an `Eyebrow`, and `PinnedRow`
draws a session as a truncated title with its `StatusMark` at the right end; a
session on the stage takes the soft fill and a position glyph
(`PinnedPlaceGlyph`: left, right, above or below), an Option click opens it
beside and a drag lifts it into the stage. The current place takes
`aria-current="page"` and the light pill (`place-pill`), the one row of the
column that does, with its icon in the pill's ink. A tool that is open takes
`aria-pressed`, the selected row and the caller's icon tone. An item carries at
most one mark at its end: a count, a warning `CountBadge` for what needs you,
the quiet `unread` dot, or a download percent. The mark's words join the item's
name (`Board, 3 need you`). A row shows a tooltip with the meaning and the
shortcut. The width is in [layout.md](#the-left-column). `isQuiet`
draws a reference place in the hint tone at rest. Arrow up and down, Home and
End move focus between the rows of one sidebar. The sidebar itself is
`ShellLeft`, in `AppShell`'s `leftRail` slot.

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

**One handle sizes every split.** `SplitHandle` is the only resize primitive,
for columns and for rows. Its `side` names where the panel it sizes sits: `left`
and `right` make a 6px vertical bar that follows the pointer's x, `top` and
`bottom` a 6px horizontal bar that follows its y. The handle's edge follows the
pointer one to one, so the panel's far edge (the window side of a right panel)
stays where it is. A focused handle moves 8px per arrow on its own axis, 32 with
Shift; a double click returns the base size. It is a `separator` with the
matching `aria-orientation` and its min, max and current size as values, updated
live during a drag. While a drag runs the body carries `SPLIT_DRAG_ATTRIBUTE`
with the axis, so a native web page in the window hides under its cover and is
placed once at the release. The handle reads its bounds and callbacks from a
ref, so a parent render mid drag keeps the drag, the cursor and the mark.
