# The browser pane

> **Read this when** you change the Browser dock beside a session, its
> address row, tabs, find, More or live tabs. **Not for** placing the native
> view ([placement.md](placement.md)).

Browser at the foot of the right rail opens the pane in the one side slot, as
a tool drawer in the tool tier (`DRAWER_KINDS.browser`,
`toggleBrowserDock`), and the session rail folds to icons. Search or Run and
Go › Show or Hide Browser toggle it too.

- It shows the session page's tabs. Outside a session it shows the workspace's
  own tabs (`WorkspaceBrowserDock`, drawer `sessionId: null`), one set per
  workspace, and New tab opens one there. The pane reads them under the scope
  `workspace:<workspaceId>` (`workspaceBrowserScope`) in place of a session id,
  so every pane path works unchanged; the rows are owned by the workspace
  ([tab-rows.md](tab-rows.md)).
- A workspace tab is never handed to an agent: Select an element is off
  (`useElementPick`, no Lead), Send to agent finds no agent and the console
  lists no session to send to.
- It stays open across moves, beside any page, and closes
  when its session is archived or deleted (`slotAfterSessionGone`).
- The tool, the X or Esc on the pane closes it; Esc inside the page goes to the
  page. ⌘W closes it when it is the tool in front.

The pane opens at 720 and drags from 480 to the room the session column leaves
(it keeps 560 and the gutters), past the reader tier's 1000 cap. It keeps its
width, shared with every tool (`goodboy:browser-drawer-width:v1`). When a resize leaves less room,
the pane shrinks to the room and keeps pushing while 720 fits; below that it
lies over the page. A resize never rewrites the saved width, and the saved
width comes back when the window grows.

## The address row

