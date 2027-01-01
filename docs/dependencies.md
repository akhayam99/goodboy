# Dependency policy

> **Read this when** you add or upgrade a package, check whether one is
> justified, or when an audit is red. **Not for** which workspace may import
> which, see [CONVENTIONS.md](../CONVENTIONS.md#monorepo-structure) and the
> `CONVENTIONS.md` of that workspace.

Every dependency is a liability. Add the fewest you can, and check each one.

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

## Libraries we looked at and refused

| Library                                | For              | Why not                                                                        |
| -------------------------------------- | ---------------- | ------------------------------------------------------------------------------ |
| `pty-process`                          | the terminal     | Unix only. `portable-pty` covers macOS, Linux and Windows behind one API       |
| `qrcodegen`                            | the pairing code | its last release is older than the one of `qrcode`, so switching gains nothing |
| `objc2-event-kit`                      | the calendar     | raw `objc2` messages reach EventKit (`platform/event_kit.rs`)                  |
| a time zone database                   | the calendar     | a calendar link carries its own VTIMEZONE                                      |
| a public suffix list                   | the browser      | macOS has one (`platform/public_suffix.rs`), so none is bundled or fetched     |
| an IMAP or MIME library                | mail             | ours, in `mail/`                                                               |
| a crate that reads numbers aloud       | the reply voice  | none covers the five languages with gender and passes the rules                |
| an icon package in the app or the site | glyphs           | both draw the components that `scripts/generate-glyphs.mjs` writes             |

## Crates with a reason to remember

- **`snow`** (the handshake of the phone), **`portable-pty`** (terminal, scripts
  and provider sign in) and **`qrcode`** (the pairing code) can go longer than 6
  months without a release. That rule blocks new dependencies. For a mature
  crate we already ship it means watch, not remove. `snow` is cryptography,
  which we never write in-house: replace it if a security issue goes unanswered.
- **`chrono`** is listed as unmaintained, with no known hole. Our own version
  would read the time zone of the system on macOS, Linux and Windows, which is
  platform code. Replace it if a hole goes unanswered.
- **`ring`** as a dev-dependency is the software signer of the passkey tests
  (`browser/passkey_ceremony.rs`), so no test touches the chip. The app signs
  through the Security framework (`platform/passkey_enclave.rs`).
- **`webview2-com`** and **`windows-core`** move with `wry`, which brings both.
  They are there for one setting `tauri` does not offer: F5, Ctrl+R and Ctrl+P
  stay with the page (`platform/browser_keys.rs`).
- **`core-foundation-sys`**, **`windows-sys`**, **`nix`**, **`block2`**,
  **`rustls-webpki`**, **`rustls-pki-types`**, **`flate2`** and **`quick-xml`**
  were in the tree already. When a crate is needed directly, pin the version the
  lock file holds: it adds no new crate.
- **`tauri-plugin-notification`** (crate) and `@tauri-apps/plugin-notification`
  (npm) are pinned exactly and move in the same commit: `tauri build` refuses a
  crate and an npm package on different minors, and the cargo and npm dependabot
  groups each bump only one side.
- **`webpki-roots`** is the list of certificate authorities for mail and for
  every call our code makes with `reqwest` 0.12: they never read the list of the
  system. An update can drop one. 1.0.12 no longer has DigiCert Trusted Root G4,
  Atos TrustedRoot 2011, Certigna Root CA, SecureSign Root CA12, both Buypass
  roots, two of QuoVadis and three of emSign. A server whose chain ends at one of
  them, such as a self-hosted GitLab, is refused.
- **`rustls`** stays at 0.23.47. From 0.23.48 its `ring` provider is deprecated,
  and the other one needs a C library. **`flate2`** stays at 1.1.9: the newer
  ones bring a second copy of the same unpacker and fix no hole.
- **`cpal`** plays the reply voice and is a dependency on macOS only. On Linux it
  needs the ALSA headers, which CI does not install, and the voice runs on Apple
  silicon only. The standard library has no audio output, and a raw CoreAudio
  binding would be an unsafe copy of what `cpal` maintains.
- **`@carbon/icons`** is the source of every app glyph, and the app never
  imports it: the generator reads it through `scripts/lib/carbonPathOf.mjs`. It
  brings `@ibm/telemetry-js`, which runs from a `postinstall` script. It is not
  in `onlyBuiltDependencies` in the root `package.json`, so pnpm never runs that
  script and nothing is sent. Keep it off that list.
- **`@playwright/test`** presses the demo and the core flows in a real browser
  ([testing.md](testing.md#the-app-is-pressed-in-a-real-browser)). An install
  downloads no browser: a local run uses the Chrome of the machine, and WebKit is
  installed only by the nightly job and by the pull request of a release.

## Advisories we still carry

The nightly audit reads the same lock files and opens an issue when a list has
an advisory. A row leaves this table when its crate does.

| Crate                                       | Advisory                            | Why it stays                                                                             | Goes with                                            |
| ------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `glib` 0.18, `proc-macro-error`             | RUSTSEC-2024-0429, 2024-0370        | Linux only, through the GTK of Tauri                                                     | Tauri 2.13, which needs Rust 1.92                    |
| `tao` 0.37.1                                | RUSTSEC-2026-0717                   | Linux only, when no X11 display can be opened. 0.37.2 also rewrites the Mac window code. | its own pull request, with the windows tried by hand |
| `zvariant`, `zvariant_derive`, `zbus_names` | RUSTSEC-2026-0370 to 0372           | Linux only, through the notifications. Merged into `zbus` 6, no known hole.              | a `notify-rust` on `zbus` 6                          |
| `zbus` 4, `zvariant` 4                      | RUSTSEC-2026-0724, 0740, 0741, 0752 | Linux only, through `keyring`                                                            | a `keyring` on a newer `zbus`                        |
| `chrono` 0.4                                | RUSTSEC-2026-0543                   | Unmaintained, no known hole                                                              | a replacement                                        |
| `paste` (voice helper)                      | RUSTSEC-2024-0436                   | Unmaintained, runs only at build time                                                    | `candle`                                             |

## Helpers

Each program under `apps/desktop/src-tauri/helpers` is a separate crate with its
own `Cargo.toml` and `Cargo.lock`, outside the app build. `release.yml` builds
and signs them.

- `transcribe`, the speech engine: crates, licences, features and build flags are
  in its [DEPENDENCIES.md](../apps/desktop/src-tauri/helpers/transcribe/DEPENDENCIES.md).
- `speak`, the reply voice: crates, licences, messages and platforms are in its
  [DEPENDENCIES.md](../apps/desktop/src-tauri/helpers/speak/DEPENDENCIES.md).
- `mail` is Goodboy Mail, the small app that talks to the Mail app, and
  `mail-wire` holds the messages between the two. They take only crates the app
  already has.

Licences outside the rule above ship in the two speech helpers and nowhere else: `whisper-rs` and `whisper-rs-sys` (Unlicense), `foldhash` (Zlib),
`yoke` and `zerofrom` with their derive crates (Unicode-3.0). All are permissive.
Another one needs the maintainer.

The models the helpers use are downloaded after install and never bundled. Each
file is pinned by its SHA-256, and its release tag carries the licence text.
[THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) holds the notices of code and
models, and `bundle.resources` in `tauri.conf.json` ships it inside the app.

The rules for internal workspace deps (the `workspace:*` protocol, no phantom
deps) live in [CONVENTIONS.md](../CONVENTIONS.md#pnpm).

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

`pnpm audit --prod` runs in CI on every pull request that changes `pnpm-lock.yaml` ([CONVENTIONS.md](../CONVENTIONS.md#ci-pipeline), `audit`). Every night on `main` the same script also reads `website/pnpm-lock.yaml` and, with `cargo audit`, the `Cargo.lock` of the app and of every helper. It opens or updates one issue labeled `security` when a list has an advisory, and also when a list could not be checked. `cargo-audit` is a tool of that job at a fixed version, never a dependency of the app. Someone reviews the `pnpm-lock.yaml` diff by hand on every PR.
