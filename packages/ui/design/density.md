# Density and readable text

> **Read this when** you put prose in a list, a card or a popover, clamp or fold
> something, or ask a model for text a person will read. **Not for** the size of
> the text (see [type.md](type.md)) or the gaps (see [spacing.md](spacing.md)).

## Readability

**Every text in the app is written and set to be read.** Density applies to
chrome and metadata, never to prose. The bar is the same whether a human or a
model wrote the text.

- **Measure beats width.** Measure is the line length. Prose sits in 45 to 75
  characters. A pane is not a measure. Limit the column width, do not stretch
  the paragraph.
- **Structure is not decoration.** A body longer than a few lines has
  headings, short paragraphs and lists that follow what it says.
- **Prose is rendered, never dumped.** Source syntax (fences, heading hashes,
  HTML comments, marker tags) never shows up on screen as text, anywhere.
- **Rhythm follows the register.** Prose set at scanning density is a defect.
- **Generated text has a contract.** When a model writes something for the
  user to read, its prompt tells it the shape and length. An unbounded
  paragraph is a prompt bug, not a rendering problem.
- **Truncation is honest.** A clamp says there is more, and offers a way to
  see it.

The one exception is the artifact the user opened on purpose, which is shown
whole ([below](#the-exemption-never-compress-the-artifact)).

## Compaction: lists stay dense, artifacts don't

Five rules, written so you can check a diff against them directly.

- **Prose clamps in lists.** Any prose inside a list, popover or card row goes
  through a line clamp (3 lines or fewer) or a collapsed disclosure. An
  unbounded markdown render or `whitespace-pre-wrap` is allowed only in a pane
  or detail view whose title names that content.
- **Three tiers per list item**: a title, one status or chip row, one meta row.
  If an item needs a fourth stacked block, it needs a focused view.
- **Terminal state hides behind a count.** Items that are completed, answered,
  resolved, dismissed or discarded never show inline by default. Use a header
  toggle with a count, or a collapsed disclosure row. On a session page the
  finished group is the exception: it sits last and is always open, with no
  chevron (Questions "Answered" like Artifacts "Consumed"). Runs by branch
  keeps the rule instead: finished branches fold under one closed **Finished**
  row with its count, since a branch holds a whole body of work.
- **The row is the button.** A list row opens its object. Its verbs live in the
  right click menu and Shift+F10, in the opened object, and on a `⋯` that is
  empty at rest and shown on hover, focus, an open menu and the current row. At
  most one trailing control stays on the row, only when it is the row's own
  toggle and differs from opening it (Run or Stop on a script, Viewed on a diff
  file, the selection box). Nothing appears only on hover: the same verb is
  always reachable by focus, the right click menu or the palette
  ([styling.md](../../../docs/styling.md#row-actions-rest-quiet)).
- **Empty sections collapse.** When a surface is the whole body of where the
  user navigated (a pane, or a wizard step), it shows an `EmptyState`. A
  section inside a composite page shows its header at most, never a
  placeholder card.

### The exemption: never compress the artifact

None of the rules above are absolute. A rule with no stated exception gets
applied in the wrong place. The main line is this: compress metadata, chrome
and history without limit, but never compress the artifact the user navigated
to.

The test is what the user came for, not which component draws it:

- a plan body, a diff, a guide body, a stack trace: it is the artifact itself
- a document pane (goal, decisions, summary): its own title names the content
- a pull request description: click to edit, and a clamp fights the editor
- the text of a question being answered: clamping what is being decided causes
  wrong answers
- terminal output: raw, and not summarizable
- a file preview: file contents, not metadata

A scroll region with a fixed height is fine on these. Truncation is not. A new
surface qualifies by its reason, not by being added to this list.
