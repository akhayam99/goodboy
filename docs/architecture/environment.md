# Subprocess environment

> **Read this when** you start a process from Rust and must choose which
> environment it gets, or a push fails on a missing variable. **Not for** how a
> process is tagged and stopped ([processes.md](processes.md)). The other pages
> are listed in [architecture.md](../architecture.md).

An app opened from Finder or the Dock on macOS or Linux gets a bare
environment, without the variables your terminal has. The Rust shell asks your
login shell for the real environment and passes it on to the processes it
starts (`apps/desktop/src-tauri/src/path_env.rs`). On Windows there is no login
shell to ask; the app adds the usual install folders instead (see
[On Windows](#on-windows)).

## Which helper to use

- **A script the user wrote** gets the full login environment. Use
  `command_with_login_env`, or `resolved_env()` for terminal spawners that
  never build a `Command`.
- **Everything else** gets the resolved `PATH` on top of the app's own
  environment. Use `command`. It sets `PATH` and clears nothing else, so the
  child inherits every variable the app process holds. Nothing here is an
  allowlist.

A push (`git_push`, through `run_git_authenticated`) gets the full login
environment, so a repo's `pre-push` hook can read variables set in `~/.zshrc`,
like registry tokens or tool settings. `PATH` is set after the login
environment is copied, so it wins over anything your profile sets.

If a push fails because a variable is missing, do not skip hooks with
`git push --no-verify`. Pass the environment through instead.

## The login shell probe

`login_shell()` is the one place that decides which shell to use, so the
built-in terminal and the environment check always agree.

1. The login shell is asked at most three times if it fails or times out.
2. A good answer is cached for the life of the app.
3. After three failures the static list is cached: Homebrew, `~/.local/bin`,
   `~/.cargo/bin`, `~/.volta/bin`, `~/.asdf/shims`,
   `~/.local/share/mise/shims` and every `~/.nvm/versions/node/*/bin`, newest
   first.

The probe runs in its own session and is killed and reaped on its deadline
(`apps/desktop/src-tauri/src/proc/probe.rs`).

`PATH` is split and joined with `std::env::split_paths` and `join_paths`, never
on a hard-coded `:`. On unix that is the same colon split; a test compares the
merge with the old one.

## On Windows

The login shell probe is skipped. The child `PATH` is the app's own `PATH`
plus, when the folder exists: the npm global prefix (`npm config get prefix`,
asked once), `%APPDATA%\npm`, `%USERPROFILE%\.local\bin`,
`%LOCALAPPDATA%\Programs`, Git for Windows (`Git\cmd` and `Git\bin` under the
Program Files folders and `%LOCALAPPDATA%\Programs`), the GitHub CLI
(`GitHub CLI` under the same folders), Volta and Scoop shims.
Home is `%USERPROFILE%`, never `HOME` (`path_env::home_dir`).

Every agent and every call of ours gets two rules in its environment
(`path_env::add_windows_rules`), and what they start inherits them:

- `core.longpaths=true` through `GIT_CONFIG_*`, so a checkout deeper than 260
  characters works for the agent's own git too. A person who already sets
  `GIT_CONFIG_COUNT` keeps their own list and ours comes after it, on every
  system (`proc/git_env.rs`). The git config is never written and
  `core.autocrlf` is left as the user set it.
- `NoDefaultCurrentDirectoryInExePath=1`, so a `git.exe` inside a repository
  never answers in place of the real one.

A terminal tab and a project script are the person's own shell and get neither:
a script there may call `gradlew` with no `.\` in front.

When git is missing, a git error reads "Git was not found. Install Git for
Windows from git-scm.com, then try again." (`proc::git`).

On Windows the `PATH` is the one the app was started with, then the one the
system keeps for the computer and for the person (`platform/windows_registry.rs`),
then the folders the installers use (`path_env/install_dirs.rs`). It is read again
after an install or a sign in from Goodboy, and when a program isn't found, at
most every 3 seconds (`path_env::look_again`). So a program installed while
Goodboy is open is found without a restart.

`command(binary)` resolves the program before it builds the `Command`
(`path_env/launch.rs`, `program_search.rs`, `npm_launcher.rs` and
`cursor_launcher.rs`):

1. `PATH` and `PATHEXT` are read from the child environment in any case.
   `PATHEXT` defaults to `.COM;.EXE;.BAT;.CMD`.
2. In each folder the name plus an extension is tried first. A bare name is
   taken only when it is a file and a native binary (`GetBinaryTypeW`).
3. An npm `.cmd` shim runs its script with `node.exe` directly. The codex shim
   runs the vendored `codex.exe`. Cursor's launcher goes through PowerShell, which
   drops quotes, so the newest whole folder under `versions` is started with its
   own `node.exe` (`cursor_launcher.rs`), never one an update hasn't put in place
   (`.new`, `.previous`); another layout is refused with a sentence. Any other
   batch file is handed to std, which runs it through `System32\cmd.exe` with its
   own escaping.

A terminal starts through `proc::pty::start`. On Windows `path_env::prepare_pty`
gives it an absolute program, an explicit `PATH`, and an error when its folder
is missing.

### Shells on Windows

The shells live in `windows_shell.rs`:

- **The embedded terminal** runs the newest `pwsh.exe` under the Program Files
  folders, then `pwsh` on `PATH`, then the inbox `powershell.exe`, with the
  person's profile. With `terminal.exitStatus` on, it starts with
  `-NoExit -Command` and one readable line that wraps the person's `prompt` to
  print the same `633;D;<code>;<command>` mark the zsh hook prints. Nothing is
  written to a profile or to disk. The person's prompt runs first, so it still
  reads `$?` and `$LASTEXITCODE` of the command. The code is 0 when `$?` holds,
  1 when the command left a new error, else `$LASTEXITCODE`. The first prompt
  marks nothing: what ran before it is that line. `SHELL` is not set. The inbox
  PowerShell runs no script until somebody sets a policy, so `npm` stops at its
  own `npm.ps1`. While neither the person nor the computer has one
  (`has_script_policy`), it starts with `-ExecutionPolicy RemoteSigned`, for that
  terminal only (`needs_policy`). A policy that somebody set, the person or a
  company, always wins.
- **A command Goodboy types** into a terminal is built by `shared/utils/shellQuote`,
  `shellWord`, `cdCommand` and `commandThen`, never by hand. Windows PowerShell
  5.1 has no `&&`, so there "then" is `; if ($?) { ... }`. Several lines are
  joined with Shift+Enter (`typedCommandOf`): a pasted line end puts the next line
  above the last one. The line is cleared with Ctrl+End and Ctrl+Home
  (`clearLineOf`), because Ctrl+E and Ctrl+U print themselves. A profile that
  picks the Emacs keys of PSReadLine may not know these two.
  A saved command of several lines goes as `bash -c` on a Mac and on Linux, and line by
  line in PowerShell (`savedInvocationOf`). The example in **Save a command** is Bash on
  a Mac and on Linux; on Windows it is two lines that Git Bash and PowerShell both run.
  `windows_shell/pty_tests.rs` types all of it into both PowerShells.
- **A project script** runs as `bash -c <body>` in Git Bash when it is found
  (`git-bash.exe` and `bin\bash.exe` up to three folders above `git.exe`, or
  under `Git` in the Program Files folders and `%LOCALAPPDATA%\Programs`).
  Without Git Bash the script doesn't start and says "Install Git for Windows
  to run scripts." A missing Git Bash is looked for again at every run. The same
  command can be typed into PowerShell, so a script whose name holds a quote, a
  `$`, a `&` or another mark that the two shells read in two ways is not offered
  (`is_name_left_out`).
- **A provider install, sign-in or sign-out** runs the row's command in
  PowerShell with `-NoProfile -Command`, hidden or in a window of its own. The
  npm `.ps1` shims run under the same rule as in the embedded terminal
  (`policy_args`). An npm global
  install keeps the public registry retry, written in PowerShell
  (`provider_commands::powershell_script`).
- **Git Bash for agents.** When Git Bash is found and the user's own
  `CLAUDE_CODE_GIT_BASH_PATH` names no file, `command`, `command_with_login_env`
  and `prepare_pty` set it to that `bash.exe`. A missing Git Bash is looked for
  again each time, so a new install counts at once. Why Claude gets no other
  shell is in
  [permission-modes.md](../providers/permission-modes.md#per-cli).

The lifecycle rows have a Windows column (`win32` in
`packages/core/src/providers/provider-commands.ts` and in
`provider_commands.rs`). A vendor's own documented Windows command goes there,
run once on a clean Windows machine first, and the folder it installs into goes
in `path_env/install_dirs.rs`.

### Saved secrets on Windows

Credential Manager holds at most 2560 bytes per credential. `secrets::set`
stores a larger value in numbered parts plus a marker in `<key>`
(`secrets/chunked.rs`). There are two sets of parts, `a` and `b`, and the marker
names the one in use:

1. The new value goes to the set that is not in use.
2. The marker flips to it.
3. The old set is removed.

A save that fails before step 2 returns its error and the old value is still
there, whole. `read` fails when a part is missing, never with a short value.
`clear` removes the marker first and says so when a part is left. One read or
write runs at a time. macOS and Linux store one entry.
