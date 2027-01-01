# Models and effort

> **Read this when** a model ships or retires, or you change a price, an effort
> level, a CLI version floor or how an unusable model is learned.
> **Not for** which model Auto picks ([routing.md](routing.md)) or how the picker
> groups models ([model-picker.md](../model-picker.md)).

## Where the models live

- **The catalogs are code.** The id, family, context window, cost tier, effort
  ladder and price of each model are in `packages/core/src/providers/`: each
  provider's `catalog.ts` and `cost.ts`, and `capabilities.ts`. To know what a
  model is today, read them, not this page. Folders are named after the CLI, not
  the provider id, so the anthropic catalog is `providers/claude/catalog.ts`.
- **Two providers have no built-in list.** The models of a provider the user adds
  (`custom`) are in `custom_providers` and `custom_provider_models`, and an agent
  the user runs (`acp`) is in `acp_agents`. The store loads them, and every reader
  goes through `MODEL_CATALOGS` (`readCustomCatalog`, `readAcpCatalog`) and sees
  them like any catalog. An agent has no price, so its spend says unknown.
- **SQLite only stores choices**, per workspace or session. A saved value points
  at a model and never defines one. When the id is no longer in the list the app
  uses the built-in default, so taking a model out never breaks a workspace that
  picked it.

## Ship or retire a model

1. `<cli>/catalog.ts`: the entry with its `presentation.group`, `checkpoint` and
   `order`, which decides the newest model of a line. Set `minCliVersion` to the
   first CLI whose model list describes the id (for Claude, probe the
   `@anthropic-ai/claude-code-<platform>` package of each version in a scratch
   folder, never a global install). One entry per provider carries
   `defaultTurn: true`; array order never decides a default. A catalog past the
   folder rule splits into `<cli>/<name>Catalog.ts` files spread into
   `catalog.ts` (cursor keeps its Claude block in `frontierClaudeCatalog.ts`)
2. `<cli>/agent-model-ids.ts`: the ids the CLI accepts, copied by hand from its
   model listing (for cursor, `cursor-agent models`). It is the independent check
   the catalog tests compare against
3. `<cli>/cost.ts`: the per-Mtok rate of every new id, from the vendor's price
   page. A rate you cannot confirm keeps `assumed: true`
4. `catalogDescriptor.ts`: a `WEIGHT_BY_KEY` row, or `catalogDescriptor.test.ts`
   fails
5. Nothing else. Auto (`autoRouting/effortLadder.ts`) and the chat default
   (`conversation/defaultChatModel.ts`) name a line (`{ group: 'Sonnet' }`) and
   read it through `latestInGroup`: Auto takes the newest model. So does the chat
   default, unless the provider's turn default sits in that line, which it then
   starts on. `model-versions-live-in-the-catalog.test.ts` fails when product
   code outside the catalog layer writes a versioned id

## Catalog keys

- Each key names exactly one model Goodboy can start. Code that holds only a key
  picks `variants[0]`, so paid models sharing a key would start and bill the
  wrong one. `catalog.test.ts` sends every cli id back through
  `resolveModelForProvider` and checks it lands on its own key
- That is why the Codex lines (Sol, Terra, Luna) have an id each, with its own
  cost tier and price in `codex/cost.ts`
- Old ids still work through `parseLegacyId.ts`, so an id missing from the
  catalog is not always dead
- `cursor/agent-model-ids.test.ts` checks the chosen Cursor slugs against
  `cursor/agent-model-ids.ts`

### What a new model changes, per provider

- **Claude.** Floors and default efforts follow Claude Code's model config page.
- **Claude and Codex.** The turn default and the chat default do not read the
  installed CLI version. So they stay on a model that the older CLIs run, while
  Auto takes the newest one only on a CLI that can run it.
- **Codex.** A context window is the one Codex gives, not the larger maximum of
  the API; with none published it takes the smaller known one. The orchestrator's
  context check reads them. One install's `codex debug models` need not list
  every model, so an id it omits is checked on OpenAI's Codex model page.
