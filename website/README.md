# Website

> **Read this when** you are changing, building or checking the landing page
> under `website/`. **Not for** the words on it (see
> [docs/writing.md](../docs/writing.md)) or the brand assets
> (see [docs/brand.md](../docs/brand.md)).

The landing page is a Vite and React app outside the pnpm workspace, built and
deployed by Vercel from `website/vercel.json`.

## Map

Find a file by what you want to change.

| I want to change                               | Look in                                                                                                                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| the hero or any landing section                | `src/pages/home/sections/` (`Hero.tsx`, `Rings.tsx`, `Tour.tsx`, `More.tsx`, `AdeIntro.tsx`, `Faq.tsx`, `Install.tsx`), assembled by `src/pages/home/HomePage.tsx` |
| a product mock shown on the page               | `src/mocks/` (`kit/` is the shared app look)                                                                                                                       |
| the features page or its copy                  | `src/pages/features/`, copy in `features.data.json`                                                                                                                |
| the ADE guide page and its copy                | `src/pages/content/AdePage.tsx`, copy in `adeGuide.ts`                                                                                                             |
| one of the seventeen topic guides and its copy | `src/pages/content/GuidePage.tsx`, copy in `src/pages/content/guides/<name>Guide.ts`, list in `guides/GUIDES.ts`                                                   |
| docs, changelog, release or 404 pages          | `src/pages/content/`                                                                                                                                               |
| titles, JSON-LD, sitemap, feed, markdown       | `src/prerender/`                                                                                                                                                   |
| a release snapshot                             | `src/data/releases/` (written by the release flow)                                                                                                                 |
| colours, type, layout tokens                   | `src/styles/base.css`                                                                                                                                              |
| shared button, chapter or logo pieces          | `src/components/`                                                                                                                                                  |
| shared helpers, theme, links and URLs          | `src/lib/` (`site.ts` holds every link)                                                                                                                            |
| a hook                                         | `src/hooks/useFoo/index.ts`                                                                                                                                        |
| fonts, hero images, favicon, brand assets      | `public/`                                                                                                                                                          |

Where code runs:

- Browser: `src/pages/*/main.tsx` entries, `src/components/`, `src/mocks/`,
  `src/hooks/`, `src/lib/`.
- Build time only: `website/scripts/prerender.mjs` and `website/src/prerender/`, which render
  the pages and write `dist/`. `website/vite/` holds the clean-URL plugin that
  `vite.config.ts` loads.
- Generated, never edited by hand: `src/mocks/generated/` (from
  `website/scripts/sync-icons.mjs` and `website/scripts/sync-app-tokens.mjs`), `dist/`.
- Hand-written data: `src/pages/features/features.data.json`,
  `src/components/brandIcons.source.json`. Written by the release flow:
  `src/data/releases/`.
- Root: `index.html`, `features.html` and `content.html` are the page
  templates, the Vite inputs. Each holds only its entry script and a
  `<!--shared-head-->` mark, which `vite/sharedHead.ts` fills with `head.html`,
  the one head every page shares.
- `scripts/`: `prerender.mjs` is the build, `sync-*.mjs` write generated files,
  `check-page.mjs` and `*.test.mjs` check the site (`check-page/` holds its
  probes, its per-page checks and the browser launcher), `build-brand-assets.mjs`
  writes `public/` images (`brand-assets/` holds its icon, OG image and social renderers).

## Install and run

- Install from `website/` with `pnpm install --ignore-workspace`. The site
  keeps its own lockfile; why that matters is in
  [CONVENTIONS.md](../CONVENTIONS.md) → pnpm.
- `pnpm dev` serves the page locally; `pnpm build` typechecks, builds
  `dist/` and prerenders every page. `pnpm preview` serves the built pages
  without `.html`, as Vercel does.

## Prerender

Every page ships its full text as HTML, so a crawler or a link preview that
runs no JavaScript reads the same page a visitor does.
`website/scripts/prerender.mjs` runs the client build, then a server build of
`website/src/prerender/renderSite.tsx`, and writes what `renderSite` returns into
`dist/`: each template's
`<!--app-html-->` mark gets the page rendered with `react-dom/server`. The
client entries mount through `website/src/lib/mountRoot.tsx`: it hydrates
prerendered HTML and renders from scratch in `pnpm dev` or when the root holds
no element, as the unbuilt templates do.

Server and client must render the same first
frame: a component reads the browser (`window`, `matchMedia`, storage) only in
an effect or a handler, never while it renders. The nav takes the current
section as a prop for the same reason. `?fidelity=<Mock>` skips hydration and
renders the mock alone.

