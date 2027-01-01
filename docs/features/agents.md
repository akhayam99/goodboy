# Agents

Talk to agents, watch what they do and steer them while they work. You can ask questions without starting a session, see exactly what each agent was told and what it cost, and stop or redirect one without losing its work.

### Workspace chat

Ask about the workspace without starting a session. **Chat**, in the sidebar after **Tasks**, reads every project and never changes a file.

Your first visit opens a new chat, and if you opened Chat yourself, the message box is ready. An answer appears as it arrives, and it's already there when you open the chat again. Every answer names its model beside the provider's mark.

#### Act on an answer

When an answer is worth acting on, **Start work from chat** drafts a session from it. It opens **Start a run** with the brief, routed like any ask. Once you save the session, the answer keeps one quiet line, **Started** and the session title, and a click on it opens the session.

#### Queue a message

You can keep writing while an answer runs. **Enter** adds your message to a tray above the box, and the tray sends your messages in order when the answer ends. Click a queued message to move it back to the box, or remove it. **Stop** keeps the queue, which goes out after your next reply or at once with **Send now**. A message that couldn't be sent stays in the tray with its reason and **Retry**. A failed answer sends nothing more. Each chat keeps its own queue, so switching chats loses nothing.

#### Archive and rename

- Archiving a chat, from the list or the chat header, shows one toast with **Undo**, and ⌘Z does the same. The chat below takes its place.
- Chats you stop using move to **Earlier**, so you can archive them.
- When you open **Archived** at the foot of the list, the studio bar reads **Chat › Archived**, and **Chat** goes back to the list.
- A rename stays open with its error and **Retry** until it saves.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/agents-workspace-chat-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/agents-workspace-chat-light.webp" alt="Chat in Harborline, with the places rail on the left and the chat list beside it, grouped by Pinned, Today, This week and Earlier, and the chat What changed in payments-api this week open at its end: an agent result on hl/refund-rounding-test from an implementer and a tester, a question about a separate pull request, the answer Its own pull request, please, and Done, above a read only message box">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Ask in a session

Ask what is happening in a session without leaving it. **Ask** in the right rail, or **⌘L**, opens a pane beside the page. It stays open while you move between Overview, Runs, Artifacts and Context. On a narrow window it lies over the right of the page until you close it.

A suggested question goes out as soon as you click it. Answers link to the agents and files they mention. The last answer stays open, earlier ones fold to one line, and **Earlier** brings back a past question.

The pane is read only, so it never acts for you. Ask and Chat answer the same way. **Stop** keeps what was written and marks the answer stopped, and a failure keeps the text so far with its reason.

### Images in chat

Paste, drop or attach images in the chat message box, up to 10 per message, in PNG, JPEG, GIF or WebP. The model reads them with your question, on Claude, Codex and Cursor. Each image shows as a thumbnail in the message box and in your message, and a click opens it large.

The images of a message or a hint show as one row of small thumbnails, and what doesn't fit folds into **+N**. The goal keeps every image in view, each with its Remove control. Other files keep their file chip.

When you open one image, the others show in a rail on the left. Press the arrow keys or click a thumbnail to move, and press Esc to close.

### Roles

The Lead gives each agent the job it's good at. The app comes with nine roles: **Scout**, **Debug**, **Plan**, **Implement**, **Review**, **Test**, **Resolve**, **Docs** and **Generalist**. A role sets the agent's instructions and what it hands back. You don't pick a role when you start: every start is a Lead, and the Lead picks the roles.

**Analyze** on a failing check starts the Debugger. It reproduces the failure and proposes one fix, or two or three options with a recommended one, and you start the one you pick.

### Agent header

Find an agent, and see who it is before you read its work.

#### The Runs grid

**Runs** in a session lists every run and every agent you started on one aligned grid, with a state dot, kind, name, origin, state word, progress and age. It stays a list when the session has one run.

- The groups are **Needs you**, **Running**, **Idle** and **Finished**, with the newest first inside each. A group header counts its rows from two.
- **Finished** holds every run that is over: done, closed, replaced by a later try, or stopped by a restart once its session settled. A reply you haven't read lifts its row and shows a dot.
- A branch page lists every run that worked on that branch, finished ones too. A Lead that worked on two branches is on both.
- An archived run leaves Runs and stays on its branch page behind **N archived**.
- Click a row to open the agent, and use the right click menu for its other actions.
- Each request and each agent on the Activity page and in **Agents** answers right click the same way. A row with no agent, such as a refused step, offers **Show details**.
- **Start a run** on Runs starts a Lead.

#### State words

The grid, the page count and the Running card use the same words. A second Goodboy window shows them too: a run that stops or finishes in one window changes in the other without a reload.

- **Needs permission**: the agent waits for a permission.
- **Needs you**: the agent has an open question.
- **Needs you**, in the amber of a warning: the agent stopped without asking.

An agent that you stopped, or a restart stopped, stays under **Idle** as **Stopped** until a later try replaces it or, after a restart, its session settles. It then moves to **Finished** as **Done**, and **Continue** stays in its right click menu. Its row shows **Continue**, or **Connect** when its provider is signed out. **Continue all** at the top of the page brings back two or more agents that a restart stopped.

#### On the agent

The role, the task and the mark of the agent's provider share one row with its menu. The menu starts with **Continue** when the agent stopped or failed. Then come **Change model**, **Rename** and **Mark done**, and under a line **Stop** and **Delete agent**. When its account is signed out, the first row reads **Connect Claude**, with the name of that agent's account. Right click on the agent lists the same rows. The other verbs are in Search or run: **Open agent**, **Message this agent**, **Open in Changes**, **Give to the Lead** and **Take back from the Lead**.

Delete asks first and says what goes. The chat can't be brought back, and commits stay. On a Lead it reads "Delete this run?" and counts the agents that stop with it.

An agent still named by its role is titled by its brief, and a click on the title opens the full text. A double click on the title renames the agent, a run step or a Lead. A step keeps the new name in that run only. If a save fails, the old name stays and the error shows.

The header never repeats the agent's state or model. The state is the line at the end of the conversation, and a footer names the model when it changes.

### One page per agent

Open any agent or step on its own page, in every kind of run. The Runs grid, a chat card and a notification all land there.

The page says who the agent is, why it started, what its brief was and what came back. Its composer talks to that agent. The drawer beside a chat reads **Tool calls** and keeps the error that **Failed here** points at. A failed child of a Lead has one **Retry** at the end of its chat, once the run is at rest.

While the Lead works on a failure, the page reads "The Lead is still working on this step." with no button. After a replacement it reads "The Lead replaced this agent with Debugger 2." with **Open Debugger 2**.

A row of Now opens that agent's page.

### What the agent received

Check exactly what an agent was told. The top of each chat shows the message and who sent it, and opening it lists the **Goal**, **Plan** and files it carried. **Show text as sent to** the provider shows the exact text.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/agents-what-received-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/agents-what-received-light.webp" width="768" alt="The top of an agent chat: an Also received row with the chips Goal, Plan, 2 files and All, the message the agent was given, and its first answers each reduced to one line such as Searched the code, read applyWebhook.ts">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Transcript

Follow one agent's work as one conversation you can write in. Each finished turn says in one quiet line what the agent did ("Read 4 files, ran 8 commands (2 errors)"). A click on the line opens **Tool calls** beside the conversation at that turn. The answer follows, without the running commentary.

#### While a turn runs

- The line at the end says what the agent is doing right now, such as "Running pnpm in payments-api", "Reading webhook.ts", "Editing ledger.ts" or "Writing the answer". It reads "Thinking" when nothing has happened yet.
- The answer appears as the turn ends and never trails the agent by more than a second and a half. A click, a selection or find shows it whole.
- An agent that keeps a task list shows it once, as a checklist that updates in place.
- The plan, report and wireframe it writes show as chips under its answer.
- Questions and permission requests appear where you answer them.
- Each subagent is one line with its role, its task and its state, and **Open** takes you to its page.

#### Reading it

- A message you send sits near the top of the view, and the reply grows below it. The view doesn't follow the reply. **Scroll to latest** shows when the reply passes the bottom and takes you to the last line.
- A finished answer of plain text shows its first 12 lines with **Show more**. An answer that holds a code block or a table always shows whole. Earlier notes stay folded.
- **Copy** appears at the end of a message when you point at it or tab to it, and the right click menu of a message always has it.
- A message from the Lead appears once it is final, and a message you have read stays. While the Lead works on its next turn, the chat shows the thinking row and keeps the earlier messages.
- A message you type shows once, as you wrote it. Text Goodboy writes for an agent, such as a Lead delivery or a delegated brief, stays out of the view, so it never shows as yours.

#### Footer and Tool calls

