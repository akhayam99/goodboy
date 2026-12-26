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
`demo.getgoodboy.dev` and `vite preview` without the Tauri runtime. It uses the existing mock entry in `apps/desktop/src/main.tsx`.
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

The demo lives at `demo.getgoodboy.dev`, a Vercel project of its own next to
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

The website does not link it for now: the demo stays live at its own address,
and `SITE.demo` in `website/src/lib/site.ts` keeps the url for when a link comes
back.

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
- Domain `demo.getgoodboy.dev`, with the DNS record Vercel asks for.
- Web Analytics on for this project, which serves `/_vercel/insights/script.js`,
  and Speed Insights off. Leave every other environment variable empty:
  anything named `VITE_*` would ship in the bundle.

## Reuse the real components, never rebuild the UI

Every scene should render the real production component the feature uses, fed
with fake props or fake store state. A hand-built copy drifts away from the
real app as soon as either one changes, and it shows.

There are two cases, and each needs a different approach:

**The component is pure props.** `WeightModelRow` works
this way. Read the component's prop type and build fake data that matches it.
Use real branded id casts (e.g. `'x' as Agent['id']`) and real enum values.
Pass it straight in. No store involved.

**The component reads the zustand store.** `SessionOverviewPane`
and `StageBoard` work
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

- `ShellFrame` in `scenes/shellChrome.tsx` (top bar, sessions sidebar,
  footer) is for anything inside a session. Fill it with `seedShellChrome`.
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
scene mounts the real `SessionWorkspace` (session head, **Ask**, page rows that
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
`label` for the walk log, `copy` for the dock note, `instruction` for the dock,
`result` for the line that follows the action, `beat` for the frame it lives in,
an anchor, and two checks. A frame (`DemoBeat`) is another scene loaded in an
iframe of the same server (`?scene=<id>&<params>&theme=<dark|light>`), so every
frame gets a clean store and its own timers. The stage fills the space the page
leaves it and the app fills the stage: a frame's viewport is the stage box
divided by a scale that is the one of a 1280 by 800 app fitted to the box and
never above 1 (`appSize.ts`, `stageFitOf.ts`, measured by `useStageBox`), so the
app is never zoomed: a bigger stage shows more room, not bigger type. Every
group uses the same scale. With no rail the stage takes the whole width, so the
scale is set by the height.
`#<group id>` in the URL opens a group the visitor may open, and anything else
opens Set up (`defaultGroupId.ts`); a hash that names a locked
group is rewritten in place (`replaceState`) to the first open group, a page
load on a finished group is rewritten in place to the group where the story
stands (the first open one, or Get Goodboy once every group is done,
`useAutoAdvance`), and a
hash that names no group is rewritten in place to the group shown (on load the
one it opens, later the one already on screen). Every
group the visitor picks adds a history entry (`pushState` in `useChapterHash`),
so Back moves to the group before and never leaves the site.

The top bar holds the position: five ticks (`DemoTicks`, a `tick` word per
group in `demoGroups.ts`: Set up, Hand off, Decide, Steer, Ship), then Hide hints,
Restart and the theme switch. There is no rail, no chapter title and no footer
navigation around the app: the page is the top bar, the stage and the dock. A
done tick carries a check, the open one is selected, a locked one is muted. Each
tick names its group and its "n of m" count to a screen reader, and a hidden
`h1` carries the group title. Get Goodboy joins the ticks as a sixth tick once
every group is done. A tick label never wraps. Below 1280 px the getgoodboy.dev
link leaves the top bar, and below 1024 px the Playground word goes and Show
hint, Hide hints and Restart keep only their icon (`DemoTopBar`), so every tick
and Get fit from 768 px up. Keys still move between groups (`useDemoKeys`).

The path is sequential (`hints/groupAccessOf.ts`). A group is `done` once all its
steps are, `locked` while a group before it is not done, and `open` otherwise;
the first group is open from the start. A locked
tick is muted and `aria-disabled`: a click does nothing and it preloads nothing.
A done group stays open to
replay: its tick keeps its check, and a press on it (or the arrow keys, or Back) resets that
group only and plays it again in a fresh frame (`onReplay`); the groups after it
that are not done lock again until it is done. A hash that names a locked group
opens the first open group. Get Goodboy is locked until every group is done.

A group moves on by itself (`useAutoAdvance`). The moment its last step is
credited (`isDone` of `stepsOf`, the same tick as the last result line), the
header keeps that step's result and the frame stays live with nothing over it
(the coach and the ring of the next step stay hidden while the result is held,
even when the next control is already on screen, so the result line is always
read before the next hint draws);
after the step's dwell (`dwellOf`, 2 seconds today) the playground opens the
next group that is not done, or Get Goodboy, the way Next does: the hash gets a
history entry, the tick is selected and the focus goes back to the
playground. There is no card and no click. A press on a tick during the dwell
wins: the timer is dropped. Under reduced motion the swap has no fade, the same
as any frame swap. Inert frames never take the focus: a directed frame refuses
a programmatic `focus()` while its iframe is `inert` (`guardInertFocus.ts`,
installed with the demo IPC), so a preloaded frame that boots cannot blur the
field the visitor is typing in. A frame that still grabs the focus while it
boots (Chrome lets even an inert or preloaded one do it, with no `focusin` on
the playground) is caught on the window `blur`: the stage gives the focus back
to the playground. While a step runs after its press, the dock shows the step's `progressCopy`, else its `progress`, as a
`role="status"` line below the frame, and the Show control note is held back. The outline and the dock wait for the
320ms crossfade of a frame swap to end, so a hint never lands on the frame
that is fading out.
Restart clears every group and goes back to the first step of Set up. The top bar's
left side holds the logo and a getgoodboy.dev link back to the website (both
carry the current `?theme=`). The download lives only on the Get Goodboy
screen (`DemoClosing`) and follows the visitor's system (`currentPlatform`,
`closingCopyOf`): Download for macOS, Download for Linux, or on Windows a note
that Windows is on the way and no button. Its link carries the current
`?theme=` (`downloadHrefOf.ts`), and a ghost Star on GitHub link, the one the
phone page uses, sits beside it, with a ghost Replay the demo that restarts
from Set up. Above them the screen recaps the five groups, one
quiet done `WorkNode` (a bare check) and the group's `outro` (`demoGroups.ts`) per row. While Get
Goodboy is open the top bar drops Hide hints and Show hint, and its tick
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
(`demo/director/demoTimelines.ts`: `story-bring` and `story-start` share
`storyStartTimeline`, then `story-direction`, `story-plan`,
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
one agent at a time, squeezed to 3 seconds from the click by `capCues.ts`: the Lead thinks and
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
screen until then. A step counts as done only when its played run has written its final state (Start: the open question exists), so a group never finishes mid-run. A group that continues the same story (`isContinuation` in `demoChapters.ts`: Set the direction and Guide the work) keeps the live frame when the visitor moves on right after finishing the one before (`carry` in `useBeatPlayer`), so the run just watched is not reseeded; a direct entry, a replay or Review and ship loads the scene's own seed. The story-start and story-direction frames install both the direction and the plan flows (`installStoryFlow.ts`) for that reason. Inside a group nothing moves on by itself: the visitor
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
notice through the undo toast bridge instead (`demoExitNotices.ts`). A timeline's `setup` swaps the store actions a flow needs for local simulations that change the real store only as their simulated step lands. The demo tells one story, HBL-412 (retried webhooks post a second credit), in five groups and eleven presses, one tick each for Set up (Sign in, Create, Connect), Hand off (Start), Decide (Answer), Steer (Review plan, Send to planner, Approve) and Ship (Start fix, Apply fix, Force push); the copy of every step is in `demo/hints/`, the story's own text in `scenes/story/storyContent.ts`.

Set up is `story-bring` (`StoryBringScene.tsx`, `useStoryBring/`, `storyBringIpc.ts`, `hints/setupHints.ts`): the real setup wizard seeded by `seedWizardScene` with Claude signed in, Codex not signed in and no workspace. It takes three presses. Sign in on Codex adds the second agent, and the engine presses Continue itself after 800ms (`chain`). Create workspace makes Harborline from payments-api, ledger-core and notify-relay (the scene picks the folder when Workspace opens), and the engine presses Connect Linear or Jira on First session after 900ms, so Your tools opens with GitHub and GitHub Issues Ready. Connect on Linear opens the product's own `LinearConnectSteps`; the scene then types `STORY_EXAMPLE_KEY` into the real key field in pieces (`typeExampleKey.ts`), the product's own debounced check runs `linear_validate_connection`, `storyBringIpc.ts` answers it after 900 ms with dana@harborline.dev on the harborline workspace (any other key gets the real error), and 700ms after Linear reads Ready the scene lands on Tasks by itself. The step shows its progress line ("Goodboy checks the demo key with Linear") until the wizard is gone. Landing runs `landOnTasks.ts` under the still opaque wizard, waits until all `STORY_TASK_COUNT` rows are in, then fades the wizard onto the list with HBL-412 open, the same picture Hand off opens on, so the hand over to the next group shows no jump. Hand off is not a continuation: it loads its own frame.

Hand off is `story-start` (`StoryStartScene.tsx`, `useStoryStart/`, `landOnTasks.ts`): it opens where Set up lands. The scene runs `landOnTasks.ts` at once, so `seedStoryWorld` (stage `tasks`) seeds Harborline with Claude, Codex, GitLab, Sentry, Slack and Linear connected (`storyBindings.ts`), `installStoryFlow` installs the story's simulations, and the Tasks studio opens on HBL-412 through its record key, so the pane with the real Start button is already open. Tasks is the product's own page fed by the scene's provider answers (`storyIpc.ts`, `storyTasks.ts`: three Linear issues, GitHub payments-api #318 and ledger-core #96, GitLab notify-relay !44 and !41, Sentry PAY-API-7K1 and LED-CORE-3QD, a #payments and a #releases Slack thread); `storyWorld.ts` seeds the arrivals so the Sentry error and the #payments thread carry the new mark, the view preference to all tasks, and resets this workspace's saved kind and source filters. The one step, Start, is one press: Start on the pane of HBL-412 opens the real New session page with the brief drafted from the issue, the dock says "Goodboy fills the brief from HBL-412" and the engine presses the Start of that page itself after 800ms (`chain` in `bringHints.ts`, run by `createHintEngine.ts`; the report carries `isChaining` while it waits), which runs the `installStoryDirection.ts` simulation; the session opens on its Overview, where Needs you holds the planner's question. The two branches of the story answer `worktree_status` from `storyWorktrees.ts`, and the seed reads their pull requests with the app's own `refreshSessionPr`, so neither branch shows a failed read (`StorySessionScene.test.tsx`). Start targets the pane only while HBL-412 is the open task; otherwise (another task opened, or Escape closed the pane) its way back is the HBL-412 row (`recoveryAnchor`). A scene can fail a command on purpose through `demoIpcRejection` (`demo/director/demoIpcRejection.ts`): the demo boundary passes that error to the caller instead of falling back, which is how a wrong Linear key shows the real error. The Tasks pane has no Related items, so HBL-412 does not link to the Sentry error.

Set the direction is `story-direction` (`StorySessionScene.tsx` with the `asking` stage): the same session already at the planner's question, which is where the Start of the previous group ends. In the playground that Start plays instead of landing there. `installStoryDirection.ts` swaps `openSessionDraft` so the brief the product drafted from the issue is cleared and written back in steps (`storyBriefCues.ts`: title at 100ms, the sentences up to 600ms and the draft ready at 700ms; the product shows no drafting state, so the box stays empty with its own Start disabled until the first text, and pressing Start early stops the writing). It swaps `startSessionFromDraft` for a local one that seeds only the shell (`seedStoryShell` in `storyWorld.ts`: the session, its mounts and the Lead holding the brief) and plays `storyStartCues.ts`: the Lead thinks, its text streams, the Planner joins the tree (its delegation takes the handoff time as `createdAt`, so its card sits after the brief and never lands above it), the view follows it, it thinks, runs its search, explains, and the open question is written last. The Lead and the Planner belong to the payments-api branch (`castAutoScene.ts`), so the board shows their work on that branch and never opens a Not on a branch group that vanishes when they stop, and the Planner settles 300ms before the question lands and the session Overview opens, so the running count in the top bar changes in a frame of its own. Every cue list of the story runs through `capCues.ts`, so no wait is longer than 3 seconds (`WAIT_CAP_MS`): the start, the answer hand off, the Auto run and the plan revision keep their order and run faster, and the dock names what is happening meanwhile. In that same cue `showOverview.ts` moves a visitor who is still on the Planner to the session Overview, because a question takes its answer only on its tile in Needs you (`directionHints.ts` points at that tile, and the Planner page reads it with an Answer button). The cue that writes the question also picks its recommended answer (`pickStoryAnswer` in `storyWorld.ts`, the product's own answer draft), so the only Decide press is Answer. `seedStoryAsking` stays the instant seed of the `story-direction` scene and opens on the Overview too, with the same answer picked. It also swaps `answerOpenQuestions` for `createStoryAnswer.ts`: the answer starts the handoff (`limitsHandoffCues.ts`: Claude hits its limit, the decision note records the move, Codex runs a read and returns the plan as an artifact), and the plan lands in the session once the reply ends (`registerStoryPlan.ts`).

