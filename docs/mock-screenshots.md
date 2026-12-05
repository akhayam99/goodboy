# Mock screenshots

> **Read this when** you need a real-app screenshot with fake, advanced,
> non-empty state (for a social post, a README image, a deck), or you add a
> mock scene. Scenes serve screenshots and tests: the a11y suite mounts and
> scans every scene, and a scene with clickable writes is clicked by its twin
> test. **Not for** proving behavior, which lives in harness tests (see
> `docs/testing.md`).

Every published screenshot follows one rule: real components, fake data, never
an empty state, never real client or project names. Getting there the slow way
takes an afternoon. This page is the fast way, written down once, in full.

## Do not run the Tauri desktop app

Your first instinct is to launch the real `.app` and drive it. Don't. Two
problems add up. First, a second instance fights the production build over
window focus and the same bundle identifier. Second, a Tauri dev build's
WKWebView can keep showing old content, even after `curl` confirms, byte for
byte, that the served source is correct. Nobody found out why. Every
diagnostic was tried, then the hunt was dropped. No root cause was found, and
the fix was to stop using the desktop shell entirely.

Run `VITE_PORT=5230 pnpm dev` in `apps/desktop` and open
`http://localhost:5230` in an ordinary browser. Every screenshot script on this
page expects that one port. Without `VITE_PORT` Vite uses 1421, the port of
`tauri.conf.json`'s `devUrl`, which no script here reads. The app's own code only needs the Tauri runtime when a
component calls `invoke()` directly. The mock scenes below never do, so this
works as is. The browser's own devtools (console, network, DOM) also let you
see things the Tauri webview hides.

## Turn on mock mode

- Set `VITE_GOODBOY_MOCK=1` in the shell that starts `pnpm dev`, or put it in
  the gitignored `apps/desktop/.env.local`. Vite reads either form before the
  app starts.
- `apps/desktop/src/shared/lib/mockMode.ts` exports `MOCK_ENABLED =
import.meta.env.VITE_GOODBOY_MOCK === '1' && import.meta.env.MODE !== 'test'`.
  The test-mode half is not optional. Vitest reads the same `.env.local`.
  Without that half, every suite that renders `App` gets a mock scene instead.
  It then fails in a way that looks like a regression in the feature under
  test.
- `main.tsx` checks it once, outside any component, when it decides what to
  render at the root: `MOCK_ENABLED ? <MockEntry /> : <App />`. `MockEntry`
  (`MockScene/MockEntry.tsx`) loads through `lazy()` behind a `Suspense` and
  lazy-loads either the phone page or `MockScene`, so the scenes and their seed
  data are a separate chunk that a production build never fetches. `App.tsx`
  itself has no mock branch, so a hot-reload never has to reconcile a
  different hook count between the two.
- Before it renders, `main.tsx` takes `mockRuntime()` from the scene chunk (`installMockRuntime.ts`) and hands the in-memory chat and ask backends and the mock fixtures to `installBackends` (`app/installBackends.ts`), which registers them (`registerChatBackend`, `registerAskBackend`, `registerMockFixtures`). Production code starts on the Tauri backends and reads no fixture; no in-memory backend, seed or fixture is in the main bundle.
- `MockScene` (`apps/desktop/src/app/components/MockScene/`) reads a
  `?scene=` query param and renders one of several scene components, one per
  screenshot. To add a scene, follow [recipes/mock-scene.md](recipes/mock-scene.md).

## Static demo build

`pnpm --dir apps/desktop build:demo` typechecks and builds a production mock
site into the gitignored `apps/desktop/dist-demo/`. The script in
`apps/desktop/package.json` enables `VITE_GOODBOY_MOCK=1`, uses mode `demo`
and sets a relative asset base, so the same output serves the root of
`demo.goodboy-ai.dev` and `vite preview` without the Tauri runtime. It uses the existing mock entry in `apps/desktop/src/main.tsx`.
In mode `demo` only, `apps/desktop/vite/demoChunks.ts` merges every module the
entry loads into one boot chunk and the small modules that lazy chunks share
into one `shared` chunk, so a visitor far from the edge waits for a dozen
requests instead of a few hundred. The desktop build keeps the default split.
`apps/desktop/src/shared/lib/scrollerStyle.ts` returns the browser scrollbar
default before scene IPC is installed, so the root provider does not call
native IPC during that first mount.
Do not include private values in `VITE_*` or `TAURI_ENV_*` variables: the
`envPrefix` in `apps/desktop/vite.config.ts` exposes those prefixes to the client.

Mode `demo` also changes the scene a bare URL opens: `MockScene/index.tsx`
falls back to `demo` (the playground) in that mode and to `workspace` in mock
dev. Preview with `pnpm --dir apps/desktop exec vite preview --outDir dist-demo --port 5194 --strictPort`
and open `http://localhost:5194/` for the playground, or
`http://localhost:5194/?scene=chat-shell` for a single frame.

A phone never gets the playground. When the pointer is coarse and nothing
hovers (`(hover: none) and (pointer: coarse)`, never a width), `MockEntry`
lazy-loads `MockScene/demo/phone/DemoPhone` instead of `MockScene`, so no
scene chunk and no iframe loads. The page says what Goodboy is, stars the
repository and hands the canonical demo link (with a valid chapter hash) to
the Web Share API, or copies it and confirms only once the clipboard
resolves. A cancelled share changes nothing; a failed copy shows the link in a
read-only field to select by hand and turns the button into Try again. A tablet with a trackpad reports a fine pointer and gets the
playground. `shouldOpenDemoPhone.ts` owns the rule and `DemoPhone.test.tsx`
pins it.

Keep source maps off for public output. The eager registry in `MockScene/registry/index.ts` bundles
every scene fixture, not only the playground's, so every fixture is public:
paths are `~/code/<mock company>/<repo>` (never `/Users/` or `/home/`), email
addresses sit on a mock company or reserved domain, and nothing is shaped like
a provider or GitHub token. `__tests__/regressions/scene-fixtures-are-public-safe.test.ts`
fails CI on any of the three under `MockScene/`.

### Published demo

The demo lives at `demo.goodboy-ai.dev`, a Vercel project of its own next to
the website's. `apps/desktop/vercel.json` holds the build: no framework,
`pnpm install --frozen-lockfile --ignore-scripts` (the root `prepare` runs
`lefthook install`, which fails without a `.git` folder, and the demo needs no
other install script), `pnpm build:demo`, output `dist-demo`, clean URLs, a
year of `immutable` cache on the hashed `/assets/`, revalidation on every
other path, and headers that allow framing by the same origin only (the
playground iframes its own beats). The file sits outside `dist/` and
`src-tauri/`, so the Tauri build never reads it. The demo bundle carries no telemetry and no cookie. Its one
network call is Vercel Web Analytics, cookieless, added by the `demoPlugins` Vite plugin in
`apps/desktop/vite/demoHtml.ts`: it runs only for `--mode demo` and only in a build, and adds
`<script defer src="/_vercel/insights/script.js">` and an early theme script to `dist-demo/index.html`,
plus a static "Loading the Goodboy demo" line under the boot tile, which leaves
with `#boot-shell` when the app mounts.
The Tauri build, `pnpm dev` and the app's own `index.html` never carry either, and
`apps/desktop/vite/demoHtml.test.ts` pins that.

The website links it as Live demo from `SITE.demo` in `website/src/lib/site.ts`:
the yellow pill in the nav actions (a sheet link on narrow screens), the
hero's text link and the install section on desktop, and the footer.

Production deploys only on a release commit, so the demo always matches the
version on the download page. Vercel creates no deployment on a push
(`git.deploymentEnabled` is false in `apps/desktop/vercel.json`): the `vercel`
workflow (`.github/workflows/vercel.yml`) runs
`scripts/demo-ignore-build.mjs` and deploys with the Vercel CLI only when it
says so. On `VERCEL_ENV=production` it builds only when a
release subject (`chore(repo): release X.Y.Z`, with or without ` (#N)`) landed
since the last ready production deploy, which the workflow reads from Vercel,
or, when that commit is unknown, when the first line of
`VERCEL_GIT_COMMIT_MESSAGE` is one. It skips every other push to `main`. A preview of another branch builds only when the branch
changes what the demo shows: `apps/desktop/src`, `index.html`, `public`, `vite`,
the Vite and TypeScript config, `package.json` and `vercel.json` of
`apps/desktop`, `packages/*/src`, `packages/*/package.json`,
`tsconfig.base.json` or `pnpm-lock.yaml`. A pull request diffs against its merge base with `origin/main`. In a shallow
clone `scripts/lib/changedSinceBaseOf.mjs`
fetches `main` and deepens the clone, up to five times by 1000 commits, until
the merge base appears, through
`origin` or the GitHub repository Vercel names. When it still finds no base, or
git fails, the preview builds. A new demo input outside these paths joins
`DEMO_PATHS` in the script, or its change never reaches a preview.
`scripts/demo-ignore-build.test.mjs` and
`scripts/lib/changedSinceBaseOf.test.mjs` pin every answer.

The owner sets these by hand in the Vercel project, since `vercel.json` cannot:

- Git repository `akhayam99/goodboy`, Root Directory `apps/desktop`, "Include
  files outside the root directory in the Build Step" on (the default), so the
  install reaches the workspace root and `scripts/`.
- Production Branch `main`, Node.js version 22.x or later.
- Environment variable `ENABLE_EXPERIMENTAL_COREPACK=1`, so the build uses the
  `packageManager` pin in the root `package.json`.
