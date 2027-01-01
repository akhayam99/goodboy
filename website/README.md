# Website

> **Read this when** you change, build or check the site under `website/`, or
> need its pictures, colours, type, motion or components. **Not for** the words
> on it ([docs/writing.md](../docs/writing.md)) or the brand assets
> ([docs/brand.md](../docs/brand.md)).

The site is a Vite and React app outside the pnpm workspace, built and deployed
by Vercel from `website/vercel.json`.

- [docs/pages.md](docs/pages.md): read it when you add or change a page, a
  guide, a section of the home page or the download buttons.
- [docs/search.md](docs/search.md): read it when you change the prerender, a
  title, JSON-LD, the sitemap or `llms.txt`.
- [docs/deploy.md](docs/deploy.md): read it when you change what deploys, a
  redirect, a cache or a header.
- [docs/consent-and-events.md](docs/consent-and-events.md): read it when you
  change the cookie card or a tracking event.
- [docs/page-check.md](docs/page-check.md): read it when `pnpm check:page` fails
  or you change a limit it holds.

## Map

Find a file by what you want to change.

- **----------------------------------------------**:
  ----------------------------------------------------------------------------------------------------------------
- **The hero or any landing section**: `src/pages/home/sections/` (one file per
  section), assembled by `src/pages/home/HomePage.tsx`
- **A picture of the app or a landscape, any page**: `src/pictures/` (`SHOTS.ts`
  lists the pictures, `files/` holds them), shown by `Shot.tsx` and
  `Landscape.tsx`
- **The features page or its copy**: `src/pages/features/`, copy in
  `features.data.json`
- **The ADE guide page and its copy**: `src/pages/content/AdePage.tsx`, copy in
  `adeGuide.ts`
- **A topic guide and its copy**: `src/pages/content/GuidePage.tsx`, copy in
  `src/pages/content/guides/<name>Guide.ts`, list in `guides/GUIDES.ts`
- **Docs, changelog, release or 404 pages**: `src/pages/content/`
- **Titles, JSON-LD, sitemap, feed, markdown**: `src/prerender/`
- **A release snapshot**: `src/data/releases/` (written by the release flow)
- **Colours, type, layout tokens**: `src/styles/base.css`
- **Shared button, chapter or logo pieces**: `src/components/`
- **Shared helpers, theme, links and URLs**: `src/lib/` (`site.ts` holds every
  link)
- **A hook**: `src/hooks/useFoo/index.ts`
- **Fonts, hero images, favicon, brand assets**: `public/`

Where code runs:

- Browser: `src/pages/*/main.tsx` entries, `src/components/`, `src/pictures/`,
  `src/hooks/`, `src/lib/`.
- Build time only: `website/scripts/prerender.mjs` and `website/src/prerender/`,
  which render the pages and write `dist/`. `website/vite/` holds the clean-URL
  plugin that `vite.config.ts` loads.
- Generated, never edited by hand: `src/mocks/generated/icons.tsx` (from
  `website/scripts/sync-icons.mjs`), `dist/`.
- Hand-written data: `src/pages/features/features.data.json`,
  `src/components/brandIcons.source.json`. Written by the release flow:
  `src/data/releases/`.
- Root: `index.html`, `features.html` and `content.html` are the page templates,
  the Vite inputs. Each holds only its entry script and a `<!--shared-head-->`
  mark, which `vite/sharedHead.ts` fills with `head.html`, the one head every
  page shares.
- `scripts/`: `prerender.mjs` is the build, `sync-*.mjs` write generated files,
  `check-page.mjs` and `*.test.mjs` check the site (`check-page/` holds its
  probes, its per-page checks and the browser launcher, and `pictures/`, which
  asks goodboy-media for each picture once per run and tries again before it
  says one did not load), `build-brand-assets.mjs` writes `public/` images
  (`brand-assets/` holds its icon, OG image and social renderers).

## Install and run

- Install from `website/` with `pnpm install --ignore-workspace`. The site keeps
  its own lockfile; why that matters is in [CONVENTIONS.md](../CONVENTIONS.md) →
  pnpm.
- `pnpm dev` serves the page locally; `pnpm build` typechecks, builds `dist/`
  and prerenders every page. `pnpm preview` serves the built pages without
  `.html`, as Vercel does.

## Product views

Every picture of the app is a photo of the real interface with mock data, saved
as AVIF in `website/src/pictures/files/`. `Shot.tsx` shows one by its id in
`SHOTS.ts`, which holds its size and its alt text.

- A picture is cut on the app's own edges: a whole window, a whole pane or a
  whole panel. No row, button or word is cut in half, apart from a tile whose
  picture runs off the bottom on purpose.
- A phone gets its own picture, taken with the app in a narrow window, never a
  smaller copy of the wide one. The file is `<id>-phone-800.avif`.
- The hero is the app in its own glass mode on a clear background (AVIF with
  alpha), so the page's landscape shows through the sidebar.
- A wide picture has two files, `<id>-1120.avif` and `<id>-2080.avif` (the hero
  1440 and 2560). Every file stays under 100 KB.
- Take the photos from a mock scene, see
  [docs/mock-screenshots.md](../docs/mock-screenshots.md). Names are mock names
  only.
- A feature cluster names its picture in `shot` of `features.data.json`, a guide
  section in `figure`. A guide never shows a picture that contradicts its text.
- The `/docs` pages show the guide's own screenshots.

## Landscapes