- **Gemini.** Antigravity's plans decide who runs what, and Goodboy can't read the
  Google plan. So the turn default and the lower rungs are a model that every plan
  runs. On a plan without the models of the Hard and Top rungs, those turns fail
  until the person hides them in the model list. A `cliId` is the base name; the
  level goes in `agy --effort`.
- **Moonshot.** It does not take `reasoning_effort` on the K2.x models, so they
  have no effort levels.
- **OpenRouter and opencode.** Efforts, windows and ids come from the models.dev
  registry that opencode reads, and from `opencode models --verbose`. `none` is
  not an effort level here.
- **Cursor.** No slug is added or retired without the CLI naming it. What the
  vendor calls Older models is `legacy`: still selectable, off by default and out
  of Auto. A model missing from a vendor page is not proof that its slug stopped
  running. A model the signed-in CLI lists and the catalog does not know reaches
  the picker through **Check again** ([Listed models](#listed-models)).

### A model that leaves

A model its vendor retired is removed from the catalog. `parseLegacyId` moves a
saved pick of it, by key or by cli id, to the one that replaces it, and its price
row stays for recorded spend. Never bring a model back to keep saved picks.

A model that still runs but is not worth offering is `legacy`: hidden until the
person shows it.

### Cheap model

Only Cursor's `getCheapModel` is set by hand, to `auto` in `cli-defaults.ts`. The
others take the non-legacy cheap entry with the highest catalog `order`, never the
first in the array, so a newer cheap model wins.

## Effort

- An unsupported level becomes the nearest lower one the model has, else the
  nearest higher one (`clampEffort`), never a failure
- Only `xhigh` has its own label: **Very high**
- A model with no published levels gets no effort flag. opencode Zen lists
  variants per model, so each entry carries only those
- Cursor puts the effort inside the slug and never gets a flag. Its reachable
  levels depend on the Thinking and Fast toggles
- There is no `ultracode` level: `claude --help` lists exactly
  `low, medium, high, xhigh, max`, and Claude Code's docs call `ultracode` a
  separate setting (v2.1.203 or newer). Codex's `ultra` is its own fan-out, and
  Goodboy owns fan-out. Run that check before you add a level to the union

`effort_args` in `apps/desktop/src-tauri/src/providers/cli_args.rs` builds the
flag for turns, the planner and the summarizer: `--effort <level>` for claude and
Antigravity (`agy --effort`), `-c model_reasoning_effort="<level>"` for codex,
`--reasoning-effort <level>` for Copilot and `--variant <level>` for the opencode
family.

### Copilot models

- **An id needs a source.** Copilot lists `auto` (the default) and ids that
  GitHub's supported models page lists and that a Copilot CLI source names
  exactly: the CLI reference, a changelog line, or the model list that `copilot
help config` prints for `model`. A model of the page with no CLI id stays out
  until a CLI source names it.
- **Keys are short names** (`sonnet-5.5`), so one `WEIGHT_BY_KEY` row serves every
  provider. `cliId` is what the CLI gets.
- **Efforts** are low, medium and high, and only on the models that the page marks
  as configurable reasoning. The CLI accepts `xhigh` and `max` but publishes no
  list per model.
- **The window is 200k for all**, the one limit read from a real run.
- **Order in the array matters.** GitHub's plan table leaves the strongest models
  out of Copilot Pro, so a model that every plan has shares their weight and comes
  first: it is the `mid` tier pick.
- **`minCliVersion`** is the changelog release that added the model. A model that
  the changelog does not date takes the version of the CLI that printed it.

## Prices

- Each provider has one price table, its `cost.ts`, which telemetry, budgets and
  estimates all read
- `getProviderModelPrice({ provider, model })` looks only in the running
  provider's `cost.ts` and returns `null` with no rate. The same key on two
  providers (`sonnet-4.6` on cursor and anthropic) never borrows a price
- Copilot, opencode, OpenRouter and Moonshot return `null` on purpose.
  `model-price.test.ts` checks every anthropic, cursor, codex and gemini model has
  a price
- An unpublished rate is copied from the model it follows with `assumed: true`, so
  `costCoverage` reports its spend as approximate (Cursor `auto`, billed at the
  rate of the model it routes to)
- Cursor bills by its own list (`cursor.com/docs/models-and-pricing`), not the
  vendor's
- Claude's `priceFor` reads a short or dressed id (`sonnet-5.5`, a `[1m]` tail, a
  date tail, an `anthropic/` prefix) as the full `claude-*` key before it falls
  back to the Sonnet 4.6 rate, so an alias never bills at the wrong model's rate.
  `costCoverage` reads the same key (`claudePriceOf`), so a priced alias counts
  as measured

### Cache writes

`priceLevels.ts` bills a cache write at 1.25 times the input rate. Claude has a
second rate: a write kept for one hour bills at 2 times
(`ONE_HOUR_CACHE_WRITE_FACTOR` in `claude/cost.ts`).

- `longCacheWriteTokensOf` reads
  `usage.cache_creation.ephemeral_1h_input_tokens` from a stream result, from each
  assistant message and from a background task's answer. It travels as
  `longCacheWriteInputTokens`
- Only that part bills at the one hour rate, capped at the write total. A usage
  with no split bills every write at 1.25 times
- Every other provider bills every write at 1.25 times, split or not
- A telemetry row keeps the price worked out when it was recorded. A later rate
  change moves no saved amount

### Gemini price dates

A price row can carry `changes`, a list of dated rates (`ModelPriceChange` in
`provider-registry.ts`). `priceAt` picks the latest change that has started at the
turn's time, and `computeGeminiCostUsd` takes that time as `at` (now when absent).
The dated rows are in `gemini/cost.ts`. No test depends on the date of the day.

### Prices by prompt size

A row with a higher rate above a prompt size has an `aboveLevel` (`ModelPrice` in
`provider-registry.ts`). The size is per request and counts cached tokens.

- `priceLevels.ts` bills each request in `ProviderUsage.largeRequests` at its own
  level and the rest of the turn at the lower one
- Only the Claude parser (`anthropic-envelope-parser.ts`, one entry per assistant
  message id above 100,000 prompt tokens) fills `largeRequests`. Codex and Gemini
  turns bill at the lower rate until their parsers list requests

## CLI version gate

- `minCliVersion` on a catalog model is the oldest CLI known to run it. A floor
  read from one install can only fall
- Write a floor only when a refusal, a release note or the CLI's model list names
  it. A refusal on an older CLI is left to `learnCliRequirement`, which stores the
  required version per provider and model in `provider.cliRequirements`, so the
  gate warns before the next send even with no catalog minimum
- `cliGate` (`packages/core/src/providers/cliGate.ts`) compares the requirement
  with the detected version. An unknown version is never gated
- A refusal becomes a `cli_too_old` transcript item, encoded like `auth_required`,
  with the model, both versions and the raw error. When the turn already fell back
  to a sibling model, the item names it and no second fallback row is written
- The update runs through `provider_lifecycle_run` (action `update`) in the same
  PTY as install and login, then refreshes detection. `provider-cli-updated` logs
  the new version; `provider-cli-outdated` is logged when a requirement is first
  learned, with an action that opens the provider and starts the update. In Accounts the row of
  that provider has an **Update** button that runs the same update
  (`updateProviderCli`)

## Models an account cannot use

1. A stream `error` that `classifyProviderError` reads as `model_not_available` or
   `authentication` fails the turn even on exit 0. `readTurnStream` keeps the first
   such message out of the transcript and throws it after the stream ends
2. `recoverTurnFailure` runs the usual path (provider run `failed`, fallback plan,
   strike) and writes one error row with Retry. `settleTurn` passes the reason to
   `onSettled` as `failureReason`, so an Auto helper ends `failed` with it, not
   `no_closing_envelope`
3. `learnFromCliRefusal` stores a `model_not_available` refusal (not Cursor Max
   Mode) per provider, account and model key in `provider.unavailableModels`. The
   account is the provider's `identity` at run start (`TurnProgress.accountId`).
   Each entry carries `source` (`refused`, or `unlisted` from a model list), the
   account's `plan` and `checkedAt`
   A failed workspace Chat or Ask reply learns the same way
   (`learnFromRefusedChat`), and the Chat reply shows the human sentence from
   `formatErrorForHumans` with the raw text behind Details.
   The Codex text "not supported when using Codex with a ChatGPT account" is
   account-wide: `learnAccountModelsUnavailable` writes every Codex model above
   the cheap tier for that account and plan in one write
4. `selectBlockedModels` (`store/slices/providers/`) adds the live entries to the
   Settings `hidden` list, so candidates, `checkPick` and the turn fallback skip
   them. A pin the user made still runs, until `routeTurn` finds its model
   refused for this account: it then says so in one sentence and runs the first
   model that can (`refusedFallbackModel`), one time. A pin or role choice the
   app made is skipped silently, in the turn fallback too (`refused` in
   `planTurnFallback`). An entry is live only for the signed-in account and
   while the plan it was learned on is still the plan (`selectRefusedModels`).
   It has no timer: an entry ends on a plan change (`clearModelsOfOtherPlan`
   runs on every probe), an account change, an accepted run or a passed **Check
   again** (`clearRefusedModels`), so the next run asks the provider again
5. An accepted run on the model clears the entry in `finalizeTurnStream`

`classifyProviderError` reads a refusal only from text a CLI printed:

- Codex: the ChatGPT account text and `is not available with this <name>
account`
- Claude Code, from its errors page: `There's an issue with the selected model
(<id>)` and `<Claude line> is not available with the Claude <plan> plan`
- Copilot: `Model "<id>" from --model flag is not available`
  (`copilot/parser.recorded.test.ts`)
- Cursor: `The model "<id>" is not available for this account`
- A Claude `result` with `is_error: true` is a turn error even when its subtype
  says success (`anthropic-envelope-parser.ts`), so the refusal never clears the
  entry as an accepted run
- A one-shot call (reports, summaries) reads that error's text from `error`, then a
  real error subtype, then `result` (`aux-output.ts`), so the user sees the
  provider's reason and never the word `success`

Four CLIs list models and one prints its list in help text. **Check again**
(`provider_test_connection`, `test_connection.rs`) returns the ids of
`cursor-agent models`, `agy models`, `opencode models` (only `opencode/` ids) and
the `model` block of `copilot help config`. `learnListedModels` marks every
catalog model the list lacks as `unlisted` for that account, replacing the
earlier list. Only Cursor, Gemini and opencode do (flag `hasAccountModelList`):
`copilot help config` names the models of the installed CLI, not of the account,
so a Copilot list only feeds the unknown ids and an old CLI is held back by
`minCliVersion` as before. An empty list, a list with no id the catalog knows, more than 1,024
ids or an answer that arrives after the account or plan changed changes nothing.
No provider gets a paid probe turn. The `agy models` parser expects the same
`Available models` listing as Cursor and fails safe on any other text, because no
`agy` was available to record its real output.

### Listed models

An id the list prints and the catalog does not know is kept, not dropped
(`unknownListedIds`, `listedModels` state, setting `provider.listedModels`, one
entry per provider and account). The provider page says so in one line under
Models and nothing else.

- Cursor and opencode turn the kept ids into selectable rows at runtime
  (`live/liveCatalog.ts`). On opencode only a free id (`opencode/<name>-free`)
  does. The row is light, has a 128k window as a floor, no effort levels, no price
  (`getProviderModelPrice` answers `null`, so spend reads "not measured"), and
  the label is the id, capitalized. It is `isRuntime`, so it never enters a weight
  ranking, Auto or the Lead pool until a curated row replaces it
- More than 64 unknown ids count as an unparsed list and keep none
- The entry ends when the signed-in account differs from the one that listed
  it (`forgetListedModels`), or when a later list no longer names the ids. A
  saved pick of a runtime row that has gone resolves like any unknown id

- `unavailableModelsWriter` writes the setting one change at a time. Boot reads
  it, dropping keys the catalog no longer has and entries without `checkedAt`
- A Lead retry of a helper that ended `model_not_available` or `authentication`
  drops the earlier provider, model and effort (`prepareRetry`), and a retry with
  a new task does not lock the agent to its refused model
  (`retryAgentLockOf`), so it is routed again
- A Lead pick on such a model stays on its provider and moves down its ladder
  (`no-access`, [routing.md](routing.md#candidates))
