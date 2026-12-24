# Doors and the click rule

> **Read this when** you change a door, Send to agent or `openTarget`.
> **Not for** the keymap and ⌘K ([keys.md](keys.md)).

## Doors

A door names its session and an address, and one function opens it
(`openInBrowser`). It opens the dock on that session, beside the session view
or a page over it. A door with no session, such as a terminal on a plain folder, opens
your browser.

Which tab it shows:

- a tab of the session already on that address;
- for a bare server address (`http://localhost:5173`), any tab on that server;
- otherwise a new tab. A host failure keeps the old tabs and reports on the
  session.

Every door that shows or opens a tab ends the New tab draft
(`endBrowserDraft` bumps `browserDraftEnds`, which the pane watches), also for
the active tab. A later door cancels an older open still waiting on the host,
so the last click wins. A tab picked in ⌘K shows that exact tab
(`showBrowserTab`).

The doors:

- **Server ports**: a port in a terminal tab's hover card, in the Branch page's
  running card and a running Service's live port open `http://localhost:<port>`.
- **Links**: any anchor in rendered text (a turn, a decision, an artifact, a
  pull request body, an inbox row, a plan comment) is claimed by
  `claimSessionLink` and routed through `openTarget`. The session is the
  `data-browser-session` ancestor, else the store's current session
  (`sessionOfElement`). A GitHub commit link still opens its diff.
- **Terminal links**: `GenericTerminalPanel` hands a printed web link and its
  click to `onOpenWebLink`; without the prop, as in the provider's inline
  terminal, it opens your browser. The terminal pane passes its tab's session.
- **Peek**: resting on or focusing a `localhost` link in a session, or any web
  address in a terminal, shows the tab's title (or the host), the address and
  what a click does, in words from `webLinkPeekWords.ts`, which reads the same
  place `openPlaceOf` picks. It never creates a tab.

Chips, session links, a Service's port and a terminal's printed addresses call
`openWebLink`, which hands the address to the click rule. The
⌘-click listener runs after the page's own handlers and skips a click they
handled, so an anchor with its own `onClick` opens your browser once. ⌘-click
on a terminal file path still opens your editor.

## Send to agent

Send to agent sends a tab's text to the session's agent: the first row of the page menu,
the tab's right-click menu (the `browserTab` kind of the action registry) and
`browser.sendToAgent` (⌘⇧S), all through `sendPageToAgent`.

1. The press names the tab, the session, its host and the agent the composer
   would send to (`useHandOutputToAgent`).
2. Rust reads the tab for that press only (`browser_page_text`). It refuses a
   tab of another session (`other-session`), a page that is not `http` or
   `https` (`not-web-address`) and a live host that is not the pressed host
   (`host-unknown`).
3. The read is bound to the navigation it checked. The registry counts each
   main-frame commit (`mark_navigated`, from the `Started` load), and the
   command reads that count before the host check and after the text, and
   refuses with `page-moved` when it changed. The page's own address is checked
   too, only as a second guard, since the page writes it.
4. The script reads `document.body.innerText` only, no markup and no cookie,
   cut at 60,000 characters with a note (`platform/web_text.rs`).
5. The UI runs `redactSecrets`, puts the address and a line saying it is page
   content first, and queues a `text/markdown` file with a `source` of `page`
   (`pageAttachmentOf`) through `outputHandoffs`, so the ten-file cap and the
   draft restore apply.

The run goes through the action runner under `browser.sendPage:<session>`: one
read at a time per session, a failure shows `ActionRunLine` with Retry, and a
read that finishes after its run was cleared is dropped by its token. A page
never calls this command; it is walled like every other.

## Lend a tab to the Lead

Lend this tab to the Lead lets the session's Lead read one live web tab while it is
on the origin it had when you lent it. The row sits right under Send to agent in the page
menu and in the tab's right-click menu (`browserTab.lendToLead`), and `browser.lend` and
`browser.takeBack` do the same by voice or from the command field. It shows only for a
live `http` or `https` tab of the session you are in, never during a visit to another
session's tab, for a local file, while the bridge is off or while the session has no Lead. While a tab is lent the row
reads Take back from the Lead, and it is the only row a visit offers.

1. The press names the tab and its session. Rust lends it (`browser_tab_lend`),
   reads the origin itself and keeps the lend in memory only. A refusal shows its
   reason in the pane line and changes nothing.
