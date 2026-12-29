# Windows CI

> **Read this when** you change Rust that may compile differently on Windows,
> a `cfg(unix)` or `cfg(windows)` gate, or the Windows bundle config. **Not
> for** the macOS checks ([macos.md](macos.md)) or the release steps
> ([../release.md](../release.md)), which build no Windows app today.

## What runs

`.github/workflows/windows.yml` runs on a push to `ak/windows` or an
`ak/windows-*` branch, and by hand with
`gh workflow run windows.yml --ref <branch>`. It never runs on a pull request.
Four jobs run side by side on `windows-latest`. The two for the app crate use the
same features as the Linux job of `rust.yml` and a stub frontend page:

- **windows clippy**: `cargo clippy --locked --all-targets -- -D warnings`, with
  the `query-program` feature like the next one.
- **windows tests**: `cargo test --locked`, whole. The feature builds
  `goodboy.exe`, and the tests call it from Git Bash, both PowerShells and cmd,
  in a folder with a space and an accent. There is no list of tests to
  run and no step that may fail. The runner ships Git for Windows, so the shells
  and the hooks of git are real ones.
- **windows page tests**: the vitest folders that touch paths, permissions and
  the platform, in `packages/core` and in the desktop page.
- **windows installer**: `tauri build --bundles nsis --no-sign`, the command a
  release uses. The unsigned installer is an artifact of the run for three days.
  Then `scripts/windows-app.mjs` uses it like a person: installs it, asks
  `bin\goodboy.exe` for its name, version and help, starts the
  app, sees the setup in one window with no console, closes it, starts it again
  and uninstalls it, with the data of the person still there. It drives the app
  from outside, through the debugging port of the web view, so the app under test
  has nothing in it for the test. The runner opens that port with a policy of the
  whole machine, which asks for admin rights: the environment and the registry of
  one person are ignored. Its pictures are an artifact too.

No job keeps a cache. All caches of the repository share one space of 10 GB, and
a full space throws out the caches of the Linux and macOS jobs, which are
required. A cold test build takes under five minutes here. The
`toolchain pin` step of `rust.yml` reads this workflow too, so a toolchain bump
moves it with the others.

The two jobs that need Node install with `--ignore-scripts`: `better-sqlite3`
carries a ready build for Windows, and pnpm would compile it again with a Visual
Studio its node-gyp doesn't know. No package script runs on the machine that
makes the installer.

## Keeping it green

- `.gitattributes` gives every text the same line endings on every system. Git
  for Windows would write CRLF otherwise, and the texts we bake into the app
  (`include_str!`, prompts, migrations) would differ from the ones a Mac ships.
- Code only unix uses (a unix socket, `ps`, a sh fake CLI) stays behind
  `cfg(unix)`. When a whole module waits for its Windows half, it carries
  `cfg_attr(not(unix), allow(dead_code))`, the pattern the macOS-only modules
  already use; the Windows half removes it.
- A test that needs a program uses the player: the test binary itself, started
  with a script of small steps (`proc/play.rs`: say, hear, wait, start a child,
  exit). It never asks for `sleep`, `sh` or `ps`, so it proves the same thing on
  every system.
- A test that stages a sh fake CLI (`fake_cli.rs`) or calls
  `std::os::unix::fs::symlink` is gated `#[cfg(unix)]` one test at a time,
  with the imports only it uses, so the pure tests in the same module still
  build on Windows. A test is never gated only because it is red there.
- A test that asserts on time takes its limit from `util/test_time.rs`:
  `at_most` gives the runner four times as long, and `on_a_socket` makes room for
  Windows, which asks a closed port again for two seconds before it says no.
- A repository made by a test sets `core.autocrlf=false` in itself when the test
  compares a file git wrote. The app never sets it.

## Bundle

`apps/desktop/src-tauri/tauri.windows.conf.json` is merged over
`tauri.conf.json` on Windows only. A list there replaces the whole list of the
other file, so the window is written out again: same size, but solid, with the
title bar of the system and scroll bars that float. Every web view we open there
asks for the same scroll bars, because two styles can't share one data folder: a
second workspace window takes them from `windowLookOf`. `useHttpsScheme` stays
`false` for good: the other value changes the address of the page, and what a
person saved in it is gone (`windows-window-config.test.ts`). The title bar follows
the theme of the app (`matchNativeAppearance`). In a release the keys of a browser,
like F5 and Ctrl+P, stay with the page (`platform/browser_keys.rs`). Goodboy loads
libraries only from its own folder and from the system, and that rule is the first
thing `main` does (`platform/library_search.rs`). A second start shows the open
window and ends, which the walk checks with the window minimized. It builds one NSIS
installer that installs per user (no admin prompt). `build.features` adds
`goodboy.exe`, the program agents call, and `windows-installer-hooks.nsh` moves
it into its own `bin` folder: a running copy is renamed first, because Windows
won't replace it, and the uninstaller removes the folder. The program lives in
`agent-program/` and not in `src/bin`, because the bundler adds every file it
finds there to the bundles of every system. The speech helper in `bundle.macOS.files` is read
by the macOS bundler only, so a Windows bundle never asks for it.

How a release builds, signs and lists the installer is in
[release.md](../release.md#how-it-works).

On Windows `build.rs` embeds `windows-app-manifest.xml` (common controls v6)
through the linker into every binary, test binaries included, and turns off
the copy tauri-build would add to the app only. Without it a test binary exits
with an entry point not found status before the first test runs.
