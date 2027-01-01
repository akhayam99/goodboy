# The pages of the site

> **Read this when** you add or change a page of the site, a section of the home
> page, a guide, or the way docs and releases become pages. **Not for** titles,
> the sitemap and deploys ([search.md](search.md), [deploy.md](deploy.md)) or
> the words ([docs/writing.md](../../docs/writing.md)).

Every page but the home page and `/features` exists only in the build.

## Home

- **Where.** `/`, the landing page, from `website/index.html` and
  `website/src/pages/home/HomePage.tsx`. Its sections live in
  `website/src/pages/home/sections/`, and `HomePage.tsx` holds their order.
- **The idea.** The page follows one task. The hero shows the app at work over
  the first light. It has no demo link: that one sits in Install.
- **Problem and Rings.** Problem says why the app exists: the trouble on the
  left, what Goodboy does about it on the right. Rings orbit the coding agents
  on the outer ring and the tools on the inner one, with CSS alone;
  `useIsOnScreen` pauses them off screen and `prefers-reduced-motion` stops
  them.
- **Story and Roles.** Story is `id="tour"`, which `SITE.howItWorks` points at:
  four `Chapter`s, from the issue to the merge, each at a later hour of the day,
  and `Roles`, the ten agents with what each may change (`TEAM_ROLES.ts`).
  Agents of one task share its branch, so no line may say that each agent has
  its own worktree.
- **Levels.** Levels shows what each of the five levels asks you
  (`RUN_LEVELS.ts`); both follow `docs/features/start.md` and the root README.
- **Calls to action.** The home page repeats its call to action at the end of a
  block, never between two steps of the task: `SectionCta` after Models and
  after Local, never two within one phone screen, a download on a computer and
  `StarButton` on touch. A button holds two or three words, and a note of one
  short line under it says the rest.
- **Day and Local.** Day shows four more parts of the app (a swipe row on a
  phone) and Local says what stays on the computer. A section links to a
  `/features#<cluster>` anchor and, when a guide goes deeper, to that guide.
- **The header.** The header is three glass capsules: the logo, the links with a
  lens that follows the pointer, and GitHub with Download on a computer (on the
  home page only once the hero buttons are out of sight). Below 860 px and on
  touch it is the logo and a round button with three lines. On `/features` the
  group bar takes the place of the links: it pushes them up while you scroll
  (`usePushedNav`) and docks between the logo and the buttons, and on a phone
  the logo, the groups and the menu become one bar.
- **On a phone.** The chapters stack on a phone too: `useStackedCards` measures
  each card, so one taller than the screen scrolls to its end before the next
  covers it, and the phone pictures of the four chapters keep about the same
  height.
- **AdeIntro.** AdeIntro says in a few lines when you need an ADE instead of an
  editor and links the ADE guide, which owns the full answer.
- **Install.** Install is the close band, `id="install"`, right after Faq, so
  its button is also the one that follows the questions.
- **Faq.** Faq holds the questions about Goodboy itself (price, agents, data,
  systems), with the contact address (`SITE.contact`) under its heading; an
  answer opens and closes with a short transition (`FaqItem.tsx`) and its copy
  in `HOME_FAQ.ts`; a guide never repeats one.
- **Plain text.** Every heading and lead is plain text in the prerendered HTML.

## Features

- **Where.** `/features`, one cluster per topic, from `website/features.html`
  and `website/src/pages/features/`. The clusters, their groups and their copy
  come from `features.data.json` in that folder. Vite builds both pages as
  inputs, `vercel.json` serves them without `.html`, and the dev and preview
  servers rewrite `/features` the same way.
- **Main items.** Each cluster shows its main features, not all of them. In
  `features.data.json` every item of the guide stays in the file: 3 to 5 items
  per cluster carry `main: true` and render as cards (four columns, two on a
  tablet, a swipe row on a phone); the text of a card is the first sentence of
  its item in the area file, 25 words or fewer, and
  `node scripts/split-features.mjs --write` writes it; every other item carries
  an `also` noun, and the nouns of the items marked `shown: true` render as one
  plain "Also:" line of two lines at most (the rest live in the area files).
- **Guide links.** `guides` lists one `{ area, label }` per area file, shown as
  "In the guide:" links to its `/docs/<area>` page through `SITE.doc(area)`.
- **What must match.** A main item must also be a main item of that area in the
  `FEATURES.md` index, and an item title is the heading (or small features table
  row) it has in the area file. Check the page fails when they drift.

## Guides

