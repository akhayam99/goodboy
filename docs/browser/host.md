# Browser host and its walls

> **Read this when** you change what a tab may load, popups, tab ownership,
> the command wall, passkeys or an engine limit. **Not for** typed local files
> ([local-files.md](local-files.md)).

## The navigation rule

The rule lives in `apps/desktop/src-tauri/src/browser/guard.rs` and runs in
`on_navigation`, in `on_new_window` and before every command that loads an
address.

- A page may load `http`, `https`, `blob:`, `data:` and any `about:` page, so
  heavy web apps can build frames and workers from them. `javascript:`,
  `file:` and every other scheme are refused, and so is a `blob:` made by the
  app's own origin. wry hands `on_navigation` only the address, never whether
  the frame is the top page, so the rule cannot refuse a top-level `data:`
  jump alone. A typed address or a new tab goes through `may_open`, which
  takes only `http`, `https` and `about:blank`.
- An `about:` page takes its creator's origin, so it never makes a tab local.
  A new tab may start on `about:blank`, never on `about:srcdoc`.
- Each refusal logs `[browser] navigation_refused` with a reason code
  (`scheme`, `app_origin`, `blob_app_origin`), the scheme and the host, never
  the path or query.
- The app's own origins are refused even on `http`: `tauri://localhost`,
  `http://tauri.localhost` and `https://tauri.localhost` (Windows), every
  scheme Goodboy or Tauri registers (`tauri`, `ipc`, `asset`, `gbframe`,
  `gblocal`) and its `<scheme>.localhost` form, and the `devUrl` origin in a
  development build.
- When the `devUrl` host is a loopback name, every loopback host on its port
  counts as that origin: `localhost`, any `*.localhost`, `127.0.0.0/8`,
  `[::1]`, `0.0.0.0` and `[::]`. A release build may open a server on that
  port, because there it is not the app.
- A redirect, a form post, a meta refresh and a `location` change each reach
  `on_navigation` as a new address, so a page that sends itself to a refused
  address stays where it was.
- On macOS a frame's load is checked too. WebView2 reports only the top page,
  so frames are not checked on Windows; the app's policy carries
  `frame-ancestors 'none'`, so no page can frame the app.
- Every download is refused.

### Popups

