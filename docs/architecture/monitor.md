# Process monitor

> **Read this when** you change how the app reads listeners and processes on
> the machine, stops a process, or files a port into a layer. **Not for** how
> Goodboy tags and reaps its own spawns ([processes.md](processes.md)). The
> other pages are listed in [architecture.md](../architecture.md).

## The snapshot

`monitor/mod.rs` answers `monitor_snapshot` with
`{ listeners, processes, taken_at, platform_supported }` (the last one is
`isPlatformSupported` on the wire). An optional `ports` list narrows the
listener scan. Every tool call runs through `proc::probe::run` with a 2 second
deadline.

| Platform | One read of the machine                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------- |
| macOS    | `lsof -nP -iTCP -sTCP:LISTEN -Fpn`, one `ps -axo`, one batched `lsof -a -d cwd -p` and one `ps -o pid=,args=` |
| Linux    | `/proc/net/tcp`, `tcp6` and the `/proc/<pid>/fd` socket inodes                                                |
| Windows  | nothing, and `platform_supported: false`                                                                      |

Windows waits for a version that can also list the ports. The tree of a run is
there already (`proc/tree.rs`), but a page with runs and no ports would call a
busy port free, so it says it is not supported instead.

`processes` holds only the listener holders and every process in a process
group the ledger knows, so the page can tell a leftover from a stranger.

`cpu_percent` is the average over the whole life of the process (`%cpu` of
`ps`, ticks over lifetime on Linux), so a server that hung two hours ago still
reads low. The same `ps` call also asks for `time=` (the CPU time used), and
`monitor/cpu_instant.rs` keeps the last reading of each process in memory,
keyed by pid and birth id. The next snapshot sets `cpu_instant_percent` to the
CPU seconds used since that reading over the wall seconds between them. A first
reading, a window under half a second and a reused pid carry no value, and the
field is then absent on the wire. Nothing is saved to disk.

`monitor_disk(paths)` (`monitor/disk.rs`) answers one
`{ path, bytes, state: "measured" | "missing" | "timed-out" }` per folder, from
`du -sk` with a 20 second deadline. Windows has no `du`, so there `size_until`
(`monitor/folder_size.rs`) walks the folder with the same deadline and follows no
link. A reading is cached in memory for 5 minutes,
and it never runs inside a snapshot, so a large `node_modules` cannot slow the
5 second cadence.

`args_masked` replaces with `***` the value of `--token=`, `--password=`,
`--secret=`, a bare flag followed by its value, and any `KEY=value` whose key
contains TOKEN, SECRET, PASSWORD or KEY. It is never logged.

`monitor_watched_ports(project_root)` reads the ports a project declares and
keeps nothing else from those files: package.json scripts, `PORT` and `*_PORT`
integers in `.env`, `.env.local`, `.env.development`, `server.port` in the vite
config, and published compose ports.

## Stopping a process

`monitor_stop(pid, force, birthId)` (`monitor/stop.rs`) answers
`{ outcome: "stopped" | "still-running" | "refused", reason }`.

1. It refuses pid 1, this app, the processes that started it, a pid whose uid
   is not the app's and a pid missing from a fresh snapshot.
   It also refuses, with `process-replaced` or `birth-unknown`, when the birth
   id it reads for the pid right before signalling is not the `birthId` the
   caller sampled, or is missing on either side. Nothing is signalled then.
2. It sends SIGTERM (SIGKILL with `force`) and polls for up to 3 seconds; a
   zombie counts as gone. On Windows the same refusals come first and
   the process is then ended at once: there is no polite stop.

The Goodboy rows never call it first. `stopGoodboyRow` routes to the script
cancel, the terminal close or the turn cancel, and falls back to
`monitor_stop` only when the app owns nothing for that process.

## The port join

`attributePorts` (`packages/core/src/monitoring`) joins the snapshot, the
ledger, the sessions' worktrees and the projects into one row per listener.
First match wins:

1. A Goodboy script, terminal or agent turn: the ledger row holding the pid,
   its parent or its group.
2. A session worktree, by the longest cwd prefix.
3. A project's main checkout.
4. Else an external process, by name.

- A watched port held by one worktree while another worktree of the same
  project runs carries `collision: { others }`.
- Each row carries the `source` that named its port (`script`, `env`, `vite`,
  `compose` or `learned`). Declared ports nobody holds come back as `free`
  rows.
- A port a Goodboy-owned process held joins the project's learned set
  (`monitor.learnedPorts.<id>`).

The pins are global settings, not per project: `monitor.pinnedPorts` holds the
user's pinned ports with an optional description, and `monitor.hiddenPorts`
the ports hidden from a layer. The first load folds the old
`monitor.watchedPorts.<id>` keys into the pins and deletes them.

`features/monitoring/splitPortRows.ts` files each port in one layer: Pinned,
Run by Goodboy, From workspace, then Listening on this Mac. The store slice
`store/slices/monitoring/` keeps the snapshot and applies a result only if its
`takenAt` is not older than the one held. A scan that finds the same listeners,
processes and ledger keeps the held snapshot and only moves `monitorCheckedAt`,
so the page that shows the age still reads fresh and nothing else renders.

## What the store keeps for the panel

Each full scan also pushes the summed instant CPU and memory into a ring of 60
readings (`monitorHistory`, 5 minutes at the 5 second cadence) and counts, per
process, the consecutive readings at or above 80% of a core
(`monitorHotStreaks`). Both live in memory only. `monitor_disk` results sit in
`monitorDisk`, keyed by folder, and a failed read keeps the old numbers and sets
`monitorDiskError`. A requested stop waits in `monitorPendingStops` until its
5 seconds end. The thresholds are data in `@goodboy/core/monitoring`
(`MONITORING_ALERT_THRESHOLDS`), never numbers in a component.

`monitoringTotalsOf` is the one function that adds CPU, memory, processes, ports
in use and disk, and each number has one owner: `processLoadOf` (CPU and memory
of every process in the snapshot, the listeners on this Mac and what Goodboy
started), `portsInUseOf` over `portRowsOnMacOf` (every unhidden listening port
on this Mac, which the Now chip counts too) and `diskBytesOf` (the folder sizes
of all session worktrees, not the disk of the Mac). The search box filters the
list only, so the summary cards never move with it. Each card carries a quiet
caption that names its scope.

`monitorItemsOf` makes one item per process and `sessionGroupsOf`
files the items under the worktree of their session, sorted by the one sort
(CPU, Memory, New or Name). `monitoringAlertsOf` turns the same items into the
five cases worth a look, worst first.

## Stopping and attention

`scheduleStop` turns a Stop into a `PendingStop` and one timer per pid
(`stopTimers.ts`). It samples the process birth id from the snapshot when Stop is chosen and keeps it in the `PendingStop`; every stop path (single, group, leftovers, force) sends it. When the 5 seconds end it calls `stopProcess`, or
`stopGoodboyRow` for a process Goodboy started; `cancelStop` and `stopNow`
end the wait early, and an agent run (turn, chat, planner, summary) skips it.
`monitorLastStop` is set only once the process is gone from the next snapshot
or `monitor_stop` answered `stopped`. Force stop never waits: its action asks
the row to open a strip, and the strip sends `monitor_stop` with `force`.

`monitoringAttentionOf` reads the alerts from the store for the rail and the
Now chip, so it never reports a stuck process, which needs the idle counts the
pane keeps. `useMonitoringAlerts` adds it for the pane. Neither shows a toast.
