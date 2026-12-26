# Release runbook

> **Read this when** you need the technical detail of a release: signing,
> notarization, updater, homebrew. **Not for** the step order an agent
> executes (`docs/release-command.md`).

This file explains what a Goodboy release is made of. The steps an agent
runs, in order, live in [release-command.md](release-command.md). That file is
the only place that says what to run and when. This file says what the pieces
are and why they behave the way they do.

There are two targets, both attached to the same draft release:

- macOS **universal** `.dmg` (Intel + Apple Silicon), signed + notarized,
  published to GitHub Releases and Homebrew.
- Linux **x86_64** AppImage, `.deb` and `.rpm`, built on `ubuntu-latest`. So
  they need that runner's minimum glibc (Ubuntu 24.04 and Debian 13 or newer).
  They have no updater manifest and no signatures.

## How it works

- Pushing a tag `v*` triggers `.github/workflows/release.yml`. macOS takes two
  jobs on two runners, so the only dependency that runs next to a signing key
  is the Tauri CLI.
- The `build` job has no secret and a read-only token. It compiles the two
  helpers and the universal app, unsigned, and packs `Goodboy.app` in a tar,
  because a workflow artifact loses file modes. The tar is the artifact
  `goodboy-unsigned-app`, and its SHA-256 is an output of the job. Before
  compiling, Tauri runs `pnpm build:bundle`, which is `vite build` only. The
  tagged commit already passed the full typecheck, tests included, in CI on its
  pull request, and a second `tsc` on the release runner ran out of the default
  Node heap.
- The `sign` job compiles nothing and installs no package. It checks the digest,
  takes the three binaries out of the tar and signs the helpers. Then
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
  the draft. `sign` alone owns the release: name, body, `latest.json` and the
  signatures. Nothing here publishes the draft, so a red Linux or macOS job
  leaves a draft that is missing assets and never a public partial release. A
  red job means do not publish that draft. Re-run the failed jobs; the attach
  job is safe to run again.
- The Linux job publishes **no `latest.json` and no `.sig`**, so in-app updates
  stay macOS-only. A Linux user takes the next package from the release page.
- Publishing the draft triggers `.github/workflows/homebrew.yml`, which bumps
  the cask in the tap. If the release event does not fire, run that workflow
  by hand with the tag (see Homebrew tap).
- The squash merge of the release PR on `main` redeploys `demo.getgoodboy.dev`
  from Vercel; no other commit on `main` does, so a broken demo ships with the
  release. Whoever cuts the release checks the demo against the new version
  before that commit with `pnpm e2e`, as step 2 of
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

A change to `release.yml`, to a script it runs or to the version of the
Tauri CLI needs an rc before the next real tag. No pull request check runs the
`sign` job, because it needs the keys. A red step in `sign` tells where to look:

| Red step                           | Look at                                                                |
| ---------------------------------- | ---------------------------------------------------------------------- |
| check the digest                   | the artifact, not the code: run all jobs again                         |
| fetch the tauri cli                | the npm registry, or a lock file without the Apple silicon binary      |
| sign the helpers                   | the certificate, its password or the identity                          |
| bundle, sign and notarize          | the last line of the log: codesign, the answer of Apple, or the `.dmg` |
| check the signature and the ticket | a wrong team, or a ticket that was not stapled                         |
| write the draft release            | a release of the same tag that is already published or doubled         |

An rc is verified when Gatekeeper accepts the app from a normal double-click,
`spctl` reports `accepted, source=Notarized Developer ID`, and
`xcrun stapler validate` passes on the app. The rc proves
the pipeline, not the file you ship. The real tag builds the dmg again, so the
same check runs on the draft's own dmg before it is published, and the cask
sha is compared with that checked file. What to run and when is in
[release-command.md](release-command.md) steps 4 and 6. The machines to test
the rc on, and what the macOS pull request check does and does not prove, are
in [ci/macos.md](ci/macos.md).

A release that changes the voice command map or the coordinator prompt also
runs `pnpm voice:eval` first ([release-command.md](release-command.md)).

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

The `sign` job of `release.yml` gives them to two steps: `sign the helpers` gets
the certificate, and `bundle, sign and notarize` gets all six and the updater
key. To rotate the cert, export the `.p12` again from Keychain Access ("My Certificates", right-click the Developer ID cert, Export). Then run
`base64 -i cert.p12 | gh secret set APPLE_CERTIFICATE --repo akhayam99/goodboy`
and update `APPLE_CERTIFICATE_PASSWORD`.

The macOS `build` job and the Linux build step both set `GOODBOY_BUILD_SHA` to the release commit. The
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
(`store/slices/updater/prepareRestart.ts`) writes `restart.reason` in the
settings table, then calls `restart_prepare`, which records the live turns in
`restart.interrupted_runs` and stops them without sending their end, so no
window settles them as failed. Only then does it relaunch; a failed relaunch
calls `restart_abort`. The next launch resumes those agents and reopens every window
([turns.md](turns.md#surviving-a-reload-or-a-restart),
[navigation/model.md](navigation/model.md#addresses-and-history)).

This is macOS only. The Linux job writes no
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

macOS runners are scarce, so `verify` can wait 15 minutes and end as cancelled.
The tap is untouched then. Start the workflow again with the tag, as in step 4:
running it twice for one tag is safe, because an unchanged cask makes no commit.
A `verify` that is red on `codesign` or `stapler` is different: do not run it
again. Compare the published dmg with the one checked before publishing and
tell the owner.

## Protect the release

These are settings of the repository on GitHub. No file here can change them and
only the owner can. All of them start from the **Settings** tab.

1. **Only the owner makes a release tag.** Rules → Rulesets → New ruleset → New
   tag ruleset. Set it to Active, add the target pattern `v*`, and turn on
   Restrict creations, Restrict updates and Restrict deletions. In the bypass
   list put the Repository admin role and nothing else. The rc tags match `v*`
   too, so whoever cuts a release uses the owner's account.
2. **Only a release tag reaches the signing keys.** The `sign` job already names
   the environment `release`. GitHub creates it, empty and with no rule, the
   first time the job runs, and until you fill it the job gets the repository
   secrets as before. So the rest is settings, in this order:
   1. Environments → `release`, or New environment with that name when it is not
      there yet. Under Deployment branches and tags choose Selected branches and
      tags, and add the tag rule `v*`. Required reviewers is optional: it asks
      for one click on each release and each rc.
   2. Add the six `APPLE_*` secrets and the two `TAURI_*` secrets to that
      environment. GitHub never shows a stored value, so take them from where you
      keep the originals. If the original of the updater key is lost, stop here:
      installed apps accept updates from that key only.
   3. Cut an rc and check that it is signed and notarized. A secret of the
      environment wins over a repository secret of the same name.
   4. Delete the eight secrets under Secrets and variables → Actions →
      Repository secrets. Until this step any branch can still read them.

   `HOMEBREW_TAP_TOKEN` and `VERCEL_TOKEN` stay repository secrets, because their
   workflows also run from `main` or from a pull request.

3. **A published file never changes.** General → Releases → Enable release
   immutability. A draft can still take files, so the release steps stay the same.
   After publishing, a wrong file means a new version.
4. **Every action is pinned.** Actions → General → Require actions to be pinned to
   a full-length commit SHA. Our workflows already are, and
   `scripts/workflow-safety.test.mjs` keeps them so. Open a pull request right
   after and read its checks: the rule also covers an action used inside another.

## Troubleshooting

- **`build` fails in `build the unsigned app`**: most likely the workspace deps were not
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