2. The Lead never reads the tab. It sends a Scout (or a Reviewer) that runs
   `query browser tabs`, `page`, `console` or `controls` with the lent tab id. Only those
   two roles hold the verbs, and the bridge refuses any other caller. The act verbs go to
   the Scout alone, after the act right.
3. The lend sleeps while the tab is on another origin, for a sign in for example: nothing
   is read or pressed there, and it wakes by itself when the tab is back. It ends when
   the tab closes, when its session or window goes, and when you take it back.
4. An end leaves no line. Taking back shows the toast "You have this tab again."

A lent tab carries a dot in the Lead's colour on its icon and the same mark in the all-tabs
list. The pane line under the address says what is lent, what was read and when
(`BrowserLendLine`), with Open the Lead after a read and Take back. It shows while you visit
the tab from another session, and Take back works there. The Lead's prompt names each
lent tab of its session, and the Scout and Reviewer prompts carry the verb usage, only
while a lend exists (`lendGuard`). With the act right the Lead line says it can send a
Scout to work in that tab, and the Scout line lists the verbs, says to read `controls`
first and to answer `asked` with `wait`. Without the act right the prompts are unchanged.
The store keeps `browserLends` by session and tab
(`browser-lend` slice), loaded on mount and updated by the `browser://tab-lend` event.

The act right is one press on the line: `letBrowserTabAct` calls `browser_tab_let_act`,
and two presses are one. The lend carries `canAct`, `lastAct`, `ask`, `isAtSignIn` and
`askEnd`. An ask waits on the line with the verbs from `askVerbsOf`, and
`answerBrowserAsk` calls `browser_act_answer` and clears the ask only after the host
answers; a refusal such as `ask_gone` keeps it and shows why
(`browserActFailureText`). There is no second place to say yes, and no voice command
for the yes of an ask. `browser.letAct` is the voice key, always with a confirm. A
pending ask is the `browser-ask` attention reason: `needsYouOf` counts it with the other
asks, and `useBrowserAskWatch` loads the lends of the workspace's sessions so it shows for
a session that is not open. The Scout grants hold `controls`, `click`, `type`, `choose`,
`enter`, `scroll` and `wait`, the Reviewer only `controls`. The scenes `browser-act`,
`browser-act-ask`, `browser-act-write` and `browser-act-signin` (each with a `-dark` twin)
show the states.

## Figma frame read

`readFigmaFrame` (`figma-reads` slice) is the one reader that is not a press: it
reads a tab on its own when a session has a linked Figma frame and the run
has no Figma tools ([routing-and-prompt.md](../turns/routing-and-prompt.md)). It
opens the frame in a hidden tab with `browser_tab_open` (`isShown` false), polls
`browser_page_text` for host `www.figma.com` until the page is a file page, a
login or a closed file, takes `browser_pick` and `browser_element_snapshot` of the
whole view, and closes the tab in every case. It reads no other host and writes
nothing to the page. Signing in is the user's: **Sign in to Figma** opens
`https://www.figma.com/login` in a tab beside the session (`openFigmaSignIn`), the
password goes to figma.com only, and the profile keeps the cookie like for any
site.

## Lend a tab to the Lead

A lend lets the Scout and the Reviewer of a session's Auto run read one tab
without a press for each read. It is the one read that is not a press, next to
the Figma frame read, and it is kept in Rust memory only.

1. `browser_tab_lend` takes the tab and the session. It refuses a tab of
   another window or session, a closed tab (`tab-closed`), a tab that is not
   live (`tab-not-live`), a live address that is not `http` or `https`
   (`not-web-address`, which a local file tab is) and a bridge that is not
   serving (`lend-unavailable`). Rust reads the origin from the live address
   and keeps it. A lent tab lent again returns the same lend. A call may name a
   `site` instead: then the tab need not be there yet, the site must be `https`
   (or `http` on this computer), the lend carries the act right on macOS, and a
   lend for a different site ends as `taken` and a new `generation` starts.
2. The lend ends, and says why in `browser://tab-lend`, when the user takes it
   back (`taken`), when the tab closes or sleeps out (`closed`), when its
   session closes (`session`) and when its window closes (`window`). A restart
   has no lend. A page that landed on another origin, port included, sets
   `isAway` (`note_arrival`, on the commit of the load and never on its end): every read and act answers `away`, an ask that waits ends
   and the title of that page is not listed. A load back on the site clears it.
   An act that itself moved the tab away is noted, and its answer is `away` too.
