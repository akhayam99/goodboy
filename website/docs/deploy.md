# Deploys, caches and headers

> **Read this when** you change what makes the site deploy, a redirect, a cache
> or a security header, or a change did not reach the live site. **Not for** the
> demo ([demo-site.md](../../docs/mock-screenshots/demo-site.md)) or the pages
> ([pages.md](pages.md)).

- **Clean URLs and caches.** `vercel.json` sets `trailingSlash: false`, so
  `/features/` redirects to `/features`, and caches `/assets/` and `/fonts/` for
  a year as immutable. A hashed asset changes name when it changes; the font
  carries its version in its name, so a new font file needs a new name.
- **Headers.** Every path gets the security headers of the demo
  (`apps/desktop/vercel.json`): no framing by another site, no type guessing, a
  short referrer and no access to devices. The policy has no script rule,
  because the head holds inline scripts and Tag Manager loads more after
  consent. `website/scripts/security-headers.test.mjs` keeps the two files
  equal.

## When it deploys

- **No deployment on a push.** Vercel creates no deployment on a push:
  `vercel.json` sets `git.deploymentEnabled` to false, because a deployment its
  ignore step cancels still counts against the Hobby limit of 100 a day.
- **The workflow.** The `vercel` workflow (`.github/workflows/vercel.yml`)
  deploys instead, with the Vercel CLI and the `VERCEL_TOKEN` repository secret:
  production on a push to `main`, a preview on a pull request from this
  repository.
- **The secret.** Only the steps that talk to Vercel get the secret:
  `vercel build` runs our code on the settings already pulled and needs no
  token.
- **What counts as a change.** It first runs `scripts/website-ignore-build.mjs`,
  which deploys only when something the site reads changed: `website/`,
  `CHANGELOG.md`, `FEATURES.md` or `docs/features/`.
- **What it compares.** On `main` it diffs against the commit of the last ready
  production deploy, read from Vercel (each deploy carries it as `deploySha`),
  so a failed deploy is retried by the next push; with no such commit it
  deploys. On a pull request it diffs against the merge base with `origin/main`,
  and deploys when that base cannot be found.
- **Docs are a deploy.** The changelog and the docs are prerendered into static
  pages at build time, so a change to them is a deploy.
- **A new input.** A new build input outside `website/` joins the path list in
  that script, or its change never reaches the live site.
- **No secret.** Without the secret the workflow warns and deploys nothing.
- **By hand.** Run it by hand (`gh workflow run vercel.yml`) to deploy `main` to
  production without the check, website only (the demo still waits for a release
  commit), for example after Vercel refused a deploy at its daily limit.
