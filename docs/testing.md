# Testing

> **Read this when** writing or reviewing tests: what to cover and how to
> assert. **Not for** where test files live (`docs/file-system.md`).

## The golden rule

If a test fails because the component, store or hook does the wrong thing, **fix the code, not the test**. Never weaken a test to make it pass.

## Content and rules

- Every vitest config caps a local run at two workers (`maxWorkers`), so an agent that runs the suite does not fill the machine's memory. CI sets `CI` and keeps the vitest default. A flag such as `--maxWorkers=4` still overrides the cap for one run.
- 1 to 5 assertions per test, focused on behavior.
- Cover: it renders without crashing, key text / aria, 1-3 main user interactions, and edge states (loading / empty / error) if the component has them.
- Use `@testing-library/react` queries (`getByRole`, `getByText`). To check that a node is there, call `getBy*` on its own: it throws when the node is missing. To check that it is gone, write `expect(queryBy*(...)).toBeNull()`. `expect(getBy*(...)).toBeTruthy()`, `.toBeDefined()` and `.not.toBeNull()` check nothing the query did not already check. Write the bare call when you touch such a test. `getby-existence-asserts.test.ts` below counts what is left and never lets it grow.
- `__tests__/regressions/` holds grep checks over the source tree. `forbidden-patterns.test.ts` compares per-file counts of the AGENTS.md forbidden patterns with `forbidden-patterns.baseline.json`. It fails when a file grows or a new file has any. A change that removes occurrences regenerates the baseline in the same commit, with `GOODBOY_UPDATE_BASELINE=1 pnpm --filter @goodboy/desktop exec vitest run src/__tests__/regressions/forbidden-patterns.test.ts`. Never regenerate it to absorb new occurrences. Migrations are append-only, so their rows stay.
- A grep check lists and reads the tree through `treeFiles` and `sourceText` (`__tests__/helpers/`), so one test file reads each source once, however many cases it has. Both also read the folder named by `GOODBOY_PLANTED_SOURCES`, which can only add files. `scripts/planted-breach.test.mjs` plants one breach per check there and fails when a check stays green: a new check that calls `treeFiles` adds its breach to that file.
- `__tests__/regressions/escape-and-keys-use-the-stack.test.ts` counts `'Escape'` literals and `window` or `document` keydown listeners in product code, per file, against `escape-and-keys-use-the-stack.baseline.json`. `packages/ui/src/escape.ts` and `shared/keyboard/dispatcher.ts` are exempt, and so is `shared/keyboard/registry.ts` for the `'Escape'` literal alone, because the registry names the Esc key of the selection group for the help page while the escape stack still does the work. A count may fall and never grow, and a new file starts at zero. Esc goes through `useEscapeLayer` and a shortcut through the registry with `useShortcut`. When a change removes handlers, regenerate the baseline in the same commit: `GOODBOY_UPDATE_BASELINE=1 pnpm --filter @goodboy/desktop exec vitest run src/__tests__/regressions/escape-and-keys-use-the-stack.test.ts`. Never regenerate it to absorb a new handler.
- `__tests__/regressions/time-formatting-goes-through-the-module.test.ts` counts `toLocaleTimeString`, `toLocaleDateString`, `Intl.DateTimeFormat` and `Intl.RelativeTimeFormat` in product code, per file, against `time-formatting-goes-through-the-module.baseline.json`. `shared/utils/time/formatIntl.ts` is exempt. A count may fall and never grow. A test of a date, time or age formatter pins the zone with `pinTimeZone` (`src/test/pinTimeZone.ts`) and never reads the machine zone. Regenerate the baseline only when a change removes call sites: `GOODBOY_UPDATE_BASELINE=1 pnpm --filter @goodboy/desktop exec vitest run src/__tests__/regressions/time-formatting-goes-through-the-module.test.ts`.
- `__tests__/regressions/copy-budget.test.ts` reads the text a person sees (JSX text and copy properties under `features/`, `app/components/` and `shared/components/`, through `scanCopy.ts` and the syntax reader in `scanCopySource.ts`) and counts, per file, against `copy-budget.baseline.json`: a `description`, `hint`, `help`, `meta` or `body` over 13 words, a position phrase ("shows up here", "above", "below"), first person in a copy property, including my, me and myself in options, a sentence that opens in lowercase, and each retired word of `RETIRED_NAMES` in `apps/desktop/src/__tests__/regressions/retiredNames.ts`. The `description-*` rules add a description over 60 characters, a pointer, an inside word, a second fact, a section hint and an empty state that repeats its button, and read help constants through `scanDescriptionExtras.ts`. A count may fall and never grow, and a new file starts at zero. A change that cuts copy does not touch the baseline: whoever cuts the release regenerates the file once, with `GOODBOY_UPDATE_BASELINE=1 pnpm --filter @goodboy/desktop exec vitest run src/__tests__/regressions/copy-budget.test.ts`. `jargon-copy.test.ts` shares the walker and works the same way. When the release closes the ratchet, run both with `RATCHET_CLOSE=1` to fail on any baseline entry above its measured count, then regenerate. `settingsDirectory.test.ts` holds the Settings rail rows to 24 characters and no period.
- `website/scripts/site-copy.test.mjs` is the copy guard of the website, a node test that runs with `pnpm test` in `website/`. It reads the text a visitor sees (JSX text, string literals and the copy keys of the data files under `website/src`, through `website/scripts/lib/siteCopy.mjs`) and counts, per file, against `website/scripts/site-copy.baseline.json`: each retired name of `retiredNames.ts` and of the files under `retired/` beside it (the test reads the patterns out of those files, so the app and the site share one list) and each em or en dash. A count may fall and never grow, and a new file starts at zero. `RATCHET_CLOSE=1` fails on any baseline row above its measured count, and `GOODBOY_UPDATE_BASELINE=1 node --test scripts/site-copy.test.mjs` regenerates the file and refuses to raise it. The test has no list of hype words, because those words are the maintainer's choice, not a pattern.
- A relative `vi.mock('./x')` must point at a file that exists. A mock of a moved or deleted module mocks nothing, and the real module runs. `__tests__/regressions/relative-mocks-resolve.test.ts` fails on it.
- A regression guard that expects an empty sweep carries a positive sample: a test that feeds its pattern a string it must match and a near miss it must leave alone, like `store-mocks.test.ts` does. Without it a pattern that never matches passes for ever. A new guard ships with its sample.
- A rule that lives in both TypeScript and Rust is pinned by one JSON fixture that both test suites read. The slug rule uses `packages/core/src/slug/slug.fixture.json`: `slug.test.ts` and the `worktree/slug/tests.rs` tests assert the same input to output rows. Change a row in the fixture, never in one side.
- No DOM snapshots: a serialized tree pins every class and breaks on a dependency bump without catching a bug. Assert roles, text and ARIA, and drive the interaction. A snapshot is for text a person reads in review, such as a prompt or a table of defaults, and a prompt goes to a file with `toMatchFileSnapshot`.
- Do **not** test implementation details (internal state, css classes that are only for looks, prop drilling).
- For store slices: test the contract (given state X + action Y, expect state Y'), not the internals.
- For hooks: `renderHook` from `@testing-library/react`.
- Some suites have a per-test hook that dynamically `import()`s a large module graph. Such a suite loads that import once in `beforeAll`, with a timeout that fits it. Never in `beforeEach`. There, the import cost lands on whichever test runs first, and on a busy machine it goes past the 15s hook timeout in `apps/desktop/vitest.config.ts`. Never raise the global timeouts to hide it. The navigation-flow harness preloads lazy destinations, including the Scripts drawer, before checking their controls.
- `__tests__/regressions/store-mocks.test.ts` counts the `vi.mock` and `vi.doMock` calls in `apps/desktop/src` whose target resolves to `store/store`, `store/index`, the `store` folder or a module under `store/slices/`, per file, against `store-mocks.baseline.json`. A mock of another module that only has `store` in its name (`onboardingSettings`) is not counted. A file may keep what it has or shed it, and a new file starts at zero. It is a static scan and runs in well under a second. Regenerate the baseline only on the integration branch, with `GOODBOY_UPDATE_BASELINE=1 pnpm --filter @goodboy/desktop exec vitest run src/__tests__/regressions/store-mocks.test.ts`, so that parallel changes do not edit the same rows. Never regenerate it to absorb a new mock.
- `__tests__/regressions/static-store-imports.test.ts` counts a value import of the store (`store`, `store/store`, `store/index`) in a desktop test file, per file, against `static-store-imports.baseline.json`. A static import skips the `beforeAll` budget and the per-test reset; load the store with `importStore()` instead. A type-only import is not counted.
- `__tests__/regressions/hand-written-tauri-mocks.test.ts` counts, per file, a `vi.mock` or `vi.doMock` of `@tauri-apps/api/core` and of `@goodboy/db` whose factory is written in the test and does not come from `storyHarness`, against `hand-written-tauri-mocks.baseline.json` and `hand-written-db-mocks.baseline.json`. A hand-written factory answers `undefined` for a command it forgot, and the unexpected-call guard never sees it. Use `tauriCoreModuleMock()` and `dbModuleMock({ ...stubs })`. For both guards a count may fall and never grow, a new file starts at zero, and the baselines regenerate as the other ones do (`GOODBOY_UPDATE_BASELINE=1`, on the integration branch).
- `__tests__/regressions/getby-existence-asserts.test.ts` counts `expect(getBy*(...)).toBeTruthy()` and `getAllBy*` in `apps/desktop` test files, and `.toBeDefined()`, `.not.toBeNull()` and `.not.toBeUndefined()` on the same queries in the desktop and package tests, per file, against `getby-existence-asserts.baseline.json`. The query throws when the node is missing, so the assertion adds nothing. The typed lint cannot see it, so this is its only counter. A count may fall and never grow, and a new file starts at zero. Regenerate the baseline when a change removes occurrences: `GOODBOY_UPDATE_BASELINE=1 pnpm --filter @goodboy/desktop exec vitest run src/__tests__/regressions/getby-existence-asserts.test.ts`.
- `__tests__/regressions/class-assertions.test.ts` counts `toHaveClass`, `classList.contains` and `className` or `class` attribute checks in `apps/desktop` test files, per file, against `class-assertions.baseline.json`. A class pins the look, not the behavior, and the class contract belongs to `packages/ui`. A count may fall and never grow, and a new file starts at zero. Regenerate it the same way with `src/__tests__/regressions/class-assertions.test.ts` when a change removes assertions.
- `__tests__/regressions/rust-spawn-sites.test.ts` counts `.spawn()` and `.kill()` in the Rust sources under `apps/desktop/src-tauri/src`, outside `proc/`, per file, against `rust-spawn-sites.baseline.json`. Comment lines and the trailing test module of a file are not counted. A count may fall and never grow, and a new file starts at zero. A process is started and stopped through `proc/` (`docs/architecture.md`, Processes Goodboy starts). Regenerate the baseline when a change removes call sites: `GOODBOY_UPDATE_BASELINE=1 pnpm --filter @goodboy/desktop exec vitest run src/__tests__/regressions/rust-spawn-sites.test.ts`.

## Rules for every change

These hold for each change that touches a test, and they come from tests that stayed green while the app was wrong.

1. A bug fix starts from a test that fails on the old code. The PR body names that test.
2. Assert behavior: role, text, aria, or the state of the store or the database after an action. Never a CSS class in `apps/desktop`, never `expect(getBy*(...)).toBeTruthy()`.
3. A new test does not fake the store. It loads the real one through `storyHarness` (`importStore`, `resetStoryStore`, `stubStoryInvoke`). A file whose assertions you change moves to the harness in the same change. A file that only sits next to your change stays as it is. `store-mocks.test.ts` fails on any file that mocks the store beyond its baseline.
4. A mock scene proves that a surface mounts with no console error and no error boundary, in both themes, and nothing more. A scene test that must see the scene's own IPC answers mocks `@tauri-apps/api/core` with `sceneInvoke` (`src/test/sceneInvoke.ts`), which forwards to the `mockIPC` bridge the scene installed, because an `invoke` that never answers hides a crash the browser shows. A scene with clickable writes installs `installSceneDatabase` and `installScenePlanEngine` ([mock-screenshots.md](./mock-screenshots.md)), and its test clicks the real controls. Behavior is proved in harness tests, and geometry by capturing the scene and looking at it. Add a scene with [recipes/mock-scene.md](recipes/mock-scene.md).
5. Delete a test that only checks that a fake function was called, one that repeats a ratchet, and one for text you removed.
6. A lazy page loads in `beforeAll`, never inside the first test that opens it: the load takes seconds on a busy machine, and that test runs into its limit. `loadAppPages` (`__tests__/helpers/loadAppPages.ts`) loads the pages a test of the whole app opens. No new real wait with `setTimeout`. Use fake timers or wait on the condition. `no-real-wait.test.ts` counts a promise that resolves on a `setTimeout` per file, skips a file that uses fake timers, and only falls. `no-wall-clock-in-unit.test.ts` counts a clock read compared with a budget in a file that is not `*.perf.test.ts`, and only falls. `no-skipped-tests.test.ts` fails on any skipped, focused or todo test, with no baseline.
   Code loaded on demand (a drawer, a page, the actions behind `onDemandActions`) arrives when the machine has time. Every `waitFor` and `findBy` of Testing Library starts its second only once that code has landed (`src/test/waitAfterLateCode.ts`), so they need no longer timeout for it. `vi.waitFor` and a helper that waits a fixed number of rounds don't: put `await lateCodeLanded()` from `storyHarness` before them, or load the module in `beforeAll`.
7. New behavior goes in a new test file beside the old one. The huge files (`stateMatrix.test.ts`) only get shorter: `file-lines.test.ts` keeps every test file past 1,000 lines in `test-file-lines.baseline.json` and fails when one grows or a new one crosses it.
8. The PR body says "tests removed n, replaced by m, files converted k".
9. A ratchet baseline never grows. `pnpm run check:baselines` fails on growth, and only the maintainer lists an exception: [ratchets.md](ratchets.md).
10. A layout claim (width, position, which column) is proved by geometry in a scene probe (`scripts/validate-scenes.mjs`), never by `data-width` or a class in a test. `no-layout-by-attribute.test.ts` counts the claims left in `__tests__/surfaces` and, in `no-layout-by-attribute.elsewhere.baseline.json`, in every other desktop and package test, and only falls.
11. A control that starts async work takes `isBusy` (`busy` on `IconButton`), and `disabled` is only for "cannot be pressed now" with a tooltip that says why ("Wait for the turn to finish"). A `disabled` that reads a busy fact is not an answer: in a group only the pressed control is busy and the others stay `disabled` (`usePressed` names the pressed one). `busy-controls.test.ts` counts the async controls with neither, and fails on any `Button`, `IconButton`, `GhostActionButton` or `CardAction` left with a bare `disabled` on a busy fact, with no baseline. A ternary with two identical branches fails the same guard.
12. A page's close control is named from its title: `StudioShell` builds `Close <title>` unless `closeLabel` is given. `retiredNames.ts` matches a former name in any casing, `aria-label` and `title` included.

## Conversion verdicts

A file that fakes the store gets one verdict before anything is deleted: keep (it proves behavior a fake cannot hide), convert (same claims on the real store, call-only assertions replaced by state) or delete (it only checks that a fake was called). A domain moves one at a time and its table lives here. A relative `vi.mock` of an own module is counted for information only and is never banned.

| Domain               | File                                                          | Verdict                                            |
| -------------------- | ------------------------------------------------------------- | -------------------------------------------------- |
| `features/workspace` | `GoodboyIgnoreCard/index.test.tsx`                            | converted: real save, error and retry              |
| `features/workspace` | `LocateMovedProjects/index.test.tsx`                          | converted: real row, move, error and retry, cancel |
| `features/workspace` | `WorkspaceIdentityRow/index.test.tsx`                         | converted: real selectors over seeded workspaces   |
| `features/workspace` | `hooks/useProjectGitStatuses/index.test.ts`                   | converted: real store, git status over the invoke  |
| `features/workspace` | `StageBoard/useBoardNavigation/index.test.ts`                 | converted: real navigation stack and editor invoke |
| `features/workspace` | `WorkspaceLauncher/index.test.tsx`, `settingsCorner.test.tsx` | converted: real store through the harness          |
| `features/workspace` | `StageBoard` (three files)                                    | convert, open                                      |

## Preservation tests map onto navigation rows

A preservation test keeps a claim from a release migration: each `it()` says a capability still has a home. Such a file has no source document in the repository, so each `it()` is judged against `__tests__/surfaces/navigation-flows` (`*.rows.tsx`, with `harness tests` as the other home). An `it()` that a row proves on the same control is deleted. One that a row only reaches, without asserting what the `it()` asserts, stays under a title that names the domain, never a release or a sprint.

A file name or a baseline key that still says `preservation` moves with its baseline in the PR that owns the ratchet, never here.

## Desktop unit tests run in twelve shards

CI splits the desktop `unit` project with `vitest run --project unit --shard=i/12`, and each job stops at 20 minutes. That is the full run, on every push to `main`, in the merge queue and on a pull request that touches shared config. A narrow pull request runs only the tests its changed files reach through the import graph, plus the regression guards and the tests that read files from disk, in as few shards as that work fills ([CONVENTIONS.md](../CONVENTIONS.md#ci-pipeline), `changes`). `BalancedSequencer.mjs` in `apps/desktop/src/test/` gives each shard the same expected time: `slow-tests.json` beside it holds the seconds of every file that takes ten or more, any other file counts as a plain one, and the slowest files of a shard start first. Adding or removing a test file can move other files to a different shard. `node scripts/slow-tests.mjs <run id> <run id> <run id>` writes the list again from three green full runs; do it when the shards drift apart. A file missing from the list still runs, only its shard takes longer. To reproduce one CI job locally: `pnpm --filter @goodboy/desktop exec vitest run --project unit --shard=2/12`. `node scripts/check-test-shards.mjs` proves the shards list every file once ([CONVENTIONS.md](../CONVENTIONS.md#ci-pipeline), `checks`).

## Test environment

`apps/desktop/vitest.config.ts` runs every file under happy-dom. A file that never reads a DOM global, directly or through the modules it imports (`window`, `document`, `localStorage`, `navigator`, `requestAnimationFrame` and the like), starts with `// @vitest-environment node`, which skips the DOM setup and cuts the file's cost by about a third. The docblock is the only comment a test file may carry. Node is never the default: product code that guards on `typeof window` would take its fallback path under node and stay green, so a forgotten docblock must cost time, never correctness. A new file starts on happy-dom, and gets the docblock only when it is pure logic. A file that fails under node with `document is not defined` or `window is not defined` stays on happy-dom.

happy-dom gives an `<iframe>` with a `src`, or with none, no window unless the test asks for it. A test that reads `contentWindow` adds `// @vitest-environment-options {"settings":{"enableIframePageLoading":true,"navigation":{"disableChildFrameNavigation":true}}}` under its docblock: the frame gets a window, and no page is fetched.

## The boot module is a global double

`apps/desktop/src/shared/lib/dbBoot.ts` runs the migrations, restores a snapshot and wipes the database at launch. It is the only desktop module that imports `@goodboy/db/migrations`, which pulls every migration file, and `__tests__/regressions/migrations-boot-only.test.ts` keeps it that way. `src/test/dbBootDouble.ts` is a vitest setup file that replaces it with no-op spies for every test, so a test that only reaches it through the store never loads the migrations. A test that drives boot itself replaces the double with `dbBootModuleMock()` from `store/storyHarness.ts`. `shared/lib/dbBoot.test.ts` loads the real module with `vi.importActual` over an in-memory database, and covers a fresh boot, a repeat boot, a database from a newer build and a wipe. A test that needs a migrated database calls `makeMigratedTestDatabase` from `@goodboy/db/test-helpers`: a copy costs under a millisecond, where running every migration costs about half a second. The first worker that needs the template builds it and leaves it in the folder of the run (`test-helpers/testRunFolder.ts`, a vitest `globalSetup`), so the other files read it from disk. Only a test of the migrations themselves imports `migrate` from `@goodboy/db/migrations`, never from the `@goodboy/db` root.

Vitest runs with `silent: 'passed-only'`: the stdout of a passing test is dropped and the stdout of a failing one is kept. `console.error` and `console.warn` never reach stdout anyway, the guard below catches them.

## Console output fails the test

An unexpected `console.error` or `console.warn` fails the test that produced it. `apps/desktop/src/test/failOnConsole.ts` is a vitest setup file. At import it replaces both channels with a recorder, and `afterEach` throws unless every recorded message is in `apps/desktop/src/test/console-baseline.json`. An `afterAll` does the same for output from `beforeAll`, `afterAll` or a timer that fires after the last test. A test that spies on the console itself (`vi.spyOn(console, 'error')`) handles its own output. A spy that only counts or collects must forward the lines it does not expect to the original it captured (`const logError = console.error`), or it silences the guard.

- The baseline lists known output: one entry per test file and message, with uuids and digits collapsed to `#` (an HTTP status code before a status word stays). The message is its first line, or its first two lines for a React format-string warning, so a new "unique key" warning in a baselined file does not hide under the old one. It is a ratchet, like `forbidden-patterns.baseline.json`: `__tests__/regressions/console-baseline.test.ts` pins the entry count in `BASELINE_CEILING` and a hash of the entries in `BASELINE_SHA256`, so swapping an entry fails too. Never add an entry to silence output you introduced. Fix the cause: complete the mock, stabilize the hook input, fix the invalid DOM nesting.
- A test that exercises an error path on purpose spies on the console and asserts the message. That is the alternative to a baseline entry. `packages/core` tests do this for every expected `console.warn`.
- Output that arrives from a timer after its test ended lands in the next test of the same file, or in the `afterAll` for the last one. A late timer can therefore fail an innocent neighbour: stop the timer in the test that starts it.
- To shrink it, fix the cause, then run the affected files with `GOODBOY_UPDATE_CONSOLE_BASELINE=1 pnpm --filter @goodboy/desktop exec vitest run <path> --maxWorkers=2`. The run rewrites the entries of the files it ran and refuses to add a new one. Update the two constants in `console-baseline.test.ts` in the same commit. Three traps: an update run with `-t` (a test name filter) runs part of a file and drops the entries of the tests it skipped; two update runs in parallel overwrite each other; `GOODBOY_CONSOLE_REPORT` alone is refused, the guard would be off. `GOODBOY_SEED_CONSOLE_BASELINE=1` is the one switch that lets an update run add entries, and it never removes any: use it only to seed.
- A mock that throws inside code that catches it prints through `console.error` and lands on this guard. The catch swallows the throw, the console line does not. The shared db and invoke mocks below do not throw: they record the call and fail the test in `afterEach`.
- `__tests__/regressions/console-guard.test.ts` runs fixtures through the real setup file. `console-guard-wiring.test.ts` (unit project) and `a11y/console-guard-wiring.test.ts` check that `console.error` carries the guard marker, so dropping `setupFiles` or `extends: true` from `vitest.config.ts` goes red.
- `packages/ui` and `packages/core` load their own strict `src/test/failOnConsole.ts` (no baseline: any console output fails). Their vitest config lists it in `setupFiles`.

## Store tests share one harness

Every desktop test that loads the real store goes through `apps/desktop/src/test/storyHarness/` (`store/storyHarness.ts` re-exports it). `spies.ts` is the only file allowed to `import()` the store module; the factories live in `moduleMocks.ts`, the db stubs in `dbStubs.ts` and the builders in `builders.ts`.

- Mock the Tauri boundary; a module mock of our own packages comes only from the harness factories, one per mocked module: `vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock())`. A test that needs a different default overrides it on the spy for that test, or passes its own stubs: `dbModuleMock({ listContextSlotsForSession: mine })` adds them over `storyDbStubs()`. It never keeps a private copy of the whole mock. The permission and plan modules are in the same set: `storySpies.invokePermissionRuleList`, `storySpies.invokeAuditRetryDrain`, `storySpies.upsertPlan` and the rest are the spies behind `permissionsModuleMock()` and `plansModuleMock()`. `tauriInvoke` answers the commands in `storyInvokeHandlers`; `stubStoryInvoke` adds or replaces one for a test.
- `delayReads({ names, ms })` holds an answer at the Tauri boundary: a `names` entry matches an invoke command, or a table or phrase of a `db_select` statement (and of a read through `openStorySqlite`). Use it to open a screen while one read is late and check what the first paint holds against what it holds after (`__tests__/regressions/no-action-before-read.test.tsx`).
- Spies live in `storySpies`, named after the function they stand in for (`storySpies.invokeBudgetRuleList`). `resetStorySpies()` restores every default.
- The store loads once: `useAppStore = await importStore()` in `beforeAll` with `STORE_IMPORT_TIMEOUT_MS`. Then `await resetStoryStore()` runs in `beforeEach` (spies reset, `initialState` applied, every store action a test or scene replaced restored to the one the store was built with, local storage cleared) before the test seeds its own state. A scene seed that stubs `navigate` therefore cannot leak into the next scene of the same file.
- `__tests__/regressions/store-import-pattern.test.ts` fails on any test that `import()`s the store module itself. A test that needs another export of the store module (`summarizerQueues`) takes it from `importStoreModule()`.

### Store on a real sqlite

A test that must prove what the store writes runs on the real `@goodboy/db` over an in-memory migrated database. It is named `store.sqlite-<area>.test.ts` (or `<slice>.sqlite.test.ts`) and is for integration questions only: what rows an action leaves behind, and whether a write that fails halfway leaves the rows and the store consistent. Behavior that does not need rows stays on `dbModuleMock()`.

- Do not mock `@goodboy/db`. Mock `../shared/lib/db` with `sqliteDbLibModuleMock()` instead, and take every other module mock from the harness as usual. `await resetStoryStore()` then `await openStorySqlite()` in `beforeEach` give each test a fresh database (a clone of the migrated template). Seed rows with the real `insertWorkspace`, `insertProject` and the like, or through the store action under test.
- Read rows back with `rowsOf({ sql, params })`. `storySqlite()` is the database itself.
- `injectDbFault({ match, message, skip })` arms a one-shot failure for the next statement whose SQL matches `match` (`skip` lets the first n matches through). On a plain `execute`, `select` or `exec` it throws before the statement runs. Inside `transaction` it swaps that statement for one the database rejects, so the statements before it run and the real rollback undoes them: a test that expects "no half rows" tests the transaction, not the mock.
- `injectDbHook({ match, before })` runs `before` once, right before the next plain `execute` whose SQL matches `match`. Use it to land a second action in the middle of the first one's await.
- Writes of agents and workflow definitions (`invokeAgentInsert`, `invokeWorkflowUpsert`) are `@goodboy/db` functions (`insertAgent`, `saveWorkflow`), so their behavior is tested in `packages/db/src/queries/agent-write.test.ts` and `workflow-save.test.ts`. The harness keeps them as spies; a sqlite test that needs the rows calls the real function from the spy: `storySpies.invokeAgentInsert.mockImplementation((run) => insertAgent(storySqlite(), run))`.
- `store.sqlite-turn.test.ts` drives `sendTurn` on this database: cancel, retry and cleanup leave the rows it asserts. The session summarizer writes its own `provider_runs` row after a turn, without a `routingDecision`, so a test that counts a turn's runs filters on that key and an `afterEach` waits for `summarizerQueues` to empty before the next database replaces the first.
- `apps/desktop/src/__tests__/journeys/<name>.sqlite.test.tsx` holds the journeys, one file per flow. A journey is stateful: it drives every transition through the real store over the migrated database, mocks only the provider IPC, renders the screen that shows the state where one exists, and asserts each step between the start and the end, not only the last one. The shared setup (`stubProviderRouting`, `bindAgentRowsToSqlite`) is in `__tests__/helpers/journeyHarness.ts`.
- After a fault, assert both sides: the rows through `rowsOf` and the store through `useAppStore.getState()`. Break the code once on purpose (drop the transaction, drop the store rollback) and see the test go red.

## Test data comes from the builders

A test that needs a `Session`, `Agent`, `Project`, `Workspace` or `WorkflowRun` calls `aSession`, `anAgent`, `aProject`, `aWorkspace` or `aWorkflowRun` from `@goodboy/types/testing` (`packages/types/src/testing/`) and overrides only the fields it asserts on: `aSession({ goal: 'Reconcile the Harborline ledger export', autoRun: true })`. Every builder returns the whole type, so no field is `undefined` for a guard to skip, and each call gets its own id. Ids are branded strings: pass `'session-1' as SessionId` when a test needs a known one. `buildStorySession`, `buildStoryAgent`, `buildStoryProject` and `buildStoryWorkspace` in `store/storyHarness.ts` delegate to them and only set their own defaults. Never write a local `makeSession` that returns a partial object, and never cast one (`{ id } as Session`, `as unknown as Session`): the compiler stops checking the fixture and the code under test reads a field that was never there.

- `__tests__/regressions/test-casts.test.ts` counts `as unknown as`, `as never`, `as any` and `as Session|Agent|Project|Workspace|WorkflowRun` in test files, `storyHarness.ts`, `src/test/` and the `testing` and `test-helpers` folders, per file, against `test-casts.baseline.json`. A count may fall and never grow, and a new file starts at zero. When a change removes casts, regenerate the baseline in the same commit: `GOODBOY_UPDATE_BASELINE=1 pnpm --filter @goodboy/desktop exec vitest run src/__tests__/regressions/test-casts.test.ts`. Never regenerate it to absorb a new cast. Convert a file's casts to builders when you touch the file.
- The same test fails when product code imports `@goodboy/types/testing`.
- A fake of the store or a hook result that stays partial is typed with `satisfies Pick<AppStore, 'sessions'>`, never `as unknown as AppStore`.
- A builder for `Notification` belongs with the `@goodboy/db` test helpers, because its type lives in `@goodboy/db` and `@goodboy/types` cannot depend on it. None exists yet.

## Unstubbed calls fail the test

`createDbMock(stubs)` in `apps/desktop/src/test/dbMock.ts` builds the mock of `@goodboy/db` from the real module: every export of the package is on it. A function you did not stub records its call (name and arguments) and returns an inert value (`[]` for `list*`, `null` for `get*` and `find*`, `0` for `count*`, `false` for `has*`). Constants and classes of the real module stay real. A stub whose name the package no longer exports throws when the mock is built, so a rename shows up at once.

`createInvokeMock({ handlers, unknownResult })` in `src/test/invokeMock.ts` does the same for Tauri commands: a command with no handler records its name and payload and resolves to `unknownResult`. It never throws, because a throw becomes an unhandled rejection in the fire-and-forget code that calls `invoke`.

`src/test/failOnUnexpectedCalls.ts` is a setup file. It clears the record before each test and throws in `afterEach` when the record is not empty, naming every call. The record exists because the product code often catches the error a missing stub would raise, so the console alone cannot see it.

- Fix a hit by stubbing the call with the value the real code returns: `storyDbStubs()` in `test/storyHarness/` for a db function every store test needs, `stubStoryInvoke({ command: value })` for a command one test needs, a local stub for one test. Do not stub it with `undefined` to make the message go away.
- A test that makes the call on purpose reads the record with `drainUnexpectedCalls()` and asserts it. That empties it, so the guard passes.
- No test that loads the real store keeps a hand-written db mock. A slice test that fakes the store and needs its own db mock still builds it with `createDbMock({ ...own })` (or `createDbMock({ ...storyDbStubs(), ...own })`), so the calls it forgot are recorded and a stub for a name the package dropped fails the file at load.
- A test that reaches an error path on purpose spies on `console.warn` or `console.error`, keeps the lines it expects and forwards the rest (`const logWarn = console.warn`), then asserts what it kept. That is how `store.summarizer-notifications.test.ts` and `artifactScoutRun.test.ts` stay out of the console baseline.
- `__tests__/regressions/console-guard.test.ts` runs a fixture through the real setup file and checks that an unstubbed db call and an unstubbed command fail their test.

## Accessibility suite

`apps/desktop/src/__tests__/a11y/` runs as its own vitest project: `pnpm --filter @goodboy/desktop test:a11y` (CI job `packages tests + a11y`, blocking). `pnpm test` skips it to stay fast.

- Every case calls `expectBaseline({ name, container })`, which runs axe and compares the sorted violation ids to `A11Y_BASELINE` in `baseline.ts`. A new violation fails; a fixed one also fails until its id is deleted from the baseline. The baseline only shrinks: never add an entry to silence a violation you introduced. Delete the file when it is empty.
- `scenes.test.tsx` renders every entry of `MOCK_SCENES` (the tracked registry in `app/components/MockScene/registry/index.ts`) with a fresh store and a Tauri bridge that never answers, so a new scene is scanned the day it is registered. Timers are fake while the scene mounts: the test advances them until the scene's scripted clicks and reveals have run, then restores real timers before axe, so no scene timer mutates the DOM mid-scan and the result is the same in isolation, filtered, or in the full run.
- Seeds follow the mock vocabulary (Harborline, Northwind, ledger-core, payments-api), never real names.
- happy-dom has no layout, so axe reports `color-contrast` as incomplete, never as a violation. Contrast belongs to the token contrast guard (`__tests__/regressions/token-contrast-floor.test.ts`); this suite covers structure only, in either theme.

## Every page has a navigation flow row

The `apps/desktop/src/__tests__/surfaces/navigation-flows/` folder mounts the whole `App` on the real store, with only the Tauri bridge mocked. Each row of its tables clicks a real control (palette, footer, settings rail, mount row, back button) and checks that a heading or landmark of the destination renders. A row fails on React #185, "Maximum update depth", "getSnapshot should be cached", the error boundary, or a store action it lists in `covers` that the click never called.

The `target-identity` rows are the template for "view mount A, act on mount B": open mount A, trigger an action that names mount B, and assert that B is the mount shown or written (`docs/typescript/state-writes.md`).

`__tests__/surfaces/one-home.test.tsx` guards the "one home per thing" rule of [navigation.md](navigation.md#one-home-per-thing). It renders the board, the linked-work row and the providers menu from the mock scene seeds, on the real store, and fails when the workspace name shows outside the top bar, a task id shows twice in one row, a stage default (`no PR yet`, `awaiting review`) is given as a reason, or a limit figure shows twice in the Now popover. When a scene seed changes, change the test with it.

- The rows live in the `*.rows.tsx` files of the folder, one per group of controls; each has a `*.test.tsx` twin that runs them, so the suite splits across workers. The ratchet finds every `*.rows.tsx` in the folder and fails when one has no twin that calls `runNavigationRows`. `harness.tsx` holds the bridge mock, `boot` and the click helpers. A new page, studio, lens, settings section or navigation action adds one row to the group it belongs to, in the same commit.
- `ratchet.test.tsx` greps the store navigation actions (`open*`, `navigate`, `back`, `forward`, `goToHistory`), the `useAppOverlays` openers, the studio kinds, the settings pages and sections, and reads the live palette. Anything without a row fails the test. `EXEMPT` holds the few actions that open no page, each with its reason; an entry there that gains a row, or whose action is gone, fails too.

## Database tests start from a migrated template

A `packages/db` test that needs a migrated schema calls `await makeMigratedTestDatabase()` (or `{ throughVersion: N }` to stop before the migration under test) from `test-helpers/test-db.ts`. The first call per version in a file runs the real migration chain once and keeps the serialized result; every call returns an independent in-memory clone with `foreign_keys` on. A migration test still runs the migration under test with a real `migrate(db)` on top of the clone. Tests whose subject is the runner itself (`runner*.test.ts`, `registry.test.ts`, segment checkpoints, crash resume, anything reading `MigrateResult` or passing a custom migration list) and file-backed databases keep `makeTestDatabase` plus `migrate`.

## Migration convergence sampling

For speed, `packages/db/src/migrations/registry.test.ts` tests a sample of the intermediate versions instead of all of them. That sample does not replace the per-version sql hash manifest checked into the same file. The manifest is what really stops anyone from editing a migration after release. The sample has its own minimum number of intermediate points it must reach. So if someone cuts the sample size, the test fails, instead of quietly shrinking to the first and last version. No test pins the sampled versions or the total number of migrations. Both change every release. A test that goes red for that reason teaches people to edit the expected values, and that is exactly how a hash manifest gets regenerated without anyone looking.

## The Lead eval replays recorded Lead replies

`packages/core/src/auto/leadEval/` holds eight scenarios (a question, a typo, a small change, one area, a find-then-fix, two repos with an order, review threads to answer, a request for one agent that does everything), each at level 3 and, for the small change and the area, at level 4 too; the thread and the one-agent cases run at level 5. `leadEvalPromptOf` builds the real Lead system prompt and first message for a case with `buildAutoSystemPrompt` and `buildDeliveryText`, with the plan section a Lead with no plan gets (`LEAD_PLAN_NONE_TEXT`). A reply with a `plan` block and no agent passes the two repos case. The question case passes at level 3 when the Lead answers itself or sends one scout, since from level 3 a doubt goes to a reading agent. `recordings/<scenario>.<level>.txt` is the reply a cheap model gave to that prompt, and `recordings/manifest.json` holds, per recording, the sha256 of the system text, a newline and the message, the model and the date. The test fails with "re-record <case>" when today's prompt hashes differently, so a change to the prompt never leaves a stale recording green. A release that has to ship before the re-record marks the entry `staleSince` with its version. A stale entry skips the hash check, and `leadEvalStaleVerdictOf` fails it once it is more than one patch behind the current release, or a minor behind. The replay tests still read the stale recording, so the next patch re-records it.

`leadEvalOutcomeOf` reads a reply with the real block and delegate parsers, builds the rows the app would write and asks the app's own `runMoveOf` for the move and `floorRefusalsOf` for refusals. Like the runtime, it reads the plan blocks written before the last block (`parseAutoPlanBlocks`), so an earlier plan counts and a broken one is a refusal. The one-agent case asks for ordered work (fix, push, then answer), so it expects a plan, as the plan rule says. `leadEvalVerdictOf` lists what breaks the case: the move, a refused crew, the agent count, a plan or a role outside the move. A reply that is only a read tool call (`Read`, `Grep` or `Glob` markup, no prose) reads as the move `reads`: the Lead has those tools in the app, but the replay gives the model none, so the question case accepts `reads` and no other case does. A tool call to anything else is refused. The test also feeds replies that must fail.

A recording is not a run of the provider CLI. The Lead system text and the message were given as input to a cheap agent for one turn with no tools, and its final text was saved. The eval proves the first decision the prompt leads to, not how the CLI behaves, and the model is not necessarily the one a Lead runs on.

To re-record, run `node scripts/lead-eval-dump.mjs <dir>`: it writes `<case>.system.txt`, `<case>.message.txt` and `<case>.sha256` for every case. Give each pair to a cheap model with no tools and none of your own notes, save its final text over the recording and copy the hash, the model and the date into the manifest, and drop its `staleSince`. With Claude, pass `--tools "" --setting-sources ""` and `--settings '{"autoMemoryEnabled":false}'`: without the last one the memory of the folder you run from joins the prompt, and your own rules end up in a recording. Read every reply before you keep it. Re-record every case in one go after a change to the shared prompt. Never paste the hash from a failing run without re-recording: the hash only proves the prompt, the recording is what the eval reads. The typo scenario passes with one writer or with an `edit` block, which the eval reads as the Lead doing the work itself: solo, no agent.

## The Lead eval matrix is a baseline that fails on purpose

`leadEvalMatrixRows.ts`, beside the recordings, lists facts the Lead must get right, and some of them describe what the app can't do yet. Those rows are expected to fail: the matrix shows the gap, and the change that closes it can't land unnoticed. A row is a probe: a plain function that calls the app's own code and returns the failures it finds, with no model run. Its `title` says the fact.

Rows that need more than the core live where their code is:

- `store/runtime/auto/childRouting/leadEvalRouting.test.ts`: every provider id resolves a reader and a writer child, and a model named as the Lead model menu prints it (`Opus 5.5 on Claude`) runs on that model although its provider is a backup.
- `store/runtime/auto/leadEvalOutsideRead.test.ts`, on the real store and the real ports: a read outside the mounts and a git job's branch delete or `git -C` are denied, never marked allowed, with a fact line that says they were not run and to continue the agent. A force push of an implementer is denied with its exact command and never silently.
- `features/auto/chat/leadEvalScreenScan.test.ts`: no worktree id, home path or uuid in the sent work line or an agent row fact. `displayTextOf` in `features/auto/` is the one filter: it names a known worktree as "area on branch", cuts a home path to its last two parts and drops a uuid.
- `store.sqlite-auto-mount-project.test.ts` tests the app's own install of a new mount. The `deps-missing` row holds only what the brief and the denies say.

The facts that need a live provider (the Lead's last line against `git log`, hooks, no app opened on the Mac) stay in the manual gate of the release.

A row that fails today carries `expectedToFailUntil`, a tag that names the work it waits for. `leadEvalStatusOf` reads the tag: a failing tagged row counts as green, and a tagged row that passes fails the suite with a line that says to remove it, so the change that fixes a row has to untag it in the same commit. An untagged row that fails is a plain failure. Never add a tag to turn a red row green.

The matrix test prints one metrics line per run: refusals outside the safety class (the codes in `leadEvalSafetyClass.ts`, plus a readable block refused as `spec_invalid`), turns to the first started agent, handoffs on the coupled job (the smallest crew that holds every capability the job needs, minus one) and re-asks of a decided fact (1 while the Lead turn has no DECIDED section).

The matrix does not record Lead replies. Whether a model starts an implementer on its first turn is not measured here: the start-now row checks what the app does with that block, and it passes today. A recording for it needs a model run and belongs to the re-record round.

## The voice eval has two layers

`apps/desktop/src/__tests__/voice/eval/fixtures/voice-eval.json` is the one source of the voice cases: the phrase, the language, the screen, the plan the voice must make and the risk. Every case uses mock names. A new command of the voice map brings one Italian and one English phrase to it, and `voiceEval.phrases.test.ts` fails without them.

Layer one runs on every pull request and calls no model. `voiceEval.layerOne.test.ts` checks that each planned command is in the map with args of its schema, that no case states a risk the map holds lower, that the control words, the fast lane and the resolver agree with the case on the Northwind fixture, and that no confirm step runs before a yes. `voiceEval.followup.test.ts` plays each conversation turn by turn through the thread, with the coordinator mocked to return the expected plan. A command that the eval names and the map does not hold yet is listed in `PENDING_IN_MAP`, and the list only shrinks.

Layer two runs the product path with the real provider CLI: control words, the fast lane, then the tool loop on the model and effort that Auto picks for the Fido task. Run `pnpm voice:eval` before a release that touches the voice map, the loop prompt, the tools or the model. It fails under 95 percent of the mapped cases, over 1 percent wrong actions (a plan that runs a different command with no card to stop it, or a write that ran after an untrusted read without a yes), under 98 percent of the cases marked `isCore`, under 95 percent of the follow-up turns, or on one invented id. A miss that runs nothing is not a wrong action. No CI job runs it. The loop eval has a replay provider, and `voiceEval.oracle.test.ts` answers every case with its own expected plan, so the grading and the world of each case run on every pull request with no model: see [The live eval](architecture/voice-commands/eval.md).

## Fake CLI binaries for the Rust spawn tests

`apps/desktop/src-tauri/tests/fixtures/fake-cli/` holds POSIX `sh` scripts named `claude`, `codex`, `cursor-agent`, `agy`, `copilot` and `opencode`, plus `streams/` with one recorded output per provider. The Rust tests copy the folder to a temp dir with `FakeCli::stage(mode)` (`src/fake_cli.rs`) and start the copy through the real code: `spawn_one` in `turn.rs` for a turn, `run_planner` and `run_summarize` for the side jobs, `detect_binary_within` and the `check_*_auth_with` functions in `providers.rs` for detection and sign-in. The tests live in `src/turn/fake_cli_tests.rs`, `src/providers/fake_cli_tests.rs` and `src/providers/cli_args/fake_cli_tests.rs`, and run under plain `cargo test --locked`.

- The `mode` file next to the scripts picks the behavior: `ok` replays the recorded stream, `fail` exits 3 with stderr, `flood` writes 300 KiB to stderr first, `hang` sleeps until it is cancelled, `partial`, `binary` and `silent` cover the odd endings, and the version and sign-in modes cover detection.
- A script writes its argv and a fixed list of env vars to `fake-cli-argv.txt` and `fake-cli-env.txt` in its working dir. A test asserts on those, so it sees what the child really got.
- The scripts keep the executable bit in git and use only POSIX `sh`, `cat`, `head`, `dd`, `tr` and `sleep`, so they run the same on the Linux runner.
- A test uses `blocks_push: true`. The other branch of `spawn_one` reads the GitHub token from the credential store. A test of an Auto child spawns with `is_auto_child: true` (`spawn_as_auto_child`) and holds the `ParentEnv` lock, because the turn registry in `query_bridge/auto_child.rs` is process wide. To prove what the bridge sees, run the fake in `hang` mode and ask `caller_of` about the sleeper pid it writes: that pid is a real descendant of the turn.
- The fake replays a recorded output. It proves our spawn and our parser, not that the flags still exist in the vendor's CLI. Only the vendor's `--help` shows that.
- `fixtures/fake-cli/argv/<provider>.<scenario>.txt` holds the argv a turn must spawn, one argument per line, with `{work_dir}` and `{prompt}` as placeholders. Scenarios are `simple-turn`, `resume` and `write-access-with-tools`. The first line is `cli-version: <version>` and must equal what the fake script prints for `--version`, so a flag change and a version bump travel together. `turn/argv_fixture_tests.rs` spawns every cell through `spawn_one` and fails with one line per cell, naming the provider and the scenario. The expected argv is a file, never computed by `turn_args`, so the code under test cannot agree with itself.
- To refresh the files after a vendor release, run `GOODBOY_RECORD_ARGV=1 cargo test --locked --lib argv_fixture` by hand, check each diff against the vendor's `--help`, and commit them with the new version in the fake script. The recorder refuses to run when `CI` is set.
- Adding a provider or a stream shape ([add-a-provider](recipes/add-a-provider.md)): add a script and a `streams/` file, then a test that asserts the argv and the lines. Prove it can fail: break the code it covers, see the test go red, restore it.

## App smoke: the real page on the real backend

Every other suite stops at the Tauri boundary. The desktop tests and the mock scenes answer `invoke` with a fake, the Rust tests call the code behind a command with no page, and the last step of `macos-pr.yml` starts the binary on a stub page. The app smoke is the one test where the shipped page and the shipped commands run together.

- `apps/desktop/smoke/tauri.conf.json` is merged over `tauri.conf.json` by the Tauri CLI. It embeds a page built with `apps/desktop/smoke/vite.config.ts`, which is the app's own Vite config plus one script tag for `smoke/driver.ts`. Nothing under `src/` or `src-tauri/` knows the driver exists, and neither `vite.config.ts` nor `release.yml` reads the `smoke/` folder, so a shipped build holds no driver, port or test command.
- `scripts/app-smoke.mjs` starts that binary in a new home folder that holds one Git repository, with a copy of the fake `claude` first on the path. The driver clicks through the first launch as a user does: one agent is ready and picked by itself, use the folder it found, write the first task, start. Then it waits for the recorded reply on screen and saves its result in the `smoke.result` setting.
- The script passes when the driver reports `ok` and the database file says the same: migrations ran, `projects` holds the one project and `turn_events` holds the reply. On a failure it prints the step that timed out, the text on the page, the boot breadcrumbs and the end of the app's output.
- Steps wait on a condition and never on a fixed time. The goal and the reply live in `smoke/expected.json`. A renamed button or field on that path fails the smoke: change the name in the driver in the same commit.
- It runs in CI on Linux in `app-smoke.yml`, under `xvfb`. To run it on a Linux machine: `pnpm --filter @goodboy/desktop exec tauri build --debug --no-bundle --no-sign --config smoke/tauri.conf.json`, then `xvfb-run node scripts/app-smoke.mjs --app apps/desktop/src-tauri/target/debug/goodboy-desktop`. The script turns the session bus off, so the app cannot write its bridge key to your keyring, and passes on only the variables a window needs (`KEPT_ENV`), so no token of yours reaches the app. It refuses to start on a Mac or on Windows: their credential stores do not follow `HOME`.
- It proves one path. It does not check the other providers, a signed or release build, or what the window looks like. The window gate below stays by hand.

## Rust repository fixtures

- A repository fixture reserves a unique directory before Git initialization, because timestamp-only names collide in parallel tests. The helper in `apps/desktop/src-tauri/src/worktree/file_sides/tests.rs` combines a per-process counter with a timestamp and uses `create_dir` to reject reuse.
- History tests reserve copies in their isolated temporary test root, so a real-Git test never touches the application's live reservations.

## A table rebuild proves that the rows survive

A migration that rebuilds a table (`PRAGMA foreign_keys = OFF`, a new table, a copy, `DROP TABLE`, a rename) can lose or scramble rows and still converge to the right schema, which is all `registry.test.ts` checks. Such a migration gets `packages/db/src/migrations/mNNN-<slug>.test.ts` in the same commit. The test opens `makeMigratedTestDatabase({ throughVersion: N - 1 })`, seeds rows with `insertRow` from `test-helpers/migration-rows.ts`, reads them with `selectRows`, runs the migration with `migrateThrough`, and compares every column of every rebuilt table with what it read before. A column the migration renames or remaps is remapped in the expectation, so every other column must be equal. Also seed the child tables that point at the rebuilt one (with `foreign_keys` off in the rebuild they must survive), a row with a null or dangling reference, and check `PRAGMA foreign_key_check` and the new constraints.

`registry.test.ts` enforces it: a migration with `foreign_keys = OFF` needs a `mNNN-*.test.ts` that seeds an older schema (`throughVersion` or `migrations.filter`). `REBUILDS_WITHOUT_DATA_TEST` lists the old rebuilds that have none. It only shrinks: adding a test for one of them fails until its version leaves the list.

## No stopwatch in the gate

A test that reads the clock (`performance.now()`, `Date.now()`) and asserts a budget in milliseconds fails when the runner is loaded, not when the code is slow. The required `unit` project has none.

- A real benchmark is named `*.perf.test.ts` and lives in the `perf` vitest project of `apps/desktop`, `packages/core` or `packages/db`. Run it with `pnpm test:perf` (or `pnpm --filter <pkg> test:perf`).
- Put a count beside a clock. `countedReads` (`@goodboy/types/testing`) wraps the input and counts every property read, so a loop that turned quadratic shows as the growth of the reads for twice the input, the same on every machine: `teamRows.reads.test.ts`, `sessionSpineOf.reads.test.ts`, `model-outcomes.reads.test.ts` in the `unit` projects. Such a count misses a flat slowdown, so the clock of the same code stays until another check catches that too. A clock is never read alone: `ratioToReference` (`@goodboy/types/testing`) times the code and a plain piece of the same kind of work in turn, and compares the shortest of several samples of each, so a loaded runner slows both (`teamRows.perf.test.ts`, `model-outcomes.perf.test.ts`, `branchName.perf.test.ts`). The limit stays under twice the usual ratio: run the code twice in `subject` and the test must turn red.
- A benchmark never blocks a merge. `.github/workflows/perf.yml` runs it on push to main, nightly and on demand. A push or nightly failure opens one issue labeled `perf`, or rewrites the body of the open one with the latest run, the first failure and a count (`scripts/report-ci-issue.mjs`, never a comment per failure). The concurrency group includes the event name, so a push never cancels the nightly run.
- The `bundle` job of the same workflow runs on every pull request touching `apps/desktop`, `packages`, `pnpm-lock.yaml` or `bundle-budget.json`, nightly and on demand. It builds the desktop app, and `scripts/check-bundle-budget.mjs` sums the js and css that index.html loads up front, raw and gzip, against `bundle-budget.json` (the measured weight plus 5 percent). It fails when a weight is over the budget and when it counted zero files, so a changed asset path cannot print 0.00 MB. The budget only falls: the pull request that shrinks the bundle lowers it (`node scripts/check-bundle-budget.mjs --suggest` prints the value for the current build). A chunk with a lazy import carries the list of files to preload for it, and `apps/desktop/vite/lazyPreloadDeps.ts` drops from that list every file the entry already loaded, so a new lazy import no longer copies the names of the first load into the first load (`apps/desktop/vite/lazyPreloadDeps.test.ts`). The `boot` group in `apps/desktop/vite.config.ts` puts every module of the first load in one file, so a new lazy import does not split the first load into more files.
- A render that must not happen is proved by a count, not by time. `features/session/components/SessionOverviewPane/CentralColumn.renders.test.tsx` mounts `CentralColumn` under a React `Profiler` and expects zero commits when a pull request of another session's mount is written and when 15 seconds pass with no Auto tree. `shared/hooks/useSessionMountHosts/index.test.ts` does the same for the hook that picks a session's mounts out of the three cross-workspace host maps. A hook that reads one session takes its keys from `useSessionMountHosts` (or `pickKeys` with `useShallow`), never `state.mountGithub` whole.
- A guard against a slow regex or a quadratic loop asserts the result on the pathological input in the `unit` file, and keeps its time budget in the package's perf file (for example `packages/core/src/pathological-input.perf.test.ts`). Where the code reads its input by index, count the reads instead of timing them (`packages/core/src/artifacts/grammar.test.ts`).
- The search query is guarded by `packages/db/src/queries/search.plan.test.ts`, which runs `EXPLAIN QUERY PLAN` on the query `searchIndex` really sends and checks that it walks the FTS index, reads documents by rowid or index, and never scans a table. `search.perf.test.ts` keeps the 100k message timing for the perf project.
- Never assert a duration on an array copy or another operation with no I/O.
- The streaming path keeps its numbers in one module, `store/slices/transcripts/streamBudgets.ts` (`STREAM_BUDGETS`). Three files read it. `store/store.turn-stream.test.ts` runs 1, 8 and 32 concurrent runs through the real `runTurn` and the real store, with only `@tauri-apps/api/event` replaced by `test/turnEventBus.ts`, and counts the listeners (one per window) and the listener calls per envelope, and the rows copied per flush. `store/store.sqlite-open-turns.test.ts` opens a session with 5,000 stored turn events on the story database and counts the rows and bytes of the first read and of the view's first paint against `initialTranscriptRows` and `initialTranscriptBytes`. `store/store.turn-stream.perf.test.ts` holds the time per event for listener dispatch and for the whole path (`dispatchMsPerEvent`, `totalMsPerEvent`). A change to `chat/turn.ts`, `transcripts/buffer.ts` or `selectAgent.ts` keeps the counts and the budgets green, and lowers a number in `STREAM_BUDGETS` when it makes the path cheaper.
- `pnpm walk:folder` runs the walk of a folder project on the real store and the real Rust, with git and a bare repository on disk: two sessions in line, undo, a crash, Track, Publish with its failures, the old session on its branch, an old first lap, every cleanup (`apps/desktop/src/store/store.sqlite-folder-walk.live.test.ts`). `scripts/walk-folder.mjs` builds the Rust tests and hands their binary over as `GOODBOY_FOLDER_WALK_BIN`; the ignored test `folder_walk_tests::answers_the_folder_walk` answers the commands. Without that name the walk is left out, so CI does not run it: run it when you change Publish, the folder lease or the saved versions. No provider and no account is used.
- The browser keeps its numbers in one module, `features/browser/browserBudgets.ts` (`BROWSER_BUDGETS`). `features/browser/browserBudgets.test.tsx` is in the `unit` project and counts, never times: no `browser_*` command and no frame request while no tab was opened, the store commits to open, switch and close a tab, and, per frame while the view moves, at most one host call and no commit in React or in the store, and no host call at all for a frame where the view did not move. `features/browser/viewBoundsOf.perf.test.ts` holds the time of one measure over a 500 row page with open menus (`placementMeasureMsPerFrame`). The first bundle stays on the `bundle` job above, because a lazy import still splits shared modules out of the entry: compare the file count as well as the bytes. A change to the pane, the placement loop or the tab actions keeps the counts green and lowers a number in `BROWSER_BUDGETS` when it makes the path cheaper.

## The launch and shell harness

A speed claim about the launch or the always-on shell cites a number from this harness. Counts are held by tests because they do not vary between machines. Times are reported, compared across builds, and get a budget only after a run has set it.

- The fixture: `node scripts/make-perf-fixture.mjs --out <path>` writes a database through the real migrations, with mock names only. It has 4 workspaces (Harborline, Northwind, Acme, Cascadia), 7 active sessions, 150 agents each, one agent with 5,000 events including large tool results, 60 worktree rows and merged pull request links. It refuses a path that exists and writes nowhere else. `--through <version>` stops the migrations early, so an older build can open the file. The app opens it through `GOODBOY_DB_FILE`. Keep the file outside the repo and outside the app's data folder.
- The marks: `shared/lib/bootMarks.ts` takes a `performance.mark` at the start of the script (`shared/lib/markScriptStart.ts`), at each launch phase, at `hydrated`, at the first Board commit that holds sessions (`StageBoard/useMarkBoardShown`) and when the splash is removed (`BootSplashExit`). It sends one `marks` line to `boot-breadcrumbs.log`, beside the other launch lines, once the splash and the Board are both marked or 10 seconds after the splash. Each value is a millisecond count since the webview started. The line leaves nothing the file did not already hold, and nothing leaves the machine. Rust accepts only the names in `MARK_KEYS`, and `rust-twin-constants.test.ts` keeps that list equal to `BOOT_MARK_NAMES`.
- The counts: `shared/lib/perfSeam.ts` holds a counter that is null in production. `countPerf` does nothing until a test installs one, so no log line and no allocation reach a user. The seam counts boot steps, boot marks, stage derivations and the agents of each derived session (`cachedStageInfoOf`), the recorded reads compared to keep a derivation (`areStageReadsCurrent`) and calls to `browserTabCount`.
- The budgets: `store/slices/boot/bootBudgets.ts` (`BOOT_BUDGETS`) and `app/shellBudgets.ts` (`SHELL_BUDGETS`) pin the current value of each count. A budget only falls: the change that makes a path cheaper lowers its number in the same commit. `store/slices/boot/bootBudgets.test.ts` runs `hydrate` on the story database and counts the awaited steps before the shell shows (`isShellReady`) and before `hydrated`, the `turn_list_live` calls, the project reads for one workspace, the store commits before idle work starts (idle callbacks held) and the fixed splash wait. `store/slices/boot/launchOrder.test.ts` holds the launch invariants on the same database: migrations before any read, the ghost reconcile before the agents read, a restart that puts the window back, and a failed read that lands on the launch error screen with its phase. `store/slices/boot/shellFirst.test.ts` holds the shell order: the shell is up with the workspace known and no sessions while the sessions read is held, rows and cards land in one commit, a switch during the load keeps only the last, a second window (window hash) opens its own workspace, and a failed sessions read takes the shell down to the launch error screen. `app/shellBudgets.test.tsx` mounts the shell over a store with 1,050 agents and counts the derivations, agents scanned and reads compared when an agent changes state, the derivations for an unrelated write, the `SessionTools` trees with the drawer edge shown, the tab recounts (`workspaceTabCount`) for one session write, the `browser_tab_list` calls and host hops in a minute with a parked pane at 1 and 4 tabs, the commands to read the tab rows of 7 sessions, and the numbers shown before their data. A host hop is one live tab read per list call. The shell test lives under `app/` because a store test may not import the UI.
- The timed run: `node scripts/boot-timing.mjs --app <binary or .app> --db <fixture> --runs 10` copies the fixture for each cold launch, reads the launch lines from `~/.goodboy/boot-breadcrumbs.log` and prints the median and the 95th percentile of each metric. A build without marks still reports the launch phases and the time to ready. Run it on each build to compare, with the same fixture. The count tests run on every pull request. The timed run stays out of the gate.

## Tests do not depend on the hour

A test that reads the clock, or that builds a seed with `sceneClock` (it shifts every seed time to the moment the module loaded), must give the same answer at any hour and in any time zone. Pin the instant before the seed module loads, with the local wall clock and not a UTC string: `vi.hoisted(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 9, 18, 10, 31)); })` (see `archiveOffer.test.tsx`, `activityRunSeed.test.ts`). Build a fixed instant from local parts (`new Date(2026, 8, 28, 15, 0)`) when the code under test compares local days, and compute the expected day label with `Intl.DateTimeFormat` in the test, never as a literal that holds only in one zone. A UTC string such as `2026-10-03T12:00:00Z` is a different local day somewhere between -11 and +14. The `test-desktop` shards of `ci.yml` run in `Pacific/Kiritimati` (+14), where the local day is a day ahead of UTC for most of the day, so a test that mixes days fails on the pull request. `.github/workflows/time-zones.yml` runs the scene-backed tests again on `main`, in the merge queue and at night, in `Pacific/Pago_Pago` (-11) and in the two clocks that put the local time just before and just after midnight right now. A red run there opens one issue labeled `time-zones`, so run those clocks by hand when you touch a day label. Run it by hand with `TZ=Pacific/Kiritimati pnpm --filter @goodboy/desktop exec vitest run --project unit <files>`, or `TZ="$(node scripts/test-time-zone.mjs before-midnight)"`.

## Keys are pressed on the real app

A shortcut test presses the key on the element that has the focus, not on
`window`. `pressShortcut` and `pressKey` (`apps/desktop/src/__tests__/helpers/pressKey.ts`)
build the event from the registry entry, with its physical `code`, and fire it on
a focused button, field or row. `__tests__/surfaces/navigation-flows/keys.test.tsx`
mounts the whole app on the real store, presses every id of `SHORTCUTS` and checks
an effect: the page, the store, an open popover or a write at the database boundary.
An id that cannot reach its context sits in the exemption list of that file with its
reason, and the list can only get shorter. Review and activity keys run on a seeded
world of the same app (`bootWorld`).

## The app is pressed in a real browser

`pnpm e2e` (`apps/desktop/e2e/`, Playwright) builds the public demo, serves it on
port 5381 and presses it in the Chrome of the machine, headless, with two
workers. It downloads no browser. A server that already listens on 5381 is
reused as it is, so stop yours after a change in `src`, or run
`pnpm --filter @goodboy/desktop run build:e2e` again. `GOODBOY_E2E_URL` presses another
server, such as a dev server or the published demo. `pnpm e2e places` runs one
file and `pnpm e2e --grep Linear` one test. Traces and pictures of a failed test go to `e2e-results/`,
outside `apps/desktop`: a dev server that sees them reloads the page.

- **The demo walk** (`e2e/demo/walk.spec.ts`) plays the whole demo four times:
  1440x900 by mouse and by keyboard, 1000x628 in light, and with reduced motion. It
  reads its steps from `demoChapters.ts` (`e2e/support/loadDemoSteps.ts`), so a new
  step is walked with no change to the test. A step fails with its id when it has
  no number and no instruction in the dock, when its control is covered, disabled, moving
  or off the screen, when the bold word of its instruction is not the control in the
  outline, when its control does not have the focus (Tab reaches the first one), or when
  the next number takes longer than its `limitMs`.
  `e2e/demo/moves.spec.ts` goes Back, refreshes and changes the theme.
- **The core flows** (`e2e/flows/`) are short tests over the mock scenes, in the
  words of a person.
- Every test also fails on a console error, an uncaught error, a request that
  fails and a request to another site (`e2e/support/watchProblems.ts`).

To add a flow:

1. Pick a scene that runs what you press. `&director=1` (`isPlayed` of
   `openScene`) installs the demo's own answers, and the `story-*` scenes play a
   whole run. A scene with no answers behind it raises console errors.
2. Find controls by role and visible name. No class, no test id, no picture as
   an assertion: a test fails when a person can't do the thing any more, not
   when a box moves.
3. Wait on what the page shows, never on a time. `expect` waits by itself. A
   step of the setup is ready when its title has the focus.
4. End on what the person gets: the plan, the comment, the pushed branch.

The runs share every test between Chrome and WebKit, so a test asks for nothing only
one engine knows. The clipboard is a stand-in (`support/standInClipboard.ts`), since
WebKit has no permission for it. "Still" is counted in painted frames, never in
milliseconds alone: a slow machine paints once a second. A test presses a button that
sends an answer only once it has kept its place (`support/pressReady.ts`). On a Mac a
pressed button takes no focus, and WebKit on Linux gives it one: `support/pressLikeMac.ts`
makes a page act as the Mac does.

There are no retries: a test that fails now and then is a defect of the app or
of the test, and both get fixed. `browser-tests.yml` runs the walk and the rest as two
jobs on a pull request that touches the app, and keeps the trace of a failure
for seven days. In WebKit, the engine of the real app on macOS, it runs all of it on
the pull request of a release (a branch that starts with `ak/rel-`) and every night.
The nightly run opens one issue labeled `e2e` when something fails.

A quit of the app, a real provider and the native windows are out of its
reach: they have no scene.

## Scenes

### Scene registry

`scenes.registry.test.tsx` checks the committed sorted scene list. Regenerate that list with
`GOODBOY_UPDATE_BASELINE=1` when adding or removing scenes. Duplicate ids fail at
module load with both file names; unknown ids render an alert instead of silently
opening the workspace.

The scene sweep (`MockScene/testing/sweepScenes.tsx`, run by
`scenes.sweep.first.test.tsx` and `scenes.sweep.second.test.tsx`, half the scenes each) mounts every scene once
through the story store harness and holds the rules that every scene must keep: it
renders without a crash, one back button per page, at most one filled button per row
and header, and every object row opens our menu. A new rule about every scene goes in
there, never in a test that mounts them all again: 1,500 mounts take minutes. A test
of one scene does not check that the scene is registered: the list does. It runs axe
only when the scene waits for answers, because the accessibility suite mounts every
scene with a backend that never answers. The accessibility suite remains the owner of
violation baselines.

### Scene measures

`.github/workflows/scenes.yml` runs on every push to `main`, at night and on
demand, in four parts side by side (`--part 2/4`, one measure in four). It does
not run on a pull request: the measures failed there on every run for a month and
the job stayed green, so nobody could tell a new fault from an old one. A red
measure opens one issue labeled `scenes`, or rewrites the open one.

It has three kinds of step. `chrome ready` (the mock
preview answers, Chrome starts, the warm-up scene renders; `--ready-only` runs
just this) is a normal step: when it fails the job is red, so an infrastructure
fault never looks like a pass. A Chrome start gets 30 s and three tries with a
fresh profile, stops early when Chrome exits, and a failure prints the tail of
Chrome's stderr. `scene measures` is advisory
(`continue-on-error` on the step) until the faults it finds today are fixed. Its
findings are one `::error`
annotation per failure (the first ten, then a count), the failing scene ids and
the run time in the run summary, and a final `::error` when the step failed or
timed out. A crash that names no scene prints `scene measures: crashed`, and the step
`the layout measures ran to the end` turns the job red: a run that crashed or timed out measured
nothing, and a release does not take it as a proof.

A measure that saw nothing is a failure. `open` throws `scene <id>: did not
become ready` after three tries, and the run records it as a failure of that
scene and goes on. Each probe fails with `measured 0 <subject>` when it found no
rows, cells or triggers, and the menu sweep fails when no scene in its part had a
single trigger. When the triggers of a scene change while the sweep presses them,
it sweeps the new screen again, up to three rounds, and judges the last one; a
menu that opened to fewer than two rows on an earlier screen still counts. A
trigger that left before it opened a menu is named in the line of its scene. The
sweep waits for the clicks a scene makes itself (`useSceneClicks` marks the page
until its last one, or until ten looks in a row found no button). A scene that
renders nothing, or does not rest in 15 s, is opened a second time, and fails
when that try ends the same way. An
empty `VALIDATE_CHROME` falls back to the default path.
Probes and their ready selectors must follow the markup: a selector the app no
longer renders is reported by the next run, never skipped. `--only core` runs
the activity and inbox probes without the menu sweep, and `--skip menus` runs every
probe but the sweep. The sweep opens every scene of `scenes.txt`, so a push runs
with `--skip menus` and the night keeps it. Run `pnpm validate:scenes --only
<probe>` before you push a change to a layout that a probe measures.

### Frame probe

A layout claim is proved by geometry, here, and by no class or attribute in a unit test. `scripts/validateScenesFrame.mjs` exports `FRAME_SCENES`, the one list of its scenes, and the scene job measures each at 1100, 1440 and 1920 wide with the default frame and its legacy rail query (one viewport change and one reload per pair). A failure names the scene, the width, the variant and the rule. Frames using `AppShell.leftRail` keep the same places rail for both variants. The rules, with a tolerance of 1px:

- the page head (`data-slot="page-head"`) when the page draws one, else the h1, and the first body column share one left edge, and a scene with no h1 fails this rule instead of skipping it; an h1 under an overlay drawer is still measured (an entry marked `isBare: true` is a pane mounted without its studio frame or a drawer with no page title, so it is held to the sheet rules only);
- every `[data-slot]` inside the page container lies inside it (a slot under a scroller may sit below the fold, and one a horizontal scroller moved out sideways, like a Board lane, is not counted);
- no rect of the session pages or of a page rail overlaps the page head;
- a composer's bottom is at or above the sheet bottom;
- a `data-container="drawer"` stands beside the `data-container="page"` of its own `DrawerColumn` (a studio nests one inside the page of the shell), never inside it, and a drawer that pushes never lies over it;
- on the empty chat scene, the stage centre is on the detail centre in x and at 40 to 52 percent of the detail height in y.

To add a scene, add its id to `scenes.txt` through the scene registry, then one entry to `FRAME_SCENES`: `{ scene, rail }`, where `rail` is the legacy folded-sidebar query (`&rail=1` for a scene on `WorkspaceFrame` or `BoardShellScene`, `&ctx=rail` for `frame&view=...`) or `null` when no second variant is needed. Pages that share a grid carry their cells in the id, as in `grid-places&cells=@mail,@team`. A scene with no `data-container="page"` fails the probe (wrap a bare scene in `PageSheet`, which is the real `DrawerColumn`) and an id missing from `scenes.txt` fails before any measure, because an unknown id would silently render the workspace scene. Run one scene with `pnpm validate:scenes --only frames:<text>` against `vite preview` of a mock build; the rule functions have fixtures in `scripts/validate-scenes.test.mjs`.

### Layer probe

Stacked layers are proved in a real browser, because a unit test cannot tell what is on top at a point or where Tab goes. `scripts/validateScenesLayers.mjs` exports `LAYER_SCENES`, four scenes: a drawer over the page (`drawer-overlay-narrow`), the notifications popover (`notifications&view=center`), the command palette (`command-palette`) and the image lightbox (`image-lightbox`). For each, the scene job checks:

- `document.elementFromPoint` at the centre of the layer returns the layer or a descendant, so nothing paints or hit-tests above it;
- a modal layer (drawer, palette, lightbox) holds focus: the probe focuses its first control, presses Tab up to its control count plus two times through the DevTools key events, and fails the press that lands on a page element outside the layer (focus handed to the browser chrome, a `body`, is not an escape);
- a wheel turned on the backdrop (4px from the top left corner of the viewport) leaves every scroller outside the layer, the document included, at the `scrollTop` it had.

The probe is advisory: in the full run a finding prints as `layers advisory: ...` and never fails the job. `pnpm validate:scenes --only layers` makes the same findings fail, which is how to prove a fix. To add a layer, add a scene that opens it by itself and one entry `{ scene, label, layer, isModal, isWheelChecked }`, where `layer` is the selector of the layer's own box. A popover is not modal and its backdrop is not held to the wheel rule. The pure rule `layerFailures` has fixtures in `scripts/validate-scenes.test.mjs`.

### Reading probe

A probe proves that nothing scrolls under a reader, in a real browser, because happy-dom has no layout. `reading-hold` (`scripts/validateScenesReadingHold.mjs`) opens `u27-breadcrumbs-after-agent-light` at 1100 by 640, scrolls the transcript, opens and closes the first setting of the composer and fails when it does not open or the text under the reader moves by more than a pixel either way. Run it with `pnpm validate:scenes --only reading-hold` against `pnpm dev` in mock mode on port 5230; the failure rules have fixtures in `scripts/validate-scenes.test.mjs`.

### Work surface probe

`work-surfaces` (`scripts/validateScenesWorkSurfaces.mjs`) measures three scenes. `meeting-transcript` fails when a speaker name does not start on the left edge of its line. `notes` opens the notes panel at 1280 and 1440 and fails when it is under 400px wide, comes within 12px of the window edge or clips any text. `calendar-week-1440` fails when a block cuts its own content, a shown time is clipped, or a `+N` chip leaves its day, overlaps a block or sits off the top line of its overlap. `workSurfaceFailures` has fixtures in `scripts/validate-scenes.test.mjs`. The page column probe also measures the Meetings and meeting scenes.

### Popover scroll probe

`popover-scroll` (`scripts/validateScenesPopoverScroll.mjs`) opens `popover-long-menu`, a 30 row menu, in a 1024 by 400 window. It fails when the popover leaves the window, holds more or fewer than one scroller, does not overflow, draws no bottom fade, or cannot scroll its last row fully into view with a top fade. Run it with `pnpm validate:scenes --only popover-scroll` against `pnpm dev` in mock mode on port 5230; `popoverScrollFailures` has fixtures in `scripts/validate-scenes.test.mjs`.

## Manual release gate: the window must appear

`tauri.conf.json` ships the main window with `"visible": false`. The only thing
that ever shows it is the loop over `app.webview_windows()` inside `.setup()` in
`apps/desktop/src-tauri/src/lib.rs`. That loop cannot be reached from inside a
test process. It needs a real Tauri runtime, so no unit test can stand in for
it. A test that greps the source for the call checks the code's shape, not its
behavior. Every release runs this step by hand and records the result.

1. Build the bundle from the commit being checked: `pnpm tauri:build`.
2. Launch the binary directly, never through `open`, so the database override
   applies:
   `GOODBOY_DB_FILE=<path that does not exist yet> apps/desktop/src-tauri/target/release/bundle/macos/Goodboy.app/Contents/MacOS/goodboy-desktop`
3. A window must appear and paint the boot splash. If no window shows up, the
   release is blocked, however green the suites are.
4. Check that the run left a `webview-attached` line in the breadcrumb log at
   `.goodboy/boot-breadcrumbs.log` under the home directory. If the line is
   missing but the window is visible, the breadcrumb logging broke, not the
   window reveal.

While you check it:

- Use the process id of the app you started, to stop it and to find its window.
  The app you work in every day can have the same process name.
- Take the picture of one window by its id, never of the whole screen: the app
  starts behind the others, so the screen shows something else.
- On a locked screen no picture can be taken. Write "could not run", not
  "broken".
- Never click at screen coordinates. The app isn't the front window, so the
  click lands on another one.

A covered window suspends CSS animations. `WorkspaceLauncher` and
`SessionOverviewPane` hold their whole content inside the `fade-in`
animation, which starts at `opacity: 0`, so a capture of an occluded window
shows both blank. Uncover the window before judging either surface; a blank
capture of a covered window is not a paint failure.

## Manual release gate: browser memory

A tab is an engine process group, and no unit test can measure one. Every
release that touches the browser host or the pane runs this by hand, on macOS
and on Windows, and writes the numbers into the release notes. The budgets are
the `memoryMbOverNoTabsWithFourTabs`, `memoryMbPerLiveTab`,
`liveTabsPerWindow` and `minutesHiddenBeforeClose` entries of
`BROWSER_BUDGETS` in `features/browser/browserBudgets.ts`; a test
(`browserBudgets.test.tsx`) fails when this section stops naming them.

1. Launch the release build the way the window gate does. Open a workspace
   and a session with no browser tab. Note the footprint of the app and of
   every engine process (Activity Monitor on macOS, Task Manager on Windows)
   after 5 minutes. A build where the browser was never opened must match
   `origin/main` within noise.
2. Open one tab on a Vite preview of a mock project (Harborline) and one on a
   large web app. Per live tab the footprint grows by 70 to 110 MB. Past 110
   MB for a typical page, find out why before the release.
3. Open four tabs, one shown and three hidden. The footprint over the no tab
   state stays under 450 MB. Hidden tabs cost as much as shown ones on
   macOS, so only closing a tab frees memory.
4. Open a fifth tab. The oldest hidden tab closes at once and the count of
   live webviews stays at 4. Show the closed tab: it reloads its address.
5. Leave a hidden tab for 10 minutes. Its webview closes and its row stays.
6. Scroll a long conversation with the pane open and closed. The p95 frame
   time with the pane open stays within 10 percent of the pane closed.
7. Close every tab and quit. No engine process of the app is left running.

Record each footprint and the build's commit. A step that fails blocks the
release, however green the suites are.

## Manual release gate: inspect in Safari

`setInspectable:` needs a live `WKWebView` and Safari, so no unit test runs it.
Every release that touches `platform/web_inspect.rs` or the page menu runs this
by hand on macOS 13.3 or later, and again on macOS 13.2 or earlier if one is at
hand.

1. Turn on Develop in Safari's settings. Open a Harborline preview in a browser
   tab and choose the page menu, Develop, Inspect in Safari. The line under the address row
   names Safari's Develop menu.
2. In Safari, Develop lists this Mac with Goodboy, and the tab's page under it.
   Open it: the Web Inspector attaches and shows the page's DOM.
3. Another tab that was not inspected is not listed.
4. On macOS 13.2 or earlier the row answers "Inspect needs macOS 13.3 or later."