- Domain `demo.goodboy-ai.dev`, with the DNS record Vercel asks for.
- Web Analytics on for this project, which serves `/_vercel/insights/script.js`,
  and Speed Insights off. Leave every other environment variable empty:
  anything named `VITE_*` would ship in the bundle.

## Reuse the real components, never rebuild the UI

Every scene should render the real production component the feature uses, fed
with fake props or fake store state. A hand-built copy drifts away from the
real app as soon as either one changes, and it shows.

There are two cases, and each needs a different approach:

**The component is pure props.** `RoleHowItRuns` works
this way. Read the component's prop type and build fake data that matches it.
Use real branded id casts (e.g. `'x' as Agent['id']`) and real enum values.
Pass it straight in. No store involved.

**The component reads the zustand store.** `SessionOverviewPane`,
`OrchestratedRunPage`, `DefaultsPanel` and `StageBoard` work
this way. `useAppStore` is a bare `create()` store: no `persist` middleware,
and no Tauri side effect on `setState`. So it is safe to fill it directly:

```tsx
useEffect(() => {
  useAppStore.setState({
    workspaces: [FAKE_WORKSPACE],
    sessions: [FAKE_SESSION],
    sessionGithub: { [FAKE_SESSION.id]: { pr: FAKE_PR, ... } },
    // every store key the component (and the hooks it calls) reads
    loadAgentTranscript: async () => undefined, // action functions can be stubbed too
  });
}, []);
```

The hard part is knowing which keys to fill. Read the component's hook calls
(`useAppStore((s) => s.foo[id])`), then every hook those call in turn, not
only the top-level props. If a hook one level down needs a key you didn't
fill, nothing crashes. It quietly renders empty, and that looks like a bug in
the component instead of a gap in the mock.

## Gotchas hit while building the scenes

- **Every "role" badge goes through `classifyAgent`.** The
  `agentKindOverride` entry for the agent id wins, then `agent.kind`, then the
  agent name. Setting `kind: 'implementer'` on the agent is enough.
  Components that take `agentKindOverride` as a prop (`RunTree`)
  read the prop instead of the store, so an override set only in the store
  does not reach them.
