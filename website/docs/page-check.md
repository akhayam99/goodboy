# The page check

> **Read this when** `pnpm check:page` fails, or you change a limit of the
> layout, the copy or a link that it holds. **Not for** `check:seo`
> ([search.md](search.md#the-check)).

`pnpm check:page [url...]` drives headless Chrome over a running page (default
`http://localhost:1499/`) at 1440, 1024, 768, 660 and 390 pixels wide, in in the
dark theme, at twice the pixel density. With no url it checks `/`, `/features`,
the ADE guide, the worktrees guide and one page of each content kind; every
route passes it. Tag Manager is blocked during the run.

`/` and `/features` are the marketing pages. On the changelog, docs and 404
pages, which hold repo docs and their screenshots, the check skips the rules
marked "marketing pages" below and lets any link reach a `/docs/<area>` page.

Rules that run on every page:

- No horizontal overflow, no em dash in visible text, no heading that ends with
  a period, and Inter loaded. Marketing pages also have no middot triplet; the
  docs quote app labels that use one.
- A section never runs into the next one, and its content never spills below it.
  The consent card never covers the h1. On `/`, the first button of the hero and
  the card fit together in 660 px, what a phone shows with its browser bars
  open.
- Marketing pages: a raster image in `main` is a `Shot` or a `Landscape`,
  nothing else. A marketing page with no `Shot` fails.
- The home page is at most 13,400 px tall at 1440 and 12,200 px on a phone, and
  one section, chapter or tile at most 1,550 px.
- Every image that renders has loaded; an image hidden by the theme is skipped.
- An eyebrow is a `FEATURES.md` group name verbatim, or the page eyebrow listed
  in the script ("All features").
- On `/`, the first heading of each section sits on the shell's left edge,
  within 1 px, unless it is centred.
- Gradients: no gradient paints anything but `--g-sky-shade` and
  `--g-hero-shade`, the shades that keep text readable on a landscape, and
  `--g-ring-shade`, the black shade behind the home page rings. A source scan of
  `website/src` fails on any `linear-`, `radial-` or `conic-gradient(` outside
  the token definitions, except in a mask property or in a rule that also sets a
  mask. A computed-style scan of the page (pseudo-elements included) fails on
  any other painted gradient. Add no new gradient; use a flat colour.
- Copy, on marketing pages: a sentence has at most 20 words, and no word repeats
  across an eyebrow, heading and lead, apart from `goodboy`, `task`, `tasks` and
  the function words `your`, `with`, `that`, `this` and `from`.
- Links: every `data-see-more` points at a real `/features` anchor. A link to
  `FEATURES.md`, to a `docs/features/<area>.md` file or to its `/docs/<area>`
  page sits only on a `.refLink` or in the footer (or anywhere on a content
  page, for `/docs/<area>`), the file exists, and any anchor is a heading in it.
- Download: the download buttons show on `/` with a mouse and never on a phone,
  and every `[data-download]` href starts with `/releases/download/`.

Budgets, in the `PAGE_BUDGETS` constant:

- `/`: at most 13400 px tall at 1440 and 12200 px on a phone, and no section
  over 1550 px. Four of those screens are the chapters of the tour, which stack
  while you scroll.
- `/features`: at most 9800 px tall at 1440 and 13400 px on a phone, and no
  cluster over 900 px at 1440 or 1650 px on a phone.
- The hero: at least 240 px of `[data-hero-capture]` shows in the first 900 px
  at 1440, and the hero capture is fully opaque after load.

Phone run, which emulates touch:

- Visible text is 13 px or more.
- Every button, `.btn`, nav link and menu link is 44 px tall or more.
- There is a visible menu button, and on marketing pages a visible `[data-star]`
  element.

Coverage, once per run: every group in `FEATURES.md` is in a cluster of
`features.data.json`, and every cluster has an element with its id on
`/features`. Each cluster has 3 to 5 main items, an `also` noun for every other
item, and a guide link whose label is the title of its area file and whose area
is one of its groups. Every `###` entry of those area files is an item of the
cluster, every item is a `###` entry or a small features table row of one of
them, and every main item is a main item of the `FEATURES.md` index.
`--shots <dir>` also saves every heading, and `--verify-icons` compares the
provider mark paths with their pinned simple-icons files over the network. The
fill is free, since the marks carry brand colours. The heading rule itself lives
in [docs/writing.md](../../docs/writing.md).
