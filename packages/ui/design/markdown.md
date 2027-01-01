# Markdown

> **Read this when** you change how a Markdown body draws: blocks, code, tables, media, references. **Not for** the size of other text (see [type.md](type.md)).

## Markdown references

A stable reference `[[kind:id|label]]` (grammar in `docs/turns/session-ask.md`, reader `readStableReference`) is an inline `reference` node. `Markdown` and `InlineMarkdown` render it through `MarkdownReferenceContext`, which the app provides: the ui package knows no drawer. Without a provider, or for an unknown kind, it prints the label alone, and never the brackets.

## Markdown blocks

`Markdown` lays a body out in sections: a heading is 8px
above its text, the blocks of a body are 12px apart and sections 24px apart, so
a heading belongs to the text after it. `h1` to `h3` take `text-heading`. A
fenced block is `CodeBlockFrame`, one `bg-muted` surface with a header row
(language in `text-meta`, then **Wrap** and the host's `CodeBlockActionsContext`
actions, only where a host provides them, so Markdown inside a button holds no
button) over `text-ui font-mono` code in a horizontal `ScrollFade`; code and
tables are never clamped. Media in Markdown: an image is a `RemoteImage` in both
variants, capped at `max-h-80` in the preview variant that comments use and a
click opens it on the host through the router, never a dialog. `<img>`,
`<video>` and `<details><summary>` are read into the renderer's own nodes
(`htmlShapes.ts`), a video is a `RemoteVideo`: a `VideoPoster` row (host,
**Play**, **Open on the host**) that becomes a skeleton at 16:9 while the host
answers, then a `<video>` over a `blob:` URL released on unmount, with size and
length under it once. A refusal keeps the row with the reason, **Retry** on the
play button and **Open on the host**. Without a `loadVideo` in the loader
provider the row has no **Play**. A `<details>` is a `Disclosure`. A failed
image keeps its place with the reason and **Open on the host**; no raw HTML
reaches the page. Inline code is `text-code`, never a fraction of the text size.
A table (`renderTable`) has a `text-meta` header, one hairline between rows and
`tabular-nums` on a number column. It measures itself, again when its text
changes: it fits, or scrolls with its first column pinned, or under 640 stacks
each row as a block of labelled facts. A path in a cell is cut in front
(`path-cut`: the whole text stays in the DOM, so a copy is whole, and a
`Tooltip` shows it) and keeps the shortest tail no other path of the table
shares. Text and paths break after a slash, never inside a name. `PathList`
draws the same paths outside a table. More than 3 paths in a cell, or more than
8 bullets that open with a path, fold in a `FoldFrame`. `ScrollFade` takes one
of two top edges: `fade` (the default) or `line` (a hairline once scrolled, for
content that goes under a page header; the page scroller under a `RevealRegion`
takes it by default; a side list that is not the reader passes
`isPageScroller={false}` and never drives the header). Every `PaneShell` and
every `DrawerFrame` reveals: it pins the back row (a drawer's title row with its
close) and the `lead`, and lets the rest of the header step aside while you
read; a page that draws its own `PageHeader` wraps it in `RevealRegion` (with
`hasLanes` when sibling lanes share one header, as on the Board), except the
Terminal, which draws no header band (its tab row is one 40 row with Dock) and
whose output must never resize, so only its rail reveals
([styling.md](../../../docs/styling.md#a-header-that-steps-aside-while-you-read)).
The title band of a reading page is 88px: 24 above (`PANE_RHYTHM.headerInset`),
a 32px row (`headerRow`) and 32 below (`below.title`); a tool page passes
`rhythm="section"` and has 16 below (`below.section`), 72 in all. A meta line
adds at least 16 (`headerMeta`, `min-h-4`: a chip taller than a text line grows
it), and so does a place page's description line (at least 16,
`pane-description`), so a band is 88, 104 or 120 (72, 88 or 104 on a tool page)
and a tab row or a toolbar adds 36 (`PaneShell`'s `toolbar` prop draws the 36
row, and its `badge` prop puts a quiet count chip beside the title, so Tasks is
100). `PageColumn` is 960 wide plus its gutter and centred on every reading
page; the Board, the diff and the Terminal use `width="full"` with the same 24
gutter and the title's left edge is the column's. `PaneTitleRow` is the only
title row and its `h1` the only one at `PAGE_TITLE_CLASS`; every session sub
page (Lead, agent, branch, artifact) fills the one page slot of
`SessionPageHead` with a `PaneTitleRow`; a document's own heading is content,
not a page title (`page-title-row` in `forbidden-patterns.test.ts` holds it at
zero, and `validate-scenes --only title-band` measures the band on the Board,
the session overview and the agent transcript). `ScrollFade` paints its fade
with the `mask-fade-x` and `mask-fade-y` utilities and writes its fade sizes
only while the content overflows, so a static artifact page carries no inline
style. The utilities reset both sizes to `0px`, so a viewport that does not
overflow never inherits the fade of an outer `ScrollFade`.
