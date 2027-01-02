# The foot of the sidebar

> **Read this when** you change Accounts, Settings, the Update mark or the profile row at the foot of the sidebar. **Not for** the places and the lists of sessions above them, see [surfaces.md](../surfaces.md#the-sidebar).

## The sidebar foot

From the top: Accounts, Settings (⌘,), the Update mark while an update waits, and the
profile row. They are sidebar rows (`ShellRailItem` in its `sidebar` form).

- **Settings** opens the last settings page, with or without a workspace. The settings
  of the workspace are on the Workspace page.
- The sidebar shows no version line: it is in the Update card, Settings and What's new.
  Help has its own door, the "?" in a page head ([help.md](../help.md)), and Pair an
  iPhone lives in Settings (`openPairDevice`).
- `useRailFootEffects` holds the restart when idle (`useRestartWhenIdle`), the anchor
  the update card opens beside, and the onboarding re-read when a secondary window takes
  focus.

### The profile row

`ProfileRow` is the last stop of the arrow keys. It shows the name the person typed
(`profile.name`), else the name git has for the first repository of the workspace
(`folder_git_author_name`, read by `useProfileName` and never saved), else **About you**
with a neutral glyph. With a name it draws initials on a calm tone chosen from the name
(`Avatar`, `look="tone"`). A click opens About you in Settings. Outside a workspace there is
no profile row, and the row carries no mark.

### The Update mark

`UpdateRailMark` is one more row above the profile row, never in its place: one shape,
no version, the word **Update**. `updateMarkOf` (`features/updater/updateMark.ts`) gives
its glyph, tone, edge and word by state: an arrow while an update is ready, the percent
while it downloads, an alert in `danger` when it failed.

- It breathes on arrival (`animate-arrival-breath`) and then holds still; reduced motion
  shows only the tint.
- A click toggles the update card (`toggleUpdateCard`) beside the row
  ([right-drawer.md](../right-drawer.md#floating-surfaces)). Its copy, arrival and snooze
  are `UpdateArrivalCard`, `updateCardCopy` and `updateSnoozeGate`. While agents run the
  card also offers a restart when they finish, and a failed update says that nothing
  changed.
- The workspace launcher has no sidebar and shows the update as the `UpdatePill` pill.
