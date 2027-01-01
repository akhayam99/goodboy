# File system layout

> **Read this when** you create, move or split a file or a folder under
> `apps/desktop/src/`: a component, a hook, a store slice, a shared helper, or
> code that could live in `packages/ui`. **Not for** the helper you are about to
> write, which may exist ([shared-helpers.md](file-system/shared-helpers.md)),
> nor the files the app writes under `~/.goodboy`
> ([architecture.md](architecture.md)).

## Reuse boundary

Reusable UI that only draws things and knows nothing about the product belongs
in `packages/ui`. Code shared across features that knows the desktop app (its
domains, state, routing or runtime) stays in `apps/desktop/src/shared/`. How
many places use the code does not change this boundary.

`PaneShell`, `FacetRail`, `StarToggle` and `DogMascot` are in `packages/ui`: they
import no store, no feature and no Tauri API, and `DogMascot` carries its own
mask image in `packages/ui/src/assets/`. The work tree shows the split. `WorkNode` in `packages/ui/src/components/WorkTree/`
only draws a node from a state, a mark, a label and an optional progress.
What a row is doing (`RowState`), how long it has worked and usually takes
(`workTime`), the rail geometry and the row rhythm know agents and runs, so
they live in `apps/desktop/src/features/workTreeModel/`, which the activity
feed, the workflow run tree and the project rows all read. The folder is not
called `features/workTree`: `features/worktree` (git worktrees) already exists,
and the macOS file system folds case, so the two would share one folder on
disk and split in two on Linux.

## Top-level (`apps/desktop/src/`)

- `app/`: shell components only.
- `features/`: one directory per product domain.
- `shared/`: desktop code used across features that no single domain owns.
- `store/`: the Zustand store and its slice packages.
- `assets/`: app-level images.
- `__tests__/`: integration and regression suites that span features.
- `test/`: what tests and mock scenes share: `storyHarness/` (`store/storyHarness.ts` re-exports it), the mocks of the Tauri boundary, the in-memory chat and ask backends. No product file imports it: `__tests__/regressions/production-graph-has-no-mock-code.test.ts` walks the static imports from `main.tsx` and fails when any reach `test/` or `app/components/MockScene/`.

`App.tsx`, `main.tsx` and `styles.css` sit at the root.

Nothing else goes at the `src/` root. No `src/types/`, no `src/constants/`, no `src/models/`, no new root folder. Each of these turns into a magnet for loose global state. Domain code lives in its feature. Code shared across features has to earn its place in `shared/`.

## Feature modules (`features/<domain>/`)

A feature is self-contained:

- `<domain>.ts`: core domain logic (types, constants, pure functions). No React, no Zustand imports.
- `utils/`: private to the feature. Move it to `shared/utils/` only once a second feature needs it.
- `components/<Name>/`: see Components below.
- Assets (JSON, SVG) live next to the feature that owns them, never in `public/` or a global `src/data/`.
- `hooks/<useFoo>/`: the feature's hooks, each a folder. A `use*` folder at the feature root or in a plain folder is an old shape; `hook-folders-under-hooks.baseline.json` counts them and only falls. A hook tied to one component stays in that component's folder.
- Sub-areas: a feature that holds several concerns groups each in a folder named for the concept, such as `features/session/{ask,central,timeline,trail,resolve,startRun,panes,context}`. A sub-area follows the same rules inside (modules, `components/`, `hooks/`) and is not a feature: other features import it under the cross-feature rules of its parent.
- `testing/`: a folder of test builders and fixtures for the code beside it (`features/workspace/testing/`, `store/slices/mount-request/testing/`). Only tests, mock scenes and `storyHarness` import it; product code never does. It is not counted as product by the scans.

### One conversation under Ask and Chat

`features/conversation/` holds what a session's **Ask** (`features/session/ask/`) and the workspace **Chat** (`features/workspace-chat/`) both stand on, so neither feature imports the other. It is owned by [features/agents.md](features/agents.md). It keeps:

- the turn plumbing, from the provider stream to an outcome (`streamChatTurn`), and the model choice;
- the reply kernel the two send flows share: a reply settles as done, failed or stopped (`settleChatReply`), and a settled reply drops late text;
- the backend contract both backends extend (`ConversationBackend`: insert, finish, cancel).

