# The board

The Board shows every session of a workspace in lanes by stage, so you see where each task stands, with what needs you at the top of **Running**. The sidebar lists the same open sessions, so the page stays a board. Open a session and come back: the board is as you left it, with the same scroll and the same cards selected.

### Home

Home is the first page of a workspace: what waits for you, what works now, what comes today and what happened since yesterday.

**Home** is the first place in the sidebar, above **Board**, and **⌃1** opens it. It is also where a workspace opens, and it gives way to a tool, a session or the Board. It is two sentences with one request between them.

- **The first sentence** counts what waits, such as "Seven things wait for you". It is the number on **Board**. Press **wait for you** or **1 of 7** for the list.
- **The request** stands open on its own card: who asks, for which session, and what it needs. A question shows whole, however long it is.
- **The second sentence** says what is at work, what can merge, what happened and until when you are free. Each coloured word opens its list, and the sentence holds no title.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/board-home-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/board-home-light.webp" width="808" alt="Home: two things wait for you, one question open with three answers and a box, one sentence on the rest of the day, and the last five open sessions">
</picture>

<sub>Screenshot from Goodboy 0.68.5</sub>

#### Answer a request

- Press an answer to send it. Short answers stand on one line, long ones are numbered rows. **1** to **9** send one too, once the card was in view for a moment.
- The box for your own answer is always there, under the answers. **Enter** sends it. When a question takes more than one answer, tick them and press **Answer**.
- What you wrote stays with its request when you go to another one, leave Home or restart the app. The list says **Draft** on it.
- After an answer the next request opens and takes the focus. The answer waits five seconds before it goes out: **Undo** or ⌘Z brings the request back with your text and without the answer you picked. Where you can pick several, your ticks come back. Leaving Home, changing workspace or giving the next answer sends it at once.
- While it waits, the request is out of every count: Home, **Board**, the sidebar and the Dock badge. If it can't go out, it comes back in its place with the reason, and the list says **Not sent**.
- After the five seconds there is no way back, because the agent has the answer. ⌘Z says so and offers **Write to the agent**.
- If the answer is saved but the agent didn't start, the session waits for you again with "Your answer isn't sent yet" and **Send again**. Home, **Board** and the badges count it. The session page shows it too.
- If you change workspace, close the window or quit in those seconds, the answer goes out first. The agent it starts counts as at work, so Goodboy asks before it stops it.
- If the question ends elsewhere in those seconds, your answer is not sent. Goodboy says so and offers **Copy your answer**.
- If the app or a window dies in those seconds, another window sends the answer, or Goodboy does when it opens again.
- A press counts only once the request was in view for a moment, so a double click on an answer never presses the next card. It counts only on a button that kept its place: if it moved just before, the card dims, nothing is sent and you press again.
- **Allow**, a merge and a plan act at once and have no Undo.
- By voice, hold the talk key and say an answer of the card, or "the first one". It goes out without a question, with the same five seconds of Undo. If the words fit only in part, Fido asks.
- "Next" and "previous" go through the requests, and "read it to me" reads the open one aloud. "What happened since yesterday" says the sentence of Home, from any page.
- In the answer box and in the start box, hold the talk key to dictate.

#### Go through the requests

- The arrows beside **1 of 7** step through them, and so do the left and right arrow keys when no box has the cursor.
- What holds an agent comes first, then what failed, the plans and the reviews. Inside a group the oldest is first. The list shows nine, then "4 more on the Board".
- The open request never moves by itself. A new one joins the end of the line. When a request no longer waits, its card stays, says so and offers **Next one**.

#### When there is less

- What happened counts from yesterday in the morning and from midnight after noon. When you were away longer it counts from the last day you were here, such as "since Monday", for the whole day.
- The second sentence takes four lines at most. On a narrow page its words get shorter, then what merged goes, then the day. What stopped, what works and a limit always stay.
- Reminders that are late or due today have their own words. Press **late** to open them.
- When nothing waits, Home shows where things stand. **New session** stays the page of the whole form.
- The box is one line with a microphone. Press it or write in it, and it opens into the form of **New session**, with the same draft. Leave it empty, or press Esc, and it is one line again.
- Hold the microphone to dictate into the box.
- **Pick up where you left off** lists the last five sessions that are not finished. Each row says where the session stands, its pull request and how long ago it moved. It names a state only when there is one to know, such as **Running** or **In review**. One press opens it. **All sessions** goes to the Board when there are more.
- **Today** shows the next meeting and the reminders, when there are any.
- On a day with a request, the same list sits under the second sentence. A request that arrives while you write waits until you leave the box.
- On the first day Home asks one question: "What should get done first?"
- When every account is at its limit, the second sentence says when an agent can work again. What waits stays open, since an answer needs no agent.
- What can't be read has its own line with **Retry**. Home never says "Nothing needs you now" while something could not be read.