Guide the work is `story-plan`: the same session after the handoff (`applyStoryAnswer.ts` replays the cues at once), on the Overview with Review plan in Needs you. The first step presses that button (`reviewPlanAnchorOf.ts` marks it), which in the product lands on the Lead; `installPlanReview.ts` wraps `navigate` once (from `installStoryPlan.ts`) so that landing also opens the plan drawer until the plan is approved, unless the caller or an open tool drawer already holds the drawer. A visitor who closes the drawer and goes up to the Overview is sent back through the same Review plan button (`recoveryAnchor` of the plan steps). The plan drawer is the real one. The comment on the test paragraph is already written when the plan lands (`registerStoryPlan.ts` adds it as a draft artifact comment), so the drawer opens with Send to planner ready and the steps are Review plan, Send to planner and Approve and build. `installStoryPlan.ts` swaps `sendTurn`: a comment to the planner runs `storyRevisionCues.ts` (a Codex reply with plan v2, which adds the simultaneous retries test, then the comment turns addressed through the send's `onSettled`), and `Approved plan v2.` runs `storyWorkCues.ts` (a Codex implementer in payments-api and a tester that reads and runs the checks in ledger-core without changing its files; `castAutoScene.ts` retells the delegations of the shared Auto seed). Nothing in the story opens the pull request: dana-r did, before the review checkpoint.

Review and ship starts on `story-review` (`StoryReviewScene.tsx`, `storyReviewSeed.ts`): the real Branch page of the resolve seed cut down to one comment from nadia-p on a pull request dana-r opened, with the real fix drawer open on it. `installStoryReview.ts` runs the resolve simulation (`installResolveActions.ts`, `resolveFixCues.ts`), opens the comment drawer the moment the fix starts, so it swaps in with the fix drawer closing and nothing opens late, and closes it on Apply fix and, in the same move, records the clean applied rebase run, refreshes `worktree_status` and opens the real Force push confirmation (`openStoryPushConfirm.ts`), so the Branch page lands already reading Rebased on main with the branch Diverged from origin and no longer behind main, and no banner is inserted above the title while the visitor reads. `worktree_status` answers by phase (`storyReviewGit.ts`): three behind main, then rebased and diverged from origin. `rebaseBranch` stays swapped for a visitor who presses Rebase on main first: it waits 1.5 seconds (`waitDemoMs.ts`, cancelled by the run scope), then records the same run; `pushBranch` waits 1.5 seconds under the product's Pushing state, lands the push, publishes the drafted reply and closes the accepted threads one by one, 300ms apart. The storage cleanup is no longer a step of the story: `demo-storage` (`scenes/demo/DemoStorageScene.tsx`) stays reachable by link, the real Storage page with the three safe folders of older archived Harborline branches and the story's own folder in use; `installStorageActions.ts` opens the removal confirmation and swaps `removeStorageFolders` for a timed local removal that drops the three folders and sets the outcome notice.

A hint can name the controls its step does not want pressed (`isBlocked`): the guard stops a click, Enter or Space on them, so one press moves a step. `isOtherControl` spares any control that carries a `data-demo-anchor`; the Set up and Hand off steps block every control and every Tasks row (`isAnyControl` and `role="option"`) except the step's own target, so no other tool, task or setting can end the group early. A step with a `progress` line shows it in the header between its press and its result. The scene hides the Run started and Session started toasts of a directed frame, so a toast never sits under a coach mark. `&theme=dark`
now forces dark the same way `&theme=light` forces light, so a frame never
follows a stored preference.

Keys inside a frame: a directed frame registers `palette.open` (Cmd+K) and
`search.open` (Cmd+Shift+F) and `find.view` (Cmd+F, the Browser's bar or else the page bar) itself, through `scenes/useSceneShortcuts`, since `App`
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
Monitoring snapshot (`installDemoMonitor.ts`). Start on a plan, and any next
step that spawns an agent, runs `createSimulatedSpawn.ts`: it adds the agent to
the session, opens it and streams a short reply, and a timeline that has its
own spawn (Auto) keeps it for its session.

A group carries an ordered list of hints (`demo/hints/`, typed in
`demoHintTypes.ts`), and each one is a step: an id, a `label` (the walk log), the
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
(`copy`, `instruction`, in `hints/demoHintTypes.ts`): the engine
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
loses its note, and the stage sends it `play` and `hints` again. The guide
never draws a sentence inside the app frame. The stage draws one 2px outline on
the target through the stage scale (`DemoCoachMark`, the only layer inside the
stage, never taking a click) and the sentence sits in a dock below the frame
(`DemoDock`, a fixed 64px slot so the frame never resizes when a sentence comes
or goes). The dock holds the hint copy, the offer button, the dismiss button, the
Show control button for an offscreen hint, or the working line while a step runs.
There is no tip, no blur, no halo and no pill over the app. The dock note goes away as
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
dock or the held result in the header carries the wait. A control
scrolled out of view gets a note in the dock with Show control,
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

The dock line (`hints/headerInstruction.ts`), shown when no note is open, is always what to do now: the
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
the dock and the header name the work (`hints/visitorCopy.test.ts`).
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

`pnpm e2e` is the check of the playground
([testing.md](testing.md#the-app-is-pressed-in-a-real-browser)). For a picture of
every step, or its layout shift and long tasks, start the mock dev server on 5230,
then run `pnpm demo:walk --out-dir <folder>` (`scripts/demo-walk.mjs`). It
presses every step's control in headless Chrome, as a visitor would, and saves a
coach and a result picture per step plus `walk-<size>-<theme>.json`. Before each
press it re-reads the control until the ring holds still and the control is
enabled, and after the one press of Hand off (`bring-start`) it waits for the
New session draft to hold the story's full brief, which the chain below
presses on its own. It reads the dock (`[data-testid=demo-dock]`), the ring
inside `demo-coach-mark` and the five ticks (`nav[aria-label="Playground
groups"]`), and it watches layout shift and long tasks in every frame with a
`PerformanceObserver` installed before the page loads. A step fails
when its coach never shows, its ring never holds still on a usable control, its
result never shows, its group's last step never moves on to the next group,
a guide layer is drawn inside the app frame, the dock covers any of the frame,
its layout shifted by more than 0.05 or one task ran longer than 200 ms
(a shift in the 500 ms after a press does not count, as the browser rules for
layout shift say)
(`scripts/lib/demoStepProblemOf.mjs` holds the limits). When the point at the
ring centre is not a control, the walker presses the smallest control inside the
same anchored block and fails the step. A step that fails on layout shift prints its five largest sources
(node, previous and current rect, and the milliseconds from the press) and saves
them in `<n>-<step>-shifts-<size>-<theme>.txt`; `walk-<size>-<theme>.json` keeps
the top eight per step in `shiftSources`, and `resultTrace` keeps the header and
coach copy over time. A shift counts whether or not it follows a press. The summary line prints the fallback
count, which is zero on a green walk. `--theme
light` the light theme, and `--only fix-start,fix-push` keeps the pictures of
those steps while it still walks every step before them. `--stop-after
fix-push` ends the walk after that step, with no closing picture, `--clip
8,64,1420,824` saves each step picture as a WebP at quality 80 cut to that box
(x, y, width, height in CSS pixels), the shape a changelog picture takes, and `--base
http://localhost:5251` walks a dev server on another port, such as the one of
an older tag. The exit code is 1 when a step failed.

While a hint points at something on screen, only the outline marks it: nothing
dims, blurs or recedes, and the top bar and the app keep full strength.
The anchor report carries only the target rectangle, with no region, opened-result or chrome rectangles. A control
below the fold or cut by an edge is scrolled to the centre of its pane once per
hint (`scrolled` in `createHintEngine`) before it is lit, and the report follows
scroll and resize, so the outline stays aligned. A hint with no visible anchor
(a control that could not be scrolled in) shows no outline and offers Show
control in the dock. The frame reports `isClicked` once the visitor pressed the
control, and the outline and the note lift then, and on Escape or when the step
is done.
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
until the visitor presses somewhere else or it closes. The engine never
scrolls to the next control while a result is open; Show control still does.

No fast click can skip a step. While hints are on, the frame stops a trusted
click, Enter or Space on the control of a later step (the anchor of a hint after
the active one, text fields apart) and reports `blocked` for the active hint. The
stage then shows its coach again, even if it was dismissed, with a short pulse
(`pulse` in `CoachMark`), and for 2.4 seconds the dock adds "Follow the
outlined control first." under its copy while the ring blinks once. The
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
A group switch answers at once: the tick is selected, and `DemoStageLoading`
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
(HBL-412 first, from `scenes/story/storyIssues.ts`). The `story-bring` frame
reuses the wizard, ends on the Tasks page with HBL-412 open instead of its
first session, keeps the app frame `visibility: hidden` under the wizard until every task row is in (`isListed` of `useStoryBring`), so no source group lands above another one in a layout shift the visitor never sees, and Start session of the Tasks pane opens the real New session page;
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
`scenes/flow-audit/` covers the open questions cluster, the transcript and the
command palette over one Harborline session. `?scene=open-question-prose` shows one blocking question the agent
asked in prose, with an answer written under it and **Send as message** beside
**Answer** (`scenes/flow-audit/OpenQuestionProseScene.tsx`).

The README and feature-area guide docs are captured from these scenes. The
`brand-*` scenes in `scenes/brand/` tell one Harborline story (issue HBL-412,
branch `hl/fix-duplicate-credit`, payments-api #318 and notify-relay #57, with
ledger-core only read), and `scenes/brand/canon.ts` holds the names and numbers
every picture shares. Add `&brand=1` to skip onboarding and hide the toasts a
browser tab raises. The README images live in `docs/readme/`: seven dark glass shots, one per
feature, shot from the scenes in the table under Glass shots. The
feature-area guide images live in the public
[goodboy-media](https://github.com/akhayam99/goodboy-media) repo, as dark and
light `.webp` pairs. The website home page shows the app through captures, the files
`website/public/home/cap-<name>-<width>.avif`, each at the widths the page
shows and none over 100 KB. Every other product view on the site is a React mock. Which capture sits
where, and how it is cropped, is in `website/README.md` under Product views.

### Glass shots

`scripts/glass-shots.mjs` (`pnpm site:shots`, or `pnpm site:hero` for the hero
alone) makes every README image and every home capture in one pass, all in the
dark theme, from the mock dev server (`--base <url>`, `GOODBOY_SHOT_URL`, else
`http://localhost:5230`). `--frozen-at 2026-12-15T14:03:00` fixes the page
clock, so the calendar week and the meeting report keep the same days from one
run to the next. `--out-dir <folder>` writes `docs/readme` and
`website/public/home` under `<folder>`, and `--keep <folder>` saves the pass 1
PNGs. The hero is the whole app window with the glass
material on, floating on a procedural wallpaper, like a macOS window on a
desktop. Every other shot is one page of the app, framed as a rounded glass
panel on the same wallpaper, with no sidebar and no settings nav:

- Pass 1 loads the scene in headless Chrome at 3x with a transparent page. Before
  the load it stores the glass material and the dark theme, and after it sets
  `data-vibrancy`, `--titlebar-inset` (room for the traffic lights) and a
  transparent root, the same as the `desk-glass-*` scenes, so the sidebar, top
  bar and footer keep their alpha. It also sets the shell canvas to 38 percent
  and a pane fill to 84 percent, so the wallpaper reads through the gaps
  between panes. A scene that wraps the app in a full-window `bg-background`
  box, like the calendar scenes, gets that box made transparent too, or the
  shell turns black. A short script (`scripts/lib/glassHeal.mjs`) then answers
  `worktree_status`, marks the pull request read done for a mount the scene
  left unread, and presses **Read the branch again**, since a scene that does
  not answer them shows a loading bar and then a failed branch read.
  `feature-shots.mjs` runs the same script after the load and before its
  clicks, and stops when a "Couldn't read" row is still on screen. Chrome drops
  the alpha channel when a media emulation is set, so pass 1 sets none.
- A feature shot measures the page it keeps (`sheetRegion` in
  `scripts/lib/glassSteps.mjs`): one pane, or two for the calendar. The settings
  shots first hide the settings nav and its back row, so the page takes the
  width. The crop ends above the first line of text that the bottom edge or a
  fade would cut, so no row is cut in half.
- Pass 2 composes in Chrome at the same scale: the sharp wallpaper, a blurred and
  tinted copy of it clipped to the window or panel (the chrome shows it), the
  pass 1 picture on top, a hairline rim, a soft shadow and a 12 px radius (14 px
  for a panel). The hero adds three traffic lights; a panel has none. The margin
  is 7 percent of the canvas width at the sides and 5 percent at the top and
  bottom.
- One wallpaper is drawn in `scripts/lib/glassBackdrops.mjs`, at 4K: layered
  blurred ridges under a soft glow. It has two palettes: `site`, a muted
  teal-slate that fits the page, and `readme`, a muted slate blue. Each shot
  writes both: the README file with the `readme` palette and the site files with
  the `site` one. Nothing is downloaded.
- README files are encoded with `cwebp` at quality 93 and `-sharp_yuv`, so colored
  text keeps its edge, and their pixels are never resampled. A site file is scaled
  to each width in `website/src/lib/captureWidths.json` with `ffmpeg`, then encoded
  with `avifenc` in full color (4:4:4, 10 bit) at the highest quality that stays
  under 100 KB. `scripts/lib/siteCaptureFiles.mjs` finds that quality. Install both
  with `brew install ffmpeg libavif`. The hero window is 1640 by 1120 in a 1906 by 1244 canvas, so its README file is
  5718 pixels wide. A feature shot is as wide as its page, about 1160 canvas
  pixels at 3x.
- `--keep <folder>` saves the pass 1 and the composed PNGs. Name the shots to
  shoot a few (`pnpm site:shots team weight`). Look at every file before
  keeping it: no error row, no empty pane, no real name.
- A shot sets `scale` 4 when its page sits beside the text on the home page
  (`workspace`, `team`, `report`, `review`), so the narrow file stays sharp.
  `selectorRegion` crops to one element, like the comment drawer. On the home
  page those four sit beside their text and alternate sides; `weight` and
  `calendar` run past the page edge, and the phone crop keeps what matters.

| Shot        | Scene                          | Step                                                          |
| ----------- | ------------------------------ | ------------------------------------------------------------- |
| `hero`      | `hero-desk-glass`              | none                                                          |
| `workspace` | `hero-desk`                    | scrolls the session pane to Projects, at 4x                   |
| `team`      | `hero-chat`                    | keeps the Lead chat pane                                      |
| `weight`    | `settings-providers`           | hides the settings nav, scrolls to the models                 |
| `report`    | `artifact-report`              | scrolls to the top                                            |
| `review`    | `resolve-item`                 | crops to the comment drawer, at 4x                            |
| `calendar`  | `calendar-meeting-report`      | keeps the week and the open meeting                           |
| `desk`      | `hero-desk`                    | keeps the session pane                                        |
| `board`     | `board-shell`                  | none                                                          |
| `agents`    | `agents-trace-10-running-dark` | hides the Next step dock, pins the card under the head, at 4x |
| `files`     | `branch-files`                 | keeps the file tree and the diff                              |
| `context`   | `context-drawer`               | none                                                          |
| `spend`     | `u26s-impact-spend`            | none                                                          |
| `workflows` | `frame-studio-workflows`       | none                                                          |

The README names them `readme-<name>-dark.webp`, `calendar` is `meetings`. The last six are guide
shots: they have no `readme` file and only write the site files.
`hero-desk-glass` is a Lead session with three agents, two done and one
reviewing, a test run in the terminal below and the changes on the right, and no
browser. Changing the window or the step of a shot changes the size of its file:
update `width`, `height` and `bw` in `website/src/lib/HOME_HERO.ts`,
`website/src/lib/TOUR_CAPTURES.ts` or `website/src/lib/GUIDE_CAPTURES.ts`, and the crop for a phone. Delete
the old sizes from `website/public/home` when a size changes.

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
- `--click "Commits,Sort"` clicks, in order, the buttons, tabs, links or `role="button"` rows whose text starts with each name, after the scene loads and before the capture. It shoots a state a scene does not open by itself, such as a second tab or an open picker. A name that matches nothing stops the run.
- `--hover "<css selector>"` moves the pointer to the center of the first match, after the clicks and before the capture. It shoots a tooltip or a hover card the scene does not open by itself, such as the label of the Now pill in the top bar (`--hover '[data-now-limit]'`).
- `--scroll "<css selector>"` scrolls the first match to the top of the window, after the clicks and before the capture. It shoots a pane the scene stacks below the first screen, such as the activity log under the session overview (`--scroll 'input[placeholder^="Search entries"]'`).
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
recipe and come from `pnpm site:shots`. Each finished figure moves to the version of the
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
