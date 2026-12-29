# Windows CI

> **Read this when** you change Rust that may compile differently on Windows,
> a `cfg(unix)` or `cfg(windows)` gate, or the Windows bundle config. **Not
> for** the macOS checks ([macos.md](macos.md)) or the release steps
> ([../release.md](../release.md)), which build no Windows app today.

## What runs

`.github/workflows/windows.yml` runs on a push to `ak/windows` or an
`ak/windows-*` branch, and by hand with
`gh workflow run windows.yml --ref <branch>`. It never runs on a pull request.
It runs on `windows-latest` for the app crate, with the same features as the
Linux job of `rust.yml` and a stub frontend page:

- `cargo check --locked`
- `cargo clippy --locked --all-targets -- -D warnings`
- `cargo test --locked --no-run`: every test compiles.
- `cargo test --locked --lib 'path_env::'`: the spawn tests run, the Windows
  ones included (`path_env/windows_tests.rs`).
- `cargo test --locked --lib -- 'proc::conpty::' 'bootstrap::lock::' 'proc::pty::'`:
  the process lifecycle tests (a pty tree ended by a close and by a dropped
  job, an interactive cmd echo with resize and exit, exit code 259, lock
  liveness).
- `cargo test --locked --lib` filtered to `windows_git_tests`, `native_path`,
  `dir_link` and `worktree::root`: a worktree past 260 characters, a locked
  file during removal, the short worktree folder, junctions and path compare.
- `cargo test --locked --lib -- 'windows_shell::' 'secrets::' 'provider_commands::'`:
  the shells (PowerShell terminal marks, the terminal without marks, a cmd
  terminal, a script in Git Bash and in a `.cmd` file, the Git Bash env), the
  Credential Manager round trip of a secret over 2560 bytes, and the
  PowerShell lifecycle script with a fake `npm.cmd`. The runner ships Git for
  Windows, so the Git Bash test fails if it is not found.
- `cargo test --locked --lib -- 'query_bridge::' 'proc::windows_pipe::'`: the
  query bridge over its named pipe (a round trip, an anonymous client
  refused, a squatted name never served, a turn's grandchild found by its
  ancestry).
  Other modules' tests run here once their Windows half lands; add their
  filter as a step of its own.
- `cargo test --locked --lib -- 'launch_smoke::'`: the launch smoke, a hidden
  mode of the app meant for an installed build (a fake npm agent shim answers one
  pty turn, a wrong answer and a failing exit are caught, the database opens
  in WAL mode).

The cargo cache is keyed on `Cargo.lock` and the toolchain, like the Linux
one. The `toolchain pin` step of `rust.yml` reads this workflow too, so a
toolchain bump moves it with the others.

## Keeping it green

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
`tauri.conf.json` on Windows only. It builds one NSIS installer that installs
per user (no admin prompt). The speech helper in `bundle.macOS.files` is read
by the macOS bundler only, so a Windows bundle never asks for it.

`scripts/release-latest-json.mjs` adds the Windows entry to an updater
manifest. No workflow calls it yet.

On Windows `build.rs` embeds `windows-app-manifest.xml` (common controls v6)
through the linker into every binary, test binaries included, and turns off
the copy tauri-build would add to the app only. Without it a test binary exits
with an entry point not found status before the first test runs.
