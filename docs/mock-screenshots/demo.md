# The demo, what a visitor sees

> **Read this when** you change the groups, the steps, the story, the top bar,
> the dock or the theme of the demo. **Not for** how a scene is played and a
> hint is placed ([demo-engine.md](demo-engine.md)) or its deploy
> ([demo-site.md](demo-site.md)).

`demo` is a guided path and not a catalog. It tells one story, HBL-412 (retried
webhooks post a second credit), in three groups: Set up, Run and Ship. The code
is in `apps/desktop/src/app/components/MockScene/demo/`.

## Groups, steps and frames

- **Step.** Its unit is the step: one action the visitor does in the app. A
  group (`demoChapters.ts`, names and one line in `demoGroups.ts`, which the
  phone page reads too) is an ordered list of steps and a list of frames. A step
  is a hint (`hints/demoHintTypes.ts`): `instruction` for the one line before
  the press, `working` for the lines after it, `limitMs` for the time after
  which the dock says the step is stuck, `beat` for the frame it lives in, an
  anchor, and two checks.
- **Frame.** A frame (`DemoBeat`) is another scene loaded in an iframe of the
  same server (`?scene=<id>&<params>&theme=<dark|light>`), so every frame gets a
  clean store and its own timers.
- **Stage.** The stage fills the space the page leaves it and the app fills the
  stage: a frame's viewport is the stage box divided by a scale that is the one
  of a 1280 by 800 app fitted to the box and never above 1 (`appSize.ts`,
  `stageFitOf.ts`, measured by `useStageBox`), so the app is never zoomed: a
  bigger stage shows more room, not bigger type. Every group uses the same
  scale. With no rail the stage takes the whole width, so the scale is set by
  the height.
- **Address.** `#<group id>` in the URL opens a group the visitor may open, and
  anything else opens Set up (`defaultGroupId.ts`); a hash that names a locked
  group is rewritten in place (`replaceState`) to the first open group, a page
  load on a finished group is rewritten in place to the group where the story
  stands (the first open one, or Get Goodboy once every group is done,
  `useAutoAdvance`), and a hash that names no group is rewritten in place to the
  group shown (on load the one it opens, later the one already on screen). Every
  group the visitor picks adds a history entry (`pushState` in
  `useChapterHash`), so Back moves to the group before and never leaves the
  site.

## Moving through it

- **Order.** The path is sequential (`hints/groupAccessOf.ts`). A group is
  `done` once all its steps are, `locked` while a group before it is not done,
  and `open` otherwise; the first group is open from the start.
- **A locked group.** A locked tick is muted and `aria-disabled`: a click does
  nothing and it preloads nothing.
- **Replay.** A done group stays open to replay: its tick keeps its check, and a
  press on it (or the arrow keys, or Back) resets that group only and plays it
  again in a fresh frame (`onReplay`); the groups after it that are not done
  lock again until it is done.
- **A locked address.** A hash that names a locked group opens the first open
  group.
- **Get Goodboy.** Get Goodboy is locked until every group is done.
- **The next group.** A group moves on by itself (`useAutoAdvance`). The moment
  its last step is credited (`isDone` of `stepsOf`) the playground opens the
  next group that is not done, the way Next does: the hash gets a history entry,
  the tick is selected and the focus goes back to the playground. Only the last
  step of the demo stays (`dwellMs`, 2.4 seconds) before Get Goodboy. There is
  no card and no click. Under reduced motion the swap has no fade, the same as
  any frame swap.
- **Focus.** Inert frames never take the focus: a directed frame refuses a
  programmatic `focus()` while its iframe is `inert` (`guardInertFocus.ts`,
  installed with the demo IPC), so a preloaded frame that boots cannot blur the
  field the visitor is typing in. A frame that still grabs the focus while it
  boots (Chrome lets even an inert or preloaded one do it, with no `focusin` on
  the playground) is caught on the window `blur`: the stage gives the focus back
  to the playground.
- **A frame swap.** The outline and the dock wait for the 320ms crossfade of a
  frame swap to end, so a hint never lands on the frame that is fading out.
- **Restart.** Restart clears every group and goes back to the first step of Set
  up.
