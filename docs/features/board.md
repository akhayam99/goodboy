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

The lane count holds every card. The number on **Board** in the sidebar counts the sessions that need you.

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

How the Board and Home work inside is in [The Board](../architecture/board.md).
