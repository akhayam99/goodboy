# Workspace chat turns

> **Read this when** you change how Chat asks a provider: the read-only CLI shape,
> the images it sends, its channel, storage, default model, activity marks or
> Start work from chat. **Not for** the queue of Chat, the text kept in its box
> and the files added there ([architecture/agents.md](../architecture/agents.md)),
> or the session Ask that reuses this pipeline ([session-ask.md](session-ask.md)).

A workspace chat asks the provider a question without a session, an agent or a
worktree. `apps/desktop/src/store/slices/chats/` drives it,
`apps/desktop/src/features/conversation/streamChatTurn.ts` reads the stream,
and `apps/desktop/src-tauri/src/chat.rs` spawns the CLI.

## Always read-only, Claude, Codex or Cursor only

`chat_turn` reuses the session turn's argument builder but pins the read-only
shape. The frontend sends only the chat id, provider, model, effort and text.
Unknown fields are refused, model and effort must match `[A-Za-z0-9._:-]` with
no leading dash, the provider must match the chat row, and Rust resolves the
binary from the provider's own CLI name. A check on the final argument list
refuses any write flag before the prompt and any missing read-only flag.

### Claude

- `--restricted`: file tools confined to the chat folders, no user, project or
  local settings.
- `--setting-sources ""`, `--settings {"disableAllHooks":true}`, and
  `--strict-mcp-config` with an empty `--mcp-config`.
- Plan mode, only Read, Grep and Glob, no session persistence.
- A deny list for secrets such as `~/.ssh`, `~/.aws`, `~/.config`,
  `~/.goodboy`, `~/.claude`, `~/.codex`, keychains and `.env` files.
- The question goes after `--`, so a question that looks like a flag stays
  text.

### Codex

Codex runs with `--ignore-user-config`, `--ignore-rules`, `--ephemeral` and
`-c mcp_servers={}`. Rust picks the sandbox from the `codex --version` that
`cli_probe::version_cached` keeps per file.

**0.160.0 and newer** get a permission profile and no `-s` flag:
`-c default_permissions="goodboy-ask"` and one inline table
`-c permissions.goodboy-ask.filesystem={":minimal"="read","<root>"="read",...}`
that lists every read root (Chat: the workspace projects and the staged image
folder; Ask: the session worktrees and the staged session files). Codex reads
only those roots, writes nothing and has no network.

- `-s read-only` would override the profile and open the whole disk, so the
  argument check refuses any `-s` next to the profile and any `"write"` grant.
- The table must be one value: a dotted key per path keeps the quotes and
  fails with "must be absolute".
- Paths are canonical (symlinks resolved) and quoted as TOML strings.
- `":minimal"` is required or the shell cannot start. It also allows the
  system temp folders, so temp is never private.

**Older or unknown versions** get `-s read-only`. This is a known limit: Codex
can read any file your user can read, though writes and network stay blocked.
Upgrade Codex, or pick Claude, for a chat that must not look outside its
folders.

### Cursor

Cursor runs `cursor-agent -p --output-format stream-json --workspace <first
project> --model <slug> --mode ask --sandbox enabled`, then one `--add-dir`
per further project and per image root, then `--` and the question. `--mode
ask` is read-only with no shell. `--stream-partial-output` and `--trust` are
added by the shared helpers before the `--`, and `--trust` only when the CLI
lists it and the project config is trusted. The argument check refuses
`--force`, `-f`, `--yolo`, `--approve-mcps`, `--allow-all` and any second
mode or sandbox flag, and runs again after the helpers add theirs.

- The run uses `CURSOR_CONFIG_DIR` set to the `cursor-chat` folder under the
  Goodboy cache folder, apart from the session run folders. Its
  `cli-config.json` is built from nothing, never copied from the user's:
  `approvalMode: allowlist`, an empty allow list and deny rules for `Shell(*)`,
  `Write(**)`, `WebFetch(*)`, `Mcp(*:*)`, the user's secret folders (`.ssh`,
  `.aws`, `.gnupg`, `.config`, `.goodboy`, `.claude`, `.codex`, `.cursor`,
  `.kube`, `.docker`, the keychains), `.netrc`, `.npmrc`, `.env` files, `.pem`
  files and `id_rsa*`. A deny beats an allow in Cursor. The rules are written
  before every turn and a file that cannot be written refuses the turn with
  `cursor_rules_unwritable`.
- A model that needs Max Mode runs with `maxMode: true` in a second folder,
  `cursor-chat-max`, with the same rules, so two chats never share one file with
  two modes. A chat stores a model key and an effort only, so its picker hides
  Fast and Thinking (`isModeRowHidden`).
- The CLI rewrites that file with its own defaults (an identity block among
  them) and keeps our `permissions`, so the folder is rewritten each turn.
  Sign-in is not stored there.