The templates hold no title or social tags. `pageHead` in `website/src/prerender/`
writes them at each template's `<!--app-head-->` mark from the page's meta (the
home and features meta live in `website/src/prerender/STATIC_PAGES.ts`): title, description,
canonical, Open Graph and X card, all from one title and one description. A
title names what the page is for in the words people search, such as agentic
development environment, Claude Code, Codex, Cursor or git worktrees, in 30 to 60
characters; a description takes 70 to 155 (`website/scripts/lib/seoCheck.mjs`). A
generated title that runs long is cut by `fitTitle` at the last clause (comma,
colon or " and ") that fits, else at a word, with no ellipsis. A guide title
takes ` | Goodboy` only when the whole title still fits in 60 (`guideTitle`). A
generated description ends on the last whole sentence that fits in 155
(`clipText`). When the whole sentences that fit are under 70, a docs
description keeps them and adds the page's first topics that fit ("Covers
..."). It is cut at a word with an ellipsis only when the first sentence alone
is too long.

## Search and sharing

- Every page ends its head with one JSON-LD `@graph`, built by
  `website/src/prerender/jsonLd.ts`: the schema.org Organization and WebSite with
  the GitHub and X profiles, the SoftwareApplication with the newest
  snapshot's version, date and release notes link and the four download URLs,
  then the page itself and its BreadcrumbList when it sits below the home page.
  A doc page and a guide page (the ADE guide included) are a TechArticle with a
  `headline`, the author and publisher; a guide also has its `datePublished` and
  `dateModified`, from the `published` and `updated` dates in its data. A release
  page is a WebPage with the `datePublished` of its snapshot, the three index pages
  are CollectionPages, and every other page a WebPage. Mark up only what the page shows: no rating, no `license` and no FAQ
  that isn't on the page. The home page, the ADE guide page and each topic guide with a FAQ add a FAQPage built from the
  same questions the page prints (`HOME_FAQ`, `guideFaqOf`). Google stopped showing FAQ rich results in May 2026; the markup stays for other engines and agents, and earns no ranking. The check fails on a type outside that list.
- `website/src/prerender/PAGE_REGISTRY.ts` is the one list of pages: the home page,
  features, every content page and the 404, each with its `PageMeta`. The build writes `dist/sitemap.xml` and `dist/llms.txt` from it, so they cannot
  disagree, and `/changelog.xml` from the release snapshots; a new release or doc shows up in all three on its own. A patch release (`x.y.z` with `z` not 0, decided by `isPatchRelease`) is `noindex`: its page still renders and the changelog index and the feed still link it, but the sitemap and `llms.txt` leave it out. A page has a `lastmod`
  only when its date is true: a release page has its snapshot date, the changelog index, the home page and features the newest release date, a guide
  its `updated` date (shown on the page as Last updated), `/guides` the newest of those, a docs page the date of the last commit to its `docs/features/<area>.md` (read from git at build time by `website/vite/docDates.ts`; a checkout without history leaves it out) and `/docs` the newest of those. `llms.txt` is a plain index for agents that
  reach the site: the home description, then Product (home, features, `/guides`, the ADE guide and the topic guides), Docs, the newest ten releases and Download, one line per
  page. No sitemap or `llms.txt` lives in `website/public/`, so there is none to edit by hand, and the SEO check fails
  when the sitemap, `llms.txt`, the feed and the built pages list different URLs
  (the feed lists every built release page, the sitemap and `llms.txt` only the indexed ones).
  `dist/llms-full.txt`, linked from `llms.txt`, is the full text of the ADE guide, every topic guide and every docs
  page, each under its own `#` heading with its canonical URL (`llmsFullTxt`).
  Relative links in the docs become absolute site or repository URLs, mapped by
  the same `siteHref` the docs pages use.
- `/404` is the branded not-found page, built from the content template and
  marked `noindex`. Vercel serves `404.html` for any path it doesn't know.
- `pnpm build` ends with `website/scripts/check-seo.mjs`, which reads the final HTML
  in `dist/`, without Chrome, and fails the build on a structural error: a
  missing or shared title or description, not exactly one h1, a skipped
  heading level, a canonical that is not the page URL, a page and the sitemap
  that disagree, an `img` without `alt`, `width` or `height`, JSON-LD that does
  not parse, names a type outside its list or cites an `@id` the graph lacks,
  a broken internal link, a redirect chain, and a Tag Manager id that is
  repeated or comes before the Consent Mode default. A title outside 30 to
  60 characters and a description outside 70 to 155 are warnings, on indexed
  pages only: a `noindex` page such as `/404` skips the length rules. The
  maximums are where results usually cut a line. No ledger holds known problems: `pnpm check:seo`
  fails on any error and `pnpm check:seo --strict` fails on any warning. The
  rules live in `website/scripts/lib/seoCheck.mjs`, the CI step `check seo` of
  `.github/workflows/website.yml` runs `pnpm check:seo`.
- A renamed or removed page keeps its old URL alive: add a permanent redirect
  to `redirects` in `vercel.json` and leave the old path in
  `website/scripts/seo-published-paths.json`, which only gains lines. The check fails
  when a published path is neither built nor a redirect source, when a
  redirect points at a page that is not built or at another redirect, and when
  a link on the site uses a redirect source.
- `vercel.json` sets `trailingSlash: false`, so `/features/` redirects to
  `/features`, and caches `/assets/` and `/fonts/` for a year as immutable. A
  hashed asset changes name when it changes; the font carries its version in
  its name, so a new font file needs a new name.
