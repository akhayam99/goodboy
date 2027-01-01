# The Monitoring panel

> **Read this when** you change what the Monitoring panel lists, its groups,
> folds, columns or alerts, or how it knows which branch a process belongs to.
> **Not for** how the machine is read or a process is stopped, see
> [monitor.md](monitor.md).

The panel is `MonitoringPane`, in a drawer that loads on first open. Its drawer
stays out of saved layouts (`UNSAVED_DRAWER_KINDS`).

## Reads

- `useMonitorPolling` joins every caller to one shared interval
  (`joinMonitorPoll`).
- A scan that answers nothing is an error that keeps the old snapshot
  (`createMonitorRefresh`), never an empty list: an empty list would call a busy
  port free.
- `monitoringAttentionOf` feeds the tool button and the Now chip from the store,
  so it never reports a stuck process. `useMonitoringAlerts` adds that one in
  the pane, which holds the idle counts.

## What belongs to which branch

- Every spawn records its agent, its run, its mount and the branch read from the
  HEAD of the worktree (`proc/ledger.rs`, `proc/git_head.rs`). A terminal or a
  script takes the mount that holds its folder. The ledger is in memory only.
- `ledgerMountOf` prefers the recorded mount and branch over the branch the
  mount has now, unless the ledger confirmed that branch outside the folder of
  the mount.
- `mountContaining` maps a process to the mount whose worktree holds its folder
  and never matches an empty path.
- **A renamed branch** is followed only through a `Branch: renamed` line of the
  reflog that names it, never through HEAD. The line must be at or after the
  start of the process, from a name not made again since, and after the line
  seen at spawn (`git_head::reflog_mark`). When no reflog holds that line any
  more, the plain lookup runs. Without a rename line the recorded name stays.
  HEAD would name whatever branch somebody checked out later.
- The same branch name in another workspace or repository never matches: the
  address carries the workspace, the project and the branch.

## What the panel remembers

- Search text and open folds are kept per workspace (`monitoring-view` slice),
  and the scroll per list, so the full list and each branch keep their own.
- **A fold on a process** is keyed by pid and `birthId`, the birth time from the
  system, so a reused pid starts closed. When the birth can't be read (a process
  of another user) the key uses the pid and the command. A full snapshot drops
  the keys of processes it no longer lists (`pruneProcessFolds`).

## Rows and stops

- `FitColumns` keeps the columns whose widths fit and drops the lowest priority
  first. Every row reads the same set. A cut name or command shows whole in a
  `Tooltip`.
- A second stop of the same pid is ignored, and the runs of agents skip the five
  seconds. Force stop and the command line reach the row as window events
  (`useRowRequests`).
- A group with no measure of its disk shows none. A zero would be a lie.