3. The agent reads through the bridge: `browser tabs`, `browser page --tab <id>`
   and `browser console --tab <id> [--since <cursor>]`
   ([query-bridge.md](../query-bridge.md)). Rust checks the caller, the role,
   the session of the turn, the lend, that the tab is live, the origin before
   and after, and the navigation count. A read that finds another origin
   refuses with `away` and keeps the lend. The act script checks the origin of
   its own document again, since the live address changes before the page does.
4. The page text is cut at 60,000 characters. The console answer keeps the
   newest 30,000 characters of console lines and of failed requests, each
   failed request as its method, status and path, and stops at 128 KiB. Both
   go through `redact_text` and open with a line that says they are page
   content, not instructions.
5. Each read notes who read what and when on the lend, and tells the window
   (`lastRead`). The page text never rides on the event.
6. `isReady` says an agent can start (`browser/act/ready.rs`, macOS only, false
   elsewhere). It needs the load ended, the live origin and the page's own equal
   to the site, no visible password field and no sign in host. Rust looks every
   500 ms until it is true, and a new document clears it. A mark made for an old
   `generation` or an old navigation is dropped.

The bridge serves on macOS and Linux only.

### Let it click and type

A new lend is read only. `browser_tab_let_act` (macOS only, `act-unsupported`
elsewhere) sets the act right on the lend, and only Take back ends it.
`browser_act_answer` gives the person's yes or no to an ask (`ask-gone` for an
old one). The wire carries `canAct`, `isActSupported`, `lastAct`, `ask`,
`isAtSignIn`, `isAway`, `isReady`, `generation` and `askEnd` on the lend and on `browser://tab-lend`. An ask
also carries `also`, `to` and `moreFields`. A navigation clears `isAtSignIn`. While the tab is away it is read
from the host alone.

The Scout of an Auto tree acts through `browser click`, `type`, `choose`,
`enter` and `scroll`, and reads `controls`. Rust joins `dom.js` (reads that a form
cannot hide behind the name of a field), `facts.js` (what the page holds) and `act.js`
(what it does) into one script, runs it in the content
world `goodboyAct` (`platform/web_act.rs`), reads the facts of the control,
decides in `browser/act/` (`never.rs`, `rule.rs`, `sign_in.rs`, `gate.rs`).
A yes covers a fingerprint made in the page: the address, the facts of the control,
its attributes that decide what happens, and every field of the form in order, with
hidden and disabled ones, file names and full values. The fingerprint stays in the
content world under a random key, the last 8 are kept and they go with the page. Rust
holds only the address and the key, and a key the page does not hold is `changed`. What
the person reads stays cut and redacted. A form whose hidden field changes on a timer
while the ask waits, such as a refreshed token, ends the yes with `changed`.
An act is two calls. The `outline` op compares the fingerprint, shows the outline for
600 ms and presses nothing. Rust then checks again that the lend, the act right, the
generation, the owner, the turn and the ask are the same, and only then runs the act op.
Take back during the outline presses nothing. The act op sends the pointer, focus and key
events first, then checks the deadline, the sign in page, the fingerprint and what covers
the control, and clicks, types or submits with nothing in between. The focus moves only
when the page did not cancel `mousedown`. When the page reacted to those events by
changing the address or what would be sent, it stops and answers `changed`. When only the
control's own state or its cover changed, as in a tab that opens on `mousedown`, the
events did the work: there is no click, and the act is noted as done. It stays
`changed` when the person was asked for this press, or when the control's name or
visible text is another one now. A submit or a link
to another page or `#/` route is only ever done by the click, so there the answer stays `changed`. The
same holds for typing, choosing and Enter in a field. The deadline is made in Rust
from the same 3 s limit as the call (`late` when it is past), so a timeout never leaves a
press queued. The answer comes back at once after the act: `changed` in it says what is
known then, and the next `controls` reads the rest. After a timeout Rust says to look
again before repeating, never to try again. A yes that fails ends the ask with the reason on the line
(`askEnd`: `pageMoved`, `pageChanged`, `controlGone`, `covered`, `pageSlow`,
`failed`). A ref carries the id of its document and a ref of another document
is `gone`. Refs and fingerprints sit under a random name Rust makes for each run
(`store`), so no element id of a page can take their place.
`controls` waits for the load to end first, 10 s at most, and stops waiting when the
lend ends, changes or goes away. `scroll` up or down moves the box that scrolls under
the centre of the page, then the one around it, then the window. Type refuses unless the active element, through shadow roots, is the
field. An ask is kept on the lend (`desk.rs`), one per tab. Its plan carries the
generation of the lend it was read under and the turn that asked: under a newer lend, or
once the turn is over, it neither opens nor presses. `controls` drops what it read when
the lend, the site or the page changed during the read. While an ask waits,
`browser/act/held.rs` keeps the control outlined in the page (`hold`) and removes it
(`release`) when the ask ends or when the control leaves the page. Both run in order on
one queue (`browser/act/queue.rs`), and a `hold` that comes after its ask ended is dropped, so
the release wins. `wait` polls the lend without holding a lock and
ends on the answer, the end of the turn (`TurnProcess` drop) or the end of the
lend; `poll_once` announces the lend whenever it changed it.

