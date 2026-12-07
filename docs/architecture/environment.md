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

Every git call made through `command` starts with `-c core.longpaths=true`
(`launch::git_call_args`), so a checkout deeper than 260 characters works. The
user's git config is never written and `core.autocrlf` is left as the user set
it. When git is missing, a git error reads "Git was not found. Install Git for
Windows from git-scm.com, then restart Goodboy." (`proc::git`).

`command(binary)` resolves the program before it builds the `Command`
(`path_env/launch.rs`):

1. `PATH` and `PATHEXT` are read from the child environment in any case.
   `PATHEXT` defaults to `.COM;.EXE;.BAT;.CMD`.
2. In each folder the name plus an extension is tried first. A bare name is
   taken only when it is a file and a native binary (`GetBinaryTypeW`).
3. An npm `.cmd` shim runs its script with `node.exe` directly. The codex shim
   runs the vendored `codex.exe`. Any other batch file is handed to std, which
   runs it through `System32\cmd.exe` with its own escaping.
4. Every `command` and every spawn through `proc::spawn` or `proc::probe` gets
   `CREATE_NO_WINDOW`, so no console window flashes.

A terminal spawn goes through `path_env::spawn_pty`. On Windows it gets an
absolute program, an explicit `PATH`, and an error when its folder is missing.
