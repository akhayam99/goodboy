# Settings

> **Read this when** you change the Settings studio: its scopes rail, a page, a setting row, Restore defaults and Copy from, Storage or the security findings. **Not for** providers and integrations, which live in Accounts ([connections.md](connections.md)), or the studio frame ([studios.md](studios.md)).

## A page with its own scopes rail

- The 48px band holds `‹ Back to app` with its Esc hint and nothing else.
- `SettingsScopesLayout` draws a `StudioRailLayout` named Settings pages
  (`placement="page"` beside the column, `chrome` on Workspaces): the fold control in
  its first row, the groups under it, the page as the detail
  (`data-settings-detail`).
- The rail folds like every page rail (`goodboy:studio-rail-folded:settings:v1`)
  and by itself under 880px of page; the folded strip keeps Show. With no saved choice it starts folded in a
  window under 1200px (`foldedByDefaultBelow`); a saved choice always wins.
- The detail is a container (`detailClassName="@container"`): under 600px a Models
  row drops its description and keeps the model, the effort and the Auto or Pinned
  chip.
- The Settings row in the foot is lit while open. Back to app, Esc and Back land
  alike, and a session key (⌃Tab, ⌥⌘↓, ⌘⇧[) or any column row closes Settings on
  its way.

## Settings opens on a page, never on a grid

The door, ⌘, and Search or run land on the page opened last, in memory only
(`lastSettingsFocus`, slice `settings-last-page`).

- The first open after launch lands on Look and alerts (id `general`); a
  remembered page that no longer exists (a workspace page, a removed provider, the
  old Runs page) falls back to it (`resolveSettingsFocus`).
- A link that names a page (a scope, a section, a provider, a tool) opens it.
  `scope: 'home'` is the alias for "the last page"; `SettingsStudio` resolves it
  once and amends the history entry to the concrete page.
- Status lines are read once per studio (`useSettingsStatus`, on the minute clock of
  `useNow`). Opening Settings loads nothing beyond one `bridge_status` read: no
  storage scan, no branch scan, no provider refresh.

### The rail is the only index

Two groups, each under its own heading, so what is yours and what belongs to a
workspace never mix:

- **On this Mac**, from `settingsDirectory`. Its list is named This Mac settings.
- **In Harborline** (the open workspace), from `WORKSPACE_SETTINGS_PAGES`
  (`features/workspace/`): Models, then the sections of Rules in their order. A row
  has an arrow and opens the Workspace page; Back returns here. With no workspace
  open the group is not drawn.

- Every row is one 28px line (`SettingsNavRow`): a group row carries its icon, a
  page row is nested one step, and no row has a second line, a
  count or an identity.
- A row that needs something shows a 6px dot named by its sentence (Update needed,
  Signed out, Can't check, Not confirmed, Refused your runs, Error, Claude is about
  to run out). The sentence lives on the page: a provider about to run out opens on
  a notice (`ProviderAttentionNotice`).

### Search

- Every page is a Search or run entry (`settingsPaletteEntries`, `Settings: Storage
and search`, `Providers: Claude`, `Workspace settings: Models`) from the same
  list; a `Workspace settings` entry opens the Workspace page. Every setting row has a key in one registry (`settingRows.ts`: label, help,
  page, band, former names), listed in ⌘K too, tagged `Setting` with "Page · Band";
  ⌘K leaves out Pair an iPhone, already a command.
- Settings has no search field of its own: ⌘K is the one search, and every page and
  row above is in it.
- A row pick opens its page on the same entry with `row` in the focus; the row
  scrolls into view and lights for a moment (`useSettingRowAnchor`, fed by
  `SettingRowFocusContext` inside `SettingRow` through its `rowKey`; `FieldRow`
  takes `anchor` and `isHighlighted`), then the focus drops `row`. A workspace row
  opens the Workspace page with `row` in the studio address, and `WorkspacePage`
  provides the same context. A workspace field row finds its key by field
  (`settingRowKeyOfField`).

## Pages

One page per job. The panel shows one item at a time and enters with `nav-step-in`
(`SETTINGS_PANE_ENTRY`), so no scope adds a second rail column; every panel keeps
the reading width.

### This Mac

These pages sit under their heading whatever scope is active, so switching scope
never moves a row under the pointer (`appSections.ts`).

| Page                  | Id          | Holds                                                                                |
| --------------------- | ----------- | ------------------------------------------------------------------------------------ |
| About you             | `about-you` | Your name; for the open workspace, What agents know about you, How agents answer you |
| Look and alerts       | `general`   | Look, When an agent needs you, When the app opens                                    |
| Editor, terminal, git | `devtools`  | Open with, Git, Worktrees, Terminal in Goodboy; `advanced` is its alias              |
| Fido and meetings     | `voice`     | Talking to Fido with **Words you use**, Meetings                                     |
| Keyboard shortcuts    | `shortcuts` | the shortcut groups                                                                  |
| Storage               | `storage`   | Storage, ending with the Search band                                                 |
| Updates and backup    | `backup`    | the Updates band, the update dot, Backup, Start over; `updates` is its alias         |

- A band that is saved for one workspace says so in its heading, "for Harborline"
  (`WorkspaceMark`, also on Accounts). Two things under Initiative reach further:
  a permission rule can be saved for all workspaces, and trusted repositories are
  one list for the whole Mac. Both bands say it.
- With no workspace open, search leaves out every row a workspace owns
  (`isWorkspaceOwned`), About you's too.
- The old `updates` id opens Updates and backup at its Updates band; a remembered
  `updates` page reopens it plain.
- Old names stay search aliases (General, Advanced, Git, Search index), and every
  band keeps its name.
- iPhone stays out of the rail until `useIsIphonePaired` reads a paired phone (or
  while its page is open); both searches still list it.

### Workspace pages moved

Projects, Models, Lead and workflows, Permissions, Branches, Replies and
commits are no longer Settings pages. Every old way in lands on the Workspace page
through one mapper, `workspaceAddressOf` (`features/workspace/`): Projects,
`track-with-git`, `dev-project`, `folder-options` and `details` (with the details
form) open the Projects tab, `models` and every model task id open the Models tab,
`workflows` opens the Workflows tab, and the rest open Rules at its section
(`general`, `permissions`, `trust` and `security-findings` to Initiative, lighting the
row they meant, `spending` to Limits, `branches` and `after-merge` to Branches,
`review-replies` to Replies and commits). An unknown id opens Projects. `about-you`
and `profile` come the other way: `workspaceStudioOf` opens them on About you, in
Settings.

Inside Settings, `appSectionOf` opens the old `updates` id on **Updates and backup**
and `advanced` on **Editor, terminal, git**; an unknown id opens the first page.

- `SettingsStudio` keeps a legacy `scope: 'workspace'` focus as a redirect only: it
  replaces the history entry with the Workspace page (`openWorkspacePage`) and
  remembers nothing. So do the old app links `branches` and `security-findings`.
- `openSettings` callers, `openRunDefaults` (Rules, Limits), the palette
  entries (`WORKSPACE_SEARCH_PLACES`) and every anchored row in `settingRows.ts` use
  the same mapper; a regression test (`features/workspace/workspaceAddressOf.test.ts`) walks every old
  section id and every row and fails when an alias has no target.
- Each field's page is `FIELD_PAGE` in `features/settings/pageKeys.ts`, so Restore
  defaults, Copy from and the changed count follow a moved field; override keys
  never change. `PlanPage` (`features/settings/workspaceSettings/planPages.ts`) is only that grouping.

### Lead and workflows

The page is gone from Settings. Workflows are the **Workflows** tab of the Workspace page (`WorkflowsTab`), and `workspaceAddressOf` sends the `workflows` section there. `general` stays a `PlanPage` (labelled Every run) so the all-pages Restore defaults and Copy from still carry those fields.

### Projects

- The `Workspace` band's `Name` row renames the workspace; the page writes the
  name once, in the top bar. The page ends in a `Danger zone` with `Clear browser
data` and `Disconnect this workspace`, each confirmed in place.
- A `Terminal folder` row sits above the projects: the computed folder
  (`workspaceFolder`), `Change`, and `Use the default` when overridden
  (`setTerminalWorkspaceFolder`).
- Each folder is listed once under `Projects`. A row opens in place.
- `Starred` comes before `Other folders` (never both; one `Folders` heading with
  `Star the ones you use most.` while nothing is starred), 16px apart, each a
  `SectionHeader` with its count, Starred with `Agents and pickers list these
first.` Starred never folds; `Show N more` stays under Other folders.
- A project row is 32px on the group grid (star, kind, name, description, a base
  branch chip only when set by hand, a `Folder missing` flag) with Open in editor,
  Copy path and Remove link in a reserved column, dim at rest. The star
  (`StarToggle`, one 24px slot) is filled in the warning tone on starred rows and
  faint at rest on the others.
- Clicking the name opens an inline editor card below the row (description, base
  branch, After merge for repos, folder, scripts, facts, footer actions), starting
  at the name column (`grid-cols-subgrid`). Its `Scripts` field is in
  [session-tools.md](session-tools.md#pins).
- `starredProjectsFirst({ projects, inside })` is the one order: starred first,
  then by `name` in Settings and `recency` in pickers (`groupProjects`). The
  Sessions folder filter with a starred project and six or more projects shows the
  same headings (`shouldGroupStarred`); a search flattens them. The session Add
  folder list and the New session picker use `projectPickerGroups` instead.
- New session defaults sit in a two-column grid with help behind an info mark,
  then the `After a pull request merges` segmented control. Disconnecting is a
  ghost row at the bottom with a `ConfirmPopover`. Onboarding keeps comfortable
  rows.

### Plain folders and git

- The Git line of a row (`FolderGitCard`) says what git holds and where sessions
  work, `In the folder` or `On branches`, with the actions that fit
  (`folderGitActionsOf`): **Track with git**, **Publish**, **Work on branches** and
  **Keep editing in place**. An online repository shows none.
- **Track with git** (`TrackWithGitFlow`) and **Publish** (`PublishPanel`) open inline
  in the row. Publish shows a repository on your own GitHub account or an address,
  a visibility you must pick, and how many files go online with the list under **Show
  files**. The **Publish** button appears when all of it is answered. Creating a
  workspace never opens either: the pick row already offers **Track it with git** for
  a Code folder.
- A folder that is gone says `Folder missing` with **Choose folder** in place of the
  Git line.
- A documents folder has no git line. A row opens by itself when its git line has a
  notice or the page opens on `track-with-git` or `folder-options`.
- A plain folder's row (`PlainFolderOptions`) holds the Code project or Documents
  switch (`setFolderPurpose`; a failed write keeps the old face with the error),
  one line on what the face means, and its saved versions: the size against the
  cap (`folderHistorySize`) with Open Storage, or a failed first copy with
  Retry.
- Every window rereads the faces on focus (`useFolderFacesOnFocus`, in the top bar
  watch and on Workspaces).

## Rows, Restore defaults and Copy from

Every row has one shape (`SettingRow`): label, one help line, the control on the
right. A row off its default shows a small Reset on the label line (tooltip `Reset
to default`), after the `N folders use their own` chip of a workspace row
(`WorkspaceFieldRow`).

Restore defaults and Copy from share one inline flow:

1. The page menu (⋯) of This Mac pages that own settings offers `Restore defaults`
   and `Copy from…`; the menu of the Workspace page (`WorkspaceActions`) has `Copy
settings from a workspace` and `Put every rule back to default`, which open the flow
   under the page title.
2. The flow opens under the title as a band, never a popover: pick the workspace,
   then a preview grouped by page with a checkbox per page and the from and to
   values, then `Copy N settings`, `Back`, `Cancel`.
3. It ends on a status line with `Undo`.

- The preview is computed when the flow opens (`loadFlowSources`).
- The keys a page owns come from `pageKeys` (`features/settings/pageKeys.ts`),
  typed so a new override key does not compile without an owner.
- Provider defaults belong to Providers and are never copied, nor are projects,
  folders, integration accounts, permission history or `bootstrap.*` keys.
- Restoring writes `null`. One copy or restore is one `patchWorkspaceOverrides`
  through the queued workspace writer.

## Storage

App > Storage is the one place for disk space, scoped by a picker: every worktree
folder Goodboy made, grouped by repository, under To review, In use and Kept.

- Its cards (`Band`): Worktrees (`Scan another repository` at the foot), Branches
  with `Recently deleted`, Artifacts of deleted sessions, Transcripts and app data.
- No summary band: the meta line reads `<total> on this Mac`, or `<total> in
<workspace>` under a scope (shared transcripts and app data left out), from one
  function (`storageTotalBytes`, `storageMetaOf` through `useStorageMeta`), plus
  `Low space: N GB free on this disk` under 10 GB free.
- Sizes are measured one folder at a time after boot, never on the boot path; the
  scan sends nothing.

### Scope

`StorageScopePicker` (a `Listbox`) sits in the header next to `Check again`
(`StorageHeaderActions`), which rereads the scope's sizes and branches
(`StorageCheckAgain`).

- It lists this window's workspace, every other workspace with its weight,
  `Removed workspaces` (folders whose workspace is gone or never linked) and `All
workspaces` with the machine total.
- The scope drives the total, the worktrees and the artifacts together
  (`storageScope`, `resolveStorageScope`), defaulting to this window's workspace,
  or all without one. A scope other than all leaves App data out of the total.
- `openStorage` and the cleanup notifications land on Storage. The workspace
  page's Notice and the `open-orphan-worktrees` action open it scoped to that
  workspace (`openStorage({ scope })`); the `open-storage` nudge opens it scoped to
  all.

### Worktrees

- The header holds the filters and `Remove N safe folders · size`
  (`WorktreeRemoveButton`), the idle-days sentence as its help. The folder `...`
  shows on hover and focus. `Prune` is a secondary that confirms.
- `Folder for new worktrees` (`WorktreePlaceRow`) shows the folder in use, `Change`
  and, once changed, the reset every setting row has. A refused folder says why
  under the row and changes nothing. A folder that isn't there says so.
- `Suggest cleanup after` is the band's last row (`StorageSuggestAfterRow`); a
  failed save keeps the old number.
- The only bulk action removes clean folders idle past that. A folder with changes,
  an operation in progress, a writer lease or no git registration never joins it
  and says why.
- **One nudge, never a modal.** `evaluateStorageNudge` sends a
  `storage-reclaimable` notification (action `open-storage`) past 10 GB, then stays
  quiet 14 days and speaks again only after another 10 GB. The thresholds and the
  last nudge are settings (`storage.suggestAfterDays`, `storage.lastNudgeAt`,
  `storage.lastNudgeBytes`).

### Branches

`BranchesSection` (`BranchesPage` in `StoragePage`) lists local branches under
Worktrees, in the same scope, hidden under `Removed workspaces`. Its header reads
`N safe to delete · M need a look` (`branchesMetaOf` in `BranchesHeader`).

- **It scans only when it opens**: `git for-each-ref` over the local branches, one
  over `origin` and one for the distance behind the base (`project_branches`).
  Fields split on a unit separator, so a name with `|` still lists; a git without
  the batched distance counts per branch. The merge test is cached by both tips
  (4096 entries) and fed each branch's merged pull request head
  (`listMergedRequestHeads`). Protected branches (the base, `main`, `master`, `develop`) never show; a branch held by a worktree lists, and a delete keeps it until that worktree is removed.
- One select filters: `Safe to delete` (default: merged by merge commit or rebase,
  merged by its pull request with nothing after the merged head, or never used),
  `Check first` (`Merged, then N new commits`, unmerged and gone on origin, local
  only over 30 days, or older than 90 days; never preselected), `All`.
- Every row, Recently deleted included, sits on one grid (`BRANCH_TABLE_GRID`, cells
  marked `data-cell`): select, branch with its session title under it, folder,
  state chip (`Merged`, `No commits` or the verdict, how it merged and where it
  lives in its tooltip), last commit's age, and the action cell (`row-actions`).
- Delete reads the `branch` kind (`branch.delete`). A merged branch goes at once
  with `Undo`; an unmerged one confirms in a popover, and the bulk bar counts the
  commits it takes. `Also delete N on origin` shows only for Goodboy's own pushed
  branches where GitHub does not already delete merged branches.
- Deletes use the after-merge rule's compare-and-delete and 14-day restore. A
  branch another worktree holds reads Protected, so its folder goes first.
- **Recently deleted** is a fold row loaded from `deleted_branches` on open (which
  also releases refs of deletions older than 14 days): the sha under the branch,
  the days left as the chip, Restore and delete for good.

### Artifacts from deleted sessions

Plans, reports and wireframes whose session is gone, under To review and Kept, with
Open, Keep (30 days or always) and Delete (a `ConfirmPopover`). Its one bulk action
deletes the unused ones. Artifacts never nudge on their own.

## Security findings

`Secrets in saved scripts` is a fold at the end of Initiative, in the Rules of the workspace
(`SecurityFindingsSection`, handed to `PermissionsSettings` as `secrets`). It says
`None`, or opens by itself when something was found. The old `security-findings`
address lands on it and lights it (`SECRETS_ROW`).

- It scans the text Goodboy keeps for a workspace for known token shapes
  (`scanTextForSecrets`, packages/core). Only saved scripts are scanned.
- Each hit is fingerprinted with sha256, never stored as a value
  (`security_findings`, `recordSecurityFindings`).
- A save reconciles that subject: new fingerprints open, missing ones resolve, and
  "Not a secret" (`dismissSecurityFinding`) stays dismissed for the same value
  until "Flag again".
- Without a workspace the page says so instead of scanning.

## Rail tone is state, never decoration

Each row carries its `CONCEPT_ICONS` icon. One reader, `railSubtitles({ state,
nowMs })`, owns every row's sentence and tone; `useSettingsStatus`
calls it once per studio for the rail and the home, and a test mounts the home on
the strict `invoke` mock to keep it free of commands at render.

| Row     | Dot                                                                                                                              |
| ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Updates | info while an update is ready (`updatesText`)                                                                                    |
| Storage | info with "N GB can go" past 10 GB of clean idle folders; warning under 10 GB free with at least 1 GB to go (`storageAttention`) |

- A dot means "needs you", never "connected": provider and tool health lives on
  the rows and the door of Accounts.
- No rail row is red. Destructive actions close their page in a `Danger zone`
  (Delete all data, Disconnect) and turn red only in their inline confirm.
- Every group is a named `Band` (eyebrow outside) with gap and no `Divider`; a band
  name never repeats its only row, and no group has a bare `Eyebrow`
  (`settings-section-titles-are-bands`). The workspace page is the exception: one
  column of eyebrow sections 24px apart, titled with the workspace name, renamed in
  place.

## Tests

- `settingRows.test.tsx` renders every page and fails when a registry label no
  longer renders, a rendered `data-anchor` key is missing from the registry, or a
  registry row renders without its anchor (`ProfileForm`'s fields and Pair an
  iPhone excepted).
