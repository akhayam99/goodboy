# Backup and setup export

> **Read this when** you change what **Settings › Backup and reset** writes to
> a bundle or how an import is matched and applied. **Not for** the Rust files
> of the module ([rust-modules.md](rust-modules.md)) or Delete all data
> ([migrations.md](migrations.md)). The other pages are listed in
> [architecture.md](../architecture.md).

The page reads and writes a JSON bundle, schema version 3
(`apps/desktop/src-tauri/src/config_export/`, mirrored in
`packages/types/src/config-bundle.ts`).

## What goes in

What goes in is chosen per group (`ExportGroups`): workspaces, projects,
folder paths, profile, workflows you made, workflows the orchestrator wrote,
saved scripts, permission rules, limits, linked integrations and app
preferences. Folder paths and orchestrator-written workflows are off by
default; every other group is on.

Never included, in any bundle: API keys and tokens, sign-ins, sessions and
transcripts, meetings with their recordings, transcripts, notes and reports
(m248), artifacts, worktree folders, usage history, notifications.

- A workspace's JSON-shaped overrides (provider bindings, task models, role
  models, provider pool) carry as nested JSON values, not string-encoded text.
- The reader also accepts bundles of schema versions 1 and 2 and their `*Json`
  string fields (`LEGACY_SCHEMA_VERSIONS` and the serde aliases in
  `bundle.rs`).

## Writing a bundle

1. `config_export_preview` reports which open security findings
   (`security_findings`, see [SECURITY.md](../../SECURITY.md)) fall inside the
   selected groups.
2. `config_export_write` takes an explicit `leaveOut` list of fingerprints and
   skips that finding's subject (a script, a permission rule, a workspace's
   profile) entirely.
3. The file is written with `0600` permissions.

## Importing a bundle

Import is a read-only preview followed by an explicit apply, never one step.

1. `config_import_preview` matches each bundle workspace to an existing one by
   id, then by the name of a connected one. It matches each project without a folder path against
   candidate folders under a chosen parent, reusing `find_moved_projects`
   ([project-move.md](project-move.md)).
2. The preview also returns `groupStats`, a per-group adds and updates tally
   (workspaces, projects, skills, workflows, permission rules, limits, scripts,
   linked integrations), computed by checking each bundle row against the
   local database before any write. The confirm step shows what will change.
3. The caller picks, per workspace, `merge into <existing>` or
   `add as a new workspace`, and resolves a folder for projects the engine
   could not place.
4. `config_import_apply` writes the import in one transaction.

Import only inserts and updates; it never deletes a row, and it never moves a
folder out of a workspace. `plan_folders` (`config_export/folders.rs`) decides once per folder,
and the preview and the apply both follow that plan.

### What an import does, case by case

Each row has a test in `config_export/folders/tests.rs`, or in
`config_export/preview/tests.rs` for the two that go by name.

| The workspace of the backup                 | What the import does                                                |
| ------------------------------------------- | ------------------------------------------------------------------- |
| New on this Mac                             | Added with its settings                                             |
| Already here, **Merge into**                | Takes the settings of the backup, keeps its folders                 |
| Already here, **Add as a new workspace**    | A second one is added, the one here stays as it is                  |
| Disconnected, **Reconnect**                 | Connected again with every folder it had, then takes the settings   |
| Disconnected, **Add as a new workspace**    | A new one is added, the old one stays disconnected with its folders |
| Disconnected, and only the name is the same | Not offered: a new one is added                                     |

| The folder of the backup                      | What the import does                                       |
| --------------------------------------------- | ---------------------------------------------------------- |
| New on this Mac                               | Added                                                      |
| Already in this workspace                     | Stays as it is. Only empty details are filled in           |
| In this workspace, but its old place is gone  | Points to the one found                                    |
| In this workspace, and another copy is chosen | Stays where it is                                          |
| In another workspace                          | Stays there. The page names that workspace                 |
| In a disconnected workspace                   | Stays there. The page says it is disconnected              |
| Twice in the backup                           | The first workspace gets it, the second is told who has it |
| Not found                                     | Skipped and counted as missing                             |
| Same name, no saved identity                  | Added, and shown as a guess before the import              |
| Same name, another history                    | Not taken, shown as a different repository                 |

- A folder that stays out leaves its scripts and its linked integrations out too
- `read_bundle_file` forgets a folder path that is not a folder on this Mac, so a
  backup with the paths of another Mac asks for them like one without
- `heldFolders` names the folders another workspace has. `unresolvedProjects`
  counts them together with the missing ones, and `importedFoldersLineOf` says the
  two apart, in setup and in Settings
