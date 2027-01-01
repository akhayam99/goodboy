# The demo site

> **Read this when** you build, preview or deploy demo.getgoodboy.dev, or add
> something to a scene that must not be public. **Not for** what the demo plays
> ([demo.md](demo.md)) or the website
> ([website/README.md](../../website/README.md)).

## Build it

`pnpm --dir apps/desktop build:demo` typechecks and builds a production mock
site into the gitignored `apps/desktop/dist-demo/`. The script in
`apps/desktop/package.json` enables `VITE_GOODBOY_MOCK=1`, uses mode `demo` and
sets a relative asset base, so the same output serves the root of
`demo.getgoodboy.dev` and `vite preview` without the Tauri runtime. It uses the
existing mock entry in `apps/desktop/src/main.tsx`.
`apps/desktop/src/shared/lib/scrollerStyle.ts` returns the browser scrollbar
default before scene IPC is installed, so the root provider does not call native
IPC during that first mount. Do not include private values in `VITE_*` or
`TAURI_ENV_*` variables: the `envPrefix` in `apps/desktop/vite.config.ts`
exposes those prefixes to the client.

Mode `demo` also changes the scene a bare URL opens: `MockScene/index.tsx` falls
back to `demo` (the playground) in that mode and to `workspace` in mock dev.
Preview with
`pnpm --dir apps/desktop exec vite preview --outDir dist-demo --port 5194 --strictPort`
and open `http://localhost:5194/` for the playground, or
`http://localhost:5194/?scene=chat-shell` for a single frame.

## What is public

Keep source maps off for public output. The eager registry in
`MockScene/registry/index.ts` bundles every scene fixture, not only the
playground's, so every fixture is public: paths are
`~/code/<mock company>/<repo>` (never `/Users/` or `/home/`), email addresses
sit on a mock company or reserved domain, and nothing is shaped like a provider
or GitHub token. `__tests__/regressions/scene-fixtures-are-public-safe.test.ts`
fails CI on any of the three under `MockScene/`.

## A phone

A phone never gets the playground. When the pointer is coarse and nothing hovers
(`(hover: none) and (pointer: coarse)`, never a width), `MockEntry` lazy-loads
`MockScene/demo/phone/DemoPhone` instead of `MockScene`, so no scene chunk and
no iframe loads. The page says what Goodboy is, stars the repository and hands
the canonical demo link (with a valid chapter hash) to the Web Share API, or
copies it and confirms only once the clipboard resolves. A cancelled share
changes nothing; a failed copy shows the link in a read-only field to select by
hand and turns the button into Try again. A tablet with a trackpad reports a
fine pointer and gets the playground. `shouldOpenDemoPhone.ts` owns the rule and
`DemoPhone.test.tsx` pins it.

## Published demo

- **Where.** The demo lives at `demo.getgoodboy.dev`, a Vercel project of its
  own next to the website's. `apps/desktop/vercel.json` holds the build: no
  framework, `pnpm install --frozen-lockfile --ignore-scripts` (the root
  `prepare` runs `lefthook install`, which fails without a `.git` folder, and
  the demo needs no other install script), `pnpm build:demo`, output
  `dist-demo`, clean URLs, a year of `immutable` cache on the hashed `/assets/`,
  revalidation on every other path, and headers that allow framing by the same
  origin only (the playground iframes its own beats). The file sits outside
  `dist/` and `src-tauri/`, so the Tauri build never reads it.
- **What it sends.** The demo bundle carries no telemetry and no cookie. Its one
  network call is Vercel Web Analytics, cookieless, added by the `demoPlugins`
  Vite plugin in `apps/desktop/vite/demoHtml.ts`: it runs only for `--mode demo`
  and only in a build, and adds
  `<script defer src="/_vercel/insights/script.js">` and an early theme script
  to `dist-demo/index.html`, plus a static "Loading the Goodboy demo" line under
  the boot tile, which leaves with `#boot-shell` when the app mounts.
- **What stays out of the app.** The Tauri build, `pnpm dev` and the app's own
  `index.html` never carry either, and `apps/desktop/vite/demoHtml.test.ts` pins
  that.

The last section of the website links it on a computer, through `SITE.demo` in
`website/src/lib/site.ts`. A phone gets no link.

### When it deploys

- **On a release.** Production deploys only on a release commit, so the demo
  always matches the version on the download page. Vercel creates no deployment
  on a push (`git.deploymentEnabled` is false in `apps/desktop/vercel.json`):
  the `vercel` workflow (`.github/workflows/vercel.yml`) runs
  `scripts/demo-ignore-build.mjs` and deploys with the Vercel CLI only when it
  says so. On `VERCEL_ENV=production` it builds only when a release subject
  (`chore(repo): release X.Y.Z`, with or without ` (#N)`) landed since the last
  ready production deploy, which the workflow reads from Vercel, or, when that
  commit is unknown, when the first line of `VERCEL_GIT_COMMIT_MESSAGE` is one.
  It skips every other push to `main`.
- **A preview.** A preview of another branch builds only when the branch changes
  what the demo shows: `apps/desktop/src`, `index.html`, `public`, `vite`, the
  Vite and TypeScript config, `package.json` and `vercel.json` of
  `apps/desktop`, `packages/*/src`, `packages/*/package.json`,
  `tsconfig.base.json` or `pnpm-lock.yaml`. A pull request diffs against its
  merge base with `origin/main`.
- **A shallow clone.** In a shallow clone `scripts/lib/changedSinceBaseOf.mjs`
  fetches `main` and deepens the clone, up to five times by 1000 commits, until
  the merge base appears, through `origin` or the GitHub repository Vercel
  names. When it still finds no base, or git fails, the preview builds.
- **A new input.** A new demo input outside these paths joins `DEMO_PATHS` in
  the script, or its change never reaches a preview.
  `scripts/demo-ignore-build.test.mjs` and
  `scripts/lib/changedSinceBaseOf.test.mjs` pin every answer.

### Settings of the project

Set by hand in the Vercel project, since `vercel.json` cannot:

- Git repository `akhayam99/goodboy`, Root Directory `apps/desktop`, "Include
  files outside the root directory in the Build Step" on (the default), so the
  install reaches the workspace root and `scripts/`.
- Production Branch `main`, Node.js version 22.x or later.
- Environment variable `ENABLE_EXPERIMENTAL_COREPACK=1`, so the build uses the
  `packageManager` pin in the root `package.json`.
- Domain `demo.getgoodboy.dev`, with the DNS record Vercel asks for.
- Web Analytics on for this project, which serves `/_vercel/insights/script.js`,
  and Speed Insights off. Leave every other environment variable empty: anything
  named `VITE_*` would ship in the bundle.
