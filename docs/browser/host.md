# Browser host and its walls

> **Read this when** you change what a tab may load, popups, which window owns a
> tab, the command wall, the microphone and camera answer or an engine limit.
> **Not for** typed local files ([local-files.md](local-files.md)) or passkeys
> ([passkeys.md](passkeys.md)).

## The navigation rule

The rule lives in `apps/desktop/src-tauri/src/browser/guard.rs` and runs in
`on_navigation`, in `on_new_window` and before every command that loads an
address.

- A page may load `http`, `https`, `blob:`, `data:` and any `about:` page, so
  heavy web apps can build frames and workers from them. `javascript:`, `file:`
  and every other scheme are refused, and so is a `blob:` made by the app's own
  origin. wry hands `on_navigation` only the address, never whether the frame is
  the top page, so the rule cannot refuse a top-level `data:` jump alone. A
  typed address or a new tab goes through `may_open`, which takes only `http`,
  `https` and `about:blank`.
- An `about:` page takes its creator's origin, so it never makes a tab local. A
  new tab may start on `about:blank`, never on `about:srcdoc`.
- Each refusal logs `[browser] navigation_refused` with a reason code (`scheme`,
  `app_origin`, `blob_app_origin`), the scheme and the host, never the path or
  query.
- The app's own origins are refused even on `http`: `tauri://localhost`,
  `http://tauri.localhost` and `https://tauri.localhost` (Windows), every scheme
  Goodboy or Tauri registers (`tauri`, `ipc`, `asset`, `gbframe`, `gblocal`) and
  its `<scheme>.localhost` form, and the `devUrl` origin in a development build.
- When the `devUrl` host is a loopback name, every loopback host on its port
  counts as that origin: `localhost`, any `*.localhost`, `127.0.0.0/8`, `[::1]`,
  `0.0.0.0` and `[::]`. A release build may open a server on that port, because
  there it is not the app.
- A redirect, a form post, a meta refresh and a `location` change each reach
  `on_navigation` as a new address, so a page that sends itself to a refused
  address stays where it was.
- On macOS a frame's load is checked too. WebView2 reports only the top page, so
  frames are not checked on Windows; the app's policy carries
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

WebKit asks for the view while the opener's script waits, so the host answers on
the main thread, in the same call, and takes no lifecycle lock: a thread that
holds the lock may be waiting for the main thread. The tab enters the registry
in one step that checks the session, the opener and a running data clear. A
worker then takes the lock and closes the popup if a profile switch closed its
opener meanwhile, else it tells the window.