Each turn ends with a quiet footer with its time. The footer shows the provider mark and the model once, and again when they change and on a stopped or failed turn. Its tokens and cost are one click away.

**Tool calls** on the right lists each tool call and file of every turn with its input and output, and nothing else. It has no reply field and no usage header.

#### The head

An agent page starts with a back button that names the page it opens, such as **Back to Lead** or **Back to Branch**. The title sits under it, on one line, with the same number as the agent's card. Hover it to read a long one whole. One quiet line under it says the state, how long the turn has run, the model on its provider and the branch. In a narrow pane the branch goes first, then the time, then the provider. The menu holds **Show in graph** and **Show in Lead chat**.

A Lead has the same head, with **Chat** and **Agents** and a menu with the reply length at the right. In **Agents** the menu also holds **Stop run** while the run is live.

Until the runs are read, the state, the view switch and the cost are empty boxes. An amount you see is always one that was read.

The cost sits in the message box, right of the level. It shows what the Lead has spent of its limit, such as "$98.84 of $100.00", and only goes up. Click it for the amount left and reserved, this request, the costliest agents, the raise steps and the Change limit field. An agent of the Lead shows the same chip. An agent you started yourself shows its own cost and opens the session limit.

A Lead turns its conversation into notes: the goal, what was decided, what you said binds the work, open questions, and what failed and why. The notes update after every turn, and the chat stays whole. **Notes** in the menu of the page opens a drawer where you can edit each heading and the open questions. Goodboy never overwrites an edit, and editing one heading leaves the others to update.

The Lead knows what changed. When its pull request is merged or closed, or a branch is switched, rebased or detached, it reads one plain line about it on its next turn, once.

