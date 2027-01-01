# Empty, loading and failed pages

> **Read this when** a page or a section has nothing to show, is loading or
> could not load. **Not for** an error after an action (see
> [feedback.md](feedback.md)).

## Empty states

A page is always in one of five states, and each state has one shape. So "nothing
here" never reads five ways, loading never looks empty, and a failure is never
drawn as an empty list.

1. **Loading.** Never empty, never "Nothing yet" and never the word on screen.
   Keep the last known content, or draw a skeleton that copies the real
   layout: cards for a page of numbers (Impact, Budget), three `SkeletonRow`
   rows for a list. The words that say what loads live in the skeleton's
   accessible name, with `aria-busy`. No page draws a generic block of cards
   that does not match its own layout. A long wait (Storage measuring a folder)
   keeps the name of the row it measures visible. A part that reloads keeps its
   last known content.
2. **First time.** Something will be here, and nothing has made it yet.
   `EmptyState size="page"`: a bare 18px icon in `text-muted-foreground` (no
   circle, no fill, no border), a title that says what will be here, one
   sentence that says how it gets here, and one primary that starts it. The
   title reads "No" and the things, then "yet" ("No workflows yet"). A state
   that names a step carries that step as its button, or does not name it. A
   page with nothing the person can start (Questions) has no primary. Inside a
   section of a page, `EmptyState size="section"`: one line, no card and no
   padding block. A stage may hold its input. The empty chat is one stage
   centred both ways and lifted 24px above the optical centre: the bare glyph,
   the title, one sentence, the composer itself and up to three quiet suggestion
   rows. The first message docks the composer at the bottom.
3. **Nothing matches.** A filter or a search hides everything. `EmptyLine`
   with `Clear filter` (or `Clear search`), or the next place to look. It never
   uses the first-time shape: the list exists, the filter is the cause.
4. **Can't load.** `ErrorStrip`, an inline danger `Notice` with
   `role="alert"`: the title is always "Couldn't load" and what failed, the
   body gives the reason in words, then `Retry`, and `Details` with the raw
   text. One strip per view, never one per request: two failed reads of one
   page share a strip and a Retry ("Couldn't load pull requests and review
   throughput"). A permission problem uses `tone="warning"` and names the fix.
   A failure is never an empty state, and an empty state is never shown while
   a load failed.
5. **Not connected.** The tool behind the page is not connected. The
   `IntegrationConnectPanel` pattern for one tool, a `page` state with
   `Connect a tool` where several tools feed the page (Tasks).

### The primitives

`EmptyState` takes `size: 'page' | 'section'`. A `bordered` state with no size
maps to `page` without a border. The glyph is muted, without a tinted circle. A
`page` state sits at the top left of the content column (18px glyph, title, one
sentence, then its one action), never centred in the pane; the empty chat stage
(`ChatEmpty`) is the one centred stage. A `page` state is an `h2` unless
`headingLevel` chooses another level; a `section` state has no heading.
`FilledEmptyState` is `EmptyState size="section"`; a new caller names the size
directly. A caller passes only layout or an inset, never a fill, border or
circle.

An empty line inside a section ("No scripts match "tset".") is `EmptyLine`: one
faint sentence, an optional glyph before it and an optional action after it. It
is the only shape for a one-line empty, never bare text in its own style.
`hand-made-notices-and-empty-lines.test.ts` and
`inline-empty-states-use-the-wrappers.test.ts` count text that opens with `No `,
`Nothing` or `None` outside the wrappers, and their baselines only shrink.

### Page by state

Every page takes the shape of its state from the list above, and a page that
does not yet is a defect to fix when the page is touched, with its test. Where a
page is different, and why:

- **Questions** has no primary in its first-time state: nobody can start one.
- **Notifications** says "You're caught up" when only the unread ones are
  hidden, and has no tabs while there is nothing at all.
- **Chat** has no empty page: with no chat it opens the new one, with its
  message box.
- **A Board lane** with no card keeps one quiet line under its name.
- **Impact** loads on cards, not on rows, and shares one error strip for the
  whole page.
- **Checks and Tasks** use a warning `Notice` with the fix when the credential
  lacks access, because Retry alone can't help.

Inline empty states belong to a lens or a compact collection surface, and they
are `section` states. `inline-empty-states-use-the-wrappers.test.ts` fails on any
`size="inline"` under `apps/desktop/src`: name `section` or `page`.

### Loading keeps the page in place

A part that reloads shows a skeleton of its own height: `SkeletonRow` (a row,
with a `status` label naming what loads) or a `Skeleton` sized to the chip. Only
the parts that reload turn to skeleton; the title, the goal, the timeline and
the cost stay.

### Bare beats the circle and the hero

The pane already has a title and a rhythm. A tinted circle, a border and a
bigger title repeat the title and pretend the page is a landing page, when it is
one of a rail full of destinations. The page state is a glyph, two lines and one
action.

### Empty means no active item

A lens with nothing running keeps its empty state, even after a completed group
is shown under it. Its primary action moves to the header only when there is
live work. The copy matches: an empty state above a visible list says "No active
agents", never "No agents yet".

### The gap trap

The parent flex container owns the spacing. So a child that renders `<div />` or
an empty fragment still costs a full gap step, and leaves a hole nobody can
trace. A component with nothing to show returns `null`. The rail drops groups
with no rows, instead of drawing a heading over nothing.

```tsx
if (count === 0) return null;
```

Groups are separated by the step the pane puts between its body children. Rows
inside one group sit tighter. That is what makes active, completed and discarded
read as three answers instead of one long list.

What "empty" means, and the copy rule for it, are product rules and live in
[DESIGN.md](../../../DESIGN.md).
