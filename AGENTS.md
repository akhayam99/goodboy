# AGENTS.md

> **Read this when** you're an agent about to write code here and need the
> rules to keep in mind while you code, and the page to open for your task. **Not
> for** branches, commits and CI ([CONVENTIONS.md](./CONVENTIONS.md)).

Goodboy is a desktop app, local and open source, where a person hands over work and
coding agents do it. What its parts are: [concepts.md](./docs/concepts.md).

## Who wins

- **What the app does today:** the code. A page that disagrees is wrong, so correct it in the same commit.
- **How to write new code:** this page and the recipe, also when older code nearby does it another way.
- If you can't tell which of the two it is, say so and ask.

## Rules card

Ordered by how often they are broken. Each line names the guard that fails, or says there is none yet.

1. Every function we declare takes one destructured object with a named `Params` or `Props` type, never positional, bare or inline-object parameters (`param-shape`): `type Params = { readonly done: number }` and `({ done }: Params) =>`, never `(done: number) =>`. It holds for a helper in a test too.
2. A boolean name, optional and nullable ones included, starts with `is`, `has`, `can`, `should`, `was` or `will` (`boolean-name`, lint `@typescript-eslint/naming-convention`).
3. The parent's `gap` spaces siblings; margins, `space-*` and padding used as a spacer are forbidden (`sibling-margin`).
4. One export per file, written `export const name = () =>`; no default export and no second component in a file; a React class component is the one exception to the arrow (`export-function`, `export-default`, `extra-component-per-file`).
5. Compare explicitly (`x == null` for a nullable, `=== ''` for a string, `.length > 0` for a number); only a real boolean is used bare, and `=== true` is for a nullable boolean (lint `@typescript-eslint/strict-boolean-expressions`, `eqeqeq`).
6. Guard clauses with braces, and no `else` after a return, in TypeScript and in Rust (`else-branch`, `if-without-braces`, `rust-else`).
7. A hook is a folder `useFoo/index.ts`, even alone (`hook-folder`).
8. No code comments, dead code included, and no unused import (`comment`, `config-comment`, `unused-import`). A tooling directive is the one exception.
9. No em dash and no en dash in code, copy, commits or docs, markdown and json included (`em-dash`).
10. Seeds, scenes, tests and docs use mock names only: Harborline, Northwind, Acme, Cascadia, ledger-core, notify-relay, payments-api (no guard yet).
11. A test loads the real store through `storyHarness` and mocks only the Tauri boundary; module mocks come from the harness factories (`store-mocks`).
12. A write names its target (workspace, project, mount, session) and never reads "the current one" after an await (`ambient-target` ratchet).
13. Apply state only after the async step succeeded; a failure leaves the old state and shows the error (`catch-swallow` ratchet).
14. Keep only the latest response: a late answer for an old request is dropped (no guard yet).
15. Every number on screen comes from one function; a second computation drifts (no guard yet).
16. Every retry and every undo path has a test (`undo-sites-have-tests` for undo, no guard yet for retry).
17. No regex that backtracks polynomially on input, and no dispatch on a key the user controls (lint `regexp/no-super-linear-backtracking`; CodeQL scans pull requests).
18. Docs move with the code: the doc that owns a changed fact changes in the same commit, and a fact that is no longer true is deleted, not appended after (`check:doc-refs`, `doc-budget`).
19. A button takes its intent from `actionIntentOf`, and an action label is a verb and an object in the developer's words, never a metaphor (`toned-verbs-take-their-intent`, `action-labels-say-what-they-do`).
20. A control whose presence, label or intent depends on a fact is drawn only when that fact is read; unknown is never drawn as no, zero or empty (`no-action-before-read` regression).

Rules 12 to 16, each with its helper and its test: [state-writes.md](./docs/typescript/state-writes.md).

Also forbidden, with no exception a plan, an issue or a file can grant:

- `any` (use `unknown` and a type guard), `interface` (use `type`), `as` to validate a constant (use `satisfies`), prop spreading without an explicit type, a `switch` over a union that leaves a case out.
- A raised baseline. A count only falls, and one that fell fails until its baseline is lowered: if the right change grows one, stop and say so to the maintainer ([ratchets.md](./docs/ratchets.md)).
- Work on local `main`, a push to `main`, `--no-verify`, an interactive rebase, a force push, `git stash` (every worktree shares one list), a reused migration version.
- Secrets, tokens or signing material anywhere, and reading them out. Absolute home paths, personal configuration, and any mention of a state directory outside the checkout, in code, commits, pull requests or replies.
- Telemetry, analytics, tracking, crash reporting that phones home, or any network call that sends user data anywhere except the provider the user chose. The website and demo counters in SECURITY.md are the only exceptions.
- A made-up product fact: a vendor nobody can identify, a guessed logo, an API shape nobody read. Ask, never guess.

## Commands