A popup (`window.open`, a link with a target) never becomes a window. When its
address passes the rule, it opens as a new hidden tab in the opener's session,
window and profile, which hears `browser://tab-opened` with the tab's facts
(`openerId` names the opener). The pane shows it in front
([pane.md](pane.md#a-window-a-page-opens)).

On macOS the popup keeps its thread with the page that opened it, which a sign
in by popup needs to finish:

- `window.open` returns the live window. `window.opener`, `postMessage`,
  `popup.closed` and `noopener` follow the rules of the web, and so does a
  `Cross-Origin-Opener-Policy` that cuts the two pages apart.
- A popup first opened as `about:blank`, or with no address, keeps what the
  opener wrote in it, and a later `location` change on it works.
- `window.close()` closes the tab, and the window hears `browser://tab-ended`
  with the opener's id. Only a tab a page opened can close itself.
- A `window.open` with no click behind it is refused by WebKit and returns
  `null`.

WebKit asks for the view while the opener's script waits, so the host answers
on the main thread, in the same call, and takes no lifecycle lock: a thread
that holds the lock may be waiting for the main thread. The tab enters the
registry in one step that checks the session, the opener and a running data
clear. A worker then takes the lock and closes the popup if a profile switch
closed its opener meanwhile, else it tells the window.

WebKit hands over a configuration made from the opener's. It carries the
cookies and the thread, so the view must be built with it. It also carries the
opener's scripts and message handlers, so the host puts an empty set in its
place and the popup gets its own: each script runs once, and a passkey ask
reaches the popup's tab. The scheme handlers cannot be replaced, so a request
from a popup on an app scheme comes in under the opener's label
([local-files.md](local-files.md#what-a-request-reads)). A popup that slept and
was closed comes back as a plain tab, without its thread.

Windows and Linux open the address in a tab of its own: `window.open` returns
`null` there.

A session holds at most four hidden popups, those still opening included.
Showing or closing a popup (by hand, by the sweep or by the cap) frees its
seat. A popup that does not open sends `browser://popup-refused` with the
opener and the reason code (`not-web-address`, `too-many-popups` or the reason
of the failed open), and the log says the same.

## Tabs and windows

- A tab's webview is a child of the window that asked for it, labelled
  `browse-<id>`, created when the tab opens, never at boot.
- Only the owning window may drive a tab, and a `browse-` webview may drive
  none. Listing a session's tabs reaches only the calling window's tabs.
- A listing reads the address from the live webview, so `history.pushState`
  and fragment moves show.
- A destroyed window's tabs leave the registry with it.

`browser_session_close` closes a session's tabs in every window, not only the
caller's, when the session is archived or deleted
([tab-rows.md](tab-rows.md#closing-on-archive-and-at-boot)). It tries every
tab and answers `{ closed, failed }`; a tab that failed stays listed, so
calling again closes the rest. A tab or popup still opening in any window is
refused with `session-closing` and its webview destroyed, as is a popup whose
opener closed first. After the first pass the host closes tabs that slipped
in, and then the session takes new tabs again.

An open reads the session's generation before it waits for the lock and checks
it again once it holds it, before any other workspace's views are closed.

## Capabilities

`capabilities/default.json` grants by webview label (`webviews`: `main`,
`win-*`), never by window: a grant by window would reach every webview inside
it, a tab included. No capability names a `browse-` label or grants a remote
address.

Capabilities gate plugin commands only. An app command runs for any local page
unless its handler checks, so `lib.rs` wraps `generate_handler!` in
`browser::refuse_browser_pages`, which answers every app command from a
`browse-` webview with `browser-caller` before it runs.

Two tests hold the wall:

- `registers_every_app_command_behind_the_browser_wall` in
  `src-tauri/src/browser/tests.rs` reads the source (the real commands cannot
  build on the mock runtime). It fails on a second `invoke_handler` or
  `generate_handler` in `lib.rs`, a list that is not the whole argument of
  `refuse_browser_pages`, a `window-commands.json` name outside it, or a
  handler or capability added at run time elsewhere. The `probe` test beside
  it proves the wrapper refuses a `browse-` caller.
- `browser-isolation.test.ts` in `src/__tests__/regressions/` fails on a
  capability that matches a tab label, grants by window or names a remote
  address, a capability in `tauri.conf.json`, or a file the test does not read
  (anything but top level `.json`).

## Microphone and camera

WebKit asks the app when a page wants to capture, and wry says yes for an app
that has no answer. So `lib.rs` sets one answer for every webview,
`browser/media.rs`:

- A tab that asks for the microphone gets WebKit's own question, which names
  the site.
- A tab that asks for the camera is refused on macOS. Goodboy has no camera
  permission there.
- The app's own windows are refused both, a page shown inside one included.

Nothing is ever allowed without a question.

## Passkeys

WebKit refuses every passkey request of an app without Apple's managed browser
entitlement (`com.apple.developer.web-browser.public-key-credential`), which
Goodboy does not have. So on macOS Goodboy is the authenticator itself: a
passkey made in a tab is a key in the Secure Enclave of this Mac, and a touch
signs with it. A security key or a phone cannot answer.

1. The tab script ([console.md](console.md#the-page-runtime)) carries a wrap
   that every frame runs. It takes `navigator.credentials.create` and `get`
   when they carry `publicKey`, and leaves every other call to the engine. Odd
   options never make it throw: an ask it cannot send falls back to the
   engine's own call.
2. The wrap posts the options to a native reply handler in the page's own
   world. The handler is added just after the view is made, so the first
   document looks for it every 100 ms for two seconds. A panic while a message
   is read stops in the handler, and a thread the system refuses drops the
   ask: both times the page gets its refusal and WebKit sees nothing.
3. Rust reads the frame and the origin from `WKFrameInfo`, never from the
   message. Only the main frame of an `https` page is answered (loopback too in
   a debug build); an inner frame gets `NotAllowedError`, its abort is dropped,
   so it cannot end the ask of the page around it, and its notice shows once
   per document. The RP ID is the host or a registrable suffix of it, by the
   public suffix list macOS ships. With no list, only the host itself passes.
   The list is a private symbol, so at first use it is asked about `com` and
   `example.com`; any other pair of answers counts as no list.
4. The ceremony builds the client data and the authenticator data in Rust:
   ES256 only, flags UP and UV (AT on create), never BE or BS, counter 0,
   packed self attestation and one fixed AAGUID.
5. The answer goes back through the reply, and the wrap builds a real
   `PublicKeyCredential` from it.

The wrap keeps the shape a page can inspect. It puts `get`, `create` and the
static answers where the engine defines them, with the engine's names and
lengths. The first time it builds a credential it teaches the getters and
methods of the prototypes to answer for its own objects, so a call through
the prototype (`PublicKeyCredential.prototype.toJSON.call(credential)`) works
and any other object still gets the engine's refusal. `getClientCapabilities`
keeps the engine's keys and answers `false` for each, then says what Goodboy
really has: the platform authenticator and `credProps`, only when the Mac can
verify its owner. WebKit's own list claims related origins, PRF, large blob
and the signal methods, none of which Goodboy answers.

One ask runs at a time for the whole app; a second gets `NotAllowedError`, and
one refused because another tab waits shows `passkeyAsk` of kind `elsewhere`, once
per waiting ask and until that ask ends. A
held miss (below) is the one exception: it only waits, so an ask from another
tab ends it and takes its place. A system prompt, an account choice and a
repeated ask never give way. An ask is answered only for the tab on screen, in
the window in front, and not while an agent can use the tab (a lend that is not away and not at a sign in). An abort by the page, a
new document, a hidden or closed tab, a lend and the timeout (30 seconds to 10
minutes, 5 by default) each end the system prompt. A cancelled touch gives the
page its normal `NotAllowedError` and takes the bar away.

A page needs no click to ask, so the host paces it. Every ask that reached a
wait and ended without a credential counts the same, through one function
(`PasskeyDesk::unanswered`): the system prompt, the account choice, the
repeated ask and the held miss, whether the person cancelled or dismissed, the
page aborted, the timeout or the miss wait ended, the tab was hidden, lent, back on its lent site or
reloaded, or the signer failed. A match and a miss leave the same state
behind, so the next ask tells the page nothing.

- For 2 seconds after such an end, an ask from the same site in that tab gets
  `NotAllowedError`. A person who cancelled by mistake and clicks again is past
  that. The first ask refused this way shows a bar after the page has its answer,
  after a match and after a miss alike, so the refusal is never silent. It goes
  by itself after 20 seconds, and it comes once per ended ask
  (`SitePace.is_refusal_told`), so a page cannot keep one up. Its words read what
  the last ask left (`SitePace.missed`), never the credential ids of the new one,
  so a page cannot use the quiet time to try ids.
- After two of them the next ask shows no system prompt and waits for the
  person, for a match and for a miss alike, up to the timeout of the ask. What
  the person sees differs: with a passkey the page can use in Goodboy (one of its
  host or of a parent of it), or for a
  `create`, `passkeyAsk` is `repeated` and the ask goes on with
  `browser_tab_passkey_ask_again`. With none (`holds_one_for`) it is the missing
  bar, because asking again leads nowhere. Dismiss or Skip passkey refuses it
  and counts again.

The count lives in `passkey_desk.rs`, keyed by the tab and the registrable
site of the page (`registrable_of`: one label under the public suffix, or the
host with no list), because what a page says about a click cannot be trusted.
A new document does not touch it, so a page that reloads itself, or hops to
another host of its site, keeps its count. Three things start it again:

- a sign-in or a new passkey on that site;
- a navigation the person made from the app: the address bar, reload, back,
  forward and a local file (`steered_tab` in `commands.rs`). A page cannot
  call those. A link the person clicks inside the page is not one of them,
  because the host cannot tell it from a script;
- five minutes with no counted end on that site in that tab.

An ask that ends after the person navigated, or after its tab closed, counts
for nobody.

A `get` that no stored passkey can answer shows its notice and holds the
answer. An answer at once would let any page of the site try credential ids,
watch which ones wait, and name the visitor's account with no touch; held, a
miss looks to the page like a match that waits for a touch or a choice. The
answer comes when the person dismisses the notice, the page aborts, a new
document loads, another tab asks or a random wait of 20 to 40 seconds ends,
whichever is first.
The wait is short on purpose: an honest site that asked for a passkey Goodboy
does not hold must not hang for the five minute timeout before it offers
another way in.

A page can measure its own window, so the bar must not tell a match from a miss
either. Three rules keep that:

- Every `get` that waits has a bar: a touch, a choice, a repeated ask and a miss.
- The bar goes with the answer, however the ask ended (`run` in
  `passkey_host.rs`).
- Every passkey bar has one height at one width (`BrowserPasskeyBar`). Longer
  content, such as many accounts, scrolls inside it.

A create for a user who already has a passkey on that site stores the new key
first and removes the old one after. `excludeCredentials` that match ask for
the touch and then answer `InvalidStateError`. A conditional `get` stays
quiet until the page aborts it, and `isConditionalMediationAvailable` says no.
`isUserVerifyingPlatformAuthenticatorAvailable` says yes only when the Mac has
the chip and a way to verify its owner.

The tab's facts carry what the person must see, above that tab only
([pane.md](pane.md#show-site-data)):

- `passkeyAsk` of kind `missing`: the site asked for a passkey Goodboy does not
  hold. With `isWaiting` the page still waits, and the one button, Skip passkey,
  gives it its answer now so it can offer another way in. Without it the ask came
  too soon after a miss and has its answer already, so the button is Dismiss
  (`passkeyLineOf`).
- `passkeyAsk` of kind `unsupported`: the same for a `get` that names only
  security keys or phones.
- `passkeyAsk` of kind `touch`: the system prompt is open for the named site.
  Skip passkey ends it.
- `passkeyAsk` of kind `tooSoon`: an ask came within the 2 quiet seconds after one
  that was not a miss.
- `passkeyAsk` of kind `elsewhere`: another tab, in practice in another window,
  waits for a touch or a choice.
- `passkeyAsk` of kind `choose`: more than one account can sign in. The ask
  waits for `browser_tab_passkey_choose` from the owning window. Each account
  carries the time it was made, so two with the same name can be told apart.
- `passkeyAsk` of kind `repeated`: the site asked again after two asks that
  ended with no credential.
- `isPasskeyBlocked`: Goodboy cannot answer here. The request makes a passkey on a
  security key or a phone, it comes from an inner frame, or the Mac has no
  chip that can verify its owner. The page already has its answer, so the bar
  only closes.

Each change of `passkeyAsk` names the page it was made for (the tab's
`navigation` count), so a late thread never draws on the next page.

### The offer after a skipped passkey

When the person presses Skip passkey on a miss at `accounts.google.com`, the desk
owes an offer to the profile of that tab for 10 minutes. A miss the page cancels,
or one that ends alone, owes nothing. The next page load that proves a sign-in puts `passkeyOffer` on the
facts, and the pane shows "Use Touch ID here next time." with Add passkey, which
sends the same tab to `myaccount.google.com/signinoptions/passkeys`. Nothing on
the page is read or pressed.

- The proof is the address of a loaded page (`landing_of`): the root and
  `/security` of `myaccount.google.com`, `/mail/` of `mail.google.com` and
  `/drive/` of `drive.google.com`. Signed out, each of these redirects before it
  loads. Any other address, `calendar.google.com` included, proves nothing.
- A tab a page opened never carries the offer, because it may close. The debt
  belongs to the profile, so the tab that stays shows it when it loads such a
  page. A site that signs in with Google is not one, so nothing shows there.
- A new page load drops the offer. Reaching the page that adds passkeys, or a
  passkey made or used on the site, ends it in every window.
- The pane draws it for the shown tab only, never on a lent tab and never beside
  a passkey bar. Dismiss is remembered for the site
  (`goodboy:browser-passkey-offer:v1`).

No passkey bar offers the user's own browser: a sign-in there never reaches
this tab ([lifecycle.md](lifecycle.md#profiles)).

Dismiss clears them on the host (`browser_tab_passkey_dismiss`) and ends a
waiting choice, a repeated ask and a held miss, as does a new document load;
a refused dismiss keeps the notice and shows the reason.

The passkeys live in one file, `passkeys.json`, in the app's own state folder,
shared by every workspace of this Mac user. It is written whole to a temporary
file with owner only rights and renamed, under a lock on `passkeys.lock`
beside it, so a development build and the installed app, which share the
folder, never lose each other's key. It holds the credential id, the site,
the user handle and name, the date and the key blob, which only this Mac's chip
can use. The name is the site's text, so it is cut to 64 characters and loses
its control and direction characters before it is stored. A file that does not parse reads as empty and is set aside under a
`passkeys.broken-` name at the next write; a file of a newer version is never
written over. `browser_passkey_list` and `browser_passkey_remove` are the only
other doors, both for the app window. No bridge verb and no agent door reaches
a passkey, and a log line never holds a key, an id, a user or page text.

## Known limits

- Tauri 2.12 gives a child webview the same initialization scripts as a
  window, so every page in a tab sees `__TAURI_INTERNALS__` with the invoke key
  and the labels. The command wall is the guarantee, not the missing script
  ([traps](../traps/browser.md#every-tab-gets-the-apps-initialization-scripts)).
- `freezePrototype` in `tauri.conf.json` is off, because Tauri adds it to every
  tab and real sites that assign `toString` or `constructor` on a plain object
  broke under it. The app document freezes itself with
  `public/freeze-prototype.js`, the first script of `index.html`.
- On macOS a tab sends a current Safari user agent (`TAB_USER_AGENT` in
  `browser/host.rs`): the bare WKWebView agent lacks `Version/` and `Safari/`,
  and sites such as Google then serve legacy pages. Windows and Linux keep the
  engine's agent, and Tauri has no setter after build, so there
  `browser_user_agent` refuses with `unsupported-platform`.
- Back, forward and Stop are native on macOS (the WebKit view's own history
  and `stopLoading`), so a page cannot trap them. Tauri 2.12 has no native
  step, so Windows and Linux run `history.back()`, `history.forward()` and
  `window.stop()` in the page, which the page can redefine. Only macOS reports
  `canGoBack` and `canGoForward`.
- The host reports a load's start and finish, never a failure. A failed or
  cancelled load sends no `finished`, so its line ends at the 30 second limit
  or on Stop.
- The start comes when a main-frame page commits, so it already carries the
  address after any redirect. A host that only redirects and never commits a
  page is never reported, so it never reaches the tab's sign-in trail
  ([lifecycle.md](lifecycle.md#the-sign-in-trail)). An iframe reports nothing.

## Under the hood

- `browser/host.rs` builds a webview with the rule, the download refusal and
  the tab script; `commands.rs` holds the commands; `registry.rs` the tabs, the
  popup seats and the pure close picks.
- `browser/popup.rs` holds the seat limit (`MAX_HIDDEN_POPUPS`), the refusal,
  the end of a popup and the plain way (`open_apart`); `popup/threaded.rs` the
  macOS way. `platform/web_popup.rs` puts `GoodboyPopupDelegate` in front of
  wry's UI delegate: it answers the two popup calls and hands every other call
  (camera, microphone, file picker) to wry. Tauri's own `on_new_window` answer
  takes a whole window, never a child view, and wry does not hear
  `window.close()`.
- `browser/load.rs` sends `browser://tab-load` (`started`, `finished`, tab id,
  address) to the owning window only, ends the tab's passkey ask on a start and
  records the page's host on the tab at both (`remember_load`).
- `src-tauri/src/platform/web_history.rs` holds the native back, forward,
  history state and stop.
- Passkeys: `browser/passkey.rs` (handler-to-tab map),
  `src-tauri/src/platform/passkey_handler.rs` (native reply handler) and
  `browser/passkey.js`, which `console::tab_script` appends. `host.rs`
  registers the handler after the view is made and forgets it when the tab
  closes, its open is refused late or its window goes (`forget_window`).
  `passkey_offer.rs` knows the pages of the offer.
  `passkey_host.rs` routes a message, `passkey_desk.rs` holds the one ask
  and the pace of each tab and site,
  `passkey_ceremony.rs` runs create and get over the `Authenticator` and
  `AskHost` traits, `passkey_bytes.rs` builds the bytes, `passkey_rp.rs` the
  RP ID rule, `passkey_store.rs` the file and `passkey_end.rs` the ending.
  `platform/passkey_enclave.rs` makes and uses the key through the Security
  framework and `platform/public_suffix.rs` asks macOS for the suffix list.
- Those `platform/` files, `platform/web_popup.rs`, `platform/web_history.rs`,
  `platform/key_monitor.rs` and `platform/web_inspect.rs` are the only
  `unsafe` the host needs, enforced by the unsafe ratchet in `proc/signal.rs`.
- `add_child` needs the `unstable` feature of `tauri`, so `Cargo.toml` pins the
  minor (`~2.12`). A Tauri bump is its own pull request, with the native tests below
  run again.
- Tests: `guard::tests` (the rule is pure because no test loads a page
  headless; it also fails on a scheme `lib.rs` registers that the rule misses),
  `browser::tests` on the mock runtime (it also fails on a window lookup
  through `webview_windows` or `get_webview_window`), `csp-img-src.test.ts`,
  `passkey::tests`, `passkeyWatchScript.test.ts` and
  `passkeyWrapShape.test.ts`. `passkey_ceremony::tests`
  checks every answer with a verifier written from the spec, over a software
  signer (`SoftAuthenticator`), and `browser::tests::passkey_tests` runs the
  flow on the mock runtime. The passkey scenes start with
  `browser-pane-passkey`. The native back step, the reply handler and the
  touch itself cannot run headless: a person tries them before a release.
- `browser/popup/tests/native_tests.rs` drives real WebKit views in a hidden window,
  through `open_tab` and the delegate, with two local sites that play a site
  and its sign-in provider (`cargo test --lib popup::tests::native_tests -- --ignored
--nocapture`). It also lets a Scout read, click and type in a lent tab, retry after a
  reload and meet a closed tab, and hand files to a page that uploads them to another
  origin (`an_upload_ends_in_real_webkit`) and do five usual jobs, counting steps and dead
  ends (`the_usual_jobs_end_in_real_webkit`). `an_act_is_judged_by_all_it_touches_in_real_webkit`
  tries to slip past the gate: frames, languages, other sites, late changes. CI skips it: run it after a change to popups or to the
  act path (`browser/act/`, `platform/web_act.rs`), or a Tauri bump.
