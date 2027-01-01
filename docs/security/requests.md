# Requests the app makes

> **Read this when** you add or change a request, a timer that reads a host, or
> the download of a picture, a video or a model. **Not for** the words a person
> reads about them ([SECURITY.md](../../SECURITY.md#network-requests)) or what a
> web page does in a tab ([browser-tabs.md](browser-tabs.md)).

The window makes no request by itself: no `fetch` runs in the webview. Each one
is a command in Rust, or a command line tool that Rust starts (`git`, `gh`, a
provider).

## The list of hosts

`apps/desktop/src-tauri/tests/outbound_hosts.allowlist` names every host written
in the Rust source, with its reason, and `outbound_hosts.rs` beside it fails on
a host that is not there. It can't see an address a person gives (a GitLab or
Jira site, a calendar link, a mail server) or what `git`, `gh` and the provider
tools reach. So a new request also needs its line in SECURITY.md → Network
requests, and a reviewer who asks for it.

## Requests nobody pressed

Each has one timer, in one place. Change it there, and change the number in
SECURITY.md.

- **Updates**: `checkForUpdates` when a window opens, then `useUpdaterPolling`
  on focus, when the window becomes visible and every hour. Only those later
  checks wait 30 minutes between each other, per window. The check on open does
  not wait, so a launch followed by a click into the app can send two requests a
  few seconds apart. A development build never checks. `tauri.conf.json` holds
  the public key that verifies an update before it installs, and the address of
  the manifest, `latest.json`, published with each GitHub release.
- **Notes of an update**: `loadChangelogUpcoming` reads them when a check finds
  a version, and `prefetchReleaseImages` the pictures when the download ends.
- **Pull requests**: `useGithubPolling`, with its times in `WATCH.ts`. It polls
  only while the window is visible, and goes back to the slow pace after
  `maxFailedReads` failures.
- **A merge that waits for the host**: `createMergeCheck`.
- **New commits**: `useRepoDivergenceCheck`, through `fetch_base_remote` in
  `worktree/base_divergence.rs`. The choice is the setting `repos.checkMinutes`,
  and 0 is off.
- **Sign-in and limits of the providers**: `startAvailabilityChecks`,
  `useProviderRefreshOnFocus` and `useProviderLimitsProbe`. They start the
  provider's own tool (`claude -p /usage` in `usage_probe.rs`).
- **Titles, branch names, summaries and learned notes**: `runHelperTask`, the
  one door of a small job to a provider.
- **Keys of the tools**: `checkTools`, from the doors of the left rail and from
  Accounts.
- **Calendar links**: `calendar/fetch.rs`. **Mail**: `mail/watch.rs` and
  `useMailMoments`. **Slack**: `slack/reader.rs`. **Fido's watches**:
  `useVoiceWatches`.
- **The transcript models**: `meeting_recorder/download.rs`, from the addresses
  in `transcribe/model-manifest.json`. `local_model/http.rs` follows a redirect
  only to `github.com` and `githubusercontent.com` hosts.

## Pictures and videos from outside

- `remote_image.rs` refuses reserved IPv4 and IPv6 ranges (site-local
  `fec0::/10` included) in the address and in every DNS answer, pins the
  connection to the vetted answer, ignores any proxy and bounds the whole fetch
  with one deadline.
- An image in rendered Markdown loads only after **Load image**. The one
  exception is an image on the host of the tool connected to that same project
  (`useToolImageLoader`): it loads by itself, through that tool's own sign-in.
- The token goes only to that tool's own attachment addresses
  (`github.com/user-attachments/assets/`, `uploads.linear.app`, the bound Jira
  site's attachment path). A redirect to another host carries no token.
- A bare attachment address is first asked for its type with `probe_tool_media`,
  which reads the response headers and never the body.
- A video plays only after **Play**. `fetch_remote_media` in `remote_media.rs`
  goes through the same vetted hop as `load_tool_image`: https only, private and
  reserved addresses refused. It accepts `video/mp4`, `video/webm` and
  `video/quicktime`, checks the type again from the first bytes, refuses a
  declared length over 50 MB before reading the body and stops a body that grows
  past it. The player reads a `blob:` URL that is released when the video leaves
  the page.
- `<img>`, `<video>` and `<details>` tags in a body are read into the app's own
  nodes and never reach the page as HTML.

## What's new

- The notes come from `CHANGELOG.md`, packaged with the app, so every release
  reads offline. Only the publish dates come from `api.github.com`, merged over
  the packaged text. Without a network the dates are missing, with no message.
- A picture of an entry downloads from `raw.githubusercontent.com`, from `main`
  first and from that release's own tag when `main` fails, and is cached under
  `~/.goodboy/cache/changelog/<version>` (`changelog_images.rs`). When it is
  missing or unreadable the block does not appear, with no placeholder and no
  message.