- A project with its own `.cursor/cli.json` `permissions`, with hooks
  (`.cursor/hooks.json` with entries) or with agent config that
  `repo_trust::loads_config` withholds trust from is left out of the question:
  the CLI would merge its rules over ours. `without_blocked_projects` (Chat) and
  `without_blocked_worktrees` (Ask) drop the folder and name it in the prompt,
  so the answer can say it was left out. A chat with no folder left is refused
  with `cursor_project_rules`, `cursor_project_hooks` or
  `cursor_config_untrusted`. `chatStartError` turns each code into a sentence.
  An Ask with no worktree left still reads the staged session files.
- A prompt starting with a dash stays text: the question follows `--`, and
  `needs_workspace_trust` stops reading flags at it.
- Cursor chat effort is part of the model slug (`resolveChatModel` maps the key
  and effort to the slug), so no effort flag is sent.

What Cursor can still read: allow rules do not confine reads in Cursor, and a
deny of the whole disk would beat the project allow too. A Cursor chat can
read any file your user can read outside the denied folders and patterns.
Writes, shell, MCP and network fetches stay refused. Pick Claude or Codex 0.160.0
or newer for a chat that must not look outside its folders.

### Which provider is confined

`is_confined` in `chat.rs` says it: Claude always, Codex when it gets the
permission profile, nobody else. It reads the same `CodexSandbox` that shapes
the turn. `confinedRoutingOf` gives the person's order to the command
`chat_confined_provider`, which stops at the first one that holds, so Codex is
not asked for its version when Claude comes before it. A read that starts with
no press runs only on that one (`threadAnswerOf`), and waits for a press when
there is none.

Minutes can pass between that answer and the start, and Codex can be replaced
meanwhile. So `readCodeNeed` puts `isConfinedOnly` on the turn, and
`prepare_chat_turn` refuses it with `not_confined` when nothing holds it anymore.
The outcome says `isUnconfined`: the code counts as not read, no cost is added
and the check waits for its press.

### Other providers

Gemini, Copilot, opencode, OpenRouter and Moonshot are refused with
"Chat needs a provider that can run read-only: Claude, Codex or Cursor". An agent you
added (provider `acp`) is refused too: the agent runs its own tools and asks
for a permission only when it chooses to, so no flag Goodboy can check holds
it to read-only. The picker names each added agent with that reason
(`ACP_CHAT_REFUSAL`), and `chat.rs` refuses `acp` with `not_read_only`. The column `chats.provider` has no list of providers,
so a row written with another provider id is kept and reads as a generic agent
(`providerIdOf`); `CHAT_PROVIDER_IDS` in `@goodboy/types` is the list of
providers a chat may run on, and lists `anthropic`, `codex` and `cursor`.

## Where it reads

Rust reads the chat's connected projects from the database by chat id. The CLI
runs in the first project (oldest first), and the others are extra read roots
for Claude, for Codex 0.160.0 and newer and for Cursor (`--add-dir`). It never widens to a shared parent
folder, and never uses `/`, the home folder or a parent of it.

## Images

The composer takes up to 10 PNG, JPEG, GIF or WebP images per message, at most
10 MB each.

1. Before the message is saved, `chat_attachment_write` stores each one
   read-only in the app's `chat-attachments/<chat id>/` folder. The message and
   its `chat_message_attachments` rows go in one transaction. A failed write
   sends nothing and puts the text and images back in the box.
2. The frontend then sends only `images: true` and the message id, never a
   path. Rust hard links (or copies) the chat's images into a fresh root,
   `goodboy-chat/<run id>/` in the system temp folder: folder `0500`, files
   `0400`, the `goodboy-chat` folder `0700`.
3. Rust removes the root when the turn ends or staging fails. A root a crash
   left behind is swept at startup (`proc::reap::sweep_stale_turn_dirs`, six
   hours old).

Per provider:

- Claude gets the root as one more `--add-dir`, never as the working folder
  and never when it sits inside a project. The prompt ends with the image
  paths, the new message's marked "(this message)". `~/.goodboy` stays denied,
  so the agent never reads the store itself.
- Codex gets the new message's images with `--image`.
- Cursor gets the root as one more `--add-dir`, and the prompt ends with the
  image paths like Claude's.
- Earlier messages name their images in the history text.

Cleanup and display:

- Deleting a chat removes its folder (`chat_attachments_remove`).
- A bulk drop of chats (a deleted or merged workspace, a wiped database, a
  hygiene pass) leaves folders with no `chats` row. `chat_attachments_prune`
  removes those after a merge, after a wipe and at every boot.
- The thread loads each image through `chat_attachment_read` as an object URL
  freed on unmount, and a user message is memoized, so a streaming answer
  redraws only itself.
- `chat.images` set to `false` is the kill switch: no paperclip, no paste, no
  image root on any turn.

## Its own channel

Output streams as `chat_event` with the chat id, never as `turn_event`, so no
session sees it. There is no reload backlog: a reply still streaming when the
window closes is marked stopped at the next load, and a load whose pass fails
leaves it to the next one.

A reply is done only when the stream reports no failure and the CLI exits with 0.
Anything else keeps the partial text and marks the reply failed, with the
error under it.

## What it carries