- **Links.** The top bar's left side holds the logo and a getgoodboy.dev link
  back to the website (both carry the current `?theme=`).
- **Download.** The download lives only on the Get Goodboy screen
  (`DemoClosing`) and follows the visitor's system (`currentPlatform`,
  `closingCopyOf`): Download for macOS, Download for Linux, or on Windows a note
  that Windows is on the way and no button. Its link carries the current
  `?theme=` (`downloadHrefOf.ts`), and a ghost Star on GitHub link, the one the
  phone page uses, sits beside it, with a ghost Replay the demo that restarts
  from Set up. Above them stand the title and one sentence (`closingCopyOf`).
- **The top bar at the end.** While Get Goodboy is open the top bar drops Hide
  hints and Show hint, and its tick turns done once visited (until Restart). A
  hint the visitor dismissed shows a Show hint button in the top bar.
- **Preloaded frames.** The stage keeps the frames it preloads `inert`, and
  takes the focus back if one gets it, so the wrapper keys work on a fresh load.
- **The page behind.** The page behind the stage uses the `surround` surface, a
  touch darker than the app surfaces (lighter than the first cut in dark), so
  the app frame reads as a window.

## The top bar

The top bar holds the position: three ticks (`DemoTicks`, a `tick` word per
group in `demoGroups.ts`: Set up, Run, Ship), then Hide hints, Restart and the
theme switch. There is no rail, no chapter title and no footer navigation around
the app: the page is the top bar, the stage and the dock. A done tick carries a
check, the open one is selected, a locked one is muted. Each tick names its
group to a screen reader, and a hidden `h1` carries the group title. The number
of the step is only in the dock. Get Goodboy joins the ticks as the last tick
once every group is done. A tick label never wraps. Below 1280 px the
getgoodboy.dev link leaves the top bar, and below 1024 px the Playground word
goes and Show hint, Hide hints and Restart keep only their icon (`DemoTopBar`),
so every tick and Get fit from 768 px up. Keys still move between groups
(`useDemoKeys`).

## The theme

The theme has one owner, `useDemoTheme`: the `?theme=dark|light` of the url wins
on first load, then the choice kept under `goodboy-demo-theme` (every read and
write survives blocked storage), then dark, and the param is stripped from the
url right after. The website appends it at click time from its own theme
(`website/src/lib/syncDemoLinks.ts`, one delegated listener, never read during
render because the site prerenders). Toggling the theme never reloads a frame:
frames are keyed by scene, params and replay (`frameKey.ts`), not by theme, the
stage sends every ready frame a `theme` command, and the frame applies it live.
The app's own theme control inside a frame reports `theme` to the playground
(same envelope, origin and source checks, one report per change the frame did
not receive from the playground), which switches the wrapper and sends it on to
every other frame.

## The story

The presses: Set up (an agent, Use Harborline, Linear, Start), Run (Answer,
Send, Approve and build) and Ship (line 29, Fix now, Apply, Push 1 commit, Merge
when checks pass, Delete folder and branch); the copy of every step is in
`demo/hints/`, the story's own text in `scenes/story/storyContent.ts`.

### Set up

Set up is `story-bring` (`StoryBringScene.tsx`, `useStoryBring/`,
`storyBringIpc.ts`, `hints/setupHints.ts`): the real first launch seeded by
`seedWizardScene` with Claude, Codex and Cursor ready, three folders for code
and no workspace. It takes four presses, all by the visitor: no hint presses a
button by itself. The first outline is around the three agents, so nobody is
preferred. Use Harborline goes through the real `createWorkspaceWithFolders`.
Linear opens the product's own connect frame in place; `pasteExampleKey.ts`
pastes `STORY_EXAMPLE_KEY` on it as a person would, the product's own check runs
`linear_key_proof`, and `storyBringIpc.ts` answers it after 900 ms (any other
key gets the real error). When Linear is connected and its proof has gone,
`typeStoryTask.ts` picks HBL-412 and writes the task into the real field. Start
runs `landOnRun.ts`: it seeds the story world, installs the story's simulations,
plays `storyStartCues.ts` and hands the agent of the first press to the session
(`providerPreference`), so `storyProvidersOf` lets that one lead and the next
one in the order Claude, Codex, Cursor take over at the limit. The setup closes
on the chat of the Lead, where its question comes, and Run goes on in the same
frame.