One mountain range runs through the site, and the hour changes: `dawn`, `morn`,
`noon`, `gold`, `dusk` and `night` (`DayTime.ts`). On the home page a task
starts in the morning and merges at sunset. `Landscape.tsx` shows it in three
kinds: `hero`, `card` for a rounded section (`scape`), and `band` behind the
head of an inner page. Docs open at dusk, guides in the late afternoon, the
changelog and the legal pages at night.

- `node website/scripts/draw-landscape.mjs <name> <width> <height> <hours> [horizon]`
  draws it from the same terrain, so a new hour is the same place. It writes PNG
  files and needs `ffmpeg`; `avifenc` makes the files the site serves.
- Text on a landscape is white, over `--g-sky-shade` or the flat shade of a
  band.

## Image frames

A picture reads its corners from `--r-shot` in `website/src/styles/base.css`,
and a section that holds a landscape from `.scape`. A feature-guide figure is a
picture with its own transparent-cornered frame, so `.prose` draws no border or
clip around an image from `features/`.

## Theme

The site has one theme, dark, whatever the system asks: there is no toggle and
nothing is kept in the browser for it. Colours come from the tokens at the top
of `website/src/styles/base.css`: one page background, `--raise` and
`--raise-high` for panels and what sits on them, four text tiers (`--t1` to
`--t4`) and a teal `--accent` that marks focus rings. The logo is always the
dark tile with the white dog. Glass (`--glass-blur`, `--glass-edge`) is for what
floats over a landscape: the header, the feature groups, a second button and the
frame of a picture. Text on a landscape keeps a contrast of 4.5 to 1 against its
brightest part. Sections have no lines between them: space and the landscapes
part them.

## Motion

Motion uses transform and opacity only, never a library. An entrance lasts 0.6
to 1.5 seconds on `--ease-settle` and plays once. The chapters of the tour stick
under the header and the next one slides over, in CSS alone; the landscapes
drift with `animation-timeline` where the browser has it. Nothing loops but the
slow orbits. `prefers-reduced-motion` shows every end state at once.

## Type

The site is set in Inter, the same 72,920 byte Latin variable file the app
ships, copied to `website/public/fonts/InterVariable-latin-v19.woff2` and
preloaded from `website/head.html`. `font-optical-sizing: auto` picks the
display drawing from 32 px up, so there is no separate display file. The type
roles live as `--t-*` tokens next to the colours: 64, 48 and 32 for headings, 20
for a lead, 16 for body, 15 for a cell, and weights 400, 500 and 600 only. The
subset carries no `cv11` or `ss01` alternates, so the site sets only `calt`.
`website/scripts/brand-assets/html/createBaseHtml.mjs` embeds the same file, so
the OG image renders in Inter on a machine without it installed.

## Components

All in `website/src/components/`, each with its own CSS file.

- `Statement`, an eyebrow, a heading and a lead of 20 words or fewer. No h1, h2
  or h3 ends with a period.
- `ReadMore`, the link at the end of a section, marked `data-see-more`.
- `NavMenu`, the sheet that holds the nav links on a phone.
- `StarButton`, every GitHub star link to `SITE.repo`, with a star and no count.
  The `ghost` variant says Star on GitHub and sits next to the download in the
  hero and at the end of a guide. On touch devices the filled `touch` variant
  says Save on GitHub, in the hero, the two `SectionCta`, the install block, the
  features page and the nav sheet. On the home page a `CtaNote` below it says to
  download it later on your computer.
- `BrandIcons`, the provider marks, in their brand colours with the names in
  tier 3. Each hex is sourced and recorded in `brandIcons.source.json`.

A "learn more" link carries `data-see-more` and points at a `/features#cluster`
anchor. A link to a feature doc points at its page on the site, `/docs/<area>`,
and the GitHub copy (`FEATURES.md` or `docs/features/<area>.md`) is the
secondary link; either sits only on a `refLink` or in the footer. The nav
receives the current section as its `current` prop and marks that link with
`aria-current="page"`, in the desktop links and in the phone sheet alike.

## Phones

A touch device is told by pointer, `(hover: none) and (pointer: coarse)`, never
by width. `.onlyFine` hides an element on touch and `.onlyCoarse` hides it with
a mouse, both in `src/styles/base.css`. On touch the hero download buttons and
the install block give way to one filled `StarButton`, and the hero keeps its
Explore the features link. A phone has no `[data-download]` element, and every
button, `.btn` and nav link is 44 px tall or more.

Below 600 px the footer stacks Product, Docs and Community in the first column
and gives Guides the second, and a wrapped footer label keeps a 22 px line. The
column of a doc, guide or release page (`.prose` in `ContentPage.css`) breaks a
long token, so the page never scrolls sideways; only a table or a code block
scrolls inside its own box.

## One invented world

Every name, number and time on the page belongs to one invented world, and every
scene agrees with every other. The canon lives in
`apps/desktop/src/app/components/MockScene/scenes/brand/canon.ts`: workspace
Harborline with `payments-api`, `notify-relay` and `ledger-core`; the task
HBL-412 "Stop retried webhooks posting a second credit" on branch
`hl/fix-duplicate-credit`, with pull requests `payments-api` #318 and
`notify-relay` #57, while `ledger-core` is only read; $3.47 spent so far; the
people Dana R., Kenji W., Marta L. and Omar T. A repo the story only reads has
no pull request in any scene, and any number in the copy matches the scene next
to it. Nothing on the page names a real person, customer or repository. When the
canon changes, it changes everywhere in one pass.
