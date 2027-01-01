# Docs map

> **Read this when** you don't know which page to open. Find your task in the first
> list, open that page, and stop there. **Not for** a folder you already have, see
> [owners.md](owners.md), nor the rules for code, see [AGENTS.md](../AGENTS.md).

Every page says in its first lines when you need it. Each fact has one page, and the
others link to it. When a page and the code disagree about what the app does today,
the code is right: fix the page in the same commit.

## What are you doing

- Adding a setting: [recipes/add-a-setting.md](recipes/add-a-setting.md)
- Adding a page, a studio or a drawer: [recipes/drawer-studio-page.md](recipes/drawer-studio-page.md)
- Adding a component of the design system: [recipes/ui-primitive.md](recipes/ui-primitive.md)
- Adding a store action or a slice: [recipes/store-slice-action.md](recipes/store-slice-action.md)
- Adding a hook or a helper two features share: [recipes/shared-hook.md](recipes/shared-hook.md)
- Adding a command in Rust: [recipes/tauri-command.md](recipes/tauri-command.md)
- Changing a table or a column: [recipes/migration.md](recipes/migration.md)
- Adding a provider: [recipes/add-a-provider.md](recipes/add-a-provider.md)
- Reading a new fact from GitHub, GitLab or Bitbucket: [recipes/host-adapter.md](recipes/host-adapter.md)
- Adding a scene for a picture or a mount test: [recipes/mock-scene.md](recipes/mock-scene.md)
- Adding a page to the site: [recipes/website-page.md](recipes/website-page.md)
- Adding, renaming or removing a feature in the guides: [recipes/feature-doc.md](recipes/feature-doc.md)
- Reviewing a change, yours too: [REVIEW.md](../REVIEW.md)
- Reading a red check: [CONVENTIONS.md](../CONVENTIONS.md#ci-pipeline), [ratchets.md](ratchets.md) for a count that grew
- Fixing a test that fails only sometimes: [testing.md](testing.md#tests-do-not-depend-on-the-hour) for the clock, [testing.md](testing.md#no-stopwatch-in-the-gate) for a time limit, [traps/toolchain.md](traps/toolchain.md) for the tools
- Fixing a path, a command or a folder on Windows: [traps/git.md](traps/git.md#on-windows), [concepts/permissions/windows.md](concepts/permissions/windows.md) for a rule, [ci/windows.md](ci/windows.md) for the build
- About to fix something that looks wrong: [traps.md](traps.md) first
- Sending a first pull request: [CONTRIBUTING.md](../CONTRIBUTING.md)

## How the app works

- [concepts.md](concepts.md): what a workspace, a session, an agent or an artifact is, and which states it has
- [auto.md](auto.md): the Lead: how it starts, decides, hands work to agents, asks and stops
- [turns.md](turns.md): from a sent message to its result: route, start of the CLI, stream, failure, restart
- [workflows.md](workflows.md): saved workflows, their rules and the studio
- [providers.md](providers.md): connect a provider, its models, limits, permissions and CLI flags
- [query-bridge.md](query-bridge.md): what an agent can read or do in connected tools
- [hosts.md](hosts.md): what differs between GitHub, GitLab and Bitbucket
- [mounts.md](mounts.md): where a session writes on disk: worktrees, branches, plain folders, recovery
- [browser.md](browser.md): pages inside a window, and the tab lent to an agent
- [companion.md](companion.md): pairing a phone and what it may ask
- [search.md](search.md): what search finds and how the index stays current
- [architecture.md](architecture.md): boot, processes, git reads, tables, files on disk, and the code behind the Board, a start, the Workspace page, calls, Fido and Team
- [security.md](security.md): the code that keeps each promise of SECURITY.md: requests, window commands, what a web page can reach, bug reports
- [event-bus.md](event-bus.md): the events between parts of a window and between windows

Straight to a subject that has its own folder:

- [auto/chat.md](auto/chat.md): what the chat of a Lead draws: cards, rows, the plan, the message box
- [auto/permissions.md](auto/permissions.md): what a level lets a Lead do without asking, and how a Lead waits for an answer
- [auto/roles.md](auto/roles.md): what each job of the Lead may run
- [concepts/permissions.md](concepts/permissions.md): a tool call of any agent: the rules, the card, what Allow does
- [architecture/git.md](architecture/git.md): how Rust runs git, a diff, a publish, a folder that is deleted
- [architecture/board.md](architecture/board.md): the Board, Home, and what counts as needs you
- [architecture/voice-commands.md](architecture/voice-commands.md): Fido: commands, plans, dictation, reading aloud
- [architecture/meeting-recorder.md](architecture/meeting-recorder.md): calls, recording, transcript, speakers
- [features/mail.md](features/mail.md#under-the-hood): Mail: how mail is read, sorted, answered and connected
- [architecture/team-reader.md](architecture/team-reader.md): Team: reading Slack; [team-rows.md](architecture/team-rows.md) for who waits, [team-threads.md](architecture/team-threads.md) for drafts and tasks
- [architecture/calendar-sources.md](architecture/calendar-sources.md): Calendar: where events come from
- [navigation/undo-and-toasts.md](navigation/undo-and-toasts.md): Undo and the toast that offers it
- [navigation/shell.md](navigation/shell.md): the top bar, the sidebar, the menu bar, the call chip

## What a person sees

- [DESIGN.md](../DESIGN.md): is this screen right: intent, one frame for every page, actions
- [navigation.md](navigation.md): which page, tool, panel, shortcut or back button exists and where it sits
- [packages/ui/DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md): the values: color, type, space, motion, and the page of each family
- [styling.md](styling.md): the classes: spacing, scroll, layers, the frame map
- [iconography.md](iconography.md): which glyph a concept has
- [model-picker.md](model-picker.md): how a person picks a model
- [tone-of-voice.md](tone-of-voice.md): the words inside the app
- [privacy/meetings-copy.md](privacy/meetings-copy.md): the words around a call that is transcribed
- [brand.md](brand.md): the mark, the app icon, social pictures

## Writing code

- [file-system.md](file-system.md): where a file goes, and the helpers that exist already
- [typescript/components.md](typescript/components.md): exports, props, parameters
- [typescript/control-flow.md](typescript/control-flow.md): guards, conditions, comparisons
- [typescript/data.md](typescript/data.md): types, unions, text you don't control
- [typescript/readability.md](typescript/readability.md): names, and why there are no comments
- [typescript/selectors.md](typescript/selectors.md): reading the store without extra renders
- [typescript/state-writes.md](typescript/state-writes.md): writes, late answers, undo and retry
- [rust.md](rust.md): errors, processes, the clock, `unsafe`, structs that cross to the page
- [testing.md](testing.md): what to test and how
- [ratchets.md](ratchets.md): the counts that only fall
- [dependencies.md](dependencies.md): adding or upgrading a library

Each package has its own rules: [desktop](../apps/desktop/CONVENTIONS.md),
[core](../packages/core/CONVENTIONS.md), [db](../packages/db/CONVENTIONS.md),
[types](../packages/types/CONVENTIONS.md), [ui](../packages/ui/CONVENTIONS.md), and the [site](../website/README.md).

## Decisions that still bind

- [001](adr/001-workspace-project-rename.md): an old name in the schema, like `workspaces` or composite
- [002](adr/002-boot-path-leaves-the-ui-thread.md): a command that boot reaches
- [003](adr/003-provider-detection-leaves-the-boot-path.md): what `unknown` means for a provider
- [004](adr/004-git-reads-fail-closed.md): showing git status, or a command that changes a tree

## Releases, docs and pictures

- [versioning.md](versioning.md): patch or minor, and going back a version
- [changelog.md](changelog.md): writing a section, and what a visible change moves
- [release.md](release.md): signing, the updater, Homebrew
- [ci/macos.md](ci/macos.md): Rust only a Mac compiles, and the release candidate
- [ci/windows.md](ci/windows.md): Rust that may differ on Windows, and its installer
- [writing.md](writing.md): docs, commits, pull requests and the site
- [mock-screenshots.md](mock-screenshots.md): pictures of the app, and the public demo
- [SECURITY.md](../SECURITY.md): what leaves the computer, and how to report a problem
- [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md): code and models that are not ours

## Using Goodboy

- [first-session.md](first-session.md): from install to a merged pull request
- Short paths: [fix a failing check](walkthroughs/fix-a-failing-check.md),
  [comment on a plan](walkthroughs/comment-on-a-plan.md),
  [review with comments](walkthroughs/review-with-comments.md)
- [FEATURES.md](../FEATURES.md): every feature, with its guide