Ask and Chat keep their scope, their prompts, their stores (`askMessages`, `chatMessages`) and their threads. Each send flow still lives in its slice (`sendAskQuestion`, `sendChatMessage`); the failure modes both must honour are one table of tests, `sendAskQuestion.failures.test.ts` and `sendChatMessage.failures.test.ts`, rows F1 to F8.

### Boundaries between layers

- **No public entry per feature.** A feature has no `index.ts` barrel: the "no barrel" rule in [AGENTS.md](../AGENTS.md) holds. Callers import the defining file.
- **A feature never imports another feature's `components/` or `hooks/`.** Anything under `features/<other>/` whose path has a `components` or `hooks` segment counts, so `features/integrations/github/components/...` counts as well. Code two features need moves to `shared/`, or to a flat module of the feature that owns it. The count is a ratchet, not a wall: `__tests__/regressions/cross-feature-imports.test.ts` counts product-code imports per pair of features against `cross-feature-imports.baseline.json`. It fails when a pair grows, and it fails when a pair shrinks without the baseline shrinking with it, so a cleanup cannot be spent again. Delete a pair at 0.
- **A feature never imports a `use*` hook folder at the root of another feature.** `features/<other>/useFoo/` is a hook like any under `hooks/`. `cross-feature-hook-folders.test.ts` counts those imports per pair in `cross-feature-hook-folders.baseline.json`, fails when a pair grows or shrinks without the baseline, and the fix is the same: the hook goes to `shared/hooks/` or stays with its one owner.
- **`shared/` imports no feature.** It is the layer under `features/`. `shared-imports-features.test.ts` counts the imports from `shared/` into `features/` per file in `shared-imports-features.baseline.json`. When a module there has one feature as owner, it moves into that feature; when it needs a feature's part, that part moves down to `shared/`.
- **The artifact kinds do not close a cycle.** `plans`, `reports` and `wireframes` build on `artifacts`, and `artifacts` knows them only through a registry (`artifactSurfaces.ts`). `artifact-family-cycles.test.ts` counts imports between these four features that run both ways in `artifact-family-cycles.baseline.json` and only lets them fall. Pure helpers they all read, such as `splitLead` and `dropLeadingTitleHeading`, live in `shared/utils/`.
- **A feature does not import the shell.** `app/` is the top of the tree. The same test freezes the few product imports of `app/` (file by file), and they only go down. Toast is a service every feature calls, so it lives in `shared/components/Toast/`.
- **The store imports no UI.** See Store slices below.

## App shell (`app/`)

Only shell code that is global by nature goes here. `App.tsx`, `main.tsx` and `styles.css` sit at the `src/` root, not here. `AppShell` is a layout primitive in `@goodboy/ui`. A component drawn in only one feature's view belongs in that feature, not here. For breadcrumb IA and the layout of `AppTopBar` controls, see [navigation/session-rail.md](navigation/session-rail.md) and [navigation/shell.md](navigation/shell.md). Three folders and the few modules that start the shell, and one named exception: `app/components/MockScene/` is the screenshot tool (scenes, seeds, the in-memory chat and ask backends and the mock fixtures). It is much larger than the rest of `app/`, it is loaded only through `import()` from `main.tsx` when `MOCK_ENABLED` is on (`shared/lib/mockMode.ts`), and `main.tsx` installs its backends and fixtures with `installBackends` before it renders a scene ([mock-screenshots.md](mock-screenshots.md)). Production code never imports it.

- `app/components/<Name>/`: shell components.
- `app/hooks/`: hooks that wire the shell (shortcuts, overlays, session navigation, native menu policy). Same hook rule as below.
- `app/shellArrangement/`: the pure function that decides which shell slots show.

`app/components/DrawerHost.tsx` shows one drawer at a time and does not import the drawers. A feature exports a `DrawerRegistration` for its kind (type in `store/slices/drawer/drawerRegistration.ts`, file `features/<domain>/<name>DrawerRegistration.tsx`) and `app/components/renderRegisteredDrawer.tsx` calls it; the host keeps one `case` label per kind so the switch stays exhaustive. `drawer-host-imports.baseline.json` counts the feature imports the host still has and only falls: a new drawer is a registration, an old one moves over when it is touched. A drawer that reads components of several features stays in the shell, because a move would add cross-feature imports. `ExploreFileChanges` and the whole-file drawer load on first open, so the diff renderer is not in the initial bundle.

