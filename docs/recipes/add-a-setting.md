# Recipe: a setting

> **Read this when** you add, move or rename a row a person changes in Settings or
> on the Rules tab of a workspace. **Not for** a width, a fold or a sort this
> window remembers ([shared-helpers.md](../file-system/shared-helpers.md#where-a-preference-lives)),
> nor how the Settings page is laid out ([settings.md](../navigation/settings.md)).

Paths below start at `apps/desktop/src/features/settings/`. The row to copy is
`components/SettingsStudio/TerminalPlainRendererRow.tsx`.

## Steps

1. Name the key in `settings.ts`: `SETTING_<NAME>`. A new key waits for a minor release, and the commit body carries `One-way-door: <what changed>` ([versioning.md](../versioning.md#minor-a-one-way-door)).
2. Write the row as one component beside the others. It reads `state.settings[KEY]`, asks `loadSetting` when the value is `undefined`, and reports a failed read with `READ_FAILED`.
3. Save through `useAppSettingSave` and hand its result to `SettingRow` as `save`. It keeps the order of quick changes, puts the old value back on a failure and shows **Retry** in the row. An on or off value spreads `SWITCH_SETTING`. Pass `isChanged` and `onReset`, so the row can go back to its default.
4. Draw it in the section it belongs to (`AppGeneralSection.tsx` and the ones beside it).
5. Register it in `settingRows.ts` with the same `key` as the `rowKey` of the component, the same label, a help line, its page and its band. Search and links find a row only through this list. A row one system lacks says `needs`.
6. Add the words a person would type to `settingWords.ts`, when the label does not hold them.
7. Add the key to `BOOT_SETTING_KEYS` in `store/slices/boot/hydrate.ts` only when the first paint needs it.
8. Other windows need nothing from you: `saveSetting` announces the change, and `listenSettingChanges` reads it there.
9. **A setting of one workspace** takes other places. Add the field to `WorkspaceSettingField` and `FIELD_PAGE` (`pageKeys.ts`) and its definition to `workspaceSettings/fields.ts`: label, fallback, how it is read, shown and written. The row saves through `useWorkspaceOverrideSave`, and `settingRows.ts` registers it with `fieldRow`. A value with its own key goes in `WORKSPACE_VALUE_KEYS` in `@goodboy/db`, never in a `settings` key built with the id of the workspace.
10. **A renamed or moved row** keeps its `key`, and its old label goes in `formerNames`, so search still finds it.

## Test

- `settingRows.test.tsx` mounts every page and fails when a registered row is not drawn with its label and its anchor, or a drawn row is not registered. A row behind a fold joins the list that the test keeps for it.
- `features/palette/settingPhrases.test.tsx` holds what a person types and the row that must come first: add your phrase. Write one more test for what the setting changes, and for a failed save.

## Docs that move

[settings.md](../navigation/settings.md) → Pages, the guide of the feature it changes ([owners.md](../owners.md)), and the in-app Guide when it names the page ([changelog.md](../changelog.md#the-in-app-guide)).

## Failure-mode rows that apply

Unread value (never drawn as a choice the person made), failed save with Retry, second window, an older build that meets the key, a renamed label.

## Guards

`settingRows.test.tsx`, `settingPhrases.test.tsx`, `entity-keyed-setting`, `copy-budget`, `pnpm run check:rules`.
