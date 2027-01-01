# The demo, how it plays

> **Read this when** you change how the demo plays a scene, answers a command,
> places or credits a hint, or guards a press. **Not for** the story, the steps
> and the top bar ([demo.md](demo.md)).

Every sentence here is the behavior of `demo/director/` and `demo/hints/` in
`apps/desktop/src/app/components/MockScene/`. A scene without `&director=1`
stays static, so pictures and the accessibility suite never see any of this.

## The director

- **Start.** Every beat frame carries `&director=1`. Without that param a scene
  stays as static as before, so screenshots and the a11y suite never see a
  director. With it, `MockScene` mounts `demo/DemoDirector`, which waits for
  fonts and two painted frames, then builds the scene's timeline from the seeded
  store (`demo/director/demoTimelines.ts`: `story-bring` and `story-start` share
  `storyStartTimeline`, then `story-run`, `story-review` and `demo-storage`; any
  other scene gets an empty one).
- **Cues.** A timeline rewinds the seeded state in `prepare` and replays it as
  cues `{ atMs, apply }` against the real `useAppStore`, on a playback clock
  that leaves pauses out.
- **Pace.** A played flow shows the work before the result: the user message, a
  Thinking beat of one to one and a half seconds, the agent's text, its tool
  calls, then the hand-off, with the final state and the coach reveal written in
  the last cue only (`demo/director/cueClock.test.ts` keeps each script inside
  its budget).
- **Text.** Assistant text streams a sentence every 600ms (`TEXT_SENTENCE_MS` in
  `director/textCuesEndMs.ts`). The review fix (`director/resolveFixCues.ts`)
  ends at 4500ms. The run of the story plays in the chat of the Lead, in runs of
  cues that end inside 3 seconds each and never more than two in a row before
  the next press. Tool calls and edits replay what `storyContent.ts` and the
  shared Auto seed already hold. Assistant text marks the live text registry
  first, so it streams through the product's own reveal.
- **Messages.** The frame and the playground talk over `postMessage` on channel
  `goodboy-demo`, version 1, both sides checking origin and the exact source
  window. The frame reports `ready` (seeded and painted, cues waiting),
  `progress`, `complete` and `hint` (a cue's `hint({ text })`, for step hints
  the shell does not draw yet); the playground sends `play` once the frame it
  shows is ready. The frame still answers `pause` and `restart` (a restart
  carries a higher generation, restores the store it had before the first cue
  and drops every report from an older generation), but the shell no longer
  sends them.
- **When a frame shows.** The stage shows a frame only once it reports `ready`,
  keeping the previous one on screen until then.
- **When a run is done.** A step counts as done only when its played run has
  written its final state (Start: the open question exists), so a group never
  finishes mid-run.
- **A story that goes on.** A group that continues the same story
  (`isContinuation` in `demoChapters.ts`: Run the work) keeps the live frame
  when the visitor moves on right after finishing the one before (`carry` in
  `useBeatPlayer`), so the run just watched is not reseeded; a direct entry, a
  replay or Review and ship loads the scene's own seed. The story-start and
  story-run frames install the same flow (`installStoryFlow.ts`) for that
  reason.
- **Who moves.** Inside a group nothing moves on by itself: the visitor drives,
  and the frame changes only when the next step lives in another frame, after
  the result of the step before it was shown; only a finished group hands over
  to the next one by itself. The frame shown is the one named by the step in
  progress (`useDemoHints` returns `beatIndex`; `useBeatPlayer` only loads it),
  so a state earlier than one already reached is never shown again. Several
  steps can share a frame, and then the visitor's own actions in the app move
  the scene (each of the first three groups is one frame, Review and ship has
  two).
- **Replay.** Replay loads the group's frame in a fresh frame and clears its
  progress.
- **A press settles the cues.** A pointer or key press inside a frame settles
  its cues at once (`settle` in `createSceneDirector.ts` applies every cue left
  and reports `complete`), so the scene never writes over the visitor's changes
  and there is nothing to pause.
- **Reduced motion.** Under reduced motion the frame runs `prepare` and applies
  every cue before it reports `ready`, so it opens on the timeline's final state
  (a working run ends finished).