- **Provider/model routing badges** fall back to `run.modelOverride` /
  `run.providerOverride` on the `Agent` object when the
  `agentModelOverride`/`agentProviderOverride` prop maps are empty. Use real
  ids from `packages/core/src/providers/*/catalog.ts` (e.g. cursor's
  `composer-2.5-fast`, codex's `gpt-6-astra` or `gpt-5.6-sol`), not made-up
  strings. `RoutingLabel` and the model picker look up their labels in that
  catalog.
- **Fan-out / sub-agents** in the workflow detail come from
  `sessionPhaseRuns`: an agent with `parentAgentId` set is a child of that
  step. `RunTree` numbers it (`2.1`, `2.2`) and draws it on its own lane one
  column right. You don't compute or render that yourself.
- **Mounting anything that calls `useToast` on its own throws `useToast must
be used inside ToastProvider`.** `main.tsx` renders `MockScene` in place of
  `App` under the `MOCK_ENABLED` gate, so a scene never inherits `App`'s
  `ToastProvider`. A scene that renders such a component wraps itself in
  `ToastProvider`.
- **`AppShell` already has a `leftRail` slot.** You need no layout code to
  add the places rail to a scene. Pass the component into that prop.
- **A fixed timestamp drifts every day.** The UI measures elapsed and relative
  times against the real clock, so a literal `'2026-08-25T17:57:00.000Z'`
  reads as a step running for days. Wrap every seeded instant in
  `sceneClock` (`apps/desktop/src/app/components/MockScene/sceneClock.ts`):
  `clock.iso({ at })` and
  `clock.ms({ at })` shift it so the anchor lands on the moment the scene
  loaded, and the gaps between events stay exact. Files that share seed data
  use the same anchor. The anchor must be at or after the latest instant its
  clock shifts, including instants computed from a seeded one, or events land
  in the future. A grep for ISO literals misses dates assembled at runtime, so
  also search the scene for template literals such as
  `${DAY_TWO}T10:05:00.000Z`, date-only constants such as `'2026-09-17'`,
  `Date.UTC`, `new Date(` with numbers, and arithmetic that adds minutes to a
  seeded NOW. A scene built on `Date.now()` needs no clock.

- **A studio can reach `invoke()` through a hook you never render.** The rule
  above says the render must never depend on the Tauri runtime, and
  `ImpactStudio` keeps it. Its `useImpactMetrics` queries the database
  directly, fails, and catches its own error. The provider scope the scene
  opens on renders nothing from it. Filling the store cannot reach that hook,
  because it does not go through a store action. When a scene mounts a studio,
  open it on the scope whose panels read from the store. Check the console
  before you trust a screenshot that looks full. `?scene=impact-deleted` fills
  every panel instead: it answers the Impact queries through `mockIPC`
  (`impactDeletedSeed.ts` matches each SELECT by its text) and seeds the
  deleted sessions into `dormantSpend`. Capture it without `&brand=1`: the brand
  chrome pins the Home Spend card to a fixed figure that ignores deleted sessions.

## Capture the actual image, not a browser-pane screenshot

The screenshot tool of an interactive browser pane adds its own chrome (a tab
badge, capture-indicator artifacts), and it caps the image at a smaller size.
For the file that gets committed and posted, run headless Chrome from the
shell against the same localhost URL:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
  --force-device-scale-factor=2 --window-size=1440,900 --virtual-time-budget=4000 \
  --screenshot=out.png "http://localhost:5230/?scene=board-shell"
```

`--window-size=1440,900` matches the Tauri window's fixed default size in
`tauri.conf.json`, so the crop matches what the real app looks like.
`--force-device-scale-factor=2` gives a retina image. `--virtual-time-budget`
gives the mock scene's `useEffect` time to fill the store, and React time to
render, before the snapshot is taken.

A wireframe or a report renders in a sandboxed frame, which Chrome runs in its
own process. That process ignores a device scale factor set over the DevTools
protocol, so the frame comes out soft while the rest of the picture is sharp.
Add `--disable-site-isolation-trials` when you capture through CDP.

A layout change is also captured at `--window-size=1100,800`, close to the
window's minimum width, where a second rail or a fixed-width control is the
first thing to clip. Capture both themes at both widths: `&theme=light` after
the scene key renders the light theme. `&storage=reclaimable` on `board-shell`
seeds the Settings storage folders, so Settings > Storage shows what can go.

## Data hygiene

Fake workspace names, session goals and usernames must be generic but
believable. They must never be a real client, project or person. Seeds use one
fixed vocabulary: workspaces Harborline, Northwind, Acme, Cascade and
Cascadia; repos ledger-core, notify-relay, payments-api, billing-api,
web-console, storefront-web, core-api and reporting-analytics; people named by role (platform lead, finance lead, reviewer),
never by a personal name. Include at least one "hard" task among the fake ones
(a rate-limiting bug, a rounding bug), not only trivial ones. If every task
looks easy, the product looks like it's only for easy tasks.

## What already exists

`apps/desktop/src/app/components/MockScene/` holds one scene component per
screenshot. Each one is registered by its id through the `scenes/u*/`, `scenes/surfaces/*/` and `scenes/hero/` globs ([recipes/mock-scene.md](recipes/mock-scene.md)) and filled
from `apps/desktop/src/app/components/MockScene/mockFixtureData.ts` plus its own seed module. Read
`scenes.txt` before you build anything. The surface you need is often already there,
and the keys are the `?scene=` values. The scenes cost nothing at runtime when
`VITE_GOODBOY_MOCK` is unset.

README images always show the app around the feature. Two frames wrap them:

- `ShellFrame` in `scenes/shellChrome.tsx` (top bar, sessions sidebar, crumb
  bar, footer) is for anything inside a session. Fill it with `seedShellChrome`.
- `StudioFrame` in `scenes/StudioFrame.tsx` (top bar and footer) is for studios
  such as Settings, Impact and Tasks. Fill it with `seedStudioChrome`.

Every frame (these two, `audit/WorkspaceFrame` and the board shell) takes its
column actions, studio and overlay layers from `scenes/useSceneShell`, which
runs the app's own `useAppOverlays`: Board, Tasks, Chat, Workflows and Settings
in the column work as in the app, Settings opens as a page beside the column and
**Back to app** returns. A scene that installs its own IPC answers goes through
`scenes/mockSceneIpc.ts`, which answers editor and browser detection, `db_select`,
the workflow and budget rule lists and the unread list with an empty list, and
`db_execute` with no rows touched, when the scene has nothing, so Settings and
the Branch page open there too. A bare `mockIPC` answers `undefined` and the
real code crashes on it in a browser, never in a unit test that mocks `invoke`. The `shell`
scene mounts the real `SessionWorkspace` (session head and crumbs, **Ask**, page rows that
move), and a scene that opens a session seeds its agents and plans so the
overview never stays on its loading skeleton.

A scene whose flow writes can be clicked through, not only looked at.
`scenes/sceneDatabase.ts` (`installSceneDatabase`) keeps the settings rows in
memory and answers the live session ids, so **Pin session** and **Unpin
session** run the real `changeSessionPins` and the Pinned group follows (the
sidebar scenes seed the pin row too, so a new pin never wipes the seeded ones),
and a held run's approval writes its rows. `scenes/scenePlanEngine.ts`
(`installScenePlanEngine`) answers the plan flows at the store: an added
comment is a draft, **Send to planner** marks it sent, runs the planner as a
running turn for 1.4s and lands v3 with the comments addressed (or answers
without a change for the reply-only scene), **Save** writes the new text as the
next version unless the scene is the conflict one, and the next step starts at
once. Approving a plan is the real `approveWorkflowRunPlan`. The plan drawer
scenes and the plan scenes of the run page install both. `plan-drawer-follow`
opens the drawer over the Overview, so **Approve** raises the "Plan approved"
toast with **Follow the run**; over the run page the toast has no action,
because the page is already there. `plan-drawer-approved` is the orchestrated
case: the run has no next step yet, `?approve=1` presses **Approve** on its own,
and reopening the plan through **Review plan** shows **Approved** with no
primary.

Scenes that set a state through query params (`&mode=`, `&v=`, `&open=`,
`&view=`) live in `scenes/audit/`, one file per scene, and share the frame,
settings and workspace seeds there. They are registered in `MOCK_SCENES` like
every other scene. A scene opens a studio through the same entrance the app
uses (a store opener or a click on the real control), never by mounting the
studio itself.

The setup and Workspaces scenes live in `scenes/onboarding/` and sit in one
`ONBOARDING_SCENES` block of `registry/base.ts`, each state once per theme:
`onboarding-step-<state>-<theme>` for the wizard steps (welcome, four agents
states, three tools states, two first session states),
`onboarding-new-workspace-<state>-<theme>` for the one form,
`onboarding-home-<state>-<theme>` (list, new, empty),
and `onboarding-brand-tile-<theme>`. The step
scenes share `wizardSceneSeed.ts` (Acme web, the plain Acme docs, four agent
CLIs) and settle all motion, because a headless capture does not advance CSS
motion. Two take params instead, for the guide figures, whose shots switch
theme with `&theme=`: `onboarding` opens the real setup wizard through its open
event, with `&step=` a step id (`welcome`, `agents`, `workspace`, `tools`,
`first-session`), `&agents=` an agents state (`ready`, `signin`, `none`,
`error`) and `&ws=` a workspace state (`none`, `repo` for Acme web, `folder` for
Acme docs; `none` up to Workspace, `repo` after it), and
`onboarding-home&state=` shows Workspaces in `list`, `new` or `empty`.

`demo` is the playground, a guided path and not a catalog. Its unit is the
step: one action the visitor does in the app. A group (`demoChapters.ts`, names
and one line in `demoGroups.ts`, which the phone page reads too) is an ordered
list of steps and a list of frames. A step is a hint (`hints/demoHintTypes.ts`):
`label` for the rail, `copy` for the coach mark, `instruction` for the header,
`result` for the line that follows the action, `beat` for the frame it lives in,
an anchor, and two checks. A frame (`DemoBeat`) is another scene loaded in an
iframe of the same server (`?scene=<id>&<params>&theme=<dark|light>`), so every
frame gets a clean store and its own timers. The stage fills the space the page
leaves it and the app fills the stage: a frame's viewport is the stage box
divided by a scale that is the one of a 1280 by 800 app fitted to the box and
never above 1 (`appSize.ts`, `stageFitOf.ts`, measured by `useStageBox`), so the
app is never zoomed: a bigger stage shows more room, not bigger type. Every
group uses the same scale. The stage has no inset and sits on
the same grid as the top of the rail, with narrow gutters, so the app is a bit
bigger only because its box is.
`#<group id>` in the URL opens a group the visitor may open, and anything else
opens Bring your work (`defaultGroupId.ts`); a hash that names a locked
group is rewritten in place (`replaceState`) to the first open group, a page
load on a finished group is rewritten in place to the group where the story
stands (the first open one, or Get Goodboy once every group is done,
`useAutoAdvance`), and a
hash that names no group is rewritten in place to the group shown (on load the
one it opens, later the one already on screen). Every
group the visitor picks adds a history entry (`pushState` in `useChapterHash`),
so Back moves to the group before and never leaves the site.

The rail is one vertical spine drawn with the app's own primitives: rows go
through `layoutTimelineRail`, drawn by `TimelineRail` in a `SpawnedRailCell`,
with `WorkNode` markers, the same ones as the Spawned panel (`demoRailOf.ts`,
`DemoRail.tsx`, `DemoRailGroupRow.tsx`, `DemoRailStep.tsx`). Every row is the
activity log's row: a quiet node (`look="quiet"`) on the spine and an
`ActivityRow` beside it, so the site draws the same rows as the app. Each group
is a heading on the spine with its number in the ordinal column, its title and
one right cell (`ActivityMeta`): a quiet "n of m" count, the lock, or Up next.
The open group lists its steps under it, indented on an elbow: a done step is a
bare check with its task still in the foreground, the step in progress is the
live marker, the steps after it are dashed and muted. A step is never a button: the path only moves forward. The
rail is the only place that shows the position: the header and the coach mark
carry no dots and no "Step n of m" (the compact switcher, which replaces the
rail on narrow windows, shows "Step n of m" as its one counter and no group
count). Get Goodboy closes the same spine.

The path is sequential (`hints/groupAccessOf.ts`). A group is `done` once all its
steps are, `locked` while a group before it is not done, and `open` otherwise;
the first group is open from the start. A locked
group row is muted and `aria-disabled`: it stays in the tab order, a click does
nothing and it preloads nothing. On hover or focus it names the group to finish
first, "Finish <previous group> first." (`unlockHintOf.ts`, the same words as
the compact switcher). The rail holds its tooltips back until the pointer moves
after the open group changed (`data-settled`), so a row that slides under a
resting pointer when the step list opens stays quiet. A done group stays open to
replay: its row keeps its check, says "Replay this chapter" on hover or focus,
and a press on it (or the arrow keys, the compact Previous, or Back) resets that
group only and plays it again in a fresh frame (`onReplay`); the groups after it
that are not done lock again until it is done. A hash that names a locked group
opens the first open group. Get Goodboy is locked until every group is done.

A group moves on by itself (`useAutoAdvance`). The moment its last step is
credited (`isDone` of `stepsOf`, the same tick as the last result line), the
header keeps that step's result and the frame stays live with nothing over it;
after the step's dwell (`dwellOf`, 2 seconds today) the playground opens the
next group that is not done, or Get Goodboy, the way Next does: the hash gets a
history entry, the rail row is selected and the focus goes back to the
playground. There is no card and no click. A press on the rail during the dwell
wins: the timer is dropped. Under reduced motion the swap has no fade, the same
as any frame swap. Inert frames never take the focus: a directed frame refuses
a programmatic `focus()` while its iframe is `inert` (`guardInertFocus.ts`,
installed with the demo IPC), so a preloaded frame that boots cannot blur the
field the visitor is typing in. A frame that still grabs the focus while it
boots (Chrome lets even an inert or preloaded one do it, with no `focusin` on
the playground) is caught on the window `blur`: the stage gives the focus back
to the playground. While a step runs after its press, `DemoWorkingPill`
(`role="status"`, bottom left of the stage, a pulsing dot and the step's
`progressCopy`, else its `progress`) stands in for the lifted coach, and the
Show control slot is held back. The coach, the slot and the pill wait for the
320ms crossfade of a frame swap to end, so a hint never lands on the frame
that is fading out.
"Up next" (`data-up-next="ready"`, a solid ring and a soft glow for three cycles,
then rest) appears only on the group after the open one, and only once the open
group has every step done; before that nothing glows. Restart clears every
group and goes back to the first step of Bring your work. The rail is hidden below the
`xl` breakpoint (1280px), so a laptop window gives the stage its width; `DemoCompactNav` then shows the group switcher (Next group is
disabled while the next group is locked) and the current step. The top bar's
left side holds the logo and a goodboy-ai.dev link back to the website (both
carry the current `?theme=`). The download lives only on the Get Goodboy
screen (`DemoClosing`) and follows the visitor's system (`currentPlatform`,
`closingCopyOf`): Download for macOS, Download for Linux, or on Windows a note
that Windows is on the way and no button. Its link carries the current
`?theme=` (`downloadHrefOf.ts`), and a ghost Star on GitHub link, the one the
phone page uses, sits beside it, with a ghost Replay the demo that restarts
from Bring your work. Above them the screen recaps the four groups, one
quiet done `WorkNode` (a bare check) and the group's `outro` (`demoGroups.ts`) per row. While Get
Goodboy is open the top bar drops Hide hints and Show hint, and its rail node
turns done once visited (until Restart). A hint the visitor dismissed shows a Show hint
button in the top bar. The stage keeps the frames it preloads `inert`, and
takes the focus back if one gets it, so the wrapper keys work on a fresh load.
The page behind the stage uses the
`surround` surface, a touch darker than the app surfaces (lighter than the
first cut in dark), so the app frame reads as a window.

The theme has one owner, `useDemoTheme`: the `?theme=dark|light` of the url
wins on first load, then the choice kept under `goodboy-demo-theme` (every read
and write survives blocked storage), then dark, and the param is stripped from
the url right after. The website appends it at click time from its own theme
(`website/src/lib/syncDemoLinks.ts`, one delegated listener, never read
during render because the site prerenders). Toggling the theme never reloads a
frame: frames are keyed by scene, params and replay (`frameKey.ts`), not by
theme, the stage sends every ready frame a `theme` command, and the frame
applies it live. The app's own theme control inside a frame reports `theme` to
the playground (same envelope, origin and source checks, one report per change
the frame did not receive from the playground), which switches the wrapper and
sends it on to every other frame.

Every beat frame carries `&director=1`. Without that param a scene stays as
static as before, so screenshots and the a11y suite never see a director. With
it, `MockScene` mounts `demo/DemoDirector`, which waits for fonts and two
painted frames, then builds the scene's timeline from the seeded store
(`demo/director/demoTimelines.ts`: `story-direction`, `story-plan`,
`story-review` and `demo-storage`; any other scene gets an empty one). A timeline rewinds the
seeded state in `prepare` and replays it as cues `{ atMs, apply }` against the
real `useAppStore`, on a playback clock that leaves pauses out. A played flow
shows the work before the result: the user message, a Thinking beat of one to
one and a half seconds, the agent's text, its tool calls, then the hand-off, with
the final state and the coach reveal written in the last cue only
(`demo/director/cueClock.test.ts` keeps each script inside its budget). Assistant
text streams a sentence every 600ms (`TEXT_SENTENCE_MS` in
`director/textCuesEndMs.ts`). The Claude to Codex hand-off
(`director/limitsHandoffCues.ts`) thinks until 1200ms, shows the limit notice,
runs its tool from 1900 to 2800ms and streams the reply from 3400ms within
1800ms (`maxSpanMs` of `textCues`, so a typed answer of many sentences streams
faster instead of running long). The review fix (`director/resolveFixCues.ts`)
ends at 4500ms. The Auto run (`director/storyWorkCues.ts`) grows the agent tree
one agent at a time, about 11 seconds from the click: the Lead thinks and
explains, the Implementer joins with its own message, Thinking, a search, two
file edits and its result, the Tester joins after it with a test run
(`director/storyHelperCues.ts`), then the Lead summarizes and the root turn
ends, so the approve step is credited when the last cue lands. Tool calls and
edits replay what `storyContent.ts` and the shared Auto seed already hold.
Assistant text
marks the live text registry first, so it streams through the product's own
reveal. The frame and the playground talk over `postMessage` on channel
`goodboy-demo`, version 1, both sides checking origin and the exact source
window. The frame reports `ready` (seeded and painted, cues waiting), `progress`,
`complete` and `hint` (a cue's `hint({ text })`, for step hints the shell does
not draw yet); the playground sends `play` once the frame it shows is ready.
The frame still answers `pause` and `restart` (a restart carries a higher
generation, restores the store it had before the first cue and drops every
report from an older generation), but the shell no longer sends them. The
stage shows a frame only once it reports `ready`, keeping the previous one on
screen until then. A step counts as done only when its played run has written its final state (Start: the open question exists), so a group never finishes mid-run. A group that continues the same story (`isContinuation` in `demoChapters.ts`: Set the direction and Guide the work) keeps the live frame when the visitor moves on right after finishing the one before (`carry` in `useBeatPlayer`), so the run just watched is not reseeded; a direct entry, a replay or Review and ship loads the scene's own seed. The story-bring and story-direction frames install both the direction and the plan flows (`installStoryFlow.ts`) for that reason. Inside a group nothing moves on by itself: the visitor
drives, and the frame changes only when the next step lives in another frame,
after the result of the step before it was shown; only a finished group hands
over to the next one by itself. The frame shown is the one named by the step in
progress (`useDemoHints` returns `beatIndex`; `useBeatPlayer` only loads it), so
a state earlier than one already reached is never shown again. Several steps can
share a frame, and then the visitor's own actions in the app move the scene
(each of the first three groups is one frame, Review and ship has two). Replay loads the group's frame in a
fresh frame and clears its progress. A pointer or key press inside
a frame settles its cues at once (`settle` in `createSceneDirector.ts` applies
every cue left and reports `complete`), so the scene never writes over the
visitor's changes and there is nothing to pause. Under reduced motion the
frame runs `prepare` and applies every cue before it reports `ready`, so it
opens on the timeline's final state (a working run ends finished). In a directed frame `sendTurn` is
simulated: it appends the user turn, runs the agent and streams a reply
through the same live text path, so a composer never reaches IPC. Sends and
answers share one `createReplyRuns` per frame: every run gets its own id, a
second reply for an agent waits until the first one ends (the agent stays
running in between), and a timer whose run is no longer active writes nothing.
Every reply, queued or streaming, and every other simulation (a run step, a
review fix, an Auto run) registers in the one run scope of `demoRunRegistry.ts`
and leaves it once its last cue lands. A simulated reply calls the send's
`onSettled` when it ends or is stopped, so sent plan comments turn addressed
only when their own reply finishes and go back to drafts when Stop ends it. A restart or a closed frame cancels the pending replies and
the whole scope before the director restores the store, and a timer from an
older generation writes nothing. Stop cancels the agent's runs through the same
scope, and
`useFakeTauri` keeps its fake boundary for the whole visit.

A directed frame also installs one demo IPC boundary before the scene mounts
(`demo/director/installDemoIpc.ts`). A scene's own handlers (`useFakeTauri`,
`mockIPC`) stack on top of it; the boundary answers settings from a local table,
accepts writes, answers a few list and status commands, and parks every other
read until a scene handler can answer it, so a seeded store is never wiped and
nothing throws. Commands that would leave the mock world (`git_push`, GitHub
writes, links, editor and Finder opens, chat replies) show a calm Demo playground
notice through the undo toast bridge instead (`demoExitNotices.ts`). A timeline's `setup` swaps the store actions a flow needs for local simulations that change the real store only as their simulated step lands. The demo tells one story, HBL-412 (retried webhooks post a second credit), in four groups and 22 steps; the copy of every step is in `demo/hints/`, the story's own text in `scenes/story/storyContent.ts`.

Bring your work is `story-bring` (`StoryBringScene.tsx`, `useStoryBring/`, `landOnTasks.ts`, `storyBringIpc.ts`). It opens as the real setup wizard, the one of the `onboarding` scene, seeded by `seedWizardScene` with Claude signed in, Codex not signed in and no workspace, with GitHub signed in only in the global status (`useStoryBring`), so its first steps are Sign in on Codex, Continue, Create (the folder is chosen by the scene when Workspace opens and the picker answers Harborline), Connect Linear or Jira (First session offers it because the workspace itself has no issue source yet; Your tools shows GitHub and GitHub Issues Ready from its first paint, and `connectStoryTools.ts` binds GitLab once the step has settled, so no tool reads Connect that Tasks lists later), Connect on Linear, Paste example key and Continue on Your tools. Linear uses the product's own `LinearConnectSteps` in the tools step, with no `InstantToolConnectContext` shortcut. Paste example key is a step with an `offer` (`hints/demoHintTypes.ts`): the coach card shows Demo, Paste the example key and one Paste example key button, which the shell turns into an `offer` command (`demoProtocol.ts`, `readDemoOfferCommand.ts`, `createHintEngine.ts`); the frame runs `pasteExampleKey.ts`, which types `STORY_EXAMPLE_KEY` into the real key field in pieces, about a second, so the visitor sees the key go in, and the product's own debounced check runs `linear_validate_connection`. `storyBringIpc.ts` answers it after 900 ms with dana@harborline.dev on the harborline workspace and refuses any other key with the real error. The tools row then reads Ready, the wizard's word for connected. A coach that carries an `offer` stays up after the field is pressed.

Continue on Your tools never opens First session, so no agent starts from the setup. `useStoryBring` catches that press (Enter and Set up later too) before the wizard sees it and runs `landOnTasks.ts` under the still opaque wizard: the wizard's action overrides go back to the store's own, `seedStoryWorld` (stage `tasks`) seeds Harborline with GitLab, Sentry, Slack and Linear connected (`storyBindings.ts`), `installStoryFlow` installs the story's simulations, and `AppFrame` mounts on the Tasks view. The scene waits until all `STORY_TASK_COUNT` rows are loaded, with no time limit (a slow source keeps the wizard up), and only then presses the wizard's own Set up later, so the wizard fades (`studio-out`, the only motion `WIZARD_MOTION` lets through) onto a finished list of eleven items from five tools, never a blank or half-filled frame. If the wizard closes any other way the scene lands at once. `storyBringIpc.ts` is the scene's only answer to the demo boundary: the setup commands of `setupSceneAnswer.ts` until the landing, the story's own answers after it. The Tasks step of the hint is revealed only when the wizard is gone, and its hole is the whole wizard column, not dimmed, so the connected list is never blurred. Tasks is the product's own page fed by the scene's provider answers (`storyTasks.ts`: three Linear issues, GitHub payments-api #318 and ledger-core #96, GitLab notify-relay !44 and !41, Sentry PAY-API-7K1 and LED-CORE-3QD, a #payments and a #releases Slack thread); `storyWorld.ts` seeds the arrivals so the Sentry error and the #payments thread carry the new mark, and the view preference to all tasks. The pane of HBL-412 has the real Start session button, which picks the issue and opens the real New session page with the brief drafted from the issue; Start then runs the `installStoryDirection.ts` simulation and the session opens on its Overview, where Needs you holds the planner's question. Start session targets the pane only while HBL-412 is the open task; otherwise (another task opened, or Escape closed the pane) its way back is the HBL-412 row (`recoveryAnchor`). A coach that carries an `offer` stays up after the field is pressed. `storyWorld.ts` also resets this workspace's saved kind and source filters. A scene can fail a command on purpose through `demoIpcRejection` (`demo/director/demoIpcRejection.ts`): the demo boundary passes that error to the caller instead of falling back, which is how a wrong Linear key shows the real error. The Tasks pane has no Related items, so HBL-412 does not link to the Sentry error.

Set the direction is `story-direction` (`StorySessionScene.tsx` with the `asking` stage): the same session already at the planner's question, which is where the Start of the previous group ends. In the playground that Start plays instead of landing there. `installStoryDirection.ts` swaps `openSessionDraft` so the brief the product drafted from the issue is cleared and written back in steps (`storyBriefCues.ts`: title at 1300ms, the sentences up to 3100ms; the product shows no drafting state, so the box stays empty with its own Start disabled until the first text, and pressing Start early stops the writing). It swaps `startSessionFromDraft` for a local one that seeds only the shell (`seedStoryShell` in `storyWorld.ts`: the session, its mounts and the Lead holding the brief) and plays `storyStartCues.ts`: the Lead thinks, its text streams, the Planner joins the tree, the view follows it, it thinks, runs its search, explains, and the open question is written last, about 8.5 seconds after Start. In that same cue `showOverview.ts` moves a visitor who is still on the Planner to the session Overview, because a question takes its answer only on its tile in Needs you (`directionHints.ts` points at that tile, and the Planner page reads it with an Answer button). `seedStoryAsking` stays the instant seed of the `story-direction` scene and opens on the Overview too. It also swaps `answerOpenQuestions` for `createStoryAnswer.ts`: the answer starts the handoff (`limitsHandoffCues.ts`: Claude hits its limit, the decision note records the move, Codex runs a read and returns the plan as an artifact), and the plan lands in the session once the reply ends (`registerStoryPlan.ts`).

Guide the work is `story-plan`: the same session after the handoff (`applyStoryAnswer.ts` replays the cues at once), on the Overview with Review plan in Needs you. The first step presses that button (`reviewPlanAnchorOf.ts` marks it), which in the product lands on the Lead; `installPlanReview.ts` wraps `navigate` once (from `installStoryPlan.ts`) so that landing also opens the plan drawer until the plan is approved, unless the caller or an open tool drawer already holds the drawer. A visitor who closes the drawer and goes up to the Overview is sent back through the same Review plan button (`recoveryAnchor` of the plan steps). The plan drawer is the real one; `installPlanCommentPrefill.ts` puts the example comment in the editor and brings the editor to the middle of the plan, so the Add comment callout has room below it, and `replayAnchorOf.ts` shows the Comment button of the replay-test paragraph by sending it the hover. `installStoryPlan.ts` swaps `sendTurn`: a comment to the planner runs `storyRevisionCues.ts` (a Codex reply with plan v2, which adds the simultaneous retries test, then the comment turns addressed through the send's `onSettled`), and `Approved plan v2.` runs `storyWorkCues.ts` (a Codex implementer in payments-api and a tester that reads and runs the checks in ledger-core without changing its files; `castAutoScene.ts` retells the delegations of the shared Auto seed). Nothing in the story opens the pull request: dana-r did, before the review checkpoint.

Review and ship starts on `story-review` (`StoryReviewScene.tsx`, `storyReviewSeed.ts`): the real Branch page of the resolve seed cut down to one comment from nadia-p on a pull request dana-r opened, with the real fix drawer open on it. `installStoryReview.ts` runs the resolve simulation (`installResolveActions.ts`, `resolveFixCues.ts`), opens the comment once its fix and drafted reply exist and closes it on Apply fix, then answers `worktree_status` by phase (`storyReviewGit.ts`): three behind main, then rebased and diverged from origin. `rebaseBranch` waits 1.5 seconds first (`waitDemoMs.ts`, cancelled by the run scope), which is the product's own Rebasing on main state of the action, then records a clean applied run, so the Branch page reads Rebased on main with the branch Diverged from origin and no longer behind main, and it opens the real Force push confirmation (`openStoryPushConfirm.ts`); `pushBranch` waits 1.5 seconds under the product's Pushing state, lands the push, publishes the drafted reply and closes the accepted threads one by one, 300ms apart. The last step is `demo-storage` (`scenes/demo/DemoStorageScene.tsx`): the real Storage page with the three safe folders of older archived Harborline branches and the story's own folder in use; `installStorageActions.ts` opens the removal confirmation and swaps `removeStorageFolders` for a timed local removal that drops the three folders and sets the outcome notice.

A hint can name the controls its step does not want pressed (`isBlocked`): the guard stops a click, Enter or Space on them, so one press moves a step. `isOtherControl` spares any control that carries a `data-demo-anchor`; the Bring your work steps block every control and every Tasks row (`isAnyControl` and `role="option"`) except the step's own target, so no other tool, task or setting can end the group early. A step with a `progress` line shows it in the header between its press and its result. The scene hides the Run started and Session started toasts of a directed frame, so a toast never sits under a coach mark. `&theme=dark`
now forces dark the same way `&theme=light` forces light, so a frame never
follows a stored preference.

Keys inside a frame: a directed frame registers `palette.open` (Cmd+K) and
`search.open` (Cmd+F) itself, through `scenes/useSceneShortcuts`, since `App`
and `useAppShortcuts` never mount in a scene. Every shell frame supplies
`AppShell.leftRail`, the places rail, which has no fold. When the focus is on the playground and not in the frame, `useDemoKeys`
hands Cmd+K, Cmd+F and Cmd+B to the stage, which focuses the frame and sends a
`shortcut` command; the frame replays it as a keydown for the same shortcut.
The wrapper's own keys (arrows, H, R) ignore a text field, and a frame that has
the focus keeps its keys to itself. Search answers from the simulated store
(`director/runDemoSearch.ts`: session goals and the visitor's messages), not
from the search index.

Studios outside the flows answer calmly instead of waiting: the demo boundary
answers the Impact aggregates, the starred issues, GitHub issue and PR lists,
the default branch, the monitor snapshot, the folder lookups and the search
index size (`demoIpcHandlers.ts`, `isEmptyRead.ts`, which only matches the
Impact queries and never a read that loads the sessions), and a directed frame
seeds a loaded Context for each session (`installDemoContext.ts`) and a quiet
Monitoring snapshot (`installDemoMonitor.ts`), and answers the Lead's
permissions itself (`installLeadPermissions.ts`), since no Auto tree row exists
for the Lead strip to read. Start on a plan, and any next
step that spawns an agent, runs `createSimulatedSpawn.ts`: it adds the agent to
the session, opens it and streams a short reply, and a timeline that has its
own spawn (Auto) keeps it for its session.

A group carries an ordered list of hints (`demo/hints/`, typed in
`demoHintTypes.ts`), and each one is a step: an id, a `label` (the rail), the
`copy` (the coach mark), the `instruction` (the header), the `result` (what the
header says once it is done), the `beat` (the frame it needs), an anchor, a
preferred side and two checks, reveal when and done when. The anchor is a
selector inside the frame (an existing `aria-label` or role, or a
`data-demo-anchor` that only the demo reads), and the two checks read the real
store and DOM of the frame. Once a frame is ready the stage sends it `hints`
(the group id and the ids of the steps already done); the frame's
`createHintEngine` re-measures on store changes, DOM mutations, scroll and
resize in one animation frame, and every 250 ms in case a layout shift or a
stalled frame hid the change, and works on one step only, the first one not yet
done, in the authored order: it reports `anchor` (that step, with its rect, or
`isOffscreen` when a scroll container or the viewport hides it) and `tried`
(its done check held after its reveal check did). A new step, a step whose
control goes from no rect to a rect, or a step that switches between its own
control and its way back is reported only once its control holds still: the
same rect on two animation frames in a row (`STABLE_FRAMES` in
`director/createHintEngine.ts`) and no finite animation or transition running on
the control or a parent (`getAnimations()` on the frame document, so a drawer
that slides in after its first paint is waited for). A looping animation never
holds a hint, and after 1200 ms (`ARRIVAL_CAP_MS`) the hint shows anyway, so a
hint appears once, in its final place; a step already shown follows its
control on the next frame, so the ring tracks a scroll. A later step is never lit,
never armed and never credited early, and a press on a later control counts for
nothing. The done check compares against the store as it was when the reveal
check first held, so data a scene seeds after the engine starts never counts as
the visitor's action; a reveal check therefore waits for its control to render.
A step whose control is gone once it is passed (the question after Answer, the
composer after Add comment) also holds its reveal and done checks on the store,
so a visitor who went ahead with Hide hints on, or answered another way, still
gets it credited. A hint may name a way back, `recoveryAnchor` and `recovery`
(`copy`, `instruction`, optional `side`, in `hints/demoHintTypes.ts`): the engine
tries the step's own anchor, then the way back, and reports `isRecovering` on
the anchor report when it used the second; a press on the way back never counts
as the step's press. While recovering, `useDemoHints` shows `recovery.copy` in
the coach and the header shows `recovery.instruction`. In Guide the work the
steps after opening the plan use the plan row as their way back ("Reopen the
plan", "Press the plan's title to open it again and go on."), and Add comment
is done on its own press, a sent comment, or a kept draft once the plan is open
again, so closing the drawer with the composer open credits nothing. A step that names its own control (`press`)
counts only a press of that control, so reopening the plan from the row never
shows the step's progress line.
Reports carry the frame's generation and the stage drops any from an older
generation or another frame. A frame that reports `ready` again (it reloaded)
loses its note, and the stage sends it `play` and `hints` again. The stage
draws one note beside the anchor through the stage scale, a 2px outline and a
callout on the side of the lit region with the most room, inside the stage
(`hints/placeCallout.ts`; it takes `previousSide`, and while that side still
has room and covers neither the target nor an opened rect the callout keeps it,
so a hint never flips side after it lands; `DemoCoachMark` remembers the side
per hint; otherwise the hint's side only breaks a tie, unless the hint
sets `isSideLocked`: the side is kept while it fits and does not cover the
control, as the plan and question steps do so the callout never sits on the text
they talk about; a hint with `align: 'end'` lines the callout up with the far
end of its control, as the question step does so the callout above the wide
answer row clears the question); only the callout takes clicks. The callout touches the 4px outline with a 6px gap and never
overlaps the control or the rects the last press opened (`opened` on the anchor
report, `avoid` in `placeCallout`). It never covers the app rails either: the
anchor report carries `chrome`, the boxes of `[data-shell-rail]` and
`[data-tool-rail]` (`director/chromeRectsOf.ts`), and `placeCallout` slides the
callout along its side until it clears them, unless its control sits in that
rail; `hints/coachPlacement.test.ts` measures the
callout against the target for every hint of every group. The note goes away as
soon as the visitor presses that control (`isPressed`, the press on the very
element the hint anchors; a click that only focuses the composer keeps it), so
it never covers what the control opens; a step with two presses names the
second one in `progressCopy`. The press is reported from the click's own
capture phase, before the control can go away, so the header shows the step's
`progress` line while its work runs and drops a result still held from the step
before. The press ends once the lit control is another one that is still on
the page, so a step that points back at an earlier control lights it again. A
pressed control that leaves the page keeps the press until the step is done or
its way back is lit, so the note of a step whose press swaps the screen (Create
workspace, Start fix) is never drawn again over the next screen; the working
pill or the held result in the header carries the wait. A control
scrolled out of view gets a note at the bottom of the stage with Show control,
which sends `reveal` so the frame scrolls it into view once. The coach X and
Escape dismiss only the open hint (`dismiss` in `useDemoHints`; the next step
shows as usual) and H or Show hint in the top bar brings it back. The frame
forwards the playground keys (`director/forwardDemoKeys.ts`, installed by
`useSceneDirector`): a keydown of ArrowLeft, ArrowRight, h or H inside the frame,
with no Cmd, Ctrl or Alt, outside a text field and not handled by the app, is
dispatched again on the frame element and bubbles to the playground, so the
keys work after a click in the stage. Escape is not forwarded: the app owns it
for drawers and confirms. Only Hide hints and Show hints in the top
bar turn every hint off, and the choice is kept in the tab. There is no Skip, as
a step the visitor did not do would break the story after it.

The header line (`hints/headerInstruction.ts`) is always what to do now: the
step's `instruction`; once the step is done, its `result` for at least 2
seconds (`RESULT_DWELL_MS` in `hints/resultDwellMs.ts`; a hint may set its own
`dwellMs`, read through `hints/dwellOf.ts`, and none does today; its optional
`settle` runs once after the dwell, as closing the limits popover so the
composer takes the first click) and until the control of
the next step is on screen, so a result is never replaced by an instruction
for a control the visitor cannot see yet; when the group is done, the last
step's result stays until the next group opens by itself after the same dwell.
The one hold between beats is Push to the Storage beat, at the
default 2 seconds, bridged by its result, which names the next step. Every step
that waits on a script (the answer, the plan revision, the approval, Start fix,
the rebase, the push and the removal) carries `progressCopy` and `progress`, so
the working pill and the header name the work (`hints/visitorCopy.test.ts`).
The line never goes back to a
description of the scene, and it never says a step is done before its result is
visible. The frame shown changes after the result was held, and only if the
next step lives in another frame. Simulated replies speak as the agent on the
sample project and never mention the app or the demo. Progress is the list of
done steps per group, kept in `sessionStorage` under `goodboy-demo-hints`
(every read and write survives blocked storage), so a new tab starts fresh,
and Replay clears the open group only. A page load, or leaving the group for
another one, drops the done steps of a group that is not fully done, because its
scene restarts from the beginning (`hints/settledProgressOf.ts`, `settle` in
`useHintProgress`); a finished group keeps its check and its unlock. Replay bumps the group's `epoch`; a mark
made against an older epoch is dropped, so a stale tab cannot bring a replayed
group back. A `tried` report is accepted only for the step that is next, in
`useDemoHints`, as well as in the engine. Every group has its data file:
`bringHints.ts`, `directionHints.ts`, `guideHints.ts` and `shipHints.ts`. `data-demo-anchor` marks only controls with no stable name:
the setup buttons, Start session on a task, the Start button of the New session
page, Auto's approve button, Start fix and the storage Remove button. Every group is walked to
its last step in a test.

The story, review and Storage frames seed Harborline through
`activityRunSeed.ts`, `resolveSeed.ts` and `audit/settingsSeed.ts`, and all
three take its id from `BRAND_WORKSPACE_ID` in `brand/canon.ts`. The avatar
color is a hash of the workspace id, so a seed with its own id paints
Harborline another color (`scenes/demo/harborlineAccent.test.ts`).

To walk the playground in a real browser, start the mock dev server on 5230,
then run `pnpm demo:walk --out-dir <folder>` (`scripts/demo-walk.mjs`). It
presses every step's control in headless Chrome, as a visitor would, and saves a
coach and a result picture per step plus `walk-<size>-<theme>.json`. Before each
press it re-reads the control until the ring holds still and the control is
enabled, presses the button of the callout on a step with an `offer`, and waits
for the brief field to hold the story's full brief before Start. A step fails
when its coach never shows, its ring never holds still on a usable control, its
result never shows, its group's last step never moves on to the next group, or
the callout covers its control or an app rail. When the point at the ring centre
is not a control, the walker presses the smallest control inside the same
anchored block, counts that press, and fails the step unless it is the plan
replay step, which is the one block anchor
(`scripts/lib/demoStepProblemOf.mjs`). The summary line prints the fallback
count: one on a green walk, for `plan-mark`. `--window 1000x628` gives the compact nav, `--theme
light` the light theme, and `--only fix-start,fix-push` keeps the pictures of
those steps while it still walks every step before them. `--stop-after
fix-push` ends the walk after that step, with no closing picture, `--clip
8,64,1420,824` saves each step picture as a WebP at quality 80 cut to that box
(x, y, width, height in CSS pixels), the shape a changelog picture takes, and `--base
http://localhost:5251` walks a dev server on another port, such as the one of
an older tag. The exit code is 1 when a step failed.

While a hint points at something on screen, the stage dims and lightly blurs
everything except the context of the step (`DemoSpotlight`): one `bg-surround`
layer at 50 percent with `backdrop-blur-xs`, cut by a single rounded SVG mask,
so there is no seam. The hole is the control plus its region, padded by 8px
(`hints/holeOf.ts`), drawn inside the coach layer, never taking a click, faded
in only when `canAnimate` allows. The frame reports the region as `focus` on
the anchor report. A hint names it with an optional `focus` selector, resolved
as `anchor.closest(focus)`; without one `director/focusRegionOf.ts` takes the
nearest ancestor that is a form, section, list item, dialog, group or bordered
and rounded surface, then, failing that, the nearest wide short band (a page
header or toolbar), as long as it is bigger than the control and under 60
percent of the screen. No region means the control alone. The callout is placed
beside the hole, not the control, so it never covers what is lit, and it is
never dimmed. A control below the fold or cut by an edge is scrolled to the
centre of its pane once per hint (`scrolled` in `createHintEngine`) before it
is lit, and the report follows scroll and resize, so the hole stays aligned.
A hint with no visible anchor (a control that could not be
scrolled in) never dims, and offers Show control. The frame reports `isClicked`
once the visitor pressed the control, and the spotlight and the note lift then,
and on Escape or when the step is done. While it is on, only the secondary
chrome recedes to 65 percent (`quietClasses`, `data-quiet`): the rail rows other
than the open group and the next one, the version chip and the link back to the
site. The group title, its instruction, Up next and the coach
mark stay at full strength, and hover or focus brings a quiet row back.
A step is done only once its result has been shown. The result stays in the
header line, never in front of the next coach: when a step is done,
`createHintEngine` reports the next hint in the same pass, so its coach shows as
soon as its control is on screen (one animation frame, 10 to 50ms in the walk)
and no timer, dwell or entrance wait stands between the page and the coach. Only
a gate the step names holds it back (`revealWhen`, as the composer steps waiting
for the agent to end its turn). The dwell of a hint is the time its `settle`
waits; it grows while the pointer keeps moving over the result, up to 8 seconds,
and a pointer that stopped does not hold it. A reset never waits.
`director/createResultTracker.ts`
finds the result: what appeared in the 450ms after a trusted press (a popover
portal whose wrapper has no height counts through its visible children), kept
until the visitor presses somewhere else or it closes. The next hint's hole is
the control, its region and the open result (`director/unionOf.ts`); when that
covers more than 60 percent of the stage (`hints/isHoleTooBig.ts`) the hint
shows without a spotlight instead of dimming the result. The engine never
scrolls to the next control while a result is open; Show control still does.

No fast click can skip a step. While hints are on, the frame stops a trusted
click, Enter or Space on the control of a later step (the anchor of a hint after
the active one, text fields apart) and reports `blocked` for the active hint. The
stage then shows its coach again, even if it was dismissed, with a short pulse
(`pulse` in `CoachMark`), and for 2.4 seconds the callout adds "Follow the
outlined control first." under its copy while the ring flashes once. The
warning and its expiry live in `useDemoHints` (`isWarning` in `CoachMark`), not
in the coach, so a dismissed hint that comes back on the click still says it,
and a warning that expired while the coach was gone never shows again. Enter
pressed on no control is stopped the same way while such a control is on
screen, so the wizard's own Enter handler cannot continue past Connect Linear.
With Hide hints on the guard is off (`isGuarding` in the `hints` message). `createHintEngine.guard.test.ts` pins it. Two steps the
frame finishes in the same tick are both credited, in order (`pendingIdsRef` in
`useDemoHints`).
Hints never take focus. After
a press, the demo frame ignores a programmatic `focus()` on the composer for
3 seconds unless the press was inside the composer, so the opened view keeps
focus (the real app focuses the composer on opening a helper; that stays in the
app and is refused only in the demo frame).
A group switch answers at once: the rail row is selected, and `DemoStageLoading`
covers the stage until the new frame reports ready, whether it is the first one
or a switch. It says "Loading the demo"; a beat has no label of its own.
The frame the next step needs is loaded in advance (`preloadBeat` in
`useBeatPlayer`, from `nextBeatIndex` of `useDemoHints`), so a frame change after
a result is a swap. Hovering, focusing or pressing an open group row preloads
that group's opening frame instead. Once the first step of a group is
credited, the next group's first frame takes the one preload slot (after the
next beat of the same group), so it has the whole group to boot before Next.
In the demo the setup checklist stays closed (`isDirectedScene`).
In a directed frame `answerOpenQuestions` is simulated too: it marks the
answer, keeps the unsent draft and streams a short acknowledgment.

Set up runs the real wizard end to end. `scenes/onboarding/setupSceneAnswer.ts`
answers the folder picker with `~/Code/harborline` (payments-api, ledger-core,
notify-relay) after a short delay, the git checks and a committed
`db_transaction`, so Create goes through the real `createWorkspaceWithFolders`.
The tick list offers only `~/Code` and, on a Mac, `~/Documents` (every other
home folder the app looks for answers not found, so it is not listed), and both
lead to the same three repositories: no tick, one tick, two ticks or the picker
ends on a workspace Create accepts, with no purpose to pick. Every setup page
fits the 800px layout without an inner scroll (`setupSceneAnswer.test.ts`).
`seedWizardScene` signs in a detected agent on Sign in, keeps the new workspace
on `setCurrentWorkspace` and starts the first task through
`startSampleScout.ts`: it seeds a Scout session, appends the visitor's prompt and
streams a reply picked by `sampleScoutReply.ts` (the bug starter finds the
retried webhook that posts a second credit and names HBL-412, the issue the
next group starts from), and `OnboardingScene` shows that session in the app
shell once the wizard closes. The Linear issues the wizard lists are Harborline's
(HBL-412 first, from `scenes/story/storyIssues.ts`). In the demo story the wizard
is the opening of the `story-bring` frame, ends on the Tasks page instead of its
first session, and Start session of the Tasks pane opens the real New session page;
the standalone `onboarding` scene still starts the same sample Scout on the issue
(`openSessionDraft` in `seedWizardScene`). A directed `OnboardingScene` reopens the wizard on its
first-session step when it is closed with no session (Skip, Set up later), so
Set up never ends on an empty page. The reply runs on
`sampleScoutRuns`: Stop cancels its timers and marks Scout stopped, so a
stopped run never ends in the setup done note, and leaving or reseeding the
scene cancels them too. On Your tools, Connect adds a mock account
(`connectDemoTool.ts`, through `InstantToolConnectContext`) instead of opening
the key form, the way Sign in works for agents.

The Settings frames of the default shell are `settings-general-pinned` and
`settings-providers-rail`; they live in `scenes/u21/settings.tsx`. Each mounts `audit/AppFrame` and opens
Settings through the store. Both use the same places rail through
`AppShell.leftRail`: `settings-general-pinned` shows Look and alerts, and
`settings-providers-rail` opens the Claude page in Connections, where provider pages moved, with Claude seeded near its
limit to show the notice on its page. The audit scenes `settings-providers` and
`settings-tools` keep their names: with a `provider` or `tool` they open that
page in Connections (`audit/ConnectionsFrame`), and `settings-providers` without
one opens This workspace, Models in Settings.

The dense capture fixtures are `rules-teleport`,
`rules-no-limits`, `rail-ticket-ids`, and `activity-groups` (it opens the finished
run's `6 steps` count row and then a `subagents` count row). The resolver
fixture uses `fix-run&live=1&pane=transcript`; add
`&flow=recheck` or `&flow=follow-up` for its other starts. It builds the
provider message with the production kickoff and handoff builders and leaves
the resolver waiting for its first reply. Settings scenes install browser
responses for Backup previews and permission lists, so those pages do not
need a Tauri runtime.

Scenes that share one seed live in a folder, with one file per scene, a
`fixtures.ts` for the data and a `seeds.ts` that writes it into the store.
`scenes/flow-audit/` covers the workflow builder, a workflow run, the open
questions cluster, the transcript and the command palette over one Harborline
session. `?scene=open-question-prose` shows one blocking question the agent
asked in prose, with an answer written under it and **Send as message** beside
**Answer** (`scenes/flow-audit/OpenQuestionProseScene.tsx`).
`?scene=workflow-run&run=parallel` shows the same run earlier, on its
first step: three scouts working side by side, one done, and the orchestrator
waiting on the step (`scenes/flow-audit/parallelRun.ts`).
`?scene=workflow-run&run=finished` shows the run done, with every step complete
and no NOW (`scenes/flow-audit/finishedRun.ts`).
`?scene=workflow-run&run=plan-hold` shows it as a custom run held in Ask after
the plan, with **Review plan** in the header, the approve button in its menu and
the **Guidance** tag on the steps the standing guidance went to
(`scenes/flow-audit/planHoldRun.ts`). The same file seeds the orchestrated
hold behind `?scene=workflow-run-plan-review` (the plan drawer open over the
page) and `?scene=workflow-run-plan-question` (the planner asked, the strip
says what), and `?scene=workflow-run-scrolled` scrolls the steps 40px so the
edge line shows (`scenes/u21/run-page.tsx`).

The README and feature-area guide docs are captured from these scenes. The
`brand-*` scenes in `scenes/brand/` tell one Harborline story (issue HBL-412,
branch `hl/fix-duplicate-credit`, payments-api #318 and notify-relay #57, with
ledger-core only read), and `scenes/brand/canon.ts` holds the names and numbers
every picture shares. Add `&brand=1` to skip onboarding and hide the toasts a
browser tab raises. The README images live in `docs/readme/`: a dark banner
with the board of `board-shell`, then one dark and one light card per feature, a
tight crop of the real component at twice its size on a rounded panel. The cards
come from `story-bring` (Tasks), `story-plan` (the Lead, Plans and Providers and
limits), `story-direction` (Questions), `overview-full` (Projects),
`branch-pr-github` (Pull requests), `browser-pick`, `monitoring-ports` and
`demo-storage`, with the `director=1` param so the demo flow plays. The
feature-area guide images live in the public
[goodboy-media](https://github.com/akhayam99/goodboy-media) repo, as dark and
light `.webp` pairs. The website's hero picture is the one capture on the
site; every other product view there is a React mock. `pnpm site:hero` shoots
it from the desktop mock dev server (`http://localhost:5230`, or the URL
passed as its first argument), in both themes. The site picture
is the `hero-diff` scene in `scenes/hero/`: a Harborline session on its
Overview, with the diff of the file #318 shares with HBL-415 open on the right. It
is shot at 1920x1200 and scale 4 and writes
`website/public/hero/hero-{dark,light}-{1208,2416,3624}.webp`, 1, 2 and 3 times
the width the site draws it at, cropped to the top 840 px of the window and
resampled once from the same capture. To crop a short surface, use a `--window-size` height shorter than 900. The layout keeps its own proportions and the footer stays pinned.

The scenes listed in `FRAME_SCENES` (`scripts/validateScenesFrame.mjs`) are also measured by the scene job at three window widths, so changing their layout can fail the frame probe: [testing.md](./testing.md) → Frame probe.

## Pictures for feature-area guides

Every figure in a feature-area guide sits in a stage frame: the teal-to-dark gradient
card in dark, the pale gray one in light, with the app clip inside it. `scripts/feature-shots.mjs` captures a scene in both themes,
clips it, draws the frame around it and writes
`<name>-{dark,light}.webp` into `features/` of a goodboy-media checkout,
`../goodboy-media` next to this repo or the folder `GOODBOY_MEDIA_DIR` names:

```bash
pnpm features:shots --scene 'board-shell&brand=1' --probe '[role="region"]' --window 1280x720
pnpm features:shots --scene 'board-shell&brand=1' --out board-stage --selector 'main' --window 1280x600
```

- `--probe` prints the box, classes and text of the matching elements, so you
  can pick a `--selector` or a `--clip x,y,w,h` without opening a browser.
- The clip renders at `--scale 3` (default) and the frame is drawn at the same
  device scale, so the app pixels are never resampled.
- The frame has a 16 px radius. The clip inside it takes the larger of 8 px and
  the frame radius minus the frame padding and its 1 px border, the same rule as
  `--r-shot` in `website/src/styles/base.css`. Frames drawn before this rule keep the
  old radii until their file is captured again.
- The frame's corners are transparent, so one file reads on both GitHub
  themes. The dark and light files still follow the OS through `<picture>`.
- The script prints the frame's css width. A frame narrower than 880 gets
  `width="<that width>"` on its `<img>`, or GitHub enlarges it.
- `GOODBOY_SHOT_URL` or `--base` points at the dev server
  (default `http://localhost:5230`).
- With several captures running against one dev server, a cold scene can take
  more than the default 5 seconds and the file shows the "starting up" screen
  (about 40 KB). Pass `--wait 30000`, capture one theme per run with
  `--themes dark`, and look at every file before keeping it.
- Put `%20` for spaces inside `--scene`, or Chrome never loads the page.
- `--click "Commits,Sort"` clicks, in order, the buttons, tabs or links whose text starts with each name, after the scene loads and before the capture. It shoots a state a scene does not open by itself, such as a second tab or an open picker. A name that matches nothing stops the run.
- `--hover "<css selector>"` moves the pointer to the center of the first match, after the clicks and before the capture. It shoots a tooltip or a hover card the scene does not open by itself, such as the label of the Now pill in the top bar (`--hover '[data-now-limit]'`).
- `--scroll "<css selector>"` scrolls the first match to the top of the window, after the clicks and before the capture. It shoots a pane the scene stacks below the first screen, such as the studio home under the workflow builder (`--scroll '[data-studio-overlay]'`).
- `--frozen-at 2026-11-05T16:00:00` fixes the page clock, so the dark and the light shot of one figure show the same times.
- `--out-dir <folder>` writes the two files straight into `<folder>` and records nothing in `docs/figures.json`. Use it for a trial shot.
- `--version x.y.z` names the version the manifest records for the figure. Without it the shot takes the version of `apps/desktop/package.json` of the checkout that runs the script.

Each feature-area guide points at each file with its raw URL,
`https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/<name>-dark.webp`.
Pictures live outside this repo so each reshoot does not grow its history:
push the new files to goodboy-media first, then the text here. Reusing a name
replaces the picture in place, within the five minutes GitHub caches it.

Every guide figure has one caption line under its `<picture>`, after a blank line:
`<sub>Screenshot from Goodboy <version></sub>`. A README figure has none, so the
page stays short on a phone, and the check fails if one gets a caption. `docs/figures.json` is the one
source of that version, keyed `features/<name>` for a guide figure and
`readme/<name>` for a README figure. `pnpm features:shots` writes the entry when a capture ends, with the shot args as
its `recipe`, quoted so a POSIX shell reruns it as typed, so re-shooting a figure moves its version and a figure left alone
keeps the version it was shot at. A trial shot under a name no guide uses adds
an entry no picture uses: delete it, because `pnpm run check:doc-refs` fails on
it. The same check fails when a figure has no entry, when a caption differs
from its entry, or when an entry is newer than the repo version.
`node scripts/check-figure-versions.mjs --write` rewrites the caption lines from
the manifest. In a worktree, `../goodboy-media` does not resolve: set
`GOODBOY_MEDIA_DIR` to the checkout of goodboy-media.

All capture scripts start headless Chrome from
`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. Set
`GOODBOY_CHROME` to another binary on Linux or a non-standard install.

### Reshoot every figure

Start the dev server on 5230 with mock mode on, then run:

```bash
pnpm features:reshoot
```

It replays the `recipe` of every guide figure in `docs/figures.json` through
`scripts/feature-shots.mjs`, one after the other. The README figures have no
recipe and are shot on their own, and the website hero comes from
`pnpm site:hero`. Each finished figure moves to the version of the
checkout. A failed figure is named at the end and the exit code is 1; the rest
still run.

- `--area <guide>` shoots the figures named `<guide>` or `<guide>-*`, such as
  `--area inbox`.
- `--theme dark|light` shoots one theme. A figure with one new theme and one
  old theme would lie about its version, so versions do not move.
- `--out-dir <folder>` writes under `<folder>/features`. Versions do not move.
  Use it for a trial run.
- `--dry-run` lists what would be shot. A figure with no recipe is listed as
  "shoot by hand".
- `--base`, `--version` and `--wait` pass through to the shot scripts.

`node scripts/check-figure-versions.mjs --report-stale` lists each figure shot
before the newest change of its guide: it reads the `area=` meta of every
`CHANGELOG.md` entry, maps the area to the guides it touches (the table in
`scripts/lib/staleFigures.mjs`) and compares. The `app`, `integrations` and
`scripts` areas map to no guide and never mark a figure old. The report never
fails the check; run it before a reshoot to see what to redo.

A figure shows exactly the feature named by the heading it sits under, and its
alt text names what is visible.

## Pictures for the changelog

A changelog entry can carry a before/after picture (`image=<name>` in
`CHANGELOG.md`, see `docs/release-command.md` Format). These come from the
same mock scenes, captured a different way: `scripts/changelog-shots.mjs
<scene> <name> <before|after>` drives headless Chrome over CDP against the
scene at `http://localhost:5230/?scene=<scene>&theme=<dark|light>` (start
`pnpm dev` in `apps/desktop` first, same as everywhere else on this page), and
saves `docs/changelog/next/<name>-<before|after>-{dark,light}.webp`.

- **`[data-shot]` marks the capture target.** The scene's own root element
  needs this attribute; nothing else does. It is not the same target as a
  README screenshot, which captures the whole viewport. The script clips to
  this element's box, at 680×425 CSS pixels, DPR 2 (1360×850 physical), and
  converts through `cwebp -q 80`. A taller element grows the window to fit, so
  a column can be framed alone with its own width and height. A scene without `[data-shot]` is captured
  whole instead, at a 1360×850 window and DPR 1, so the picture keeps the same
  size. Extra scene params ride in the scene argument
  (`'session-start&kind=workflow'`), and `GOODBOY_SHOT_URL` points the script
  at a dev server on another port. `GOODBOY_SHOT_WAIT` (milliseconds) lengthens
  the render wait, and `GOODBOY_SHOT_BLUR=1` drops focus before the capture so no
  focus ring or tooltip shows.
- **Both themes, one command each.** The script captures dark and light in
  one run; a scene that renders differently per theme needs no extra work,
  the `&theme=` query param already switches it (`MockScene/index.tsx`).
- **Timing.** A PR that changes an existing screen photographs the scene on
  `main`, before the change, as `-before-`; after the change, the same scene,
  same name, as `-after-`. A brand-new screen only ever gets `-after-`: there
  is nothing to be "before".
- **Frame the change, not the screen.** Crop to the changed element plus a
  little context, landscape, at most about 800 CSS pixels tall (`[data-shot]`
  on that element does it). A full-window shot is for a change that is the
  whole window, such as a new frame or page. A picture whose changed part is
  a small share of its area gets a tighter crop or no picture.
- **Before and after differ only by the change.** Same scene, seed, state,
  scroll position, window size and crop. The element the entry talks about
  (selected row, open menu, highlight) is in both frames, so the Before frame
  never loses it. The seed tells one coherent story: no visible bug, nothing
  cut off, mock names only. A before and after that differ in size, or that
  look the same, mean the shot is wrong.
- **Check it in What's new.** Files are not enough: open each pair in the
  What's new window on the release branch, in dark and light, and press
  Before and After. The checklist is in
  [release-command.md](release-command.md) → Release notes → Procedure.
- **What's new shows it whole.** A picture keeps its own shape, shrunk to at
  most 480px tall, and a Before and After pair share one frame height. A tall
  rail is shrunk until it is unreadable, so crop landscape. The
  `release-image-shape` probe in `scripts/validate-scenes.mjs` measures the
  `u32-release-images` scene.
- **Promotion at the version bump.** The `next` folder under `docs/changelog` holds
  work-in-progress pictures across PRs in the same release. The PR that bumps
  the version numbers renames the `next` folder to `docs/changelog/<version>/` and sets
  `image=<name>` on the entry. `changelogImageBudget.test.ts` then checks
  names, complete dark/light pairs (only the pinned theme for an entry with
  `theme=`), that a `before` has a matching `after`, and, from 0.41.0 on, that
  an `Improved` image has a `before`, that before and after (and dark and
  light) have the same size, and that a picture is landscape and at most 1600
  physical pixels tall,
  at most 12 images and 2 MB per release, and no orphan file.
- **Retroactive from the release's own code.** A release that already
  shipped can gain pictures, but never capture today's app under an old
  entry's name: the picture would show a screen the release never had.
  Capture `-after-` from a checkout of that release's tag and `-before-`
  from the previous release's tag. The app loads pictures from `main` first
  and falls back to the tag, so files committed after the tag still show.

Task-link controls have three scenes: `task-links` for idle chips and visible
branch placement, `task-links-hover` for keyboard focus revealing unlink, and
`task-links-undo` for compound unlink with the Undo toast and Activity Re-link.
They use the real overview, chip and placement components in both themes.

A new scene goes in `scenes/surfaces/<surface>/`, a folder named after the screen it shows, never after the round that built it. The `scenes/u*/` round folders are folded at each release: a scene that a surface test or a validate probe already covers is deleted, the rest move to a surface folder with their relative imports one level deeper. Before deleting one, list what reaches it: the scene ids in README and site figures (the figure check fails on an unused key), the probes in `scripts/validate-scenes.mjs`, and `node scripts/scene-backed-tests.mjs`. Moving a folder never changes a scene id, so `scenes.txt` stays as it is.

The sorted scene list is committed at
`apps/desktop/src/app/components/MockScene/scenes.txt`. The registry discovers
scene maps exported from the numbered scene folders automatically. A duplicate
id reports both source files. An unknown scene id shows an alert and nearby ids;
omitting the scene parameter opens the workspace.