Set up runs the real first launch end to end.
`scenes/onboarding/setupSceneAnswer.ts` answers the search for code
(`SCENE_CODE_FOLDERS`: Harborline, Acme web, Cascadia), the folder picker with
`~/Code/harborline`, the git checks and a committed `db_transaction`, so Use
goes through the real `createWorkspaceWithFolders`. The Linear issues are
Harborline's (HBL-412 first, from `scenes/story/storyIssues.ts`).

`story-start` (`StoryStartScene.tsx`, `useStoryStart/`, `landOnTasks.ts`) is no
step of the demo. It opens the Tasks page on HBL-412 with the same simulations,
for the browser test that starts a run from an issue.

### Run

Run the work is `story-run` (`StoryRunScene.tsx`): the chat of the Lead with its
question open, which is where the Start of Set up ends. In the playground that
Start plays instead of landing there. `installStoryStart.ts` swaps
`openSessionDraft` so the brief the product drafted from the issue is cleared
and written back in steps (`storyBriefCues.ts`: title at 100ms, the sentences up
to 600ms and the draft ready at 700ms; the product shows no drafting state, so
the box stays empty with its own Start disabled until the first text, and
pressing Start early stops the writing). It swaps `startSessionFromDraft` for a
local one that seeds only the shell (`seedStoryShell` in `storyWorld.ts`) and
plays `storyStartCues.ts`: the Lead speaks, a Scout finds the cause, the Lead
asks. The cue that writes the question also picks its recommended answer
(`pickStoryAnswer`), so one press of Answer is enough. `showStoryRun.ts` keeps a
visitor inside the session on that chat.

The visitor stays on that chat for the three steps, and the cues never draw a
line of their own: they change the tree view, the transcripts and the agents,
and the app decides what to show. `storyAnswerCues.ts` lets a Planner write plan
1, then `storyDraftCues.ts` writes the change into the real box, letter by
letter, and does not send it. Send goes through the real `sendTurn`
(`installStoryRun.ts`): the message sets `sentChange` on the view, so the app
puts plan 1 on hold and takes Approve away, and `storyChangePlanCues.ts` starts
the Planner on the same plan (`openReviseDelegationId`) and writes plan 2 with
one more step. `storyIpc.ts` answers the read of plan 1, so the card marks the
step **New**. `Approved plan v2.` runs `storyWorkCues.ts`: an Implementer in
payments-api and a Scout that reads ledger-core side by side, the Scout moves to
the next provider at the limit, then a Tester, and the Lead asks to open the
pull request (`askStoryPullRequest.ts`). Who the agents are, their task and
their result is one table (`storyCast.ts`), and `storyProvidersOf.ts` is the one
place that says who works first and who takes over.

### Ship

- **The scene.** Review and ship starts on `story-review`
  (`StoryReviewScene.tsx`, `storyReviewSeed.ts`): the real Branch page of the
  resolve seed on its Changes tab, at the webhook file, with a pull request
  dana-r opened and no comment yet.
- **The phase.** One value, the phase (`storyBranchPhase.ts`: asked, fixed,
  pushed, armed, merged, clean), gives every answer: `showStoryBranch` writes
  the pull request, its checks, reviewers, threads and mount,
  `storyReviewGit.ts`, `storyCommitsOf.ts` and `storyDiffOf.ts` (six files, and
  the five lines of the fix from the phase fixed on) answer git, and
  `storyGhAnswerOf.ts` answers GitHub, so nothing from an earlier phase can show
  after a later one.
- **The presses.** `installStoryReview.ts` runs the fix
  (`installResolveActions.ts`, `resolveFixCues.ts`), and its presses are the
  real ones of the page: line 29 opens the comment box and `typeStoryComment.ts`
  writes the comment into it when it is empty, without sending it; Fix now
  starts an agent whose answer lands under that line; Apply makes the commit and
  lands on the first tab; Push 1 commit sends it and nadia-p approves; Merge
  when checks pass turns on auto-merge through the port and the merge comes 2.6
  s later, and Delete folder and branch leaves the line with Undo, which brings
  the folder back.