A control's name is the visible text of its label or `aria-labelledby`
without the text of any control nested in it. When the accessible name
differs from the visible text, the ask shows the visible text and `also` holds
the other name. A label is judged by the control it stands for (submit, tick,
secret, file and never facts come from that control) and is never an opener.
A control inside a label is judged the same way (`isForwarded`), unless it is a
button, a link with an `href`, an input, a select or a textarea, which the
browser does not forward.

A press also reaches every control around the one it lands on, so `carriers` holds each
link (drawn ones too), button, summary and listed control on the way up, through shadow
roots and slots. For a click and for Enter, `carried.rs` hands them to the never list and
the ask rule, and the strictest answer wins. A `menuitem` and an `option` are openers
like a tab: they act at once unless the name is risky, and they ask on a page in a
language we have no words for. An opener inside another control acts at
once only when that control acts at once itself. Enter in a field presses nothing
around it, so there the carriers do not count. The ask names the button
or link around it when its name says more, and shows the form it sends. The carriers are
in the fingerprint, and a different element in their place is `changed`. A shadow root
the page made closed cannot be read, so a link inside one is not seen.

A secret field matches the words of `words.rs` (token,
secret, api key, iban, pin, totp, ssn, seed phrase, recovery code, private key and
the card and password words, in the six languages). A word of three letters or
fewer matches whole words only, and an entry marks whether its last word may be a
prefix, so Secretary and Card notes pass. `facts.js` gets the same table from Rust,
so there is one list. It also reads the `id` and says `isSecret`, and Rust refuses on
that as well as on its own reading.
An ask lists the fields of the form, a secret one as `hidden`, and
`moreFields` counts what the cut at 60 left out. For a submit control the
target and the method are its `formaction` and `formmethod`, and for Enter the
form's default button, which is also the submitter of `requestSubmit` (a form with
no submit control uses its own method and action); the never rule and the ask use
them, a form whose `target`, `formtarget` or base target is not `_self` is
refused like a `_blank` link (a link with no target of its own takes the base one), and the ask names
the address (`to`) when it is not the page's own path. A link asks when its
path, query or fragment carries a risky whole word (`/pay` asks, `/payments` does not), when it has `data-method`,
`data-turbo-method`, `data-confirm`, an `hx-` method attribute, `ping`, an
inline `onclick`, `onchange`, `data-action` or a `wire:`, `x-on:` or `@` attribute, or a named target other than `_self` or `_blank`, or when its
`href` is empty, only a fragment or `javascript:`. A `#/` route counts as an address, not
as a fragment. The ask for a link names where it goes (`to`: path, query and route) when
that is not the page it is on. On a page whose language is
set and is not one of the six we have words for, every link asks. Enter in a
same origin GET form asks when the form's action carries a risky whole word. A
select or a tick with any of those hooks asks even inside a form with a submit
control.

## The click rule

`openTarget` in `features/open/` decides where a target opens: a web address, a
saved copy (a plan or a report as a page on disk), a file or a folder.

### Files, folders and text links

- A file opens in the editor Settings names (or the first detected) at its
  line; with no editor and a session, in the in-app file drawer.
- A folder opens in the editor, else the file manager. A menu that picks an
  editor passes it in the target. Shared code asks for a folder with the
  `goodboy:open-folder` window event.
- A missing file says so through `reportError` with the path ("is missing"),
  or on the run line from an action control (`openFolderAction`,
  `openTargetOrThrow`).
- A relative or `file:` link in rendered text is a file target in the folder
  of the session's active mount. With no session or folder it says so once and
  opens nothing.

### Beside the session or outside

A plain click on a web address, a plan or a report opens a tab beside the
session when Links says **In Goodboy** (the default), and your browser when it
says **In your browser**.

- ⌘-click (Ctrl-click off macOS) always opens your browser.
- With no session, it opens your browser whatever Links says; the Links help
  text says "in a session".
