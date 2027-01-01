# The scenes that exist

> **Read this when** you look for the scene that already shows your screen, or
> need a frame, a seed, a database or an answer for a new one. **Not for** the
> steps to add one ([recipes/mock-scene.md](../recipes/mock-scene.md)) or the
> demo ([demo.md](demo.md)).

`apps/desktop/src/app/components/MockScene/` holds one scene component per
screenshot. Each one is registered by its id through the `scenes/u*/`,
`scenes/surfaces/*/` and `scenes/hero/` globs
([recipes/mock-scene.md](../recipes/mock-scene.md)) and filled from
`apps/desktop/src/app/components/MockScene/mockFixtureData.ts` plus its own seed
module. Read `scenes.txt` before you build anything. The surface you need is
often already there, and the keys are the `?scene=` values. The scenes cost
nothing at runtime when `VITE_GOODBOY_MOCK` is unset.

## The list of scenes

The sorted scene list is committed at
`apps/desktop/src/app/components/MockScene/scenes.txt`. The registry discovers
scene maps exported from the numbered scene folders automatically. A duplicate
id reports both source files. An unknown scene id shows an alert and nearby ids;
omitting the scene parameter opens the workspace.

A new scene goes in `scenes/surfaces/<surface>/`, a folder named after the
screen it shows, never after the round that built it. The `scenes/u*/` round
folders are folded at each release: a scene that a surface test or a validate
probe already covers is deleted, the rest move to a surface folder with their
relative imports one level deeper. Before deleting one, list what reaches it:
the scene ids in README and site figures (the figure check fails on an unused
key), the probes in `scripts/validate-scenes.mjs`, and
`node scripts/scene-backed-tests.mjs`. Moving a folder never changes a scene id,
so `scenes.txt` stays as it is.

The scenes listed in `FRAME_SCENES` (`scripts/validateScenesFrame.mjs`) are also
measured by the scene job at three window widths, so changing their layout can
fail the frame probe: [testing.md](../testing.md) → Frame probe.

## The app around a feature

README images always show the app around the feature. Two frames wrap them:

- `ShellFrame` in `scenes/shellChrome.tsx` (top bar, sessions sidebar, footer)
  is for anything inside a session. Fill it with `seedShellChrome`.
- `StudioFrame` in `scenes/StudioFrame.tsx` (top bar and footer) is for studios
  such as Settings, Impact and Tasks. Fill it with `seedStudioChrome`.

- **The shell of a frame.** Every frame (these two, `audit/WorkspaceFrame` and
  the board shell) takes its column actions, studio and overlay layers from
  `scenes/useSceneShell`, which runs the app's own `useAppOverlays`: Board,
  Tasks, Chat, Workflows and Settings in the column work as in the app, Settings
  opens as a page beside the column and **Back to app** returns.
- **Answers of the backend.** A scene that installs its own IPC answers goes
  through `scenes/mockSceneIpc.ts`, which answers editor and browser detection,
  `db_select`, the workflow and budget rule lists and the unread list with an
  empty list, and `db_execute` with no rows touched, when the scene has nothing,
  so Settings and the Branch page open there too. A bare `mockIPC` answers
  `undefined` and the real code crashes on it in a browser, never in a unit test
  that mocks `invoke`.
- **A whole session.** The `shell` scene mounts the real `SessionWorkspace`
  (session head, **Ask**, page rows that move), and a scene that opens a session
  seeds its agents and plans so the overview never stays on its loading
  skeleton.

## Scenes you can click through

A scene whose flow writes can be clicked through, not only looked at. The plan
drawer scenes and the plan scenes of the run page install both helpers.

- **Writes.** `scenes/sceneDatabase.ts` (`installSceneDatabase`) keeps the
  settings rows in memory and answers the live session ids, so **Pin session**
  and **Unpin session** run the real `changeSessionPins` and the Pinned group
  follows (the sidebar scenes seed the pin row too, so a new pin never wipes the
  seeded ones), and a held run's approval writes its rows.
- **Plans.** `scenes/scenePlanEngine.ts` (`installScenePlanEngine`) answers the
  plan flows at the store: an added comment is a draft, **Send to planner**
  marks it sent, runs the planner as a running turn for 1.4s and lands v3 with
  the comments addressed (or answers without a change for the reply-only scene),
  **Save** writes the new text as the next version unless the scene is the
  conflict one, and the next step starts at once. Approving a plan is the real
  `approveWorkflowRunPlan`.