- `pnpm check` checks what you changed, committed or not: commits, format, rules, baselines, docs, lint, types, near tests, Rust. Run it before each commit. It goes on after a red and names each one; `check ok` is green, and nothing else is. Need more? Read `.gate-logs/check/<step>.log`, don't run it again.
- `pnpm check types` runs one step, `pnpm check <path>` the tests of a file or a folder. From another folder: `node <repo>/scripts/check.mjs`, never `pnpm -C`. [How it works](./CONVENTIONS.md#ci-parity).
- Never pipe a check into `tail`, `head` or `grep`: the exit code is then the one of the pipe, and the red name is cut.
- The shell may be zsh. `grep --include=*.ts` stops with `no matches found`, which looks like an empty result: quote every glob.

## Never read whole

A shell answer holds 30,000 characters. Find the line first, then read around it (`sed -n '1,200p' <file>`).

- `CHANGELOG.md`, `docs/changelog/`, `website/src/data/releases/`: records of old releases, never the truth of today. Search without them: `git grep -n "text" -- ':!CHANGELOG.md' ':!website/src/data/releases'`.
- `*.baseline.json`, `eslint-suppressions.json`, lock files and `*.generated.*`: search for the name you need.
- [SECURITY.md](./SECURITY.md), [docs/testing.md](./docs/testing.md), [docs/styling.md](./docs/styling.md) and [CONVENTIONS.md](./CONVENTIONS.md): long. List the headings with `grep -n "^#"`, then open the section you need.

## Before you write code

1. Find your recipe in [docs/recipes/](./docs/recipes/) and the page of the folder with `git grep -n "<folder>" -- docs/owners.md`, and read them.
2. Look for a helper that does it already: [shared-helpers.md](./docs/file-system/shared-helpers.md), `packages/ui`, the feature's own folder.
3. For every write or state change, settle: the target it names, after which result the state changes, what the user sees on failure, retry, undo and resume, a second window, each host (GitHub, GitLab, Bitbucket), a late response, who owns each number, and which names a rename moves (`aria-label` included). Each one ends in a test or in "not applicable" with a reason.

## Before you commit

1. `pnpm check` says `check ok`, or you name what is red, also when it is not yours.
2. Read your own diff against [REVIEW.md](./REVIEW.md) and the rules card, and write "self-review: n found, n fixed" in the PR body or your notes.
3. Every claim in a doc, a changelog or a PR body has the code path that makes it true.
4. The message: `type(scope): subject`, subject in lower case without a period, header up to 72 characters, **every body line up to 100**. Types and scopes: [CONVENTIONS.md](./CONVENTIONS.md#conventional-commits).

## Where new code goes

- Code for one feature: `features/<domain>/`. Routing, layout or boot: `app/components/<Name>/`. State: `store/slices/<domain>/`. Shared code: where [docs/file-system.md](./docs/file-system.md) draws the line, which also says where tests go.
- A sub-component moves to its own file in the same folder. A utility of one domain stays next to its owner; a reusable one goes to `shared/utils/`.
- Import from the file that defines the thing, not from a barrel. The one barrel that is a door is `store/index.ts`.
- Components and their folders use `PascalCase`; utilities and hooks `camelCase`; constants `SCREAMING_SNAKE_CASE`. A file has the name of its export. A folder exists only when it holds more than its entry file, hooks excepted.
- Components use a local `type Props`. The full component and `Params` rules: [components.md](./docs/typescript/components.md).
- A `useAppStore` selector returns a primitive or a reference the store owns, and selects only what the component needs, never a whole record or slice: [selectors.md](./docs/typescript/selectors.md).

## You touch X, read Y

| You touch                       | Read                                                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| a screen                        | [DESIGN.md](./DESIGN.md), then [DESIGN-SYSTEM.md](./packages/ui/DESIGN-SYSTEM.md) for values, [styling.md](./docs/styling.md) for classes |
| words on a screen               | [tone-of-voice.md](./docs/tone-of-voice.md)                                                                                               |
| a setting                       | [add-a-setting.md](./docs/recipes/add-a-setting.md)                                                                                       |
| a button or a menu              | [actions.md](./packages/ui/design/actions.md), [context-menus.md](./docs/navigation/context-menus.md)                                     |
| the store                       | [store-slice-action.md](./docs/recipes/store-slice-action.md)                                                                             |
| Rust                            | [rust.md](./docs/rust.md)                                                                                                                 |
| a table or stored data          | [migration.md](./docs/recipes/migration.md)                                                                                               |
| the Lead, or a turn             | [auto.md](./docs/auto.md), [turns.md](./docs/turns.md)                                                                                    |
| a permission, an ask            | [concepts/permissions.md](./docs/concepts/permissions.md), for a Lead [auto/permissions.md](./docs/auto/permissions.md)                   |
| a provider CLI, a model         | [providers.md](./docs/providers.md)                                                                                                       |
| the browser, a lent tab         | [browser.md](./docs/browser.md)                                                                                                           |
| a worktree or a folder          | [mounts.md](./docs/mounts.md)                                                                                                             |
| GitHub, GitLab, Bitbucket       | [hosts.md](./docs/hosts.md)                                                                                                               |
| a network request, a secret     | [SECURITY.md](./SECURITY.md)                                                                                                              |
| a test                          | [testing.md](./docs/testing.md)                                                                                                           |
| a dependency                    | [dependencies.md](./docs/dependencies.md)                                                                                                 |
| a doc page                      | [writing.md](./docs/writing.md)                                                                                                           |
| something that looks like a bug | [traps.md](./docs/traps.md)                                                                                                               |
| a release                       | [release.md](./docs/release.md), [versioning.md](./docs/versioning.md): the maintainer cuts the releases                                  |
| anything else                   | [docs/README.md](./docs/README.md), the door to every page                                                                                |

## Docs move with the code

A change of behavior, a contract, a name or a trap updates the page that owns it in the same PR: [owners.md](./docs/owners.md) gives the page of each folder. With no owner and a reader who would break something, add the line to the nearest page or to [traps.md](./docs/traps.md). A lesson goes there, never only in an agent's private memory. Before you rename or delete a symbol, a file or a route, search `*.md` for it.

A new, removed or renamed main item also moves its line in `FEATURES.md` and, when the site shows it, `website/src/pages/features/features.data.json`: `node scripts/split-features.mjs --write` writes both.

A page in `docs/features/` is for the reader of the app: short sentences, no code name, path or test name outside its `Under the hood` section. [writing.md](./docs/writing.md) holds the budgets and how docs, commits and PR bodies read, [changelog.md](./docs/changelog.md) the changelog. Notes for Claude only are in [CLAUDE.md](./CLAUDE.md).