The one row of the pane (`BrowserAddressRow`, `PANE_RHYTHM.firstRow`), under
its head (`DockPanelHead`: the globe, the tabs and Close; the head moves the
pane, [dock-grid.md](../navigation/dock-grid.md)). Each action has one
control. The row holds Back, Forward (always there, off with nothing ahead),
Reload, the address pill and a capsule (`BrowserToolsCapsule`) of two icon
buttons: Select an element ([pick.md](pick.md)) and Console
([console.md](console.md)). Pin and
every other page action live in the page menu, on the chevron beside the
address. The tabs and New tab sit in the head ([Tabs](#tabs)).

- Reload's tooltip names shift click and ⌘⇧R, which reload without cache.
- Under 560px of row (`NARROW_ROW_PX`, `data-row-narrow`), the pill drops its
  path and the tools dock sits under the page with no side button. The tabs sit
  in the head, so the row has no tab to lose: the page menu holds no Tabs list.
- The row's groups sit `gap-tight` (8) apart: navigation, the pill, the
  capsule and the dock buttons. Controls inside a group touch at 2px and keep
  their size.
- The page sits under the row (`BrowserView`, `data-browser-frame`) with 4px on
  the left, right and bottom, so it never covers the pane's edge. It has no
  card, border or line: a `border-t` there is a divider the divider guard
  refuses.

### The sign-in notice

Under the row, a banner (`BrowserSignInNotice`) says
"This browser keeps its own sign-ins for <workspace>" with Open in your browser
(absent on a sign-in step) and Dismiss. It appears when the shown tab's console
holds a sign-in error (`isSignInEntry`: a fetch, XHR or document answered 401
or 403, an answer that names `UNAUTHENTICATED`, or an error line that says the user is not
signed in). A lent tab never draws it, since its line says whose turn it is
([doors.md](doors.md#a-tab-a-scout-works-in)). Dismiss keeps the pair of workspace and site in
`goodboy:browser-sign-in-notice:v1`, so it never returns for that pair.

### Loading, Back and Forward

From the shown tab's `started` to its `finished`, a 2px `info` line breathes
on the row's bottom edge (`BrowserLoadLine`), with no percentage, and Reload
becomes Stop (`browser_tab_stop`; a refusal keeps the line and shows the
words).

- A `finished` for another address than the load that started is dropped, and
  an event for a tab the session does not hold is ignored.
- With no `finished` for 30 seconds the line goes off silently
  (`LOAD_STALL_MS`): a slow page is not an error.

Back and Forward read `browser_history_state` (`canGoBack`, `canGoForward`) when
the shown address changes and when a load ends, and disable for real. On
Windows and Linux, which cannot tell, both stay on.

### The address pill

The pill (`BrowserAddressPill`) is a wrapper with the pill chrome. It shows the
address of the shown tab, never its title again: the favicon, the host in
the foreground and the path muted (`addressPartsOf`), or "Type an address or
search your tabs" with no tab. Its name for assistive tech keeps the title
and the host. The page menu chevron sits beside it, and a shown pin is the pill
too, so it has the chevron. A click on the address or ⌘L swaps the pill for
the command field with the URL selected, and the chevron is gone while the
field shows. Esc (an escape layer), blur or a row that went through swaps it
back and drops the draft, and focus returns to the address button. A refused
address keeps the field and the reason under the row.

The favicon is the page's icon or a letter tile (`BrowserFavicon`), the same on
every row of the origin. Rust fetches it once per origin (`browser/favicon.rs`,
`browser_favicon`): `/favicon.ico`, then up to three `<link rel="icon">`
addresses. An icon must be `http` or `https` on the page's own host, an image
under 64 KB, with no redirect off the host. The answer, a miss included, is
kept for the run. The request carries no cookie and no profile, and the app
reads the icon as a data URL.

### The command field

The command field (`useCommandField`, `BrowserCommandPanel`) suggests only
while words are typed; focus alone opens nothing. The suggestions float in a
popover under the address row and as wide as it (`AnchoredLayer`,
`data-dropdown-portal`). It moves nothing, and the view hides under its cover
while it crosses it ([placement.md](placement.md#overlays)).

Groups, in order and only when they have rows (`commandRowsOf`):

- **Open**: the typed address, Beside this session on ↩, In your browser on ⌘↩.
- **Tabs**: every session's tabs and the project pins, this session first,
  pins tagged, another session named (`matchTabs`).
- **Visited**: up to six of this session's matching addresses.

Every typed word must match a row's title, host or path, else one line reads
"No tab or address matches". The arrows move and wrap, ↩ runs, ⌘↩ opens in
your browser. A tab of another session shows in the pane you are in, as a visit
([a tab of another session](#a-tab-of-another-session)).

#### All tabs

With no words typed the field can list tabs. "All tabs (N)" in the strip, the
command `browser.allTabs` or `browser.showTab` open it: the field empties, takes
focus, also on a pane with no tab or a new tab draft, and the popover lists
(`tabListRowsOf`, same rows and keys as above):

- **This session** first, then each other session of the workspace under its
  title, then the pins by project. A row has the favicon, title, host, the word
  asleep or reloads (this session's tabs only) and a Close. A pin has no Close.
- A filter on top, **This session** and **All**. It starts on This session when
  the session has more than one tab, else on All. It never takes focus: the
  left and right arrows switch it while the field stays empty, and Shift Delete
  closes the highlighted tab, both with the focus kept in the field (the field
  names them in `aria-keyshortcuts`).
- Typing leaves the list and filters like any typed words. Escape or leaving
  the field closes it.
- A pick of another session's tab is a visit. Close on such a row closes the
  tab in its own session and keeps the list open.

`browser.showTab` takes the spoken name and opens the field with it typed, so
the matches show at once. The ask lives in `browserTabListAsks[sessionId]`, so a
command can reach a pane that is not open yet: the pane takes it on mount and
clears it.

### The address rule

`addressOf` reads typed text:

- A full `http` or `https` address loads as typed.
- A bare host loads on `https`, or on `http` for `localhost`, a `*.localhost`
  name, `127.x`, `[::1]` or `0.0.0.0`. A name whose first label is `127` stays
  on `https`.
- A path starting with `/` or `~/`, or a `file:` address, is a local file
  ([local-files.md](local-files.md)).
- Words and a host with no dot match tabs and visits instead. Other schemes
  get no Open row.

The pane never sends text to a search engine.

## Find in page

⌘F, while the browser is on screen, opens the shared `FindBar` (360 wide, 40
high, `inline` placement) under the address row, aligned right (`useFindInPage`,
`BrowserFindBar`). A floating bar would sit under the native view, so it takes
room from the page: the view shrinks instead.

1. Each keystroke clears the selection and calls `browser_find`, which runs
   `window.find` through `Webview::eval_with_callback` and answers `isFound`,
   `count` and `index`.
2. The script counts the matches in the visible text of the page (scripts,
   styles and templates skipped) and finds the one the selection starts at. The
   bar reads `2 of 6`, `No match`, or `Found` when the page text gave no count;
   WebKit draws the highlight.
3. ↩ and ⇧↩, or ⌘G and ⇧⌘G (`findStepKey`), step forward and back, wrapping.
4. Esc or the close button sends an empty needle, which only removes the
   selection, and closes the bar.

A failed search, or an asleep tab with no view, reads "Couldn't search this
page" and keeps the bar. The latest request wins: an answer for an older
needle or another tab is dropped, and showing another tab empties the result.
The host refuses a needle over 200 characters (`needle-too-long`), and the
field stops at 200.

## The page menu

The page menu (`BrowserMoreMenu`, label "Page menu", off rules in
`browserMoreRows.ts`) opens from the chevron beside the address, a 24px
`MenuTriggerButton` with `aria-haspopup` and `aria-expanded`. It exists only
while a tab is shown and the address is not being edited. It holds Send to
agent
([doors.md](doors.md#send-to-agent)), Pin to the session's project or Unpin
(⌘D, absent without a project), Clear data of the site (`clearDataRowOf`, an
inline confirm, off without a web page view; a view the open menu hides still
counts; the confirm lists the sign-in sites of the tab's trail,
`model.siteTrail`, and names the site alone until the trail is read; absent
off macOS, where the store is cleared whole), This tab and Develop, and in a
last group of its own Clear every site in the workspace (the same confirm and
off rule). Both clear rows sit under one **Clear data** row, so the menu stays
at five rows, and each asks inside the submenu (`browserClearRowsOf`). Both
confirms say open tabs close and reopen
([lifecycle.md](lifecycle.md#clearing-browser-data)).
This tab (`browserTabRowsOf`) holds Copy address, Duplicate
(`model.duplicate`, the shown address in a new tab), Open in your browser (off
on a sign-in step, [lifecycle.md](lifecycle.md#profiles)) and
Close tab (off for a pin). Develop (`browserDevelopRowsOf`) holds the width
presets, on macOS Inspect in Safari, and Show site data where the workspace
has its own store; its hint names the current preset.
The menu holds no reload row. While it is open the
native view hides under its cover ([placement.md](placement.md#overlays)).

The line under the address (`BrowserNotice`, `role="status"`) holds the result
of a clear and a few other notes. It has a **Dismiss** button and goes away when
another tab is shown. A clear that answers after the tab changed does not set it.

### Show site data

Show site data opens a panel under the chevron, in place of the menu: every
site that keeps data in this workspace, with its kinds (cookies, local storage,
IndexedDB, cache, service workers). The tab's own site reads "This tab" and
comes first, a site of its sign-in trail reads "Sign-in for this tab" and comes
next. Sizes are not shown, since WebKit does not give them. `SiteDataPanel`
draws it from `model.siteRecords` (`hooks/useSiteRecords`); the commands are in
[lifecycle.md](lifecycle.md#listing-the-sites-that-keep-data).

- The row exists only on macOS with a store per workspace. Elsewhere it is
  absent; Clear every site in the page menu does not depend on it.
- Clear on a row asks on that row ("Signs you out of every app that uses it").
  Cancel keeps the row. A clear that works removes the row and the line under
  the address names the site; the tab reloads without cache only when the site
  is its own or in its trail.
- A clear that fails keeps the list as it was and shows the error under the
  address. A second window clearing the same workspace gets "already clearing".
- Under the sites the panel lists the passkeys made in Goodboy on this Mac
  (`PasskeyRow`, `model.passkeys` from `hooks/usePasskeys`): site, account
  name and date, one row each, with Remove. Two rows of one site that would
  read the same carry the day in the Remove label and in the question, and the
  time too when the day is the same (`passkeyLabels`, which the account choice
  above the tab uses as well). The section is absent while there are none. Remove asks on that row ("The site still lists it, so keep
  another way to sign in.") and the row goes only after the host removed the
  key. A failure keeps the row and shows the error under the address. A
  confirmed removal takes its own row out of the list on screen, so two
  removals at once both land, and a list read asked before it is dropped
  (`hooks/usePasskeys/index.test.tsx`).
- The panel has no Clear all. Its last line points to Clear every site in the page
  menu.
- The list is read when the panel opens and again for another shown tab. An
  answer for a tab that is no longer shown is dropped.

### Width presets

Desktop, Tablet 768 and Phone 390 come from one table,
`features/browser/devicePresets.ts`, for the menu, the frame and the note.

- The preset is kept per tab id in `browserDevicePresets`, in memory: it
  survives a tab switch, not a restart, and each window keeps its own.
- A narrower preset draws `BrowserDeviceFrame` as the padding and border of the
  box around the placeholder, never an overlay over the page rect.
  `viewBoundsOf` caps and centers the placeholder at that width, and that is
  the rect `browser_tab_place` sends.
- On macOS `useDeviceAgent` then calls `browser_user_agent`, which sets the
  `WKWebView` custom agent through `with_webview` and reloads
  (`platform/web_user_agent.rs`; Desktop restores `TAB_USER_AGENT`). The hook
  loops until each live tab's agent matches its preset, so a late answer is
  corrected and a tab that wakes gets its agent again.
- A refused call keeps the width and reads "Width only, the user agent didn't
  change" with an error line naming the tab. Off macOS the call is skipped
  and the note says only the width changes.

The note under the row names the preset and says touch isn't simulated:
pointer, hover and pixel ratio stay desktop. Desktop is the undo. Scenes:
`browser-width-phone`, `browser-width-tablet`.

### Inspect in Safari

Inspect in Safari puts the shown tab in Safari's Develop menu. `model.inspect`
calls `browser_tab_inspectable`, which sends the public `setInspectable:`
selector through `with_webview` (`platform/web_inspect.rs`).

- It needs macOS 13.3 or later; the host checks the selector and otherwise
  refuses with `unsupported-platform`, as it does off macOS.
- The row is absent off macOS and disabled with no tab shown. A line under the
  row says to pick the tab in Safari's Develop menu (turned on in Safari's
  settings).
- The property stays on until the tab closes.

The `devtools` cargo feature stays off and no private selector is used, so
only a tab the person chose is inspectable; `browser::tests` fails on
`open_devtools`, `_inspector`, `developerExtrasEnabled` in production code or
`devtools` in `Cargo.toml`. Safari cannot attach headless, so the manual gate
lists it (`docs/testing.md` → Manual release gate: inspect in Safari).

## ⌘R reloads the shown tab

While the browser has the keyboard (focus in the pane or the page webview),
⌘R reloads the shown tab. The pane and the page register `model.reload` with
`useReloadSurface`, and the menu bar brings ⌘R to the window even when the page
has focus, since a menu command never goes to a browser tab. ⌘⇧R reloads the
shown tab without cache, and Goodboy where no browser has the keys
([lifecycle.md](lifecycle.md#reload-without-cache),
[shortcuts.md](../navigation/shortcuts.md)).

## Tabs

The tabs sit in the pane head (`BrowserTabStrip`, the `titleContent` of
`DrawerFrame`), in place of the word Browser. The globe before them names the
pane for assistive tech ("Browser of <session or workspace>") and stays a
handle: an empty part of the head and the globe move the pane, while a press
on a tab or its close never does. The project pins come first as 28px square
favicons (a group named `Pinned · <project>` for assistive tech, each with a
tooltip naming the project), a separator, then the session's tabs.

- Every session tab shows its favicon and its title, from 120px to 200px, and
  the shown tab at least 148px, so a tab is never a letter alone. The shown tab
  has the raised look and `aria-current="page"` (`data-browser-tab="active"`).
- Every session tab has a Close (`IconButton` `xs`), always on screen: grey on a background
  tab, normal on the shown one. A middle click closes a tab too (on release, once, whether or not the
  `auxclick` follows), a press anywhere on a chip never drags the pane, and ⌘W closes
  the shown one. Closing a background tab calls `browser_tab_close` for that
  tab only: it never shows the tab first and never wakes it.
- Tabs that do not fit leave the strip, never the shown one, and a button
  "N more" before New tab counts them (`tabFitOf` in `@goodboy/ui` decides,
  `BrowserTabOverflow` draws it). It opens a list of the others with their
  favicon, title and the word asleep; a pick shows that tab. The list is an
  overlay, so the native view hides under it ([placement.md](placement.md)).
  Pins that do not fit go to the same list (`pinFitOf` in `@goodboy/ui`), the
  shown one never. A narrower head shows fewer tabs and a bigger count. When another session of
  the workspace has tabs, the button reads "All tabs (N)" instead (the strip
  keeps room for it, `ALL_TABS_BUTTON_PX`), counts every
  tab the field lists (`tabListCountOf`) and opens the
  [command field](#the-command-field) in its list state.
- Tab and Shift Tab reach every tab, and the left and right arrows move
  between them inside the strip. A tab has no reorder by drag.
- Right click opens the tab menu (Add to message, `browserTabTargetOf`).
- With no tab shown, the pill ends the row, New tab leaves the head, and the
  pane shows an empty state.
- In a merged cell the head holds the tool tabs, and under 360px the head
  folds. In both cases the same tabs, titles, Close and count sit in the
  address row before the pill (`isTabsInRow`), and come back to the head when
  there is room (`DockPanelHead` tells the pane through `onTitleSlot`).

An asleep or closed tab shows its favicon faint. Its name says "asleep" or
"closed", and its tooltip says "Asleep, opens where you left it" or "Closed,
reloads at its address when you open it" (`model.isClosed` tells them apart). `useTabStates` reads
`browser://tab-state`, corrects it on every event and list answer, and keys it
by engine tab id, so the pane marks every session's tabs.

### A tab of another session

A pane shows a tab of another session of the same workspace as a visit. Picking
it in the command field, in ⌘K or from a voice command shows it in the pane you
are in. The drawer, the sidebar and the session page stay where they are.

- The tab sits last in the strip and the pill carries "from <session title>".
  A line under the address row says "From <session title>. Send to agent and
  Select an element work in that session." and offers **Open <session
  title>**, which opens that session with the tab.
- Send to agent, Select an element, the console handoffs and Link this frame
  to the session are hidden while visiting. The host still refuses a tab of another session.
- Close closes the tab for its owner. The tab is one tab, saved under its
  owner session. The voice and command versions of Close, Pin and Add to
  message read the same shown tab (`browserShownOf`): Close targets the owner,
  Pin and Add to message refuse while visiting.
- The visit ends when you pick one of your own tabs or a pin, open a tab or
  the owner closes it. When the owner is archived or deleted, the pane returns
  to its own tab with "<session title> was archived, its tab closed." or "was
  deleted". If a reload of the rows shows the tab gone, the visit ends. A new
  address typed while visiting saves on the owner session.
- With no Browser open, a pick opens the owner session's pane as before.
- A tab live in another window cannot be shown here. The first try ends the
  visit without an error and the row says "Open in another window". Picking
  that row clears the mark and tries again, so the mark never outlives the
  window that held the tab. It also clears when the tab reports closed, found by
  the saved row's binding as well as by the engine id. A refusal that arrives
  after another tab is shown is dropped (`createNativePlacement` names the tab
  in the error).
- A door or a port chip never reuses a visited tab. They match the session's
  own tabs only.

### Live tabs

A row and a live webview are not the same thing.

1. Opening a page asks the host for a hidden webview, saves the row with its id
   and binds the two in `browserLiveTabs`.
2. After a restart a row has no webview; showing it opens one at the saved
   address and binds the new id.
3. A pin shown in the pane is `browserShownPin`; pinning the shown tab keeps it
   on screen.

`browser://tab-load` `finished` and `browser://tab-state` drive the live
address and title. The pane saves a session tab's row whenever they differ
from the stored row, an earlier address included, and tries a failed save at
the next change.

A 1.5 second list is only a safety net for address moves with no load. It runs
while the pane is on screen with an awake bound tab, plus once when the pane
opens and once when it returns. An answer for a session the pane left is
dropped, and the host reads no address from an asleep tab.

### Coming back

Leaving the session parks the Browser and its tab sleeps.

- On mount, on a tab pick and when a binding arrives, the pane asks the host
  about each live page it shows (`useParkedTab`) and places nothing until that
  answer; an answer for a page no longer shown is dropped. A page this window
  just opened shows without asking.
- A tab the engine closed meanwhile (ten minutes hidden or the cap) is not
  reopened on its own: the pane shows `localhost:4010 · closed`, "This page was
  closed. It reloads at its address when you open it." and **Open again**, which
  rebuilds the webview at its address. It never says why: the tab facts carry
  no close reason.
- A tab only asleep returns as it was, with no card; a failed ask shows the tab
  as before.

## Writes

Writes name the session and the tab, and wait for the host.

- Open saves the row after `browser_tab_open` answered. Close calls
  `browser_tab_close` (`tab-gone` counts as closed), then deletes the row.
- A failure keeps the old state and shows the words under the address row.
- An open that answers after a newer open or after the pane closed is closed
  and never shown; if only its row save is late, the tab is closed and the row
  deleted.
- A session close forgets the session's live views and its shown pin.

### A window a page opens

- A popup the host opened (`browser://tab-opened`) becomes a session tab beside
  its opener and shows in front, while the pane is open. A pane that visits the
  opener visits the popup.
- When it closes itself (`browser://tab-ended`) its row goes and the opener
  shows again, a pinned one too. A person who moved to another tab stays there.
  The app hears this on every page, and a popup that ends before its row was
  saved leaves none. It does not enter the closed tabs that ⌘⇧T brings back.
- When it did not open (`browser://popup-refused`) the line under the address
  says why in one sentence, only while its opener is the shown page.

## Under the hood

- `apps/desktop/src/features/browser/`: `browserHost.ts` calls the live tab
  commands and `addressOf.ts` is the address rule. `store/slices/browser-host/`
  holds the loads by live tab id and the icons by origin. `browser/find.rs`
  builds the find script.
- `components/BrowserPane/browserStripGroupsOf.ts` builds the strip groups for
  the pane and the page.
- All tabs: `apps/desktop/src/features/browser/tabListRowsOf.ts` builds the list groups, `apps/desktop/src/features/browser/tabListCountOf.ts` the
  button number, `apps/desktop/src/features/browser/closeCommandTab.ts` closes a row, `BrowserAllTabsButton`
  asks through `askBrowserTabList`, and `useCommandField` takes the ask
  (`isListing`, `scopeChoice`).
- Visits: state key `browserVisitedTab` (host session to owner session, tab
  id, the owner title taken when the visit starts, and `end`: `archived`,
  `deleted` or `closed` once the owner goes), set by `visitBrowserTab`, cleared by `endBrowserVisit`,
  by `activateBrowserTab`, `showBrowserPin` and `openBrowserTab`, and ended by
  `closeBrowserTab` and `closeBrowserSessionTabs` (`visitsAfterClose`).
  `showBrowserTab` routes a pick, `useBrowserPane` resolves the shown tab and
  exposes `visit` and `liveSessionId`, `BrowserVisitLine` draws the line. The
  other-window row words come from `browserElsewhereTabs`,
  `markBrowserTabElsewhere`, `unmarkBrowserTabElsewhere` and `isOtherWindow`.
- Tests: `components/BrowserPane/index.test.tsx` (page menu rows, pin and
  unpin), `rowLayout.test.tsx` (five fixed controls, the chevron from the
  keyboard, the narrow row, the head drag, the fallbacks to the row),
  `tabFitOf.test.ts` and `packages/ui/src/pinFitOf.test.ts` in `packages/ui`, `tabForm.test.tsx`
  (titles, the count and its menu by width, pins in the menu; no tab in the page menu), `tabClose.test.tsx` (close,
  middle click, arrows), `visit.test.tsx` (visits, Open, archive, delete, close, other window mark and retry), `parked.test.tsx` (coming
  back), `siteData.test.tsx` (clear rows, the line under the address, Dismiss),
  `tabWords.test.tsx` (asleep and closed in the tooltip), `apps/desktop/src/features/browser/components/BrowserPane/allTabs.test.tsx`
  (the count button, the list, the filter, a visit and Close from a row),
  `apps/desktop/src/features/browser/tabListRowsOf.test.ts` (order, words, Close), `hostFacts.test.tsx` (load line, history, icons), `keys.test.tsx`
  (find), `addressOf.test.ts` and `browser/find.rs`.
- Workspace tabs: `features/browser/workspaceBrowser.test.tsx`,
  `browser/tab_rows/tests.rs`, scene `browser-workspace`.
- Popups: `showPopupTab.ts`, `endPopupTab.ts` (called by `useEndedPopups` in
  `NeedsYouAnnouncementBridge`), `popupRefusedText.ts` and `placeAfterClose` in
  the `browser` slice; `components/BrowserPane/popups.test.tsx`.
- Scenes, light and dark: `browser-pane`, `browser-pane-tabs`,
  `browser-pane-address`, `browser-pane-field`, `browser-pane-more`,
  `browser-pane-loading`, `browser-pane-find`, `browser-pane-find-missing`.
