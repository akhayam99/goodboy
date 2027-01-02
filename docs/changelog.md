# Changelog format and what a change updates

> **Read this when** you write a section of `CHANGELOG.md`, or your pull
> request changes something a user sees and you need to know which pages,
> figures and Guide lines move with it. **Not for** how words read everywhere else
> ([writing.md](writing.md)) or how the pictures are shot
> ([changelog-pictures.md](mock-screenshots/changelog-pictures.md)).

The maintainer writes the section of a release when the release is cut. A pull
request brings its own docs, site text, figures and Guide lines, and leaves the
section and the version number to the release.

## The changelog format

Goodboy reads `CHANGELOG.md` packaged into the app (entries older than v0.5.0 fall back to plain markdown). `changelogFormat.test.ts` lints every
release from v0.5.0 on in CI: a release that breaks this contract fails the
build. If `CHANGELOG.md` and this doc disagree, match the file and fix this
doc.

```text
## Goodboy v0.7.0

This release lets you open plans and reports as files, and makes replies to reviewers sound like you.

This version updates your data in one direction. To go back to 0.6, restore the backup Goodboy made before updating.

### New

#### Replies to reviewers in your voice
<!-- gb area=review screen=settings/workspace/review-replies pr=1886 -->

Replies to review comments follow two templates, one for a fix and one for a change you decline, and the agent writes only the reason.

### Fixed

- Fixed learning your reply style stopping when a provider reached its usage limit. <!-- gb area=review pr=1886 -->
```

- Section heading `## Goodboy vX.Y.Z`, exact. Add it above the previous one.
- One opening sentence under the heading: max 160 characters, no PR refs.
- The one-way paragraph is a FIXED sentence, only when the release migrates
  the database, with `X.Y` the previous minor:
  `This version updates your data in one direction. To go back to X.Y, restore
the backup Goodboy made before updating.` Nothing else.
- Then `### New`, `### Improved`, `### Fixed`, in that order, at least one.
  Never `### Fixes`.
- A New/Improved entry is a `#### ` title (sentence case, no PR ref, no
  period, max 60 characters), followed immediately (no blank line) by a
  hidden meta comment: `<!-- gb area=<area> screen=<screen> image=<name>
theme=<light|dark> pr=<numbers> -->` (`area` required, the rest optional, no spaces inside a
  value). Then one or two paragraphs (the first entry of the release may have
  three), max 70 words each.
- A Fixed entry is one line: a bullet, its text (max 30 words), then the meta
  comment at the end, e.g. `- text here <!-- gb area=<area> pr=<numbers> -->`.
- `area` is a closed list: `sessions`, `agents`, `workflows`, `review`,
  `artifacts`, `inbox`, `providers`, `integrations`, `scripts`, `storage`,
  `settings`, `app`. `screen` is a closed list of in-app destinations, see
  `features/changelog/changelogScreens.ts`.
- Never put a PR number in the visible text (no `[#1886]`): it lives only in
  the `pr=` meta. Never link in the prose. `code` only for keys and commands.
- Denylist enforced by the lint: em dash, middot, "follow-up", "not yet",
  "coming soon", "will".
- `image=<name>` names a before/after pair in
  `docs/changelog/<version>/<name>-{before,after}-{dark,light}.webp`, captured
  with `scripts/changelog-shots.mjs <scene> <name> <before|after>` from a
  mock scene: the full 1360×850 window, or the scene's `[data-shot]` element
  when it has one ([changelog-pictures.md](mock-screenshots/changelog-pictures.md)).
  Run it once per checkout with `pnpm dev` up in `apps/desktop`, then move
  the files from the `next` staging folder to `docs/changelog/<version>/`. A
  brand-new screen only ever gets an `after` pair. A release that already
  shipped can gain pictures later, in the same folder and under the same
  caps. The app fetches each file from `main` at
  `docs/changelog/<version>/<file>` first, then from the release tag
  `v<version>` when `main` fails, so a picture committed after the tag still
  shows. The app renders it whole, at its own shape up to 480px tall,
  with a Before/After switch on `Improved` entries, and shows nothing when the
  picture is missing, offline, or unreadable. `scripts/release-notes.mjs` expands it into
  a `<picture>` under the entry when it builds the tagged release's GitHub
  body; the in-app parser ignores that block.