- Every path gets the security headers of the demo (`apps/desktop/vercel.json`):
  no framing by another site, no type guessing, a short referrer and no access
  to devices. The policy has no script rule, because the head holds inline
  scripts and Tag Manager loads more after consent.
  `website/scripts/security-headers.test.mjs` keeps the two files equal.
- Vercel creates no deployment on a push: `vercel.json` sets
  `git.deploymentEnabled` to false, because a deployment its ignore step cancels
  still counts against the Hobby limit of 100 a day. The `vercel` workflow
  (`.github/workflows/vercel.yml`) deploys instead, with the Vercel CLI and the
  `VERCEL_TOKEN` repository secret: production on a push to `main`, a preview on
  a pull request from this repository. Only the steps that talk to Vercel get the
  secret: `vercel build` runs our code on the settings already pulled and needs
  no token. It first runs
  `scripts/website-ignore-build.mjs`, which deploys only when something the site
  reads changed: `website/`, `CHANGELOG.md`, `FEATURES.md` or `docs/features/`.
  On `main` it diffs against the commit of the last ready production deploy,
  read from Vercel (each deploy carries it as `deploySha`), so a failed deploy is
  retried by the next push; with no such commit it deploys. On a pull request it diffs against the merge base with `origin/main`,
  and deploys when that base cannot be found. The changelog and the docs are
  prerendered into static pages at build time, so a change to them is a deploy.
  A new build input outside `website/` joins the path list in that script, or
  its change never reaches the live site. Without the secret the workflow warns
  and deploys nothing. Run it by hand (`gh workflow run vercel.yml`) to deploy
  `main` to production without the check, website only (the demo still waits
  for a release commit), for example after Vercel refused a
  deploy at its daily limit.

## Pages

- `/`, the landing page, from `website/index.html` and `website/src/pages/home/HomePage.tsx`.
  Its sections live in `website/src/pages/home/sections/`, in this order: Nav, Hero,
  Rings, Tour, More, AdeIntro, Faq, Install, Footer. Rings orbit the coding agents on the outer
  ring and the tools on the inner one, with CSS alone; `useIsOnScreen` pauses them
  off screen and `prefers-reduced-motion` stops them. Tour is `<div id="tour">`,
  which `SITE.howItWorks` points at, and holds one `Beat` per entry of
  `TOUR_BEATS.ts`: a heading with a dimmed second half, a lead of one or two
  sentences, a Read more link to a `/features#<cluster>` anchor and a `Capture`. A beat can add
  a `guide`, a plain text link to the guide that goes deeper, and `hasDownload`, a download button under its picture.
  AdeIntro says in a few lines when you need an ADE instead of an editor and links the ADE guide, which owns the full answer.
  Install is the close band, `id="install"`, right after Faq, so its button is also the one that follows the questions. Faq holds the questions about Goodboy
  itself (price, agents, data, systems), with the contact address (`SITE.controller.email`) under its heading and its copy in `HOME_FAQ.ts`; a guide
  never repeats one. Every heading and lead is plain text
  in the prerendered HTML.
- `/features`, one cluster per topic, from `website/features.html` and
  `website/src/pages/features/`. The clusters, their groups and their copy come
  from `features.data.json` in that folder. Vite builds both pages as inputs,
  `vercel.json` serves them without `.html`, and the dev and preview servers
  rewrite `/features` the same way.
- `/agentic-development-environment`, the guide that answers the search "agentic
  development environment": a definition, an ADE, IDE and terminal agent
  comparison table, the six jobs of an ADE with how Goodboy does each and a FAQ.
  Its copy is `website/src/pages/content/adeGuide.ts`, rendered by `AdePage.tsx`
  on the content template (build only, like the docs), and its meta is in
  `website/src/prerender/STATIC_PAGES.ts`. Each job links to the `/docs/<area>`
  page and heading that holds its feature. The closing Download button points at
  `/#install`, because a prerendered content page cannot pick a platform build.
  The footer line under the logo links to it on every page, and sits in place of a
  sixth Product link, which would push the home page past its height budget.
  The ADE page ends with a Guides section that links the seventeen topic guides below.