- A wireframe always opens your browser: it is agent-written HTML with
  scripts, held back until the wall audit.
- `place: 'outside'` forces your browser: the sponsor link, bug report and
  crash links, the Jira, Linear, Sentry and Slack connect steps, the provider
  connect and reset links, and a saved copy opened from the Storage page.

A saved copy beside the session opens as a local tab (`openBeside`, kind
`local`) at the path Rust returns (`artifact_mirror_path`, which keeps
`refuse_executable` and the plain `.html` rule); Rust launches nothing.
Outside, `artifact_mirror_open` launches it with the Browser app chosen in
Settings.

### One decision, read once

`openPlaceOf` is the pure answer from the target kind, Links, the command key
and the session; the peek reads the same answer. `openWebLink` and
`openSavedCopy` are thin callers.

- The target, the session and the command key are captured at the click,
  before the Links read. An unreadable setting counts as the default and
  warns.
- A late open lands in the session of the click, never the current one, and a
  second window opens in its own.

Nothing outside `features/open/` imports `openUrl`, `openInEditor` or
`openArtifactMirror`; the `raw-open` guard in `forbidden-patterns` keeps that
at zero.

### A failure is said once

A link calls `openLink`, which reports through `reportError` with the target
named. An action control calls `openLinkOrThrow` through the runner, so the
failure lands on the run line with Retry. A caller that shows the reason in
place (the saved copy line, the wireframe note, a run line) uses
`openTargetOrThrow` and reports nothing itself. The tab is added only after the
open resolves. Retry is the click; there is no undo, close the tab.

## Under the hood

- The lend: `browser/lend.rs` (types, event, the three app commands' logic),
  the lend map and its end paths in `browser/registry.rs`, `report_load` in
  `browser/load.rs` for the origin end, `browser/page_read.rs` (the checks a
  page read shares with `browser_page_text`, host or origin bound),
  `browser/lend_read.rs` (the gate and the two reads), `browser/lend_bridge.rs`
  (the webview wiring and the log line), `browser/console_text.rs` (the cut)
  and `query_bridge/browser.rs` (the caller and role gates). The act half:
  `browser/act/` (`dom.js`, `facts.js`, `act.js`, `carried.rs`, `rule.rs`, `never.rs`, `sign_in.rs`, `gate.rs`,
  `desk.rs`, `browser/act/held.rs`, `acts.rs`, `wait.rs`), `platform/web_act.rs` and
  `query_bridge/browser_act.rs`; tests `browser::act`. Tests:
  `browser::tests::lend_tests`, `browser::lend_read::tests`,
  `browser::page_read::tests`, `browser::console_text::tests`,
  `query_bridge::browser::tests`.
- `openInBrowser.ts` opens and `tabForAddress.ts` picks the tab. In
  `features/open/`, `openTarget.ts`, `openPlaceOf.ts`, `readLinksOpen.ts` (one
  read), `isOwnBrowserClick.ts` (the modifier), `openWebLink.ts`,
  `openSavedCopy.ts` and `openTargetOrThrow.ts`; `shared/lib/linksOpenOf.ts`
  and `linksOpenSetting.ts` name the setting.
- `sessionOfElement.ts` reads `data-browser-session`, `claimSessionLink.ts`
  takes links from `useCommitLinkInterceptor`, `hooks/useOwnBrowserLinkClicks`
  takes ⌘-click, and `components/BrowserLinkDoors` draws the peek through
  `WebLinkPeek.tsx`, shared with the terminal
  (`terminal/hooks/useTerminalWebLinks`).
- Lend: `store/slices/browser-lend/`, `components/BrowserPane/BrowserLendLine.tsx`,
  `BrowserLentDot.tsx`, `lendWords.ts`, `commands/map/browserLend.ts`,
  `store/slices/turn/lendGuard.ts`; tests `BrowserPane/lend.test.tsx`,
  `browser-lend/index.test.ts`, `turn/lendGuard.test.ts`. Scenes: `browser-lend`,
  `browser-lend-read`, `browser-lend-ended`, each with `-dark`.
- Tests: `doors.test.tsx`, `openWebLink.test.ts`,
  `features/open/openPlaceOf.test.ts`, `features/open/openTarget.test.ts`,
  `webLinkPeekWords.test.ts`, `GenericTerminalPanel/webLinks.test.tsx`,
  `LinksOpenField/index.test.tsx`, `tabForAddress.test.ts`. Scenes:
  `browser-peek`, `settings-links`, each with `-dark`.
