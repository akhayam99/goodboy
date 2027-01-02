# Release runbook

> **Read this when** you need the technical detail of a release: signing,
> notarization, updater, homebrew. **Not for** the changelog section of a release
> ([changelog.md](changelog.md)) or its number ([versioning.md](versioning.md)).

This file explains what a Goodboy release is made of and why the pieces behave
the way they do. The maintainer cuts the releases.

There are three targets, all attached to the same draft release:

- macOS **universal** `.dmg` (Intel + Apple Silicon), signed + notarized,
  published to GitHub Releases and Homebrew.
- Linux **x86_64** AppImage, `.deb` and `.rpm`, built on `ubuntu-latest`. So
  they need that runner's minimum glibc (Ubuntu 24.04 and Debian 13 or newer).
  They have no updater manifest and no signatures.
- Windows **x86_64** installer (NSIS, for one user, no certificate), with its own
  entry in `latest.json`. It joins when it can: a release is complete without it.

## How it works

- Pushing a tag `v*` triggers `.github/workflows/release.yml`. macOS takes two
  jobs on two runners, so the only dependency that runs next to a signing key
  is the Tauri CLI.
- The `proof` job comes first and every other job waits for it.
  `scripts/tree-proof.mjs --release` asks GitHub which checks passed on the exact
  tree of the tag. The list is `scripts/lib/releaseProofs.mjs`: a job and the step
  of it that must have run, so a job that skipped its work proves nothing. The
  tagged commit must be on `main`. A run counts when it ran on that very commit on
  a push, at night or by hand, never for a pull request: such a run tests a merge.
  A run of the pull request it came from counts too, when what it tested was surely
  this tree: the head has the same tree and holds the commit `main` was at before
  the merge, the run started after `main` got there, the base was `main` and was
  never changed, and no other pull request has the same head. Anything else proves
  nothing, and the check has to run again.
  The same tree means the same workflow files. A check that still runs is waited
  for, up to 50 minutes. When one is missing or red the job fails, names it and
  prints the `gh workflow run <file> --ref <tag>` that makes it good; then run the
  failed jobs of the release again. The layout measures of the scenes count when
  they ran to the end: their findings, a scene that never got ready included, are
  advisory, and the menu sweep runs at night only ([testing.md](testing.md)). The
  Windows checks stop nothing: one that is not green is a warning of the job
  (`ADVISORY_PROOFS`).
- The `build` job has no secret and a read-only token. It compiles
  the universal app, unsigned, takes the two helpers from the cache of `main` or
  compiles them (`.github/actions/mac-helpers`), and packs `Goodboy.app` in a tar,
  because a workflow artifact loses file modes. The tar is the artifact
  `goodboy-unsigned-app`, and its SHA-256 is an output of the job. Before
  compiling, Tauri runs `pnpm build:bundle`, which is `vite build` only. The
  tagged commit already passed the full typecheck, tests included, in CI on its
  pull request, and a second `tsc` on the release runner ran out of the default
  Node heap.
- The `sign` job compiles nothing and installs no package. It checks the digest,
  takes the binaries out of the tar and signs the helpers. Goodboy Mail is signed as
  an app of its own, with the only entitlements file that names Apple events, and a
  later step fails when any other program of the bundle has that right. Then
  `tauri bundle` puts the app together again from the checkout, signs it with
  `Entitlements.plist`, notarizes and staples it, and makes the `.dmg`, the
  updater archive and its signature. `scripts/fetch-tauri-cli.mjs` downloads the CLI at the version of
  `pnpm-lock.yaml` and refuses it when the hash differs. Rust is installed only
  because the CLI asks `cargo metadata` where the target folder is.
- `sign` then checks the team and the stapled ticket, and only after that
  `scripts/release-draft.mjs` creates the **draft** GitHub Release and uploads
  the four macOS files, `latest.json` last. A missing certificate or ticket stops
  the job before the draft, so nothing unsigned is ever uploaded.
- `sign` can run again alone. macOS runners are scarce, so a job can wait 15
  minutes and end as cancelled. Use **Re-run failed jobs**: it keeps the result
  of `build`, and the artifact lives for 30 days, as long as GitHub allows a
  re-run. A second run finds the draft and replaces its own files.
- The Linux job builds `Goodboy_<version>_amd64.AppImage`,
  `Goodboy_<version>_amd64.deb` and `Goodboy-<version>-1.x86_64.rpm` in parallel
  with macOS and uploads them as the workflow artifact `goodboy-linux-bundles`.
  It has read-only permissions and never touches the release. When packaging,
  `dpkg-shlibdeps` reads the binary and builds the deb's dependency list. That
  list includes `libc6 (>= 2.39)`, and that is what sets the minimum above.
  Moving the runner to an older Ubuntu is the way to lower it.
