# How each CLI starts

> **Read this when** you change the arguments, the environment or the prompt
> channel Goodboy gives a provider CLI, or how its output is read.
> **Not for** what each permission mode becomes per CLI
> ([permission-modes.md](permission-modes.md)) or the effort flags
> ([models-and-effort.md](models-and-effort.md#effort)).

Goodboy starts each provider CLI with its own arguments, environment and prompt, and reads what it prints as a stream. Turns, the planner and the summarizer get their arguments from
`providers/cli_args.rs` under `apps/desktop/src-tauri/src/`, and `turn.rs` adds a
turn's environment. CLI docs: [Claude Code](https://docs.anthropic.com/en/docs/claude-code/getting-started),
[Cursor CLI](https://docs.cursor.com/en/cli/installation),
[Codex CLI](https://developers.openai.com/codex/cli),
[Antigravity CLI](https://antigravity.google/cli),
[Copilot CLI](https://docs.github.com/copilot/how-tos/copilot-cli).

## Claude CLI

- Sign-in is `claude auth login|logout|status` from 2.1.41; there is no top-level
  `login` ([sign-in-checks.md](sign-in-checks.md#claude-version-floor))
- `--claudeai` signs in with the subscription and is the default. `--console`
  switches to Console billing, `--sso` forces SSO
- The status check returns JSON (`--text` gives the readable form). Goodboy reads
  `loggedIn` plus `email`/`username`

Every claude start passes `--setting-sources project,local` once the repository
is trusted ([Repository agent config](#repository-agent-config)). So the user
`settings.json` (global MCP servers, hooks, permission allowlists) does not
load, while the repo's `CLAUDE.md` and `.claude/` do. The flag does not hold
back memory files: inside a project folder claude still reads
`~/.claude/CLAUDE.md` with `project`, and its auto memory for that folder even
with `""`. So a side job with no repository gets `--setting-sources ""`, and
OpenCode gets `OPENCODE_DISABLE_PROJECT_CONFIG=1`. A summary runs at the file
system root (`run_side_job` in `live_child.rs`), never in the folder the app was
started from. A meeting report and the spare helper of Fido work in a folder of
their own under `~/.goodboy/scratch/probe`, never in the shared temporary
folder. An untrusted repository gets `--setting-sources ""`
and `--strict-mcp-config` instead. `--bare` is no replacement: it forces `ANTHROPIC_API_KEY` auth and breaks
subscription and keychain sign-in, and the arg builders check it is never added.

A turn that carries an exact allow also gets `--settings` with one hook that
runs before a tool call, the app's own ([permission-modes.md](permission-modes.md#an-exact-allow-on-claude)).

## Repository agent config

A repository's own agent config can run code (hooks, tool servers), so it loads
only after you trust it. The rule counts everything a provider can load from a
config folder, unless a short list proves it harmless. A new kind of file is
unknown, so it counts and asks.

`repo_trust/provider_walk.rs` walks these, in the working folder and in every
folder above it up to the top of the repository:

- `.claude`, `.codex`, `.cursor`, `.opencode`, `.gemini`, `.agents`, `.agent`,
  `.grok`
- of `.github`, only what an agent reads: `agents`, `copilot`, `extensions`,
  `hooks` and `skills`. Workflows and templates are not agent config
- below the working folder, `skills`, `commands` and `agents` of each `.claude`
- above the repository, `.mcp.json` of every folder, because Claude starts the
  servers it finds there. Above a folder without git, all of the above
  but the two settings files of `.claude`, which Claude reads in its own folder
  only. What the app can't read there can't start either, so it doesn't count. The
  person's home folder and what it holds is their own and is left out
  (`repo_trust/folders_above.rs`)

Besides the folders, `CONFIG_FILES` names `.mcp.json`, `opencode.json`,
`opencode.jsonc` and, in `.github`, `mcp.json` and `lsp.json`, and the local git
config counts when it [names a program](#a-git-config-that-runs-programs).

What doesn't count is in `repo_trust/inert.rs`, and nowhere else:

- a text (`.md`, `.mdc`, `.mdx`) that [only explains](#skills-commands-and-agents),
  and plain text, logs and pictures
- what lies beside the text of a skill: known text, script and font endings, and
  everything in its `scripts`, `references`, `assets` and the like. No provider
  loads these by itself
- files a tool writes for itself: `.claude/worktrees`, `.claude/launch.json`,
  `.cursor/worktrees`, `.gemini/config.yaml`, and the packages OpenCode installs
  in `.opencode`, while `package.json` names nothing but OpenCode's own package

These always count: a link that leaves the repository, a link in a circle, a
file that can't be read, a text over 512 KB, a folder deeper than 12 levels, and
a folder past 5,000 entries in all. A link inside the repository is judged by the
place it stands in and the file it leads to.

- **The key is the content.** The SHA-256 of those files, per repository (the
  common git folder, so a worktree shares its repository). A changed file is a
  new key and asks again; a file put back to a trusted content is trusted again.
  A link to a folder outside the repository counts by its target. The files are
  read again only when their size, time or inode changes. No such file means
  nothing to trust, and everything loads as before
- **Records live in the `settings` table** under `repo_trust.entries`, written by
  `saveTrustEntries` with a compare and swap, so a window never writes over a
  decision another window saved meanwhile. `repo_trust_apply` then makes the
  shell read the row again (`repo_trust::hydrate`), as it does at launch.
  Existing projects are trusted once at the first launch of the version
  (`seedRepoTrust`), and `repo_trust.notice` shows a notice until it is
  dismissed. A failed inspection leaves seeding open, so the next launch tries
  again
- **Code from outside the repository never loads it.** `holds_outside_code`
  (`repo_trust/outside_code.rs`) answers `fork`, trusted or not, for a branch whose
  `branch.<name>.remote` is a URL or a whole path (on Windows also `C:/` and
  `\\server`) and for one `worktree_create` took from the ref
  of a pull or merge request. That branch gets `branch.<name>.goodboyOutside` in
  the git config and its worktree a mark in its own git folder, so a branch cut
  from it, a detached head and a rebase in the middle count too. The copy a fix
  agent works in and the folder of a check take the mark of their source
  (`carry_mark`). Changing the folder to a branch that is not outside takes the
  mark off the folder. A branch that
  follows a named remote of the repository does not. A request whose branch is on
  `origin` with the same commit opens as that branch and gets no mark
- **Outside code runs no git hook.** Every git command Goodboy runs there, and a
  CLI started there, gets `core.hooksPath=/dev/null`, `.husky` included
- **Held back, per CLI:** Claude gets `--setting-sources ""` and
  `--strict-mcp-config`; opencode gets `OPENCODE_DISABLE_PROJECT_CONFIG=1`
  and `OPENCODE_DISABLE_EXTERNAL_SKILLS=1`, which also leaves out the person's own
  skills from `~/.claude` and `~/.agents`; Codex gets `-c projects={"<folder>"={trust_level="untrusted"}}` for the working
  folder and each folder up to the top (`codex_trust_args`), which wins over the
  trust the person gave in Codex. Cursor gets no `--trust`, and a Full access
  Cursor turn does not start, because `--force` would load the config anyway
  (`ensure_config_withheld` in `providers/cli_probe.rs`, its error is the first
  line)
- **For code from outside these three are held back always**, also when nothing
  counted (`withholds_project_config`). So the `CLAUDE.md`, skills and agents of
  a request don't reach Claude, and its `AGENTS.md` doesn't reach Codex or
  OpenCode. Codex still lists the skills of `.agents/skills`, and has no switch
  for it
- **No switch:** Cursor, Copilot, Antigravity and Gemini can't run without the
  project's texts. With code from outside they still read its plain rules and
  skills, and don't start, or get no trust, when anything counted
- **Refused, when nothing holds it back.** No flag is proven to stop every
  version of opencode from loading `.opencode/`, Copilot from loading `.github/`,
  `.claude/`, `.agents/` or `.mcp.json`, or Antigravity and Gemini from loading
  `.gemini/`, `.agents/` or `.agent/`. Copilot also trusts each folder it gets
  with `--add-dir`, so those are checked too. While such a file is not
  trusted, a turn or a side job of that CLI in that folder does not start, and
  the error says to trust the config or pick another provider
  (`repo_trust/unheld_config.rs`). An agent you run counts by its command. A turn
  asks this before it starts any program in the folder, the Read only proof
  included
- **Claude side jobs** always get `--disable-slash-commands`, and the summarizer
  gets `--strict-mcp-config` on a trusted repository too
- **Agents the person added.** No switch is known for them. With code from outside
  they don't start when the branch holds anything that counts, or anything but
  plain text in the folders of `FOLDERS_OF_ADDED_AGENTS`. In the person's own
  repositories Goodboy doesn't ask about those folders, except `.grok`: what such
  an agent loads there is between the person and that agent, and the note of the
  turn says that the agent can load it anyway
- **The answer is where the question is.** Rules lists each project and, under the
  name of its folder, each folder of an open session whose content has no yes. A
  yes or a no covers the content that was shown, and the part of it that git
  would put in a new worktree (`decideRepoTrust`). When a new worktree would also
  start servers that the question didn't show, such as a `.mcp.json` inside
  `.goodboy`, the yes stays with the folder and the worktree asks. Any other
  content asks
- **The app's own folders are no project.** The folder of the query bridge, which
  Claude and Copilot get with `--add-dir`, is never judged, so a home folder kept
  in git changes nothing
- **It never changes the level.** Trust only decides whether the config loads.
  The permission mode, the allow rules and the confinement of a role are the same
  either way
- **Other folders of the turn.** Claude also reads the skills and agents of the
  folders it gets with `--add-dir`, whatever the trust of the working folder.
  When one of them holds back a skill or an agent (`held_elsewhere`), the turn
  gets `--disable-slash-commands`. When it is an agent, `Task`, `Agent` and
  `Workflow` are denied too, and skills go off with them, because a skill can
  name an agent
- **Git too.** While the config is not trusted, `proc::git::Git` turns off every
  program the local git config names, so a pinned ssh key of a trusted
  repository keeps working ([git.md](../architecture/git.md#launching-git)). A
  CLI started there gets the same through `GIT_CONFIG_COUNT`
- **The user sees it** in Workspace, Rules, Permissions, Trusted repositories, and as
  a note at the start of a turn whose config was held back, or whose skills are
  off because of another folder (`readTurnTrustNotes`). They name the folder and what
  was found in plain words (`repoTrustFoundOf`), such as a skill by its name

### Skills, commands and agents

Most of these only explain, and people edit them often, so those never ask. One
counts when it can act without the agent's own tool call: its head holds a key
outside a short list of harmless keys, its text holds a command mark, or its head
can't be read line by line (`repo_trust/head.rs`). Each kind of text has its own
keys: `tools` is harmless for an agent of Claude, where it only narrows, and not
for one of OpenCode. `hooks`, `mcpServers`, `permissionMode`, `memory` and
`allowed-tools` are in no list. A doubt counts.

A folder of a skill that holds a hidden entry, such as `.claude-plugin` or
`.mcp.json`, is a plugin. Then every file of it counts, its scripts included. A
text right in the `skills` folder makes no skill of that folder, so a folder
beside it is judged as a skill of its own, whatever its name.

For the folders below, the list comes from the git index and is read again when
the index changes, so a skill there that git doesn't track is not seen. A folder
without git, or without an index yet, is walked instead, five levels and 1,000 folders deep at most
(`repo_trust/folders_below.rs`). The scripts a skill calls don't enter the
digest.

`digest_before_skills` is the digest of what counted before this rule, so that an
update asks nothing twice. At the first launch `seedSkillTrust` gives the new
digest the answer the person had already given to the old one, a yes or a no, for
each project, for the folder git would cut from it, and for each folder of an
open session. It runs until every folder could be looked at, then never again.
Code from outside and a repository nobody answered for get no answer.

### A git config that runs programs

A folder that was copied, not cloned, brings its own `.git/config`, and git runs
what it names during a plain `git status`. `repo_trust/git_config.rs` reads that
file with `git config --file`, which starts nothing, and again only when its
size, time or inode changes. It also reads the config of each submodule kept in
`.git/modules`, `config.worktree`, and every file an `include` names, whatever
its condition. `repo_trust/git_program.rs` holds the list of keys.

Only those keys and their values enter the digest, so a new branch or remote
never asks again. These exact values do not ask, because a normal clone has them:

- `core.hooksPath` that ends in `.husky` or `.husky/_` inside the work tree
- the `filter.lfs` lines git lfs writes, with or without `--skip`
- a true or false `core.fsmonitor`, which is git's own daemon
- `user.signingKey`, `gpg.format` and `commit.gpgSign`, which name no program

Not covered: a script already in `.git/hooks` or in `.husky`, and the config of
a repository nested in the work tree with its own `.git` folder.

## Cursor CLI

Goodboy runs `cursor-agent` from `~/.local/bin/`, never `cursor` (the IDE).
`NO_OPEN_BROWSER` comes from `loginEnv` in the capability table.

## Codex CLI

```
codex exec --json --skip-git-repo-check --model <ID> --cd <DIR> -s <SANDBOX> -
```

- The trailing `-` reads the prompt from stdin ([Prompt on stdin](#prompt-on-stdin))
- Full access keeps `workspace-write`; Goodboy never passes
  `--dangerously-bypass-approvals-and-sandbox`
- With `workspace-write` Goodboy adds `-c sandbox_workspace_write.network_access=true`,
  except for an Auto child whose launch guard asks before dependencies
  (`launchGuard.isNetworkOff`, [the launch guard](../auto/launch-guard.md))
- `--skip-git-repo-check` is required, or codex refuses folders it does not trust
- On Windows every run gets `-c windows.sandbox=unelevated`: a restricted token
  of the same person. The elevated sandbox runs commands as another user, who
  may not reach our pipe or stay in our job, so no run uses it. The plain one
  can't open the pipe either ([query bridge](../query-bridge.md)). Codex's
  [Windows sandbox page](https://learn.chatgpt.com/docs/windows/windows-sandbox.md)
  says what the plain one gives up: it holds the network less tightly and can't
  forbid a read. So an Ask chat there runs `-s read-only` and not the read
  profile, and a company that allows only the elevated sandbox makes Codex refuse
- codex v0.130 writes `codex login status` to stderr without a TTY, and Tauri
  processes never have one. The check reads both streams through
  `ProbeOutput::primary_text()` in `apps/desktop/src-tauri/src/proc/probe.rs`

The Rust tests run a scripted fake codex
([Fake CLI binaries](../testing.md#fake-cli-binaries-for-the-rust-spawn-tests)).

## Antigravity CLI

```
agy -p <PROMPT> --model <MODEL> --mode <plan|accept-edits> --sandbox [--settings <JSON, Read only>]
```

- `agy` signs in with `agy login` and out with `agy logout` from 1.5.28 on
  (`GEMINI_LOGIN_MIN_VERSION`), and `agy login --status` answers by exit code: 0 signed
  in, 1 signed out. Any other answer, or an older `agy`, falls back to the session files
  in `~/.gemini/antigravity-cli/`: one of them means connected, an email in one names the
  account. An older `agy` with no session reads as too old and offers the update
- An API key goes through the credential layer as `GEMINI_API_KEY`
- Full access replaces `--mode` and `--sandbox` with `--dangerously-skip-permissions`
- No stable JSON output: each stdout line is one `assistant_text` delta
- No token usage in headless mode: the cost is estimated from the price per token

## Copilot CLI

Read from `copilot` 1.0.105 help and the recorded streams the fake CLI replays.

```
copilot -p <PROMPT> --model <MODEL> -C <DIR> --output-format=json --disable-client-telemetry
  --no-auto-update --disable-builtin-mcps --no-ask-user --allow-all-tools <MODE FLAGS>
  [--add-dir <ROOT>]... [--reasoning-effort <LEVEL>] [--resume=<SESSION>]
```

- `--allow-all-tools` is required headless, so every mode narrows it with
  `--deny-tool=` rules (the CLI documents that deny wins). Files stay inside `-C`
  and `--add-dir`: no turn passes `--allow-all-paths` or `--allow-all`
- `--disable-client-telemetry` and `--no-auto-update` are always set: telemetry is
  forbidden, and a turn must not replace the CLI under a run
- `--disable-builtin-mcps` turns off the default GitHub MCP server; user MCP
  servers stay on
- The prompt travels in argv on macOS and Linux. On Windows it goes on stdin with no
  `-p`: GitHub documents a piped prompt, and says one is ignored beside `-p`
- A side job runs the read-only flags. One without tools adds
  `--deny-tool=read`, `--deny-tool=url` and an empty `--available-tools=`, which
  leaves the model no tool to call. A name the CLI does not know there works
  too, but prints a notice into the answer
- The update is `copilot update`, or `npm install -g @github/copilot@latest` when the
  CLI came from npm, because that install only reports a newer version
- No chat shape: the read-only chat refuses Copilot, like Gemini

### Stream

`copilot/parser.ts` maps the JSON lines: `assistant.message_delta` to partial
text, `tool.execution_start` and `tool.execution_complete` to a tool call (with
`fileEdits` as file edits), `session.usage_checkpoint` to the token counts and
the last request's size, and `result` to the session id and the premium
requests. It drops the `assistant.message` that repeats the deltas. A denied
tool has `success: false`, and its `error.message` becomes its output. An unmapped event is dropped when `ephemeral`, else kept as
`unknown_payload`, so a new event type shows up.

Copilot resumes natively with `--resume=<session id>` from `result.sessionId`
(`shouldReplayHistoryAsText: false`, `planRestartResume`).

### Premium requests

After a resume `result.usage.premiumRequests` is the CLI session's total, kept as
`ProviderUsage.sessionPremiumRequests` and `sessionNanoAiu`. `copilotTurnUsage`
(`store/slices/turn/copilotTurnUsage/`) subtracts the previous total of the same
provider session, matched by the run's `provider_session_init`, so
`premiumRequests` and `nanoAiu` hold the turn's share. A new session after a reset
starts from zero.

- The turn footer shows premium requests in place of a cost. The dollar cost is
  always 0, `costCoverage` is `unpriced`, `getProviderModelPrice` is `null`
- `totalNanoAiu` is summed per run as `ProviderUsage.nanoAiu` and not shown,
  because its unit is undocumented

### Tokens in the environment

The CLI reads `COPILOT_GITHUB_TOKEN`, `GH_TOKEN`, then `GITHUB_TOKEN` before its
saved sign-in, and refuses classic `ghp_` tokens. `strip_tokens_copilot_refuses`
in `aux_spawn.rs` runs after the Git host tokens are set, for turns and side jobs.
It removes `GH_TOKEN` and `GITHUB_TOKEN` unless they start with `github_pat_`, and
`COPILOT_GITHUB_TOKEN` when it starts with `ghp_`. So a Copilot agent has no Git
host token unless the user's token is fine-grained.

Not yet confirmed by a real run: the error event shape (a failed turn shows the
exit code and stderr), whether the deny rules always hold, any context window but
Sonnet 5.5 (200k, the `context_token_limit` of the recorded run), and the
reasoning levels beyond low, medium and high.

## opencode runtime

opencode, OpenRouter and Moonshot share the `opencode` binary, each with its own
account.

- `opencode auth login` shows menus; `-p <provider>` and `-m <method>` skip them
- `opencode auth list` prints a boxed report ending in an `N credentials` row.
  Each row is `<name>` then the method in dim ANSI color, so the name ends at the
  first escape sequence. No rows means disconnected
- The `Environment` block is ignored on purpose: env credentials belong to
  Goodboy's credential layer
- Model ids name the provider, because opencode looks providers up on models.dev:
  `openrouter/anthropic/claude-sonnet-4.5`, `moonshotai/kimi-k3`. Both contain a
  `/`, so `opencodeModelArg` adds no `OPENCODE_ROUTING` prefix

### A provider you add

A provider the user adds (`custom`) shares the `opencode` binary. `custom_provider.rs` builds an opencode config for the model's provider and gives it to the process in `OPENCODE_CONFIG_CONTENT`, never in a file:

- the provider is `custom-<id>`, with the `@ai-sdk/openai-compatible` package, the base URL and the models the user kept. A price, when set, goes in as the model's `cost`
- `options.apiKey` is the text `{env:GOODBOY_CUSTOM_PROVIDER_KEY}`. The key itself is read from the keychain (`provider_credential.<id>`) and set as that variable on the one process, so it is in no argv, config or log
- turns (`turn.rs`) and side jobs (`summarize.rs`, through `runAuxOneShot`) both get it from `customRunOf`, one resolver, so no side job runs a custom model without its endpoint
- `custom_provider_probe` reads `{base URL}/models` with the key, follows no redirect, takes https or http on localhost only, and answers with the host and the status, never the key. When the address is the one of a preset with a `publicCatalog`, picked or typed by hand, the key goes to its `keyPath` only, and its `modelsPath` is read without the key
- without a `keyPath`, the probe asks the same address again with a fixed made-up key. Only a 401, a 403 or a 400 whose text names the API key sets `isKeyChecked` there; any other answer, or none, leaves the key unproved. It stops reading a list past 8 MB (`tooLarge`), returns at most 2,000 models and counts every distinct id in `total`. An entry is left out of both when its `type` is one of `NOT_FOR_TEXT` or its `modalities.output` has no `text`, whatever the service; an entry that says neither is kept, and so is one of type `image` or `video` whose output has `text`. `withoutDirectionMarks` cleans the names a person sees, never the id sent to the service
- headless `opencode run` (1.19) with a tool call that needs an ask prints `permission requested: ...; auto-rejecting` and returns the tool error "The user rejected permission": it neither hangs nor routes to the app

## An agent you run

A provider id that is not built in reads as a generic agent (`acp`, `providerIdOf`). An agent you add speaks the Agent Client Protocol over stdio and runs through `src-tauri/src/acp.rs`:

- Grok Build, Droid, Kimi Code, Qwen Code, Kiro, Mistral Vibe, Junie, Cline, Goose and Devin are presets, not providers: `ACP_PRESETS` in `packages/core/src/providers/acp/acpPresets.ts` holds each command and its arguments (Junie: `junie --acp true`, from its ACP guide), the install line and the sign in step when its docs give one, and the `sourceUrl` of the page that publishes the launch command. A preset needs a published source; Amp is not added because no source states its launch command, and Gemini stays its own provider. The Providers page prefills the form from it, and `acpProbeMessage` names the install or the sign in when the probe says not found or auth required. The row it saves is an ordinary `acp_agents` row
- the command and arguments come from `acp_agents` through `acpRunOf`, one resolver for the turn; the pseudo binary is `goodboy-acp`
- the handshake is `initialize`, `session/new`, `session/set_mode`, `session/prompt`. Goodboy offers no file or terminal capability, so any other request from the agent gets "method not found"
- the safest mode is chosen from the modes the agent offers: read-only first, then one that asks, then edit. The mode ids it knows are in `acp/permission.rs`: `approve` (Goose) and `act` (Cline, next to `plan`) count as modes that ask. An agent that offers modes but none of them asks is refused at add time (`acp_agent_probe`)
- below full access the prompt is sent only after the agent answered `session/set_mode`. When it refuses, or says nothing for 20 seconds (`MODE_WAIT`), the turn goes on only if the mode the agent is already on holds the level; if not, it ends before the prompt. A read-only turn always ends there. A mode the agent takes after those 20 seconds (`mode_overdue`) holds the rest of the turn, with no second prompt
- a turn stops when a tool that changes something runs with no ask before it. In `approve` and `act`, which ask for every tool, it also stops for a tool whose kind is `other`, missing or unknown (`is_unknown_kind_held`): Goose gives every tool the kind `other`
- an ask (`session/request_permission`) is answered by today's permission mode: `plan` refuses every ask, `default` and `dontAsk` allow only the tools you allowed once, `acceptEdits` also allows edits, `bypassPermissions` allows all. A refusal is reported as a `permission_denials` entry, so **Allow once** works as it does for Claude
- the output is normalized into Claude stream-json lines, so `parseProviderLine` reads it with the Claude parser
- history is replayed as text, the system prompt is not sent, and a side job or a confined role (auto child, read-only answer) refuses the provider

## Prompt on stdin

Any local user can read a command line with `ps`, so a prompt that holds a pasted
key must not travel in argv. `prompt_on_stdin` in `providers/cli_args.rs` names
the CLIs that read stdin, and `turn_stdin`, `side_job_stdin` and `feed_stdin` hand
it over for turns, the planner and the summarizer.

| CLI             | macOS and Linux                     | Windows                   |
| --------------- | ----------------------------------- | ------------------------- |
| Claude          | `-p` with no value, prompt on stdin | the same                  |
| Codex           | trailing `-`, prompt on stdin       | the same                  |
| Copilot         | `-p <prompt>`                       | on stdin, without `-p`    |
| opencode family | `-- <prompt>`                       | on stdin, without `--`    |
| Cursor          | `-p <prompt>`                       | argv, stdin not confirmed |
| Antigravity     | `-p <prompt>`                       | argv, stdin not confirmed |

- A CLI moves to stdin only after its own pages, its source or a real run confirm it
- Chat and ask turns in `chat.rs` keep the prompt in argv (`turn_args_with_prompt`),
  because their hardening reads it at the end of the list. A `--system-prompt` or
  `--append-system-prompt` stays in argv too
- Windows ends a command line at 32,767 characters, so `providers/handover.rs`
  changes the line there, last of all, for turns, chats and side jobs. It moves
  the prompt to stdin, chats included, and writes Claude's `--append-system-prompt`
  to a file for `--append-system-prompt-file`; the file goes when the run ends, and
  `sweep_stale_turn_dirs` takes one a crash left.
  On macOS and Linux it returns the line it got. Antigravity reads stdin only as
  a stream of JSON events, which changes its output too, so it stays in argv
- A line that is still too long never starts a program: `path_env/line_length.rs`
  measures it as Windows will (8,191 characters for a batch file) and the turn
  says how much text fits
- `monitor/mask.rs` masks what stays in argv: the text after `-p`, `--prompt`, the
  system prompt flags and a bare `--`, plus `--token`, `--password`, `--secret`,
  `--api-key`, bearer values and web address credentials (`util/redact.rs`)
- The fake claude and codex record stdin in `fake-cli-stdin.txt`, and the fake
  CLI tests check that argv holds no prompt

## A side job without tools

The summarizer (`run_summarize`: titles, folds, voice rounds) reads text other
people wrote, so its CLI gets no working tool:

| CLI             | How                                                                                                                         |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Claude          | `--tools ""`, plus `--strict-mcp-config` whether the repository is trusted or not                                           |
| Copilot         | an empty `--available-tools=` next to its deny rules                                                                        |
| opencode family | `OPENCODE_CONFIG_CONTENT` with `{"*": {"**": "deny"}}` as the permission of the `plan` and `build` agents                   |
| Cursor          | `CURSOR_CONFIG_DIR` set to the `cursor-no-tools` folder: no allow rule, and a deny for reads, commands, web fetches and MCP |

- Codex starts without the connectors of the person: `codex_connectors.rs` adds
  `-c mcp_servers.<name>.enabled=false` for each enabled one, plus
  `-c features.apps=false -c features.plugins=false`. A connector that wants a
  sign-in costs about a second at each start and prints an error on stderr. The
  names come from `codex mcp list --json` (`codex_mcp.rs`), read off to the side
  and kept 10 minutes, so the first job of a launch still starts them. A name
  that is gone makes Codex refuse its config: the job runs once more without
  the settings, and the names are read again 10 minutes later
- `codex exec --ignore-user-config` is not used: it drops the whole config
  of the person, a custom endpoint too. `-c mcp_servers={}` changes nothing, since
  Codex merges the table
- `tools_off_env` (`apps/desktop/src-tauri/src/tools_off.rs`) builds the last two and
  keeps the endpoint a custom provider puts in the same opencode variable
- The opencode rule sits on the agent because a rule there beats
  the user's own agent rules, and one set by environment does not. Its pattern is `**`, not
  `*`: with `*` the CLI drops the tool list from the request, and opencode's free
  models refuse a request without one
- `--agent plan` alone does not stop a tool: opencode's plan agent runs shell
  commands
- Cursor's rules are written but no live run has confirmed them, and they have
  no rule for its web search. Codex keeps `-s read-only` and Antigravity its
  plan mode and sandbox: both can still read files

## API keys

- `PROVIDER_API_KEY_ENV` (`packages/core/src/providers/provider-api-key-env.ts`)
  maps each provider to `ANTHROPIC_API_KEY`, `CURSOR_API_KEY`, `OPENAI_API_KEY`,
  `GEMINI_API_KEY`, `OPENROUTER_API_KEY` or `MOONSHOT_API_KEY`
- `probe_for` in `apps/desktop/src-tauri/src/provider_credentials.rs` tests a key
  before it is saved: Moonshot against `https://api.moonshot.ai/v1/models`,
  OpenRouter against `https://openrouter.ai/api/v1/auth/key`
- Secrets live in the OS keyring under `provider_credential.<id>` (`secrets.rs`)
- When a turn starts, `turn.rs` sets the workspace's chosen key as that env var