The story, review and Storage frames seed Harborline through
`activityRunSeed.ts`, `resolveSeed.ts` and `audit/settingsSeed.ts`, and all
three take its id from `BRAND_WORKSPACE_ID` in `brand/canon.ts`. The avatar
color is a hash of the workspace id, so a seed with its own id paints Harborline
another color (`scenes/demo/harborlineAccent.test.ts`).

## Words and progress

- **Words.** `hints/visitorCopy.test.ts` holds an instruction to 16 words and a
  working line to 8. Simulated replies speak as the agent on the sample project
  and never mention the app or the demo.
- **Progress.** Progress is the list of done steps per group, kept in
  `sessionStorage` under `goodboy-demo-hints` (every read and write survives
  blocked storage), so a new tab starts fresh, and Replay clears the open group
  only. A page load, or leaving the group for another one, drops the done steps
  of a group that is not fully done, because its scene restarts from the
  beginning (`hints/settledProgressOf.ts`, `settle` in `useHintProgress`); a
  finished group keeps its check and its unlock.
- **Replay.** Replay bumps the group's `epoch`; a mark made against an older
  epoch is dropped, so a stale tab cannot bring a replayed group back. A `tried`
  report is accepted only for the step that is next, in `useDemoHints`, as well
  as in the engine.
- **Where a hint is written.** Every group has its data file: `setupHints.ts`,
  `runHints.ts` and `shipHints.ts`. `data-demo-anchor` marks only controls with
  no stable name: the setup buttons, Start session on a task, the Start button
  of the New session page, Auto's approve button, Start fix and the storage
  Remove button. Every group is walked to its last step in a test.

## Check the demo

- **The gate.** `pnpm e2e` is the check of the playground
  ([testing.md](../testing.md#the-app-is-pressed-in-a-real-browser)).
- **Pictures and timing.** For a picture of every step, or its layout shift and
  long tasks, start the mock dev server on 5230, then run
  `pnpm demo:walk --out-dir <folder>` (`scripts/demo-walk.mjs`). It presses
  every step's control in headless Chrome, as a visitor would, and saves a coach
  and a result picture per step (the second one shows the next instruction) plus
  `walk-<size>-<theme>.json`. Before each press it re-reads the control until
  the ring holds still and the control is enabled. It reads the dock
  (`[data-testid=demo-dock]`), the ring inside `demo-coach-mark` and the three
  ticks (`nav[aria-label="Playground groups"]`), and it watches layout shift and
  long tasks in every frame with a `PerformanceObserver` installed before the
  page loads.
- **When a step fails.** A step fails when its instruction never shows with an
  outline, its ring never holds still on a usable control, the number never goes
  on, its group's last step never moves on to the next group, a guide layer is
  drawn inside the app frame, the dock covers any of the frame, its layout
  shifted by more than 0.05 or one task ran longer than 200 ms (a shift in the
  500 ms after a press does not count, as the browser rules for layout shift
  say) (`scripts/lib/demoStepProblemOf.mjs` holds the limits). When the point at
  the ring centre is not a control, the walker presses the smallest control
  inside the same anchored block and fails the step. A step that fails on layout
  shift prints its five largest sources (node, previous and current rect, and
  the milliseconds from the press) and saves them in
  `<n>-<step>-shifts-<size>-<theme>.txt`; `walk-<size>-<theme>.json` keeps the
  top eight per step in `shiftSources`, and `resultTrace` keeps the number and
  the line of the dock over time. A shift counts whether or not it follows a
  press.
- **Flags and exit code.** The summary line prints the fallback count, which is
  zero on a green walk. `--theme light` the light theme, and
  `--only fix-line,fix-push` keeps the pictures of those steps while it still
  walks every step before them. `--stop-after fix-push` ends the walk after that
  step, with no closing picture, `--clip 8,64,1420,824` saves each step picture
  as a WebP at quality 80 cut to that box (x, y, width, height in CSS pixels),
  the shape a changelog picture takes, and `--base http://localhost:5251` walks
  a dev server on another port, such as the one of an older tag. The exit code
  is 1 when a step failed.
