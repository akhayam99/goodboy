# macOS CI and the rc dry run

> **Read this when** you change macOS-only Rust, entitlements or a plist, or
> you are about to tag a release candidate. **Not for** the release step order
> or signing detail ([release.md](../release.md)).

## What runs on every pull request

`.github/workflows/macos-pr.yml` runs on a pull request that touches
`apps/desktop/src-tauri/**`, `rust-toolchain.toml` or the workflow itself. The
Linux job in `.github/workflows/rust.yml` never compiles the code behind
`target_os = "macos"`, so this is the only check that does before a tag.

- `check` runs on `macos-15` for `aarch64-apple-darwin`: `cargo build`,
  `cargo clippy --all-targets -- -D warnings` and `cargo test`, all `--locked`,
  then format, clippy and tests of Goodboy Mail (`helpers/mail`).
  The frontend is a stub page, as in `rust.yml`. The history and branch tests
  need git 2.45 or newer. The app reads `git` through the login shell path,
  which lists the git of the Xcode tools first on a runner, so a step puts the
  Homebrew git ahead of it in `~/.zprofile` and fails when the result is older.
- The last step of `check` starts the unsigned binary it built, on the oldest
  macOS image this repository can use (`macos-15`, because GitHub no longer
  offers `macos-14` to it). It passes when the binary writes its first
  boot breadcrumb and is still alive five seconds later. A binary that links a
  symbol the system does not have dies before that breadcrumb, so this is the
  start check for a system older than the code assumes. It is a step and not a
  job of its own: both ran on the same image, and a second job waits for a second
  Mac.
- The binaries carry no debug information (`CARGO_PROFILE_DEV_DEBUG`), which makes
  them faster to link. A panic still names its file and line.

The workflow is not a required check. It costs minutes and guards a leg that
changes rarely, like `.github/workflows/linux-build.yml`.

## What it does not prove

- A hosted image newer than the oldest supported system hides a missing
  symbol. GitHub no longer hosts macOS 13, so a start on 13.x is part of the
  clean machine matrix below, by hand.
- The build is unsigned and debug. Entitlements, the hardened runtime and
  notarization only exist on a signed build, which only the `sign` job of
  `release.yml` makes.
  A permission that works in `tauri dev` can still be refused in the signed
  app.
- The launch step does not ask for a permission and does not capture audio.


## The rc dry run

`release.yml` runs on any tag `v*`. It reads the notes from `CHANGELOG.md`
after stripping an `-rc.N` suffix, so a tag like `v0.46.0-rc.1` builds the
whole signed, notarized universal dmg with the notes of `0.46.0`. An rc tag is
the only dry run: nothing else produces a signed build, because `release.yml`
has no manual trigger on purpose.

1. Merge the release pull request. Take the merge commit.
2. Tag `vX-rc.1` on it and push the tag. A failure that needs a fix gets
   `-rc.2`, never a re-pushed tag.
3. When the draft pre-release is green, run the clean machine matrix below on
   its dmg, not on a local build.
4. Copy `Goodboy.app` out of the mounted dmg and run `spctl -a -vvv`,
   `codesign -dv --verbose=4` and `xcrun stapler validate` on the copy. Expect
   `accepted, source=Notarized Developer ID`, the team of
   [release.md](../release.md) and `The validate action worked!`.
5. Delete the rc in all three places (release, remote tag, local tag). Then cut
   the real tag.

## Clean machine matrix

Run on a machine that has never seen Goodboy, from the dmg of the rc:

| Machine          | Why                                                         |
| ---------------- | ----------------------------------------------------------- |
| macOS 14, Apple  | the oldest system the app supports for capture              |
| macOS 15, Apple  | the system most users run                                   |
| macOS 26, Apple  | the newest system, new permission wording                   |
| Intel, any macOS | the x86_64 slice of the universal build, never run in CI    |
| macOS 13.x       | only to see the app start and a capture feature not offered |

On each: open the dmg app with a double-click, accept every permission prompt
once, then deny each one on a second run and check the app says which
permission is missing. Quit and reopen to see the state persist.

## Permissions and signing identity

macOS keeps a permission (TCC) record per signing identity and bundle id. Two
consequences:

- The signed release is attributed to the team in
  [release.md](../release.md). A permission granted to it does not carry to any
  other build.
- An unsigned or ad hoc dev build gets a new identity on every build, so macOS
  asks again for every permission each time. Tell a tester this before they
  report a repeated prompt as a bug. `tccutil reset` with the bundle id clears
  a stuck record on a test machine.

The entitlements file is `apps/desktop/src-tauri/Entitlements.plist`. Under the
hardened runtime a missing entitlement means no prompt and a refused access,
which looks the same as a user who said no. Check the entitlement list before
you read a denial as the user's choice.
