# Model picker

> **Read this when** building or changing how a user picks a model or effort.
> **Not for** installing/connecting a provider CLI (`docs/providers.md`).

This page answers one question. How does a user choose which model runs the
next turn, and how much thinking to pay for, without learning a different
control for each provider? The catalog data behind it is in
[providers.md](providers.md).

The rule that keeps this working: **the catalog describes, the picker renders.**
Every grouping, ordering and label is data written on the catalog entry. No
component parses a model id, and no component branches on a provider.

## One picker, many mounts

People choose a model in a dozen places, and it has to feel like the same act
in all of them. There is one implementation. A mount builds on it and never
forks it. A surface that needs a different arrangement puts the same parts
together differently. It never grows its own model list, its own effort
control, or a native `select`.

The body lives in `RoutingPickerBody`. `RoutingPicker` wraps it in a trigger
and a popover, or mounts it inline. Resolve mounts the body
straight inside its own popover, so it lists every connected provider and
the same Model, Version, Variant and Effort rows. A launching popover seeds it
from its role: Resolve from `resolver`, Explore from `scout`.

## Auto and Suggested

The row above the provider icons is one component with two meanings.

- **Configuring surfaces** (Models, the workflow builder, the Studio) call it
  **Auto**. Saving Auto means "follow the ladder", not a model. The closed
  trigger reads `Auto` (the New chats row and the background task rows set
  `autoTrigger="resolved"` and name the model Auto runs instead) and the open row says what Auto picks right now
  (`Now: Claude · Sonnet 5.5 · Medium`). A trigger off the default shows the model
  and a small dot (`data-routing-changed`), never the word "pinned"; the popover
  footer names the default (`Default: Claude · Sonnet 5.5 · Medium`) and its button,
  labelled by the caller's `resetLabel` ("Use default", "Back to Auto", "Use
  automatic selection"), goes back to it. The row
  under a Models page label and the run page and builder orchestrator pills read
  that answer from `useResolution`, so they name the same model. When a pin is
  skipped, the row's muted line says why through `explainResolution`
  ([providers.md](providers.md#defaults-internals)). Auto names a model line, so a
  new catalog entry takes over on its own: Scout and the Haiku background tasks run
  on Haiku 5.5, and a Claude CLI below 2.1.293 keeps them on Haiku 4.5. The
  background rows are named for the agent they drive: **History rewriter**
  (history clean-up) and **Scribe** (the title and body of a pull or merge request)
- **Launching popovers** (Resolve) call it **Suggested**. It fixes a
  concrete model at launch and says why in one line, from the ladder step that
  decided (`resolveSlot`): the role default on the default provider, a pin
  from Models, a CLI too old for the first choice, or the next provider in the
  fallback order. It never guesses from the task content. **Last used here**
  follows when it differs from the suggestion

## Keys, words and long lists

The composer chip has one key per setting: **⌘⇧M** opens the picker on the Model
row, **⌘⇧E** opens it on the Effort row (`session.effort`, event
`goodboy:open-effort-picker`), and **⌘⇧P** opens the permission chip, or the level chip on a Lead. The popover head
shows the first two. A composer pick is a per message override of the agent's default,
so the footer names that default with its effort. Reply length is not a model choice: it
lives in the Lead's **⋯** menu and in a workflow step's own field, never in this popover.

Every provider is an icon button in one row. Its name is the accessible name and the
tooltip, never visible text. The row ends with an add button and, for a CLI provider,
the settings icon. The arrow keys move along the provider row, down the model rows
and across the effort levels, and each arrow picks what it lands on. A muted line under
the row says when the provider in view is not a plain choice (`useProviderStanding`) and,
on Windows, that Codex can't use your connected tools (`canCallGoodboy`). A model axis with more
than `ROUTING_PICKER_CONSTANTS.modelListThreshold` options (Cursor, OpenRouter) gets a
search field above its rows. Models are rows. The picked row shows its version and,
under it, its Version, Checkpoint and Variant chips. A model with five versions is
one row; the Version chips show the versions of the picked model only.

Each model of a provider the user added is a line of its own, so five models on are five
rows, in the order the provider listed them (`customModelsOf`). With two or more added
providers, each row names its provider on the right, and the search reads that name too.

## Models in the picker

Which models the list shows is a per app choice, stored in the settings key
value store (`providers.hiddenModels`). Catalog entries marked `legacy` start
hidden. The body filters the catalog before `modelAxes` builds the rows, so a
family with every version hidden leaves the Model row.

A saved list follows the catalog. Boot stores the catalog keys the list was
saved against (`providers.hiddenModelsSeen`) and, for each key that is new since
then, hides the model of the same line it replaces. A model that ships already
legacy starts hidden. A model the user showed by hand stays shown, and a second
boot changes nothing (`followCatalogHidden`, `followHiddenModelsCatalog`). The
first boot after the update only records the catalog.

A provider added in the form has every picked model on. Adding it writes the settings key
`providers.modelRows.<id>` first. A saved provider without that key follows the older rule
(`readOlderProviderIds`, `modelsOffByOldRule`): only the last picked model of each provider
name is on, so an update turns nothing on by itself. A saved `providers.hiddenModels` wins
over both.

Hidden also means never chosen automatically. `selectableModels` and
`isModelHidden` (`modelVisibility.ts`) are the one filter. Every automatic choice
uses it: Auto for roles and background tasks (`resolveAuto`, with no `keptHidden`
escape), the orchestrator model menu (`orchestratorModelPool`), routing availability
(`workflowRoutingAvailability` answers `hidden` unless the pick is explicit), turn and
task fallback, and the Ask and Chat defaults. An explicit choice bypasses it:
a step or agent lock, and a hand pick for one agent.
A hand pick also runs on a provider that is Off
([providers.md](providers.md#defaults-and-weights), Order).
When no allowed model is left for a role, `resolveRoleRouting` sets
`noAllowedModel` and the spawn refuses inline instead of running a hidden model. The
current value always shows in the picker, marked `Hidden in the picker`. The settings
icon next to **Provider** opens that provider's **Models in the picker** section,
which carries the one line that states this rule.

## What a catalog entry declares

Grouping, ordering and chip text come from the `presentation` object on the
entry. They are written by hand, not worked out at render time. `catalog.test.ts`
guards two rules. `order` is unique within a provider. All entries that share a
`group` also share a `family`.

One trap the types do not catch: `presentation.version` is the only source of
the version chip text you see. The `label` field is the canonical display name
for the model everywhere outside the picker axes.

## Axes: one shape for every provider

Providers disagree about what tuning is. It can be an effort ladder, a named
variant, an independent toggle or an account-level gate. The
picker refuses to learn those differences. One provider-aware layer,
`modelAxes`, turns them all into a single shape (the axes), and every surface
renders that shape.

- **An axis the model does not have is left out, and so is an effort level the
  current selection cannot reach.** The picker never shows a disabled level
  (`visibleEffortOf`). An effort row with no reachable level is left out.
- **Every choice here is a row or a chip**, never a `select`.
- **One effort control exists in the app.** A second one anywhere is a bug.
- A tuning idea that is not a ladder, a variant list or a toggle gets added to
  the axes shape and renders for everyone. It is never special-cased in a mount.

The picker renders one ladder in this order: Provider, Model, Model Version,
Variant and Effort. Model names and versions come straight from the catalog
entry's `presentation.group` and `presentation.version`. `modelAxes` turns
those entries into separate model and version axes, next to variant and
effort. So mounts never regroup catalog entries themselves.

A missing axis is `null` in `modelAxes` and renders no row. A model whose
`presentation.group` is `null` has no version axis. A model with no variants
has no variant axis. A model or provider with no effort control has no effort
axis. That is why Opus 5 renders no Variant row.

No shipped model has variants. Codex Sol, Terra and Luna are separate catalog
keys, because one key covering three prices let a routing slot spawn the wrong
one ([providers.md](providers.md#models-and-effort)). The axis stays in the shape
for a provider that ships a real variant list. A variant list is a tuning choice
inside one billable model, never a set of models that bill differently.

An effort level the current selection cannot reach is not drawn. The levels
that remain are all pickable. The only disabled effort row is one a caller
fixed on purpose (`canEdit` false).

## Selection to spawn

The picker owns and saves a selection: a catalog key plus its tuning. One
resolver turns that into CLI arguments. Provider quirks live in the resolver,
not in the UI. For example, it clamps an effort the chosen combination cannot
serve, or adds a flag only one provider needs. A clamp is reported back, so the
surface can say what it did instead of quietly changing the user's choice.

A pick reaches its mount as one `onChange(route)`, where the route is
`{ provider, model, effort }` (`PickedRoute`). The provider is always the one
the pick was made under, the model is its CLI id, and the effort is already
clamped to what that model serves. Picking Auto hands over
`{ provider: '', model: '', effort }`. A mount applies the route in one patch
and never builds a change from the pick plus props it captured earlier, so
there is nothing to keep in a ref and no way to save the old provider with the
new model. A mount that stores an optional effort asks `savedRouteEffort`,
which keeps an unset effort unset until the pick changes it and drops it for a
model with no effort ladder. It compares the pick with the effort that was
requested, never with the clamped value the picker showed: a saved Max shows as
High on Sonnet, so comparing with High would call a pick of Opus unchanged and
leave Max to run on it.

Going the other way, an id resolves from the catalog descriptor only when it is
a catalog key. Raw CLI ids and provider slugs keep their regex parsing.
Transcripts store what the provider echoed, and those strings carry effort
suffixes that the catalog key does not.

`onChange` fires on every click, the provider chips included, and a mount treats
each route as the new draft. A mount where a pick does something that the next
pick cannot undo, such as appending a model to a set, never acts in `onChange`.
It passes `commit` (`{ label, onCommit }`) and the picker renders one button,
disabled while Auto is in view, that hands over the route in view once. The role
model set in Defaults does this: choosing Opus and then its version is one
choice, so it adds one model.

## Max Mode

Cursor puts some models behind Max Mode, an account preference that also
changes billing. A model that needs it refuses the turn with
`ActionRequiredError: Max Mode Required` and exits non-zero.

Max Mode is a saved preference in the Cursor CLI config (`cli-config.json`,
top-level `maxMode`). The CLI finds its config directory from
`CURSOR_CONFIG_DIR`, then `XDG_CONFIG_HOME/cursor`, then `~/.cursor`. When a
spawn resolves to a combo that needs Max Mode, Goodboy copies the user's config
into a directory Goodboy owns, with `maxMode` set. It then points that one
spawn at the copy with `CURSOR_CONFIG_DIR`. **The user's own config is never written to.**

Which combos need it is written on the catalog after probing the CLI. It is
never guessed from the slug. To check a new slug:

```
cursor-agent -p "say ok" --output-format stream-json --workspace /tmp --model <slug> --force
```

Exit 0 means Max Mode is not needed. A `Max Mode Required` stderr means it is.
The picker says so before the first turn is spent.

## Adding to the catalog

**A model** in an existing family: add the entry with its `presentation` and an
`order`. For Cursor, probe each combo for Max Mode. Nothing in the picker
changes. If something has to change, the entry is missing data. **A
family**: add the `ModelFamily` value. **A provider**: write its catalog, then
teach `modelAxes` its tuning.

## Settled decisions

These were tried, or shipped and reverted. Do not bring them back:

- A flat searchable model list. It lost the version ladder, the cost signal and
  the tuning context.
- A native `select` for variants or effort. Every control here is a row or a chip.
- Provider or family bands above the model rows. Removed on purpose: the user
  already knows which provider they selected.
- Deriving family, version or cost from the model id with a regex. Authored
  `presentation` replaces that.
- Disabled effort levels. A level the current toggles cannot reach is left out
  of the row, not shown greyed.
- Provider names written beside the provider marks. The name is the tooltip.
