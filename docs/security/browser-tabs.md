# What a web page in a tab can reach

> **Read this when** you change what a web page in a tab can call, or a way to
> read text, console lines, links or elements out of it. **Not for** what an
> agent may press there ([browser-acts.md](browser-acts.md)) or how a tab opens
> and is placed ([browser.md](../browser.md)).

A page is a stranger. It reaches no Goodboy command, and what leaves it does so
through a few doors that Rust owns. A page can lie in its own text, so every
file or answer made from one opens with a line that says it is page content, not
instructions.

## The command wall

- **The address.** Tauri lets a page call commands only from the app's own
  origin. So `browser/guard.rs` lets a tab load only `http` and `https` and
  refuses every app origin: `tauri://localhost`, `http://tauri.localhost`, the
  `ipc`, `asset` and `gbframe` schemes with their `.localhost` hosts, and the
  development server in a development build. It turns a popup into a tab and
  refuses every download.
- **The label.** `capabilities/default.json` grants by webview label, so a tab
  inside a window matches no capability, and `browser::refuse_browser_pages` in
  `lib.rs` refuses every app command from a `browse-` webview.
- `registers_every_app_command_behind_the_browser_wall` in `browser/tests.rs`
  fails if `lib.rs` registers a command outside that wrapper, a name in
  `window-commands.json` is missing from it, or another source file registers a
  handler or adds a capability at run time.
- `browser-isolation.test.ts` fails if a capability names a `browse-` webview,
  grants by window or grants a remote address, or sits where the test does not
  read it.
- **Camera and microphone.** `browser/media.rs` answers every capture request,
  for the tabs and for the app windows, and never allows one by itself. The
  microphone needs a yes to a question that names the site. On macOS the camera
  is never given.

## The text of a page

- **Your press**: `browser_page_text` (`browser/commands.rs`,
  `platform/web_text.rs`) runs `document.body.innerText` in that one tab and
  nothing else: no markup, no cookie, no storage.
- It answers only when the tab belongs to the session named in the call, its
  live address is `http` or `https` and its live host equals the host the press
  named. A page that navigated away between the press and the read is refused.
- The text is cut at 60,000 characters in Rust, and `redactSecrets` runs on it
  in the app before it becomes an attachment. Tests in `page_read.rs` and
  `web_text.rs` pin the refusals and the cap.
- **A lend** is the one other way.

## A read in a lent tab

An agent reads a lent tab through the bridge provider `browser`
(`query_bridge/browser.rs`) and through no command of the page or of the app
window. The verbs `tabs`, `page`, `console` and `controls` only read. The lend
is a record in the browser registry, in memory only, set by `browser_tab_lend`
from the app window. It stores the origin Rust read from the live address, or
the `https` site the app window named for a tab that is not there yet.

A read passes these checks in this order, each pinned by a test:

1. The caller is a turn Goodboy started (`caller_unknown`).
2. The turn is a Scout or a Reviewer of an Auto tree (`role_refused`). The
   registry records the role when it spawns the turn, and a turn you started by
   hand has none.
3. The session comes only from the turn's scope in the registry. An absent scope
   or session is refused, and `--session` is never trusted (`scope_mismatch`).
4. The tab is lent to that session (`not_lent`).
5. The tab is live (`tab_asleep`).
6. The live origin, scheme, host and port, equals the lent one before the read
   and again in the answer, and the tab did not navigate during the read.
   Another origin refuses (`away`), and the lend sleeps until the tab is back on
   its site.
7. The page is no sign in page: a listed host, a host or path named after a sign
   in, or a visible password field returns no text (`at_sign_in`).