- The seventeen topic guides, one URL each, each answering one search:
  `/git-worktrees-for-ai-coding-agents`, `/run-multiple-coding-agents-in-parallel`,
  `/run-multiple-claude-code-sessions-at-once`,
  `/fix-pr-review-comments-with-ai`, `/context-handoff-between-coding-agents`,
  `/control-coding-agent-costs`,
  `/use-claude-code-codex-cursor-gemini-copilot-together`,
  `/multi-repo-changes-with-coding-agents`, `/agents-md-vs-claude-md`, `/why-ai-coding-agents-forget`, `/multi-agent-coding-workflow`, `/review-ai-generated-pull-requests`, `/manage-multiple-coding-agent-sessions`, `/agentic-ide`, `/run-coding-agents-locally`, `/coding-agent-orchestrator` and `/agentic-coding-glossary`. Each is typed
  data of the `Guide` shape in `website/src/pages/content/guides/`, with its paths in
  `SITE.guides`, listed in `GUIDES.ts` and rendered by `GuidePage.tsx` (sections with
  paragraphs, numbered steps with a command, titled items and links, then an optional FAQ,
  a Keep reading list and the Download call to action). `CONTENT_PAGES.tsx` builds the
  `PageMeta` of each from its data, with its `published` and `updated` dates, so a guide is in the sitemap and `llms.txt` with no
  other list, and its path is added to `seo-published-paths.json`. A claim in a guide
  links to the `/docs/<area>` heading that holds it, and each guide links to the ADE
  guide and to at least two sibling guides. `/guides` lists every topic guide
  (`website/src/pages/content/GuidesIndex.tsx`, a CollectionPage), the header links it as Guides, and every guide and
  the ADE page sit under it in the breadcrumb (Home, Guides, the guide), so the URLs stay
  at the root and need no redirect. The footer's Guides column links All guides and six of
  them, short labels from `GUIDE_NAV`, because a longer column pushes the home page past
  its height budget; `/guides` and the ADE page list all seventeen.
- A guide follows Google's people-first rules
  (developers.google.com/search/docs/fundamentals/creating-helpful-content and
  the spam policies). It answers one question a reader already has, and that
  question is the bulk of the page: the Goodboy section comes last and stays
  short. It adds something a reader cannot get elsewhere: a real command, a
  screen from the app, a failure we hit, a number with how it was measured.
  Two guides never answer the same question; sharpen one or merge them. When two
  guides sit close, one owns the question and the other links to it: `/agentic-ide`
  owns "ide vs ade" and "agentic IDE" while the ADE guide owns what an ADE is,
  `/run-multiple-claude-code-sessions-at-once` owns the Claude Code commands,
  `/run-multiple-coding-agents-in-parallel` owns how to start and how many,
  `/manage-multiple-coding-agent-sessions` owns which session needs you, and the
  worktrees guide owns whether each agent needs a worktree. The
  `updated` date moves only when that guide's content changes, never in a sweep.
  Under the lead every guide and the ADE page show the author's name, linked to his LinkedIn profile, and the date
  (`GuideByline`), with the name from `website/src/lib/AUTHOR.ts`, the same source as
  the meta author and the JSON-LD author.
  Word count, keyword repetition and an exact-match H1 do nothing; a guide is
  as long as its answer.
- `/changelog`, every release newest first, and `/changelog/<version>`, one
  page per release, titled `Goodboy <version>: <summary theme>` in 60 characters or fewer and described by its summary, plus the first note entries when the summary is short: its date and summary from the snapshot in
  `website/src/data/releases/`, and its New, Improved and Fixed notes from the
  `## Goodboy v<version>` entry in `CHANGELOG.md`. `/changelog.xml` is the
  Atom feed of the same list. Its ids keep the first domain (`changelogFeedId.ts`),
  so a domain change never shows old releases as new in a feed reader.
- `/docs`, the feature guide, and `/docs/<area>`, one page per
  `docs/features/<area>.md`, in `FEATURES.md` index order. The doc's title is
  the h1, its first paragraph the lead, and each `###` an h2 with the same
  anchor GitHub gives it. Every area adds the words people search to its
  page title, from a map in `website/src/prerender/SEARCH_HINTS.ts`. Every
  page carries breadcrumbs, a link to the same file on GitHub and its
  neighbours.

These pages exist only in the build: `website/content.html` is their one
template, and its client entry `website/src/pages/content/main.tsx` hydrates
the nav alone, since the rest is static. The server build reads
`CHANGELOG.md`, `FEATURES.md` and `docs/features/` from the repo root, so
the Vercel project must keep files outside `website/` in the build (the
default). Markdown renders with `marked` at build time and ships no parser to
the browser. HTML comments come out with a character scanner
(`website/src/prerender/stripComments.ts`), not a regex. A doc's
`<picture>` with a `prefers-color-scheme: dark` source becomes its dark
image only, lazy, since the site has one theme
(`website/src/prerender/themePictures.ts`). Every doc image carries `width` and `height` from `website/src/prerender/imageSizes.json`, keyed by its path in the media repository, so the page does not shift while it loads; the images stay on their current host. After a doc adds a screenshot, run `node scripts/sync-image-sizes.mjs <path to the media checkout>` to write its size, and `check-seo` fails an `img` without both. `pnpm test` runs their tests, and
`website/scripts/site-copy.test.mjs` holds the site copy to the retired names list and the
dash rule ([docs/testing.md](../docs/testing.md)).

Each cluster shows its main features, not all of them. In `features.data.json`
every item of the guide stays in the file: 3 to 5 items per cluster carry
`main: true` and render as cards (four columns, two on a tablet, a swipe row on
a phone); the text of a card is the first sentence of its item in the area file, 25 words or fewer, and `node scripts/split-features.mjs --write` writes it; every other item carries an `also` noun, and the nouns of the items
marked `shown: true` render as one plain "Also:" line of two lines at most (the
rest live in the area files). `guides` lists one `{ area, label }` per area file, shown as
"In the guide:" links to its `/docs/<area>` page through `SITE.doc(area)`. A main item must also be a main item of that area in
the `FEATURES.md` index, and an item title is the heading (or small features
table row) it has in the area file. Check the page fails when they drift.

