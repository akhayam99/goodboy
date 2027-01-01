# Windows CI

> **Read this when** you change Rust that may compile differently on Windows,
> a `cfg(unix)` or `cfg(windows)` gate, or the Windows bundle config. **Not
> for** the macOS checks ([macos.md](macos.md)) or how a release gets its Windows
> installer ([../release.md](../release.md)).

## What runs

`.github/workflows/windows.yml` runs these jobs on `windows-latest`, side by side:

- on a pull request that touches Rust only **windows clippy** runs, about five
  minutes. It is advisory: no pull request waits for it.
- on the pull request of a release (`ak/rel-*`), every night and by hand
  (`gh workflow run windows.yml --ref <branch>`) all of them run, about twenty
  minutes. A red night opens one issue labeled `windows`, or rewrites the open one.

The two jobs for the app crate use the same features as the Linux job of `rust.yml`
and a stub frontend page:

- **windows clippy**: `cargo clippy --locked --all-targets -- -D warnings`, with
  the `query-program` feature like the next one.
- **windows tests**: `cargo test --locked`, whole, in three jobs side by side: the
  worktrees, the history and the rest. Each job builds the tests itself and runs
  its share by name; the share called the rest skips the names of the other two, so a
  new module is always run. Those two drive real repositories and took
  12 of the 19 minutes of the whole suite, which a limit of 25 minutes then cut. The feature builds
  `goodboy.exe`, and the tests call it from Git Bash, both PowerShells and cmd,
  in a folder with a space and an accent. There is no list of tests to
  run and no step that may fail. The runner ships Git for Windows, so the shells
  and the hooks of git are real ones.
- **windows page tests**: the vitest folders that touch paths, permissions and
  the platform, in `packages/core` and in the desktop page.
- **windows installer**: `tauri build --bundles nsis --no-sign`, the command a
  release uses. The unsigned installer is an artifact of the run for three days.
  Then `scripts/windows-app.mjs` uses it like a person, and each step is proved
  by a fact outside the page: a process, a file, a row, what git says. What it
  walks through is [below](#what-the-walk-proves). Its pictures are an artifact
  too, each with the words and the controls that were on screen.

No job keeps a cache. All caches of the repository share one space of 10 GB, and
a full space throws out the caches of the Linux and macOS jobs, which are
required. A cold test build takes under five minutes here. The
`toolchain pin` step of `rust.yml` reads this workflow too, so a toolchain bump
moves it with the others.

The two jobs that need Node install with `--ignore-scripts`: `better-sqlite3`
carries a ready build for Windows, and pnpm would compile it again with a Visual
Studio its node-gyp doesn't know. No package script runs on the machine that
makes the installer.

## What the walk proves

`scripts/windows-app/parts.mjs` lists the parts in order. A part that fails takes
a picture, and the walk goes on unless the later parts need it. The app is driven
from outside, through the debugging port of the web view, so the app under test
has nothing in it for the test. The runner opens that port with a policy of the
whole machine, which asks for admin rights: the environment and the registry of
one person are ignored. A control is found by its role and its name, as a screen
reader does, and gets a real click or key only when nothing covers it. A renamed
button needs its new name in the part that presses it.

- **install, first-start, second-start**: the installer runs without an admin
  prompt, `bin\goodboy.exe` says its name, version and help, the setup opens in one
  window with no console, and a second start shows the open window.
- **first-reply**: the setup finds the agent in the `PATH` of the person and the
  project in `Projects\Progetti città\ledger-core`, whose `origin` is a bare
  repository on the same disk. The turn runs in a worktree under `.goodboy\wt`. The
  agent sends its reply word by word, and the whole of it is on screen and in the
  database.
- **allow-once**: an implementer asks to run a command, a person allows it, and
  the hook of the next run says allow once and nothing the second time.
- **stop**: an agent, its child and its grandchild are gone five seconds after Stop.
- **terminal**: the shell starts in the worktree, keeps the accents of its output,
  and marks a command that fails.
- **start-again, themes**: the session is there after its window was closed, and its
  page is drawn in the light and in the dark theme.
- **folder-in-use**: a worktree with a file another program holds stays whole and
  the app says it is in use. Once the file is free, it is removed.
- **kill-hard**: an agent works in a new session, the app is killed, and no process
  of either is left.
- **install-again**: the app starts after the kill with its session, the installer
  closes it while it runs, and it starts again.
- **no-remote**: a second workspace on a repository with no remote. Its turn runs in
  the folder itself, and git lists no worktree.
- **uninstall**: the app is gone and the data of the person is still there.

The agent is a fake `claude.cmd` with the shape npm gives it, in
`apps/desktop/src-tauri/tests/fixtures/fake-cli/windows/`. It reads the arguments
and the prompt, answers with the lines of the real one, runs the hook the app
gives it, and never talks to the network.

### What the runner doesn't show

- the SmartScreen notice
- a normal account without admin rights
- an antivirus other than Defender
- Windows 10
- the real agent CLIs and their sign in
- a touch screen
- two monitors with different zoom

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
