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

- **windows clippy**: `cargo clippy --locked --all-targets -- -D warnings`.
- **windows tests**: every test compiles, then the ones with a Windows half run
  and must pass:
  - `proc::contract_tests`: a run is heard to its end, takes along what it
    started, and dies whole on a stop. The same scenes run on a Mac and on
    Linux, played by the test binary itself (`proc/play.rs`), so no shell is
    needed.
  - `path_env`, `proc::conpty`, `proc::pty`, `bootstrap::lock`: starting, a
    terminal's tree, a resize and an exit, lock liveness.
  - `windows_git_tests`, `native_path`, `dir_link`, `worktree::root`: a worktree
    past 260 characters, a locked file during removal, the short worktree
    folder, junctions and path compare.
  - `windows_shell`, `secrets`, `provider_commands`: the shells, the Credential
    Manager round trip of a secret over 2560 bytes, the lifecycle script with a
    fake `npm.cmd`. The runner ships Git for Windows.
  - `query_bridge`, `proc::windows_pipe`: the query bridge over its named pipe.
  - `launch_smoke`: a hidden mode of the app meant for an installed build.
  - The last step runs every other Rust test too. It can't fail the job yet: it
    lists what still needs a Windows half or a `cfg(unix)` gate.
- **windows page tests**: the vitest folders that touch paths, permissions and
  the platform, in `packages/core` and in the desktop page.
- **windows installer**: `tauri build --bundles nsis --no-sign`, the command a
  release uses. The unsigned installer is an artifact of the run for three days.
  Then `scripts/windows-app.mjs` uses it like a person: installs it, starts the
  app, sees the setup in one window with no console, closes it, starts it again
  and uninstalls it, with the data of the person still there. It drives the app
  from outside, through the debugging port of the web view, so the app under test
  has nothing in it for the test. The runner opens that port with a policy of the
  whole machine, which asks for admin rights: the environment and the registry of
  one person are ignored. Its pictures are an artifact too.

All caches of the repository share one space of 10 GB, and a full space throws
out the caches of the Linux and macOS jobs. So the Windows one stays small: only
the test job has it, without debug info and without our own crate, and only a
push to `ak/windows` saves it. Another branch starts cold. The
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
- A test that stages a sh fake CLI (`fake_cli.rs`) or calls
  `std::os::unix::fs::symlink` is gated `#[cfg(unix)]` one test at a time,
  with the imports only it uses, so the pure tests in the same module still
  build on Windows.

## Bundle

`apps/desktop/src-tauri/tauri.windows.conf.json` is merged over
`tauri.conf.json` on Windows only. A list there replaces the whole list of the
other file, so the window is written out again: same size, but solid, with the
title bar of the system and scroll bars that float. Every web view we open there
asks for the same scroll bars, because two styles can't share one data folder. `useHttpsScheme` stays
`false` for good: the other value changes the address of the page, and what a
person saved in it is gone (`windows-window-config.test.ts`). It builds one NSIS
installer that installs per user (no admin prompt). The speech helper in `bundle.macOS.files` is read
by the macOS bundler only, so a Windows bundle never asks for it.

`scripts/release-latest-json.mjs` adds the Windows entry to an updater
manifest. No workflow calls it yet.

On Windows `build.rs` embeds `windows-app-manifest.xml` (common controls v6)
through the linker into every binary, test binaries included, and turns off
the copy tauri-build would add to the app only. Without it a test binary exits
with an entry point not found status before the first test runs.