When every branch of the Lead is merged or closed and you write to it, a card says **This branch is merged.** (or **Pull request #421 is closed.**) and that your message is waiting, before any helper starts. The session reads **Needs you** with the same words until you choose. A message sent from a review thread, a rebase conflict or the phone says it is waiting, never that it was sent. **Start a new Lead** starts one with your messages as its goal and the notes carried over. **Continue here** sends every waiting message to this Lead, tells it to do the work here in a new pull request, and the card does not ask again.

A Lead has no side column: its page is the chat. The agents it starts in one turn are one group of rows, in the order they started. A turn runs from your message to your next one. The head says the work, the projects and "1 of 4 done".

Each agent takes two lines. The first says who does what: the role, the task, the model and the time. The second is news. A running agent says what it does now, such as "Editing creditWriter.ts". A done agent says what it found, with a link to its report. An agent that waits is one faint line. A click on a row opens the agent.

A thin ring around the icon shows the state. It fills with the time the agent has used out of the time Goodboy expects, and turns slowly when there is no estimate. It is full in green when the agent is done, in amber when it needs you and in red when it failed. While an agent runs, the time reads "1m 40s of ≈ 4m" when Goodboy has seen enough past work like it.

An agent that moved to another provider, or took over from one that failed, keeps one row that says **2nd try**. Click it to read why. When an agent fails and the Lead already works on it, the row says "The Lead is on it." Once the run rests, the row offers **Retry**.

When a group is over and has left the screen, it folds into one line, such as "Built and checked it, 4 agents, 19m". Nothing folds while you look at it. Click the line to read the agents again, with the short messages the Lead wrote between them. In an old run every group but the last starts folded.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/agents-transcript-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/agents-transcript-light.webp" alt="An Implementer agent reinstalling dependencies in payments-api: its turns each reduced to one line such as Read package.json, ran a command, the checklist Remove node_modules in payments-api, Install with pnpm and Run the export tests, and the Tool calls drawer open beside the conversation with each step of the turn">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

#### A chain or a plan in the chat

When the Lead runs several agents in order, they are one group too, in the order of the steps. A step that waits says what it waits for, such as "After the Implementer". Past three waiting steps, one faint line counts the others. Past five agents, the done ones fold into one line. An agent that isn't ok stays open.

### Agent suggests

When an agent recommends another role, its transcript shows **Agent suggests** with the reason. Pick the provider, model and effort on the card, then press **Start**, and the new agent starts with that reason and what the previous agent wrote.

### Queue or send now

You can keep talking while an agent works. **Enter** queues your message for the agent's next turn. **⌘Enter** interrupts the turn, so the agent reads your message now. The round button stops the agent while the box is empty, and sends as soon as you type.

The queue survives a restart. A queued message stays saved until the provider accepts it, so a refused send puts it back and a crash doesn't lose it. A message to an agent the Lead started waits there too while that agent finishes its turn, and goes out by itself when it ends.

**Send** to an idle agent saves the message the same way first. When the agent starts at once, you see nothing extra. When it can't start, the message stays at the end of the chat:

- **Not delivered**: the row shows the reason on hover and **Retry**. Click the row to put the text back in the box. It keeps that state after a reload and waits for **Retry**.
- **Sends when you Continue**: the agent is stopped.

Other saved messages start on their own when the session opens, and never twice.

### Message and document fields

Write to an agent the same way everywhere.

- Every message and document field takes markdown with **Write** and **Preview**, and takes files by paste, drop or **Attach**.
- A message sends on **Enter**, with the same **Send** button in the session, Ask and Chat composers. A document saves on **⌘Enter**.
- What you type in the message box, in **New session** and in an answer to a question survives a reload and an archive. A send that lands clears it.
- When every provider is over its limit, a button that sends says so instead of doing nothing.
- Files go wherever text goes to an agent. That covers Chat, Ask, a reply, an answer to a question, a hint and a denial reason. It also covers a wireframe change, **Move to Auto**, **Launch session** and **Turn into work**.
- A model chip sits wherever a turn starts: Chat, Ask, a reply and **Move to Auto**. A field that stays on your machine has none.
- Files on an answer wait in memory until the agent gets them, so a reload before that drops them.

### The Lead page

A Lead run and every agent under it share one page, with one session head and no side column. The chat and its head sit in one centred column. The message box keeps one height. What needs you is a card in the chat, and a push is asked on its row there.

#### Using the page

- In the chat, a click on an agent's row opens the agent. Its page shows its cost, its commits and its checks.
- A page has one **Stop**. On a running agent it sits in the box you type in. **Esc** goes back.
- Back from an agent opened in the Lead's chat returns to its row in the chat. After a restart, back opens the agent that started it.

#### An agent's page

An agent's page starts with its task and when it is done, then shows where it runs and what it was given. Where it runs names the provider and the model. The box you type in names the agent's model.

Under the model, one line says why the agent runs there. It reads the weight the Lead asked for, the model, the provider and the effort, then why that provider came first. It says so when the effort asked was lowered or not offered.

When a guard moved the Lead's pick, the line says why and the Lead's own words follow. When your account can't run the model asked for, the agent runs on another model of the same strength, on another provider when needed. The first such agent says so and names the model it ran on. An agent started before weights keeps the line it had.

**Candidates it weighed** lists every model the agent weighed when it started. Each shows how much room was left and its agents in the last hour. The first row of a provider also says where that provider sits in your order. A model it couldn't use is struck through, with the reason.

### Questions in the chat

Everything that needs you is a card in the chat, at the place where it came up. In a chat, a card means that you are needed, and nothing else is a card.

- One card is open at a time, and each other one is one line at its own place. Click that line to answer it first.
- What stops the whole run comes first: the limit, a held run, a merged branch, nothing that could start. Then the oldest.
- Scroll away from the card, and one line over the message box says what waits. Click it to go back.
- Your answer folds into one line, such as **You approved the plan**. A question that went away by itself leaves no line.

With an empty message box you can answer a permission, a plan or a next step from the keyboard, once the card has been on screen for almost a second.

- **1** to **9** marks an answer. Nothing is sent yet, and if you go on typing, the number starts your message.
- **Enter** sends the marked answer, or the one main answer. A push, a pull request, a deletion and money always need a click.
- **Esc** takes the mark away. It never says no for you.
- A question is different, since one press sends. In the message box a number is always text. **1** to **9** answer when the focus is on the question, or after a panel over the chat closes, and only while the message box is empty.

#### Permissions and questions

- A permission asks with **Allow and continue**, **Always allow**, **Deny** and a `⋯` for the rarer answers. The button you press shows it is working at once, and the others wait. One line stays in the chat for each answer, such as "Allowed rm -rf node_modules". A request nobody answered leaves one too: "Asked to run pnpm db:migrate. Nobody answered, so it was not run."
- The card shows the whole command, with its folder and branch. A command longer than 12 lines shows its start and its end, and you can allow it only after **Show all**. Characters you can't normally see are marked. A change to a file shows its changed lines. One that Changes can undo can be allowed without **Show all**.
- A question is the card of [Home](board.md#answer-a-request). Press an answer to send it, or write your own. **Undo** takes it back for five seconds. While the agent waits for another answer, the line says **sends with the rest** and keeps **Undo**. An answer you picked before and never sent says so under the answers. The question never takes the focus from the message box. A press on a question, a plan or a command counts only when the button kept its place. If it moved just before, the card dims and you press again.
- On a Lead, a permission, a question or a push of an agent opens in the row of that agent, and names it and its project. When two wait, one is open and the other is one line in its own row. An answer folds to one line there. **Open agent** goes to its page. The Lead waits for your answer before it goes on.
- **Allow and continue** covers the one command or file on the card and nothing else. If it can't be allowed that way, the button is gone and a sentence says what to do instead. Where only the tool can be allowed, the button says so: "Allow reads in apps/billing until this turn ends".
- Goodboy never offers **Always allow** for a command that can run any other, such as `bash` or `sudo`.
- Several reads in one folder, or the same command twice, are one card with one answer, such as **Allow all 8**.
- A command that the job of an agent can't run never asks you. The Lead hears why and goes on another way.
- On a read, **Always allow** names the folder ("Always allow reads in apps/billing") and a session or workspace allow stops the ask. The Lead never asks to read inside your projects, and in Full access it runs without asking, still read only.
- An **Always allow** that couldn't resume reads **Stopped before your answer** with a filled **Continue**.

#### Failed and stopped

- A failed turn keeps **Retry** at the end of the chat and **Failed here** where it failed. A failed child of a Lead shows **Retry** only when the run is at rest or stopped. **Failed here** opens its explanation in Tool calls, even after a later success.
- A stopped agent reads **Stopped by you. What it wrote is kept.** with a filled **Continue**. A stopped subagent offers **Continue**, never **Retry**.
- The Lead's limit, failure and project ask are cards in the chat too: **Raise and continue**, **Retry**, **Use payments-api**.
- When a run ends with changes, the dock lists each branch it works on. A row reads **hl/reinstall-deps 2 files changed** or **hl/ledger-sync 10 commits**, and opens that branch's changes.
- After three rows, **+2 more** shows the rest. A branch with nothing isn't listed, and the dock says nothing when nothing changed.
- The dock has no button of its own. A branch with conflicts reads **2 conflicts** in a warning tone, and its row opens that branch's changes.
- A branch that is detached or whose worktree is gone isn't listed.
- A wait elsewhere in the session stays in **Needs you** at the top, never in this dock.

#### Writing while a permission waits

A message you send to an agent that waits on a permission denies that ask, and your text becomes the reason the agent reads.

- The box says so first: **Your message will deny this, with your text as the reason**. Send reads **Send and deny**, and so does Retry on a **Not delivered** row.
- On a Lead, a message goes to the Lead and never answers the ask of an agent it started. That card stays open, the box says nothing about it and Send stays **Send**. To deny it, use **Deny** on the card, or **Deny and tell it why** in its menu.
- If the message can't be sent, the ask stays open.
- A message you queued during the turn waits in the tray while a permission is open, and you can still edit it. It goes on once you answer.

### Stop and Continue

Stop an agent without losing its work.

#### Stop

- While a turn runs, the dock says what the agent does now, with its clock and one labeled **Stop**.
- On a Lead it names what it stops, as in **Stop Lead and 2 agents**. On a step page it reads **Stop step**, and then the step reads Stopped and the run is paused. You stop a single subagent from its right click menu or from its own page.
- Search or run and the right click menu say **Stop** too. **Esc** twice presses that same button, when no menu, drawer or dialog is open.
- Stopping keeps what the agent wrote and offers **Continue**. A turn that waits on a permission ask stops the same way, and the ask stays undecided.
- **Stop** waits until the process has exited, and the button and the line read **Stopping** and stay busy. When the exit takes more than 5 seconds, they read **Still stopping** with **Force stop**, which asks again.
- If Goodboy can't stop the agent, the agent stays running with the error shown.

**Stop** halts an agent and **Stop run** halts a run. **Pause run** sits on the run page only. **Stop run** acts at once, and its toast offers **Continue**. On a Lead it stops the Lead and all its agents, from its row, its page, your voice or your phone, also when only its agents work. **Continue** picks up an agent, a step or a run, and **Continue all** picks up several.

#### Stop all

**Stop 2 agents** in the session menu and Search or run, and **Stop all (N)** at the top of Runs, stop every running agent of the session. They don't ask first. An agent waiting for your permission is included. A Lead at work stops first, with its agents, so it starts nothing by itself. A Lead that only waits for your answer stays as it is.

To stop them all at once, open the list of what runs in the top bar and press **Stop 3 agents**. It says **Stop the Lead** when no agent works but a Lead could go on by itself. It stops the agents of every session in this workspace, the ones that wait for your permission too, and a Lead with its whole run. Nothing starts again by itself. Your scripts and a transcript go on. The message that follows has **Continue** for all of them, and **Retry** when one didn't stop.

A toast reports "Stopped 4, 1 still running". Its **Continue** brings back each agent that really stopped, with its work kept. It never touches an agent that is still running, retries only the agents not yet brought back, and skips an agent that has started again. For a Lead it sends one message that names the agents the stop cut off. If you wrote to the Lead in the meantime, **Continue** in the toast leaves it alone and says so. You can still press **Continue** on each agent.

#### After a restart

- An agent that was working when you restart or update Goodboy picks up where it stopped. **Continue all** brings back every one a restart stopped.
- A review fix closes only once its process has exited. A fix stopped in a lane offers **Continue** for every fix the lane closed.
- A run stopped between steps offers **Continue** for the run.

### Quiet agents

Tell a working agent from a stuck one. When a running agent has written nothing and used no processor time for 5 minutes, its row says **Quiet for 12 min** instead of showing only the running time. The agent keeps running until you stop it, and the note clears the moment it writes again. Goodboy checks every 30 seconds and only shows the note when it can read the processor time of the agent's processes.

### Turn footer

See what each turn cost. The line shows the model with its provider mark, the duration and the estimated cost, and the detail adds tokens, cache share and context window.

### Tool call states

Tell at a glance what a tool call did: **Running**, **Done**, **Failed**, **Needs permission**, **Stopped** or **Denied**, with elapsed time and readable input and output.

A command (Bash, shell) opens to its command as `$ command` and its output in monospace:

- The output is cut to its last 40 lines with **Show all N lines**, and the exit code is in the heading when the provider reports one.
- **Copy command** and **Copy output** copy each part.
- **Run in terminal** opens a new tab of the session terminal on the folder the agent ran in and types the command. It never presses Enter, and several lines go in as one paste so none of them runs by itself.
- **Ask about this output** attaches the command and its output to the composer of the agent that ran it, without sending it.

A code block in an agent's message has its own header with the language on the left and **Wrap** and **Copy** on the right. A long line scrolls inside the block until you turn **Wrap** on. A shell block (`bash`, `sh`, `zsh`, `console`, or untagged and starting like a command) also shows **Run in terminal**. An archived session keeps **Copy** and drops the other verbs.

### Composer plus menu

Do more from the message box. The **+**, named **Add to message**, opens **Attach files**, **Add Figma design** and **Run a script** (`$`). `$` lists your saved scripts and the `package.json` scripts you pinned.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/agents-composer-menu-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/agents-composer-menu-light.webp" alt="The message box of a chat with the plus menu open, listing Attach files, Add Figma design and Run a script ($), next to Edits: Ask first and the GPT-5.6 Sol model">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Attach files

Hand an agent images, PDFs, CSV and text files, up to 10 at a time and 10 MB each, by paste, drop or pick. The reply to an agent takes them too. **Add to message** on a script's output or a terminal adds the text the same way. It arrives as a file titled with where it came from, redacted and cut to its last 24,000 characters.

### Drift warning

Goodboy tells you when an agent steps outside its role, like a planner editing files. It checks each turn against the role and sends a notification.

### Subagents from plan parts

Run a plan part by part. An implementer given a plan splits into one subagent per part, shown as 3.1 and 3.2. A plan can give each part done-when checks and the files it expects to touch.

### Lead

A Lead hands work to helpers, writes a plan only for work with parts, and asks you only when your [level of initiative](start.md#initiative) says so. It answers a question from a quick search and sends a scout to read the code, so its own context stays small.

A review you ask for always starts, on the model you name. If that model can't run, the Lead tells you and asks which one to use. A small change that is your whole request goes to one helper with no review, and the Lead doesn't wake up after it. The Lead fixes a typo itself, in up to 3 files and 30 lines. Its chat shows one card with the files, and **Undo edit** takes the change back until you push.

Work with parts gets a plan with a short approach and its steps, and each helper says which step it works on. The Lead can add, split or drop a step later, and each change is one line in the chat. A change that only drops steps keeps your approval, but an added or split step asks you again.

The Lead writes in the first person, in at most three plain sentences. It handles a refusal or a limit itself and never sends you to settings or permissions. Asked for one agent that does everything, it says in one line that none does and splits the work by role.
When a Lead message names an agent by its role, such as the implementer or the reviewer, the name is a chip with the role icon. A click opens that agent beside the chat. A role with two agents running, or two finished ones and none running, stays plain text.

When there is something to make, the Lead hands the work to the narrowest role that fits:

- a CI fixer for a red check
- a Scribe for pull request text
- the Git agent for a rebase, squash, reword, a new base, closing a pull request or a remote branch delete
- a Tester for tests
- Docs for the README or changelog
- the Implementer for code changes, as the fallback

The Lead asks for a weight and an effort for each, Goodboy picks the model from the providers you turned on, and the Lead reads what comes back. When its pick can't run, the helper starts on the best model left, and its reason says why. A helper you continue keeps its model.

When the provider a role would use is at its usage limit, the work moves to another connected provider, on a model you haven't hidden. Any role can run wherever the Lead can. If a provider cannot limit a role, the role runs on its brief. Goodboy puts back any file it changed outside its job and keeps the patch.

When no provider can take a role, the Lead hears each provider and why. It reads "Claude: weekly limit until Sat 21:59. Codex: cooling down after a limit." and points to **Workspace › Models**.

When a new Implementer child's task fits a narrower role, Goodboy refuses it once and names that role. The Lead can resend it with a reason.

A Reviewer starts only for a change past 200 lines, a change to a protected file or a force push. A smaller change is finished without a review, and the Lead says what it checked.

Every new run from **Start a run** has a Lead, unless you named one role, and there is no switch in Settings. Its row on Runs and in the Overview reads "Lead", or "Lead · plan Fix flaky tests" when it follows a preset. A run started from review comments reads "From comment LedgerPage.tsx:24", or "From 2 comments".

#### The Lead page

- A Lead uses the same words as every other row: **Running**, **Needs you**, **Stopped** or **Done**. A Lead at rest with nothing open reads **Done** at every level. A plan that waits for you reads **Needs approval**. The reason for a wait, such as a question, the limit or a failure, stands next to it.
- The Lead page is the page of its run, inside Runs. It shows the chat at full height. A **Chat | Agents** switch in the head swaps the chat for the agents of the run.
- **Agents** has one entry for each thing you asked, in the order you asked it. An entry shows your request, the answer of the Lead and what came out: pull requests, files and reports. Press it to read the whole answer and see who did the work.
- What runs or waits for you is open by itself, and what you open stays open. The sentence at the top counts what needs you, what is at work and what is ready. Press one of its words to go there.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/agents-run-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/agents-run-light.webp" alt="The Agents side of a finished run: a sentence on what came out, seven requests with their answers, and one open on its two agents">
</picture>

<sub>Screenshot from Goodboy 0.68.1</sub>

- A click on an agent opens its story right there: what it said, what it made, its model and cost, and each try. The agent that waits for you has **Answer**. An agent whose request nobody answered says so in its row, also when its work is done, and its story lists each command under **Not run**. In a busy run the finished agents fold into one line, such as **31 done**.
- A run started from review comments draws one line at the top of the page. It says who wrote the comment, its file and line, and whether it is open. Three comments read **3 comments · 2 open**, and your own note reads **Your note**.
- A click on that line opens the comment beside the chat, with its actions, and the run stays on screen. With several comments the drawer says **1 of 3**. Escape closes it and returns to the line.
- When you write to a Lead while its agents work, the note goes in at once. Its tree row reads **Not read yet**, and you can edit or remove it until the Lead reads it. Once it's read, the row leaves the list. A permission answer, an automatic continue or an answers message is never a note, and a note shows your own words, with nothing in front.
- A note sits quietly under the agent that was newest when you wrote it, in smaller faint text on two lines, and the agents keep the stronger weight. Goodboy never folds a queued note away, so you can still edit it. A click on a note opens the Lead.
- A permission you allowed or denied shows as a small icon on the agent that asked, with a count when there are several. Hover it for the tool names. It never adds a line to the list.
- A plan or a report an agent wrote is a chip on that agent's line in the chat, and one click opens it in Artifacts. The list has no row for it.
- One task is one row. A task the Lead handed to another agent after a failure shows once, with the state of the last try, and a settled row shows no cost.
- An ask to push, open a pull request, add a dependency or change a protected file appears in the action bar. It has one main answer and one quiet one.
- With **Close the work** at Lead, a Lead that decides the work is done ends in **Finished**, once no agent is open and nothing waits. A message from you opens it again.
- ⌘K lists one row per open Lead, and the [Board](board.md#session-card) shows which session waits for you. There is no Work page, and a window left on it opens on the Board.
- The Lead's state shows once, at the end of the chat, as in **Waiting for Implementer and Tester**. While any agent waits on you, the run reads **Needs you** everywhere.
- Each Lead conversation is titled by what you asked it.

#### Its agents in the chat

- Each agent has a short name for what it does, such as **Review the payments-api side**. The Lead gives the name, or the first sentence of the task stands in. The role is the glyph beside it. The same name shows in the chat lines, the result cards and what the Lead reads.
- A Lead can hand work to as many agents as it wants, and four run at once. The others wait under **Queued**, and each starts by itself when a running one ends. Two that write in the same folder take turns, and the one that waits says who uses the folder. **Stop** clears the queued ones too.
- An agent can also work straight in a project folder. Its line then says how many files it changed, and a click opens them in **Changes**.
- An agent takes two lines. The first is its name. The second is its role, then who asked for it when another agent did ("from Planner"), then its time.
- In the list of all conversations, a finished conversation keeps its helpers behind one line under it, such as "3 helpers". The most urgent state of those helpers sits beside the count. An agent with helpers of its own folds the same way, and a fold opens by itself when a hidden helper needs you.

#### Agents in the chat

- The chat shows each agent the Lead starts as a row of two lines. A click or Enter opens the agent. To stop that agent, right click its row and pick **Stop**. While it works in the browser, **Stop** is on the row.
- While an agent works in the browser, its row lists the steps: the last five, and the last one that failed. Between two steps it says Thinking. When the work is over, the list closes to one line that opens again. The agent's page shows the same list.
- **Open** on a finished agent reveals it in **Agents** and keeps the Lead in view.
- When an agent reports back, one sentence on its row says what it did. Work that isn't ok says so first. Red checks show with their names.
- The Lead's reply adds only what the reports mean together.
- When you write to an agent the Lead started, your message goes on with that agent's work, in its role and on its model. The answer goes to the Lead. While the agent works, your message waits for its turn to end.

#### Plans

The plan waits in the chat, after the Planner, with its steps, **Approve and build** and **Read the plan**.

- Approving in the chat or in the plan drawer folds the card at once, and the Lead moves on to Build. An approve of a version that is no longer current is refused and names the current one.
- While the plan waits, a message to the Lead is a request for changes, and the Lead reads it at once. With two plans waiting, the Lead asks which one you mean.
- While the Lead reads a message you sent about the plan, the card becomes the line **Plan 1 is on hold**, with no Approve. If the Lead only answers you, the card comes back.
- While a Planner writes a new plan, plan 1 stays on hold. To keep plan 1, open it and approve it there.
- Then the chat asks **Approve plan 2?**, and plan 1 reads **replaced by plan 2**. A step reads **New** or **Changed** when plan 1 did not have it like that. When you ask for a new plan, the Lead makes the next version of the same plan.
- When the Planner fails, the chat asks **Plan 2 failed. Try again?** with **Retry plan 2** and **Keep plan 1**.
- The Lead can drop a plan it replaced. When you approve plans, the chat asks first, as in **Drop the plan?**, with **Drop plan 1** beside **Approve and build**. Otherwise the plan goes at once. A dropped plan no longer asks for approval.

#### How the Lead manages its agents

- An agent that can't finish comes back to the Lead at once, while the others keep working. The Lead must then decide to go on with it, give the task to another role, let it go with a reason, or ask you with a **Next step** card. An agent comes back twice at most, and a task is handed over three times at most before the Lead asks you.
- Each task goes to the narrowest role that fits.
- The Lead talks to the agents it started. It can give new instructions to one that ended, and that agent keeps its role and its work. It can send a working agent a message, which the agent reads when its turn ends. It sends one agent four messages at most.
- The Lead can stop an agent, and the line reads **Stopped by the Lead** with the reason.
- The Lead also tidies its own work, so the run never waits for nothing. It can close an agent as done, mark a step skipped, or discard an agent. A working agent stops first. A discarded agent leaves the chat, and its conversation is kept.
- The agent's line reads **Closed by the Lead**, **Skipped by the Lead** or **Discarded by the Lead**, with the reason, and a skipped step counts as done.

#### Limit and control

- Set a **Limit** once per workspace.
- Change, raise or remove the **Limit** of a running conversation from its word under the title, such as "Limit $5.00". Clear the amount to remove it. **Undo** is there. When the limit comes from the workspace, the "from Harborline" tag in the popover is a link to Workflows, Every run.
- The smallest limit pauses the Lead. A session limit under the Lead's own lowers it, and the chip says which one wins.
- An agent's page, a run's page and a Lead page have the same line under their title, with the state, one sentence, what that agent spent and its settings. A Lead reads "Stops after the plan · Ask first · Limit $10.00", an agent "Ask first · No limit". Each word opens one choice, and its tooltip says what it changes.
- A Lead that started agents shows two amounts there. **Lead** is what its own conversation cost. **This run** adds every agent under it.
- Next to the Lead's amount, a percent such as **18%** says how much of the run the Lead itself cost. On a run over $0.50, a share above 25% reads in the warning color. The Lead's figures count from your last message to it, so an old run doesn't inflate them.
- The **Limit** popover shows **Spent so far**, the amount the limit is checked against. It can differ from **This run**.
- The model is picked in the message box, beside **Send**. A dot on it means this message is off the default, and the picker names the default with **Use default**. **⌘⇧M** opens the picker, **⌘⇧E** opens it on the effort row.
- A Lead page shows its level of initiative in the message box, and **⌘⇧P** opens it. It starts on the workspace default, and a pick changes this Lead only, from what it starts next. **Make level 2 the default** saves the pick for the workspace, with **Undo**. An agent already waiting for your go keeps waiting.

#### Messages to a Lead

A message to the Lead takes the same files as the session chat, a PDF included, and the Lead reads them with your words.

An image follows its work. A new agent gets the images that are still open, never the whole chat. Once a plan names an image, only the steps that name it get it. An image is done when an agent that changes files finished its work and said it acted on it, or when you mark it done. A run that stopped or failed, or an agent that only read the image, leaves it open. The dock says how many images are still in play, and reads **Show images** once all are done: open it to mark one **done** or **reopen** it.

A message you send while the Lead works waits at the end of the chat as a grey bubble, until the Lead has read it. Several keep the order you sent them. Each one reads:

- **Waits for this reply**
- **Waits for** the task it waits for
- **Not delivered**, with the reason

**Send now**, **Retry** or **Change limit** sit under it. **Edit** or **Remove** take the message back, with its text and files, until the Lead has read it. Once the Lead has, the message shows in the chat before the turn that read it.

#### The Next step card

When the Lead needs a choice, it shows one **Next step** card, never a yes or no question.

- The proposed agent is the first option, such as **Start implementer**, tagged **Recommended**. One or two others follow, one row each.
- The card says the goal in one sentence, then up to five short steps. **Show the full brief** opens what the agent will read, in place.
- The main button reads **Continue**. A hint stays hidden until you press **Add a hint**. The card waits behind a plan that waits.
- An option other than the first declines the proposal and tells the Lead your pick. **Not now**, the last row, declines and tells nothing.

#### When the Lead stops

A Lead goes on while your settings allow it, and stops when one of these happens:

- Its limit: the chat asks to raise it, with three amounts, **Raise and continue** and **Stop run**. Agents that still run finish their work, and a raise picks the run up again.
- Its limit running low is not a stop. When a tenth or less is left, the cost in the message box turns yellow. The amounts to raise are behind it.
- Three replies that leave the work where it was: "The Lead replied 3 times with no next step." with **Retry**.
- With no spend limit set, six returns in 30 minutes: "Agents came back to the Lead 6 times in 30 minutes, so it paused to stop a loop. Retry gives it their results to decide again." with **Retry**.
- An agent that keeps coming back, or a task handed over again and again, ends in **Needs you** with its reason.
- An agent that wrote its plan or report and adds what it could not do reads done, with that note, never failed.
- The Lead runs one kind of agent on one brief twice at most. A third try waits for a new brief or role, and the Lead says why in one line.
- When the Lead can't decide its next step, it reads **Failed** with the reason and a **Retry**. A message you send retries too.

An agent of a Lead has no time limit. One that shows no output for 30 minutes, with no tool still running, reads **Needs you**: "No output for 30 minutes." with **Retry**. An agent waiting on a question waits as long as you need.

Two helpers of one agent run at once. A third waits under **Queued** and starts when one is done, and it leaves if the agent stops waiting for it.

When the work rests, the Lead reads **Done**. **Mark done** in its menu closes it, and writing to it again reopens it. **Stop** and **Retry** work from every Goodboy window, and a failure says why under them.

#### Hand an agent to a Lead

Use **Give to the Lead** in the menu of an agent you started yourself. That means an Implementer, Tester, analysis agent or Generalist that isn't part of a Run. The agent is read only from then on. Agents started from Start a run never show it.

A finished agent offers no **Continue with** card for a next role. Say what should happen next to the Lead, or leave the field empty and the Lead decides from the chat.

The agent keeps its chat and its files, but you can only read them from then on. **Take back from the Lead** gives you the agent back. Inside a Lead conversation, the other next-step buttons stay out of the way.

#### Checks and push

- In a project's settings, a script row has a second button, **Use as an Auto check**.
- After an agent that writes finishes on a clean tree, Goodboy runs the scripts you ticked, one at a time, with a 5 minute limit each.
- The agent's page says **Checks green**, **Checks red** with the script names, or **Not checked** with the reason. The Lead reads the same line. Its row in the chat names only red checks. With no script ticked, nothing is said about checks.
- **Not checked** gives one of these reasons: timed out, the tree changed or has uncommitted changes, or the checks couldn't run.
- **Retry checks** on that page repeats them on the same commit from any window.
- When you ask the Lead to push, Goodboy pushes the checked commit after the agent finishes and its checks aren't red. The row of the agent says **Pushed**, **Not pushed** with the reason, or asks you. The agent's own page shows the same.
- A force push keeps a backup of the online version it replaces. It pushes exactly the commit that was checked and waits for one **Force push** for the whole batch. You answer it in the chat, on the row of its agent or, for more than one branch, at the end of the group. When the row is out of view, the line over the box takes you to it. The button reads **Pushing** while it works, and it still reads so after a reload or in a second window.
- On a branch you brought in, the row can also skip the question for the next force pushes of that branch in this session. Changed files and unseen commits on origin still ask. The answer ends with the session.
- Then the row shows each branch in place: pushed, **Not pushed**, or the reason with **Retry push**. A failure reads in one sentence, such as a failed hook, a changed origin, an unfinished agent or red checks. A refusal by the host, such as a protected branch, reads as the remote's rules, not as your hook. The full output of git and its hooks waits under **Details**. **Undo force push** on that row restores the branch on origin first, then here.
- A branch that is not online yet is pushed as a first push, with no **Force push** row. When the changes of the branch differ from where the agent started, the row says how many files differ and always asks.
- A project hook that refuses the push reads "The project's pre-push hook failed". It offers no **Retry push**, and its output goes to the Lead as a red check.
- A push that Goodboy lost by closing midway turns into a failure with **Retry push**, once it has been pushing for 100 minutes. A push that ran but whose result couldn't be saved is reported, and Goodboy keeps trying to save the real result until it can. Both show their reason and **Retry push**.
- **Retry push** appears once, for a failure that can still pass. If the retry is held again, the row stays with the new reason.
- While the Lead has a push of a branch open, the Branch page says which moment it is. It reads "The Lead pushes this branch when its agent finishes", then "The Lead waits for you to confirm this push", then "The Lead is pushing this branch". While it waits, **Review the push** takes you to the ask. **Push**, **Force push** and **Rebase** leave that branch in every window. They come back when the push settles or the run stops.

#### Safety

- When an agent the Lead started asks Goodboy to push your branch, open a pull request or merge one, Goodboy refuses. It gives that agent no git host token.
- The agent can read and comment, and its report says what should be pushed.
- When an agent that writes finishes and its branch changed online while it worked, its card says so: "The branch changed online while this agent worked." The report the Lead reads says so too. When Goodboy couldn't check, the card says that instead.
- The files an agent that writes changed include the ones it committed.

#### Helpers

An agent that waits on a question can say it needs a Scout or an Investigator. The Lead answers it itself or starts one. The helper shows one level under the waiting agent in the chat, and the Lead hands its report back with the answer.

A helper counts as one agent and two attempts of the limit. An agent has two helpers at most.

### History rewriter and Scribe

Let three helpers work on your history, your branches and your pull request text without the power to push. The Git agent changes a pull request's base and deletes a remote branch, and it asks you before it deletes, because that can't be undone. A changed base shows **Undo**. **Write with Scribe** in the create form writes the title and description, and you read and edit them before you press Create. If it fails, the card says so and offers **Retry**.

### One language per session

Get agents and summaries in the language of your goal. To fix the language instead, pick a **Language** in **Workspace › Rules › About you**, and **Auto** keeps following the language you write in. A chosen language holds for agent replies, session titles, summaries, Ask and the line that opens the Overview. It never translates your own words, your code or your commit messages.

## Under the hood

This part is for contributors and agents who change the feature.

- Entry reads: **Mark done** waits for the open questions (`AgentFacts.read`, `agent.done` needs `record`). `LeadHeadTail` draws `ActionSlotSkeleton` until `autoTreeViews[sessionId]` exists, and `loadAutoTrees` stores an empty list for a session with no run, so no run and not read differ. The composer draws one `ActionSlotSkeleton` in the Send and Stop slot until `isTurnReadOf` says the agent's turn is known. A light agent row is not the turn. Tests: `agent.read.test.ts`, `LeadHeadTail/index.test.tsx`, `isTurnReadOf.test.ts`, `SendControl.test.tsx`.
- Provider of an agent with no choice of its own: the session's default, then the first provider you turned on in Provider order, then the workspace default (`agentProviderOf`). Test: `agent.read.test.ts`.
- Lead page: `LeadPage` draws only the shown agent's `AgentDetailPane`, with no rail. The Activity page draws a run without a Lead as one entry (`ActivityRunRow`). Details in `docs/auto.md`.
- Agent card: `agentCardOf` turns `declared.envelope` into the verdict and facts. A result with no envelope keeps the old state word. A child agent draws as `AgentRow`, in the card and in `AutoTrace`, and Open in Changes lives in the agent menu.
- Git agent: job `git` with the `history` set in `JOBS`, running its history and branch commands in its own shell. Its five marked actions are `performHostAction` kinds `retarget`, `close`, `deleteBranch`, `renameBranch` and `dropArea`. `performAreaAction` runs the last two on the store (`renameMountBranch`, `unmountMount`, `branch_rename_checked`). A drop keeps a run branch with commits on no remote and says so. It deletes only an empty one through `deleteBranches`, so Restore works. `diskBranchOf` gives `loadMounts` the branch the folder is on. `closeHostAction` closes through `closePr`; `offerRetargetUndo` is the undo and `answerBranchDelete` answers the `branch_delete` ask. Tests: `gitRole.sqlite.test.ts`, `publishHostAction.test.ts`, `offerRetargetUndo.test.ts`, `m263-auto-git-role.test.ts`. Details in `docs/auto/roles.md`.
- Lead role chips: `AssistantText` runs a Lead message through `useLeadAgentMentions`, which calls `linkAgentMentions` over the session's agents and rewrites the first mention of a role word (`mentionWords`) into the stable reference `[[agent:<id>|Implementer]]`. `mentionTargetOf` picks the one running agent of the role, or the only one of it when none runs, and never guesses. Code, links and existing references stay untouched. `Markdown` then draws the chip through `MarkdownReferenceProvider`, the same chip as Ask (`docs/turns/session-ask.md`).
- Merged branch card: `submitUserMessage` saves an operator message as a dropped `user` row with reason `branch_merged` when `finishedMountsOf` covers every usable mount, and `readAutoTreeViews` reads them all as `mergedHold`. `LeadMerged` draws the card. **Continue here** is the send now port, which runs `releaseHeldMessage` first (the row turns pending with `isMergedWaived`, so later messages go through). **A new run, on a new branch** takes the held text off this branch through the withdraw port first, then runs `startLeadFromNotes`; a failed start puts the text back (`putBack`) and says so. See `docs/auto/messages.md`.
- Lead notes: a `user` outbox row carries `origin` and `userText`, and `noteTextOf` keeps a note only for an `operator` row or a denial reason with words. See `docs/auto/messages.md`.
- Chat queue: `submitChatMessage` queues (`enqueueChatMessage`) when `chatStreams` holds the chat and sends otherwise. The queue is `chatQueues` in `store/slices/chatQueue`, keyed by chat, so a switch of chats keeps each list and a late answer only drains its own chat. `deleteChats` drops the queue.
- Chat queue drain: `sendChatMessage` drains after a reply that ended `done` (`drainChatQueue`) and removes the row when it accepts it (`queuedId`). A stopped or failed reply drains nothing. A send that does not start leaves the row `failed` with its reason (`retryQueuedChatMessage`).
- Chat queue tray: `QueuedMessages` and `ComposerTray` in `shared/components` draw the rows the session composer draws, and `AgentComposer` takes them through `stream.canQueue`, `renderTray` and `restoredAttachments`. `chatQueue/index.test.ts` runs order, remove, Stop, failure, chat switch and delete on the real store, and the `chat-queue` scene shows the tray.
- Chat archive and rename: every archive in `features/workspace-chat` goes through `offerArchiveUndo`, the `undoable` toast that restores the chats and opens the open one again in Chat, from any studio. The undo drops itself once the chats left Archived, and selects only a chat that came back (`offerArchiveUndo.test.ts`). `nextChatAfter` picks the chat below, then above, in the list order of `chatOrderOf`, or in the Archived order for an archived chat (`ChatStudio.test.tsx`). A row renames through `useInlineRename` and `TitleField`. The first visit autofocuses only when `isUserActivated` says a click or a key opened it, so a restore at launch leaves the focus alone (`ChatStudio.test.tsx`).
- Lead: the screens say Lead, the code keeps the engine name auto (role `auto`, `auto_trees`, `features/auto/`); [docs/auto.md](../auto.md#names) maps one to the other. The five states come from `runStateOf` in `packages/core/src/run-state/`, fed by `leadStopOf` in `packages/core/src/auto/leadStopOf.ts` through `autoTreeWordOf`. The ⌘K rows are `leadEntries` over `workRowsOf`, read by `loadWorkLeads` from `listAutoWorkTreesOfWorkspace` in `packages/db/src/queries/auto-work-trees.ts`. A saved `work` studio folds to the Board in `withoutRemovedPages`. Asks are listed by `leadAsksOf`, answered by `answerAsk` and drawn in `LeadGrant`.
- Agent rows: `turnAgentsOf` groups the agents by Lead turn and `AutoTurnCard` draws the group over `agentRowsOf`, with the frame and row of the Lead trace (`AgentsGroup`, `AgentRow`). `agentNewsOf` writes line two, `agentTriesOf` the tries, `agentRingOf` and `Ring` the state. `useGroupFold` folds a group once it is out of view. A row's time is `DelegationClock`, with the expected part from `workEstimateFor` only when the workspace has history. The steps in the browser are `BrowserSteps`, on the row and through `AgentPageSteps` on the page (`browserSteps/BrowserSteps/index.test.tsx`, the `browser-steps-*` scenes). The Lead's short lines are `AutoCardLead`, fed by `claimedLeadLinesOf`. Tests: `AgentsCard.test.tsx`, `DelegationClock.test.tsx`, the `agents-card-*` scenes and the `agent-rows-*` scenes, wide and at 360.
- Failed child: `isRecoveryLeadLine` folds a recovery line from the results, the delegations after it and the question mark. `autoSettledStateOf` owns the state of a failed child (`retried`, `leadHandling`, `failed`) from `isAutoLeadActiveOf`. `handoffOf` words it for the row and the dock. `withoutReasonCodesOf` runs inside `displayTextOf`. Tests: `leadFailureStatus.test.tsx` and `claimedLeadLinesOf.recovery.test.ts`.
- App facts: `agentRowFactLinesOf` ends a row with its push or its pull request. It reads the verified result, never a Lead turn.
- Lead trace: `traceSegmentsOf` builds one group per workflow from the step ids the Lead plan stamps on the agents (`request.step`). `traceFoldOf` folds it by state. Each agent is an `AgentRow`, and the `agents-trace-*` scenes show it in dark and light (`agents-trace-owner-*` holds a done Scout with a report, a running Implementer and a planned step). Details in `docs/auto/chat.md`.
- Lead edit: the `edit` block is applied by `applyLeadEdit` (`store/runtime/auto/edit/`) through the `worktree_lead_edit_apply` command, and the card is `LeadEditCard` over a `lead_edit` turn event. `leadEditBoundsOf` holds the bounds, `applyLeadEditPortOf` the writer lock and `useUndoLeadEdit` the undo, which appends the Undone event only after `worktree_lead_edit_undo` succeeded. Tests: `applyLeadEdit.sqlite.test.ts`, `applyLeadEditPortOf.test.ts`, `LeadEditCard/index.test.tsx` and `worktree/lead_edit/tests.rs`. The rules are in [docs/auto/blocks.md](../auto/blocks.md#edit).
- Comment runs: `sessionRunsOf` takes `commentPlaces` (from `commentRunPlacesOf`) and `commentRunOriginOf` words the origin of a `comment_run` agent. `CommentRunOriginLine` draws the first line of the page body from `commentRunOriginLineOf` over `commentRunHeadsOf` (`useCommentRunHeads`). `ReviewCommentDrawerHost` mounts `RunCommentDrawer` when `useRunCommentDrawerTarget` finds the shown run owns the open thread, and it portals `ReviewCommentDrawer` into the conversation slot that `openReviewCommentHere` opens without moving the place, and the line reads the note or host state, so it flips only after the save succeeds (`commentRunOriginLineOf.test.ts`, `u47/comment-run.test.tsx`, scenes `u47-comment-run-origin-one`, `u47-comment-run-origin-drawer`). The first Lead turn quotes the comments once (`useCommentRunQuote`, see [chat](../auto/chat.md)).
- Durable send: `useTurnDispatch` calls `sendAgentMessage`, which writes the row (`enqueueAgentMessage` with `isDirect`, saved as `sending`) and then delivers it through `deliverQueuedTurn` with the `queue:<id>` delivery id. A held row carries `hold.reason`; `queuedRowsOf` draws it as Not delivered with Retry (`retryQueuedMessage`), hides a direct row for its first 500 ms (`directRevealAtOf`) and words a stopped agent's row. `drainSessionQueues` runs after `loadAgentQueues` and skips a held head row, whose hold is saved with the row. The transcript drawer sends through `sendAgentMessage` too. `store.sqlite-send-durable.test.ts` proves one delivery per row across a refusal, a reload, two drains and a crash replay. It also covers a cancelled start and a turn that failed before it started. The `u36-p2-send-held` and `u36-p2-send-stopped` scenes show the rows.
- Child routing: `resolveChildRouting` takes the role's pool from `autoChildPool`. `autoChildPool` gives every provider to every role, and only Claude to the git agent. A limit reading that an agent run outlived is dropped for routing (`providersProvenOpen`). The role default is resolved only over providers not cooling down or over budget. `buildCandidates` lists the models the Lead may pick and `checkPick` keeps its pick or takes the best by the rule (`childRoutingReason`). A queued child is checked again when its slot frees (`recheckQueuedRouting`), and a continue keeps its stored pick (`agentLock`). A blocked child gets `childRoutingRefusal`. `ensure_auto_child` checks the git split at spawn, and `scopeVerdictOf` sets aside an edit outside the job.
- Why this model: `routingWhyOf` (`features/auto/child/`) reads the stored `routing_json` into a why line, drawn only when a guard moved the pick, and the candidates as weighed. A row with no `source` gives null and no fold. `delegationCardOf` carries it as `routingWhy`, with `decisionLine` (the stored reason) when the row carries a `weight`, else `stepWord` from the request's `difficulty`. `AutoChildBrief` names the provider through the `RoutingLabel` prefix and draws `RoutingWhy`, the closed **Candidates it weighed** fold, only while the model that ran is the stored pick. `routingWhyOf.test.ts` covers a Lead pick, a moved pick, a dropped effort (`proposal: 'adjusted'`), an aliased request and an older row; the `u53-agent-lead-pick` and `u53-agent-moved-pick` scenes show them.
- Not on your account: a pick moved with the `no-access` cause gets its sentence from `childRoutingReason`. `notedNoAccessOf` reads the tree's earlier delegations, so a later agent moved off the same model gets the plain rule line. `resolveChildRouting.test.ts` and `routingWhyOf.test.ts` cover both.
- Refusals: `throwIfRefused` raises `TurnRefused`, whose words come from `turnRefusalMessage` alone (`store/slices/turn/refusal/`). `refusal/turnRefused.test.ts` covers each press.
- Drafts: `storedAgentDraft`, `storedSessionDraftText` and `storedQuestionDrafts` keep the three boxes in local storage; `hydrateAgentDraft` and `hydrateSessionDraft` read them back and never over typed text. Archive keeps `agentDraft`; a delete sweeps it (`evictSession`, `deleteAgent`, `detachWorkflowFromSession`). `deleteTask` reads the agents and open questions from the database first, so an archived or unopened session loses its drafts too. A dismissed question forgets its draft (`storedQuestionDrafts.forget`). `storedQuestionDrafts` writes one question into the stored map, so a second window keeps its own drafts.

- Model by name: `modelLineOf` is the one formatter for provider, display name and effort word. It keeps the level and the model's axis for the role card's meter (`effortLevel`, `effortLevels`, `modelLineOf.test.ts`). An id the catalog does not know keeps its own words, so a retired model still reads by name. The raw id shows in a tooltip only. "Unknown model" is only for an id with no known provider.
- Who reads it: the Auto child card; the `u30-model-lines` scene shows the cards.
- Failure links: a failed turn offers **Open transcript** next to **Retry**. The drawer opens on the failing call when it is known (`TranscriptErrorRow`). A run that stopped on a human call offers it on its tail. A turn whose folder is gone from disk marks that worktree closed and says so by name, with **Reopen** next to **Retry**. An agent page's ⋯ offers **Close** or **Reopen** with its other rows, five at most. The `u30-failure-reason` and `u30-human-call` scenes show the long Auto reason and the run tail.
- Conversation column: `PAGE_MEASURE.agent` is `measure` (`--measure`, 720px). `ConversationColumn` wraps it for `ChatView`, `ChatInput` and the advance rows; `SessionPageHead` takes the same measure on an agent page (`validate-scenes --only head-height`).
- Smooth scroll: every transcript row is laid out at its real height, with no `content-visibility` skip, so no row above the reader resizes while they scroll. `useScrollPin` sets state only when a value flips, and `ChatView` hands the rows stable callbacks, so a scroll re-renders no row (`ChatView/index.scroll.test.tsx`).
- Rhythm: `PANE_RHYTHM.transcript` holds the turn and block gaps. `splitTurns` groups the rows of `TranscriptRows` into one list per turn.
- Answer and Copy: the 12 line budget is `READING_BUDGETS.answerClampLines`. Copy is `row-actions` on the message root, which is a `group/row`.
- Anchoring: `useScrollPin` anchors the last `[data-turn]` at `ANCHOR_TOP_PX` when `anchorKeyOf` gives a later send time and the send came from this window (`ownSends`), and `TRANSCRIPT_FLOOR_PX` is the 60 px tail. Rows are keyed by `eventStampOf`, so the full read after the first page remounts none. The `u31-chat-anchoring` scene shows a message just sent.
- Speaker: every footer, chat answer and Auto agent card draws `AttributionLine` from `attributionOf`. It shows the mark, the model and the time. The hover holds effort and route. Each reply stores its route when it starts (`agent_turn_spans.route`, `chat_messages.route`): a sign in, a key's display name or a gateway, never a key value, and an older reply shows none. A fallback shows both models. The `u31-chat-reading` scene shows a long Auto exchange.
- Agent states: `agentStateOf` words an agent for the grid, the page count and the Running card, from `runStateOf`; `sessionStateOf` takes the worst of a session's runs. The Runs page counts only **N running** or **N need you**, and no number when neither. `useEndedRunIds` feeds the runs a later try replaced or a settled session ended. `runStateReaders.test.ts` walks the store, the Runs list, the Board, the Work page, the glance and the phone over one table. A second window shows a status written in the first: the Auto scheduler and a settled turn send the `run-state` fact, and `refreshRunState` reads the rows again.
- Header glance and dock: `useConversationGlance` and `conversationAskOf` give both one word, `useConversationAsks` lists what asks; `useAutoTreeActions` opens the child page. `AutoChildEnd` leaves a failed child's Retry to `DockFailureLine`; `AutoChildEnd/index.test.tsx` holds that it draws none, and `dockFailureOf.test.tsx` holds that the dock retries the run that failed. It also leaves Stop to the dock whenever the dock draws one (`isAgentStopInDockOf`, which `isAgentStopInDockOf.test.ts` holds to `conversationStopOf`). An Auto child's head word and the lines of the agents it started (`DelegationLines`) read `autoChildStatusOf`. That is the status of its last delegation, and `delegationGlanceOf` turns it into the head glance. The run name is `autoRunTitleOf` (`placeTitleOf`). `run-agent.test.tsx` checks all of it on the run page scenes.
- Ask card or transcript card: `useAskDock` gives `conversationRows` the asks that show as decisions. An ask that is not one of them keeps its transcript card in the last turn, which is how a second window answers one. An answer there reaches this window through `agent-turn` on `goodboy:data-changed` and `refreshAgentAsks`, which reads the saved decision and the agent's status. A stopped agent or a later message lapses the ask, so it gets no card.
- File drop: `useFileDropTarget` counts a `data-drop-composer` box only when the user can see it. A box in an inert or hidden layer is no target: the page kept under an agent page, a section page or a drawer. The one box on screen takes a drop anywhere. `fileDrop.test.tsx` drops an image on the agent page while the Runs page under it keeps its own box.
- Prompt field files: a `PromptField` without `files` has no paperclip and no drop target, and it ignores a pasted image. `AgentComposer` is the one composer over it: `attach` is `images`, `files` or `none` and `useAgentFiles` holds the files. A field that needs them before it sends passes its own `files`. A paste reads `clipboardData.items` when the file list is empty (`pastedFilesOf`).
- Draft restore: `useAttachments` merges the stored draft into what the box holds. It clears the box only when the agent changes. An image pasted before the worktree is known, or during the read, stays (`useAttachments.test.ts`).
- Focus after an ask: `useDeskDecision` sends a focus that fell to the body to the message field of its own chat.
- Decisions: `leadDecisionsOf` lists what the Lead asks, `useAskDecisions` adds permissions and questions, and `useDecisionRows` orders them, opens one and keeps the line of the answered ones. `useAskDecisions/index.test.tsx` and the `leadChat.*.test.tsx` files in `features/auto/decisions` hold it. The `decision-cards` scene draws every kind.
- Force push row: `PublishRunRow` draws `publishRowsOf`, and `publishLineOf` gives the row and the result chip the same words. `pushFailureReasonOf` turns a failure into one sentence with the raw output as its detail. `isLeadPushingOf` answers "is the Lead pushing this mount" for `LeadPushingNotice`, the `isLeadPushing` fact of the mount actions and the push suggestion. `PublishRunRow.sqlite.test.tsx` runs the real publish on the story database and reads the row back through the store.
- Auto plan approval: the card in the chat (`LeadPlanDecision`) and the drawer toolbar (`AutoPlanToolbar`) share `useAutoPlanApproval`, which calls `approveAutoPlan`. Right after the write commits, `onWritten` reloads the Auto views and emits `artifactsChanged` on the bridge bus, before the turn that tells Auto. `followArtifactAnnouncements` runs in every window and reloads the Auto views (`loadAutoTrees`) as well as the plans. `leadChat.approveSync.sqlite.test.tsx` runs both paths on the real store and database. The turn carries the plan as `focusArtifactId`; `approveAutoArtifact` answers `already_approved` without a write; `useAutoPlanApproval` drops an answer once the shown version moved (`createLatestOnly`). `approveAutoPlan.build.sqlite.test.ts` pins that Auto is told which plan and that the implementer it starts makes the tree read Build.
- A message while a plan waits: `submitUserMessage` gives a bare message the neutral fact `waitingPlan` (`waitingPlanOf`), never an `explicitChange`. It names nothing at the run level or with two plans waiting. The delivery line names the plan, the message id and three choices: approve, answer, or revise only when the words ask for a change.
- Explicit changes: only a caller that passes `explicitChange` makes the delivery order a revise with `revises` and the row as `changeFrom`. `buildDeliveryMessage` drops either fact once the plan moved past that version. `sentChangeOf` keeps an explicit change or the `waitingPlan` of a bare message on the view while its row is pending, claimed or read. `dockPlanOf` turns the second one into `reading`, and `planApprovalInViewOf` hides that plan from the voice and the phone.
- Tests of that message: `planMessage.sqlite.test.ts` runs a question, an approval, a change in words and a refused start on the runtime. `c07-plan-changes.test.tsx` covers the box, the queue while the Lead works and the late v1. The `c07-auto-plan-changes` scene shows the line.
- Approve on the owner's word: the `approve` block names the plan, the version and a message id. `applyApproveBlock` accepts it only through `approvalOnWordOf`. The id must be an operator row of this chat, written after that version was ready, the latest the owner wrote, and already delivered to the Lead. `waitingPlanOf` is attached only to a row the owner wrote. A refusal for the same action and code that the Lead already read does not wake it again while a helper runs (`isRepeatedRefusal`).
- After an accepted `approve`: the call runs the same `approveAutoArtifact` as the button and ends an open revise. It writes the line "Approved v3 from your message" (`noteApproval`) and queues a system row that wakes the Lead. A refused call is an `approval_refused` or `stale_revision` refusal. `approvalOnWordOf.test.ts` holds each gate case.
- Approve while a revise is open: `approveAutoArtifact` approves the latest version and clears `open_revise_delegation_id`. A waiting revise settles as declined. A running one is marked stopping and cancelled. A late landing of that revise is refused. The write checks the revise state in the same transaction and reads it again when it moved. The block path writes the line and the wake row first, and logs a failed cancel.
- No identical version: `finishedRevise` fails a revise whose text equals its base as `no_new_version`. `auto-artifacts.test.ts` and `leadChat.approveSync.sqlite.test.tsx` cover approval beside a revise.
- The plan in the chat: `dockPlanOf` reads waiting, updating, failed or settled. `planLineOf` numbers a replacement plan and marks the old one superseded. Keep writes `request.keptBase` through `keepAutoPlanBase`. `dockPlanOf.test.ts`, `keepAutoPlanBase.sqlite.test.ts` and `c07-plan-dock.test.tsx` cover each state. The `c07-auto-plan-replanning`, `c07-auto-plan-failed` and `c07-auto-plan-v2` scenes show them.
- Revises: `parseDelegateSpec` takes a bare artifact id, `revision`, `version`, and a version written as text. A missing version means the latest one (`resolveDelegateChild`), and the reason is optional. A refusal names `DELEGATE_REVISES_SHAPE`. `planMessage.sqlite.test.ts` turns a replan that names the plan by id only into plan v2.
- The Lead's own work: the `close` block (`parseAutoCloseBlocks`, `closeTarget`) stores `request_json.closed` and the agent's `done_at`. `closedSentenceOf` words the line, and `readAutoTreeViews` hides a discarded agent. A plan goes through `discardAutoPlan`, the Ask first ask through `request_json.planDiscardAsk`, `planDiscardAskOf` and `drop` on `useAutoPlanApproval`. `dockPlanOf` skips a dropped plan. `leadClose.sqlite.test.ts` covers close, skip, discard, the no-op cases, the ask and the newest plan. The `c07-auto-lead-tidy` scene and `c07-lead-tidy.test.tsx` show the dock ask and the closed child.
- Next step card: `LeadNextStep` renders `nextActionOf`; `ProposalText` draws the goal, the steps and the folded brief of `proposalWordsOf`. `useNextAction` owns pick, hint, retry and the decline-then-message order. `readableTaskOf` names artifacts by title in the card text, and `taskTitleOf` drops raw ids through `withoutRawIdsOf`. Stop, the composer placeholder and Tell name the Lead.
- Next step scenes: the `c2-next-step.test.tsx` scene test proves the card mounts with no Confirm row. The `u31-next-step` scene test holds its height.
- Image strip: `AttachmentStrip` is the one strip for a message (`UserText`), a goal (`GoalAttachmentsStrip`). It lives in `features/attachments/AttachmentStrip/`, outside `components/` and `hooks/`, so other features import it without growing the cross-feature count.
- Strip split: `splitStripImages` is the one split into shown thumbnails and `+N`. It counts the slots from the strip's measured width (`useElementWidth`), with 48 px thumbnails and 8 px gaps, and keeps one slot for `+N`. Until the strip is measured it assumes the right drawer at `RIGHT_DRAWER_MIN` (384 px) less 32 px of padding, six slots. A strip with a removable image never folds.
- Strip reads: `useAttachmentThumbnails` reads the shown row, and the rest when the viewer opens. It numbers every read. A late answer for an old path or an earlier opening is dropped. It releases the entry of an image that left the list, the hidden ones included once the viewer closes.
- Strip viewer: the strip closes the viewer when the open image leaves the list. It takes an optional `viewer`, so a caller can keep the open image above a remount. The composer chips (`PendingAttachmentChip`, `ArtifactAttachmentChip`) keep `AttachmentChip`.
- Image viewer: `ImageLightbox` takes one `src`, or `items` with a `startId` and a `railLabel` for the rail in the `Dialog` panel. `railTargetOf` maps the four arrow keys to the next image and wraps at the ends. The `onKeyDown` of the `Dialog` reads the keys, not a window listener.
- Viewer state: the image shown is kept by id when the list re-renders. The viewer closes, and frees the page scroll, when that image leaves the list. `ImageLightboxRail` scrolls the active item into view.
- Viewer focus: a thumbnail that failed to read stays the same button, so focus has a target. The strip focuses the thumbnail before it opens, so Esc returns focus to it. Each thumbnail carries `data-attachment-control`. The strip hands the viewer a `returnFocusTo` that finds the thumbnail again. The `u32-attachments` scene shows the strip and `u32-attachments-viewer` the open viewer.