## The folder rule

One rule decides whether something gets a folder: **a folder exists only when it holds more than its entry file**. The entry (`index.tsx` or `index.ts`) plus a test, stories or sub-files makes a folder. A lone entry is a flat file. Hooks are the one exception (below). Never create a folder for a single file and its test unless it is a component or a hook.

| Kind                                   | Shape                                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Component with no test, no sub-files   | flat `parent/Name.tsx`                                                                           |
| Component with a test, stories or subs | folder `parent/Name/index.tsx` + `index.test.tsx` + `*.stories.tsx` + sub-files                  |
| Hook                                   | always a folder `useFoo/index.ts`, even when it is alone, + `index.test.ts` when non-trivial     |
| Module (any other `.ts`)               | flat pair `name.ts` + `name.test.ts`; a folder only for a package (index + sub-files), see below |

Case: components and their folders are `PascalCase`. Hook folders start with `use`. Modules are `camelCase` files named after their main export. A new file is never kebab-case.

<a id="components"></a>

## Components (`features/**/components/`, `shared/components/`)

Rule: **1 file = 1 export = 1 definition**.

- A component past ~250 lines, or split into sub-pieces, is a folder: `index.tsx` is the component, sub-files are imported only by it (see [typescript/components.md](typescript/components.md)).
- `file-lines.test.ts` measures it: a `.tsx` file past 250 lines, any other product module (and every `scripts/*.mjs`) past 600, and a test file past 1,000, each counted without blank and comment lines. A file over its ceiling keeps its line count in `file-lines.baseline.json` or `test-file-lines.baseline.json`, may only shrink, and a new file over a ceiling fails. Split it by this rule.
- **Never** a folder that holds only `index.tsx`. If only the index exists, it is `parent/Name.tsx`.

## Hooks

- Hook reused across domains → `shared/hooks/useFoo/index.ts`
- Hook used inside one domain → `features/<domain>/hooks/useFoo/index.ts`
- A hook is always a folder, even alone, and a folder holding only `index.ts` is correct and stays. Never flatten it. `index.test.ts` when the behavior is non-trivial.
- A hook tied closely to one parent component can stay as a sibling file in that component's folder (`Name/use<Name>.ts`).

## Modules

A module is any `.ts` file that is neither a component nor a hook. It is a flat file `name.ts` with `name.test.ts` beside it. A package folder (`name/index.ts` + sub-files) only when the module splits into several files. Store slices are the model (Store slices, below).

## Legacy shapes

Some files predate the folder rule. New code never adds one. They change only when you edit the file for another reason:

- A flat component pair `Name.tsx` + `Name.test.tsx` folds into `Name/index.tsx` + `Name/index.test.tsx`. `flat-component-pairs.baseline.json` lists them.
- A flat hook `useFoo.ts` outside a component folder becomes `useFoo/index.ts`.
- A module folder holding only `index.ts` and its test becomes a flat pair.
- A component folder that holds only `index.tsx` is a flat `Name.tsx`; `index-only-folders.baseline.json` is at zero and stays there.
- A kebab-case module (`turn-errors.ts`) is renamed to camelCase when you touch it; `kebab-modules.baseline.json` lists them. Store slice folders are kebab-case on purpose.
- `shared/lib/` files that are pure functions move to `shared/utils/` when you touch them.

<a id="store-slices"></a>

## Store slices (`store/slices/<name>/`)

Each slice is a **package folder**:

- `index.ts`: puts the state, actions and selectors together.
- `index.test.ts`: the test for the slice's public contract.
- `state.ts`: the state keys the slice owns, their type and their initial value, both named after the slice.
- One file per action.
- One `select<Thing>.ts` per pure selector.
- `selectors.ts`: the slice's React selector hooks (`use*`), each reading the keys the slice owns in `state.ts`. A hook that reads several slices sits in the slice that owns its primary key. A slice whose `selectors.ts` already holds pure selectors that action files import keeps its hooks in `use<Thing>.ts` files instead (`project-mounts`), so the actions never import the store. Callers get the hooks through `store/index.ts`, which re-exports each one from its source file.
- `types.ts`: types used only inside the slice. It re-exports `SetFn`/`GetFn` from `../../slice-types` when its files use them.
- Domain helpers only the slice's actions use sit in the slice as one file each, next to their test (`turn/turnHelpers.ts`, `turn/kickoff.ts`, `project-mounts/scopeGuard.ts`, `workflows/summarizeAgentOutput.ts`). The store root keeps what composes the store, `hooks/` for hooks that read several slices, the cross-slice `store.*.test.ts` files and `__prompts__/`, the prompt files those tests pin with `toMatchFileSnapshot`.