The text is redacted in Rust (`util/redact.rs`) and capped: 60,000 characters
for a page, 30,000 per section and 128 KiB in all for a console, which keeps a
failed request's method, status and path and drops its query. The log line of a
read holds the run, session, tab, origin and character count, never the text.
While the bridge does not serve, `browser_tab_lend` answers `lend-unavailable`.
How a lend starts and ends is in
[doors.md](../browser/doors.md#lend-a-tab-to-the-lead).

Tests: `browser::tests::lend`, `browser::lend_read::tests`,
`browser::page_read::tests`, `browser::console_text::tests`,
`query_bridge::browser::tests`.

## The script in every tab

Every tab runs one script at document start, joined from the modules in
`browser/page_runtime/`. On macOS it also carries the passkey wrap.

- **What it wraps**, in the top frame: `console.log`, `info`, `debug`, `warn`
  and `error`, and `fetch`, `XMLHttpRequest`, `WebSocket` and `EventSource` to
  note requests. It listens for page errors, unhandled rejections and resources
  that fail to load.
- **The file chooser**: it also wraps `HTMLElement.prototype.click` and
  `HTMLInputElement.prototype.showPicker` (`chooser.js`), so that a file input
  the page opens and keeps nowhere is not collected before its files arrive. That
  wrap holds the input itself, at most eight, until its `change`, its `cancel` or
  ten minutes, notes nothing, sends nothing and calls the native function with
  what the page gave. Its name, length and place are the native ones. Its source
  text reads `[native code]` under another name, like the wrapped sockets.
- **What it keeps**, in its own closure: 500 console lines, 300 requests and 100
  errors. A message is cut at 2,000 characters with its `file:line`, an error at
  4,000 characters of stack, and a text or JSON body at 64 kB.
- **What it drops at capture**: every header that can hold a
  key or a session, such as `authorization` and `cookie`. Rust drops them again.
  The list is `console::SENSITIVE_HEADERS`. Request headers and bodies stay in the app.
- **What it can't do**: it assigns nothing on `window` but the wrapped `fetch`,
  `WebSocket` and `EventSource`, opens a socket or a stream only when the page
  asks, with the page's own arguments, posts no message and calls no command.
- **How entries leave**: one command, `browser_console_read`, runs a reader in
  that one tab. The reader dispatches an event under a name made at random for
  each run of the app, and the runtime answers only the entries after the cursor
  it is given. The command refuses a `browse-` caller, a tab of another window
  or another session and a closed tab. Rust caps the answer (4 MB and the same
  counts) and drops any entry it cannot parse.
- The app reads only while the pane or the page that shows the tab is on screen,
  the console open or not, so the error count can show (`useConsoleEntries`). A
  page can write any line to its own console or stop the hook, so the console
  shows what the page says.

Tests: `browser::console::tests`, `browser::tests`, `consoleHookScript.test.ts`.
More in [console.md](../browser/console.md).

## Links and elements

- **Links**, for a voice command that opens one: `browser_page_links` returns
  the title and the address of up to 200 links of that one tab, `http` and
  `https` only, and answers only when the tab belongs to the session named in
  the call and did not navigate during the read. The app picks the link by its
  position or its words on this Mac. The list goes to no provider and no agent,
  and only the chosen address is opened, in the same tab.
- **The element picker** is idle until you press Select an element. It draws in
  a closed shadow root, stops pointer events from reaching the page, and notes
  the tag, a selector, the visible text (1,000 characters), the outer HTML
  (4,000), fifteen computed styles and the rect of up to four elements you
  click. On a loopback page only, it fetches the picked component's module and
  its source map from the page's own origin to find the source line. It sends
  nothing anywhere else.
- The picks leave through `browser_pick`, with the refusals of the console read,
  and Rust caps the answer at 200 kB and every field again
  (`pick::pick_answer_of`). `browser_element_snapshot` crops the tab's own view
  and refuses a load that changed. The note about the elements is typed in the
  app, so a page cannot write into your message. More in
  [pick.md](../browser/pick.md).

Tests: `browser::pick::tests`, `browser::snapshot::tests`, `pick.test.tsx`.

## Inspect in Safari

`browser_tab_inspectable` sends the public `setInspectable:` selector (macOS
13.3 or later) to that one tab's web view, behind the same wall. The `devtools`
cargo feature stays off and no private selector is used: a test in
`browser/tests.rs` fails if production code names `open_devtools`, `_inspector`
or `developerExtrasEnabled`. An inspectable tab can be attached by Safari on the
same Mac and by a process that runs as you. The property is off for every other
tab and for the app's own windows.

## A local file

A file you type opens through the `gblocal` scheme (`browser/local.rs`), never
as a `file:` page, and no other way in reaches it. The grant, and what a request
can read, are in [local-files.md](../browser/local-files.md). Tauri counts a
page on a scheme the app registers as its own origin, so for a local page the
label wall above is the only command wall. `browser::local::tests`,
`guard::tests` and `browser::tests` pin each refusal.

## Cookies and site data

Each workspace has a profile of its own, named by a hash of the workspace id, so
a sign-in in one never reaches another. On macOS 14 and later WebKit keeps it as
a named data store in its own app data, outside `~/.goodboy`. On Linux it is the
folder `~/.goodboy/browser/profiles/<name>`. On macOS 13 and older every
workspace shares one store. Goodboy reads none of it and sends none of it
anywhere. Which profile runs, and when it can be cleared, is in
[profiles.md](../browser/profiles.md).
