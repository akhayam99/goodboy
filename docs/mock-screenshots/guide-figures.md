# Pictures for guides and the README

> **Read this when** you shoot or reshoot a picture of a feature guide or the
> README. **Not for** the before and after of a changelog entry
> ([changelog-pictures.md](changelog-pictures.md)) or the photos of the website
> ([website/README.md](../../website/README.md)).

- **The story.** The README and feature-area guide docs are captured from these
  scenes. The `brand-*` scenes in `scenes/brand/` tell one Harborline story
  (issue HBL-412, branch `hl/fix-duplicate-credit`, payments-api #318 and
  notify-relay #57, with ledger-core only read), and `scenes/brand/canon.ts`
  holds the names and numbers every picture shares.
- **The brand flag.** Add `&brand=1` to skip onboarding and hide the toasts a
  browser tab raises.
- **README.** The README images live in `docs/readme/`, each as a dark and a
  light file: a hero that moves through nine pages, eight tiles cropped to one
  detail, and three diagrams (`readme-run`, `readme-tools`, `readme-parts`) that
  are SVG with live text, so edit both themes. All of them sit on the website's
  landscape (`website/scripts/draw-landscape.mjs`), one hour of the day each.
- **Guides.** The feature-area guide images live in the public
  [goodboy-media](https://github.com/akhayam99/goodboy-media) repo, as dark and
  light `.webp` pairs.
- **Website.** The website holds its own photos of the app, taken from these
  scenes, see [website/README.md](../../website/README.md).

## Shoot one figure

Every figure in a feature-area guide sits in a stage frame: a thin slate border
in dark, a pale blue-gray one in light, with the app clip inside it.
`scripts/feature-shots.mjs` captures a scene in both themes, clips it, draws the
frame around it and writes `<name>-{dark,light}.webp` into `features/` of a
goodboy-media checkout, `../goodboy-media` next to this repo or the folder
`GOODBOY_MEDIA_DIR` names:

```bash
pnpm features:shots --scene 'board-shell&brand=1' --probe '[role="region"]' --window 1280x720
pnpm features:shots --scene 'board-shell&brand=1' --out board-stage --selector 'main' --window 1280x600
```

- `--probe` prints the box, classes and text of the matching elements, so you
  can pick a `--selector` or a `--clip x,y,w,h` without opening a browser.
- The clip renders at `--scale 3` (default) and the frame is drawn at the same
  device scale, so the app pixels are never resampled.
- The frame has a 16 px radius. The clip inside it takes the larger of 8 px and
  the frame radius minus the frame padding and its 1 px border, the same rule as
  `--r-shot` in `website/src/styles/base.css`. Frames drawn before this rule
  keep the old radii until their file is captured again.
- The frame's corners are transparent, so one file reads on both GitHub themes.
  The dark and light files still follow the OS through `<picture>`.
- The script prints the frame's css width. A frame narrower than 880 gets
  `width="<that width>"` on its `<img>`, or GitHub enlarges it.
- `GOODBOY_SHOT_URL` or `--base` points at the dev server (default
  `http://localhost:5230`).
- The script waits for the app to start before it counts `--wait`, and stops
  when the app does not start in 40 seconds. Look at every file before keeping
  it.
- Put `%20` for spaces inside `--scene`, or Chrome never loads the page.
- `--click "Commits,Sort"` clicks, in order, the buttons, tabs, links or
  `role="button"` rows whose text starts with each name, after the scene loads
  and before the capture. It shoots a state a scene does not open by itself,
  such as a second tab or an open picker. A name that matches nothing stops the
  run.
- `--hover "<css selector>"` moves the pointer to the center of the first match,
  after the clicks and before the capture. It shoots a tooltip or a hover card
  the scene does not open by itself, such as the label of the Now pill in the
  top bar (`--hover '[data-now-limit]'`).
- `--scroll "<css selector>"` scrolls the first match to the top of the window,
  after the clicks and before the capture. It shoots a pane the scene stacks
  below the first screen, such as the activity log under the session overview
  (`--scroll 'input[placeholder^="Search entries"]'`).
- `--frozen-at 2026-11-05T16:00:00` fixes the page clock, so the dark and the
  light shot of one figure show the same times.
- `--out-dir <folder>` writes the two files straight into `<folder>` and records
  nothing in `docs/figures.json`. Use it for a trial shot.
- `--version x.y.z` names the version the manifest records for the figure.
  Without it the shot takes the version of `apps/desktop/package.json` of the
  checkout that runs the script.

All capture scripts start headless Chrome from
`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. Set
`GOODBOY_CHROME` to another binary on Linux or a non-standard install.

## Where the files go

Each feature-area guide points at each file with its raw URL,
`https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/<name>-dark.webp`.
Pictures live outside this repo so each reshoot does not grow its history: push
the new files to goodboy-media first, then the text here. Reusing a name
replaces the picture in place, within the five minutes GitHub caches it.

A figure shows exactly the feature named by the heading it sits under, and its
alt text names what is visible.

## The version under a figure

- **Caption.** Every guide figure has one caption line under its `<picture>`,
  after a blank line: `<sub>Screenshot from Goodboy <version></sub>`. A README
  figure has none, so the page stays short on a phone, and the check fails if
  one gets a caption.
- **The manifest.** `docs/figures.json` is the one source of that version, keyed
  `features/<name>` for a guide figure and `readme/<name>` for a README figure.
  `pnpm features:shots` writes the entry when a capture ends, with the shot args
  as its `recipe`, quoted so a POSIX shell reruns it as typed, so re-shooting a
  figure moves its version and a figure left alone keeps the version it was shot
  at.
- **Trial shots.** A trial shot under a name no guide uses adds an entry no
  picture uses: delete it, because `pnpm run check:doc-refs` fails on it.
- **What the check says.** The same check fails when a figure has no entry, when
  a caption differs from its entry, or when an entry is newer than the repo
  version. `node scripts/check-figure-versions.mjs --write` rewrites the caption
  lines from the manifest.
- **In a worktree.** In a worktree, `../goodboy-media` does not resolve: set
  `GOODBOY_MEDIA_DIR` to the checkout of goodboy-media.

## Reshoot every figure

Start the dev server on 5230 with mock mode on, then run:

```bash
pnpm features:reshoot
```

It replays the `recipe` of every guide figure in `docs/figures.json` through
`scripts/feature-shots.mjs`, one after the other. The README figures have no
recipe. Each finished figure moves to the version of the checkout. A failed
figure is named at the end and the exit code is 1; the rest still run.

- `--area <guide>` shoots the figures named `<guide>` or `<guide>-*`, such as
  `--area inbox`.
- `--theme dark|light` shoots one theme. A figure with one new theme and one old
  theme would lie about its version, so versions do not move.
- `--out-dir <folder>` writes under `<folder>/features`. Versions do not move.
  Use it for a trial run.
- `--dry-run` lists what would be shot. A figure with no recipe is listed as
  "shoot by hand".
- `--base`, `--version` and `--wait` pass through to the shot scripts.

`node scripts/check-figure-versions.mjs --report-stale` lists each figure shot
before the newest change of its guide: it reads the `area=` meta of every
`CHANGELOG.md` entry, maps the area to the guides it touches (the table in
`scripts/lib/staleFigures.mjs`) and compares. The `app`, `integrations` and
`scripts` areas map to no guide and never mark a figure old. The report never
fails the check; run it before a reshoot to see what to redo.
