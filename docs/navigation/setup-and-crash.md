# Bug sheet, setup and boot

> **Read this when** you change how a bug is filed, what happens after a crash or a frozen window, the first-run setup, or what the window shows while it boots. **Not for** Home and the New workspace form ([home-and-drawer.md](home-and-drawer.md)) or the setup card's place on the Board ([features/board.md](../features/board.md)).

## The sheet

One sheet files every bug. `ReportSheetHost`
(`features/bug-report/components/ReportSheetHost`) floats it at the bottom of the
window, centred, with no overlay, so the page stays live. Opening it reads the screen
you are on before anything moves, so Settings stays open under it.

Doors: Report a bug in the Help panel
(`apps/desktop/src/features/help/HelpPanel/HelpFoot.tsx`); Report a bug in the palette (also
answering bug, issue, feedback, crash and broken); **Help > Report a Bug** in the
macOS menu bar (`app_menu.rs` emits `goodboy://menu` with `menu.reportBug`, run by
`useMenuCommands`, no key); Report this error on a warning or error notification, which
attaches it.

- **One line is the title**, where the cursor starts. ⇥ or Add detail opens a longer
  field, ⌘↵ sends, Esc closes; both stay in the `bugReportDraft` slice until sent.
- **Every attached part is a chip**: version and build, system, screen, CLI
  versions, and the notification or error when there is one. A chip's × leaves it
  out; the dashed chip puts it back.
- **What gets sent** opens the exact text that leaves, with the count of redactions
  and the list of what never leaves.
- **The button says where it goes.** With GitHub connected it is Send, filing through
  `gh` under your account, the toast linking it; while you type, a matching open issue
  shows above the chips with Add mine there, which comments instead. Without GitHub
  it is Open on GitHub, a prefilled link, the full text going to the clipboard first
  when it does not fit.
- The titles Report this crash, Report this error and Report this freeze have one
  source, `NAMES`, read by the sheet, the notification row, the crash screen and the
  startup screen.
- **Crash and startup failure.** The crash screen shows the sheet inline under the
  error, with the error and our stack frames attached and the line `Crash: <kind>`;
  the startup error screen opens it with Report this error. Neither needs the store.

### After a crash the app could not show