- **A message you send.** In a directed frame `sendTurn` is simulated: it
  appends the user turn, runs the agent and streams a reply through the same
  live text path, so a composer never reaches IPC. Sends and answers share one
  `createReplyRuns` per frame: every run gets its own id, a second reply for an
  agent waits until the first one ends (the agent stays running in between), and
  a timer whose run is no longer active writes nothing. Every reply, queued or
  streaming, and every other simulation (a run step, a review fix, an Auto run)
  registers in the one run scope of `demoRunRegistry.ts` and leaves it once its
  last cue lands. A simulated reply calls the send's `onSettled` when it ends or
  is stopped, so sent plan comments turn addressed only when their own reply
  finishes and go back to drafts when Stop ends it.
- **Restart and Stop.** A restart or a closed frame cancels the pending replies
  and the whole scope before the director restores the store, and a timer from
  an older generation writes nothing. Stop cancels the agent's runs through the
  same scope, and `useFakeTauri` keeps its fake boundary for the whole visit.

## The fake backend

- **One boundary.** A directed frame also installs one demo IPC boundary before
  the scene mounts (`demo/director/installDemoIpc.ts`). A scene's own handlers
  (`useFakeTauri`, `mockIPC`) stack on top of it; the boundary answers settings
  from a local table, accepts writes, answers a few list and status commands,
  and parks every other read until a scene handler can answer it, so a seeded
  store is never wiped and nothing throws.
- **Commands that leave.** Commands that would leave the mock world (`git_push`,
  GitHub writes, links, editor and Finder opens, chat replies) show a calm Demo
  playground notice through the undo toast bridge instead
  (`demoExitNotices.ts`).
- **Simulations.** A timeline's `setup` swaps the store actions a flow needs for
  local simulations that change the real store only as their simulated step
  lands.
- **Studios.** Studios outside the flows answer calmly instead of waiting: the
  demo boundary answers the Impact aggregates, the starred issues, GitHub issue
  and PR lists, the default branch, the monitor snapshot, the folder lookups and
  the search index size (`demoIpcHandlers.ts`, `isEmptyRead.ts`, which only
  matches the Impact queries and never a read that loads the sessions), and a
  directed frame seeds a loaded Context for each session
  (`installDemoContext.ts`) and a quiet Monitoring snapshot
  (`installDemoMonitor.ts`). Start on a plan, and any next step that spawns an
  agent, runs `createSimulatedSpawn.ts`: it adds the agent to the session, opens
  it and streams a short reply, and a timeline that has its own spawn (Auto)
  keeps it for its session.

## Hints

- **The list.** A group carries an ordered list of hints (`demo/hints/`, typed
  in `demoHintTypes.ts`), and each one is a step: an id, the `instruction` (what
  to press, with the name of the control in bold), `working` (each line of the
  work with the check that makes it true; the last true one shows), `limitMs`,
  the `beat` (the frame it needs), an anchor and two checks, reveal when and
  done when.
- **Anchor and checks.** The anchor is a selector inside the frame (an existing
  `aria-label` or role, or a `data-demo-anchor` that only the demo reads), and
  the two checks read the real store and DOM of the frame.
- **What the frame reports.** Once a frame is ready the stage sends it `hints`
  (the group id and the ids of the steps already done); the frame's
  `createHintEngine` re-measures on store changes, DOM mutations, scroll and
  resize in one animation frame, and every 250 ms in case a layout shift or a
  stalled frame hid the change, and works on one step only, the first one not
  yet done, in the authored order: it reports `anchor` (that step, with its
  rect, or `isOffscreen` when a scroll container or the viewport hides it) and
  `tried` (its done check held after its reveal check did).
- **Holding still.** A new step, a step whose control goes from no rect to a
  rect, or a step that switches between its own control and its way back is
  reported only once its control holds still: the same rect on two animation
  frames in a row (`STABLE_FRAMES` in `director/createHintEngine.ts`) and no
  finite animation or transition running on the control or a parent
  (`getAnimations()` on the frame document, so a drawer that slides in after its
  first paint is waited for). A looping animation never holds a hint, and after
  1200 ms (`ARRIVAL_CAP_MS`) the hint shows anyway, so a hint appears once, in
  its final place; a step already shown follows its control on the next frame,
  so the ring tracks a scroll.
- **Order.** A later step is never lit, never armed and never credited early,
  and a press on a later control counts for nothing.
- **What counts as done.** The done check compares against the store as it was
  when the reveal check first held, so data a scene seeds after the engine
  starts never counts as the visitor's action; a reveal check therefore waits
  for its control to render. A step whose control is gone once it is passed (the
  question after Answer, the composer after Add comment) also holds its reveal
  and done checks on the store, so a visitor who went ahead with Hide hints on,
  or answered another way, still gets it credited.