- The `attach` job runs only when both the `sign` and the `linux` job succeeded
  (`needs: [sign, linux]`). It finds the draft `sign` created by tag with
  `gh release view`, because the REST release list can omit a draft, and it
  counts the releases of that tag with `gh release list`. It refuses to go on
  unless exactly one release has the tag and that release is still a draft.
  It then uploads the three Linux files by release id through the REST asset
  upload endpoint, deleting an asset of the same name first, so nothing
  resolves the draft through the list. It checks that all seven assets are on
  the draft. `sign` alone owns the release: name, body and the Mac signatures.
  It writes `latest.json`, and `windows-attach` adds to it. Nothing here publishes the draft, so a red Linux or macOS job
  leaves a draft that is missing assets and never a public partial release. A
  red job means do not publish that draft. Re-run the failed jobs; the attach
  job is safe to run again.
- The Linux job publishes **no `latest.json` and no `.sig`**, so there are no
  in-app updates on Linux. A Linux user takes the next package from the release
  page.
- The `windows` job builds the installer beside the others, with no secret and a
  read-only token. `scripts/windows-app.mjs` installs it, starts it and removes
  it, and only then the job names the SHA-256 of the file. No digest means no
  Windows file in this release.
- The `windows-attach` job starts only after `attach`, so macOS and Linux are
  already on the draft and checked. It takes the installer whose digest matches,
  signs it for the updater with the CLI of the lock file, and
  `scripts/release-windows.mjs` uploads the installer, its `.sig` and last a
  `latest.json` with two more entries, `windows-x86_64` and
  `windows-x86_64-nsis`. One bad entry would break the update check on every Mac,
  so `mergeWindowsUpdate` refuses a list that is not whole. Each upload is
  tried three times, the list is read back, and the one before returns when it
  did not arrive. On a second run the Windows entries leave the list before the
  files change, so an old signature never stands beside a new installer. The
  script stops when the release is already published.
- Both Windows jobs have `continue-on-error`, and no job that makes the Mac or
  Linux files needs them.
  To add Windows later, run the `windows` job again before you publish, and
  `windows-attach` follows it. After that, the next release brings it.
- At the end of `windows-attach`, `scripts/release-ready.mjs` reads the draft
  again: the seven files, and an update list of this version that names a Mac and
  only files of this draft. The last job, `ready`, has no token. It is red only
  when Windows touched the draft and that check didn't pass: don't publish, run
  `sign` again and the jobs after it. Without the list every Mac would fail its
  update check. Green means publish.
- A tag that moves to another commit ends the run of the older one
  (`concurrency`), and `sign` takes the Windows files of an older build off the
  draft it finds.
- Publishing the draft triggers `.github/workflows/homebrew.yml`, which bumps
  the cask in the tap. If the release event does not fire, run that workflow
  by hand with the tag (see Homebrew tap).
