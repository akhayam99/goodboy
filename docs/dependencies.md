# Dependency policy

> **Read this when** adding a new package or checking whether one is
> justified. **Not for** which workspace may import which (see that
> workspace's `CONVENTIONS.md`).

This is the single source of truth for adding and checking dependencies. Every dependency is a liability. Add the fewest you can, check each one, and audit them regularly.

## Before adding any dependency, verify

1. **Necessary?** Could we use the standard library, a Web API, Tauri APIs, or 20 lines of our own code instead?
2. **Maintenance**: last release within 6 months, active issues and PRs, more than one maintainer if possible.
3. **Adoption**: at least 100k weekly downloads on npm, OR a strong reputation (a known org or person).
4. **Size**: you know how much it adds to the bundle. No hidden 5MB trees of sub-dependencies.
5. **License**: MIT, Apache 2.0, BSD, or ISC only. No copyleft, no custom licenses.
6. **Security**: `pnpm audit` is clean. No known unpatched CVEs.
7. **Transitive deps**: run `pnpm why <pkg>` after install. If it pulls in 50 packages, think again.

## Hard rules

- **Write it in-house first.** If our own version fits in a few hundred lines,
  write it. A dependency has to earn its place against that.
- **Too young or too quiet is a no.** A library younger than one year, or one
  without a release in the last 6 months, is refused. There are no exceptions.
- **Every new dependency gets a `Dependency` section in the PR body.** Name the
  package, why the in-house version does not fit, and how it scores on the
  checklist above.

## Rules of thumb

- Prefer Web APIs, Node built-ins, and Tauri APIs over npm packages.
- Prefer one well-maintained package over several small ones that do similar things.
- No utility libraries (lodash, ramda, etc.). Write the function or use native methods.
- No CSS-in-JS runtimes. Tailwind only.
- No date libraries unless truly needed. Use `Intl` and native `Date`.
- No HTTP clients. Use `fetch`.
- Approved core deps: `react`, `react-dom`, `typescript`, `vite`, `tailwindcss`, `@tauri-apps/*`, `zustand`.
- Approved for code highlighting: `shiki`, with its JavaScript regex engine.
  That engine works under our content security policy with no WebAssembly.
  It lives in `apps/desktop/src/shared/lib/highlight`, runs in a web
  worker, and loads each grammar as its own chunk. Its theme paints sentinel
  colours that map back to the `text-syntax-*` classes, so the app theme sets
  the colours and no inline style is rendered. Markdown code blocks use the
  same highlighter: `@goodboy/ui` stays free of it and reads it from
  `CodeHighlighterContext`, which `main.tsx` provides. Without a provider a
  code block renders plain.
- Approved for the terminal: `@xterm/xterm` and its addons. They stay inside
  `apps/desktop/src/shared/components/GenericTerminalPanel`, and every caller
  renders the panel through `LazyGenericTerminalPanel`, so xterm loads in its
  own chunk when the first terminal mounts.
- Bundled fonts live in `apps/desktop/src/assets/fonts`: Inter and JetBrains
  Mono, both under the SIL Open Font License. A font needs a licence that
  allows redistribution, the licence text beside the file, and an entry in
  [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).
- The boot bundle holds neither xterm, shiki, the Board nor the mock scenes. The
  regression test `lazy-boundaries.test.ts` fails on a static import that pulls one of
  them back in.
- `core`, `db`, `types` and `ui` declare `sideEffects` in their `package.json`, so the
  boot bundle takes from their barrels only the modules it uses. A module that runs
  code on import is listed there by path, or the build can drop it. The same test fails
  when one is missing.
- Anything else needs a justification in the PR description.

## Rust crates audit

Checked against the rules above on 25 September 2026, with crates.io numbers.
Versions are the ones in `apps/desktop/src-tauri/Cargo.lock`. All three are
past the 6 month release gap. That rule blocks new dependencies. For crates we
already ship, a gap on a mature crate with wide use is a watch, not a removal.

- **`snow` 0.9.7** (Noise protocol for the companion bridge handshake): keep,
  watch. Latest 0.10.3 (1 December 2026), 27M downloads. It is cryptography, which we
  never write in-house, and it is the reference Rust implementation of Noise.
  Move to 0.10 in a separate PR. Replace it if a security issue goes unanswered.
- **`portable-pty` 0.9.0** (the terminal, project scripts and provider login
  shells): keep, watch. Latest 0.9.0 (February 2025), 17M downloads. It comes
  from the WezTerm project and covers macOS, Linux and Windows behind one API.
  An in-house version would be thousands of lines of platform code. The only
  smaller option, `pty-process`, is Unix only.
- **`qrcode` 0.14.1** (the QR code that pairs the companion): keep, watch.
  Latest 0.14.1 (July 2024), 21M downloads. The encoder is a finished spec with
  no network or file access. The usual alternative, `qrcodegen`, has an older
  last release (April 2022), so switching gains nothing.

`ring` 0.17 is a dev-dependency of `goodboy-desktop`, already in the lock file
through `rustls`. It is the software signer behind the passkey tests
(`browser/passkey_ceremony.rs`), so no test touches the chip, and it never
ships. The app signs through the Security framework
(`platform/passkey_enclave.rs`), with no helper binary and no new crate. The
public suffix list is the one macOS carries (`platform/public_suffix.rs`), so
no list is bundled and none is fetched.

`core-foundation-sys` (macOS) and `windows-sys` (Windows) are direct
platform-gated dependencies of `goodboy-desktop` for native default-browser
detection (`artifact_mirror.rs`, Launch Services and `AssocQueryStringW`).
Neither is new to the dependency tree: both already resolved as transitive
deps of `tauri`/`objc2` at the exact versions now pinned directly, so this
added zero new crates and a two-line `Cargo.lock` diff.

`webview2-com` 0.39 and `windows-core` 0.62 (Windows) are direct platform-gated
dependencies of `goodboy-desktop` for one setting of the web view that `tauri`
does not offer: F5, Ctrl+R and Ctrl+P stay with the page
(`platform/browser_keys.rs`). `wry` already brings both at these versions, so this
adds zero new crates and a two-line `Cargo.lock` diff. They move with `wry`.

`nix` 0.31 (unix) is a direct platform-gated dependency of `goodboy-desktop`
with only the `net` feature, for listing network interfaces safely
(`platform/interface_addresses.rs`, `getifaddrs`) instead of raw `libc` pointers.
It already resolved as a transitive dep of `zip` at 0.31.3, and `memoffset`
0.9.1 was already in the tree, so this adds zero new crates and a two-line
`Cargo.lock` diff.

`chrono` 0.4 (features `clock` and `std` only) is a direct dependency of
`goodboy-desktop` for the calendar reader (`calendar/ics/`): civil dates,
weekdays and the local offset of a floating event time on every system. The
lockfile already held it as an optional dep of `serde_with`, so the
`Cargo.lock` diff is one line, but no crate compiled it before: the build now
also compiles `chrono` and `iana-time-zone`, which `chrono` itself needs for
the local clock. Both are `MIT OR Apache-2.0`. `chrono` is listed as
unmaintained since September 2026 (RUSTSEC-2026-0543), though 0.4.46 came out on
10 December 2026. It has no known hole. Replace it if one goes unanswered.
The in-house version would need its own reader of the system time zone on
macOS, Linux and Windows, which is platform code. Time
zones named in a calendar link come from the link's own VTIMEZONE, so no time
zone database crate is needed. EventKit is reached with raw `objc2` messages
(`platform/event_kit.rs`), so `objc2-event-kit` is not added.

`block2` 0.6 (macOS) is a direct platform-gated dependency of `goodboy-desktop`
for the native key monitor (`platform/key_monitor.rs`): `NSEvent`'s local
monitor takes an Objective-C block, and `block2` builds one from a Rust
closure. It already resolved as a transitive dep of `objc2-app-kit` at 0.6.2,
so this adds zero new crates and a one-line `Cargo.lock` diff.

`tauri-plugin-notification` 2.8.1 (crate) and `@tauri-apps/plugin-notification`
2.8.1 (npm) raise the local banner when an agent needs you while no window is in
front. Both are pinned exactly and move in the same commit: `tauri build` refuses
a crate and npm package on different minors, and the cargo and npm dependabot
groups each bump only one side. Checked on 24 October 2026 against the
registries:

- **In-house**: no. The banner goes through the operating system's notification
  service on each platform, which is platform code.
- **Maintenance and adoption**: the official Tauri plugins workspace, the same
  organisation as `tauri-plugin-dialog`, `-process` and `-updater` we ship. Last
  release 14 October 2026, monthly cadence, 8.1M crate downloads. The plugin is
  older than one year; 2.6.0 added the click report on desktop that we use.
- **Licence**: `Apache-2.0 OR MIT` for the plugin and `notify-rust`,
  `mac-notification-sys`, `tauri-winrt-notification`; `zbus`, `zvariant` and
  their helpers (Linux D-Bus only) are `MIT`.
- **Network**: none. `src-tauri/tests/outbound_hosts.rs` still passes, and
  [SECURITY.md](../SECURITY.md) → Alerts while you are away says so.
- **Lockfile diff**: 12 new crates in `Cargo.lock` (the notification chain and a
  second `zbus` 5 beside the 4 that `keyring` pulls), one new npm package, no new
  transitive npm package. `pnpm audit` is clean.

`@carbon/icons` 11.92.0 (npm, pinned exactly, a root dev dependency) is the
source of every app glyph. The app never
imports it: `scripts/generate-glyphs.mjs` reads its 32 unit icon descriptors
through `scripts/lib/carbonPathOf.mjs` and writes one small component per
glyph into `packages/ui/src/icons/generated/`, which `@goodboy/ui/icons`
serves. Checked on 25 November 2026 against the registry:

- **In-house**: the drawn glyphs are. The package stays only as the source the
  generator reads.
- **Maintenance**: released 4 November 2026, weekly cadence, maintained by the
  Carbon Design System team at IBM.
- **Adoption**: 100K downloads a week. **Licence**: Apache-2.0.
- **Transitive deps**: one, `@ibm/telemetry-js` (Apache-2.0), which the
  package runs from a `postinstall` script. It is not in `onlyBuiltDependencies`
  in the root `package.json`, so pnpm never runs that script and nothing is
  sent. Keep it off that list. Nothing of either package ships in the app.

The website draws the same glyphs: `website/scripts/sync-icons.mjs` copies the
generated drawings it imports, under the names `@goodboy/ui/icons` exports,
into the site mocks, so the site has no icon dependency of its own.

`@playwright/test` 1.66.1 (npm, pinned exactly, a dev dependency of
`apps/desktop`) presses the demo and the core flows in a real browser
([testing.md](testing.md#the-app-is-pressed-in-a-real-browser)). Checked on 29
December 2026 against the registry:

- **In-house**: `scripts/demo-walk.mjs` is that version, over the DevTools
  protocol, for one page and Chrome only. Locators that wait, traces, workers
  and WebKit are thousands of lines more.
- **Maintenance**: released 18 December 2026, a release every month, maintained by
  Microsoft. The package dates from 2020.
- **Licence**: Apache-2.0, for it and for `playwright` and `playwright-core`.
- **Transitive deps**: those two, 19 MB on disk. No install script, so an install downloads no browser: a local run uses the
  Chrome of the machine, and only the nightly job installs WebKit.
- Nothing of it ships in the app or in the demo.

`tokio-rustls` 0.26, `rustls` 0.23 (features `ring`, `std` and `tls12`) and
`webpki-roots` 1 are direct dependencies of `goodboy-desktop` for the mail
reader (`apps/desktop/src-tauri/src/mail/dial.rs`), which speaks IMAP over TLS. All three were already
in the lock file through `reqwest`, so this adds zero new crates. The IMAP
client and the MIME reader are ours.

`webpki-roots` is the list of certificate authorities for mail and for every call
our code makes with `reqwest` 0.12: they never read the list of the system. An
update can drop one. 1.0.12 no longer has DigiCert Trusted Root G4, Atos
TrustedRoot 2011, Certigna Root CA, SecureSign Root CA12, both Buypass roots, two
of QuoVadis and three of emSign. A server whose chain ends at one of them, such
as a self-hosted GitLab, is refused.

The mail sender check (`mail_sender/`) takes four crates that were already in
`Cargo.lock`, at the locked versions, so no new crate is compiled for it except
where a feature adds code: `rustls-webpki` 0.103 (`ring`, verifies a mark
certificate chain), `rustls-pki-types` 1 (reads PEM), `flate2` 1 (unpacks the
certified SVG) and `quick-xml` 0.42 (reads that SVG before it is shown).

### Advisories we still carry

Checked on 27 December 2026. The nightly audit reads the same list.

| Crate                                       | Advisory                     | Why it stays                                                                               | Goes with                                            |
| ------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| `curve25519-dalek` 4.1.3                    | RUSTSEC-2026-0620            | Only nightly builds on a processor with AVX-512 have the wrong math. We build with stable. | `snow` 0.10                                          |
| `glib` 0.18, `proc-macro-error`             | RUSTSEC-2024-0429, 2024-0370 | Linux only, through the GTK of Tauri                                                       | Tauri 2.13, which needs Rust 1.92                    |
| `tao` 0.37.1                                | RUSTSEC-2026-0717            | Linux only, when no X11 display can be opened. 0.37.2 also rewrites the Mac window code.   | its own pull request, with the windows tried by hand |
| `zvariant`, `zvariant_derive`, `zbus_names` | RUSTSEC-2026-0370 to 0372    | Linux only, through the notifications. Merged into `zbus` 6, no known hole.                | a `notify-rust` on `zbus` 6                          |
| `chrono` 0.4                                | RUSTSEC-2026-0543            | Unmaintained, no known hole                                                                | a replacement                                        |
| `paste` (voice helper)                      | RUSTSEC-2024-0436            | Unmaintained, runs only at build time                                                      | `candle`                                             |

`rustls` stays at 0.23.47. From 0.23.48 its `ring` provider is deprecated, and
the other one needs a C library. `flate2` stays at 1.1.9: the newer ones bring a
second copy of the same unpacker and fix no hole.

## Speech engine helper

The helper in `apps/desktop/src-tauri/helpers/transcribe` is a separate crate
with its own `Cargo.toml` and `Cargo.lock`, outside the app build. The release
workflow builds it per slice, signs it with the app's Team ID and ships it next
to the app binary. Its features, build flags and measurements are in its
[DEPENDENCIES.md](../apps/desktop/src-tauri/helpers/transcribe/DEPENDENCIES.md).

| Crate            | Version                       | Licence           | Why                                       | Feature   |
| ---------------- | ----------------------------- | ----------------- | ----------------------------------------- | --------- |
| `serde`          | 1.0                           | MIT OR Apache-2.0 | frame headers                             | always    |
| `serde_json`     | 1.0                           | MIT OR Apache-2.0 | frame headers                             | always    |
| `whisper-rs`     | 0.16.0 (pinned with `=`)      | Unlicense         | Rust binding of whisper.cpp               | `whisper` |
| `whisper-rs-sys` | 0.15.0 (through `whisper-rs`) | Unlicense         | builds the bundled whisper.cpp with CMake | `whisper` |
| `tract-onnx`     | 0.23.11 (pinned with `=`)     | MIT OR Apache-2.0 | pure Rust ONNX runtime, speaker model     | `speaker` |

`tract-onnx` brings about 110 crates (`tract-*`, `ndarray`, `rayon`, `prost`,
`rustfft`, `half` and their dependencies). Every licence in the lockfile is
MIT, Apache-2.0, Unlicense, Zlib, BSD-2-Clause, BlueOak-1.0.0 or Unicode-3.0
(`unicode-ident`, with MIT or Apache-2.0), alone or in an `OR` choice with MIT
or Apache-2.0. `r-efi` also offers LGPL-2.1-or-later as one choice, and the
helper takes it under MIT. tract has no native library, no C++ and no
build script that needs CMake. The `whisper` feature turns `speaker` on, so
each engine build carries it. `bindgen`, `cmake`, `cc`, `clang-sys`, `regex`,
`syn` and their dependencies are build tools of `whisper-rs-sys`, never linked
into the binary.

The rules above allow only MIT, Apache 2.0, BSD and ISC. `whisper-rs` and
`whisper-rs-sys` are Unlicense (public domain): the owner approved this one
exception for the helper (G-DEPS), and it covers those two crates only.

The helper also uses two models that the app downloads after install and never
bundles: the Whisper weights (MIT) and the WeSpeaker ResNet34 speaker model.
Each model's file is pinned by its SHA-256, and its release tag carries the
licence text beside the file. The app does not fetch that text.
[THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) holds the notices of the
helper's code and models, with the attribution the speaker model's licence
asks for, and `bundle.resources` in `tauri.conf.json` ships it inside the app.

The speaker model's licence is stated two ways, Apache-2.0 on its repository
and CC BY 4.0 on WeSpeaker's pretrained models page, which says a model
follows the licence of its training data. Both allow commercial use with
attribution. Its manifest keeps `isPublished` at `false` until the owner has
confirmed the licence and mirrored the exact file, with its licence text, to
the `models-speaker-v1` release. The Whisper manifest does the same for
`models-whisper-v1`.

## Read answers aloud helper

The helper in `apps/desktop/src-tauri/helpers/speak` turns text into speech on
the CPU with Kyutai's Pocket TTS weights. It is a separate crate with its own
`Cargo.toml` and `Cargo.lock`, outside the app build. `release.yml` builds it
for Apple silicon only and signs it with the speech engine helper, and the
app starts it from `src-tauri/src/speak` on the first line to say. Its voices
download when you turn on **Read answers aloud** in Settings. CI checks it in the `speak` job of
`.github/workflows/rust.yml`. Its crate table, messages, platforms and
measurements are in its
[DEPENDENCIES.md](../apps/desktop/src-tauri/helpers/speak/DEPENDENCIES.md).

`apps/desktop/src-tauri/helpers/mail` is Goodboy Mail, the small app that talks
to the Mail app, and `helpers/mail-wire` holds the messages between the two. They
use `serde`, `serde_json`, `objc2`, `block2`, `core-foundation-sys` and `libc`,
all already in the app. The `macos pr` workflow checks both.

The app plays the sound with `cpal` 0.18.2 (Apache-2.0, RustAudio), a direct
dependency of `goodboy-desktop` on macOS only. It reaches CoreAudio through
`coreaudio-rs`, `dasp_sample`, `mach2` and `objc2` crates, each offered under
MIT or Apache-2.0. On Linux `cpal`
needs the ALSA headers, which CI does not install, and the reply voice runs on
Apple silicon only, so no other target takes it. The standard library has no
audio output, and a raw CoreAudio binding would be an unsafe copy of what
`cpal` maintains.

Its direct crates are `candle-core` and `candle-nn` 0.11.1 (MIT OR Apache-2.0),
`tokenizers` 0.23.1 (Apache-2.0), `rand`, `rand_distr`, `rayon`, `regex`,
`serde` and `serde_json` (MIT OR Apache-2.0). It has no native library, no C or
C++ and no network client. Three licences in its lockfile are outside the
rule above and wait for the owner before a release ships the helper:
`foldhash` (Zlib), `yoke` and `zerofrom` with their derive crates
(Unicode-3.0), and `unicode-ident` (MIT or Apache-2.0, with Unicode-3.0).

The rules for internal workspace deps (the `workspace:*` protocol, no phantom deps) live in [CONVENTIONS.md](../CONVENTIONS.md) → pnpm.

## Upgrades: stable over newest

A brand-new version is one that nobody has used in real work yet.
Follow the stable release most people use, not the latest tag.

- **Runtimes and their types move together, on LTS.** `@types/node` stays on
  the Node major that CI runs. If the types are ahead of the runtime, the
  typechecker accepts APIs that do not exist at run time.
- **Majors are never automatic.** A major bump is a migration. It gets its own
  branch, a clean install, typecheck, the full suite, and a real build. Majors
  that share a toolchain (Vite, its plugins, vitest) land together, not as
  separate PRs.
- **A `0.x` minor is a major.** Cargo and npm both treat it as breaking.
- **Minor and patch bumps are the normal path.** They still need install +
  typecheck + suite before merging, plus `cargo test --locked` when
  `Cargo.lock` changed.
- **Close the upgrades we are not ready to migrate**, and write the reason in the PR.
- **A version waits seven days.** A harmful release is usually found and pulled
  within days, so we let others meet it first. `minimumReleaseAge` in
  `pnpm-workspace.yaml` (10080 minutes) makes pnpm refuse a younger version when
  it resolves the root lockfile. `cooldown` in `.github/dependabot.yml` holds
  back version updates for every lockfile and for the actions, and does not
  hold back security updates. The website installs with `--ignore-workspace`, so
  for its lockfile only the cooldown applies. When a security fix cannot wait,
  name that one package in pnpm's exclude list for this setting in the same PR,
  and take the line out once the version is a week old.

## Enforcement

`pnpm audit --prod` runs in CI on every pull request that changes `pnpm-lock.yaml` ([CONVENTIONS.md](../CONVENTIONS.md#ci-pipeline), `audit`). Every night on `main` the same script also reads `website/pnpm-lock.yaml` and, with `cargo audit`, the three `Cargo.lock` files: the app and its two helpers. It opens or updates one issue labeled `security` when a list has an advisory, and also when a list could not be checked. `cargo-audit` is a tool of that job at a fixed version, never a dependency of the app. Someone reviews the `pnpm-lock.yaml` diff by hand on every PR.