Each turn sends the workspace system prompt and the last turns of the chat as
text: Goodboy owns the conversation, not the CLI. The files a read tool opened
are kept on the reply for the "Read N files" trace. Codex reads through shell
commands, so its trace takes the file arguments of common read commands
(`chatReadPath.ts`). Cursor's read tool calls arrive as `tool_call` lines
(`cursorReadEvents.ts`). Cursor flushes the whole message before a tool call
as a line with a call id, and the shared parser drops it, so a reply shows its
text once.

## Storage

The tables are `chats`, `chat_messages`, `chat_session_links` and
`chat_message_attachments`.

- A chat stores its model as a catalog key and, once the user sets one, an
  `effort` that overrides the effort the key implies.
- Every assistant message records the `provider`, `model` and `effort` that
  produced it.
- `ChatSummary.modelsUsed` (distinct pairs, oldest first) and
  `ChatSummary.messageCount` come from one grouped read in `listChats`, so the
  list costs a single scan.
- `chat_session_links` saves each Start work from chat or Add to a session
  (`new` or `add`, the chat, the session, the message).
- Deleting a chat deletes its messages and links, never its sessions. Deleting
  a session deletes its links.
- Idle is derived: seven days without activity moves a chat to the idle group.
  Only the user archives it.

## Default model for new chats

Without a saved default, a new chat starts on the newest Sonnet when Claude is
connected, else on the Codex turn default, a GPT Sol, when Codex is, else on
Cursor Auto (`defaultChatModel`, through `latestInGroup`), never above the mid
cost tier. A provider at its limit (`providersAtLimit`) is skipped, and when
every one is at limit the first connected wins. A connected workspace default
provider that can run a chat wins unless it is at limit; an OpenCode default
never reaches a chat. A saved default is kept even at limit. Start work from
chat never drafts on Cursor (`canDraftWorkBrief`): a Cursor chat drafts on
Claude or Codex.

A saved default (provider, model, effort) lives per workspace in `settings`
under `chat.default_model.<workspaceId>` (JSON; an empty string means
cleared). It is set from Providers, Models, Chat, or with Make default in the
chat model picker. Picking Claude in Providers, Models, Chat proposes the same
model.

- `defaultChatRouting` applies it to the draft in `ChatRoom`; `askInChat`
  applies it to Ask in Chat.
- A value that fails `parseChatDefaultModel`, or whose provider is not
  connected, falls back to the automatic model.
- An existing chat keeps the model stored on its row.
- The first send of a new chat awaits the saved default
  (`useChatDefaultModel` `read`), so a cold cache never starts it on the
  automatic model. A failed read is reported and falls back.

## Activity marks

`chatStreams` says which chats are answering, and `useChatActivity` turns it
into the top bar mark: "1 chat running" while any reply streams, else "New
reply" while any chat is unread. Each chat row leads with a `StateNode`
(`chatNodeOf`), which gives its slot to the selection checkbox on hover, focus
and while any chat is selected (`isCheckboxSlot`). Space on a focused row
toggles it (Shift extends the range).

A chat becomes unread when its reply ends, done or failed, while the studio is
not showing it; a reply the user stopped never does. Opening or archiving it
clears the mark. `unreadChatIds` is saved in `localStorage` (`chat-unread:v1`),
so it survives a reload without a migration.

## Start work from chat

The button under a finished answer drafts a brief (title, goal, what we know,
files, projects) with one `summarize_session` call through `runAuxOneShot`,
with no tools and no working folder (`summarizeChatForWork.ts`).

- **Drafted by** is a `RoutingPicker` pill limited to chat providers, with no
  effort (`isEffortHidden`). It defaults to the chat's model and is remembered
  per workspace in `chat.workDrafter.<workspaceId>` (`workDrafter.ts`).
  Changing it drafts again and drops hand edits.
- The model must answer one JSON object. Anything else, a failure or 45
  seconds without an answer falls back to a brief from the last answer
  (`draftWorkBrief`).

**Start** creates the session with the title, the goal (the brief
goal, then "What we know" and "Files" as short lists) and the picked projects,
with no first agent and no kickoff. It records a `new` link and opens **Start a
run** on the session's Runs with the brief as its text (`openStartRun`),
routed like any ask; there is no Runs on choice. The panel starts on the
keyboard with cmd or ctrl plus Enter.

**Add to a session** sends no turn: it records an `add` link and opens the same
field in that session with the title and brief.

The Project field (`ProjectPicker`) is a searchable multiple `Listbox` with
removable chips and a "No folder" state, and hides in "Add to a session" mode.
It starts with the projects the answer named files in, or none; the first pick is `createSession`'s `projectId`, the others
`additionalProjectIds`. The Session field (`SessionField.tsx`) lists Active,
then Recent sessions.

## Tests and scenes

- The Rust tests in `chat.rs` pin the read-only argument shapes.
- `ChatThread.redraw.test.tsx` (50 images) proves a streaming answer redraws
  only itself.
- `VITE_GOODBOY_MOCK=1` runs the slice on an in-memory backend with Harborline
  chats and a fake responder; `?scene=chat-room` takes
  `work=drawer|project|add|session`, `chat=<key>` (`retry` drafts two projects)
  and `activity=running|unread|mixed`, and `r4-chatlist-*` scenes show the row nodes.
