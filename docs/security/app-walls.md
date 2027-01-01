# Walls of the app window

> **Read this when** you add a window command, a pragma, a git argument that
> comes from the window, a content policy, or something that opens or runs a
> file. **Not for** web pages in a tab ([browser-tabs.md](browser-tabs.md)) or
> the modes an agent runs in ([permissions.md](../auto/permissions.md)).

The window draws text from strangers, so Rust treats what the window asks as
untrusted.

## Window commands

- `apps/desktop/src-tauri/window-commands.json` assigns every command in the
  `generate_handler!` block of `lib.rs` to a window type: `every-window` (`main`
  and `win-*`) or `main-only`. A new command goes in the list in the same
  commit, and is `main-only` unless a project window needs it.
- `window-commands.test.ts` fails on a command that is registered but not
  assigned, on a stale entry, and when `capabilities/default.json` grants a
  window class the file does not know.
- The same capability file grants every window the notification permissions
  `is-permission-granted`, `request-permission`, `notify`, `register-listener`
  and `remove-listener`, and `set-badge-count` for the dock badge, which only
  the main window writes. The same test pins that list and fails on
  `notification:default`.

## The database

- `db.rs` runs the SQL text the window sends (`db_exec`, `db_execute`,
  `db_select`, `db_transaction`) under a SQLite authorizer for the length of the
  call, so the window cannot make SQLite write a file at a path it picks.
- `ATTACH`, `DETACH`, `VACUUM` (plain and `INTO`) and every `PRAGMA` outside
  `ALLOWED_PRAGMAS` fail. Two entries there look odd and are needed:
  `data_version`, which the search index reads on every write to a searchable
  table, and `quick_check`, which SQLite runs inside
  `ALTER TABLE ... DROP COLUMN`.
- A pragma a migration needs goes into `ALLOWED_PRAGMAS` with a test.
- Wipe, snapshot creation and restore, and the storage `VACUUM` (`db_vacuum`)
  run on Rust's own path with no authorizer.

## Arguments of git and gh

- `validated_rev` in `worktree/git.rs` is the gate for a revision that comes
  from the window: a hex sha of 7 to 64 digits, `HEAD`, or a valid branch name,
  never a leading dash. `worktree_diff_commit`, `worktree_diff_range`,
  `worktree_commit_range` and `worktree_is_ancestor` call it before any `git`
  argument is built, so a value like `--output=<file>` is refused.
  `resolve_commit` also refuses a leading dash.
- `reportDestination.ts` puts the issue search text after `--`, so a line that
  starts with a dash stays a query.

## Content policy

- The policy in `tauri.conf.json` admits no remote script, image or frame. It
  admits `blob:` for media and nothing else (`media-src blob:`, for the video
  player), and sets `base-uri`, `form-action` and `frame-ancestors` to `'none'`,
  so no page can frame the app.
- The app freezes `Object.prototype` in its own document: the first script of
  `apps/desktop/index.html` is `public/freeze-prototype.js`, which runs before
  any app script in every window. `freezePrototype` in the config stays off,
  because Tauri would add it to every browser tab too and break real sites.
- `csp-img-src.test.ts` pins each directive and the freeze script's place, and
  fails if `frame-src` admits `data:` or `blob:`.
- The PDF lightbox frame carries an empty `sandbox`. Links open on `http` and
  `https` only, in both the window and `open_url`.

## Opening and running

- **Open** never runs a file. Goodboy refuses programs and scripts by their
  ending, and on macOS and Linux by their execute bit. On Windows only known
  kinds of document open with their app: other text files open in your editor,
  and the rest is shown in its folder.
- The setup of a project, such as `pnpm install`, runs by itself only after you
  allowed it once for that project, and never in a folder that holds code from
  outside the repository ([mounts.md](../mounts.md)).
- A repository's own agent config loads only after you trust it: its settings,
  hooks, tool servers and plugins, the skills, slash commands and agents that
  can run commands by themselves, and any file in an agent's config folder that
  isn't known to be harmless. Plain skills and rules never ask.
- Code from outside the repository can't be trusted. Claude, Codex and OpenCode
  start there without its config. Cursor, Copilot, Antigravity, Gemini and the
  agents you add read its plain texts, and don't start, or Cursor asks for its
  own trust, when it holds more than that.
- In your own repositories Goodboy can't hold back what an agent you add loads,
  and doesn't ask about the folders only such an agent reads. When the config
  changes, Goodboy asks again, for the folder it is in, and names what it found.
  An update keeps the answers you gave. The list, and what it doesn't cover, is
  in [cli-flags.md](../providers/cli-flags.md#repository-agent-config).

## Text from strangers

- The text of a task, a comment or a log reaches an agent in a frame that names
  its source. Whether a pull request, a draft or a branch was asked for is read
  from what the person wrote, never from that text. The frame is no wall: what
  an agent may do is set by its permissions.
- On screen it renders with limits
  ([untrusted-text.md](../architecture/untrusted-text.md)). `<<tag>>` callouts
  nest six deep at most and a seventh stays plain text. The patterns in
  `redactReport` bound every repeat. A table keyed by a string from outside is
  read with `ownValue`. A throw while drawing ends one panel with a retry, never
  the window.
- A new pattern over untrusted text gets a pathological-input test.
- `.github/workflows/issue-type-label.yml` labels a new issue `bug`, `idea` or
  `question` from its `Type:` line. It runs `gh` with `issues: write` only,
  reads the body through an environment variable, never checks out code, and
  uses no third-party action.