A slice that grows past about 60 flat files groups the files of one concern in a folder inside the slice (`resolve/publication/`). The folder holds files only, one level deep, and the slice `index.ts` stays the only registration point: nothing outside the slice imports a concern folder by deep path when `index.ts` already exports it. `__tests__/regressions/store-folders-stay-small.test.ts` fails on a new folder past 60 and holds the ones that are past it today to an allowlist that only shrinks.

## Store runtime (`store/runtime/<name>/`)

A folder under `store/slices/` is a slice: it owns state keys, has a slice factory and is composed in `store.ts`. Code that keeps no state and is composed nowhere is not a slice, and lives in `store/runtime/<name>/` as flat files with their tests, like `auto` (the Auto runtime), `state-writes` (`latestOnly`, `commitAfterConfirm`) and `worktreeStatuses` (the git status cache). A runtime folder has no `index.ts`, no `state.ts` and no registration; importers name the file they use. A folder that gains state moves back to `store/slices/` with the three files above.

Rules around slices:

- `store/store.ts` only composes slices. No domain logic.
- The shared `SetFn`/`GetFn` and `SliceDeps` (`{ set, get }`) live in `store/slice-types.ts` (typed against `AppStore`).
- Every slice factory takes one `SliceDeps` object: `createXSlice = ({ set, get }: SliceDeps) => ...`. A slice that reads no state destructures only `set`. `store.ts` calls each as `createXSlice({ set, get })`.
- A slice's actions are typed by its factory: `AppStore` intersects `ReturnType<typeof createXSlice>`, so the slice is the single source and `store.ts` holds no hand-written action signatures. Do not pass `AppState`-typed `set`/`get` params between slice files: they make the factory type circular. Take `SetFn`/`GetFn`.
- A slice never imports `store/store.ts` or the `store/index.ts` barrel, directly or through a file it loads: a value the slice needs from the composed store comes in through its factory (`createWorkspacesSlice({ set, get, initialState })`), and a pure helper a slice needs sits in its own file, not in a hook or component file that imports the store (`buildIssueGroups.ts`, `jiraBranchSlug.ts` next to `useJiraIssues`). `__tests__/regressions/store-has-no-runtime-cycle.test.ts` fails on any file that `store.ts` loads and that imports it back at runtime, and its count is 0.
- A slice's state is owned the same way: `AppState` (`store/types.ts`) intersects each slice's state type and `store.ts` spreads each slice's initial state. A new state key goes into its slice's `state.ts`, never inline in `types.ts` or `store.ts`, and the initial state of every slice is named `<slice>InitialState`. `__tests__/regressions/store-state-keys-are-unique.test.ts` fails when two slices own the same key or a key is written inline in `store.ts`.
- A helper shared between files inside a slice is exported through the slice's `index.ts` only when code outside the slice needs it. Otherwise, import it straight from its source file.
- Read a session or a project by id through the index, never with `sessions.find(` or `projects.find(`: `sessionById(state.sessions, id)` and `projectById(state.projects, id)` for the active list, `selectSessionById(state, id)` (active pool first, then the archived pools) and `selectProjectById(state, id)` when the caller wants `null` for a miss, `useSessionById(id)` in a component. The index is derived, not stored: `shared/utils/findById.ts` builds an id-to-position map once per array reference and drops it with the array. `sessions` and `projects` stay the only copy of the rows, so every write path keeps the lookups right without touching an index, as long as it replaces the array instead of mutating it. The lookup returns the same row object the array holds, so a selector that returns it stays referentially stable. A lookup by another field (name, path, kind) stays a plain `find`. `__tests__/regressions/lookups-by-id-use-the-index.test.ts` fails on a new `sessions.find(` or `projects.find(` outside its allowlist, and the allowlist only shrinks.
- The store imports no UI: never `features/*/components/`, `features/*/hooks/` or `app/`, in a slice, a test or a `vi.mock` path. Logic a slice needs lives in the feature's flat modules (`features/session/taskModelAgentSpawnConfig.ts`, `features/attachments/pendingAttachment.ts`, `features/settings/settingsFocus.ts`) or in the store itself. `__tests__/regressions/store-imports-no-components.test.ts` fails on any such import. It has no allowlist, so the count is 0 and stays 0.
- Runtime memory keyed by session, agent or workflow run lives in `AppState` and is registered in `SESSION_EVICTION` (`store/sessionEviction.ts`). The type guard there fails until every state key says how it is torn down. Slices read these counters through `get()`, never through a component selector. A module-level collection is allowed only in four cases: in-flight promise dedup, written with `createDedupeByKey` (`shared/utils/createDedupeByKey.ts`, which deletes the key when the task settles) and never as a hand-made `Map` of promises, a tombstone that must outlive its agent (`purgedAgentIds`), a per-key queue that drops its key once drained (`shared/utils/keyedQueue.ts`, the only queue: `withMountLock` is a thin call on it), or a `WeakMap` derived from a state array that is collected with the array (`shared/utils/findById.ts`).

