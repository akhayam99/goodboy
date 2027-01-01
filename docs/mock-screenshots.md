# Mock screenshots

> **Read this when** you need a picture of the app with fake data that looks
> lived in, or you turn on mock mode to look at a screen in the browser. **Not
> for** proving behavior, which lives in harness tests
> ([testing.md](testing.md)), or adding a scene
> ([recipes/mock-scene.md](recipes/mock-scene.md)).

Every published picture follows one rule: real components, fake data, never an
empty state, never a real client or project name. Scenes serve pictures and
tests: the accessibility suite mounts and scans every scene, and a scene with
clickable writes is clicked by its twin test.

- [scenes.md](mock-screenshots/scenes.md): read it when you look for the scene
  that already shows your screen, or need a frame, a seed or an answer for a new
  one.
- [guide-figures.md](mock-screenshots/guide-figures.md): read it when you shoot
  or reshoot a picture of a guide or the README.
- [changelog-pictures.md](mock-screenshots/changelog-pictures.md): read it when
  a changelog entry gets a before and after picture.
- [demo-site.md](mock-screenshots/demo-site.md): read it when you build or
  deploy demo.getgoodboy.dev, or something must not reach the public bundle.
- [demo.md](mock-screenshots/demo.md): read it when you change what a visitor of
  the demo sees: its groups, top bar, story and steps.
- [demo-engine.md](mock-screenshots/demo-engine.md): read it when you change how
  the demo plays a scene, draws a hint or counts a press.

## Take pictures from the browser, not from the app

