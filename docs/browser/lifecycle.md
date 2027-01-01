# Tab lifecycle and profiles

> **Read this when** you change when a tab sleeps, closes or comes back, the
> host lock, reload without cache, or what the browser costs in commits and
> memory. **Not for** a workspace's profile and its site data
> ([profiles.md](profiles.md)) or the card of a closed page
> ([pane.md](pane.md#coming-back)).

## States

A tab's facts carry its `state`:

- **live**: shown.
- **asleep**: hidden, webview still alive. Hiding stamps `hiddenSinceMs`.
- **closed**: webview destroyed. The registry keeps the id, last address, title
  and last place, so the tab is still listed.

Hiding frees nothing; only closing frees memory. Two rules close a tab, and
neither ever closes a shown tab or the page behind a shown popup:

- **Ten minutes hidden.** A thread sweeps every 30 seconds and closes each tab
  asleep for 10 minutes or more. Showing and hiding again restarts the clock. A
  tab waits while a popup it opened is still alive.
- **More than four live per window.** Opening, showing or hiding a tab that
  leaves a window with more than four live webviews (live and asleep, popups
  included) closes the tab asleep longest, then the next, until four remain. A
  tab with a live popup goes last. Hiding one of five shown tabs therefore
  closes it at once.

A tab the cap or the sweep closes is marked closed first and destroyed second,
after its live address is stored. If the webview will not close, the tab goes
back to asleep for the next sweep. On macOS a popup counts for the cap when it
is shown. Elsewhere one opened over the cap can close itself; its facts, in the
answer and in `browser://tab-opened`, say `closed`.

Showing a closed tab builds its webview again at the stored address and place,
under the same id and `browse-` label, and the page loads again (scroll and form
state are gone). A closed tab refuses navigate, reload, back and forward with
`tab-closed`. Hiding it answers its facts, placing it stores the place, and
closing it removes it from the registry.

Every change of state sends `browser://tab-state` with the facts to the tab's
own window, whoever asked; a call that changes nothing sends nothing. A title
change or a passkey ask sends the same event.

## The lock

Nothing is created at boot: the sweep thread owns no webview, and the registry
is empty until a window opens a tab.

Every change of state runs under one registry lock, so a show never meets a
sweep half way through destroying the same webview. The lock stays held across
the calls that wait on the main thread (building, showing and closing a webview,
and the event), so a slow build holds up the sweep and other commands. It is
taken before the registry's own lock and no main-thread callback takes it, so
this never deadlocks.

## Reload without cache

`browser_tab_reload_from_origin` calls `reloadFromOrigin` on the WKWebView.
Windows and Linux have no such call in wry, so it is a plain reload there.
⇧-click on Reload and the View menu row Reload Goodboy reach it:
`goodboy:reload-app` goes through `reloadAppOrPage`, which picks the reload
surface like ⌘R does and calls its `reloadFromOrigin`, else reloads Goodboy.

## Performance

The browser costs nothing until a tab opens, then stays inside a budget.
`features/browser/browserBudgets.ts` (`BROWSER_BUDGETS`) holds every number a
test or a release checks.

- **Never opened**: no `browser_*` command, frame request or store commit runs
  before the first tab. The pane (`LazyBrowserPane`) and the page
  (`renderStudio`) are lazy chunks, so the first bundle carries only the host
  calls and tab actions, and `bundle-budget.json` stays as it is.
- **Open, switch, close**: 3, 1 and 1 store commits.
- **Idle**: no host command. A parked or hidden pane, or one with no awake tab,
  lists nothing on a timer; the tool rail draws once with the store's count.
- **The view moves** with at most one host call per frame, none when the
  placeholder did not move (`sameBounds`). A frame sets no React state and
  writes no store key; the one write on the loop's path unbinds a view the host
  lost.
- **Memory** is the engine's. A live tab costs 70 to 110 MB, hidden tabs cost as
  much as shown ones on macOS, and four tabs stay under 450 MB over none. A
  person measures it at each release (`docs/testing.md` → Manual release gate:
  browser memory).

`browserBudgets.test.tsx` counts, never times, every budget above and checks
that `docs/testing.md` still names the gate's numbers.
`viewBoundsOf.perf.test.ts` times one measure over a 500 row page with open
menus in the perf project.

## Under the hood

`browser/lifecycle.rs` holds the limits (`SLEEP_LIMIT_MS`, `MAX_LIVE_TABS`), the
sweep, show, hide, place and `browser://tab-state`. Its tests in
`browser::tests` pass the clock in.
