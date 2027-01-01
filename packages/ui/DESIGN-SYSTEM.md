# Design system

> **Read this when** you need a value of the interface (a colour, a size, a gap,
> a duration) or a primitive, and want the page that holds it. **Not for**
> judging whether a screen is right (see [DESIGN.md](../../DESIGN.md)) or for
> how to write scroll, overlays and the window grid in Tailwind (see
> [styling.md](../../docs/styling.md)).

This is the door of `@goodboy/ui`. Each page below is the only owner of its
values: read the one you need, not all of them.

## Pages

### Values

- [color.md](design/color.md): you choose a colour, a tone or a text step.
- [surface-ladder.md](design/surface-ladder.md): you choose a background, a
  border, a radius, a shadow or a z-index, or you touch the glass material.
- [type.md](design/type.md): you set text, a number or mono.
- [density.md](design/density.md): you clamp, fold or shorten something, or a
  model writes text that a person reads.
- [spacing.md](design/spacing.md): you set a gap, a padding, a row height or a
  column edge, or text has to cut.
- [icons.md](design/icons.md): you size an icon, or draw a status mark, a
  progress ring or a usage gauge.
- [motion.md](design/motion.md): you animate something or draw a loading state.
- [identity.md](design/identity.md): you draw a person, or the colour of a run,
  a workspace, a calendar or an agent role.

### Pages and sections

- [layout.md](design/layout.md): you lay out a page, its head, its column or its
  drawer.
- [shell.md](design/shell.md): you draw the sidebar, a rail inside a page or a
  resize handle.
- [sections.md](design/sections.md): you group content with a heading, a band,
  stripes or a fold.
- [empty-states.md](design/empty-states.md): a page is empty, loading or failed
  to load.
- [surfaces.md](design/surfaces.md): you change the report sheet, the pull
  request page or the workspace chat.

### Controls and actions

- [controls.md](design/controls.md): you build a button, a chip, a field, a
  switch, a decision or a question card, or you print a key.
- [actions.md](design/actions.md): you place a button, a header action, a
  confirm, a row verb or a selection bar, or you choose its intent.
- [forms.md](design/forms.md): you build a form, a field error or a comment box.
- [menus.md](design/menus.md): you build a select, a picker or a menu.
- [selection.md](design/selection.md): you draw a selected row, page tabs or a
  segmented filter.
- [feedback.md](design/feedback.md): you answer a click, show a notice or a
  toast, or show an agent's work on an item.

### Lists and work

- [lists.md](design/lists.md): you draw a list of records, a table, a count, a
  stat card or a duration.
- [rail-and-work.md](design/rail-and-work.md): you draw the Activity feed, its
  lanes, the history graph or the plan of a workflow.
- [work-rows.md](design/work-rows.md): you draw an agent, a step or a run as a
  row: node, state word, model, time and cost.
- [session-row.md](design/session-row.md): you draw a session in a row, a hover
  card or a count.
- [week-grid.md](design/week-grid.md): you change the days of the Calendar.
- [markdown.md](design/markdown.md): you change how Markdown draws.

### Over the page

- [floating.md](design/floating.md): you open a popover or any layer, or set its
  width and place.
- [tooltips.md](design/tooltips.md): you add a tooltip, a shortcut on a control
  or a card of facts.
- [drag.md](design/drag.md): you drag a row, a panel or a session.

## What holds everywhere

- **The tokens sit in `apps/desktop/src/styles.css`, under `@theme`.** The pages
  say what they mean and how they combine.
- **A value has a name.** A hex, a pixel size, a raw shadow or a duration
  written at a call site fails a guard, and the message of the guard links to
  the page with the name to use.
- **A move, a focus ring, a busy look or a floating surface comes from a
  primitive.** A feature that needs one the package lacks adds it here, never a
  private copy.
- **`src/index.ts` is the list of primitives.** No page copies it.
