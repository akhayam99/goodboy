# The address, all tabs and find

> **Read this when** you change what a typed address opens, the address pill,
> its suggestions, a favicon, the list of all tabs or Find in page. **Not for**
> the tab strip ([pane.md](pane.md#tabs)) or a typed local file
> ([local-files.md](local-files.md)).

## The address pill

The pill (`BrowserAddressPill`) is a wrapper with the pill chrome. It shows the
address of the shown tab, never its title again: the favicon, the host in the
foreground and the path muted (`addressPartsOf`), or "Type an address or search
your tabs" with no tab. Its name for assistive tech keeps the title and the
host. The page menu chevron sits beside it, and a shown pin is the pill too, so
it has the chevron. A click on the address or ⌘L swaps the pill for the command
field with the URL selected, and the chevron is gone while the field shows. Esc
(an escape layer), blur or a row that went through swaps it back and drops the
draft, and focus returns to the address button. A refused address keeps the
field and the reason under the row.

The favicon is the page's icon or a letter tile (`BrowserFavicon`), the same on
every row of the origin. Rust fetches it once per origin (`browser/favicon.rs`,
`browser_favicon`): `/favicon.ico`, then up to three `<link rel="icon">`
addresses. An icon must be `http` or `https` on the page's own host, an image
under 64 KB, with no redirect off the host. The answer, a miss included, is kept
for the run. The request carries no cookie and no profile, and the app reads the
icon as a data URL.

## The command field

The command field (`useCommandField`, `BrowserCommandPanel`) suggests only while
words are typed; focus alone opens nothing. The suggestions float in a popover
under the address row and as wide as it (`AnchoredLayer`,
`data-dropdown-portal`). It moves nothing, and the view hides under its cover
while it crosses it ([placement.md](placement.md#overlays)).

Groups, in order and only when they have rows (`commandRowsOf`):

- **Open**: the typed address, Beside this session on ↩, In your browser on ⌘↩.
- **Tabs**: every session's tabs and the project pins, this session first, pins
  tagged, another session named (`matchTabs`).
- **Visited**: up to six of this session's matching addresses.

Every typed word must match a row's title, host or path, else one line reads "No
tab or address matches". The arrows move and wrap, ↩ runs, ⌘↩ opens in your
browser. A tab of another session shows in the pane you are in, as a visit
([a tab of another session](pane.md#a-tab-of-another-session)).

### All tabs

With no words typed the field can list tabs. "All tabs (N)" in the strip, the
command `browser.allTabs` or `browser.showTab` open it: the field empties, takes
focus, also on a pane with no tab or a new tab draft, and the popover lists
(`tabListRowsOf`, same rows and keys as above):

- **This session** first, then each other session of the workspace under its
  title, then the pins by project. A row has the favicon, title, host, the word
  asleep or reloads (this session's tabs only) and a Close. A pin has no Close.
- A filter on top, **This session** and **All**. It starts on This session when
  the session has more than one tab, else on All. It never takes focus: the left
  and right arrows switch it while the field stays empty, and Shift Delete
  closes the highlighted tab, both with the focus kept in the field (the field
  names them in `aria-keyshortcuts`).
- Typing leaves the list and filters like any typed words. Escape or leaving the
  field closes it.
- A pick of another session's tab is a visit. Close on such a row closes the tab
  in its own session and keeps the list open.

`browser.showTab` takes the spoken name and opens the field with it typed, so
the matches show at once. The ask lives in `browserTabListAsks[sessionId]`, so a
command can reach a pane that is not open yet: the pane takes it on mount and
clears it.

## The address rule

`addressOf` reads typed text:

- A full `http` or `https` address loads as typed.
- A bare host loads on `https`, or on `http` for `localhost`, a `*.localhost`
  name, `127.x`, `[::1]` or `0.0.0.0`. A name whose first label is `127` stays
  on `https`.
- A path starting with `/` or `~/`, or a `file:` address, is a local file
  ([local-files.md](local-files.md)).
- Words and a host with no dot match tabs and visits instead. Other schemes get
  no Open row.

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
page" and keeps the bar. The latest request wins: an answer for an older needle
or another tab is dropped, and showing another tab empties the result. The host
refuses a needle over 200 characters (`needle-too-long`), and the field stops
at 200.

## Under the hood

- `addressOf.ts` is the address rule. `browser/find.rs` builds the find script.
- All tabs: `tabListRowsOf.ts` builds the list groups, `tabListCountOf.ts` the
  button number, `closeCommandTab.ts` closes a row. `BrowserAllTabsButton` asks
  through `askBrowserTabList`, and `useCommandField` takes the ask (`isListing`,
  `scopeChoice`).
