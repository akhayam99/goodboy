# Release runbook

> **Read this when** you need the technical detail of a release: signing,
> notarization, updater, homebrew. **Not for** the step order an agent
> executes (`docs/release-command.md`).

This file explains what a Goodboy release is made of. The steps an agent
runs, in order, live in [release-command.md](release-command.md). That file is
the only place that says what to run and when. This file says what the pieces
are and why they behave the way they do.

There are three targets, all attached to the same draft release:

- macOS **universal** `.dmg` (Intel + Apple Silicon), signed + notarized,
  published to GitHub Releases and Homebrew.
- Linux **x86_64** AppImage, `.deb` and `.rpm`, built on `ubuntu-latest`. So
  they need that runner's minimum glibc (Ubuntu 24.04 and Debian 13 or newer).
  They have no updater manifest and no signatures.
- Windows **x86_64** NSIS installer that installs per user (no admin prompt),
  built on `windows-latest`, with an updater signature and its own entry in
  `latest.json`. It is an unsigned beta: not on the website, not in Homebrew,
  one line in the changelog. See [Windows](#windows).

## How it works

- Pushing a tag `v*` triggers `.github/workflows/release.yml`. It builds the
  universal `.dmg` with `tauri-action` and creates a **draft** GitHub Release.
  Signing and notarization run on their own from the six `APPLE_*` secrets. If
  those secrets were ever removed, the build would still pass and produce an
  unsigned `.dmg`. Before bundling, Tauri runs `pnpm build:bundle`, which is
  `vite build` only. The tagged commit already passed the full typecheck, tests
  included, in CI on its pull request, and a second `tsc` on the release runner
  ran out of the default Node heap.
- The Linux job builds `Goodboy_<version>_amd64.AppImage`,
  `Goodboy_<version>_amd64.deb` and `Goodboy-<version>-1.x86_64.rpm` in parallel
  with macOS and uploads them as the workflow artifact `goodboy-linux-bundles`.
  It has read-only permissions and never touches the release. When packaging,
  `dpkg-shlibdeps` reads the binary and builds the deb's dependency list. That
  list includes `libc6 (>= 2.39)`, and that is what sets the minimum above.
  Moving the runner to an older Ubuntu is the way to lower it.
- The `attach` job runs only when both the macOS and the Linux job succeeded
  (`needs: [macos, linux]`). It finds the draft macOS created by tag with
  `gh release view`, because the REST release list can omit a draft, and it
  counts the releases of that tag with `gh release list`. It refuses to go on
  unless exactly one release has the tag and that release is still a draft.
  It then uploads the three Linux files by release id through the REST asset
  upload endpoint, deleting an asset of the same name first, so nothing
  resolves the draft through the list. It checks that all seven assets are on
  the draft. macOS owns the release: name, body, `latest.json` and the
  signatures; Windows only adds its entry ([Windows](#windows)). Nothing here
  publishes the draft, so a red Linux or macOS job leaves a draft that is missing assets and never a public partial release. A
  red job means do not publish that draft. Re-run the failed jobs; the attach
  job is safe to run again.
- The Linux job publishes **no `latest.json` and no `.sig`**, so in-app updates
  never reach Linux. A Linux user takes the next package from the release page.
- Publishing the draft triggers `.github/workflows/homebrew.yml`, which bumps
  the cask in the tap. If the release event does not fire, run that workflow
  by hand with the tag (see Homebrew tap).
- The squash merge of the release PR on `main` redeploys `demo.goodboy-ai.dev`
  from Vercel; no other commit on `main` does, so a broken demo ships with the
  release. Whoever cuts the release checks the demo against the new version
  before that commit, as step 2 of
  [release-command.md](release-command.md) lists. The rule and the project
  settings are in [mock-screenshots.md](mock-screenshots.md#published-demo).

## Cargo cache

A tag can restore caches saved on `main` but not caches saved by another tag,
so a cache saved on a tag is never read again. The release jobs therefore only
restore (`actions/cache/restore`), and `.github/workflows/release-cache.yml`
saves them on `main`. It builds what the release builds, without bundling or
signing: the universal macOS build and the Linux x86_64 build. The key is
`cargo-release-<os>-<arch>-<toolchain>-<hash of Cargo.lock and
rust-toolchain.toml>` in all three files, and a change to it in one file must
be made in the others. It runs when `Cargo.lock` or `rust-toolchain.toml`
changes on `main`, and every Monday so the caches do not age out after seven
idle days. On an exact hit it skips the build. The workflow reads the toolchain
from `rust-toolchain.toml`, so it needs no pin of its own. The version bump of a
release changes `Cargo.lock` too, so each release also warms once; that run is
what lets the next tag find an exact key.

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

## Why the release candidate exists

The tag is what starts the build. So if the build fails on the real tag, that
official version number is used up. The rc (release candidate) is a practice
run that can fail in a place you can throw away. Rc tags and their draft
pre-releases are the only release artifacts you may delete.

An rc is verified when Gatekeeper accepts the app from a normal double-click,
`spctl` reports `accepted, source=Notarized Developer ID`, and
`xcrun stapler validate` passes on the app. The rc proves
the pipeline, not the file you ship. The real tag builds the dmg again, so the
same check runs on the draft's own dmg before it is published, and the cask
sha is compared with that checked file. What to run and when is in
[release-command.md](release-command.md) steps 4 and 6. The machines to test
the rc on, and what the macOS pull request check does and does not prove, are
in [ci/macos.md](ci/macos.md).

## Signing and notarization

The app is signed under the maintainer's **personal Apple Developer
Individual** team.

- Team ID: **M3R9H4QX65**. Any other team id in `codesign` output is a failure.
- Signing identity: `Developer ID Application: Amin Khayam (M3R9H4QX65)`.

Repo secrets on `akhayam99/goodboy` (already set):

| Secret                       | What it is                                              |
| ---------------------------- | ------------------------------------------------------- |
| `APPLE_CERTIFICATE`          | Developer ID Application cert, exported `.p12`, base64  |
| `APPLE_CERTIFICATE_PASSWORD` | password for the `.p12`                                 |
| `APPLE_SIGNING_IDENTITY`     | `Developer ID Application: Amin Khayam (M3R9H4QX65)`    |
| `APPLE_ID`                   | Apple ID email for notarytool                           |
| `APPLE_PASSWORD`             | app-specific password for that Apple ID (not the login) |
| `APPLE_TEAM_ID`              | `M3R9H4QX65`                                            |

`tauri-action` reads these env vars, then signs and notarizes with no extra
workflow logic. To rotate the cert, export the `.p12` again from Keychain
Access ("My Certificates", right-click the Developer ID cert, Export). Then run
`base64 -i cert.p12 | gh secret set APPLE_CERTIFICATE --repo akhayam99/goodboy`
and update `APPLE_CERTIFICATE_PASSWORD`.

The macOS `tauri-action` step and the Linux build step both set `GOODBOY_BUILD_SHA` to the release commit. The
`app_platform` command bakes its first 12 characters into the binary, and bug
reports show them as the build. A local build has no value and reports `dev`.

## Auto-update

On launch, then about once an hour while Goodboy is in use (`useUpdaterPolling`), packaged builds check
`releases/latest/download/latest.json` through `tauri-plugin-updater`. A check
older than the last one is dropped (`checkForUpdates`), and a check that finds
the version already downloading or downloaded keeps it instead of starting
over. A found version downloads in the background unless **Download updates in
the background** is off.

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
the pill stays. The Updates band of **Settings › This Mac › Look and alerts** is the
manual home (the `updates` section id opens Look and alerts scrolled to it): the installed
version, the last check, **Check for updates** (also in the Goodboy menu of the
macOS menu bar), the same verbs while an update is pending, the background
download switch and What's new. A failed check shows there only, never as a card
or a notification. A failed install also posts a notification with Retry. The
release the update brings, open in What's new, carries the same verbs.
The changelog opens on the focused or installed release. Releases newer than
the installed one sit on top, marked "In the update", and "What's new" from
the update lands on the update's own release instead of the catch-up.
The Goodboy mark at the foot of the places rail is the visible door to What's
new. It carries a dot, and "new release notes" in its name, while the installed
version differs from the last release read (`changelog.lastSeenVersion`, read by
`useHasUnseenRelease`). Opening What's new or dismissing the update notice marks
the release read; a fresh install marks it read at once, so it never shows a dot.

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
(`store/slices/updater/prepareRestart.ts`) writes `restart.reason` in the
settings table, then calls `restart_prepare`, which records the live turns in
`restart.interrupted_runs` and stops them without sending their end, so no
window settles them as failed. Only then does it relaunch; a failed relaunch
calls `restart_abort`. The next launch resumes those agents and reopens every window
([turns.md](turns.md#surviving-a-reload-or-a-restart),
[navigation/model.md](navigation/model.md#addresses-and-history)).

This covers macOS and Windows. The Linux job writes no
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

## Windows

The `windows` job in `release.yml` builds the installer with
`tauri build --bundles nsis`; `tauri.windows.conf.json` sets the per-user
install mode. Never change that mode between releases: an installed copy
updates in place only into the same mode. The updater key secrets sign the
installer itself, so the job uploads `Goodboy_<version>_x64-setup.exe` and its
`.sig` as the workflow artifact `goodboy-windows-installer`. It has read-only
permissions. Both Windows jobs run with `continue-on-error`, so a failed
Windows build never holds the macOS and Linux release: the run still ends
green and the release page simply has no installer.

Before the upload, the job installs the build silently (`/S`) and runs the
installed app with `--launch-smoke` under a 120 second bound. That entry
exists on Windows only (`apps/desktop/src-tauri/src/launch_smoke.rs`). It opens the
database, then resolves `goodboy-smoke-agent` on the PATH the way an agent is
resolved: the fixture in `apps/desktop/src-tauri/tests/fixtures/smoke-agent` is an npm
style `.cmd` shim, unwrapped to `node` and its script. It sends one prompt over
the pty and exits 0 only when the agent answered it and exited 0. A failure
prints a reason code such as `turn_output` and exits 1. A stuck agent is
stopped with its whole job through `proc::pty::stop`, like any agent session.

The `attach-windows` job runs when both the macOS and the Windows job
succeeded (`needs: [macos, windows]`). It finds the draft the same way as
`attach`, uploads the installer and its signature, reads the `latest.json`
the macOS job wrote and merges `windows-x86_64` and `windows-x86_64-nsis` into
it (`scripts/release-latest-json.mjs`). The merge keeps every darwin entry and
the notes, and refuses a manifest without darwin entries or of another
version. `attach` and `attach-windows` share one concurrency group, so they
never edit the draft's assets at the same time. A red Windows job leaves the
macOS `latest.json` as it was; publishing that draft ships no Windows update,
and Windows users stay on their version until the next release.

The Windows build is **unsigned**. SmartScreen warns on the first run of the
installer, and the user picks "More info", then "Run anyway". Authenticode
signing (a certificate or a cloud signing service, set as
`bundle.windows.signCommand` in `tauri.windows.conf.json`) is an owner
decision; it costs a monthly fee and needs secrets only the owner can add.

The Windows job has no warmed cargo cache, so it builds from cold. It
installs with `pnpm install --ignore-scripts`: the only native build script
in the workspace is `better-sqlite3`, a test dependency of `packages/db`, and
its node-gyp step finds no Visual Studio on the runner. The release build
needs none of the install scripts.

To prove the pipeline without a tag, run
`gh workflow run release.yml --ref <branch>`. A manual run builds and smokes
the Windows installer only, then `windows-dry-run` merges its entry into the
`latest.json` of the latest published release and uploads the result as the
artifact `goodboy-latest-json-dry-run`. It never creates, edits or publishes a
release.

The website download list and the Homebrew cask pick assets by name
(`website/src/lib/downloads.ts`, `homebrew.yml`), so the `.exe` never shows up
in either.

## Homebrew tap

The public install command is `brew install --cask akhayam99/tap/goodboy`.
Homebrew removes the quarantine attribute when it installs the cask.

1. The public repo `akhayam99/homebrew-tap` holds the cask (the `homebrew-`
   prefix is required, and users type `akhayam99/tap`).
2. On publish, the `homebrew` workflow renders the cask from
   `packaging/goodboy.rb` and pushes it to `Casks/goodboy.rb` in the tap.
3. It authenticates with the `HOMEBREW_TAP_TOKEN` secret on `akhayam99/goodboy`
   (fine-grained PAT, `contents: write` on the tap repo).
4. The `released` event has not always fired when a draft was published (it
   did not for 0.48.2). Recover without editing the cask by hand: run the
   `homebrew` workflow with `gh workflow run homebrew.yml -f tag=v0.48.2` (use
   the real tag). `workflow_dispatch` runs only once `homebrew.yml` with the
   input is on `main`, so an older `main` has to take the release first. The
   tag must be `v` followed by digits and dots, matched on the whole value,
   and its release must be published: a draft or a missing release stops the
   run before it downloads anything.

If `homebrew.yml` fails after publishing, that is a real failure, not an
expected skip. Check the run, fix it and re-run it before you call the release
done. An expired token goes to the owner, because agents are not allowed to
rotate secrets.

## Troubleshooting

- **Build fails in the universal step**: most likely the workspace deps were not
  built before `tauri build`. The workflow runs
  `pnpm turbo run build --filter=@goodboy/desktop^...` first. So a new
  workspace package must be a dependency of `@goodboy/desktop`.
- **"The specified item could not be found in the keychain"**:
  `APPLE_SIGNING_IDENTITY` must match the cert in `APPLE_CERTIFICATE` exactly,
  including the team ID in parentheses.
- **Notarization auth error**: `APPLE_PASSWORD` must be an app-specific password
  (appleid.apple.com), and `APPLE_ID` / `APPLE_TEAM_ID` must belong to the same
  Individual team.
- **macOS Keychain `.p12` uses legacy RC2-40**: to read it locally with
  OpenSSL 3, you need `openssl pkcs12 ... -legacy`. CI uses `security import`,
  which handles it out of the box.
- **Local reproduction**: `pnpm tauri:build`, or
  `pnpm --filter @goodboy/desktop tauri build --target universal-apple-darwin`
  for the macOS universal artifact. On an x86_64 Linux host, `pnpm tauri:build`
  writes the AppImage, deb and rpm. You can't build for Linux from macOS.
