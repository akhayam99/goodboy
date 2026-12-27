# Backup and setup export

> **Read this when** you change what **Settings › Updates and backup** writes to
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
   id, then by the name of a connected one. A workspace here is offered to one
   workspace of the bundle only. A match by name starts on **Add as a new
   workspace**. It matches each project without a folder path against candidate
   folders under a chosen parent, reusing `find_moved_projects`
   ([project-move.md](project-move.md)).
2. The preview also returns `groupStats`, a per-group adds and updates tally
   (workspaces, projects, skills, workflows, permission rules, limits, scripts,
   linked integrations, app preferences), computed by checking each bundle row
   against the local database before any write. The confirm step shows what will
   change, and says so when a merge replaces settings or instructions that are here.
   The instructions are one value in two boxes, `standingGuidance` and `working_rules`
   (`config_export/instructions.rs`): a backup is read as the joined text. A text in
   either replaces both here, and none leaves both.
3. The caller picks, per workspace, `merge into <existing>` or
   `add as a new workspace`, and resolves a folder for projects the engine
   could not place.
4. `config_import_apply` writes the import in one transaction.

Import only inserts and updates; it never deletes a row, and it never moves a
folder out of a workspace. `fit_bundle` (`config_export/retarget.rs`) fits the bundle to
this Mac once, and the preview and the apply both use it: `plan_folders` decides per
folder, `settle_rows` per row.

### What an import does, case by case

Each row has a test in `config_export/folders/tests.rs`, `config_export/rows/tests.rs`
or `config_export/preview/tests.rs`.

| The workspace of the backup                 | What the import does                                                                                            |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| New on this Mac                             | Added with its settings                                                                                         |
| Already here, **Merge into**                | Takes the settings of the backup, keeps its folders. A value missing or empty in the backup leaves the one here |
| Already here, **Add as a new workspace**    | A second one is added, the one here stays as it is                                                              |
| Disconnected, **Reconnect**                 | Connected again with every folder it had, then takes the settings                                               |
| Disconnected, **Add as a new workspace**    | A new one is added, the old one stays disconnected with its folders                                             |
| Disconnected, and only the name is the same | Not offered: a new one is added                                                                                 |
| Connected, and only the name is the same    | Offered, but it starts as a new one                                                                             |
| Two of the backup match one here            | The one with the same id gets it, else the first                                                                |

| The folder of the backup                      | What the import does                                       |
| --------------------------------------------- | ---------------------------------------------------------- |
| New on this Mac                               | Added                                                      |
| Already in this workspace                     | Stays as it is. Only empty details are filled in           |
| In this workspace, but its old place is gone  | Points to the one found                                    |
| In this workspace, and another copy is chosen | Stays where it is                                          |
| In another workspace                          | Stays there. The page names that workspace                 |
| In a disconnected workspace                   | Stays there. The page says it is disconnected              |
| Removed from a workspace that is connected    | Stays out. The page says it was removed from there         |
| Twice in the backup                           | The first workspace gets it, the second is told who has it |
| Not found                                     | Skipped and counted as missing                             |
| Same name, no saved identity                  | Added, and shown as a guess before the import              |
| Same name, another history                    | Not taken, shown as a different repository                 |

### What happens to a row whose id is already here

A row keeps its id only when the one here has the same owner. When it belongs to
another workspace, workflow or folder, the row of the backup gets a new id and what
points to it follows. The new id is a hash of the old one and its new owner
(`derived_id`), so the same import finds its own row again and never adds it twice. So an import never writes in a workspace nobody chose
(`config_export/untouched_tests.rs`, which fails when `apply.rs` writes a table it has no
row for). Every write with a conflict, in the order of
`apply.rs`:

| Table                     | Same id here means                                                     | Owner that decides  |
| ------------------------- | ---------------------------------------------------------------------- | ------------------- |
| `workspaces`              | The workspace you chose is updated                                     | You, in the preview |
| `workspace_profiles`      | One per workspace, updated                                             | The workspace       |
| `projects`                | Never overwritten, see the table above                                 | The workspace       |
| `skills`                  | Updated                                                                | The workspace       |
| `workflows`               | Updated, and a deleted one comes back whole. `then_suggest_id` follows | The workspace       |
| `steps`                   | Updated, and a deleted one comes back                                  | The workflow        |
| `permission_rules`        | Updated. A rule for every workspace replaces only one of its kind      | The workspace       |
| `budget_rules`            | Updated, they belong to the app                                        | None                |
| `project_scripts`         | Updated, switched off when the text changed                            | The folder          |
| `integration_credentials` | Never: a new id each time                                              | None                |
| `integration_bindings`    | Never: a new id each time. One per workspace, folder and tool          | The workspace       |
| `settings`                | Updated when the backup has a value                                    | None                |

A row you edited here is replaced by the one in the backup, but never in silence: the
preview names each skill, workflow, rule and script that is different here
(`replaced_names`), before you press Import. A row that is the same, or that the backup
doesn't hold, isn't touched.

The key a workspace uses for a provider is an id that only means something on one Mac.
The import takes it when that key is here, and keeps yours when it isn't.

A row whose workspace or folder isn't in the backup is left out. A backup that holds no
workspaces at all writes only in those with the same id.

- A folder that stays out leaves its scripts and its linked integrations out too
- `read_bundle_file` forgets a folder path that is not a folder on this Mac, so a
  backup with the paths of another Mac asks for them like one without
- `heldFolders` names the folders another workspace has. `unresolvedProjects`
  counts them together with the missing ones, and `importedFoldersLineOf` says the
  two apart, in setup and in Settings