### Needs you

See what waits on you at the top of the **Running** lane. A session that needs you sits there, whatever stage it was in, the oldest wait first. Its card has a yellow dot next to what it waits for, or a red one when something failed. The sessions that only run follow below it, with a blue dot: blue means working.

Each card reads like a lane card: the title, the repository, then how long it waited and why, such as "Waiting 5h. Which currency rounds first?". The reason is the question itself, or the words of the state, such as "An agent failed". It wraps to four lines at most. A session with two open questions is one card that says "2 questions". Hover it, or focus it with the keyboard, for its branches.

The lane count holds every card. The number on **Board** in the places rail counts the sessions that need you.

A card resolves nothing on the Board. Click it and its session opens on its Overview, whatever waits and whichever agent runs. The question, the plan or the run that waits is one click away there.

A session of another workspace opens through that workspace.

### Merge train

Merge several pull requests, across sessions and repositories, with one gesture.

**Merge 2 in order** sits in the **In review** lane head when pull requests there are approved with green checks. It merges them one at a time, the smallest change first and a branch before the one that builds on it. Its tooltip names the method: squash and merge.

- Before each merge Goodboy reads the pull request again. When an earlier one landed in the same repository, it updates the next branch on the base its pull request targets and waits for its checks to report.
- While it runs, one line takes the place of the button: "Merging 1 of 2 · #76 notify-relay", then "Updating #305 on main · checks running", then "Merged 2 of 2".
- **Stop after this one** lets the pull request in flight finish and stops there.
- The train stops at the first pull request it can't merge and says why. A conflict goes to the Lead, which resolves the rebase. The train never resolves it alone.

Nothing merges until you start the train, and it stops when you say so.

**Merge when checks pass**, a button on the branch page while only checks are missing, hands the merge to GitHub: it merges the reviewed head once every check passes. **Cancel auto-merge** takes it back.

### Stage board

See where each task stands without moving cards around. Four lanes always sit in this order, and each session sits in the lane that matches what is happening in it:

- **Open**
- **Running**
- **In review**
- **Done**, with **Archive** as one row under it

A session that waits on you shows once, at the top of **Running**, and in no other lane. One that only waits for a quiet look, such as an approved pull request or a new reply, stays in **In review** or **Open**.

A lane is its name, its count and its cards, with no box around them. An empty lane says so in one quiet line. When the window is too narrow for four lanes, they scroll sideways and start at **Open**. **Filter** sits at the end of the **Board** title row, next to the **?** guide button. A badge on it counts the filters in use, and **Clear filters** inside it shows the hidden sessions again.

**⌥⌘↓** goes to the next session that needs you. If the read of the sessions fails, one line says so above the lanes, with **Retry**.

With no session yet, the Board asks **What should get done first?** Your open issues and one task that changes nothing are there, with a field for your own words. There is no **Filter** yet.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/board-stage-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/board-stage-light.webp" alt="The Harborline board in four lanes: Open, Running with two sessions waiting on a question, In review and Done with an Archive row">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

At launch the Board opens before every folder and saved pull request is read. A session whose lane depends on them stays an empty card until they are, so no card jumps from one lane to another. The lane count and the number on **Board** wait for it too.

### Done and Archived lanes

Finished work stays in view. The sidebar folds it into one row, such as **2 finished**. Click it to see those sessions.

A pull request that was deleted or closed on the host leaves **In review** at the next check and reads "closed" on its hover card, never "draft". A failed check, such as no network, keeps what the card showed and tries again.

A session whose pull request merged or closed moves to **Done** at once, unless you wrote after the merge. A merged session stays in **Done** after you delete its branch, also after a restart. New work moves it out: a new run goes to **Running**, and a new branch goes to **Open**.

A session with several pull requests is done only when every one meant for main merged. Until then it stays in **In review** and its card says "1 of 2 pull requests merged". The card shows the open pull requests next to the merged ones. In the sidebar, a violet circle fills to the same share. A closed pull request, or an open one on a deleted branch, does not count. A branch with no pull request yet keeps the session in **Open**.

A branch is finished only when every branch of the session has a merged or closed pull request and no review thread waits on you. A failure or a reply from before the merge stops asking for you. One from after it stays. An open question keeps asking. A failure stays until its own step runs again and completes. Another agent finishing doesn't end it.

A review thread and a failed push keep asking unless the app knows their pull request is merged or closed, or only a branch you removed holds it. Then the thread goes quiet, and it comes back if that pull request reopens. A note on the diff keeps asking either way.

A session that never opens a pull request reaches **Done** too, once its reply is read and nothing is running or open. The hover card gives the reason: "answered", "report ready", "plan ready" or "finished". Writing again brings it back.

