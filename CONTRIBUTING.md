# Contributing

> **Read this when** you want to send a first pull request to Goodboy. **Not for**
> the full rules of branches, commits and CI, see
> [CONVENTIONS.md](./CONVENTIONS.md), nor a security problem, see
> [SECURITY.md](./SECURITY.md).

Thanks for helping. For a bug or an idea,
[open an issue](https://github.com/akhayam99/goodboy/issues). Before a large
change, open one first and say what you want to do, so nobody works for nothing.

## Set up

1. Fork the repository and clone your fork.
2. Install Node 22, pnpm 10.33.4, a Rust toolchain and the
   [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).
3. Install and start the app:

   ```bash
   pnpm install
   pnpm tauri:dev
   ```

A development build keeps its own database, so it never touches the one of the
Goodboy you work with.

## Make the change

1. Cut a branch from `main`. One branch, one concern.
2. Find the page for your change in the [docs map](./docs/README.md), and the steps
   in [docs/recipes](./docs/recipes/) when there is a recipe.
3. Follow the [code rules](./AGENTS.md). They hold for people and for agents.
4. Change the doc that describes what you changed, in the same pull request.

## Check it

```bash
pnpm gate:quick
```

It runs the checks your changed files need and ends with `gate ok`, or names the
step that failed and its log. CI runs the rest.

## Open the pull request

- The title reads `type(scope): what changes`, like
  `fix(desktop): keep the scroll position after a reload`: lower case, no period, at
  most 62 characters.
- The body says what now works, why, and how you tested it. Add a picture when
  something on screen changed.
- Small is faster to read. Leave the version number and `CHANGELOG.md` alone: the
  maintainer writes them at the release.

The reviewer reads for what a test can't see. The list is in
[REVIEW.md](./REVIEW.md), and reading your own diff against it first saves a round.

Your change ships under the [MIT license](./LICENSE.md).
