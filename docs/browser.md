# The browser

> **Read this when** you change how Goodboy opens, places or closes a web page
> inside a window, what such a page may reach, or a button or link that opens
> one. Start here, then open the one page below that names your change. **Not
> for** what a user is told about their data ([SECURITY.md](../SECURITY.md)) or
> when a Lead starts a Scout in a tab ([browser-work.md](auto/browser-work.md)).

A browser tab is a native webview that Rust places inside a Goodboy window,
next to the app's own page. Rust owns every tab. The window asks for a tab
through a command, gets an opaque id back, and from then on only places, shows,
hides, navigates and closes that id.

Four facts shape everything else:

- **A tab is two things.** The live webview is gone when the app quits. A row in
  `browser_tabs` outlives it with only the owner, address, title and position.
- **A webview is costly.** A hidden one keeps its memory, so the host closes tabs
  that sleep too long or pass the live cap, and a closed tab reloads at its
  address when shown.
- **The view draws above the app.** Nothing in the DOM can cover it, so one loop
  places it at a placeholder and hides it under any overlay.
- **A write names its target** (session, tab, workspace or owner) and changes
  state only after the host answered.

## Pages

What a page may do:

- [host.md](browser/host.md): what a tab may load, popups, which window owns a
  tab, the command wall, microphone and camera, engine limits.
- [local-files.md](browser/local-files.md): a typed path, the `gblocal` scheme
  and its grants.
- [profiles.md](browser/profiles.md): one profile per workspace, the sign-in
  notice, listing and clearing site data.
- [passkeys.md](browser/passkeys.md): how a tab makes and uses a passkey, and
  every passkey bar.

A tab's life:

- [lifecycle.md](browser/lifecycle.md): live, asleep and closed, the lock, reload
  without cache, the budgets of commits and memory.
- [tab-rows.md](browser/tab-rows.md): the saved row, the `browser` slice, the
  close on archive, visited addresses.

What is on screen:

- [pane.md](browser/pane.md): the dock, its row, the tab strip, a tab of another
  session, a tab that comes back.
- [address.md](browser/address.md): the address pill, its suggestions, all tabs,
  what a typed address opens, Find in page.
- [page-menu.md](browser/page-menu.md): the menu on the chevron, site data, width
  presets, Inspect in Safari.
- [placement.md](browser/placement.md): placing the native view, zoom, overlays,
  covers, where toasts go.
- [keys.md](browser/keys.md): browser shortcuts, keys while a page has focus, ⌘K.

Getting a page in, and its content out:

- [doors.md](browser/doors.md): what opens a tab, where a link opens (the click
  rule), Send to agent, a tab lent to a Scout and what it may press.
- [console.md](browser/console.md): the script in every page, Console, Network
  and Errors.
- [pick.md](browser/pick.md): Select an element.

What looks wrong and is right on purpose is in
[traps/browser.md](traps/browser.md).

## The invariant

**A page in a tab reaches no Goodboy command.** Tauri decides whether a page may
call a command by its address, not by the webview's name: a page on the app's own
origin is local, and a local page may call every command.

1. The host refuses every navigation that would make a tab local, except a local
   file the user typed ([host.md](browser/host.md#the-navigation-rule)).
2. No capability grants a `browse-` webview, and no app command runs for one
   ([host.md](browser/host.md#capabilities)).

## Where it runs

The pane is not offered on Windows. There the rail, the palette and the menu
leave Browser out, and `openPlaceOf` and `openBeside` send every link to the
default browser.

## Failures

A `browser_*` command fails with a reason code from `browser/reason.rs`, never a
sentence, and the pane owns the words (`browserFailureText.ts`).

## Where the code is

The host is in `apps/desktop/src-tauri/src/browser/`, its native calls in
`src-tauri/src/platform/`. The app side is `features/browser/`, `features/open/`
and the `browser`, `browser-host` and `browser-visits` store slices.