- **A way back.** A hint may name a way back, `recoveryAnchor` and `recovery`
  (`instruction`, in `hints/demoHintTypes.ts`): the engine tries the step's own
  anchor, then the way back, and reports `isRecovering` on the anchor report
  when it used the second; a press on the way back never counts as the step's
  press. While recovering, the dock says `recovery.instruction`. Start uses the
  row of HBL-412 as its way back when the visitor closed the task. A step that
  names its own control (`press`) counts only a press of that control.
- **Generations.** Reports carry the frame's generation and the stage drops any
  from an older generation or another frame. A frame that reports `ready` again
  (it reloaded) loses its note, and the stage sends it `play` and `hints` again.
- **The outline and the dock.** The guide never draws a sentence inside the app
  frame. The stage draws one 2px outline on the target through the stage scale
  (`DemoCoachMark`, the only layer inside the stage, never taking a click) and
  the sentence sits in a dock below the frame (`DemoDock`, a fixed row of 52px
  so the frame never resizes when a sentence comes or goes, and the one live
  region of the page). Before the press it holds "6 of 13"
  (`hints/stepNumberOf.ts`, the only place that counts, over all the groups) and
  the instruction, which stays until the press. After it a dot and the `working`
  line. Past `limitMs` it says "This takes longer than it should. Press
  Restart." A step that is done leaves its last working line there until the
  next control is on screen, then the next number shows (`hints/stepLineOf.ts`
  decides, `RESULT_DWELL_MS` is 0). The dismiss button is there while the
  outline is, and Show control for an offscreen control.
- **When the outline goes.** There is no tip, no blur, no halo and no pill over
  the app. The outline goes away as soon as the visitor presses that control
  (`isPressed`, the press on the very element the hint anchors; a click that
  only focuses the composer keeps it), so it never covers what the control
  opens. The press is reported from the click's own capture phase, before the
  control can go away, so the line of the work shows at once. The press ends
  once the lit control is another one that is still on the page, so a step that
  points back at an earlier control lights it again. A pressed control that
  leaves the page keeps the press until the step is done or its way back is lit,
  so the outline of a step whose press swaps the screen (Create workspace, Start
  fix) is never drawn again over the next screen.
- **Show control.** A control scrolled out of view gets Show control in the
  dock, which sends `reveal` so the frame scrolls it into view once. Before that
  the guide scrolls by itself (`director/createControlScroller.ts`): it waits
  until the control has kept its place for five painted frames, so it never
  pulls against a page that is still opening, and never scrolls again after the
  visitor did.
- **Dismiss.** The coach X and Escape put only the open outline away and keep
  the line (`dismiss` in `useDemoHints`; the next step shows as usual) and H or
  Show hint in the top bar brings it back.
- **Keys from a frame.** The frame forwards the playground keys
  (`director/forwardDemoKeys.ts`, installed by `useSceneDirector`): a keydown of
  ArrowLeft, ArrowRight, h or H inside the frame, with no Cmd, Ctrl or Alt,
  outside a text field and not handled by the app, is dispatched again on the
  frame element and bubbles to the playground, so the keys work after a click in
  the stage. Escape is not forwarded: the app owns it for drawers and confirms.
  Only Hide hints and Show hints in the top bar turn every hint off, and the
  choice is kept in the tab. There is no Skip, as a step the visitor did not do
  would break the story after it.

### On screen

- **Only the outline.** While a hint points at something on screen, only the
  outline marks it: nothing dims, blurs or recedes, and the top bar and the app
  keep full strength. The anchor report carries only the target rectangle, with
  no region, opened-result or chrome rectangles. A control below the fold or cut
  by an edge is scrolled to the centre of its pane once per hint (`scrolled` in
  `createHintEngine`) before it is lit, and the report follows scroll and
  resize, so the outline stays aligned.
- **No visible control.** A hint with no visible anchor (a control that could
  not be scrolled in) shows no outline and offers Show control in the dock. The
  frame reports `isClicked` once the visitor pressed the control, and the
  outline lifts then, and on Escape or when the step is done. The report also
  carries `workingIndex`, the line of the work that holds.