- **`plan-drawer-follow` and `plan-drawer-approved`.** `plan-drawer-follow`
  opens the drawer over the Overview, so **Approve** raises the "Plan approved"
  toast with **Follow the run**; over the run page the toast has no action,
  because the page is already there. `plan-drawer-approved` is the orchestrated
  case: the run has no next step yet, `?approve=1` presses **Approve** on its
  own, and reopening the plan through **Review plan** shows **Approved** with no
  primary.

## Scenes by area

- **States from query params.** Scenes that set a state through query params
  (`&mode=`, `&v=`, `&open=`, `&view=`) live in `scenes/audit/`, one file per
  scene, and share the frame, settings and workspace seeds there. They are
  registered in `MOCK_SCENES` like every other scene. A scene opens a studio
  through the same entrance the app uses (a store opener or a click on the real
  control), never by mounting the studio itself.
- **Onboarding.** The setup and Workspaces scenes live in `scenes/onboarding/`
  and sit in one `ONBOARDING_SCENES` block of `registry/base.ts`, each state
  once per theme: `onboarding-step-<state>-<theme>` for the first launch (six
  agents states, three of the code, three of the first task),
  `onboarding-new-workspace-<state>-<theme>` for the one form,
  `onboarding-home-<state>-<theme>` (list, new, empty), and
  `onboarding-brand-tile-<theme>`. The step scenes share `wizardSceneSeed.ts`
  (Acme web, the plain Acme docs, four agent CLIs) and settle all motion,
  because a headless capture does not advance CSS motion. Two take params
  instead, for the guide figures, whose shots switch theme with `&theme=`:
  `onboarding` opens the real first launch through its open event, with
  `&step=first-session` for the last step, `&agents=` an agents state
  (`looking`, `ready`, `several`, `signin`, `none`, `error`, `outdated`),
  `&code=` what the search finds (`found`, `many`, `nothing`) and `&ws=` a
  workspace state (`none`, `repo` for Acme web, `folder` for Acme docs), and
  `onboarding-home&state=` shows Workspaces in `list`, `new` or `empty`.
- **Settings.** The Settings frames of the default shell are
  `settings-general-pinned` and `settings-providers-rail`; they live in
  `scenes/u21/settings.tsx`. Each mounts `audit/AppFrame` and opens Settings
  through the store. Both use the same places rail through `AppShell.leftRail`:
  `settings-general-pinned` shows Look and alerts, and `settings-providers-rail`
  opens the Claude page in Connections, where provider pages moved, with Claude
  seeded near its limit to show the notice on its page. The audit scenes
  `settings-providers` and `settings-tools` keep their names: with a `provider`
  or `tool` they open that page in Connections (`audit/ConnectionsFrame`), and
  `settings-providers` without one opens This workspace, Models in Settings.
- **Dense captures.** The dense capture fixtures are `rules-teleport`,
  `rules-no-limits`, `rail-ticket-ids`, and `activity-groups` (it opens the
  finished run's `6 steps` count row and then a `subagents` count row). The
  resolver fixture uses `fix-run&live=1&pane=transcript`; add `&flow=recheck` or
  `&flow=follow-up` for its other starts. It builds the provider message with
  the production kickoff and handoff builders and leaves the resolver waiting
  for its first reply. Settings scenes install browser responses for Backup
  previews and permission lists, so those pages do not need a Tauri runtime.
- **One seed, many scenes.** Scenes that share one seed live in a folder, with
  one file per scene, a `fixtures.ts` for the data and a `seeds.ts` that writes
  it into the store. `scenes/flow-audit/` covers the open questions cluster, the
  transcript and the command palette over one Harborline session.
  `?scene=open-question-prose` shows one blocking question the agent asked in
  prose, with an answer written under it and **Send as message** beside
  **Answer** (`scenes/flow-audit/OpenQuestionProseScene.tsx`).
- **Task links.** Task-link controls have three scenes: `task-links` for idle
  chips and visible branch placement, `task-links-hover` for keyboard focus
  revealing unlink, and `task-links-undo` for compound unlink with the Undo
  toast and Activity Re-link. They use the real overview, chip and placement
  components in both themes.
- **The sample Scout.** The standalone `onboarding` scene starts a sample Scout
  (`startSampleScout.ts`): it seeds a Scout session, appends the visitor's
  prompt and streams a reply picked by `sampleScoutReply.ts`, and
  `OnboardingScene` shows that session in the app shell once the setup closes.
  The reply runs on `sampleScoutRuns`: Stop cancels its timers and marks Scout
  stopped, and leaving or reseeding the scene cancels them too.
