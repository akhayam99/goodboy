# Permission modes per CLI

> **Read this when** you change what a permission mode becomes on a provider
> CLI, the read-only policy of a side job, or the default mode of a workspace.
> **Not for** what a permission mode means in the app
> ([concepts.md](../concepts.md)) or the other flags a CLI gets
> ([cli-flags.md](cli-flags.md)).

Every turn sends the session's mode to its CLI, not only to Claude.
`modeSupportFor` in `packages/core/src/permissions/modeSupport.ts` owns the table,
`sendTurn` sends its `runsAs` value, and `providers/cli_args.rs` turns it into
flags. A mode a CLI can't honor runs as the next stricter one, never a looser one.

| Mode                              | Claude              | Codex                                                       | Antigravity                                           | Copilot                                            | Cursor                                  | opencode family                                 |
| --------------------------------- | ------------------- | ----------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------- | --------------------------------------- | ----------------------------------------------- |
| Read only (`plan`)                | `plan`              | `-s read-only`, connectors off                              | `--mode plan --sandbox`, `--settings` with deny rules | the deny flags, no `--allow-all-tools`             | `--mode plan`, deny rules in its config | `--agent goodboy-read-only`: reads and searches |
| Don't ask (`dontAsk`)             | `dontAsk`           | runs Read only                                              | runs Read only                                        | runs Read only                                     | runs Read only                          | runs Read only                                  |
| Ask first (`default`)             | `default`           | runs Read only                                              | runs Read only                                        | runs Read only                                     | runs Read only                          | runs Read only                                  |
| Edits allowed (`acceptEdits`)     | `acceptEdits`       | `-s workspace-write`: commands run too, inside the projects | `--mode accept-edits --sandbox`                       | `--deny-tool=shell`: edits run, commands do not    | runs Read only                          | runs Read only                                  |
| Full access (`bypassPermissions`) | `bypassPermissions` | `-s workspace-write`                                        | `--dangerously-skip-permissions`                      | `--allow-all-urls`, files stay inside the projects | `--force`                               | `--dangerously-skip-permissions`                |

## What holds Read only

A session in Read only sends `plan`, and so does a mode that falls back to it.
`providers/read_only_hold.rs` adds what the CLI needs to hold it. A CLI that can't
prove it does not start: the turn fails with `read_only_unheld:<reason>`, and the
page writes the line (`readOnlyUnheldLineOf`). The turn then moves to another
provider (`classifyProviderError` reads the code, `planTurnFallback` picks). For an agent of a Lead it counts as a failed
start, so the Lead's next pick for that role leaves the provider out.

| Provider                               | What enforces it                                                                                                                                                                                       | When it does not start                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Claude                                 | `--permission-mode plan` blocks the edit tools. A command outside Claude's own list of reads needs an allow rule, and Goodboy sends no saved rule that runs or writes. A Lead's child gets reads alone | Never                                                                               |
| Codex                                  | The OS sandbox (`-s read-only`), sub agents too. Connectors run outside it, so each one is off for the run                                                                                             | `codex mcp list` fails, or a connector has a name a flag can't carry                |
| Antigravity                            | `--settings` denies `command`, `write_file`, `mcp` and `execute_url`. A deny wins over every allow. Plan mode alone is only a prefix on the prompt                                                     | Its help does not list `--settings`                                                 |
| Cursor                                 | A config of its own denies `Shell(*)` and `Write(**)`, next to plan mode                                                                                                                               | The repository's `.cursor/cli.json` has permissions, because they replace the rules |
| Copilot                                | Deny flags for write, shell and memory. Without `--allow-all-tools` a headless run refuses what it would ask, a connector's tool included                                                              | Never                                                                               |
| OpenCode, OpenRouter, Moonshot, custom | An agent of its own that denies every tool and allows the ones that read. No shell, no edit, no sub agent, no plugin or connector tool                                                                 | `opencode debug agent` does not show that every other tool is off                   |
| ACP agents                             | The agent's own read only or asking mode, taken before the prompt. Every ask gets a no, and a change made without asking stops the turn                                                                | The agent offers no such mode, or refuses it                                        |

Three limits stay:

- A command you allowed in your own Claude settings still runs, because the CLI
  reads those settings itself.
- An ACP agent keeps its own word. Goodboy sees a change that was not asked for
  only after it began.