- The squash merge of the release PR on `main` redeploys `demo.getgoodboy.dev`
  from Vercel; no other commit on `main` does, so a broken demo ships with the
  release. Whoever cuts the release checks the demo against the new version
  before that commit with `pnpm e2e`. The rule and the project
  settings are in [demo-site.md](mock-screenshots/demo-site.md#published-demo).

## Cargo cache

Only `main` writes a cargo cache. A job that runs the code of a pull request, or a
tag, restores one (`actions/cache/restore`) and never saves: a pull request saves
under its own ref, where nobody else can read it, and the 10 GB of the repository
fill up until the caches of `main` are thrown out. That is how the macOS release
build started cold in 32 of 40 releases. `scripts/workflow-safety.test.mjs` fails
when a pull request or a tag writes one.

| Cache                           | Saved by                                | Read by                          |
| ------------------------------- | --------------------------------------- | -------------------------------- |
| `cargo-release-macOS-ARM64-...` | `release-cache.yml`, universal build    | the `build` job of `release.yml` |
| `cargo-release-Linux-X64-...`   | `release-cache.yml`, Linux build        | `release.yml`, `linux-build.yml` |
| `cargo-debug-macOS-ARM64-...`   | `release-cache.yml`, build, lint, tests | `macos-pr.yml`                   |
| `cargo-check-Linux-X64-...`     | `rust.yml` on `main`                    | `rust.yml`, `app-smoke.yml`      |

Every key ends with `<toolchain>-<hash>`, and `.github/actions/cargo-key` is the one
place that makes the hash: `Cargo.lock` without the version of `goodboy-desktop`,
and `rust-toolchain.toml`. Our own version moves with each release and changes
nothing in the cache. The app crate is dropped before a cache is saved.

`release-cache.yml` runs when `Cargo.lock` or `rust-toolchain.toml` changes on
`main`, and every Monday so the caches do not age out after seven idle days. A
small Linux job looks first, so no Mac is asked for when the cache is there. The
debug builds carry no debug information (`CARGO_PROFILE_DEV_DEBUG: 0`) in every
workflow that shares a cache, or the dependencies would be built twice.

The speech engine and the reply voice are crates of their own and take 15 minutes to
compile. `release-cache.yml` saves each `dist` folder under the hash of its source,
its lock file, `helpers/build-release.sh` (every flag is in there) and the toolchain,
and the release compiles one only when that hash is new. The slices are checked
after a restore as after a build.

The git tag decides the release name. The version built into the app comes
from `tauri.conf.json`. So the two must match.

## The version bump

Five places hold the version. They must all match the tag without the `v`.
The website footer has no copy of its own: it shows the newest snapshot in
`website/src/data/releases/`, which the release PR adds.

- `package.json`
- `apps/desktop/package.json`
- `apps/desktop/src-tauri/tauri.conf.json` (`version`)
- `apps/desktop/src-tauri/Cargo.toml` (`package.version`)
- `apps/desktop/src-tauri/Cargo.lock` (the `goodboy-desktop` package entry.
  `rust.yml` runs `cargo test --locked`, so an out-of-date lock turns CI red)

The release build reads its notes from the `## Goodboy vX` section of
`CHANGELOG.md`. If that section is missing, the build fails. That is why the
notes are written before the tag exists.

## Signing and notarization

The app is signed under the maintainer's **personal Apple Developer
Individual** team.

- Team ID: **M3R9H4QX65**. Any other team id in `codesign` output is a failure.
- Signing identity: `Developer ID Application: Amin Khayam (M3R9H4QX65)`.

The `sign` job of `release.yml` gives the certificate to the step `sign the
helpers`, and the certificate, the Apple account and the updater key to `bundle,
sign and notarize`. No pull request check runs that job, because it needs the
keys. So a change to `release.yml`, to a script it runs or to the version of the
Tauri CLI is proved by a release candidate, a `vX-rc.1` tag, before the next real
one.

The macOS, Linux and Windows builds all set `GOODBOY_BUILD_SHA` to the release commit. The
`app_platform` command bakes its first 12 characters into the binary, and bug
reports show them as the build. A local build has no value and reports `dev`.

## Auto-update

On launch, then about once an hour while Goodboy is in use (`useUpdaterPolling`), packaged builds check
`releases/latest/download/latest.json` through `tauri-plugin-updater`. A check
older than the last one is dropped (`checkForUpdates`), and a check that finds
the version already downloading or downloaded keeps it instead of starting
over. A found version downloads in the background unless **Download updates in
the background** is off. `latest.json` names the public download address of the
archive, never the one of GitHub's API: that one allows 60 anonymous requests an
hour for a whole network, then answers 403. Retry after a failed download asks
for `latest.json` again.

On Windows an update is offered only when the list is newer **and** has an entry
for Windows (`src-tauri/src/update_offer.rs`). A release without the installer
reads as up to date, never as a failed check, and the app stays on its version
until the next release that has one.

One card is the only prompt (`features/updater/components/UpdateArrivalCard.tsx`),
and one hook gives every surface the same verbs (`useUpdateCard`, state from
`updateCardStateOf`, copy from `updateCardCopy`):

| State          | Card says                                      | Verbs                                                                                               |
| -------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Available      | Goodboy 0.27.2 is available                    | Later, **Update now** (downloads, then the card turns Ready), and a What's new link in the sentence |
| Ready          | Goodboy 0.27.2 is ready                        | Later, **Restart now**, and a What's new link in the sentence                                       |
| Agents running | 2 agents are running                           | Later, Restart now, **Restart when they finish**                                                    |
| Failed         | Goodboy 0.27.2 didn't install, with the reason | Later, **Retry** (downloads or installs again, without a new check)                                 |
| Queued         | Restarts when 2 agents finish                  | Later, Cancel restart, **Restart now**                                                              |

The update mark at the foot of the places rail (it sits above Help while an
update waits; `UpdateRailMark`, state from `updateMarkOf`), and the version pill in
the corner of Workspaces (`WorkspaceLauncher`), open and close the card
(`toggleUpdateCard`). The card opens to the right of the rail mark, inside the window
margin, and a download shows as a ring with the percent on the mark and a bar in the
card. The card
also opens by itself once an update is ready, runs into agents or fails. Later
and Esc close it and snooze that version for three days (`updateSnoozeGate`);
the pill stays. The Updates band of **Settings › This Mac › Updates and backup** is the
manual home (the `updates` section id opens that page scrolled to it): the installed
version, the last check, **Check now** (also Check for updates in the Goodboy menu of the
macOS menu bar), the same verbs while an update is pending, the background
download switch and What's new. A failed check shows there only, never as a card
or a notification. A failed install also posts a notification with Retry. The
release the update brings, open in What's new, carries the same verbs.
The changelog opens on the focused or installed release. Releases newer than
the installed one sit on top, marked "In the update", and "What's new" from
the update lands on the update's own release instead of the catch-up.
The "?" button in a page head is the visible door to What's new. It carries a dot, and
"new release notes" in its name, while the installed version differs from the last
release read (`changelog.lastSeenVersion`, read by `useHelpMark`). Opening
What's new or dismissing the update notice marks the release read; a fresh install marks it read at once, so it never shows a dot.

The changelog bundled in a build (`CHANGELOG.md?raw` in
`features/changelog/changelogSource.ts`) stops at that build's own version, so
it can't describe the update. It sits in its own chunk, out of the initial
load: `hydrateChangelogSeen` imports it through `loadBundledReleases` at boot and
marks the seen state hydrated only after the releases are in the store. When a check finds one, `checkForUpdates` starts
`loadChangelogUpcoming` without waiting for it. The `release_changelog` command
(`src-tauri/src/releases.rs`) fetches `CHANGELOG.md` at the update's tag from
raw.githubusercontent.com in Rust, so the webview CSP stays closed. The text
goes through the same `parseChangelog`, and `releasesInUpdate` keeps the
releases after the installed version up to the update, skipped ones included.
The result is kept per target for the session. A failed fetch keeps nothing, so
the next check or open tries again, and until then the changelog falls back to
the update's own notes (`updateNotes`). Pictures in those entries load through
`changelog_image` like any other release.

Installing never relaunches straight away. `relaunchWithResume`
(`store/slices/updater/relaunchWithResume.ts`) writes `restart.reason` in the
settings table, then calls `restart_prepare`, which records the live turns in
`restart.interrupted_runs` and stops them without sending their end, so no
window settles them as failed. Only then does it relaunch; a failed relaunch
calls `restart_abort`. The next launch resumes those agents and reopens every window
([recovery.md](turns/recovery.md),
[navigation/addresses.md](navigation/addresses.md)).

On Windows the app ends inside the install, so the order is another
(`installAndEnd`): download while the agents work, `restart_prepare`, then the
installer, which opens the new version. If the installer is refused, the app
says so and starts again as it was, because its agents are already stopped and
come back only with a start.

macOS and Windows have this, Linux doesn't. The Linux job writes no
`latest.json` and no `.sig`, so nothing tells a Linux build that a newer
version exists. Adding it would mean signing the AppImage with the updater
keypair and pointing the plugin at a Linux target.

Update artifacts are signed with their own **updater keypair**, separate from
Apple code-signing. The public key lives in `tauri.conf.json`
(`plugins.updater.pubkey`). The private key and its password are the repo
secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
The `notes` field in `latest.json` is the same `CHANGELOG.md` section as the
release body.

`latest.json` points at `releases/latest`, so installed apps only see a
**published** release. Never remove the pubkey or the plugin without a
migration plan. Otherwise installed apps can no longer update.

## Homebrew tap

The public install command is `brew install --cask akhayam99/tap/goodboy`.
Homebrew removes the quarantine attribute when it installs the cask.

1. The public repo `akhayam99/homebrew-tap` holds the cask (the `homebrew-`
   prefix is required, and users type `akhayam99/tap`).
2. On publish, the `verify` job of the `homebrew` workflow downloads the dmg on
   a macOS runner. It stops unless the app inside is signed with a Developer ID
   of the team above and carries a stapled ticket. Only then does the `bump` job,
   on Linux, render the cask from `packaging/goodboy.rb` with the hash of that
   same file and push it to `Casks/goodboy.rb` in the tap.
3. An unchanged cask makes no commit, so the workflow can run twice for one tag.
   Run it by hand with `gh workflow run homebrew.yml -f tag=vX` and a published
   tag.

## Troubleshooting

- **`build` fails in `build the unsigned app`**: most likely the workspace deps were not
  built before `tauri build`. The workflow runs
  `pnpm turbo run build --filter=@goodboy/desktop^...` first. So a new
  workspace package must be a dependency of `@goodboy/desktop`.
- **Local reproduction**: `pnpm tauri:build`, or
  `pnpm --filter @goodboy/desktop tauri build --target universal-apple-darwin`
  for the macOS universal artifact. On an x86_64 Linux host, `pnpm tauri:build`
  writes the AppImage, deb and rpm. You can't build for Linux from macOS.