An uncaught window error or a panic leaves `~/.goodboy/last-crash.json`. The next
launch shows one persistent toast with when and where ("The app closed unexpectedly
last time, after a panic" or "The app hit an error last time, when the window kept
running"). Report it opens the sheet as Report this crash or Report this error with
the error and the last action names attached; Dismiss deletes the record.
`LastCrashBridge` claims the record, so one window shows it.

### A frozen window

1. Each window calls `window_heartbeat` every 5 seconds (`useWindowHeartbeat`,
   mounted by `LastCrashBridge`), saying whether it is visible.
2. A Rust thread (`window_heartbeat.rs`, release builds only) checks every 2
   seconds.
3. A window that showed itself and has been silent for 30 seconds is written once to
   the same `last-crash.json` as kind `freeze` ("The window stopped answering for 47
   seconds"), unless the record holds one not shown yet.
4. When the beats return the reply says so, and the window offers it at once ("Goodboy
   stopped answering", Report this freeze); if the app closed while frozen, the next
   launch offers it.

A hidden, minimized or closed window is never counted, nor a gap in which the
machine slept: the thread notices its own tick, or the wall clock against the
monotonic clock, jumped, and restarts every window's count. On Windows the monotonic
clock may count through a sleep, so only the tick catches it. Nothing leaves the
computer before you press Report it.

## First-run setup

One full-screen page (`features/onboarding/OnboardingWizard/FirstLaunch.tsx`): a bar
with the name and Set up later, and on the sheet a 640 px column with three steps
(`LaunchStep`: a node, a line, a title). A done step is one line with its proof and
Change, one step is open, a later one is its name.

- **The step is derived, never stored** (`currentStepOf`): no agent, then the agent;
  no folder in the workspace, then the code; else the first task. Change opens a done
  step until it is answered. `onboarding.step` is written for the words of a stopped
  setup only, and old ids map on (`savedWizardStepOf`).
- It opens in the main window on a first run, on a relaunch with setup unfinished, and
  on `goodboy:open-onboarding-wizard`. Set up later writes `onboarding.wizard = later`,
  Start writes `done`. A second window shows no setup.
- Enter on the page presses the one filled button (`data-launch-primary`). Arrows move
  in a list (`PickRows`), and Enter on a row uses it.
- Escape closes an inner layer (a frame, a field). It never ends setup.

### The steps

1. **The agent** (`AgentStep`, `useLaunchAgent`). Every CLI is asked at once
   (`useAgentDetection`, `probeAgent`), again on window focus and when a sign in ends,
   dropping an older check's answer. A CLI silent for 5 seconds no longer holds the
   page. Who works first is `defaultAgentOf`. A workspace with an agent or a provider
   order of its own decides (`workspaceAgentOf`, also the empty Board), so the page names
   the agent the run uses. Else it is your pick, the saved one (`agents.default`) or the
   only ready one, and the workspace takes it (`fillWorkspaceAgent`). With several ready
   and none of these the page asks, sorted by name. A pick goes first in the order of the
   workspace (`putAgentFirst`).
   With none it lists accounts, and a row opens the [agent's frame](../providers/connect.md)
   (`ProviderConnect`) or, for a key, `KeyConnect`. A plan without the agent
   (`canPlanRunAgent`) is never ready, nor is one whose sign in is still open
   (`readyAgents`). An agent that can't say who is signed in stays in the accounts, so
   its sign in can be opened again.
2. **The code** (`CodeStep`) is the body of `NewWorkspaceForm` in first-run mode
   ([home-and-drawer.md](home-and-drawer.md#starting-a-project-from-nothing)). There
   is no permissions question: one line says that new sessions start with Full access
   (`PermissionLine`). Change makes the
   new workspace first, takes over folders the old one held, then disconnects the old
   one if the database holds no session of it (`hasWorkspaceSessions`). The task already
   written goes along (`carryTask`), but not the explain task, which names the old folder.
   A workspace with a task of its own keeps it, and the one that arrives waits under **Put
   your text back**.
3. **The first task** (`FirstTask`, also the empty Board): assigned issues of the
   connected sources, the explain task, and the field. The draft of New session comes
   first: its text is in the field and its folders stay. The explain task sets own text
   aside (`heldGoal`), and **Put your text back** or the start gives it back. A pick links the issue to the
   draft and writes its goal. While the field holds the explain text the run starts Read
   only (`holdSessionMode`), and the line under it says so; an edit lifts it. Level,
   limit and model are the defaults. A failed start keeps the page and the text.

**Open your backup** (`BackupStep`, only while there is no workspace) is the import of
Settings with the same preview, then the tool accounts of the backup, each repaired in
place with `ConnectTool`. The code step then says which folders are missing and which stay
in another workspace ([backup.md](../architecture/backup.md)). If none came back it asks
for the code of the restored workspace, and the folders go in there. Setup opens on the
workspace that has a folder, right after a backup and on a relaunch (`setupWorkspaceOf`).

### A setup that stopped

`SetupLine` on the empty Board and the card on Workspaces say it in one sentence
(`setupStopLineOf`, `useSetupResume`): "Setup stopped at your code. Claude is ready."
Go on opens the page. The × hides the line for good.

## Boot

The splash is the tile, the name, a 160 px determinate bar and the phase word on the
setup backdrop. The bar moves one sixth per real `bootPhase` write
(`BOOT_PHASE_ORDER`, `bootProgressPercent`), never on a timer, jumping under reduced
motion. Settings, agent credentials and workspaces load together, so the word shows
the first still loading and never steps back.

1. Once the launch knows its workspace, `showLaunchShell` sets `isShellReady` with
   that workspace current and `boardReady` false.
2. `App` mounts the real top bar, the places rail, the Board (`BoardSkeleton` lanes)
   and the tool rail, so the palette and the workspace switch already work. The Board
   is its own chunk (`LazyWorkspaceBoard`), asked for as `App` mounts and loaded once. A
   failed load draws the page fallback, and Retry loads it again.
3. The cards replace their skeletons in the one commit that sets `boardReady`; no
   empty state ("What should get done first?", "Add a folder first") draws before it
   (`empty-before-loaded.test.ts`).
4. The last session opens in place, its parts swapping from their skeletons; idle
   loads come last.

- A launch with no workspace mounts the launcher or the setup on `ready`. A failed
  launch, before or after the shell shows, puts the error screen back
  (`AppBootSplash`, on `bootPhase === 'error'`), and Retry hides the shell until the
  next workspace is known. The `boot-shell` scenes show the three states.
- `BootSplashExit` crossfades the splash out over 200 ms on top of the shell (same
  `BootStage`, so the tile stays put), with no fixed wait; reduced motion removes it
  at once.
- The window opens hidden and `useRevealWindow` shows it after the first paint (Rust
  shows it after 3 s if the page never does), so a light theme never flashes dark.
  Before React, `index.html` paints the same chrome and tile in both themes, and the
  native background is the dark chrome `#0d0e10` (`boot-shell-paints-the-chrome.test.ts`
  pins both to `styles.css`).
