# Search, titles and prerender

> **Read this when** you change how a page is rendered at build time, its title,
> description or JSON-LD, the sitemap, `llms.txt` or the feed, or `check:seo`
> fails. **Not for** what a page shows ([pages.md](pages.md)).

## Prerender

Every page ships its full text as HTML, so a crawler or a link preview that runs
no JavaScript reads the same page a visitor does.
`website/scripts/prerender.mjs` runs the client build, then a server build of
`website/src/prerender/renderSite.tsx`, and writes what `renderSite` returns
into `dist/`: each template's `<!--app-html-->` mark gets the page rendered with
`react-dom/server`. The client entries mount through
`website/src/lib/mountRoot.tsx`: it hydrates prerendered HTML and renders from
scratch in `pnpm dev` or when the root holds no element, as the unbuilt
templates do.

Server and client must render the same first frame: a component reads the
browser (`window`, `matchMedia`, storage) only in an effect or a handler, never
while it renders. The nav takes the current section as a prop for the same
reason.

## Titles and descriptions

- **Where they come from.** The templates hold no title or social tags.
  `pageHead` in `website/src/prerender/` writes them at each template's
  `<!--app-head-->` mark from the page's meta (the home and features meta live
  in `website/src/prerender/STATIC_PAGES.ts`): title, description, canonical,
  Open Graph and X card, all from one title and one description.
- **Length.** A title names what the page is for in the words people search,
  such as agentic development environment, Claude Code, Codex, Cursor or git
  worktrees, in 30 to 60 characters; a description takes 70 to 155
  (`website/scripts/lib/seoCheck.mjs`).
- **A title that runs long.** A generated title that runs long is cut by
  `fitTitle` at the last clause (comma, colon or " and ") that fits, else at a
  word, with no ellipsis. A guide title takes ` | Goodboy` only when the whole
  title still fits in 60 (`guideTitle`).
- **A generated description.** A generated description ends on the last whole
  sentence that fits in 155 (`clipText`). When the whole sentences that fit are
  under 70, a docs description keeps them and adds the page's first topics that
  fit ("Covers ..."). It is cut at a word with an ellipsis only when the first
  sentence alone is too long.

## JSON-LD

- **The graph.** Every page ends its head with one JSON-LD `@graph`, built by
  `website/src/prerender/jsonLd.ts`: the schema.org Organization and WebSite
  with the GitHub and X profiles, the SoftwareApplication with the newest
  snapshot's version, date and release notes link and the four download URLs,
  then the page itself and its BreadcrumbList when it sits below the home page.
- **Types.** A doc page and a guide page (the ADE guide included) are a
  TechArticle with a `headline`, its `mainEntityOfPage`, the social picture, the
  author and publisher; a guide also has its `datePublished` and `dateModified`, from the `published` and `updated` dates
  in its data. A release page is a WebPage with the `datePublished` of its
  snapshot, the three index pages are CollectionPages, and every other page a
  WebPage.
- **Only what the page shows.** Mark up only what the page shows: no rating, no
  `license` and no FAQ that isn't on the page.
- **FAQ.** The home page, the ADE guide page and each topic guide with a FAQ add
  a FAQPage built from the same questions the page prints (`HOME_FAQ`,
  `guideFaqOf`). Google stopped showing FAQ rich results in May 2026; the markup
  stays for other engines and agents, and earns no ranking.
- **The check.** The check fails on a type outside that list.

## Sitemap, llms.txt and the feed

- **One list of pages.** `website/src/prerender/PAGE_REGISTRY.ts` is the one
  list of pages: the home page, features, every content page and the 404, each
  with its `PageMeta`. The build writes `dist/sitemap.xml` and `dist/llms.txt`
  from it, so they cannot disagree, and `/changelog.xml` from the release
  snapshots; a new release or doc shows up in all three on its own.
- **Patch releases.** A patch release (`x.y.z` with `z` not 0, decided by
  `isPatchRelease`) is `noindex`: its page still renders and the changelog index
  and the feed still link it, but the sitemap and `llms.txt` leave it out.
- **Dates.** A page has a `lastmod` only when its date is true: a release page
  has its snapshot date, the changelog index, the home page and features the
  newest release date, a guide its `updated` date (shown on the page as Last
  updated), `/guides` the newest of those, a docs page the date of the last
  commit to its `docs/features/<area>.md` (read from git at build time by
  `website/vite/docDates.ts`; a checkout without history leaves it out) and
  `/docs` the newest of those.
- **`llms.txt`.** `llms.txt` is a plain index for agents that reach the site:
  the home description, then Product (home, features, `/guides`, the ADE guide
  and the topic guides), Docs, the newest ten releases and Download, one line
  per page.
- **Nothing by hand.** No sitemap or `llms.txt` lives in `website/public/`, so
  there is none to edit by hand, and the SEO check fails when the sitemap,
  `llms.txt`, the feed and the built pages list different URLs (the feed lists
  every built release page, the sitemap and `llms.txt` only the indexed ones).
- **`llms-full.txt`.** `dist/llms-full.txt`, linked from `llms.txt`, is the full
  text of the ADE guide, every topic guide and every docs page, each under its
  own `#` heading with its canonical URL (`llmsFullTxt`). Relative links in the
  docs become absolute site or repository URLs, mapped by the same `siteHref`
  the docs pages use.
- **Not found.** `/404` is the branded not-found page, built from the content
  template and marked `noindex`. Vercel serves `404.html` for any path it
  doesn't know.

## The check

- **What fails.** `pnpm build` ends with `website/scripts/check-seo.mjs`, which
  reads the final HTML in `dist/`, without Chrome, and fails the build on a
  structural error: a missing or shared title or description, not exactly one
  h1, a skipped heading level, a canonical that is not the page URL, a page and
  the sitemap that disagree, an `img` without `alt`, `width` or `height`,
  JSON-LD that does not parse, names a type outside its list or cites an `@id`
  the graph lacks, a broken internal link, a redirect chain, and a Tag Manager
  id that is repeated or comes before the Consent Mode default.
- **What warns.** A title outside 30 to 60 characters and a description outside
  70 to 155 are warnings, on indexed pages only: a `noindex` page such as `/404`
  skips the length rules. The maximums are where results usually cut a line.
- **Strict.** No ledger holds known problems: `pnpm check:seo` fails on any
  error and `pnpm check:seo --strict` fails on any warning.
- **Where.** The rules live in `website/scripts/lib/seoCheck.mjs`, the CI step
  `check seo` of `.github/workflows/website.yml` runs `pnpm check:seo`.
- **A page that moved.** A renamed or removed page keeps its old URL alive: add
  a permanent redirect to `redirects` in `vercel.json` and leave the old path in
  `website/scripts/seo-published-paths.json`, which only gains lines. The check
  fails when a published path is neither built nor a redirect source, when a
  redirect points at a page that is not built or at another redirect, and when a
  link on the site uses a redirect source.
