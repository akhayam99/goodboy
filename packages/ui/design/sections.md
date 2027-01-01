# Sections inside a page

> **Read this when** you group content: a section heading, a band, striped rows,
> a fold or clamped prose. **Not for** the gap values (see
> [spacing.md](spacing.md)) or the actions of a section (see
> [actions.md](actions.md)).

## Section rhythm

`PANE_RHYTHM.stack` separates peer sections. `Divider` separates app chrome from
content, never content from content: [docs/styling.md](../../../docs/styling.md)
owns the rule. Section children do not add margins. `SectionHeader` is the
standard section heading, with an optional description. The eyebrow size is the
default for every surface. `size="page"` is only for a document whose body is
prose the reader came for, such as the guide or a creation flow's form sections.
Description copy comes only through `hint`, so its size and muted tone stay
matched to the heading grade.

### One page, one section header

The sections of a page all open with `SectionHeader` at `headingLevel={2}`: the
eyebrow, an optional count in `meta`, the section's one control in `action` and
its one line of explanation in `hint`. A section never builds its own heading
from a `h2` and type classes.

### The outline is independent of the grade

`headingLevel` turns an eyebrow-grade label into an `h2` or `h3`. So a pane
section keeps its place in the document outline without taking the page grade. A
section that needs a heading does not need bigger type because of that.

### A group of rows that belong together under one name is a `Band`

The band is `bg-fill` and `rounded-lg`, with 4px of padding (`inset="rows"`) or
12px for prose (`inset="content"`). `fill` and not `subtle`: `subtle` on the
sheet is 1.06:1 and does not read, `fill` is 1.17:1 in dark and 1.12:1 in light,
and because it is relative to its parent it steps down on its own inside a
drawer. The section keeps its eyebrow **outside** the band (`label`, with the
same `icon`, `hint`, `action` and `headingLevel` slots `SectionHeader` gives). A
group inside a section names itself on the band's first row (`groupLabel`), in
sentence case on `text-meta` medium muted. A group of one row drops its label.
Rows inside are `BandRow`: `rounded-sm` (8 minus 4, concentric) with `bg-hover`
when they act. Bands of one block stack 8px apart (`gap-tight`), sections 32px
(`gap-section`).

Use a band where something is configured in groups: defaults, the provider
page, settings, a tool's detail, skills. Never on a navigation or selection
list (sidebar, Tasks, facet rail, popover, palette: there the background means
hover and selection), never in a creation flow, never in a card or in another
band (`Band` throws when nested), never together with a border or a divider.

### A table read across columns stripes its rows

From five rows up (`STRIPED_MIN_ROWS`), even rows take `bg-fill` with
`rounded-sm` at the ends, under an eyebrow header with no line and no divider
between rows. A `<table>` takes `STRIPED_TABLE` (separate borders, so cells can
round) and each `<tr>` takes `STRIPED_ROW`, which paints the cells; row hover
goes on the cells too (`hover:[&>*]:bg-hover`). A list of row elements takes
`STRIPED_LIST` on the container; a list whose items wrap a row and an inline
confirm takes `STRIPED_BLOCK_LIST`, which paints only the row.

### Labels and dividers

A metadata line is not a section and does not get a band.

`Eyebrow` is a label primitive for metadata, statistics and small internal
groups. Every label is sentence case, the eyebrow included: no label is
uppercase or tracked. A section label renders `Eyebrow` (inside a heading
element when it titles a region), never a hand-made `uppercase tracking-*` span.
Chips and badges use sentence case: `Chip` has no uppercase option, and a status
or kind chip has a sentence-case label. Arbitrary `tracking-[…]` values are
rejected (`uppercase-label-uses-eyebrow.test.ts`). `Eyebrow` does not replace
`SectionHeader` when a section also needs an action or description. `FieldRow`
owns a form field's label, help copy and control alignment. It does not title a
section. Its `marker` slot sits right after the label (the Reset button of
workspace settings, shown only while the value differs from the default) and its
`menu` slot right after the control, or at the end of the label line when the
row is `stacked` and the control spans the width. Inside a `Band` its rows sit
on an 8px rhythm, so a marker, a menu or a wider control never makes one row
look taller than its neighbour. When these roles overlap, `SectionHeader` wins
for the section, and then `FieldRow` labels the controls inside it. `Divider` is
a sibling between chrome and content, never decoration after every heading or
field, and never a separator between two pieces of content: use `gap`, a `Band`,
or a labeled rule like `Eyebrow` instead.

## Prose disclosure

`ClampedProse` is the only multi-line prose clamp. It accepts one to six lines,
renders the text as preview markdown, and shows the complete text in place
through Show more and Show less. Do not apply `line-clamp-*` directly to prose,
and do not slice a display string. Single-line identity labels may use
`truncate` when their full value is available from the focused object or an
accessible disclosure.

Artifacts exempted by `DESIGN.md`, including the text of an open question, never
use `ClampedProse`.