- The **Done** lane header carries a **⋯** menu with **Archive all in Done** and **Archive done older than 7 days**, by the session's last activity.
- Each archives at once with **Undo**, or asks first when an agent there is still live.
- **Done** and **Archive** draw each session as one compact row: its title and its pull request number.
- **Archive** is one row with its count. Click it to open the list and again to close it. With nothing archived there is no row.
- **Restore** on an archived row puts the session back where it belongs.

### Session card

Read a task at a glance: its title in full, where it lives, its size and checks, and what happens now. A card is as tall as what it says. The gray line under the title names the repository, or "payments-api and 2 more", then each pull request number. The icon beside a number has the color of its state: gray draft, green in review, amber in the queue, purple merged, red closed. It says when the session last moved only while nothing else happens.

The next line helps you choose. It shows the lines added in green and removed in red, then the checks, such as "3 of 5 checks". They are red after a failure, blue while they run and green when they passed. Before the app has read the single checks it says "Checks passed". A card with nothing to count has no such line.

A click on a card, or Enter on its title, always opens the session on its Overview. Only the line about now, a pull request number and a quick action open a specific place. A modifier click selects the card.

The line about now is the first of these that applies:

- the reason a quiet card waits, such as "Ready to merge"
- an open question or a failed check
- what the agent does, such as "Running pnpm test in payments-api", or who runs, such as "Implementer running", with the logo of its provider
- a plain fact, such as "1 of 2 pull requests merged"

Its dot has the color of the state: yellow waits for you, blue works, red failed, green is ready. A plain fact has no dot. The hover card and the Now chip say the same words. When the line names something you can act on, such as "1 question for you", the line itself is the button.

Hover a card, or focus its title with the keyboard, to open the hover card with every branch, age, linked issues, agent count, cost, the pin and draft review comments. Esc, a click elsewhere or another page closes it. The card's right-click menu holds the rest of the session's verbs, among them **Mark as unread** and **Mark as read**.

**Mark as read** covers only what you have looked at. A reply that lands after the log you saw stays unread. A save that fails keeps the row unread and says so. A second window, or an answer from your phone, shows the same unread rows, questions and Slack drafts without a reload.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/board-card-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/board-card-light.webp" width="792" alt="The Running and In review lanes: Warn merchants before a payout hold in notify-relay and Fix the rounding drift in the settlement export in ledger-core, each waiting on a question, two more sessions with 1 agent running, and Stop retried webhooks posting a second credit in payments-api and notify-relay with pull requests #318 and #57 and Reconcile the settlement export against the ledger snapshot in ledger-core with draft pull request #90">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Bulk select

Tidy many sessions at once. A card has no checkbox. Pick cards with:

- **Shift** click for a range
- **Option** click to add or remove one card
- a lasso with **Option** held for the cards it crosses
- **Shift+Enter** and **Alt+Enter** from the keyboard
- **X** on the card under the pointer or in focus
- **⌘A** for all of them

Then **Archive**, **Restore** or **Delete** them from the bar at the bottom. Archive stops live agents first and asks once, **Stop 2 agents and archive**. With nothing live it archives at once. Delete asks first, then stops live agents too, and a session whose agents do not stop stays. Archive and Restore can be undone, and when some sessions couldn't be archived the bar names them with **Retry**.

**↑** and **↓** move between the cards of a lane, the ones that need you included. With **Shift** they extend the pick one card at a time.

**Rename** in the same menu edits the title on the card. **Enter** saves and **Esc** leaves the name as it was. When the write fails the card keeps its old name, and the field stays open, says why and offers **Retry**.

## Under the hood

This part is for contributors and agents who change the feature.

