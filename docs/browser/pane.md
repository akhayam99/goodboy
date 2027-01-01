# The browser pane

> **Read this when** you change the Browser dock beside a session: its width,
> its row, loading, Back and Forward, the tab strip, a tab of another session, a
> tab that comes back or a popup. **Not for** typing an address, the list of all
> tabs or find ([address.md](address.md)), the menu on the chevron
> ([page-menu.md](page-menu.md)) or placing the native view
> ([placement.md](placement.md)).

Browser at the foot of the right rail opens the pane in the one side slot, as a
tool drawer in the tool tier (`DRAWER_KINDS.browser`, `toggleBrowserDock`), and
the session rail folds to icons. Search or Run and Go › Show or Hide Browser
toggle it too.

- It shows the session page's tabs. Outside a session it shows the workspace's
  own tabs (`WorkspaceBrowserDock`, drawer `sessionId: null`), one set per
  workspace, and New tab opens one there. The pane reads them under the scope
  `workspace:<workspaceId>` (`workspaceBrowserScope`) in place of a session id,
  so every pane path works unchanged; the rows are owned by the workspace
  ([tab-rows.md](tab-rows.md)).
- A workspace tab is never handed to an agent: Select an element is off
  (`useElementPick`, no Lead), Send to agent finds no agent and the console
  lists no session to send to.
- It stays open across moves, beside any page, and closes when its session is
  archived or deleted (`slotAfterSessionGone`).
- The tool, the X or Esc on the pane closes it; Esc inside the page goes to the
  page. ⌘W closes it when it is the tool in front.

The pane opens at 720 and drags from 480 to the room the session column leaves
(it keeps 560 and the gutters), past the reader tier's 1000 cap. It keeps its
width, shared with every tool (`goodboy:browser-drawer-width:v1`). When a resize
leaves less room, the pane shrinks to the room and keeps pushing while 720 fits;
below that it lies over the page. A resize never rewrites the saved width, and
the saved width comes back when the window grows.

## The address row