## Test file placement

- Tests sit next to their source, with the name the folder rule gives: `index.test.tsx` in a component folder, `index.test.ts` in a hook folder, `name.test.ts` beside a flat module.
- A component test is never a flat `Name.test.tsx` beside a flat `Name.tsx`. Put both in a folder.
- Suites that span features live in `src/__tests__/`, not next to any one source.

## Shared types

- Types shared across files → `shared/types/<name>.ts`
- Types shared across packages → `packages/types/src/`
- Types used in one file stay in that file.

<a id="shared-code"></a>

## Shared code (`shared/`)

`shared/` has these folders, and nothing loose at its root:

- `components/`, `hooks/`, `types/`: shared components, hooks and types, by the rules above.
- `utils/`: pure functions and constants. No `invoke`, no store, no React, no browser storage.
- `lib/`: code that touches the runtime boundary: Tauri wrappers (`invokeCommand`, `db`, `dbBoot`, `editor`, `reveal`), the folder dialog (`pickFolder`), browser storage (`storage-keys`, `zoom` and the factor it last applied, `appliedZoom`), theme and the feature flags. A pure function does not belong here: put it in `utils/`.
- `keyboard/`: the shortcut registry, its dispatcher, `useShortcut` and `isTypingTarget`.
- `platform/`: which system this is (`currentPlatform`), and what each system offers. `offers.ts` is the one table, one line per thing, and it does not compile until a new thing has an answer for each system. A screen asks `isOffered({ thing })`, a registry entry says `needs`, and `offeredOnly` drops the entries this system lacks. The words that change with the system live here too: `computerWord` (Mac or PC), `filesPlace`, `keyStoreWord` and `cleanedPlace`.
- `navigation/`: the one list of destinations every door opens (`destinations.ts`, `openDestination.ts`) and the column, rail and studio place of a page.
- `shellFocus/`: moving focus between the shell panels, resizing and splitting its columns, and moving a panel.
- `dock/`: the panel under a mail or a thread: its frame, the question field, the chat and the check in the code. The page passes its own words and state.
- `later/`: when a row put off for Later comes back, one answer for every page that has a Later.
- `detail-fields/`: the field builders the record detail panes render, one file per tracker.
- `copy/`: sentences about permission modes, folders and storage that several pages say the same way.
- `dictation/`: which field takes dictated words, and putting them in.
- `slackEmoji/`: the table of Slack emoji, loaded when a message needs it.
- `speechModel/`: the commands, events and status of the speech model download.

A new folder gets its line here in the same change. A folder that holds only a
test file is not a folder: the test goes next to the code it covers.

- A file enters `shared/` only when two features import it. When in doubt, keep
  it in the feature. Do not share ahead of time.
- A reusable utility is `shared/utils/<name>.ts` with its test beside it.
- Before you write one, look for the helper that does it:
  [shared-helpers.md](file-system/shared-helpers.md) lists the jobs that have one
  implementation, and where a preference is stored.