- Home: `HomeBriefing` (`features/home/HomePage/`) reads `useHomeModel`, which holds no number of its own. What waits is `useNeedsYou`, the cards of the Board, put in order by `waitingOf`, without the sessions in `unplacedSessions`. What works is `useNowSessions`. `waitingSentenceOf` and `restSentenceOf` write the two sentences from counts and hours only.
- Home, nothing moves: `useRequestPager` keeps the order (`heldOrderOf`) and the open request. The pager stands on the line of the first sentence, so its list opens below both controls. `restSentenceOf` holds back what follows a read that has not ended, so a late one only adds at the end. `HomePage/index.test.tsx` covers a new request, one that ends elsewhere, a late read and the list.
- Home, the request: `SessionNeed` (`features/session/components/SessionNeed`) mounts the reads of that one session (`useSessionEntryReads`) and takes what waits from `useOverviewModel`. `heldNeedOf` keeps what it shows until you act or go on. `PlainQuestion` draws a question; the other kinds use the card of the Overview with `look="open"`. The open list keeps the height it opened with and scrolls inside, so a new request never moves the card.
- Home, the move: `needsOfReason` puts the move that fits the reason first (`movesOfReason`), also when the Overview files it under Next, such as failed checks. `HomePage/moves.test.tsx` presses failed checks, a plan and a sign in.
- Home, the ceiling: `useSentenceRoom` measures the second sentence and takes the next of `SENTENCE_ROOMS` while it passes four lines.
- Home, the hold: `store/slices/open-questions/held/` is the one owner. `holdAnswer` puts the answer in `heldAnswers`, starts the timer (`HOLD_MS`), writes it down (`writtenAnswers`, local storage) and adds an operation to the undo stack. `claimHeldAnswer` marks it as sending before the first await, so the timer, a second answer and `settleHeldAnswers` can't send it twice. `hideUndoToast` takes the toast away.
- Home, the states of an answer: held, waiting for the rest of its group, claimed, not sent or delivered. Held lives in the window. The others live in the row of the question, and `moveAnswer` (`packages/db`) is the one function that moves it. A move names the claim it moves from, so of two senders one wins. `answer_waited_at` marks one that waits for its group, `answer_claimed_at` and `answer_claimed_by` name the sender, `answer_failed_at` and `answer_error` say why it did not go out, `answer_delivered_at` is set when the turn started.
- Home, one turn: saving an answer claims it in the same write. `sendAnswersToSettledAgents` claims again before it prepares the turn, and moves the answer to not sent when the turn does not start. `reopenUndeliveredAnswer` refuses a claimed one, so Undo never says yes to an answer on its way. An answer that goes back to waiting looks once more whether its group is complete. A claim keeps `answer_failed_at`, so a Send again that is cut short stays on screen. Only an open question can be dismissed. The session page and the phone use the same path.
- Home, the group closes: `sendFreedAnswers` runs in `loadSessionOpenQuestions`, the read that follows every closing. When an agent has no open question left, it sends what waited, once. Another window only follows (`followSessionOpenQuestions`). Send as message takes the waiting answers along in its own turn (`answersToTakeAlong`). `undeliveredOf` reads what an agent never got from the view `undelivered_answers`, plus an answer that waits for an agent marked done. `sendOutTurn` alone says whether something went out. An answer that waits stays in `unsent_answers` even when its agent worked on something else since. Tested in `heldAnswersGoOut.sqlite.test.ts`.
- Home, not sent: the view `unsent_answers` is the one filter, for the store and for `attention.rs`. It leaves out an answer whose agent is done, gone or went on since, and one another agent followed, but only when the row has no mark at all, as rows from before these columns. A row with no mark also counts for seven days only, so an old answer never lights up Home after an update. `withUnsentAnswers` builds `pendingOpenQuestionDeliveries` from it at every read, so the database always wins. `isClaimDead` says when a claim is lost: its window was loaded again, is gone, or took more than five minutes. Until `isPresenceKnown`, no claim of another window is. `NeedsYouUnsent` draws the answers.
- Home, the counts: `askedQuestionsOf` leaves a held question out. `stageInfoOf` counts with it, so the lanes, the badge, the sidebar, the Dock badge and the banners agree. What decides about agents, such as `holdForUserQuestion`, still reads `sessionOpenQuestions`. `attention.rs` counts the other workspaces.
- Home, two windows: `markOpenQuestionAnswered` writes only while the question is open and says whether it did. An answer that comes second is told with **Copy your answer** (`answerNotAsked`), on the session page too.
- Home, leaving: `openWorkspace`, `WindowCloseSheet` and `AppQuitSheet` settle the held answers first, and `startingAnswers` counts the agents about to start. `app_quit_held` tells Rust how many wait, so Quit asks. `writtenAnswers` keeps a copy until the agent has the answer. `sendWrittenAnswers` sends the copies of this window and of windows that are gone, when the board is ready and when a window leaves. Tested in `heldAnswers.test.ts` and `answerReachesTheAgentOnce.sqlite.test.ts`.
- Home, early presses: `usePressGuard` in `SessionNeed` drops a press that began before the card was shown for the time of `useSettledKey`, the same hook that holds **Allow**. `QuestionTurn` does the same on the Overview. Tested in `pressAfterAnswer.test.tsx`.
- Home, reminders: `homeNotes` is the one place Home reads their counts and opens them from. `notesSentenceOf` writes the words.
- Home, voice: the open card registers in `homeDeck`, which answers only while Home is on screen. `screenOf` reads it as "this one", and `lookScreen` gives the model its kind and the number of answers, never the text. `HomePage/voice.test.tsx` covers it.
- Home, read aloud: `homeAloudOf` writes the text for the voice of the Mac. It goes to no model and to no history.
- Home, drafts: `useOpenQuestions` keeps a draft for each question and `storedQuestionDrafts` writes it to local storage.
- Home, what happened: `listWorkspaceTrace` (`packages/db`) reads the pull request events, the merged links, the failed runs and the reports of a workspace since a time, 200 at most. Its plan is tested with 500 sessions. `traceOf` keeps the last step of each pull request and leaves out a failed run that waits for you. `sinceOf` picks the start from the last day before today: `homeDays` keeps it in local storage for each workspace, and `openedDayOf` adds the last day a session was opened.
- Home, the day: `aheadOf` joins `nextMeetingsOf`, the reminders and `providerReturnsOf`. `useNextUpEvents` reads the events of the next three days, keeps only the latest answer and never writes the Calendar page's `calendarDay`. `useProviderOutages` asks `providerOutageOf` for every connected account.
- Home, pick up: `pickUpOf` picks the rows, without the ones that wait above, and puts an unread one first among those of the same age. The state is `describeSessionStage`, as on the Overview; `pickUpStateOf` leaves it out for a session that is only open. `usePickUp` also leaves out the request open above, which stays after its question is gone. The marks are `CardRequestMarks` of the Board card. `standingViewOf` gives the line, shared with `useStanding`; without one `lastThingOf` says the last thing that happened. `readSessionLines` reads the lines of the sessions not in memory in one query and loads no transcript. Tested in `HomePage/pickUp.test.tsx`.
- Home, the start box: `HomeStart` renders `SessionKickoff` with `fold`, so there is one form and one field, which never mounts again. `useStartOpen` holds open and folded. `isStartDraftHeld` keeps the form open while the draft holds something. `holdMicrophone` presses the talk key through `voiceTalkPort`; `StartMicrophone` is not drawn while macOS blocks the microphone. Tested in `HomePage/startBox.test.tsx`.
- Home scenes: `home-life` holds the longest texts, then `home-full`, `home-crowd`, `home-quiet`, `home-quiet-one`, `home-quiet-open`, `home-first`, `home-limit` and `home-no-calendar`. A new task still counts through `isNewTaskCandidate`, which `useInboxRecords` hands to `noteTaskRecords`; `TrackerFeed` runs it whatever page shows, so Home never imports the inbox hook.
- First paint: `setCurrentWorkspace` shows the sessions before `openWorkspaceDetail` reads the folders, the saved requests and the agents left running. `unplacedSessionsOf` names the sessions whose lane that read can still change, with the lane they most likely land in, from the agents, the open questions and `listSessionBranchMarks`. `boardByStageOf` puts them there as `CardPlaceholder`, and the badge and Needs you leave them out. The list empties when the read ends, a failed one too. `firstPaint.sqlite.test.tsx` holds the late read on a real database and checks that no card changes lane.
- Deleted branch: `sessionStageRequestOf` reads the request of every branch (`branchRequestsOf`, the live one or the stored one from `mountPrLinks`), so `deriveSessionStage` derives Done from a merged request with nothing live. A detached branch counts only once merged. `loadWorkspaceMountHistory` reads the detached mounts, any disk state, and the links of every branch for every session on open or reload, so a cold board sees each branch's request.
- Several branches: `sessionStageRequestOf` also returns `requests`, live first, then merged, then closed, and drops a detached branch unless it merged. `deriveSessionStage` owns the share: `mergedRequests` over `countedRequests` (merged plus live, closed left out) and `shareWords` from `mergedShareWordsOf`.
- Share mark: `sessionNodeOf` and `sessionMarkOf` turn the share into the `share` mark that `StatusMark` draws as `ShareDisc`. The companion gets it as a count mark (`companionMarkOf`). The card writes their numbers (`cardRequestsOf`), each with the prefix of its host. Tested in `halfMergedStage.test.ts`, `sessionMarkOf.test.ts`, the `StatusMark` test and the `half-merged` scene. `mountHistoryPatchOf` seeds `sessionMounts` with them. `loadMountHistory` does the same when `loadSessionMounts` hydrates one session. `sessionSettleOf` (`session-view/settle/`) reads every mount, removed ones too, through `mountRequestOf` and `mountPrLinks`. It hands them, with the thread states, to `isSettledOf` and `settledAtOf` in `@goodboy/core/attention`, which also holds `isFailureSettled`. Tested in `removedMountStage.test.ts`, `mergedBranchHistory.sqlite.test.ts` and `sessionStageRequest.test.ts`.
- Live threads: `liveThreadsOf` (`store/slices/resolve/liveThreads/`) is the one filter that drops a review thread whose pull request is known to be merged or closed, or held only by a removed branch. A thread whose request is unknown, a thread with no request number and a diff note stay. `stageInfoOf`, `sessionSettleOf`, `attentionPlace` and the fix-run owner (`useResolveActivity`) read threads through it. `attention.rs` mirrors it in `LIVE_THREAD_SQL`; `attention/parity.json` (`liveThreads`) feeds `liveThreadsOf.test.ts` and the Rust test, and `staleThreadsStage.test.ts` pins a session of closed and merged requests with failed threads.
- Board Lead mounts: `boardInputsOf` gives each Lead `mountIds` from `runMountIdsOf`, never `primaryMountId`. `branchBoardOf` puts the Lead card on every row in that list.
- Board failures: `useBranchBoard` takes `endedAgentIds` from `failureStandingOf`, the same call `stageInfoOf` makes, and `boardInputsOf` marks an agent failed only when it failed and did not end.
- Done lane menu: `DoneLaneMenu`, the `doneLane` object kind and `doneLaneArchivesOf` give the **Archive all in Done** and **Archive done older than 7 days** actions.
- Lane window: `StageColumn` draws 50 cards of the `done` and `archived` lanes (`LANE_WINDOW`); selection reads the whole list, so Select all keeps selecting every session. `loadArchivedSessions({ workspaceId, isForced })` serves its cache, joins an in-flight read and re-reads only when forced on window focus (`useArchivedSessionsLoad`). A read that overlapped an archive, restore or delete is dropped (`archivedCacheVersion`), so the action's cache write is never overwritten by the older read.
- Card landing: `useBoardNavigation.selectCard` navigates with `lensPlace`. The line about now, the pull request numbers and the quick actions navigate to their own place. `useBoardNavigation/index.test.ts` and `StageBoardCard/index.test.tsx` cover each case.
- Card keys: `useBoardArrowKeys` walks the `[data-select-id]` and `[data-board-card]` cards of the lane (`role="group"`) the key came from and extends through `BoardSelection.onToggle`.
- Card rename: `CardRenameField` draws `TitleField` (`density="row"`) over `useSessionTitleRename`. `renameTask` writes first. A failure keeps the old title, leaves the field open and shows `RenameStatus` with Retry.
- Main region: `App` gives the board (`WorkspaceBoard`, which reads its own sessions), the session frame and the draft to one `PaneSwap`. The layer that leaves stays mounted, inert, for 120 ms while the new one is live, then sits under `Activity`, so the board comes back with the same scroll and selected cards and no new read. `PaneSwap` keeps each scroller's offset, because a hidden layer is `display: none`. `Activity` keeps state but runs effect cleanups, so `useRestHover` drops its target there. `SessionHoverCard` hides on a detached anchor and closes through `useCloseOnOutsidePointer` and `useCloseOnRouteChange` (`SessionHoverCard/closes.test.tsx`).
- Card motion: `StageColumn` draws its cards through `useListMotion` and `ListItemMotion` (`packages/ui`). An arrival fades in with a 4px rise while its height opens over 200 ms, a leaver fades out over 120 ms and then collapses over 200 ms. While another page covers the Board its key is null, so a card changes lane at once: a hidden page runs no timers, and the old card would stay. A change of more than 20 cards, a change of the view prefs or project filter (`motionResetKey`) and reduced motion update in place. A card that changes lane with fewer than 12 cards on the board slides from its old place to its new one over 200 ms (`useLaneTravel`, a FLIP on `data-select-id`); it skips the fade in the lane it leaves and the one it enters, and travels only when both places are inside the board. At 12 cards or more, after a reset and with reduced motion it enters the new lane as before. The slide is clipped by the destination lane.
- Load gate: `setCurrentWorkspace` sets `boardReady` with the rows, never the PR sweep. While a host has not answered, `deriveSessionStage` gives an empty `shortReason` and the card adds no line, so it doesn't grow and shrink on load.
- Facts before the board: `loadWorkspaceFacts` reads the open questions and the Not now choices of every session, one query each. It reads the trees that are not at rest in one query (`listAutoTreesToRecover`), and full views only of the sessions with an Auto agent that hold one. All of it lands with `boardReady`, so no card moves after the first paint. Each fact keeps its own failure: a bad tree drops only that session's views. A failed read sets `workspaceFactsError`, and `BoardFactsFrame` shows it above the lanes with **Retry** (`retryWorkspaceFacts`).
- Fresh facts: `markAllAgentsSeen({ sessionId, seenUpTo })` stamps the agents finished by `seenUpTo`, the newest finish the log rows show (`renderedUpToOf`). The button waits until the rows are drawn. It writes first, then sets the saved rows and announces `agent-seen`. On a failure it reads the stored rows back with `refreshAgentsSeen` and throws the first error. The loaders of open, answered and dismissed questions, `loadSessionSlackDrafts` and `refreshAgentsSeen` drop a late answer through `createLatestOnly()`. A local write reloads its own list, and a seen or unseen write cancels `seenReads`. `markAgentViewed` in `packages/db` only moves the stored time forward. The kinds and the listener are in `docs/event-bus.md`. `setCurrentSession` calls `loadSessionOpenQuestions` and holds no load of its own.
- Facts line: `useCardFacts` takes the size from `useSessionDiffTotal`, which reads three folders at a time (`queueMountDiff`) and again when a turn ends, never on a timer. If one folder can't be read the card shows no size. It reads the checks with `requestChecksOf`, counted by `checksSummaryOf` only when the runs of that same pull request are loaded. `cardChecksOf` gives them their tone from `WORK_STATE_TONE`, `CardRequestsButton` reads `pullRequestStateToneOf`, and `useCardWorkers` names who runs. The dot of a lane head is `STAGE_TONE`. Shown in the `board-facts` scene, tested in `cardChecksOf.test.ts` and `StageBoardCard/index.test.tsx`.
- Line about now: `cardNowOf` reads `attentionWordsOf` and the tone of `ATTENTION_REASON_META`, so a new reason needs no second table. `cardLineOf` decides which action its words press and which one stays beside them. Tested in `cardNowOf.test.ts` and `cardLineOf.test.ts`.
- Live line: `useFleetPhrase` reads `live_work` for every session in one call that all its readers share. A `work-changed` event or the poll (`FLEET_EVERY_MS`, 15 s) asks for a read while the window shows. `fleetPhraseOf` keeps the newest run's phrase. A phrase stays `FLEET_MIN_MS` (5 s) after it changed, and only the newest waiting one follows. A failed read keeps the last line, and a late answer is dropped. `StageBoardCard`, `SessionHoverCardBody`, and the Now chip rows read it.
- Lanes: `boardByStageOf` drops every session `attentionCountOf` counts from the lanes and files a quiet attention session under `review` when it has a pull request, else `building` (shown as **Open**). `boardLayoutOf` gives four lanes and their width, or four that scroll when one would fall under `BOARD_LANE_MIN_REM` (`boardLayoutOf.test.ts`). `laneColumnsOf` picks the `PANE_RHYTHM` lane tracks for `BoardLanes` and `BoardSkeleton`. `needsYouPlacement.test.ts` checks that every loud attention reason lands as one Running card and in no other lane, and every quiet one stays a plain card in its own lane.
- Needs you count: `needsYouOf` counts the sessions with `attentionCountOf`, the count the places rail uses, and turns each loud reason into moves, one per open question. Each session then gets one card with its question count. `pr-approved` stays out and lands in `readyToMergeOf`. It also needs `requestChecksOf` to read `success` (`readyToMergeOf.test.ts`). Tested in `needsYouOf.test.ts`.
- One number: `useWorkspaceAttention` reads `attentionCountOf`, so the rail badge, the Now chip, the Home hero and rows and the board strip give one count (`needs-you-one-count.test.tsx`). The Overview Needs you drops a failure card (`agent-error`, `run-stopped`, `auto-needs-you`) when the board holds none of those reasons (`cardsOnBoardOf`). The away banner list is the reasons whose `ATTENTION_REASON_META` entry has `isBlocking` (`blockingReasonsOf.test.ts`).
- One event: `settleAttention({ sessionId })` runs on agent end, merge and archive. It writes `state_kind` back from `error` when `failureStandingOf` says every failure ended, then runs the bell sweep, so the card and the bell clear together. A failed write keeps the old state and shows the error (`settleAttention.sqlite.test.ts`).
- Two numbers, named apart: the rail and the dock say "N sessions need you", the bell says "N notices".
- Needs you in Running: `NeedsYouCards` reads `useNeedsYou` and draws one `NeedsYouCard`, an `InteractiveRow` with the tone of its reason on `CardNowLine`, per card. `BoardLanes` hands them to the `running` `StageColumn` as its `lead`, above its own cards, and adds their count to the lane head. A click calls `openAttentionTarget` with no reason, so the landing is the session's Overview and another workspace goes through `attentionTargetChannel` (`runTitleOverview.app.test.tsx`). Tested in `NeedsYouCards/index.test.tsx`, `lanes.test.tsx`, `needs-you.rows.tsx` and the u52 board scenes. The rail keeps `attentionCountOf`. Reminders are not on the Board ([capture.md](capture.md#reminders)).
- Card grammar (`shared/components/BoardCard`): `BoardCardLines` stacks the title, `CardMetaLine` and `CardNowLine` for the session card and for `WaitingCard`, which draws the needs-you cards. `useCardStory` reads what a session card says. `CardMetaLine` wraps, and its separator hides at a line start. `HoverCardBranches` names the branches in the hover card. `StageColumn` passes `density="row"` to the `done` and `archived` lanes. Tested in `cardRequestsOf.test.ts` and `StageBoardCard/index.test.tsx`. The `board-load-none`, `board-load-one` and `board-load-crowd` scenes show no session, one and sixty.
- Archive row: `StageColumn` draws `ArchiveRow` as the head of the `archived` lane and keeps the fold in local state, folded on mount. While the list loads the row has no count. Selection still reads the whole list, so Select all picks a folded session too (`lanes.test.tsx`, the `board-lanes` flow row).
- Held run: `attentionPlace` opens the held Lead first when two wait, and `LeadHold` asks at the end of its chat (`leadChat.hold.test.tsx`).
- Old entries: a history entry saved with the retired `board.layout` and `board.move` rows opens the stages (`needs-you.rows.tsx`).
- Merge order: `mergeOrderOf` proposes the order and its reason from `readyCarsOf`. It reads the mount, the base branch and the file count of a cached view. `MergeInOrder` in the In review lane head reads `useReadyToMerge` and `useMergeTrain`, which merges every ready car in that order (u50 merge train scenes).
- Merge train: `startMergeTrain` keeps one `mergeTrain` in the store, so the line survives leaving the Board. A second start while one runs answers `busy`. The train lives in the window that started it.
- Train engine: `mergeInOrder` serves the train and `mergeSeriesInOrder`. It reads each pull request before it updates or merges it. When its repository moved, `rebaseBranch` rebases the next branch onto the base of its pull request. After an update it waits for checks if the request had some. A read after `mergePr` confirms the merge landed. It polls the checks every 20 seconds for at most 45 minutes (`MERGE_WAIT`). A conflict goes to `resolveRebaseWithAuto`. Each stop has a test in `mergeInOrder.test.ts`, and `trainLineOf` gives the strip its line.
- Merge when checks pass: `pullRequest.mergeWhenGreen` calls the port's `mergeWhenGreen`, `gh pr merge --auto` with the method and `--match-head-commit`, gated by `canMergeWhenGreen` (GitHub only). Tested in `pullRequest.mergeWhenGreen.test.ts` and `prQueued.test.ts`.
- Settled branch: `isSettledOf` needs at least one branch. Every branch needs a known merged or closed request. A branch with no request, a failed fetch or an open request is not settled. No thread may be in `needs_answer` or `failed`, and no agent may have started after the merge.
- Settle time: `settledAtOf` is the latest merge time (`pr.mergedAt`, `mr.mergedAt`, else the stored link's `mergedAt`). A closed request and a Bitbucket merge carry no time, so a failure beside them stays.
- Settled drops: `attentionFactsOf` takes `settle` and drops only `run-stopped` and `unread-reply` that predate it. It also drops the run-bound reasons (`needs-approval`, `plan-approval`, `run-waits-for-go`, `run-paused-at-limit`, `auto-needs-you`) while no run is live. Every other `HUMAN_INPUT_REASONS` entry stays.
- Settled tests: `deriveSessionStage.matrix.test.ts` holds one row per reason. `settle/settledByHost.test.ts` holds one case per host.
- Failure standing: `failureStandingOf` reads `Agent` rows, never `agentTurnState` times. A failed row ends when its slot was re-run and completed later, its Lead delegation was replaced, or it predates the settle time. A pending, skipped or unrelated agent never ends it.
- Run stop: `workflowRunStateOf` reads `failureStandingOf` on the run's own agents. A `failure` stop ends when `run.orchestrationStop` clears or the same step is retried and completes. A later step of the run, or the same step in another run, never ends it.
- Lead stop: `leadStopOf` reads a blocked Lead as at rest (reason `recovered`, word **Done**) when `isAutoBlockRecovered` finds a later delegation for the same role and step that completed. A Lead at its limit stays. `isAutoDelegationReplaced` still excludes `blocked` (`isAutoBlockRecovered.test.ts`, `attentionWaitsOf.test.ts`, `autoRetryTargetsOf.test.ts`). The Overview Lead card reads the same fact.
- Failure writes: `deriveSessionState` takes the rows. It keeps the error of the agent being written and of any agent the owner cannot prove over. `deleteAgent` and `detachWorkflowFromSession` call the same function (`sessionMutators.test.ts`).
- Failure read: `stageInfoOf` passes `isFailureEnded` only when rows exist and every failed one ended.
- Boot repair: `repairErroredSessions` runs once at launch, after the ghost reconcile. It sets `state_kind` from `error` to `idle` when every failure ended. It leaves `updated_at` and `last_activity_at` alone and refuses while an agent runs (`session-error-repair.test.ts`, `repairErroredSessions.sqlite.test.ts`).