The one row of the pane (`BrowserAddressRow`, `PANE_RHYTHM.firstRow`), under its
head (`DockPanelHead`: the globe, the tabs and Close; the head moves the pane,
[dock-grid.md](../navigation/dock-grid.md)). Each action has one control. The
row holds Back, Forward (always there, off with nothing ahead), Reload, the
[address pill](address.md) and a capsule (`BrowserToolsCapsule`) of two icon
buttons: Select an element ([pick.md](pick.md)) and Console
([console.md](console.md)). Pin and every other page action live in the
[page menu](page-menu.md), on the chevron beside the address. The tabs and New
tab sit in the head ([Tabs](#tabs)).

- Reload's tooltip names shift click and ⌘⇧R, which reload without cache.
- Under 560px of row (`NARROW_ROW_PX`, `data-row-narrow`), the pill drops its
  path and the tools dock sits under the page with no side button. The tabs sit
  in the head, so the row has no tab to lose: the page menu holds no Tabs list.
- The row's groups sit `gap-tight` (8) apart: navigation, the pill, the capsule
  and the dock buttons. Controls inside a group touch at 2px and keep their
  size.
- The page sits under the row (`BrowserView`, `data-browser-frame`) with 4px on
  the left, right and bottom, so it never covers the pane's edge. It has no
  card, border or line: a `border-t` there is a divider the divider guard
  refuses.

### The sign-in notice

Under the row, a banner (`BrowserSignInNotice`) says "Sign in here once, or open
the page in your browser." with Open in your browser (absent on a sign-in step)
and Dismiss. When it shows and how long Dismiss holds is in
[profiles.md](profiles.md). A lent tab never draws it, since its line says whose
turn it is ([doors.md](doors.md#a-tab-a-scout-works-in)).

### Loading, Back and Forward

From the shown tab's `started` to its `finished`, a 2px `info` line breathes on
the row's bottom edge (`BrowserLoadLine`), with no percentage, and Reload
becomes Stop (`browser_tab_stop`; a refusal keeps the line and shows the words).

- A `finished` for another address than the load that started is dropped, and an
  event for a tab the session does not hold is ignored.
- With no `finished` for 30 seconds the line goes off silently
  (`LOAD_STALL_MS`): a slow page is not an error.

Back and Forward read `browser_history_state` (`canGoBack`, `canGoForward`) when
the shown address changes and when a load ends, and disable for real. On Windows
and Linux, which cannot tell, both stay on.

## ⌘R reloads the shown tab

While the browser has the keyboard (focus in the pane or the page webview), ⌘R
reloads the shown tab. The pane and the page register `model.reload` with
`useReloadSurface`, and the menu bar brings ⌘R to the window even when the page
has focus, since a menu command never goes to a browser tab. ⌘⇧R reloads the
shown tab without cache, and Goodboy where no browser has the keys
([lifecycle.md](lifecycle.md#reload-without-cache),
[shortcuts.md](../navigation/shortcuts.md)).

## Tabs

The tabs sit in the pane head (`BrowserTabStrip`, the `titleContent` of
`DrawerFrame`), in place of the word Browser. The globe before them names the
pane for assistive tech ("Browser of <session or workspace>") and stays a
handle: an empty part of the head and the globe move the pane, while a press on
a tab or its close never does. The project pins come first as 28px square
favicons (a group named `Pinned · <project>` for assistive tech, each with a
tooltip naming the project), a separator, then the session's tabs.

- Every session tab shows its favicon and its title, from 120px to 200px, and
  the shown tab at least 148px, so a tab is never a letter alone. The shown tab
  has the raised look and `aria-current="page"` (`data-browser-tab="active"`).
- Every session tab has a Close (`IconButton` `xs`), always on screen: grey on a
  background tab, normal on the shown one. A middle click closes a tab too (on
  release, once, whether or not the `auxclick` follows), a press anywhere on a
  chip never drags the pane, and ⌘W closes the shown one. Closing a background
  tab calls `browser_tab_close` for that tab only: it never shows the tab first
  and never wakes it.
- Tabs that do not fit leave the strip, never the shown one, and a button "N
  more" before New tab counts them (`tabFitOf` in `@goodboy/ui` decides,
  `BrowserTabOverflow` draws it). It opens a list of the others with their
  favicon, title and the word asleep; a pick shows that tab. The list is an
  overlay, so the native view hides under it ([placement.md](placement.md)).
  Pins that do not fit go to the same list (`pinFitOf` in `@goodboy/ui`), the
  shown one never. A narrower head shows fewer tabs and a bigger count. When
  another session of the workspace has tabs, the button reads "All tabs (N)"
  instead (the strip keeps room for it, `ALL_TABS_BUTTON_PX`), counts every tab
  the field lists (`tabListCountOf`) and opens the
  [command field](address.md#the-command-field) in its list state.
- Tab and Shift Tab reach every tab, and the left and right arrows move between
  them inside the strip. A tab has no reorder by drag.
- Right click opens the tab menu (Add to message, `browserTabTargetOf`).
- With no tab shown, the pill ends the row, the New tab button leaves the head,
  and the pane shows an empty state with **New tab**. Once pressed, a **New
  tab** chip stands in the strip until the address opens, and the empty state
  has no button.
- In a merged cell the head holds the tool tabs, and under 360px the head folds.
  In both cases the same tabs, titles, Close and count sit in the address row
  before the pill (`isTabsInRow`), and come back to the head when there is room
  (`DockPanelHead` tells the pane through `onTitleSlot`).

An asleep or closed tab shows its favicon faint. Its name says "asleep" or
"closed", and its tooltip says "Asleep, opens where you left it" or "Closed,
reloads at its address when you open it" (`model.isClosed` tells them apart).
`useTabStates` reads `browser://tab-state`, corrects it on every event and list
answer, and keys it by engine tab id, so the pane marks every session's tabs.

### A tab of another session

A pane shows a tab of another session of the same workspace as a visit. Picking
it in the command field, in ⌘K or from a voice command shows it in the pane you
are in. The drawer, the sidebar and the session page stay where they are.

- The tab sits last in the strip and the pill carries "from <session title>". A
  line under the address row says "From <session title>. Send to agent and
  Select an element work in that session." and offers **Open <session
  title>**, which opens that session with the tab.
- Send to agent, Select an element, the console handoffs and Link this frame to
  the session are hidden while visiting. The host still refuses a tab of another
  session.
- Close closes the tab for its owner. The tab is one tab, saved under its owner
  session. The voice and command versions of Close, Pin and Add to message read
  the same shown tab (`browserShownOf`): Close targets the owner, Pin and Add to
  message refuse while visiting.
- The visit ends when you pick one of your own tabs or a pin, open a tab or the
  owner closes it. When the owner is archived or deleted, the pane returns to
  its own tab with "<session title> was archived, its tab closed." or "was
  deleted". If a reload of the rows shows the tab gone, the visit ends. A new
  address typed while visiting saves on the owner session.
- With no Browser open, a pick opens the owner session's pane as before.
- A tab live in another window cannot be shown here. The first try ends the
  visit without an error and the row says "Open in another window". Picking that
  row clears the mark and tries again, so the mark never outlives the window
  that held the tab. It also clears when the tab reports closed, found by the
  saved row's binding as well as by the engine id. A refusal that arrives after
  another tab is shown is dropped (`createNativePlacement` names the tab in the
  error).
- A door or a port chip never reuses a visited tab. They match the session's own
  tabs only.

### Live tabs

A row and a live webview are not the same thing.

1. Opening a page asks the host for a hidden webview, saves the row with its id
   and binds the two in `browserLiveTabs`.
2. After a restart a row has no webview; showing it opens one at the saved
   address and binds the new id.
3. A pin shown in the pane is `browserShownPin`; pinning the shown tab keeps it
   on screen.

`browser://tab-load` `finished` and `browser://tab-state` drive the live address
and title. The pane saves a session tab's row whenever they differ from the
stored row, an earlier address included, and tries a failed save at the next
change.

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
  rebuilds the webview at its address. It never says why: the tab facts carry no
  close reason.
- A tab only asleep returns as it was, with no card; a failed ask shows the tab
  as before.

## Writes

Writes name the session and the tab, and wait for the host.

- Open saves the row after `browser_tab_open` answered. Close calls
  `browser_tab_close` (`tab-gone` counts as closed), then deletes the row.
- A failure keeps the old state and shows the words under the address row.
- An open that answers after a newer open or after the pane closed is closed and
  never shown; if only its row save is late, the tab is closed and the row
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
  commands. `store/slices/browser-host/` holds the loads by live tab id and the
  icons by origin.
- `components/BrowserPane/browserStripGroupsOf.ts` builds the strip groups for
  the pane and the page.
- Visits: state key `browserVisitedTab` (host session to owner session, tab id,
  the owner title taken when the visit starts, and `end`: `archived`, `deleted`
  or `closed` once the owner goes), set by `visitBrowserTab`, cleared by
  `endBrowserVisit`, by `activateBrowserTab`, `showBrowserPin` and
  `openBrowserTab`, and ended by `closeBrowserTab` and `closeBrowserSessionTabs`
  (`visitsAfterClose`). `showBrowserTab` routes a pick, `useBrowserPane`
  resolves the shown tab and exposes `visit` and `liveSessionId`,
  `BrowserVisitLine` draws the line. The other-window row words come from
  `browserElsewhereTabs`, `markBrowserTabElsewhere`, `unmarkBrowserTabElsewhere`
  and `isOtherWindow`.
- Popups: `showPopupTab.ts`, `endPopupTab.ts` (called by `useEndedPopups` in
  `NeedsYouAnnouncementBridge`), `popupRefusedText.ts` and `placeAfterClose` in
  the `browser` slice; `components/BrowserPane/popups.test.tsx`.
- Each part has its test beside `components/BrowserPane`. The scenes start with
  `browser-pane`.
