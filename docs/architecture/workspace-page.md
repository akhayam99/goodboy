# The Workspace page

> **Read this when** you change a tab, a card or a rule of the Workspace page,
> the details of a workspace, the switch to another one, or the list of projects
> behind. **Not for** what a workspace is or how one is made, see
> [workspaces.md](../concepts/workspaces.md), or how a setting saves, see
> [settings.md](../concepts/settings.md).

`WorkspacePage` is in `app/components/WorkspacePage/`. `workspacePage` is the
destination, `workspace` is the kind of its address
(`{ kind: 'workspace', tab, section }`), and the sidebar item `workspace` is the
switcher: three names, three things.

## Tabs and sections

- `WORKSPACE_TABS` is the list and `WORKSPACE_TAB_BODIES` maps each to its body,
  so a new tab is one entry in each. An unknown tab opens Overview.
- The Rules tab draws `RULES_SECTIONS`, with the old ids in
  `FORMER_RULES_SECTIONS`. Its bands are the same components Settings mounts, so
  a band is never copied.
- `workspaceAddressOf` is the one mapper from an old section id to a tab and a
  section. An old link or a search goes through it.
- The saved layout is a one way door for the release before
  (`rollback-previous-release.test.ts`, [versioning.md](../versioning.md)).
- `RULES_LINK_TARGET` is the one place that says where **Open rules** goes.

## The cards of Overview

- The tab holds no state. `OverviewCards` calls one read hook for each card and
  hands it plain props.
- **No second total.** Spend comes from `spendFigures` over `useWorkspaceSpend`,
  the function the provider page reads. The role of a provider is the text the
  Models tab shows (`policyRowStatus`). This month reads `useImpactMetrics` with
  `isCountsOnly`: the queries of Impact, with no sweep of the hosts.
- A row is one button and has no right-click menu, because `PROJECT_KIND` needs
  a session id. An inviting text outside a button or a link fails
  `overviewCardsInvite.test.tsx`.
- `openProject` pushes an address whose section is the project
  (`projectSectionOf`). That makes a history entry of its own, so Back returns
  to Overview. An unknown id focuses nothing.

## Writes

- **Details.** `updateWorkspaceDetails` writes by workspace id, changes the
  store only after the write returned, and drops an older save that answers
  late.
- **The level is one value.** `auto.level` holds it, and `changeStopsLevel` is
  one `changeAutoLevel` write.
- **Copy settings and Put every rule back** run in `WorkspaceSettingsFlow`.

## Projects that are behind

- `useRepoStatus` feeds the count in the sidebar, the list it opens and the
  Projects tab, and the three draw the same `RepoStateMark`, `RepoStateAction`
  and `RepoStateNote`.
- `pullRepoBases` settles each project by itself. `checkoutWriterOf` refuses a
  folder where an agent writes on the base branch, and `pullReasonOf` words the
  error of git. `reportPullFailures` writes the line of the bell, since the list
  may be closed.

## Switching to another workspace

The tile pulses while `switchingToWorkspaceId` is set and the Board draws its
skeleton. A failed load keeps `workspaceSwitchError` with the id, and **Retry**
asks for that one. The line floats beside the tile (`AnchoredLayer`), or the
sidebar would cut it.
