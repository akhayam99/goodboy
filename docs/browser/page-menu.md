# The page menu

> **Read this when** you change the menu on the chevron beside the address, the
> site data and passkey list, a width preset or Inspect in Safari. **Not for**
> how site data is cleared ([profiles.md](profiles.md#clearing-browser-data)) or
> how a passkey is made ([passkeys.md](passkeys.md)).

The page menu (`BrowserMoreMenu`, label "Page menu", off rules in
`browserMoreRows.ts`) opens from the chevron beside the address, a 24px
`MenuTriggerButton` with `aria-haspopup` and `aria-expanded`. It exists only
while a tab is shown and the address is not being edited. While it is open the
native view hides under its cover ([placement.md](placement.md#overlays)). Its
rows:

- **Send to agent** ([doors.md](doors.md#send-to-agent)).
- **Pin** to the session's project, or **Unpin** (⌘D). Absent without a project.
- **Clear data**, one row with two inside (`browserClearRowsOf`), each with its
  question in the submenu. Both say that open tabs close and reopen
  ([profiles.md](profiles.md#clearing-browser-data)), and both are off without a
  web page view; a view the open menu hides still counts.
  - The data of the site (`clearDataRowOf`). It lists the sign-in sites of the
    tab's trail (`model.siteTrail`) and names the site alone until the trail is
    read. Absent off macOS, where the store is cleared whole.
  - Every site in the workspace.
- **This tab** (`browserTabRowsOf`): Copy address, Duplicate (`model.duplicate`,
  the shown address in a new tab), Open in your browser (off on a sign-in step,
  [profiles.md](profiles.md)) and Close tab (off for a pin).
- **Develop** (`browserDevelopRowsOf`): the width presets, Inspect in Safari on
  macOS, and Show site data where the workspace has its own store. Its hint
  names the current preset.

There is no reload row.

The line under the address (`BrowserNotice`, `role="status"`) holds the result
of a clear and a few other notes. It has a **Dismiss** button and goes away when
another tab is shown. A clear that answers after the tab changed does not set
it.

## Show site data

Show site data opens a panel under the chevron, in place of the menu: every site
that keeps data in this workspace, with its kinds (cookies, local storage,
IndexedDB, cache, service workers). The tab's own site reads "This tab" and
comes first, a site of its sign-in trail reads "Sign-in for this tab" and comes
next. Sizes are not shown, since WebKit does not give them. `SiteDataPanel`
draws it from `model.siteRecords` (`hooks/useSiteRecords`); the commands are in
[profiles.md](profiles.md#listing-the-sites-that-keep-data).

- The row exists only on macOS with a store per workspace. Elsewhere it is
  absent; Clear every site in the page menu does not depend on it.
- Clear on a row asks on that row ("Signs you out of every app that uses it").
  Cancel keeps the row. A clear that works removes the row and the line under
  the address names the site; the tab reloads without cache only when the site
  is its own or in its trail.
- A clear that fails keeps the list as it was and shows the error under the
  address. A second window clearing the same workspace gets "still clearing",
  and that line leaves by itself.
- Under the sites the panel lists the passkeys made in Goodboy on this Mac
  (`PasskeyRow`, `model.passkeys` from `hooks/usePasskeys`): site, account name
  and date, one row each, with Remove. Two rows of one site that would read the
  same carry the day in the Remove label and in the question, and the time too
  when the day is the same (`passkeyLabels`, which the account choice above the
  tab uses as well). The section is absent while there are none. Remove asks on
  that row ("The site still lists it, so keep another way to sign in.") and the
  row goes only after the host removed the key. A failure keeps the row and
  shows the error under the address. A confirmed removal takes its own row out
  of the list on screen, so two removals at once both land, and a list read
  asked before it is dropped (`hooks/usePasskeys/index.test.tsx`).
- The panel has no Clear all. Its last line points to Clear every site in the
  page menu.
- The list is read when the panel opens and again for another shown tab. An
  answer for a tab that is no longer shown is dropped.

## Width presets

Desktop, Tablet 768 and Phone 390 come from one table,
`features/browser/devicePresets.ts`, for the menu, the frame and the note.

- The preset is kept per tab id in `browserDevicePresets`, in memory: it
  survives a tab switch, not a restart, and each window keeps its own.
- A narrower preset draws `BrowserDeviceFrame` as the padding and border of the
  box around the placeholder, never an overlay over the page rect.
  `viewBoundsOf` caps and centers the placeholder at that width, and that is the
  rect `browser_tab_place` sends.
- On macOS `useDeviceAgent` then calls `browser_user_agent`, which sets the
  `WKWebView` custom agent through `with_webview` and reloads
  (`platform/web_user_agent.rs`; Desktop restores `TAB_USER_AGENT`). The hook
  loops until each live tab's agent matches its preset, so a late answer is
  corrected and a tab that wakes gets its agent again.
- A refused call keeps the width and reads "Width only, the user agent didn't
  change" with an error line naming the tab. Off macOS the call is skipped and
  the note says only the width changes.

The note under the row names the preset and says touch isn't simulated: pointer,
hover and pixel ratio stay desktop. Desktop is the undo. Scenes:
`browser-width-phone`, `browser-width-tablet`.

## Inspect in Safari

Inspect in Safari puts the shown tab in Safari's Develop menu. `model.inspect`
calls `browser_tab_inspectable`, which sends the public `setInspectable:`
selector through `with_webview` (`platform/web_inspect.rs`).

- It needs macOS 13.3 or later; the host checks the selector and otherwise
  refuses with `unsupported-platform`, as it does off macOS.
- The row is absent off macOS and disabled with no tab shown. A line under the
  row says to pick the tab in Safari's Develop menu (turned on in Safari's
  settings).
- The property stays on until the tab closes.

The `devtools` cargo feature stays off and no private selector is used, so only
a tab the person chose is inspectable; `browser::tests` fails on
`open_devtools`, `_inspector`, `developerExtrasEnabled` in production code or
`devtools` in `Cargo.toml`. Safari cannot attach headless, so the manual gate
lists it (`docs/testing.md` → Manual release gate: inspect in Safari).