- **The ADE guide.** `/agentic-development-environment`, the guide on what an
  ADE is: a definition, an ADE, IDE and terminal agent comparison table, the six
  jobs of an ADE with how Goodboy does each and a FAQ. Its copy is
  `website/src/pages/content/adeGuide.ts`, rendered by `AdePage.tsx` on the
  content template (build only, like the docs), and its meta is in
  `website/src/prerender/STATIC_PAGES.ts`. Each job links to the `/docs/<area>`
  page and heading that holds its feature. The closing Download button points at
  `/#install`, because a prerendered content page cannot pick a platform build.
  The footer line under the logo links to it on every page, and sits in place of
  a sixth Product link, which would push the home page past its height budget.
  It ends with a Guides section that links the topic guides.
- **The topic guides.** The topic guides, one URL each, each answering one
  question. `SITE.guides` holds their paths. Each is typed data of the `Guide`
  shape in `website/src/pages/content/guides/`, with its paths in `SITE.guides`,
  listed in `GUIDES.ts` and rendered by `GuidePage.tsx` (sections with
  paragraphs, a table (`GuideTable`, which the ADE page uses too), numbered steps with a command, titled items and links, then an
  optional FAQ, a Keep reading list and the Download call to action).
  `CONTENT_PAGES.tsx` builds the `PageMeta` of each from its data, with its
  `published` and `updated` dates, so a guide is in the sitemap and `llms.txt`
  with no other list, and its path is added to `seo-published-paths.json`.
- **Links out.** A claim in a guide links to the `/docs/<area>` heading that
  holds it, and each guide links to the ADE guide and to at least two sibling
  guides.
- **The index.** `/guides` lists the ADE guide and every topic guide by subject
  (`GUIDE_GROUPS.ts`, where a missing guide fails the build)
  (`website/src/pages/content/GuidesIndex.tsx`, a CollectionPage), the header
  links it as Guides, and every guide and the ADE page sit under it in the
  breadcrumb (Home, Guides, the guide), so the URLs stay at the root and need no
  redirect.
- **The footer.** The footer's Guides column links All guides and six of them,
  short labels from `GUIDE_NAV`, because a longer column pushes the home page
  past its height budget; `/guides` and the ADE page list them all.

What a guide must be:

- **People first.** A guide follows Google's people-first rules
  (developers.google.com/search/docs/fundamentals/creating-helpful-content and
  the spam policies). It answers one question a reader already has, and that
  question is the bulk of the page: the Goodboy section comes last and stays
  short.
- **Something new.** It adds something a reader cannot get elsewhere: a real
  command, a screen from the app, a failure we hit, a number with how it was
  measured.
