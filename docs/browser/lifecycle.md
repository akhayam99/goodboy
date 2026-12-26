# Tab lifecycle and profiles

> **Read this when** you change when a tab sleeps or closes, the host lock or
> a workspace's profile. **Not for** the pane's asleep card
> ([pane.md](pane.md#coming-back)).

## States

A tab's facts carry its `state`:

- **live**: shown.
- **asleep**: hidden, webview still alive. Hiding stamps `hiddenSinceMs`.
- **closed**: webview destroyed. The registry keeps the id, last address,
  title and last place, so the tab is still listed.

Hiding frees nothing; only closing frees memory. Two rules close a tab, and
neither ever closes a shown tab or the page behind a shown popup:

- **Ten minutes hidden.** A thread sweeps every 30 seconds and closes each tab
  asleep for 10 minutes or more. Showing and hiding again restarts the clock.
  A tab waits while a popup it opened is still alive.
- **More than four live per window.** Opening, showing or hiding a tab that
  leaves a window with more than four live webviews (live and asleep, popups
  included) closes the tab asleep longest, then the next, until four remain. A
  tab with a live popup goes last.
  Hiding one of five shown tabs therefore closes it at once.

A tab the cap or the sweep closes is marked closed first and destroyed second,
after its live address is stored. If the webview will not close, the tab goes
back to asleep for the next sweep. On macOS a popup counts for the cap when it
is shown. Elsewhere one opened over the cap can close itself; its facts, in the
answer and in `browser://tab-opened`, say `closed`.

Showing a closed tab builds its webview again at the stored address and place,
under the same id and `browse-` label, and the page loads again (scroll and
form state are gone). A closed tab refuses navigate, reload, back and forward
with `tab-closed`. Hiding it answers its facts, placing it stores the place,
and closing it removes it from the registry.

Every change of state sends `browser://tab-state` with the facts to the tab's
own window, whoever asked; a call that changes nothing sends nothing. A title
change or a passkey ask sends the same event.

## The lock

Nothing is created at boot: the sweep thread owns no webview, and the registry
is empty until a window opens a tab.

Every change of state runs under one registry lock, so a show never meets a
sweep half way through destroying the same webview. The lock stays held across
the calls that wait on the main thread (building, showing and closing a
webview, and the event), so a slow build holds up the sweep and other
commands. It is taken before the registry's own lock and no main-thread
callback takes it, so this never deadlocks.

## Profiles

Each workspace has its own browser profile: cookies, local storage and every
other site datum, so a sign-in never crosses workspaces. The profile is also
apart from the user's own browser: nothing is imported from Safari or Chrome, so
a local app the user is signed in to there starts signed out here. The pane says
so (`BrowserSignInNotice`) and offers Open in your browser on a sign-in page
(`isSignInAddress`, never while a passkey line shows) and after a sign-in was refused (`isSignInRefused`): a
document answered 401, or a sign-in address of the same site answered 401 or 403. An app on this Mac shows it only after a refusal: any 401, 403 or
`UNAUTHENTICATED`. Other refused
calls of a public page say nothing. Dismiss holds for the site, all its
subdomains included, in that workspace (`goodboy:browser-sign-in-notice:v1`).

Open in your browser hands over the address alone, never a cookie, so it is
offered only for an address that names a place. It is off while the tab
carries a passkey ask or a blocked one, and on a step of a sign-in:
`outsideAddressOf` reads the parameter names of the query and the fragment for
an OAuth or OpenID request or answer and for SAML. It cannot see a step a site
marks with a token of its own, the result of a form post or a one time link.
`canOpenOutside` in `useBrowserPane` holds the whole rule
(`outsideAddressOf.test.ts`, `passkeys.test.tsx`).

`browser_tab_open`
takes the tab's `workspaceId` and refuses a blank one with
`invalid-workspace`. A popup uses its opener's profile; a closed tab returns in
the profile it left.

The name is the first 16 bytes of a SHA-256 over the workspace id, written as
32 hex digits for a folder. It is stable, never shared, and holds no character
of the id, so no id can reach another path.

| Platform           | The profile                                                                                                                                                    |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| macOS 14 and later | A WebKit data store with that identifier. Goodboy sees no folder.                                                                                              |
| macOS 13 and older | No named stores: Tauri silently uses the app's one store, so every workspace shares it and an open never closes another workspace's views.                     |
| Windows and Linux  | The folder `browser/profiles/<name>` in the app data folder, which gets its own WebView2 environment or WebKit context, so the stores are apart in one window. |

- On macOS 13 and older `browser_profile_isolation` answers `shared`
  (`perWorkspace` elsewhere) so the pane can warn, and `browser_data_clear` with
  scope `everything` refuses with `profile-shared`, because it would wipe every
  workspace.
- On Windows and Linux the folder is made before another workspace's views are
  closed, so a failure leaves the running workspace as it was. Linux needs no
  window of its own for this; its limit that child webviews do not take their
  bounds is about placement ([placement.md](placement.md)). These two
  platforms are written against the Tauri and wry sources and have not been
  run: the first run is the check.

### One profile at a time

Across every window, only one profile runs. Before a webview is built, an open
or a closed tab coming back closes the live and asleep views of every other
profile, under the lifecycle lock. Those tabs stay listed as `closed` with
their id, address and place, each owning window hears `browser://tab-state`,
and they come back lazily through the show path. Cookies stay in the store. If
a view will not close, it is put back, the open fails with `profile-stuck`, and
the views that did close stay closed.

### Not registered

`browser_profile_isolation` lives in `browser/commands.rs` but stays out of
`generate_handler!` and `window-commands.json`: no page calls it. Register it
together with the pane's shared profile warning.

### Clearing browser data

`browser_data_clear` is the one door, the **Clear data of** and **Clear every
site in** rows under **Clear data** in the page menu. It takes `{ tabId, scope, host, extraHosts }`, with `scope` `site`
or `everything`. The settings row only opens the browser.

- It holds a lease on the tab's profile until the tabs are closed. A second
  clear answers `profile-busy`, also on a Mac with one shared store. While it
  runs, opening or showing a closed tab of that profile fails with
  `profile-busy`. The lease ends before the lifecycle lock is released, so a
  show that waited for the close never meets a clear that is over. The line
  under the address leaves when the clear answers, or after 10 s
  (`usePaneError`).
- `site` refuses `not-web-address` for a page that is not http or https, and
  `site-moved` when the live page is on another host by then or when an extra
  host is not in the tab's trail (below). The pane never names a site the
  host did not record. On macOS it fetches every data record of the tab's
  store and removes those whose display name is the site or one of the extra
  hosts: `localhost`, `*.localhost` and an IP match only themselves, any other
  host matches its registrable domain. Ports share one record, so clearing
  `localhost:5005` clears every localhost port.
- `everything` takes no host. On macOS it counts the records of the store,
  then removes every data type modified since the beginning, with no record
  matching, so data WebKit does not list goes too.
- Off macOS both scopes call `clear_all_browsing_data`, the scope is answered
  as `everything` and `removed` is `null`: the platform gives no count.
- The answer is `{ scope, names, removed, reopened, isDevBuild }`. `removed`
  is the number of records. `0` says **Nothing left to clear** and leaves the
  tabs open. Otherwise the tabs of the profile (for `site`, those on the
  site or its trail) close, the ones shown in the acting window are shown
  again from their address, and `reopened` counts the closed ones. A reload
  would leave WebContent running, able to write back what was just removed.
  Tabs of another window reopen when that window shows them.
- `isDevBuild` is `cfg!(debug_assertions)`. A dev build and the installed app
  keep separate stores for the same workspace, so the line under the address
  names the dev build and says it cleared its own store.
- The line under the address (`dataClearedText`) says what went, in the
  workspace's name. `everything` with a count: "Cleared the data of every site
  in Harborline (12). The 2 open tabs reloaded signed out." (the second
  sentence is dropped at 0 and reads "The open tab" at 1). `everything` with
  `removed` null: "Cleared the data of every site in Harborline." One site:
  "Cleared the data of app.harborline.dev in Harborline."; `localhost` reads
  "localhost, every port," since ports share one record. A site clear that
  finds nothing says "Nothing left to clear for <site> in <workspace>." and an
  everything clear "Nothing left to clear in <workspace>." A dev build adds its
  own-store line. The line says "signed out" because a site clear removes all
  the site's data, not only sign-ins.
- A removal that does not answer within 10 s fails with
  `site-data-unavailable`, and no tab is closed.

### The sign-in trail

Each tab keeps the hosts of its main-frame pages, so the clear can reach the
sign-in provider a login went through.

- The host is recorded when a page commits and when it finishes, twenty hosts
  at most, oldest out first, each once. It lives in memory with the tab, keeps
  through sleep and wake (same tab id), is never saved and is not part of the
  tab facts.
- `browser_tab_trail { tabId }` answers the union of the tab's hosts, its
  opener chain and the popups it opened, five levels deep at most. It takes no
  lease. A popup that closes hands its hosts to its opener, and the popups it
  opened move under that opener.
- The trail exists only on macOS with a store per workspace. Elsewhere the
  read answers nothing, and a clear with an extra host is refused.
- The pane reads it after each finished load of the session and keeps only the
  latest answer for the shown tab. While nothing came back the confirm names
  the site alone, and the clear sends no extra host. The page's host and its
  parent domains (`harborline.dev` beside `app.harborline.dev`) are not listed
  as sign-ins, since the site clear removes their records. Every other trail
  host is listed, a subdomain or a sibling too, because it can keep a record of
  its own under a shared suffix.

### Listing the sites that keep data

Only on macOS with a store per workspace: elsewhere both commands refuse,
`unsupported-platform` off macOS and `profile-shared` on a Mac with one shared
store. `browser_profile_isolation` tells the pane which case it is in.

- `browser_site_data_list { tabId }` fetches the data records of the tab's
  store and answers `{ name, kinds, tie }` for each. It keeps cookies, local
  storage, IndexedDB, the disk, memory, fetch and offline caches, and service
  workers; a record with only session storage, a hash salt, media keys or
  recent searches is left out. `tie` is `site` for the record of the tab's live
  host, `signIn` for a record of a trail host, and `null` otherwise, matched by
  `is_site_record`. Tied records come first, then by name. It takes no lease.
- `browser_site_data_clear_records { tabId, names }` removes every record whose
  name matches one of the names, all of its types. It does not check the live
  host, so a site the tab never opened can be cleared. It holds the site clear
  lease on the tab's profile, so a second clear of either kind answers
  `profile-busy`. After the removal it reads the tab's live host and trail
  again: when a cleared name is tied to the tab, the tab reloads from origin.
  The answer is `{ names, wasReloaded }`. An empty name is refused with
  `invalid-address`.

### Reload without cache

`browser_tab_reload_from_origin` calls `reloadFromOrigin` on the WKWebView.
Windows and Linux have no such call in wry, so it is a plain reload there.
⇧-click on Reload and the View menu row Reload Goodboy reach it: `goodboy:reload-app` goes through
`reloadAppOrPage`, which picks the reload surface like ⌘R does and calls its
`reloadFromOrigin`, else reloads Goodboy.

## Under the hood

- `browser/lifecycle.rs` holds the limits (`SLEEP_LIMIT_MS`, `MAX_LIVE_TABS`),
  the sweep, show, hide, place and `browser://tab-state`.
  `browser/profile.rs` holds the profile id, the per-platform store, the
  switch and the clear. `browser/site_data.rs` holds the site match
  (`is_site_record`, and `is_record_of_any` for a list), the site and trail
  checks (`check_site`, `check_trail`), the record list (`listed_records`,
  `kinds_of`, `tie_of`, `touches_tab`) and the clear;
  `platform/web_site_data.rs` the WebKit calls (`read_records`,
  `remove_records`, `remove_everything`). The trail is `hosts` on the
  registry `Tab` (`remember_host`, `trail_of`), fed by `load::remember_load`
  from `report_load`. The menu row is `clearDataRowOf` and its text `dataClearedText`, its
  trail `hooks/useSiteTrail`.
- Tests: `site_data.rs` covers the host match, the list match, the site and
  trail checks, the 10 s wait, the type filter, the ties, the reload rule and the answer
  shape;
  `commands.rs` the order of the data clear (the shared store refusal, the
  site and trail checks, then the lease, the removal, the close and the reopen)
  and the records clear and a list without a lease; `registry.rs` the ring, sleep and wake, the
  popup union, the closed popup and the depth cap; `browser::tests` the lease; `BrowserPane/siteData.test.tsx` the scope pick
  and its sign-in notes, the line with its count, the dev build, **Nothing left to
  clear** on a second clear, a failure, a busy retry, a pending and a late
  trail and a late answer, and the site data panel (the row only with a store
  per workspace on macOS, the row confirm, cancel, a failed clear and a late
  list); `scopedReload.test.tsx` ⌘⇧R and ⇧-click;
  `WorkspaceBrowserDataRow/index.test.tsx` the link to the browser.
- `browser/site_data/tests/native_tests.rs` drives a real WKWebView by hand
  (`cargo test --lib site_data::tests::native_tests -- --ignored --nocapture`): it
  relaunches the test binary so WebKit gets the main thread, serves its own
  127.0.0.1 and ::1 pages, checks that a redirect hop and an iframe stay out of
  the trail, and prints the name and types of every record. CI skips it.
- Tests: the lifecycle and profile tests in `browser::tests` pass the clock
  in. The macOS store and the Windows and Linux folders are not reachable from
  the mock runtime.