- OpenCode's own `read` deny rules do not count in Read only, because the agent's
  rules come last. `.env` files stay denied.

A reading role (`confinedRole`) in a session with a looser mode keeps the shape in
[turns/spawn.md](../turns/spawn.md#confined-roles). There OpenCode's `plan` agent
still runs shell commands.

## Per CLI

- **Copilot**: no real turn has exercised its rules, so `modeSupport.ts` marks the
  cells Partly. The Auto role runs on Copilot like on Cursor, on that basis
- **Claude**: 2.1.282 lists `manual` in place of `default` but still accepts
  `default` as a hidden alias. Goodboy keeps sending `default`, because `manual`
  would break older CLIs
- **Allow and deny rules** reach Claude only (`--allowedTools`,
  `--disallowedTools`). An Auto child's launch guard deny rules
  (`launchGuard.deniedTools`) join `--disallowedTools`. A turn with no generated MCP config (a side job) adds `mcp__*`.
  Its offline settings (`launchGuard.env`) reach every CLI through the environment
- **One shell for Claude**: Claude has a second command tool, `PowerShell`, on by
  default on Windows, and a `Bash` rule does not hold it. `deny_list` in
  `providers/one_shell.rs` writes every Claude deny list. On Windows it
  always denies the whole `PowerShell`, adds `Bash(...)` for each
  `PowerShell(...)`, and `Bash(git.exe push *)` for `Bash(git push *)`
  (`exe_twin_of`). It never names one command twice for the shell that is off: a
  role's list is 6 KB, and a command line there ends at 32,767 characters. An
  allow is never copied.
  `path_env::command` also starts Claude there with `CLAUDE_CODE_USE_POWERSHELL_TOOL=0`.
  The deny is the lock, the variable the convenience. Without Git Bash
  the variable stays unset: a turn does not start (`shell_missing`), and a chat or a
  side job has no command tool. On a Mac and on Linux the list and the environment
  stay as they are given

### opencode

opencode follows the level: only Full access (`bypassPermissions`) carries
`--dangerously-skip-permissions`, and a confined read-only role never does. Read
only runs `goodboy-read-only`, an agent Goodboy defines in
`OPENCODE_CONFIG_CONTENT`. A confined role in a looser session runs `plan`.

Checked on `opencode` 1.19.0 with `opencode debug agent <name> --tool <tool>`:

- The built in `plan` agent runs shell commands and custom tools without asking
- The rules sit on an agent of its own, not on `plan`. OpenCode merges the rules
  of an agent by key and the last match wins, so an allow for one tool in the
  user's or the repository's `plan` agent would come after our deny
- `--pure` turns plugins off but not the tools in `.opencode/tool`, so it is not used
- `opencode run` with an agent it does not know falls back to its default agent,
  which writes. That is why the proof runs before every Read only turn (about a
  second)

`opencode run` 1.19.0 answers an ask it was not allowed to approve by rejecting it
("The user rejected permission to use this specific tool call"), checked with a
write outside the folder. It does not wait.
The app's own summarizer runs do not pass the flag.

### Cursor read-only jobs

- `--mode plan` is read-only planning with no edits, passed without `--force`.
  A Read only turn also runs on the config `cursor-run-read-only`, which denies
  shell and writes. No real turn has exercised it, so it stays Partly
- The summarizer never passes `--force` and asks for `--mode plan`. Only a Full
  access turn passes `--force`
- `providers/cli_args.rs` holds one read-only policy per provider and job, and
  every summarizer argument list is checked against it before the CLI starts. A
  new side job flag goes through that policy, not into `summarize.rs`. The fake
  CLI tests check what really spawns

A workspace chat or session Ask on Cursor runs `--mode ask --sandbox enabled` with
a config built from nothing in its own `cursor-chat` folder, and leaves out a project
with its own permissions or hooks ([workspace-chat](../turns/workspace-chat.md#cursor)).
Its reads are not confined to the project roots.

Since `cursor-agent` 2026.10.22 a headless run stops with "Workspace Trust
Required" in an untrusted directory unless it gets `--force` or `--trust`. A
read-only Cursor run (Auto turn, summarizer, chat) gets `--trust`, which
grants no write or shell right, and only when the repository's agent config is
trusted or absent ([cli-flags.md](cli-flags.md#repository-agent-config)); `--force`, `-f` and `--yolo` stay forbidden there.

`workspace_trust_args` in `providers/cli_probe.rs` adds `--trust` only when
`cursor-agent --help` lists it and the list has no `--force`, `-f`, `--yolo` or
`--trust`, so an older CLI keeps working. The first version that lists `--trust`
has not been checked.

## MCP read tools per provider

One table, `MCP_READ_ALLOWLIST`, names the read tools every provider may call
(Figma `whoami`, `create_session`, `get_metadata`, `get_screenshot`,
`get_design_context`, `get_variable_defs`, and the Linear `get_*` and `list_*`
tools). The choice never reads the model or the provider weight.

- **Claude**: every session turn gets a generated MCP config
  (`mcp_claude_config.rs`) and `--strict-mcp-config`, so only the allowlisted
  servers load at all and the user's own allow rules for other servers never
  apply. The config is a private file (mode 0600, in a 0700 folder under the temp
  directory, one per working folder) holding the Figma entry copied by name from
  the user's `.claude.json` (the worktree's entry wins, then the owning repository's entry, then the user entry). When the
  `figma` plugin is installed in Claude Code, its `url` entry from the plugin's
  `.mcp.json` joins under the key `plugin:figma:figma`, and the run allows and
  denies `mcp__plugin_figma_figma__<tool>` by the same lists. Only
  `type`, `url`, `command` and `args` are copied, never headers or env, and an
  entry the user does not have is absent. A Figma connector of claude.ai is not a
  local server and is not loaded, so `figma_reach` is false for it. Linear is not in the config: its write
  tool names are not published, so no deny list can be written for it. The run
  passes `--allowedTools mcp__figma__<tool>` for each read, and `--disallowedTools`
  names every Figma write tool (`write_tools` in `mcp_read_allowlist.rs`, from
  Figma's tool list). A deny wins over Full access too, so writes stay blocked in
  every mode and Figma reads work in the default mode. Side jobs, summaries and
  side chats get no config and keep `mcp__*` denied
- **Cursor**: per-run `Mcp(<server>:<tool>)` rules, below
- **Codex**: no gate from Goodboy, except that a Read only turn turns every
  connector off. Codex has `enabled_tools` and
  `disabled_tools` on a server already defined in `config.toml`, but no per-run
  allowlist for MCP tools across servers, and a `-c` override for a server that
  is not defined would leave a table with no command or url. Goodboy sends no
  MCP flag, so servers the user set up in Codex keep their own approval modes
- **Gemini, Copilot, opencode**: Goodboy adds no MCP flag. Copilot keeps
  `--disable-builtin-mcps`. No verified way to deny only the writes of a tool
  set exists, so the MCP read list does not reach them

## Cursor MCP tools in a headless run

A headless `cursor-agent` run has no prompt, so an MCP tool call outside the
allow list is denied. With `approvalMode` set to `allowlist` the user's
`permissions.allow` often holds only `Shell(ls)`.

Every Cursor run starts with its own `CURSOR_CONFIG_DIR` under the Goodboy cache
folder (`cursor_config.rs`): `cursor-run` or `cursor-max-mode`, and the same
names ending in `-force` for a Full access turn. It is a copy of the user's
`cli-config.json` (an absent one starts empty, an unreadable one refuses the turn
with `cursor_run_config_unavailable`) with these changes:

- Every inherited `Mcp(...)` allow rule is dropped, wildcards included, so a write
  grant the user gave one server never reaches a run. The user's other allow rules
  and all their deny rules stay
- `Mcp(<server>:<tool>)` allow rules from one table, `MCP_READ_ALLOWLIST`
  (`mcp_read_allowlist.rs`, shared with Claude):
  - Figma: `create_session`, `get_screenshot`, `get_metadata`,
    `get_design_context`, `get_variable_defs`, `whoami`
  - Linear: `get_*` and `list_*` tools only (issues, comments, projects, teams,
    users, statuses, labels, cycles, documents)
  - Each entry covers the key in the user's `mcp.json` (`figma`) and the key of the
    marketplace plugin (`plugin-figma-figma`)
- A deny rule for every Figma tool in `write_tools`, under both keys, in every mode
- A Full access turn (`--force`) also gets `Mcp(*:*)`, so it calls no MCP tool at
  all. Read from the 2026.12.04 `cursor-agent` bundle: the CLI's MCP check reads the
  deny list first, before the approval and before the unrestricted mode that
  `--force` sets, and a deny pattern is `<server>:<tool>` with `*` allowed in
  either part. Linear's write tools are not published, so no deny list can name
  them, and a deny beats an allow, so "every tool except the reads" cannot be
  written. A Full access Cursor turn therefore loses the Figma and Linear reads
- `permissions.json` is copied without its `mcpAllowlist` key. A file that is not
  plain JSON is not copied
- A repository's own `.cursor/cli.json` is merged over this config by the CLI,
  and an array there replaces ours, so Goodboy cannot enforce these rules in
  such a run. `project_config_blocks_mcp_rules` reads every `.cursor/cli.json`
  from the folder up to the git root (every parent when there is no git root)
  before the spawn. A file with a `permissions` key, one that is not valid JSON
  and one that cannot be read all count as "cannot enforce". Goodboy never edits
  that file and does not pass the hidden `--disable-project-configs` flag
- No sign-in Goodboy copied stays reachable to a run whose rules it cannot
  enforce: a Full access turn and a run in such a repository. `Carry::begin`
  first syncs back any rotated token, then removes from the worktree's
  `mcp-auth.json` only the entries listed in `goodboy-mcp-origin.json` (the ones
  `seed` copied) that still match the seed or already sit in the repository.
  If the sync back fails the turn stops with `cursor_sign_in_*`. An entry the
  user made in the worktree, and any entry the origin record does not list
  (a worktree seeded before the record existed), is left alone
- Two runs in one worktree: while a seeded run is alive, an unenforced run
  stops with `cursor_sign_in_in_use` instead of stripping the sign-ins under it.
  While an unenforced run is alive, a later run does not seed. The count lives
  in the app process, so a second app window is not covered
- A plain checkout has nothing to withdraw: Cursor reads the user's own sign-ins
  there, and the rules above are the only gate. An unenforced run in a plain
  checkout can still use them
- `figma_reach` is false for Cursor in Full access and in such a repository,
  so the prompt does not promise Figma
- Every other mode runs `--mode plan`, where an MCP tool runs only when an allow
  rule names it, so only the reads above can run
- The user's own `~/.cursor/cli-config.json` is never written

The Linear tool names come from Linear's public MCP tool list, not from a run.
The `--force` deny order is read from the bundle, not exercised in a real turn.

### Two refusals that look alike

`parseCursorStreamLine` adds one `decision_note` per run and failure when the
result of an MCP `tool_call` (or a failed `result` or an `error` line) holds one
of two cases. `mcpDiagnosticText` reads only those fields. The model's text, the
streamed text, the user prompt, a non-MCP tool and the arguments of a call are
never read:

- Needs sign-in: the note gives `cd <repo> && cursor-agent mcp login <server>`.
  For a key that starts with `plugin-` the note says `mcp login` cannot reach it
  and to add the server to the Cursor `mcp.json` under a plain name, then log in
  to that entry
- Denied by approval: cursor-agent prints `Tool rejected: User rejected MCP:
<server>-<tool>`, with no person involved. The note names the tool and the
  server and says Goodboy allows only read tools here. The server is the part
  before the last dash, because a tool name has none

The needs sign-in line is matched on its words, not read from a real run.

## Why Ask first asks after the fact

- Claude answers a permission prompt in `--print` only through a host. With
  `--input-format stream-json` and `--permission-prompts host` (the 2.1.282
  default) it writes a `control_request` with `subtype` `can_use_tool` (tool name,
  input, tool use id, suggested rules) and waits for a `control_response` with
  `behavior` `allow` or `deny`. That shape is read from the 2.1.282 binary and
  `claude --help`; no real turn has exercised it
- `turn.rs` starts Claude with `-p`, the prompt on stdin and no input stream, so no
  host exists. Every call the mode doesn't allow is denied, the turn stops, and the
  permission card takes over

## An exact allow on Claude

The CLI reads `*` in a rule as "anything" and documents no escape for it, and
all rules travel in one comma joined list. So **Allow and continue** never writes
rule syntax from an agent into a rule. `providers/once_allows.rs` reads the once
allows apart from the saved rules (`onceAllows` in `turn_spawn`):

- A plain read joins `--allowedTools`. One with rule syntax in it is dropped here
  too, whatever the caller sent, and so is any saved allow or deny rule that
  would read as two (`is_one_rule`)
- The CLI splits a chained command (`&&`, `;`, a pipe) and wants every part
  allowed, so one rule for the whole chain may match nothing. A plain command
  therefore goes through the hook below, and becomes a rule in Read only alone,
  where that rule lasts until the turn ends
- An exact act becomes a hook that runs before a tool call, passed with `--settings` for that
  turn only. The hook runs the app's own binary (`allow-once-hook`) with one
  SHA-256 per act. It answers `allow` only when the tool and the whole command or
  path match, and stays silent otherwise, so the CLI decides as it always does
- On macOS and Linux the hook is one shell line. On Windows it is the program with
  its `args` and no shell between, which Claude reads from 2.1.139, and from
  2.1.295 it also carries `onFailure: "block"`, so a hook that breaks stops the
  call. With an older Claude, or a version that can't be read, Windows keeps the
  shell line, which Git Bash runs: a hook that breaks there allows nothing, and
  the card comes back
- On Windows a path is compared by place (`text_key` in `util/native_path.rs`):
  either slash, any case, `/c/` for a drive, with or without `\\?\`. A path with
  `..` in it matches only as it was written, and so does a `\\?\` path with a part
  that ends in a dot or a space or names a device: without the prefix it is
  another place
- A yes is used up by the first call it matches: the hook makes a file for it in
  the turn's own folder (`goodboy-once/<run>` in the temp folder), and only the
  process that makes it allows. A second identical call asks again, and so does
  one whose file can't be made. A read may be repeated. The folder goes with the
  turn (`UsedFolder`)
- An edit, and a call of a tool that is no command and no read, is compared by its
  whole input (`field` is `*`), whatever the order of its fields. In Read only the
  hook's allow is ignored, so such a call widens to its tool for that turn
  (`turn_wide_tools`) and the card says so
- A deny or an ask rule still wins over the hook's allow, so an Auto child still
  can't push. A reading role keeps only exact reads. In Read only the CLI ignores
  a hook's allow for anything that isn't a read
- If hooks are off on the Mac, the call is denied again and the card comes back

The hook's input, its answer and the order of deny, ask and allow are from the
public hooks and permissions pages of the CLI. No real turn has exercised it.

## Where the user sees it

- **Workspace › Rules › Permissions** shows the table in words, one column per
  provider, with the workspace and global rules. Each rule names who follows and
  who ignores it, and a deny rule ignored by a provider running agents in the
  workspace raises a warning. Remove deletes the rule (`permission_rule_delete`)
- The composer's mode picker offers Read only, Ask first, Edits allowed and Full
  access, and disables with a reason the rows the active provider can't honor.
  `dontAsk` stays in the type for older sessions, reads as Ask first, and is never
  offered. Auto's Claude turn runs `bypassPermissions` in Full access and
  `default` in every other mode, with the same read tools and deny list, so it
  stays read only. It reads project folders through `--add-dir` read
  roots, and a Grep or Glob grant is kept as `Read(//dir/**)`

## Default mode

- A new workspace writes the mode picked in `NewWorkspaceForm`
  (`workspaces.default_permission_mode`), preselected on Full access
  (`NEW_WORKSPACE_PERMISSION_MODE`). `createWorkspaceWithFolders`, `addWorkspace`,
  `createWorkspace` and `createNewProject` take it as `defaultPermissionMode` and
  write Full access when no mode is given. A reconnected workspace keeps its own.
  An import that adds a workspace writes no mode, so it takes the column default, and
  the import says it (`importWorkspaceLineOf`)
- A read with no workspace, no default or an unknown mode falls back to Ask first
  (`FAIL_CLOSED_PERMISSION_MODE`), resolved per provider through `resolveModeFor`,
  never to Full access
- The SQL column default of `sessions` and `workspaces` is still
  `bypassPermissions` for a row inserted without the column
- A new session takes its workspace's default, set on **Workspace › Rules ›
  Permissions**. A session with a Lead runs in the stricter of that default and
  the mode of its level ([auto/permissions.md](../auto/permissions.md#the-mode-a-person-chose-wins-when-it-is-stricter))
- `stricterModeOf` in `packages/core/src/permissions/` holds the one order of
  modes, strict to loose: Read only, Don't ask, Ask first, Edits allowed, Full
  access