For a picture, don't launch the real `.app`. A second instance fights the
installed one over window focus and the same bundle identifier, and the webview
of a development build can keep showing old content while the served source is
already new. This is about pictures only: to check that a built app starts,
follow [testing.md](testing.md#manual-release-gate-the-window-must-appear).

Run `VITE_PORT=5230 pnpm dev` in `apps/desktop` and open `http://localhost:5230`
in an ordinary browser. Every screenshot script expects that one port. Without
`VITE_PORT` Vite uses 1421, the port of `tauri.conf.json`'s `devUrl`, which no
screenshot script reads. The app's own code only needs the Tauri runtime when a
component calls `invoke()` directly. The mock scenes never do, so this works as
is. The browser's own devtools (console, network, DOM) also let you see things
the Tauri webview hides.

## Turn on mock mode

- Set `VITE_GOODBOY_MOCK=1` in the shell that starts `pnpm dev`, or put it in
  the gitignored `apps/desktop/.env.local`. Vite reads either form before the
  app starts.
- `apps/desktop/src/shared/lib/mockMode.ts` exports
  `MOCK_ENABLED = import.meta.env.VITE_GOODBOY_MOCK === '1' && import.meta.env.MODE !== 'test'`.
  The test-mode half is not optional. Vitest reads the same `.env.local`.
  Without that half, every suite that renders `App` gets a mock scene instead.
  It then fails in a way that looks like a regression in the feature under test.
- `main.tsx` checks it once, outside any component, when it decides what to
  render at the root: `MOCK_ENABLED ? <MockEntry /> : <App />`. `MockEntry`
  (`MockScene/MockEntry.tsx`) loads through `lazy()` behind a `Suspense` and
  lazy-loads either the phone page or `MockScene`, so the scenes and their seed
  data are a separate chunk that a production build never fetches. `App.tsx`
  itself has no mock branch, so a hot-reload never has to reconcile a different
  hook count between the two.
- Before it renders, `main.tsx` takes `mockRuntime()` from the scene chunk
  (`installMockRuntime.ts`) and hands the in-memory chat and ask backends and
  the mock fixtures to `installBackends` (`app/installBackends.ts`), which
  registers them (`registerChatBackend`, `registerAskBackend`,
  `registerMockFixtures`). Production code starts on the Tauri backends and
  reads no fixture; no in-memory backend, seed or fixture is in the main bundle.
- `MockScene` (`apps/desktop/src/app/components/MockScene/`) reads a `?scene=`
  query param and renders one of several scene components, one per screenshot.
  To add a scene, follow [recipes/mock-scene.md](recipes/mock-scene.md).

## Reuse the real components, never rebuild the UI

Every scene should render the real production component the feature uses, fed
with fake props or fake store state. A hand-built copy drifts away from the real
app as soon as either one changes, and it shows.

There are two cases, and each needs a different approach:

**The component is pure props.** `WeightModelRow` works this way. Read the
component's prop type and build fake data that matches it. Use real branded id
casts (e.g. `'x' as Agent['id']`) and real enum values. Pass it straight in. No
store involved.

**The component reads the zustand store.** `SessionOverviewPane` and
`StageBoard` work this way. `useAppStore` is a bare `create()` store: no
`persist` middleware, and no Tauri side effect on `setState`. So it is safe to
fill it directly:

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
(`useAppStore((s) => s.foo[id])`), then every hook those call in turn, not only
the top-level props. If a hook one level down needs a key you didn't fill,
nothing crashes. It quietly renders empty, and that looks like a bug in the
component instead of a gap in the mock.

## Traps of a scene

- **Every "role" badge goes through `classifyAgent`.** The `agentKindOverride`
  entry for the agent id wins, then `agent.kind`, then the agent name. Setting
  `kind: 'implementer'` on the agent is enough. Functions that take
  `agentKindOverride` as a parameter (`sessionSpendByAgent`,
  `buildTimelineGroups`) read what they are given, not the store.
- **Provider/model routing badges** fall back to `run.modelOverride` /
  `run.providerOverride` on the `Agent` object when the
  `agentModelOverride`/`agentProviderOverride` prop maps are empty. Use real ids
  from `packages/core/src/providers/*/catalog.ts` (e.g. cursor's
  `composer-2.5-fast`, codex's `gpt-6-astra` or `gpt-5.6-sol`), not made-up
  strings. `RoutingLabel` and the model picker look up their labels in that
  catalog.
- **Fan-out / sub-agents** in the workflow detail come from `sessionPhaseRuns`:
  an agent with `parentAgentId` set is a child of that step. `RunGraph` numbers
  it (`2.1`, `2.2`) and draws it one step in under its parent. You don't compute
  or render that yourself.
- **Mounting anything that calls `useToast` on its own throws
  `useToast must be used inside ToastProvider`.** `main.tsx` renders `MockScene`
  in place of `App` under the `MOCK_ENABLED` gate, so a scene never inherits
  `App`'s `ToastProvider`. A scene that renders such a component wraps itself in
  `ToastProvider`.
- **`AppShell` already has a `leftRail` slot.** You need no layout code to add
  the places rail to a scene. Pass the component into that prop.
- **A fixed timestamp drifts every day.** The UI measures elapsed and relative
  times against the real clock, so a literal `'2026-08-25T17:57:00.000Z'` reads
  as a step running for days. Wrap every seeded instant in `sceneClock`
  (`apps/desktop/src/app/components/MockScene/sceneClock.ts`):
  `clock.iso({ at })` and `clock.ms({ at })` shift it so the anchor lands on the
  moment the scene loaded, and the gaps between events stay exact. Files that
  share seed data use the same anchor. The anchor must be at or after the latest
  instant its clock shifts, including instants computed from a seeded one, or
  events land in the future. A grep for ISO literals misses dates assembled at
  runtime, so also search the scene for template literals such as
  `${DAY_TWO}T10:05:00.000Z`, date-only constants such as `'2026-09-17'`,
  `Date.UTC`, `new Date(` with numbers, and arithmetic that adds minutes to a
  seeded NOW. A scene built on `Date.now()` needs no clock.
- **A studio can reach `invoke()` through a hook you never render.** The rule
  above says the render must never depend on the Tauri runtime, and
  `ImpactStudio` keeps it. Its `useImpactMetrics` queries the database directly,
  fails, and catches its own error. The provider scope the scene opens on
  renders nothing from it. Filling the store cannot reach that hook, because it
  does not go through a store action. When a scene mounts a studio, open it on
  the scope whose panels read from the store. Check the console before you trust
  a screenshot that looks full. `?scene=impact-deleted` fills every panel
  instead: it answers the Impact queries through `mockIPC`
  (`impactDeletedSeed.ts` matches each SELECT by its text) and seeds the deleted
  sessions into `dormantSpend`. Capture it without `&brand=1`: the brand chrome
  pins the Home Spend card to a fixed figure that ignores deleted sessions.

## Capture the actual image, not a browser-pane screenshot

The screenshot tool of an interactive browser pane adds its own chrome (a tab
badge, capture-indicator artifacts), and it caps the image at a smaller size.
For the file that gets committed and posted, run headless Chrome from the shell
against the same localhost URL:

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
fixed vocabulary: the names of rule 10 in [AGENTS.md](../AGENTS.md), and the
four people of `BRAND_PEOPLE` in `scenes/brand/canon.ts`. The story they share
is in [website/README.md](../website/README.md#one-invented-world). Include at
least one "hard" task among the fake ones (a rate-limiting bug, a rounding bug),
not only trivial ones. If every task looks easy, the product looks like it's
only for easy tasks.