## Product views

The home page and the guides show real app captures, kept in `website/public/home/`, never
a mock. Every product view on `/features` is a React mock, built from the same
tokens as the page, so it is sharp at any zoom and ships no raster file.

- `website/src/mocks/` holds the kit: `MockStage` puts a mock on a
  stage, `MockWindow` is the app window chrome, and `mocks.css` holds the shared
  look. Each scene (`SessionMock`, `BoardMock`, `InboxMock` and the rest) has its
  own `.tsx` and `.css`.
- A mock takes its colours from the `--g-*` copy that
  `website/scripts/sync-app-tokens.mjs` writes from `apps/desktop/src/styles.css`:
  neutrals, every tone with its steps (`-wash` to `-solid-hover` and `on-T`,
  resolved to values), identities, agents, providers and syntax. A filled mark
  with a label is `T-solid` under `on-T`, as in the app. The page's own
  `--accent` never comes from that copy.
- A mock that plays runs once, when it scrolls into view, through
  `usePlayOnce`. It rests on its final state under `prefers-reduced-motion`.
- The home page shows the app through `Capture`: a crop of a capture of the app,
  never a React mock. The hero is the whole app window, with the glass material
  on, floating on a dark teal-slate wallpaper made for the page (the `site`
  palette of `scripts/glass-shots.mjs`), with macOS corners, a shadow and three
  traffic lights. Every other capture is one page of the app as a rounded glass
  panel on the same wallpaper, with no sidebar. The chrome shows the wallpaper
  through it, blurred; the panels stay crisp. The picture is the whole stage, so from 760 px the capture
  fills its frame with no padding and no second gradient behind it, and a phone
  keeps the padded stage around the crop. A beat names its capture from
  `website/src/lib/TOUR_CAPTURES.ts` in `TOUR_BEATS.ts` and the hero in `website/src/lib/HOME_HERO.ts`, each as a
  `CaptureImage`: the file name, its pixel size, the alt text and the crop (`x`,
  `y`, `w`, `h` and the width `bw` the crop is measured against, the shot's width
  in CSS pixels, which is a third of `width`). On a phone the
  frame shows that crop; from 760 px the whole capture shows. The files are
  `website/public/home/cap-<name>-<width>.avif`, at the widths
  `website/src/lib/captureWidths.json` lists: the widest size the page shows, twice
  that for a retina screen, and a third one when a phone's crop needs more. The first
  width also has a `.webp`, for a browser with no AVIF. `captureSources` writes the
  `src`, `srcset` and `sizes`. No file weighs more than 100 KB (100,000 bytes), and
  `website/scripts/capture-files.test.mjs` fails on one that does.
  `pnpm site:shots` shoots all of them from the mock dev server and `pnpm
site:hero` only the hero, see [docs/mock-screenshots.md](../docs/mock-screenshots.md).
  A new window size changes the `width`, `height` and `bw` of its entry, and its widths. The hero is the
  one `Capture` with `isHero`: it sets `data-hero-capture`, loads eagerly with
  `fetchpriority="high"`, and the head of `/` carries one
  `<link rel="preload" as="image" fetchpriority="high">` with the same AVIF `srcset` and
  `sizes`, so the `img` reuses the request. At least 240 px of it must show in the
  first 900 px at 1440. Every other capture loads lazily.
- A guide shows one capture, in the section about Goodboy, through the same
  `Capture`: a section's `figure` names a tour capture, the hero or one of
  `website/src/lib/GUIDE_CAPTURES.ts`. A guide capture is the content panels of
  one scene with no sidebar, shot by `pnpm site:shots` like the home captures
  but with no README copy (a shot without `readme`). Its alt text says what
  the picture shows, and a guide never shows a capture that contradicts its
  text.
- On `/` and `/features` the only other images are brand assets, see
  [docs/brand.md](../docs/brand.md). The `/docs` pages show the guide's own
  screenshots.

## Theme

The site has one theme, dark, whatever the system asks: there is no toggle and
nothing is kept in the browser for it. Colours come from the tokens at the top
of `website/src/styles/base.css`:
one page background, a `--band` a step above it, the `--g-stage-gradient` token
behind every stage and mock (a flat 160 degree linear gradient, dark teal to
near black, with no sheen or glow, defined once in `website/src/styles/base.css`),
one raised surface for controls, hairlines instead of shadows, four text
tiers (`--t1` to `--t4`) and a teal `--accent` that marks text links and focus
rings only. The logo is always the dark tile with the white dog.

## Type

The site is set in Inter, the same 72,920 byte Latin variable file the app
ships, copied to `website/public/fonts/InterVariable-latin-v19.woff2` and
preloaded from `website/head.html`. `font-optical-sizing: auto` picks the
display drawing from 32 px up, so there is no separate display file. The type
roles live as `--t-*` tokens next to the colours: 64, 48 and 32 for headings,
20 for a lead, 16 for body, 15 for a cell, and weights 400, 500 and 600 only.
The subset carries no `cv11` or `ss01` alternates, so the site sets only
`calt`. `website/scripts/brand-assets/html/createBaseHtml.mjs` embeds the same file, so the
OG image renders in Inter on a machine without it installed.

