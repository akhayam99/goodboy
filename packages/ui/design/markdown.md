# Markdown

> **Read this when** you change how a Markdown body draws: blocks, code, tables,
> media, references. **Not for** the size of other text (see
> [type.md](type.md)).

## Markdown references

A stable reference `[[kind:id|label]]` (grammar in `docs/turns/session-ask.md`,
reader `readStableReference`) is an inline `reference` node. `Markdown` and
`InlineMarkdown` render it through `MarkdownReferenceContext`, which the app
provides: the ui package knows no drawer. Without a provider, or for an unknown
kind, it prints the label alone, and never the brackets.

## Markdown blocks

`Markdown` lays a body out in sections: a heading is 8px above its text, the
blocks of a body are 12px apart and sections 24px apart, so a heading belongs to
the text after it. `h1` to `h3` take `text-heading`. A fenced block is
`CodeBlockFrame`, one `bg-muted` surface with a header row (language in
`text-meta`, then **Wrap** and the host's `CodeBlockActionsContext` actions,
only where a host provides them, so Markdown inside a button holds no button)
over `text-ui font-mono` code in a horizontal `ScrollFade`; code and tables are
never clamped.

An image is a `RemoteImage` in both variants, capped at `max-h-80` in the
preview variant that comments use and a click opens it on the host through the
router, never a dialog. `<img>`, `<video>` and `<details><summary>` are read
into the renderer's own nodes (`htmlShapes.ts`), a video is a `RemoteVideo`: a
`VideoPoster` row (host, **Play**, **Open on the host**) that becomes a skeleton
at 16:9 while the host answers, then a `<video>` over a `blob:` URL released on
unmount, with size and length under it once. A refusal keeps the row with the
reason, **Retry** on the play button and **Open on the host**. Without a
`loadVideo` in the loader provider the row has no **Play**. A `<details>` is a
`Disclosure`. A failed image keeps its place with the reason and **Open on the
host**; no raw HTML reaches the page. Inline code is `text-code`, never a
fraction of the text size.

A table (`renderTable`) has a `text-meta` header, one hairline between rows and
`tabular-nums` on a number column. It measures itself, again when its text
changes: it fits, or scrolls with its first column pinned, or under 640 stacks
each row as a block of labelled facts. A path in a cell is cut in front
(`path-cut`: the whole text stays in the DOM, so a copy is whole, and a
`Tooltip` shows it) and keeps the shortest tail no other path of the table
shares. Text and paths break after a slash, never inside a name. `PathList`
draws the same paths outside a table. More than 3 paths in a cell, or more than
8 bullets that open with a path, fold in a `FoldFrame`.
