# Pictures for the changelog

> **Read this when** a changelog entry gets a picture (`image=<name>`). **Not
> for** the words of the entry ([changelog.md](../changelog.md)) or a picture of
> a guide ([guide-figures.md](guide-figures.md)).

A changelog entry can carry a before/after picture (`image=<name>` in
`CHANGELOG.md`, see [changelog.md](../changelog.md)). These come from the same
mock scenes, captured a different way:
`scripts/changelog-shots.mjs <scene> <name> <before|after>` drives headless
Chrome over CDP against the scene at
`http://localhost:5230/?scene=<scene>&theme=<dark|light>` (start `pnpm dev` in
`apps/desktop` first, same as everywhere else on this page), and saves
`docs/changelog/next/<name>-<before|after>-{dark,light}.webp`.

- **`[data-shot]` marks the capture target.** The scene's own root element needs
  this attribute; nothing else does. It is not the same target as a README
  screenshot, which captures the whole viewport. The script clips to this
  element's box, at 680×425 CSS pixels, DPR 2 (1360×850 physical), and converts
  through `cwebp -q 80`. A taller element grows the window to fit, so a column
  can be framed alone with its own width and height. A scene without
  `[data-shot]` is captured whole instead, at a 1360×850 window and DPR 1, so
  the picture keeps the same size. Extra scene params ride in the scene argument
  (`'session-start&kind=workflow'`), and `GOODBOY_SHOT_URL` points the script at
  a dev server on another port. `GOODBOY_SHOT_WAIT` (milliseconds) lengthens the
  render wait, and `GOODBOY_SHOT_BLUR=1` drops focus before the capture so no
  focus ring or tooltip shows.
- **Both themes, one command each.** The script captures dark and light in one
  run; a scene that renders differently per theme needs no extra work, the
  `&theme=` query param already switches it (`MockScene/index.tsx`).
- **Timing.** A PR that changes an existing screen photographs the scene on
  `main`, before the change, as `-before-`; after the change, the same scene,
  same name, as `-after-`. A brand-new screen only ever gets `-after-`: there is
  nothing to be "before".
- **Frame the change, not the screen.** Crop to the changed element plus a
  little context, landscape, at most about 800 CSS pixels tall (`[data-shot]` on
  that element does it). A full-window shot is for a change that is the whole
  window, such as a new frame or page. A picture whose changed part is a small
  share of its area gets a tighter crop or no picture.
- **Before and after differ only by the change.** Same scene, seed, state,
  scroll position, window size and crop. The element the entry talks about
  (selected row, open menu, highlight) is in both frames, so the Before frame
  never loses it. The seed tells one coherent story: no visible bug, nothing cut
  off, mock names only. A before and after that differ in size, or that look the
  same, mean the shot is wrong.
- **Check it in What's new.** Files are not enough: open each pair in the What's
  new window on the release branch, in dark and light, and press Before and
  After. The change shows, the selected element is in both frames, the two sizes
  match and nothing is cut off.
- **What's new shows it whole.** A picture keeps its own shape, shrunk to at
  most 480px tall, and a Before and After pair share one frame height. A tall
  rail is shrunk until it is unreadable, so crop landscape. The
  `release-image-shape` probe in `scripts/validate-scenes.mjs` measures the
  `u32-release-images` scene.
- **Promotion at the version bump.** The `next` folder under `docs/changelog`
  holds work-in-progress pictures across PRs in the same release. The PR that
  bumps the version numbers renames the `next` folder to
  `docs/changelog/<version>/` and sets `image=<name>` on the entry.
  `changelogImageBudget.test.ts` then checks names, complete dark/light pairs
  (only the pinned theme for an entry with `theme=`), that a `before` has a
  matching `after`, and, from 0.41.0 on, that an `Improved` image has a
  `before`, that before and after (and dark and light) have the same size, and
  that a picture is landscape and at most 1600 physical pixels tall, at most 12
  images and 2 MB per release, and no orphan file.
- **Retroactive from the release's own code.** A release that already shipped
  can gain pictures, but never capture today's app under an old entry's name:
  the picture would show a screen the release never had. Capture `-after-` from
  a checkout of that release's tag and `-before-` from the previous release's
  tag. The app loads pictures from `main` first and falls back to the tag, so
  files committed after the tag still show.