- **The next hint.** When a step is done, `createHintEngine` reports the next
  hint in the same pass, so its outline shows as soon as its control is on
  screen and no timer or entrance wait stands between the page and the outline.
  Only a gate the step names holds it back (`revealWhen`).
- **The result.** `director/createResultTracker.ts` finds the result: what
  appeared in the 450ms after a trusted press (a popover portal whose wrapper
  has no height counts through its visible children), kept until the visitor
  presses somewhere else or it closes. The engine never scrolls to the next
  control while a result is open; Show control still does.

### No press can skip a step

- **The guard.** No fast click can skip a step. While hints are on, the frame
  stops a trusted click, Enter or Space on the control of a later step (the
  anchor of a hint after the active one, text fields apart) and reports
  `blocked` for the active hint. The stage then shows its outline again, even if
  it was dismissed, with a short pulse (`pulse` in `CoachMark`), and the line
  stays the same.
- **Enter.** Enter pressed on no control is stopped the same way while such a
  control is on screen, so the setup's own Enter handler cannot go past the
  outlined step. A step may own Enter (`isEnterPress`): the card of a decision
  answers to Enter, so Enter pressed on no control counts as its press. A key
  typed in a field that the step blocks is stopped too, so the change the demo
  wrote stays as it is.
- **Hints hidden.** With Hide hints on the guard is off (`isGuarding` in the
  `hints` message). `createHintEngine.guard.test.ts` pins it. Two steps the
  frame finishes in the same tick are both credited, in order (`pendingIdsRef`
  in `useDemoHints`).
- **Focus.** The outlined control takes the focus when it shows, without a
  scroll, but only after the visitor has pressed something in this visit and
  never while the hints are hidden (`isFocusing` in the `hints` message,
  `focusControl` in `createHintEngine`), so Enter is enough from the second step
  on. After a press, the demo frame ignores a programmatic `focus()` on the
  composer for 3 seconds unless the press was inside the composer, so the opened
  view keeps focus (the real app focuses the composer on opening a helper; that
  stays in the app and is refused only in the demo frame).
- **A group switch.** A group switch answers at once: the tick is selected, and
  `DemoStageLoading` covers the stage until the new frame reports ready, whether
  it is the first one or a switch. It says "Loading the demo"; a beat has no
  label of its own. The frame the next step needs is loaded in advance
  (`preloadBeat` in `useBeatPlayer`, from `nextBeatIndex` of `useDemoHints`), so
  a frame change after a result is a swap. Hovering, focusing or pressing an
  open group row preloads that group's opening frame instead. Once the first
  step of a group is credited, the next group's first frame takes the one
  preload slot (after the next beat of the same group), so it has the whole
  group to boot before Next.
- **Smaller facts.** In the demo the setup checklist stays closed
  (`isDirectedScene`). In a directed frame `answerOpenQuestions` is simulated
  too: it marks the answer, keeps the unsent draft and streams a short
  acknowledgment.
- **Blocked controls.** A hint can name the controls its step does not want
  pressed (`isBlocked`): the guard stops a click, Enter or Space on them, so one
  press moves a step. `isOtherControl` spares any control that carries a
  `data-demo-anchor`; the Set up and Hand off steps block every control and
  every Tasks row (`isAnyControl` and `role="option"`) except the step's own
  target, so no other tool, task or setting can end the group early. The scene
  hides the Run started and Session started toasts of a directed frame, so a
  toast never sits under a coach mark. `&theme=dark` now forces dark the same
  way `&theme=light` forces light, so a frame never follows a stored preference.

## Keys

- **In a frame.** Keys inside a frame: a directed frame registers `palette.open`
  (Cmd+K) and `search.open` (Cmd+Shift+F) and `find.view` (Cmd+F, the Browser's
  bar or else the page bar) itself, through `scenes/useSceneShortcuts`, since
  `App` and `useAppShortcuts` never mount in a scene. Every shell frame supplies
  `AppShell.leftRail`, the places rail, which has no fold. When the focus is on
  the playground and not in the frame, `useDemoKeys` hands Cmd+K, Cmd+F and
  Cmd+B to the stage, which focuses the frame and sends a `shortcut` command;
  the frame replays it as a keydown for the same shortcut.
- **In the playground.** The wrapper's own keys (arrows, H, R) ignore a text
  field, and a frame that has the focus keeps its keys to itself.
- **Search.** Search answers from the simulated store
  (`director/runDemoSearch.ts`: session goals and the visitor's messages), not
  from the search index.