WebKit hands over a configuration made from the opener's. It carries the cookies
and the thread, so the view must be built with it. It also carries the opener's
scripts and message handlers, so the host puts an empty set in its place and the
popup gets its own: each script runs once, and a passkey ask reaches the popup's
tab. The scheme handlers cannot be replaced, so a request from a popup on an app
scheme comes in under the opener's label
([local-files.md](local-files.md#what-a-request-reads)). A popup that slept and
was closed comes back as a plain tab, without its thread.

Windows and Linux open the address in a tab of its own: `window.open` returns
`null` there.

A session holds at most four hidden popups, those still opening included.
Showing or closing a popup (by hand, by the sweep or by the cap) frees its seat.
A popup that does not open sends `browser://popup-refused` with the opener and
the reason code (`not-web-address`, `too-many-popups` or the reason of the
failed open), and the log says the same.

## Tabs and windows

- A tab's webview is a child of the window that asked for it, labelled
  `browse-<id>`, created when the tab opens, never at boot.
- Only the owning window may drive a tab, and a `browse-` webview may drive
  none. Listing a session's tabs reaches only the calling window's tabs.
- A listing reads the address from the live webview, so `history.pushState` and
  fragment moves show.
- A destroyed window's tabs leave the registry with it.

`browser_session_close` closes a session's tabs in every window, not only the
caller's, when the session is archived or deleted
([tab-rows.md](tab-rows.md#closing-on-archive-and-at-boot)). It tries every tab
and answers `{ closed, failed }`; a tab that failed stays listed, so calling
again closes the rest. A tab or popup still opening in any window is refused
with `session-closing` and its webview destroyed, as is a popup whose opener
closed first. After the first pass the host closes tabs that slipped in, and
then the session takes new tabs again.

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
  `refuse_browser_pages`, a `window-commands.json` name outside it, or a handler
  or capability added at run time elsewhere. The `probe` test beside it proves
  the wrapper refuses a `browse-` caller.
- `browser-isolation.test.ts` in `src/__tests__/regressions/` fails on a
  capability that matches a tab label, grants by window or names a remote
  address, a capability in `tauri.conf.json`, or a file the test does not read
  (anything but top level `.json`).

## Microphone and camera

WebKit asks the app when a page wants to capture, and wry says yes for an app
that has no answer. So `lib.rs` sets one answer for every webview,
`browser/media.rs`:

- A tab that asks for the microphone gets WebKit's own question, which names the
  site.
- A tab that asks for the camera is refused on macOS. Goodboy has no camera
  permission there.
- The app's own windows are refused both, a page shown inside one included.

Nothing is ever allowed without a question.

## Known limits

- Tauri 2.12 gives a child webview the same initialization scripts as a window,
  so every page in a tab sees `__TAURI_INTERNALS__` with the invoke key and the
  labels. The command wall is the guarantee, not the missing script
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
- Back, forward and Stop are native on macOS (the WebKit view's own history and
  `stopLoading`), so a page cannot trap them. Tauri 2.12 has no native step, so
  Windows and Linux run `history.back()`, `history.forward()` and
  `window.stop()` in the page, which the page can redefine. Only macOS reports
  `canGoBack` and `canGoForward`.
- The host reports a load's start and finish, never a failure. A failed or
  cancelled load sends no `finished`, so its line ends at the 30 second limit or
  on Stop.
- The start comes when a main-frame page commits, so it already carries the
  address after any redirect. A host that only redirects and never commits a
  page is never reported, so it never reaches the tab's sign-in trail
  ([profiles.md](profiles.md#the-sign-in-trail)). An iframe reports nothing.

## Under the hood

- `browser/host.rs` builds a webview with the rule, the download refusal and the
  tab script; `commands.rs` holds the commands; `registry.rs` the tabs, the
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
- The `platform/` files of the passkeys, `platform/web_popup.rs`,
  `platform/web_history.rs`, `platform/key_monitor.rs` and
  `platform/web_inspect.rs` are the only `unsafe` the host needs, enforced by
  the unsafe ratchet in `proc/signal.rs`.
- `add_child` needs the `unstable` feature of `tauri`, so `Cargo.toml` pins the
  minor (`~2.12`). A Tauri bump is its own pull request, with the native tests
  below run again.
- Tests: `guard::tests` (the rule is pure because no test loads a page headless;
  it also fails on a scheme `lib.rs` registers that the rule misses) and
  `browser::tests` on the mock runtime (it also fails on a window lookup through
  `webview_windows` or `get_webview_window`). The native back step cannot run
  headless: a person tries it before a release.
- `browser/popup/tests/native_tests.rs` drives real WebKit views in a hidden
  window, through `open_tab` and the delegate, with two local sites that play a
  site and its sign-in provider
  (`cargo test --lib popup::tests::native_tests -- --ignored --nocapture`). It
  also lets a Scout read, click and type in a lent tab, retry after a reload and
  meet a closed tab, and hand files to a page that uploads them to another
  origin (`an_upload_ends_in_real_webkit`) and do five usual jobs, counting
  steps and dead ends (`the_usual_jobs_end_in_real_webkit`).
  `an_act_is_judged_by_all_it_touches_in_real_webkit` tries to slip past the
  gate: frames, languages, other sites, late changes. CI skips it: run it after
  a change to popups or to the act path (`browser/act/`, `platform/web_act.rs`),
  or a Tauri bump.
