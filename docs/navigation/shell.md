# The shell

> **Read this when** you change the frame of the window: the skeleton, the top bar, the rail foot, the menu bar or a column door. **Not for** context menus ([context-menus.md](context-menus.md)), the slots and the places rail ([surfaces.md](surfaces.md)), shortcuts ([shortcuts.md](shortcuts.md)) or the bug sheet and setup ([setup-and-crash.md](setup-and-crash.md)).

## Skeleton

The window is one strip of chrome (the top bar), the places rail on the left, one
main slot and, inside a workspace, a right rail with a dock. Nine principles say
where each thing lives. A **holds** principle is true today and guarded by a
test; a **target** is the direction, with no test yet, and the unit that makes it
true turns it into **holds** and adds its guard. A unit that changes the skeleton
edits this section first.

1. **Left is where you go. Holds.** The places rail
   ([surfaces.md](surfaces.md#the-places-rail)) holds New and the places in one
   even column (every day, then reference, then set up at the foot), each with its meaning, and no tool. One row is lit, always one: an open session lights its own row. The Sessions
   section of the sidebar moves between sessions without the Board
   (`ShellLeft/index.test.tsx`, `regressions/places-rail.test.tsx`).
2. **Right is what you hold. Holds.** The right rail sits at the sheet's right edge
   on every workspace screen: the session tools on a session page, Terminal and
   Browser everywhere. They stay open across every move inside the place they were
   opened in, and on Tasks and Chat the page's panel and the dock stay
   open together, the panel left of the dock (`toolsStay.test.ts`,
   `StudioFrame/panelAndDock.test.tsx`).
3. **One home, one name. Target.** Owned by Column doors.
4. **A page replaces the page. Target.** Owned by Surfaces.
5. **The top bar is identity, movement and live state. Target.** It holds no
   control for another container; every chip opening the home of its number is
   target.
6. **The bottom-left is the app's corner. Target.** Owned by The rail foot.
7. **A menu shows six rows at most. Target.** Right click and `⋯` render the same
   list for an object kind; a verb past the cap is in Search or run.
8. **The sidebar resizes and never folds. Holds.** 232px by default, 200 to 400px by drag, saved.
   One toggle in the top bar hides it (`sidebar.hidden`); an old folded choice
   changes nothing (`regressions/places-rail.test.tsx`). Hidden or open, the page
   keeps the 8px inset from the window edges on both sides (`AppShell`).
9. **The right rail opens the dock on every screen. Holds.** A tool opens beside the
   page, in a session or out of one, and stays open from one place to the next
   (`watchWindowDockGrid.test.ts`).

Also guarded today:

- **A move is told once.** The sidebar foot shows `ShellTourCard` ("What moved in
  this update") to a copy whose last seen release is older than 0.57.0. `useShellTour`
  decides once and stores `shell.tourSeen` as `due` or `seen`; a new install gets
  `seen` and no card. Closing it writes `seen` and shows the error with **Try again**
  when the write fails (`ShellTourCard/index.test.tsx`). When the saved window layout
  cannot be read, boot starts the default layout and sets `isShellLayoutUnread`;
  the card then shows for that start with one more line, even after it was
  closed (`restoreLaunchLayout.test.ts`). **Reset panel layout** is one action,
  `resetShellLayout`: the palette (`resetLayoutEntry`), the View menu and the voice
  run it. It shows the sidebar and
  resets the dock grid of the open session.

- **One selected sign** and **one door for moves**
  ([model.md](model.md#one-selected-sign)), pinned by
  `__tests__/navigation/oneDoor.test.ts`. A control lights from `isCurrent`, never
  from its own state.
- **Saved layouts load without loss**: a layout and the fold choices the previous
  build wrote restore, every studio and drawer kind, the board, a session, and a
  Terminal dock without a session (`__tests__/navigation/restore-previous-build.test.ts`).
  So a persisted key, a studio kind, a drawer kind and a lens id keep their names.
- **Every route has a row** in `__tests__/surfaces/navigation-flows/`.

## Context menus

Every object's actions are written once, in the action registry
(`features/actions/`); the overflow menu, the right click and the palette read the
same list ([context-menus.md](context-menus.md)).

## Surfaces

One app layout, and every surface fills its slots: the places rail, the main slot,
the right drawer and the header actions ([surfaces.md](surfaces.md)).

## Top bar

The top bar says what is happening now; the column takes you to places;
preferences live in Settings. Every chip opens the home of its number: Now ends on
Monitoring, Usage opens the Providers menu, Spend opens Impact on its Spend tab,
the bell its own popover.

### Frame

- On macOS the traffic lights sit inside the bar, whose left zone starts 72px in
  (`--titlebar-inset`, 0 in full screen and on other systems).
- The bar is a deep drag region: any spot that is not a control moves the window,
  a double click zooms it, and controls never drag.
- One row, 40px high, a three column grid (`minmax(0,1fr) auto minmax(max-content,1fr)`) so the
  centre group sits truly centred on the window: the sidebar toggle at the left (with the workspace tile and a
  compact New session only while the sidebar is hidden), movement, the command center and the
  pen in the centre, and on the right the status chips (Now, Providers) then,
  8px apart, the theme switch, the glass switch and the bell, 4px apart, the bell last
  and in the far corner. Both switches are in Settings and in Search or run too. The empty space of the two outer columns drags the window. When the right
  group outgrows its column the grid grows it, never clips it, and the centre moves
  off true centre; the left column shrinks first.
- The five tools and the New session row are not in the bar. The tools sit in the
  footer bar ([session-tools.md](session-tools.md)) and New session sits under the
  workspace selector in the sidebar.
- The bar never edits. The bug, the update and the version live at the rail foot;
  the setup checklist is a card on the Board.

### Left: the sidebar toggle

The workspace mark sits at the top of the places rail. The bar holds the sidebar
toggle, and ⌘B (`sessions.toggle`, "Show or hide the sidebar") does the same from
anywhere (`SidebarToggle`).

- The sessions are in the sidebar itself ([surfaces.md](surfaces.md#the-sidebar)),
  not in a popover: a **Pinned** section, then a **Sessions** section with the others,
  newest activity first, and one **N finished** row that opens the done ones in place. Search or run (⌘K) finds a session by title in any
  workspace, and **Pin session** is in the session's **⋯** menu and in ⌘K.
- A row shows the title and, at its right end, the status mark (a quiet session in review takes a dot in the colour of its pull request, `columnMarkOf`), like a pinned row
  ([session-rail.md](session-rail.md#a-sessions-row)).
- Repositories are on the Workspace page ([below](#workspace-popover-and-theme)).

### Centre: movement and the command center

The movement cluster, the command center and the pen sit together in the centre
of the bar, in that order.

- `Back` and `Forward` (24px icons) name their destination in the label and the
  tooltip (`Back: Comments`, the session on a second line, `Hold to show history`
  on a third, `⌘[`). They sit at 40% with `Nothing to go back to` on an empty
  history, and open the last 12 entries on right click or a 400ms hold.
- The command center opens the palette and shows ⌘K; it never takes typing.
- Board and Chat are rail places. Board does nothing on the board, closes a studio
  over the board, and in a session goes to the board as a history entry, like ⌘⇧H
  and the Board row of the sidebar (`ShellLeft`).
- **Chat** opens the `chat` studio on the chat you had open last in this workspace
  (`lastChatByWorkspace`, memory only, `selectChatDoor`), else the most recent by
  activity, else a new chat. After New chat (in `ChatHeader`, or ⌘⇧N) it opens a
  new one until you pick a chat again. The rail place, the bar and the palette
  share the rule.
- A chat with no message is one centred stage (the glyph, **Ask about
  {workspace}**, one sentence, the composer, up to three suggestions); the first
  message docks the composer. Archiving or deleting the open chat lands on the next
  most recent one. A chat row carries a running dot or a new-reply dot.
- Start in a chat's Start work from chat panel creates the session, and
  Add to session picks one; both call `openStartRun` with the brief, which pushes
  that session's Runs and fills **Start a run** (nothing starts until Start). Back
  returns to the chat because `captureLocation` keeps `appStudio`.

### Right: Now and the bell

1. **Now**: one button that carries what is live. It shows a dot and "N running"
   only while something runs, and the transcript segment while one is recording.
   At rest it draws a faint ring and no word. Running and scripts come from
   `deriveSessionStage` through `useNowSessions`, so a running session that needs
   you does not count as running; scripts add to the same number. The tooltip
   names the unit ("2 sessions running, 1 script running"). It carries no usage:
   the providers have their own button beside it. A live
   transcription is a segment of this one button, never a new pill: a red dot and
   `mm:ss` from `useNowRecording`, with the word `Transcribing` only from a 1440
   wide bar. The popover gets a Transcribing group with **Open meeting**.
2. **Providers**: one button of provider logos, `ProvidersChip`, the last status chip.
3. **Theme switch**: a sun or moon `IconButton` (`ThemeToggle`) that flips the
   applied theme between light and dark; Settings keeps the System choice.
4. **Glass switch**: a drop `IconButton` (`MaterialToggle`) right after it. One press
   turns the glass on or off (`switchMaterial`), and it stays filled while glass is on.
5. **The bell**: the last item of the bar, in the far top right corner. Its unread
   count is drawn like a tab count (one number, capped at 9+, the quiet unread tone,
   warning when an unread item carries an action). It opens the notification popover
   and stays pressed while Notifications is open.

**New session** is the one control that starts a session (⌘N, `session.new`). It is
a row under the workspace selector in the sidebar (`NewSessionRow`) with its chord
shown, and a waiting draft puts a warning dot on it. With the sidebar hidden, an
icon-only New session (`CompactNewSession`) sits after the sidebar toggle, so the
action is never lost.

**The footer bar** (`AppFooterBar`, mounted through the `footer` slot of `AppShell`,
full window width under the sidebar and the page) holds the five tools at its right
end: Terminal, Browser, Scripts, Monitoring and Ask, in the slot `data-footer-tools`
([session-tools.md](session-tools.md)). Each shows its glyph, its name from
`chrome-wide` up, and a count or a dot. It is `h-9`, one row slimmer than the top bar.

There is no storage chip (a control that appears at a threshold breaks the model,
and "Free 7 GB" read as free disk); "N GB can go" lives on the Storage row of the
Settings rail. The bar holds no Impact, Monitoring, Spend, Limits or iPhone icon.

**The provider rings** (`ProvidersChip`) draw one logo for every connected
provider, in the provider order, and no text. `useLimitsChips` reads
`selectLimitsChips`, which keeps every connected provider and gives one that
reports no limits the state `none`. `gaugeChipsOf` keeps six rings, a provider
that is out first, and "+N" for the rest, which stay in the popover.
`ProviderGauge` hands the `UsageGauge` primitive of `packages/ui` its share and its
tone from `windowTone` (neutral, warning from the 80% of `LIMITS_WARNING_FRACTION`,
danger when the provider is out, drawn as a full ring). A provider that reports no
usage keeps an empty neutral ring and the tooltip "Doesn't share usage". A
provider with no brand logo (`hasBrandLogo` in `PROVIDER_FLAGS`) shows its
initial through `ProviderMark`. Each ring has a tooltip and an `aria-label` from
`usageRingLabelOf` ("Codex 93% used, resets 14:30").

The Providers popover lists only providers. A `ProviderRow` is the logo, the name,
the plan, and the status ("Out until Mon 00:34", "Doesn't share usage"), then one line per
window from `usageWindowFactsOf`: label, percent and reset. A row opens that
provider's page in Accounts (`openProviderUsage`), and **Open Accounts** opens the
list. With no provider connected the button is one **Connect a provider** icon.
It holds no session, port or memory: those stay in Now and in Monitoring.

**The Now popover** groups running, scripts, and This Mac
(ports in use and the iPhone link). It says "Nothing is running." when nothing
runs, and draws no other empty group. A script row moves to its session and
opens that run's output in the right drawer; a running session row opens the
session hover card after the pointer rests.

- The ports row (`NowThisMacGroup`) counts `monitoringSignalOf`, the function of
  the Monitoring tool, and opens Monitoring. A second row says the worst alert of
  `monitoringAttentionOf` ("1 process is running hot"). Both are absent until the first scan.
- The iPhone row (`IphoneEntry`) shows the link state from `useCompanionLink`, and
  opens the iPhone settings. The switch on the iPhone page hides it.
- Spend is not here: it lives in Impact.

Sessions that need you are not in the Now pill or its panel: the Board door
carries the count, and the Sessions section has no count of its own. Needs you counts three
units, and each tooltip names its own: sessions ("2 sessions need you") on the Board
door, the dock badge and Search or run; questions ("3 questions") in the
Needs you list of the session Overview; items ("4 items need you") on the Overview card and
the Runs group. The bell is unchanged.

A bar in the chrome is always a provider window; money is always a figure.

### Narrow widths

The bar is an `@container/topbar` and degrades on its own width, never the
viewport, so app zoom acts like a narrow window:

1. Below `chrome-wide` the command center narrows (its `Search or run` label shows
   from `chrome-labels` up; the workspace name is in its tooltip) and the provider
   names drop. The footer is its own `@container/footer`: its tool names drop below
   `chrome-wide` the same way.
2. Below `chrome-labels` it becomes an icon with ⌘K, and the signal words
   (`running`) drop. Counts, dots and glyphs stay, their tooltips carrying the
   words.

The traffic lights, the movement cluster, the command center, the Now button, the
bell and the five tools never hide. `chrome-labels` sits below the 1024px minimum
window, so words only drop under zoom.

### Workspace popover and theme

- **One switcher.** `WorkspaceIdentityRow` is mounted once: the name at the top of
  the sidebar, or its tile in the top bar while the sidebar is hidden
  (`CompactWorkspace`). A press or ⌘O opens its one anchored popover, and the palette
  lists workspaces as rows of its own.
- **The popover holds workspaces only** (`WorkspaceSwitcher`): this one with a tick,
  the others by last use, the disconnected with `Reconnect`, then **New workspace** and
  **Workspace settings** (the Workspace page). Impact and the projects are on the
  Workspace page, Home is a place of the sidebar.
- A row says what waits there in words with the yellow dot, or `In another window`, or
  `New activity` (`workspaceWaitOf`). The dot on the name reads the same count
  (`useAttentionElsewhere`), which the database answers for a workspace that was never
  opened here. A disconnected workspace never counts, since nobody can answer there.
- **Keys** (`useSwitcherFocus`): the focus starts on the workspace used last, or in the
  search field, which shows from seven workspaces up. The arrows, Home and End move
  through every row. Typing searches by name and folder path at any size. Enter opens,
  `⌘Enter` opens a new window, Escape closes and gives the focus back.
- **Projects behind** show on the Projects tab of the Workspace page, on the one list
  of projects (`ProjectLinkList`), never as a second list. A row carries its state,
  **Pull** or **Retry**, and the reason under it with **Open in Terminal** when a pull
  can't do it (`RepoStateMark`, `RepoStateAction`, `RepoStateNote`, `useRepoStatus`);
  an up to date one carries nothing. The projects that need something come first in
  their group (`repoAttentionRankOf`), and starred ones stay first. One line on top
  (`RepoStatusLine`) says how many are behind, when it was checked, **Pull** with the
  name of the only one that can pull or **Pull all**, and **Check now**. The fold of a row holds the rest
  (`RepoGitDetail`). Beside the **Workspace** row sits a button of its
  own (`RepoPullBadge` on `RailCountButton`), a pull arrow and the same number, named
  "N repositories behind" (`repoEntryFactsOf`). It opens the pull list: the projects
  behind, starred first, the same row pieces and **Pull all**. A pull goes on after the
  list closes, and a failure then turns the count amber and writes one bell line
  (`reportPullFailures`). The row itself always opens the page. With the sidebar hidden
  the button sits in the top bar (`CompactWorkspace`). The Projects card of the Overview has the same **Pull** on
  the row of the project.
- Opening over running agents asks first, under the row: the primary keeps them going
  in a new window, **Stop them and switch** stops them and opens here. Escape goes back
  to the row. A search with no match says `No other workspaces match`.
- **Theme is not in the bar.** Settings > This Mac > Look and alerts > Appearance
  holds the three-way choice, and the palette answers **Theme** with **Theme:
  dark**, **light** and **system**. Both call `switchTheme({ to })` in
  `shared/lib/theme.ts`, the only writer, and the swap is one paint
  (`theme-switch-is-one-paint`). No shortcut is bound to it.

## The sidebar foot

The foot is the app's corner, from the top: Accounts, Settings (⌘,), the Update
mark while an update waits, and the profile row. Accounts, Settings and Update are
sidebar rows (`ShellRailItem` in its `sidebar` form). Accounts and Settings go to
their pages. Before a workspace exists the sidebar is only Settings.

### The profile row

The profile row (`app/components/ShellLeft/ProfileRow.tsx`) is the last stop of the
arrow keys (`data-shell-rail-item="profile"`). It shows the name the user typed
(`profile.name`), else the name git has for the first repository of the workspace
(`folder_git_author_name`, read by `useProfileName` and never saved), else
**About you** with a neutral person glyph. With a name it draws a round avatar
with one or two uppercase initials on a calm tone chosen from the name (`Avatar`,
`look="tone"`). A click opens Rules, About you, whose first row holds the name.
Outside a workspace there is no profile row. Help has its own door, the "?" in a page head ([help.md](help.md)).

- The row carries no mark. The dots for unread release notes and a saved bug report draft sit on the "?" button and on the matching Help panel links ([help.md](help.md)).
- The report sheet opens beside the **Report a bug** button of the Help panel
  when it is on screen, and centred otherwise (`ReportSheetHost`, `data-report-bug`).
- The sidebar shows no version line: it is in the Update card, Settings and What's
  new.
- A GitLab or Bitbucket reachability line (`HostReachabilityLine`) under the top
  bar takes its height from the sidebar.
- `useRailFootEffects` (`app/components/ShellLeft/useRailFootEffects`) holds the
  restart when idle (`useRestartWhenIdle`), the anchor the update card opens
  beside, and the onboarding re-read when a secondary window takes focus.

### The Update mark

The Update mark (`features/updater/components/UpdateRailMark.tsx`) is one more row
above the profile row, never in its place: one shape, no pill, no version line, the
word **Update** in `primary` on `primary-subtle`. `updateMarkOf`
(`features/updater/updateMark.ts`) gives it by state:

| State          | Mark                                                                     | Card                                         |
| -------------- | ------------------------------------------------------------------------ | -------------------------------------------- |
| None           | No mark, the profile row alone                                           | None                                         |
| Available      | Arrow, word Update                                                       | Later, Update now                            |
| Downloading    | Arrow with a ring that fills, the word is the percent (`updateProgress`) | The bar fills, the button is busy            |
| Ready          | Arrow, with a `primary-edge` ring                                        | Later, Restart now                           |
| Agents running | Same as Ready                                                            | Later, Restart now, Restart when they finish |
| Queued         | Same as Ready                                                            | Later, Cancel restart, Restart now           |
| Failed         | Alert glyph, `danger` on `danger-subtle`                                 | Later, Retry (nothing changed on the Mac)    |

- It breathes three times on arrival (`animate-arrival-breath`, the `soft-pulse`
  keyframes, under `motion-safe`) and then holds still; reduced motion shows only
  the tint.
- A click toggles the update card (`toggleUpdateCard`), opened right of the rail,
  aligned with the foot (`useDropdownDirection`, side `right`, align `end`), 12px
  inside every edge ([right-drawer.md](right-drawer.md#floating-surfaces)). Its
  copy, arrival and snooze are `UpdateArrivalCard`, `updateCardCopy` and
  `updateSnoozeGate`.
- The new version is in the tooltip and in Settings. The workspace launcher, which
  has no rail, shows the update as the `UpdatePill` pill.

### What is not in the foot

- Pair an iPhone lives in Settings, iPhone (`openPairDevice` lands on
  `{ scope: 'app', section: 'iphone' }`), and in the palette. Keyboard shortcuts
  (⌘/), Report a bug, the Guide and What's new are in the Help panel, and Help
  is in the menu bar too ([help.md](help.md)).
- Every studio keeps a visible door: the flow table in
  `__tests__/surfaces/navigation-flows` gives each row that reaches a studio a
  `door` of `visible` or `palette`, and `studio-doors.test.ts` fails on a studio
  kind with no `visible` row. Mail is the one exception: it opens from the palette only.

## Menu bar

On macOS the app has seven menus:

| Menu    | Rows                                                                                                       |
| ------- | ---------------------------------------------------------------------------------------------------------- |
| Goodboy | About, Check for Updates, Settings, Services, Hide, Hide Others, Show All, Quit                            |
| File    | New Session, New Chat, New Terminal, New Workspace, Close, Close the panel                                 |
| Edit    | the native rows, then Search                                                                               |
| View    | Show or Hide the Sidebar, Search or Run, Reset Panel Layout, zoom, Reload, Reload Goodboy, Full Screen     |
| Go      | Back, Forward, the destinations in `DESTINATIONS` order, then Show or Hide Terminal and Browser (the dock) |
| Window  | the native rows                                                                                            |
| Help    | Guide, What's New, Keyboard Shortcuts, Report a Bug                                                        |

One table lays them out (`SECTIONS` in `src-tauri/src/app_menu.rs`). A row is a
native item (About, Undo, Cut, Copy, Paste, Select All, Full Screen,
Minimize, Zoom), a command with an id, a title-case label and an optional combo,
or `Row::Quit`, which Rust answers itself (`app_quit.rs`,
[traps/rust.md](../traps/rust.md)).

1. A command row emits `goodboy://menu` with `{ id }` to the focused window.
2. `useMenuCommands`, mounted by `useAppShortcuts`, is the one listener;
   `runMenuCommand` reads the id.
3. A registry shortcut id (`session.new`, `app.close`, `search.open`) replays its
   combo through the dispatcher, so a scoped owner keeps its place.
4. Any other id runs its `MENU_ACTIONS` entry (`menuActions.ts`: Check for Updates,
   New Terminal, New Workspace, Reload Goodboy, Report a Bug, the Go doors, Guide, What's New).
5. An id with neither warns once and does nothing.

A new item adds a row and an id, never an event or a listener.

- Every Go page opens through `openDestination`, like the column and the palette.
  Browser toggles the dock (`toggleBrowserDock`), Terminal runs its shortcut, and
  New Terminal adds a tab in the dock. Doors that need a workspace do
  nothing without one.
- `openDestination` does nothing on the page the column already shows as current
  (`selectColumnPlace`), so a Go pick there adds no entry and keeps an open Impact
  page's scope.
- The native menu bar is not bound to five rows. Every menu the app draws (a `⋯`,
  a header menu, a popover of actions, a right click menu) holds six rows at most
  and the `⋯` of a header five. A menu whose rows come from data (a picker, rows built by
  `toMenuEntries`, the history menu of the arrows) is named in the budget test with
  its reason.
- `menu-row-budget.test.ts` reports each hand written menu's row count (literal
  rows, radio choices, rows mapped from a constant list; two menus in one file add
  up); `overflowRows.test.ts` and `overflowRows.drawer.test.tsx` measure the
  registry menus state by state; `menuBar.parity.test.ts` fails when an id has no
  registry entry or action, a combo differs from the registry, a label is not
  title case, a key has two owners, or the Go rows differ from `DESTINATIONS`.

## Report sheet

One sheet files every bug, floating at the bottom of the window with no overlay;
its doors, the crash and freeze records and first-run setup are in
[setup-and-crash.md](setup-and-crash.md).

## The call chip window

The only window that is not a workspace window. What it says is in
[calendar.md](../features/calendar.md#the-call-chip).

- Label `call-chip`, made by Rust (`calendar/alerts_window.rs`) when a view is due
  (`is_chip_due`): always on top, on every Space, no decorations, no taskbar
  entry, never focusable (`is_chip_focusable`), content protected (hidden from
  screen capture), at the place the owner dragged it to (`ChipPlace`) or else the
  bottom right corner of the screen under the pointer. It stays hidden until its
  first resize.
- The window is transparent, so the rounded card has no corners behind it.
  `CallChipWindow` sets `data-window="call-chip"` on the page, and `index.html`
  clears the page background for that attribute only. `styles.css` keeps the
  card opaque there under the glass material, because nothing behind another
  app's window can be blurred. The native shadow stays on and
  `refresh_shadow` recomputes it after every resize.
- A click never activates Goodboy. `quiet_window` in `alerts_window.rs` runs
  `platform/quiet_window.rs` on the main thread once the window exists:
  `refuse_activation` sends the private `_setPreventsActivation:` to the window
  when it answers that selector (a macOS without it logs `chip_activates` and
  the window behaves as a plain one), and `join_full_screen` adds the full
  screen auxiliary behavior so the chip also sits over a full screen app. Those
  functions take the Tauri window, hold every `unsafe` call themselves and do
  nothing off the main thread, so `alerts_window.rs` has none. A
  button still gets the first click (`accept_first_mouse`). An action that
  opens Goodboy brings it in front itself with `focusWindow`.
- The whole card drags the window (`data-tauri-drag-region="deep"`), and a
  press on a button never does.
- `calendar_chip_resize { width, height }` sizes the window to the card, 96 to
  448 wide and 32 to 480 high (`chip_size`), and `resized_place` keeps the edge
  nearest to the screen side the window sits on, inside the work area.
- A view is due when it is a decision (`ChipDecision` sent with `calendar_chip_show`:
  the offer, the calendar prompts, the model and notice steps, a coming automatic
  end, a call you left, a lost source, a failure or the saved card), or when the
  recorder needs an indicator and Goodboy's header is not in front
  (`is_indicator_needed`, `header_in_front`: the main window visible, not
  minimized and focused, `is_main_frontmost`, with its header on screen, which
  `calendar_chip_header` reports and a page load forgets). The launcher and the
  boot screen have no header, so the chip shows there. While the header is in front the top bar
  (`NowChip`) holds the transcript state and the pill of a running transcript
  has no window. `calendar_chip_dismiss` closes a decision until a different one
  arrives (a lost source that cleared and came back is a different one). It also
  closes the running indicator, until a decision arrives or the capture ends
  (`is_indicator_closed`, `ChipView::note_state`).
  The automatic end and the notice step cannot be closed (`can_close_chip`). The pill of a
  running, paused or saving transcript is no decision.
- While the recorder needs an indicator, `calendar_chip_hide` does nothing and a
  Rust thread (`alerts_runner.rs`) recreates a destroyed window every two seconds,
  showing the last view `ChipView` kept, unless the person closed it. The same tick hides a window that is no
  longer due and refreshes `canClose`. If five tries in a row to open a due chip fail while the header is not in
  front, Rust stops the capture. A chip the person closed is not due, so it
  never counts as a failed try. A hide that is
  allowed destroys the window. During a capture it keeps the last view without
  its decision, so the chip comes back as the indicator once the header goes.
  `useHeaderPresence` reports no header when `App` unmounts, so the crash
  screen of the root `ErrorBoundary` counts as a route with no header.
- `main.tsx` renders only `CallChipWindow` for that label: no store, no database,
  no shell. It reads its `ChipFrame` (`{ view, canClose, isDecisionClosed }`) from
  `calendar_chip_view` and `calendar-chip-view`, and every click goes through
  `calendar_chip_act`. A card whose decision is closed while a capture runs is
  drawn as the pill it carries.
- `calendar_chip_act` runs the recorder actions itself (`recorder` with `start`,
  `pause`, `resume` or `stop`), so a reloaded or closed main window never leaves a
  click dead. The chip has no delete action: `ChipAction` has no variant that
  deletes text, and a `stop-and-delete` kind is refused. It then sends the action to the main window as `calendar-chip-action`,
  which handles the rest (`join`, `hide`, `transcribe`, the model buttons,
  `open-meeting`, `open-settings`, `close-card`).
- The main window builds every view and turns it into a pill or a card
  (`chipFaceOf`). A recording view comes from the recorder snapshot alone
  (`transcribeViewOf`), fed by `ChipRecorderFeed`, so a reload rebuilds it. The
  saved card leaves after eight seconds (`useChipTranscribe`). The notice text
  comes from `meetings/copy` (`callNoticeOf`) and the chip never carries
  transcript text.
- The offer is a view too. `useCallOffer` in the main window turns a `call-presence`
  family into the `detected` input of `reduceCallChip`, which makes the `offered`
  state, and `callChipViewOf` makes the `offered` view. The window opens through
  `calendar_chip_show` like any view and never takes focus. `useCallChipBridge` hides it with the `lapsed` input
  five minutes after it opened (`chipLeaveOf`). Only the main window calls `call_presence_watch`.
- `capabilities/call-chip.json` grants it only event listening and starting a drag
  of its own window.

## Auto in the shell

Auto is described in [auto.md](../auto.md); this is where it sits.

- Auto is always on: Settings has no Auto switch.
- An Auto conversation is a row of the session's one **Runs** tab.
- The tree of an Auto agent, and of each child of a tree, is a line in the chat of
  the run page (The Lead page in auto.md), never a rail beside the chat.
- An Auto agent's chat gets its delegation lines and its tail through the
  `insertions` prop of `ChatView` (`useAutoChat`).
- The plan drawer swaps its toolbar for `AutoPlanToolbar` on a plan of an Auto
  tree, and the Overview timeline hides a tree's children and draws its state from
  `autoFactsByAgentId`.

## Column doors

- **Settings** (the foot door and ⌘,) opens the last settings page (Look and alerts
  at first), with or without a workspace. Workspace settings is the
  Workspace page: its row in the sidebar, or **Workspace settings** in the workspace
  popover.
- **Impact** is a quiet place of the reference group (`group: 'reference'`)
  opened from **This month** on the Workspace page, ⌃7 and the palette. It opens its Overview tab; Spend opens from the spend figure and
  from Impact. **Workflows** is no door: it is the **Workflows** tab of the
  Workspace page (`WORKFLOWS_TAB_PLACE`), reached by ⌃6, the
  palette and the **Workflow** chip of the new session field.
- **The Providers menu** is not a door: it changes things in place
  (`app/components/ProvidersMenu`). It lists the same `ProviderPolicyList` as the
  Models row Provider order, writing through `setProviderPolicy`, then Connect for
  each CLI provider not connected, then **Manage providers**, a door to
  Connections. It holds no usage figure and reads the cached providers without
  refreshing them.
- What's new is a tab of Help and a palette row, so it has no door. The connected
  tools have no glyph strip: Tasks' Source filter is the tool door, and Connect a
  tool lives in Connections.
- **The release notice** answers "have you read the notes for what you're
  running", not "was a release published". After an update one notice names the
  installed version and opens its notes, offline too. A fresh install shows none,
  and dismissing it marks that version read.
- Opening any studio closes the others. A current door does nothing.
- **Before any workspace exists** the places rail keeps its foot; New session and
  the places wait for one. Settings then opens its home with only the App and
  Providers groups, and Providers opens on an account instead of the workspace
  defaults.

## Shortcuts

One registry with three modifier planes and a `pane` plane of plain keys
([shortcuts.md](shortcuts.md)).