## Cookie consent

The consent card is `vanilla-cookieconsent` (MIT, pinned in `website/package.json`), bundled
into every page by `website/src/lib/mountRoot.tsx`, so no consent script comes from a CDN.
`website/src/lib/consent/CONSENT_CONFIG.ts` holds its English text, the
`goodboy_consent` cookie (180 days) and two categories: necessary, read only, and
`analytics`, the Measurement choice. The card sits at the bottom left, and
`website/src/styles/consent.css` maps the library's variables onto the site tokens, so
it matches the page. Up to 640 px wide the card is a bar at the bottom edge with its
three choices in one row, so the first button of the hero stays visible. Its title stays for
screen readers, and the line that says nothing loads before you accept shows on wider screens only. Consent Mode defaults to denied in the first script of
`head.html`, with one `wait_for_update`. Nothing from Google loads before consent: the Tag
Manager loader in `head.html` runs only when `reportPreference` (called by the
library's `onConsent` and `onChange`) hands it `{ isMeasurementGranted: true }`, for a new
acceptance and for a returning visitor whose choice is stored. It pushes
`gtag('consent', 'update', { analytics_storage: 'granted' })` first, then starts
`gtm.js` when the browser is idle. A refusal and a visitor who has not answered
load nothing from Google, and the head carries no `noscript` frame, since a visitor
without JavaScript cannot answer the banner. A visitor who withdraws in the preferences
panel sets `analytics_storage` back to denied and `window.goodboyConsent.isMeasurementGranted`
to false, the library clears the `_ga` cookies, and when Tag Manager was already
requested the page reloads once, so the tag is gone. The reload cannot loop: a fresh
page has no tag, so it never reloads again. The loader installs `onPreference` in the
head, before the module script that starts the library. `check-seo` fails a Google
script, frame or image in the static HTML, a repeated Tag Manager id, a Consent Mode
default that comes after it, and a module script that comes before the Consent Mode
default or before the preference handler. The footer's Cookie settings link carries
`data-cc="show-preferencesModal"`, which opens the preferences panel and, without
JavaScript, goes to `/cookies`. The policies are our own pages, `/privacy` and
`/cookies`, written in `website/src/pages/content/legal/` and registered in
`STATIC_PAGES.ts` and `CONTENT_PAGES.tsx`; the controller line is `SITE.controller`.
A change to what the site collects changes those two pages in the same commit.

## Counted visits

`head.html` sets `window.goodboyConsent.isCounted` before anything can count. It is false
for a known crawler, for an automated browser and for a browser we switched off. When it is
false, `website/src/lib/isVisitCounted.ts` drops the Vercel page view and the Tag Manager
loader stops, even after consent. To keep your own visits out, open
`https://getgoodboy.dev/?count=off` once in each browser you use, phone included. It writes
`goodboy.count` to local storage, and `?count=on` removes it. A bot that sends the user agent
of a normal browser still counts, so read the country and the referrer before you trust a peak.

## Tracking events

Four actions carry an event, and no link text, class or menu is read. The spec is
`website/src/lib/trackEvents.json`: `download_click` (`platform`, `package`,
`cta_location`, `app_version`), `star_click` and `demo_click`
(`cta_location`) and `copy_install_command` (`install_method`). A component
declares its action with `trackAttributes` from `website/src/lib/trackAttributes.ts`, which writes
`data-track` and one `data-track-<parameter>` attribute per parameter, and
`downloadTrack` writes the download set. One click listener on the document,
started by `website/src/lib/mountRoot.tsx` for every page entry
(`website/src/lib/startTracking.ts`), reads the attributes with `readTrackEvent` and
pushes the entry `dataLayerEntry` builds: the event, every parameter of the spec
set to `undefined`, then the event's own values. Tag Manager keeps `dataLayer`
keys from one push to the next, so without the reset a download's `platform`
would ride along on the next `copy_install_command`. It pushes nothing, and queues
nothing, unless `window.goodboyConsent.isMeasurementGranted` is true (Cookie consent
above). An event or value outside the spec is dropped, and `check-seo` fails the
build on a `data-track` outside it and on a `data-download` or `data-star` link
without one.

The Tag Manager container (`GTM-5NM3VX7Q`) mirrors the spec with two tags. The
Google tag loads Google Analytics on every page. One Google Analytics event tag
fires on one custom event trigger whose regex lists the four event names, sends
the `dataLayer` event name as the Google Analytics event name, and maps each
spec parameter through its own Data Layer Variable (`DLV - <parameter>`). Google
Analytics holds one event scoped custom dimension per parameter, and
`download_click` is the key event. A new event is a line in the spec, a
`data-track` in the markup and its name in the trigger regex. A new parameter
is also a Data Layer Variable, a row in the event tag and a custom dimension.
The container reads no link text, class or URL.

Every page also pushes one `page_type` value to the local `dataLayer` as its
page is built (`website/src/prerender/pageTypeScript.ts`, placed in the head by
`pageHead` after the consent defaults and before Tag Manager can load). The value
is the page kind of `website/src/prerender/PageMeta.ts` in snake_case, made by
`pageType`: `home`, `features`, `guide`, `docs_index`, `doc`, `changelog_index`,
`release`, `legal` or `not_found`. The push only fills a local array, so it sends
nothing and sets no cookie before consent. `page_type` is not a spec parameter, so
the click entry reset in `dataLayerEntry` never clears it. The Google tag sets
`content_group` from a Data Layer Variable of `page_type`.

## Components

All in `website/src/components/`, each with its own CSS file.

- `Statement`, an eyebrow, a heading and a lead of 20 words or fewer. No h1, h2
  or h3 ends with a period.
- `CardRow`, a row of cards, each a mock or a short caption. Its cards line up
  with the heading's left edge.
- `Capture`, the stage frame and the crop of an app capture the home page shows,
  and `ReadMore`, the link at the end of a section, marked `data-see-more`.
- `NavMenu`, the sheet that holds the nav links on a phone.
- `StarButton`, every GitHub star link to `SITE.repo`, with a star and no
  count. The `ghost` variant says Star on GitHub and sits next to the download in
  the hero and at the end of a guide. On touch devices the filled `touch` variant
  says Save on GitHub, in the hero, the install block, the features page and the
  nav sheet. On the home page a `CtaNote` below it says to download Goodboy on your computer.
- `BrandIcons`, the provider marks, in their brand colours with the names in
  tier 3. Each hex is sourced and recorded in `brandIcons.source.json`.

A "learn more" link carries `data-see-more` and points at a `/features#cluster`
anchor. A link to a feature doc points at its page on the site,
`/docs/<area>`, and the GitHub copy (`FEATURES.md` or
`docs/features/<area>.md`) is the secondary link; either sits only on a
`refLink` or in the footer. The nav receives the current section as its
`current` prop and marks that link with `aria-current="page"`, in the desktop
links and in the phone sheet alike.

## Phones

A touch device is told by pointer, `(hover: none) and (pointer: coarse)`, never
by width. `.onlyFine` hides an element on touch and `.onlyCoarse` hides it with
a mouse, both in `src/styles/base.css`. On touch the hero download buttons and the
install block give way to one filled `StarButton`, and the hero keeps its
Explore the features link. A phone has no
`[data-download]` element, and every button, `.btn` and nav link is 44 px tall
or more.

Below 600 px the footer stacks Product, Docs and Community in the first column
and gives Guides the second, and a wrapped footer label keeps a 22 px line. The
column of a doc, guide or release page (`.prose` in `ContentPage.css`) breaks a
long token, so the page never scrolls sideways; only a table or a code block
scrolls inside its own box.

## Downloads

Downloads live in the hero, under the tour beat on models and in the install block; the nav carries none.
Every `[data-download]` link is a direct file download from
`https://github.com/akhayam99/goodboy/releases/download/v<version>/<asset>`,
never the releases page. `src/lib/downloads.ts` builds the four asset URLs
(`.dmg`, `.AppImage`, `.deb`, `.rpm`) from `LATEST_VERSION`, the newest
snapshot in `src/data/releases/`. That snapshot lands in the version bump
commit, before the release build attaches the assets, so for a short window the
build-time URL can 404. `useDownloads` closes that gap: once per session it
reads `api.github.com/repos/akhayam99/goodboy/releases/latest` (no auth, cached
in `sessionStorage`, failures ignored) and swaps in the real
`browser_download_url` of each matching asset. With no answer, the build-time
URL stays. Nothing falls back to the releases page. The call runs before any
choice on the banner, so the privacy page names GitHub and the cookie page names
the stored list: change them with it.

`usePlatform` picks the primary button: macOS visitors get the DMG
("Download for macOS"), Linux visitors the AppImage ("Download for Linux") and
Install adds `.deb` and `.rpm` links. Any other system gets the macOS button
and a quiet "Download for Linux" link, and its button under the models beat goes to `#install`. The Homebrew line shows on macOS only, since
the tap holds casks and has no Linux formula. A phone has no download buttons.

## Check the page

`pnpm check:page [url...]` drives headless Chrome over a running page (default
`http://localhost:1499/`) at 1440, 1024, 768, 660 and 390 pixels wide, in
in the dark theme, at twice the pixel density. With no url it checks `/`,
`/features`, the ADE guide, the worktrees guide and one page of each content kind; every route passes it. Tag
Manager is blocked during the run.

`/` and `/features` are the marketing pages. On the changelog, docs and 404
pages, which hold repo docs and their screenshots, the check skips the rules
marked "marketing pages" below and lets any link reach a `/docs/<area>` page.

Rules that run on every page:

- No horizontal overflow, no em dash in visible text, no heading that ends
  with a period, and Inter loaded. Marketing pages also have no middot
  triplet; the docs quote app labels that use one.
- A section never runs into the next one, and its content never spills below
  it. The consent card never covers the h1. On `/`, the first button of the hero and the card fit together in
  660 px, what a phone shows with its browser bars open.
- Marketing pages: no raster image in `main`, no `img` and no `picture`,
  except inside a `.capture`.
- No shadow on a mock window or a stage, outside `data-shadow-exception`. The
  features page with no `.mockStage` fails, so the rule cannot pass by finding
  nothing.
- Every image that renders has loaded; an image hidden by the theme is skipped.
- An eyebrow is a `FEATURES.md` group name verbatim, or one of the
  page eyebrows listed in the script (the hero's "Your subscription, our harness" and "All features").
- On `/`, the first heading of each section sits on the shell's left edge,
  within 1 px, unless it is centred. A tour beat with its picture first
  (`data-layout="imageStart"`) puts its text in the second column, and the
  heading sits on that column's left edge instead. On both pages, a card's title and caption
  share the card's left edge.
- Gradients: no gradient paints anything but `--g-stage-gradient` and `--g-ring-shade`, the
  black shade behind the home page rings. A source scan
  of `website/src` fails on any `linear-`, `radial-` or `conic-gradient(` outside
  the token definitions, except in a mask property or in a rule that also sets a
  mask, which is how the running-state ring in `kit/kit.css` is drawn. A
  computed-style scan of the page (pseudo-elements included) fails on any other
  painted gradient. Add no new gradient; use a flat colour.
- Board mock: the cards of a row, across the stage columns, differ in height by
  at most 1 px.
- Copy, on marketing pages: a sentence has at most 20 words, and no word repeats across an eyebrow,
  heading and lead, apart from `goodboy`, `task`, `tasks` and the function
  words `your`, `with`, `that`, `this` and `from`.
- Links: every `data-see-more` points at a real `/features` anchor. A link to
  `FEATURES.md`, to a `docs/features/<area>.md` file or to its `/docs/<area>`
  page sits only on a `.refLink` or in the footer (or anywhere on a content
  page, for `/docs/<area>`), the file exists, and any anchor is a heading in it.
- Download: the download buttons show on `/` with a mouse and never on a phone,
  and every `[data-download]` href starts with `/releases/download/`.

Budgets, in the `PAGE_BUDGETS` constant:

- `/`: at most 11000 px tall at 1440 and 10000 px on a phone, and no section over
  1400 px.
- `/features`: at most 8400 px tall at 1440 and 11500 px on a phone, and no
  cluster over 900 px at 1440 or 1300 px on a phone.
- The hero: at least 240 px of `[data-hero-capture]` shows in the first 900 px at
  1440, and the hero capture is fully opaque after load.

Phone run, which emulates touch:

- Visible text is 13 px or more, mock text included. A mock raises its small
  type to 13 px under `(hover: none) and (pointer: coarse)` in its own css or in
  `kit/kit.css`, and keeps its desktop size otherwise.
- Every button, `.btn`, nav link and menu link is 44 px tall or more.
- There is a visible menu button, and on marketing pages a visible
  `[data-star]` element.

Coverage, once per run: every group in `FEATURES.md` is in a cluster of
`features.data.json`, and every cluster has an element with its id on
`/features`. Each cluster has 3 to 5 main items, an `also` noun for every other
item, and a guide link whose label is the title of its area file and whose area
is one of its groups. Every `###` entry of those area files is an item of the
cluster, every item is a `###` entry or a small features table row of one of
them, and every main item is a main item of the `FEATURES.md` index. `--shots <dir>` also saves every heading, and `--verify-icons`
compares the provider mark paths with their pinned simple-icons files over the
network. The fill is free, since the marks carry brand colours. The heading rule
itself lives in [docs/writing.md](../docs/writing.md).

## One invented world

Every name, number and time on the page belongs to one invented world, and
every mock agrees with every other. The canon lives in
`apps/desktop/src/app/components/MockScene/scenes/brand/canon.ts`: workspace
Harborline with `payments-api`, `notify-relay` and `ledger-core`; the task
HBL-412 "Stop retried webhooks posting a second credit" on branch
`hl/fix-duplicate-credit`, with pull requests `payments-api` #318 and
`notify-relay` #57, while `ledger-core` is only read; $3.47 spent so far; the
people Dana R., Kenji W., Marta L. and Omar T. A repo the story only reads has
no branch or pull request in any mock, and any number in the copy matches the
mock next to it. Nothing on the page names a real person, customer or
repository. When the canon changes, it changes everywhere in one pass.

## Image frames

Every frame that hosts a picture reads its corners from tokens in
`website/src/styles/base.css`: `--r-stage` for the outer radius, `--stage-pad` and
`--stage-border-width` for the space inside it, and `--r-shot` for the picture
or window it holds, which is the larger of `--r-view` and the outer radius minus
the padding and the border. A new frame or window inside a stage uses
`--r-shot` and never a number. A feature-guide figure is a picture with its own
transparent-cornered frame, so `.prose` draws no border or clip around an image
from `features/`.