- **One question, one guide.** Two guides never answer the same question;
  sharpen one or merge them. When two guides sit close, one owns the question
  and the other links to it. [Who owns which question](#who-owns-which-question)
  lists the close ones.
- **Claims about other products.** A claim about another vendor's product links
  its official page, and a table of such claims says the day it was read. Only
  `/best-tools-to-run-ai-coding-agents` and `/conductor-alternatives` name other
  tools, and they say that Goodboy is ours.
- **Dates and author.** The `updated` date moves only when that guide's content
  changes, never in a sweep. Under the lead every guide and the ADE page show
  the author's name, linked to their LinkedIn profile, the publication date and,
  when it differs, the date of the last update (`GuideByline`), with the name from `website/src/lib/AUTHOR.ts`, the same
  source as the meta author and the JSON-LD author.
- **Length.** Word count, keyword repetition and an exact-match H1 do nothing; a
  guide is as long as its answer.

### Who owns which question

- The ADE guide: what an ADE is.
- `/agentic-ide`: "ide vs ade" and "agentic IDE".
- `/run-multiple-claude-code-sessions-at-once`: the Claude Code commands.
- `/run-multiple-coding-agents-in-parallel`: how to start and how many.
- `/manage-multiple-coding-agent-sessions`: which session needs you.
- `/git-worktrees-for-ai-coding-agents`: whether each agent needs a worktree.
- `/context-engineering-for-coding-agents`: where each fact lives. It links the
  forget, handoff and AGENTS.md guides for the rest.
- `/control-coding-agent-costs`: spend.
- `/coding-agent-usage-limits`: plan windows.
- `/claude-code-usage-limit-reached`: what to do when Claude Code stops.
- `/gui-for-cli-coding-agents`: how to judge an interface.
- `/claude-code-gui` and `/codex-cli-gui`: what each vendor ships.

## Changelog

- `/changelog`, every release newest first, with the patches of a minor folded
  under it (`groupReleases`), and `/changelog/<version>`, one page per release,
  titled `Goodboy <version>: <summary theme>` in 60 characters or fewer and
  described by its summary, plus the first note entries when the summary is
  short: its date and summary from the snapshot in `website/src/data/releases/`,
  and its New, Improved and Fixed notes from the `## Goodboy v<version>` entry
  in `CHANGELOG.md`. `/changelog.xml` is the Atom feed of the same list. Its ids
  keep the first domain (`changelogFeedId.ts`), so a domain change never shows
  old releases as new in a feed reader.

## Docs

- `/docs`, the feature guide, and `/docs/<area>`, one page per
  `docs/features/<area>.md`, in `FEATURES.md` index order. The doc's title is
  the h1, its first paragraph the lead, and each `###` an h2 with the same
  anchor GitHub gives it. Every area adds the words people search to its page
  title, from a map in `website/src/prerender/SEARCH_HINTS.ts`. Every page
  carries breadcrumbs, a link to the same file on GitHub and its neighbours.
  From 1100 px it also has every doc on the left, grouped like the clusters of
  `/features` (`groupDocs`), and its sections on the right (`Toc`, with the
  current one marked by `startTocSpy`). Guides have the same list of sections.

## How repo docs become pages

- **The template.** These pages exist only in the build: `website/content.html`
  is their one template, and its client entry
  `website/src/pages/content/main.tsx` hydrates the nav alone, since the rest is
  static.
- **What it reads.** The server build reads `CHANGELOG.md`, `FEATURES.md` and
  `docs/features/` from the repo root, so the Vercel project must keep files
  outside `website/` in the build (the default).
- **Markdown.** Markdown renders with `marked` at build time and ships no parser
  to the browser. HTML comments come out with a character scanner
  (`website/src/prerender/stripComments.ts`), not a regex.
- **Pictures.** A doc's `<picture>` with a `prefers-color-scheme: dark` source
  becomes its dark image only, lazy, since the site has one theme
  (`website/src/prerender/themePictures.ts`). Every doc image carries `width`
  and `height` from `website/src/prerender/imageSizes.json`, keyed by its path
  in the media repository, so the page does not shift while it loads; the images
  stay on their current host. After a doc adds a screenshot, run
  `node scripts/sync-image-sizes.mjs <path to the media checkout>` to write its
  size, and `check-seo` fails an `img` without both.
- **Tests.** `pnpm test` runs their tests, and
  `website/scripts/site-copy.test.mjs` holds the site copy to the retired names
  list and the dash rule ([docs/testing.md](../../docs/testing.md)).

## Downloads

- **Where.** Downloads live in the hero, under the tour beat on models, in the
  install block and in the nav.
- **In the nav.** `NavDownload` shows with a mouse or a trackpad only, never on
  touch. On the home page it waits until the hero buttons are out of sight, on
  every other page it is always there. Below 860 px it sits in the menu sheet.
- **The link.** Every `[data-download]` link is a direct file download from
  `https://github.com/akhayam99/goodboy/releases/download/v<version>/<asset>`,
  never the releases page. `src/lib/downloads.ts` builds the four asset URLs
  (`.dmg`, `.AppImage`, `.deb`, `.rpm`) from `LATEST_VERSION`, the newest
  snapshot in `src/data/releases/`.
- **The first minutes of a release.** That snapshot lands in the version bump
  commit, before the release build attaches the assets, so for a short window
  the build-time URL can 404. `useDownloads` closes that gap: once per session
  it reads `api.github.com/repos/akhayam99/goodboy/releases/latest` (no auth,
  cached in `sessionStorage`, failures ignored) and swaps in the real
  `browser_download_url` of each matching asset. With no answer, the build-time
  URL stays. Nothing falls back to the releases page.
- **Before consent.** The call runs before any choice on the banner, so the
  privacy page names GitHub and the cookie page names the stored list: change
  them with it.
- **Which button.** `usePlatform` picks the primary button: macOS visitors get
  the DMG ("Download for macOS"), Linux visitors the AppImage ("Download for
  Linux") and Install adds `.deb` and `.rpm` links. Any other system gets the
  macOS button and a quiet "Download for Linux" link, and its button under the
  models beat goes to `#install`.
- **Homebrew.** The Homebrew line shows on macOS only, since the tap holds casks
  and has no Linux formula. A phone has no download buttons.
