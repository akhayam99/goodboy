# Traps

> **Read this when** something in the code or the toolchain looks like a bug and
> you are about to fix it, or before you change one of the areas below. **Not
> for** how a system is meant to work ([architecture.md](architecture.md)) or the
> rules a change must follow ([CONVENTIONS.md](../CONVENTIONS.md)).

Comments are forbidden in the whole repo, so code that looks wrong but is right
on purpose cannot explain itself where it sits. These pages hold those
explanations. Every trap has been "fixed" at least once and had to be put back.

1. Search the name you are about to change, `git grep -n "name" docs/traps`, or
   list every trap with `git grep -n "^### " docs/traps`.
2. Keep the rule and the test the trap names. If your change makes the trap
   false, delete it in the same commit.
3. A new trap goes on the page of its area, under its own `###` heading that says
   the rule. Write why in a few lines, and link the page that owns the system.

## Pages

- [auto.md](traps/auto.md): the Lead's runtime, its children, admission, money,
  plans, checks and publishes, and the markers in a reply.
- [browser.md](traps/browser.md): a browser tab, what floats over one,
  capabilities, profiles, scripts put into pages.
- [database.md](traps/database.md): a migration, a table rebuild, the search
  index, what the window may run as SQL, an Impact query, pruning.
- [folders.md](traps/folders.md): a folder without git, its saved versions, going
  online, attachments and dropped files.
- [git.md](traps/git.md): reading a branch, counting commits, push, rebase,
  stash, worktrees, paths on Windows and accents on a Mac.
- [launch.md](traps/launch.md): what the app reads at launch, the first paint,
  code loaded on first open.
- [providers.md](traps/providers.md): starting, signing in, reading or stopping a
  provider CLI, terminals on Windows, MCP and Figma reads.
- [resolve.md](traps/resolve.md): fixing a review comment or a note, the queue of
  one branch, accepting a fix, sending replies.
- [review.md](traps/review.md): a pull request per mount, GitHub, GitLab and
  Bitbucket, CI fixes.
- [rust.md](traps/rust.md): a Rust command, the phone bridge, credentials,
  replacing a file, closing and quitting, a script for Mail.
- [scroll.md](traps/scroll.md): the chat's scroll, a card that must not move, a
  long list, text that appears word by word.
- [store.md](traps/store.md): a store selector, a send, the needs you counts, the
  Overview, lists written by hand, Slack drafts.
- [toolchain.md](traps/toolchain.md): hooks, test runs, CI, the build, the
  content policy of the window.
- [ui.md](traps/ui.md): drawers and the dock, keys and mouse, terminal output,
  timelines, Markdown, what Windows lacks.