- `theme=<light|dark>` goes with `image=` and pins the entry's pictures to one
  theme, for a change that only one theme shows (a light mode entry gets
  `theme=light`). What's new and the GitHub body then show that theme's files
  whatever theme the reader uses, and the folder keeps only that theme's
  `<name>-{before,after}-<theme>.webp`.

## How an entry reads

- The opening sentence names the one or two changes that matter most. It isn't a
  list of the entries.
- A title is the name of the feature, in words a person would search for.
- An entry opens on what you can do now. It says why only when that isn't
  obvious, in one sentence that starts with "We".
- A fix starts with "Fixed" and names what you saw go wrong. Never the cause, how
  long it lasted or who it hit.
- Use the words on the screen. Small changes on one screen are one line that
  names the screen.
- Left out: what a person can't see, limits and numbers of the machinery, where a
  security problem was, and anything about the site, the docs or the notes.

## What a pull request updates

[AGENTS.md](../AGENTS.md#docs-move-with-the-code) holds the rule. For a change
a user sees, it means these pages:

- Update `README.md`, the relevant `docs/features/<area>.md`, its index
  entry in `FEATURES.md`, and `website/`: drop what is no longer true and
  add what is new. Edit them in place, never rewrite them from scratch.
- Every user-facing feature you add or change gets its website
  text updated in the same PR, or a new entry when none tells it yet. The
  website shows photos of the app from `website/src/pictures/files/`: take
  the ones the change made stale again. Re-shoot every figure the
  change made stale in `docs/readme/`, from the mock scenes as
  [mock-screenshots.md](mock-screenshots.md) describes, at a scale of 4 or
  more, in both themes. Feature-area guide figures go to goodboy-media through
  `pnpm features:shots`, at its default scale of 3, in both themes. A
  bug fix changes no figure.
- Every figure in `docs/features/` has a caption under its `<picture>`,
  `<sub>Screenshot from Goodboy X</sub>`, so a reader sees how old it is.
  README figures carry none. `docs/figures.json` holds the version of each
  figure. The shot
  scripts write it when they run, and a figure left as it is keeps its
  version. `pnpm run check:doc-refs` fails when a figure has no entry, when
  a caption does not match its entry, or when an entry names no figure.
  `node scripts/check-figure-versions.mjs --write` writes the captions from
  the manifest.

### The in-app Guide

The Guide (Help in the menu bar, Search or run) explains Goodboy chapter by
chapter, in the order a task lives. Its text is in
`apps/desktop/src/features/settings/guide/`: `startChapters.ts`, `placeChapters.ts`
for the place chapters, which follow the rail, `workChapters.ts` and
`referenceChapters.ts`. `guideChapters.ts` joins them.

- Find the chapter your change touches. Remove what is no longer true, add
  what is new, and keep each chapter short and plain: `guideChapters.test.ts` holds a lead to 35 words,
  a point to 60, a chapter to 7 points and the Guide to 4,000 words, and
  fails on a version number, a page a feature flag hides or the word
  project for a folder.
- A renamed chapter keeps its old id in `resolveGuideChapter.ts`, so the
  links that open the Guide on a chapter still land.
- Check every changed sentence against the code. Screen
  names and button labels in the Guide must match the app exactly.
- A chapter link opens a screen through a `GuideTarget`. If you moved
  or renamed a screen, fix the link.
- Run `pnpm --filter @goodboy/desktop exec vitest run src/features/settings/components/GuideStudio`.
