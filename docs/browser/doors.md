# Doors and the click rule

> **Read this when** you change what opens a tab, where a link, a file or a folder
> opens (`openTarget`), Send to agent, the Figma read, how a tab is lent and taken
> back, or the card and lines a person sees when an agent clicks or types. **Not
> for** the list of what an agent is refused in a tab
> ([browser-acts.md](../security/browser-acts.md)), when a Lead starts a Scout in
> one ([browser-work.md](../auto/browser-work.md)) or the keymap and ⌘K
> ([keys.md](keys.md)).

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

## A tab a Scout works in

The Lead never reads or presses in a tab. It asks for a Scout in the browser. One click on that
card, or a yes you gave before, opens the site, lends the tab and starts the Scout
([browser-work.md](../auto/browser-work.md#when-it-starts-by-itself) has the table). No menu row and no voice command lends a tab.
`browser.takeBack` takes the shown tab back by voice or from the command field.

While a tab is lent, one line sits under the address (`BrowserLendLine`), also while you
visit the tab from another session. It says whose turn it is (`turnTextOf`), then the last
act (`actTextOf`), and holds **Take back**:

- "Scout 2 is working", with the last act after it. The name is the one the chat row shows
  (`browserWorkerOf`), and it reads "The Scout" while its number is not known. After its turn
  the line reads "Scout 2 has this tab".
- "Your turn: sign in or open another page" on a sign in page, and nowhere else: a listed host, a visible password
  field, or one of `SIGN_IN_NAMES` (`login`, `sso`, `2fa` and their like) as the first host label
  or a whole path segment (`is_sign_in_page`). Before the start it adds that the Scout starts by itself.
- "Your turn: this opened www.acme.test, not acme.test" when the site opened another one
  before the start, and "Your turn: this page isn't secure" when that one is plain `http`.
  The answer is on the card in the chat.
- "Your turn:" and the question while an ask waits, with the verbs from `askVerbsOf`.
- "Waiting: this tab is on" and both sites while the tab is on another site, or "this tab
  left" and the site until that page has loaded. Hosts here keep `www` (`fullHostOf`).

The passkey bar of a sign in page takes the place of the line, except while an ask waits,
because only the line answers it. The sign in banner and the visit line are not drawn on a
lent tab. The tab carries a dot in the Lead's colour, its name says the same turn while
another tab shows, and the all tabs list marks it too. When the lend ends the line and the
dot go, with no toast.

The row of the Scout in the chat lists its steps ([../auto/chat.md](../auto/chat.md)). While the tab is not on screen no act can land, so the row reads
"Paused: the tab isn't on screen" with **Show the tab** (`selectIsLiveTabOnScreen`,
`openLiveTab`, `AgentBrowserLine`).

`answerBrowserAsk` calls `browser_act_answer` and clears the ask only after the host
answers; a refusal such as `ask-gone` keeps it and shows why (`browserActFailureText`).
The row of the Scout and its page hold the same answers (`BrowserStepAsk`), and one answer
clears every place. There is no voice command for the yes of an ask. A
pending ask is the `browser-ask` attention reason: `needsYouOf` counts it with the other
asks, and `useBrowserAskWatch` loads the lends of the workspace's sessions so it shows for
a session that is not open. The store keeps `browserLends` by session and tab
(`browser-lend` slice), loaded on mount and updated by the `browser://tab-lend` event. The
scenes `browser-lend`, `browser-act`, `browser-act-ask`, `browser-act-write` and
`browser-act-signin` (each with a `-dark` twin) show the states.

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
   Once the other page has loaded and is no sign in, `place` holds its origin when a tab may
   be lent for it (`may_lend`). For any other page `isInsecure` is true and `place` stays empty.
   An act that itself moved the tab away is noted, and its answer is `away` too.
3. The agent reads through the bridge: `browser tabs`, `browser page --tab <id>`
   and `browser console --tab <id> [--since <cursor>]`
   ([query-bridge.md](../query-bridge.md)). Rust checks the caller, the role,
   the session of the turn, the lend, that the tab is live, the origin before
   and after, and the navigation count. A read that finds another origin
   refuses with `away` and keeps the lend. A page, console or controls read
   at a sign in marks it and answers `at_sign_in` with no text. The act script checks the origin of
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
   to the site and no sign in page. Rust looks once a
   second and needs two equal looks in a row: same document, address (without its query and
   fragment) and answer. A new
   document clears it. A mark made for an old `generation` or an old navigation is
   dropped.

The bridge serves on macOS and Linux only.

### Click and type

A lend made for a `site` carries the act right on macOS, and the right ends with the
lend.
`browser_act_answer` gives the person's yes or no to an ask (`ask-gone` for an
old one). The wire carries `canAct`, `isActSupported`, `lastAct`, `ask`,
`isAtSignIn`, `isAway`, `place`, `isInsecure`, `isReady`, `generation` and `askEnd` on the lend and on `browser://tab-lend`. An ask
also carries `also`, `to`, `moreFields` and `isReplacing`. A navigation clears `isAtSignIn`, and the next
look, about a second later, sets it again on a sign in page. While the tab is away, only the ready look reads that page, for its
address and a password field.

A tab off the screen is asleep, so every act answers `tab_asleep` and an ask never opens
there, also when the tab hides while its control is read (`update_live_lend`).

A passkey works in a lent tab only while the lend is away or at a sign in, when no read and
no act can run. When the lend wakes, an open system prompt ends with no answer
(`lend_woke`) and the next request is refused.

The Scout of an Auto tree acts through `browser click`, `type`, `choose`,
`enter`, `attach` and `scroll`, and reads `controls`. Rust joins `dom.js` (reads that a form
cannot hide behind the name of a field), `facts.js` (what the page holds), `attach.js` (how
files get into a page) and `act.js` (what it does) into one script, runs it in the content
world `goodboyAct` (`platform/web_act.rs`), reads the facts of the control,
decides in `browser/act/` (`never.rs`, `rule.rs`, `sign_in.rs`, `gate.rs`).
A yes covers a fingerprint made in the page: the address, the facts of the control,
its attributes that decide what happens, and every field of the form in order, with
hidden and disabled ones, file names and full values. The fingerprint stays in the
content world under a random key, the last 8 are kept and they go with the page. Rust
holds only the address and the key, and a key the page does not hold is `changed`. The
refs that `controls` hands out live in the same world, so a ref stays good until the page
goes, and `kept_world` holds that world for the life of the app
([../traps/browser.md](../traps/browser.md)). What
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
generation of the lend it was read under: under a newer lend it neither opens nor presses. It
outlives the turn that asked, so a yes that comes later still presses
([browser-work.md](../auto/browser-work.md#when-it-starts-by-itself)).
A turn that is over opens no new one. `controls` drops what it read when
the lend, the site or the page changed during the read. While an ask waits,
`browser/act/held.rs` keeps the control outlined in the page (`hold`) and removes it
(`release`) when the ask ends or when the control leaves the page. Both run in order on
one queue (`browser/act/queue.rs`), and a `hold` that comes after its ask ended is dropped, so
the release wins. `wait` polls the lend without holding a lock and
ends on the answer or the end of the lend; `poll_once` announces the lend whenever it changed it.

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
the ask rule, and the strictest answer wins. A link, a tab, a `summary` and a control that opens
something act at once unless their name says that they act. A link to a page of the site opens
whatever its title says, however long it is and in any language. It asks when its whole name is a
short label of the closed list below (Delete, Sign in, Merge) or its address is a risky one. A
tab, a `summary` and an opener ask on a risky word or on one that acts (`acts_by_name`: it
starts or ends with a word like Save, Post, Submit or Merge, or holds Sign in).
"Merge requests" and "Latest post" lead somewhere and ask nothing. A tab that opens a page to
everyone asks too. A `menuitem` acts at once only when it opens
something (`aria-expanded`, or an `aria-haspopup` that is not empty and not `false`) or is a link
inside the site. An `option` acts at once only in a form with a submit button and when it carries
none of the hook attributes listed below. A listener the page adds by script is not seen, so a form that saves
on the pick that way is not caught. Both ask on a word of
`entry_words.rs` ("Move to trash", "Share", "Lock", "Make owner"), which matches whole words of the name in
the six languages and never a link path, and on a page in a language we have no words for.
An opener inside another control acts at
once only when that control acts at once itself. Enter in a field presses nothing
around it, so there the carriers do not count. The ask names the button
or link around it when its name says more, and shows the form it sends. The carriers are
in the fingerprint, and a different element in their place is `changed`. A shadow root
the page made closed cannot be read, so a link inside one is not seen.

`attach` puts files of the session into a page the way a person would, with no system panel.
Files of the session are those of its mounts, of its artifacts, of the folder project the turn works
in (`query_bridge/own_folder.rs`) and of the session's own folder when the turn works there, plus what
the person attached. Another project of the workspace stays closed.
`controls` lists a file input, also a hidden one behind its label, with the kind `file`, and a
drop zone with the kind `dropzone`. A label, a button, a drop area or a text box stands for the
one file input it owns: the one it names (`for`, `aria-controls`, `aria-owns`), the one in its
shadow root, the one of its form, or the hidden one in the same part of the page, up to the
box that holds a second editor. With several the answer names their refs.

The page script picks the way (`fits` in `attach.js`), and Rust holds it (`Way` in `files.rs`):

1. `field`: the file input takes the files. A page that hears only trusted events ignores that. When
   the field is hidden, holds the files and nothing on the page, in its text or its requests moves for
   four seconds, the answer is `stuck` and says that the page did not react. Nothing is handed over a
   second time by itself: a worker or a frame may have sent the files in silence.
2. `chooser`: there is no input yet, and a button, a menu entry, a link that stays on the page or a
   clickable box that speaks of files makes one when it is pressed. The link and the box get a
   drop when no chooser opens. A `javascript:` link is left out: the closed list refuses a click
   on it, so the script does not offer it. WebKit collects an input that nobody holds, and the
   files with it, so `keepPicker` holds the one the press clicked inside the document, and
   `page_runtime/chooser.js` holds one that never enters it. Only the page's own world can hold that
   input: the open panel gives Rust a frame and no element, and another world sees no click outside
   the document. The page runtime runs in the top frame only, so a frame can still lose one. The act presses that button, and `platform/web_chooser.rs` answers the open panel of
   the page with the approved files, so none is drawn. WebKit reads a chosen file from disk,
   so `act/handed.rs` writes the checked bytes to a private folder in the system's temporary
   folder. The folder goes at once when the page took nothing, else a day later, at a start of the
   app or at the next such upload. A button that submits, one of the closed list, or one that
   changed since it was judged is never pressed for this. The files go only to a chooser of the
   lent site: for a frame of another site the answer names that site and nothing is handed over.
3. `zone`: a `drop`, or a `paste` in an editor, only when the page accepts one. A scripted drop
   has a flaw in WebKit: `webkitGetAsEntry()` gives an entry with a name and no bytes, so a page
   that reads it gets `NotFoundError`. A drop that leaves no trace is not repeated, because an
   upload from a worker or a foreign frame is not heard. The answer says to look first, and a
   second `attach` of the same files to the same editor is a paste.

With the smart punctuation of the Mac on, WebKit turns `--` into a long dash and straight quotes
into curly ones, also in text that a page inserts by script. GitHub marks an upload with an HTML
comment and looks for that same text when the upload ends, so a changed mark stays for ever, and
a curly quote breaks the image tag. `platform/web_punctuation.rs` turns both off at the start of
the app, for every webview and for the person's typing too. A choice stored for Goodboy itself
wins over it.

A click on a file input stays refused. A press of the agent that opens a chooser shows no panel:
the page gets no file, and the answer says to run `attach` with the same ref. A click or a key of
the person in that tab wins for a second (`platform/person_press.rs`): their panel opens as always
and gets none of the agent's files.

`attach` ends when the page does. `act/landing.rs` looks at the page and at its running
requests four times a second, up to 50 seconds, and answers one of three states: `attached`;
`uploading`, when a request still runs; or `stuck`, with `why`: the request that failed with its
status, the one that never answered, a page that did not react to files its hidden field holds, the mark the page left in the text, or the page's own
message. A failure wins over names that show, after three calm seconds in which the page can try
again by itself. `landed.js` reads an upload mark next to the name of the file, a new picture, address or
name, a new alert, and words of failure before or after the name of a file in the same message. It
looks around the control first, then in the whole page, since many pages list their files
elsewhere: for the names, and for new `blob:` pictures and progress bars beside a name. Any other
new bar of the page holds the answer for ten seconds at most, and a full bar holds nothing. Take back and Stop are read before every look, so they win in the middle
of an upload. Only `attached` counts as a done step.

A look (`page` or `controls`) first waits for the page (`act/settle.rs`): a quarter of a second
after an act, then until the requests that run have ended, 2.5 seconds at most. A request that
outlives one wait, like a stream, is not waited for again.

`controls` also lists a box the page made clickable with no role (its own pointer cursor, a name,
no control inside), and what is inside a frame of the same site. A frame of another site stays
closed to it, also when both pages set `document.domain`. Every rule reads through the frame: the
words, fields and buttons of the dialog around it, the language, what covers it, a sign in address
or a password field in it. A page with more than 200 controls gives the first 40 and the 160 from the
part in sight on, and `next` says to scroll to the last ref and look again. `type` sets a date or
a time field from `2027-01-31`, `09:30` and the like, and says the format when the page refuses.

An agent that goes round in circles hears it (`act/stillness.rs`). When four looks of the same
kind (`page`, or `controls` with the same ref) find the same text and a minute has passed since
the last change, the answer carries `next`: nothing new for so many minutes, take the next step
or end the turn as blocked, which is how the Lead gets the fact. The step keeps the reason
`nothingNew`, and its row reads **Nothing new on the page for 4 minutes**. An act that ends the
same way three times in a row, with nothing new on the page in between, is told not to try again. The lend keeps a hash of what was seen
and tried, never the text. A page with a running clock is always new, so it is not caught.

`browser/act/files.rs` decides which files go. The folders come from the turn's session
(`query_bridge/session_files.rs`): its mounts, its artifacts and the files attached to its
messages. The copy of an attached file that an agent was given stands for the original, also in
a folder that is no mount. A link anywhere below the folder, a file with a second hard link, a hidden file or
folder, a secret name (`browser/act/secret_files.rs`, on top of `is_secret_name`), a text `redact_text` changes, a folder and an
empty file are refused. The file is opened once with no link followed, and the checks and the
read use that handle. The folder itself is held by its identity on disk (`act/folder.rs`) from the
check to the open, so one swapped for a link or another folder in between opens nothing. The limits are 10 MB a file, and 25 MB and 10 files a call.

Many sites upload at the pick, so without the wide yes `attach` always asks, one question with every name, size and
folder, or "you attached". A long name loses its middle, never its ending. The yes covers the
path, size, time and digest of each file, read again at the yes. The folders of the session
are read again then too (`act/grant.rs`), so a project that was removed, moved or added inside one
while the question waited counts. The facts of the question are
those of the file field that takes the files, also when the ref is its label or the zone around
it, so its form is the one that is judged. The bytes travel in pieces of
1 MiB, each its own page call, and are dropped when a check fails in between. The answer
holds the names the field holds after, or says that it was not read.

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
that is not the page it is on. Enter in a
same origin GET form asks when the form's action carries a risky whole word. A
select or a tick with any of those hooks asks even inside a form with a submit
control.

Typing never empties a field by itself. A field that holds text answers with a refusal and
stays as it was, until the agent says `--add` (the caret goes to the end) or `--replace` (all
of it is selected). A rich field that holds a picture, a table, a video or a mention counts as
holding something too (`holdsMore`), and replacing that asks. Rust checks this on the facts
(`holds`, the count of characters) and `act.js` checks it again on the field at the moment it
types (`holds_text`). A text nobody can see (spaces, line ends, zero width characters) is
refused, except with `--replace`: that empties the field and always asks, whatever the form. An
email or number field has no caret to place, so there only `--replace` works.

A value that looks like a secret reaches the agent as `***` with `isValueMasked`. Replacing
such a field asks, and a new text with `***` in it is refused, so the mask never lands on the
real value.

`type` and `choose` read the field back 80 ms after and answer with what it holds, how many
characters, and `isAsTyped`, which is false when the page changed the text. A plain field is
compared letter by letter. In a rich field spaces do not count, since the page lays them out. When the page moved on or drew the field again in between, the act is
still done, nothing was read, and the answer says so in `next`. The list of `controls` cuts a value at 200 characters and says so
(`isValueCut`); `controls --ref <ref>` gives one visible control with all its text, up to 60,000
characters. Past that `isValueCut` stays true, the answer of an act says `isCut`,
and replacing such a text asks. A secret field gives no text and a count of zero.
`popup::tests::native_tests` proves it in real WebKit, on a text area and on a rich field.

Typing into a named field of a form with a submit button acts at once, because nothing is
sent yet. A page can still read each letter as it lands, so without the wide yes length asks too
(`is_long_typing` in `rule.rs`): more than 200 characters in one act, or more than 1,000 in
one lend that nobody was asked about. Only characters the field did not hold count. A yes to that second question starts the count again,
and a yes to any other question leaves it. A single line search box never asks for length
and never counts; a long field that calls itself a search box does. The question names the
count and the field, with the whole text under it (`writingTextOf`).

These ask nothing even without the wide yes (`press_words.rs`), because they send, buy and delete nothing:
a click in a text field that is not secret, a button whose whole name is Preview, Back, Show
all, Show more, Show less, Show details or Expand all, one of up to five words that starts with
Edit or Expand, Cancel in a form or dialog with a text field, and Close in such a dialog. "Show"
alone or with any other word asks, since "Show on website" publishes, and so does Close beside a
comment box, which can close a ticket. A control drawn inside a rich field is judged by what it is. The seen name and the accessible name must both
pass, in Latin letters only, with no digit, no risky word and no word for people or money
(everyone, public, access, billing). A button with `data-method`, `data-confirm` or an `hx-`
method asks whatever its name, and so does a name of 200 characters, the length where it is
cut. Every other button that opens nothing asks.

Under the wide yes (`is_covered` on the lend, `cover.rs`) the rule is turned round: every act on
that origin runs, and only a closed list asks (`cover_words.rs`, six languages). It holds words
that pay or buy, remove, sign in or give access, merge, change who can see something, invite, and
send a message or a mail. The list is read on the seen and the accessible name of a button, slotted
text included, and on both names of the button a label presses. It is read on a link of at most three
words, on a longer one that starts like Sign in with, and on one of up to five words that runs a
script. It is also read on the parts of an address, on the whole text of a picked option, and on the
box around a button that speaks of a removal. A bare Yes, OK, Confirm or Accept, on a button, a
link or a plain box, asks unless a dialog around it says in words we know what it agrees to and that
is not on the list (`consent_words.rs`). Words of consent joined by and, please or all ("Agree and
continue", "Accept all") are one bare yes. "Are you sure?", "Please confirm", "Warning", "Do you want
to continue?" and theirs explain nothing, and neither does a number. Beside a bare "Are you sure?" a
title like "Order 42" is not enough: the box must name an act we know, such as leave, rename or
unsaved changes. Words of no way back (cannot be undone, permanent, irreversible) ask by themselves,
for every button of the dialog but Cancel and Close. A sign of money or access in the text of the
dialog itself (`signs.js`, below) asks too, so Confirm under "Your card will be charged 240 EUR" is
yours, and OK on "Import finished" runs whatever the page around it says. A button with no name asks in a dialog that only
asks for a yes, and is pressed elsewhere. In a dialog that can be read only in part (a frame of another site, more than
4,000 characters, another language) all but Cancel and Close ask. The dialog is read again right
before the press, and new words or another number in it stop the act: a yes to 40 never pays 4000.
Only a clock may run on: seconds, and minutes or 4:59 beside a word such as in or left.
Comment, Post and Reply stay ordinary work, Send reply asks. Enter asks in a longer box with no form
and in a field whose name speaks of a message, since it can send one. Elsewhere an unknown or a
missing name asks nothing. An act on its way stops when the yes gets narrower under it.

Continue, Proceed, Next and theirs, for a click and for Enter, follow the page they stand on
(`going_on.rs`, `reading.js`, `signs.js`). In a dialog that explains nothing they ask like a Yes.
Everywhere they ask when one of these holds, and run with no question otherwise:

- The visible page has a sign of money (an amount with its currency, price, fee, charge, payment,
  invoice, subscription, IBAN and theirs) or of access (access, permission). Card, order, plan,
  account and transfer count only with a companion within four words on the same line: "your card",
  "order no. 1182", "choose an account", and not "move the card to Doing". "Total" counts with an
  amount, or with a bare number that ends its line. `output`, fixed fields and picked options count,
  and what is typed in a field doesn't. Names of links and buttons outside the form or dialog count
  only when they show an amount, or as a part of a sentence. "In order", "floor plan" and a few more
  never count.
- The page tells what will happen to others (`result_words.rs`): "will be deleted", "anyone with the
  link", "400 customers get this by email", "Dana joins the team", "Continue as Dana".
- The form or dialog around them, or the whole page when that says nothing, has a word of the closed
  list or of no way back, or the page asks a bare "Are you sure?".
- The address of the page, its frame, the form or the link is a heavy one: the closed list, and cart,
  payment, billing, subscribe, consent and oauth.
- The only text field is an email, a phone or a username.
- The page can't be read: another language, a frame of another site, an element that hides its words,
  or more than 20,000 characters.

"Next" as a plain link follows the same rule, since a page can listen without showing it. Submit,
Finish, Done and theirs ask beside a sign of money, or beside a frame of another site in their own
form. So does a name of up to five words that commits (`pay_words.rs`: Confirm booking, Reserve now,
Save and continue) when the page shows an amount or such a frame is there. A button whose own name
holds an amount always asks; a plain link, a choice and a long row don't. All of these read the page again right
before the press, and a new sign, another amount or a new word of the closed list stops it. Under
the question one line says why, with a short quote of the page that goes to you and never to the
agent: `This page mentions money: "Total 240 EUR".` An amount inside a picture, and one a style
sheet draws, are not read. The lists are words, so a page can say a heavy thing in words they don't
know: `tests/gate_pages.json` holds the pages of both sides, and the ones known to pass.
What is in none of the six languages asks, whatever the element is, except a plain link and a click in a
text field. The language is the strictest one of the page, the frame and the element, and letters
outside the Latin alphabet count as unread. Emptying a field asks nothing, but
replacing a picture or a masked secret still does. The never list, the sign in page and the
checks before each act hold as they are. Goodboy judges by the name and the form, and a page that lies about
a button can fool it.

No sentence of yours stands for a yes here. An app that reads "save it" out of a message also
reads it out of "I'll save it", so only a card or a question you press allows anything.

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
  scripts, and it stays out of a tab.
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
  `BrowserLentDot.tsx`, `lendWords.ts`, `browserWorkerOf.ts`,
  `browserDelegationOf.ts`, `store/slices/browser-steps/`, `features/auto/browserSteps/`,
  `features/auto/chat/AgentBrowserLine/`, `store/slices/turn/lend/lendGuard.ts`; tests
  `BrowserPane/lend.test.tsx`, `BrowserPane/lendAct.test.tsx`,
  `browser-lend/index.test.ts`, `turn/lend/lendGuard.test.ts`.
- Tests: `doors.test.tsx`, `openWebLink.test.ts`,
  `features/open/openPlaceOf.test.ts`, `features/open/openTarget.test.ts`,
  `webLinkPeekWords.test.ts`, `GenericTerminalPanel/webLinks.test.tsx`,
  `LinksOpenField/index.test.tsx`, `tabForAddress.test.ts`. Scenes:
  `browser-peek`, `settings-links`, each with `-dark`.
