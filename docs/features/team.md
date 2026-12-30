# Team

The Slack threads that wait for you, then the channels you follow. Nothing leaves this page unless you ask.

### Threads that wait for you

Team puts the threads that name you or answer you on top, under **For you**.

Each row says who wrote, in which channel, and why it is here, such as **Named you** or **Replied to you**. A direct message waits until you answer it. A blue dot marks what you have not read yet, here or in Slack. The number beside **Team** in the sidebar counts these rows, read or not. A dot joins it while one of them is new.

A row leaves when you reply, react or press **Done**. The 👀 reaction doesn't count, because it only says that you are looking. A row you read also leaves when its message is seven days old, and an unread one after 90 days. Who answers after an agent wrote with your key counts as an answer to you.

**Later** puts a thread aside until 9:00 tomorrow. It comes back sooner when a person writes in it, and then it stays until you deal with it. **Done** and **Later** both have an **Undo**. A later mention brings a finished thread back.

When nothing waits, the page says **No open mentions or answers in recent threads**. Recent means the newest 200 messages of each channel, and the threads that moved while Goodboy follows them. An answer in an older thread shows in Slack only.

### When someone names you

Turn on **Tell me when someone names me** and the bell gets a line for each thread: who, and in which channel. The words of the message stay out of it.

The line stays until you open the thread, or until Slack says you read it. The bell counts what you have not opened. The number beside **Team** counts who still waits for you.

Goodboy then also looks in the public channels you joined and don't follow. A thread that names you comes to **For you** with a **Follow** button. Nothing else of that channel is shown or kept.

There is no banner, because Slack shows its own.

### Your channels

Each channel you follow shows its three newest threads, and a line opens the rest.

A thread that is in **For you** is not drawn twice: its channel says how many are there. Channels where only robots wrote come after the ones with people. A channel with nothing new and no message in the last day waits closed under **quiet channels**.

**Direct messages** have a section of their own, with the three newest. The ones that wait for you are in **For you**. Private channels have a lock.

The button with the sliders chooses the channels. The search button filters every thread by person, channel or word.

The first time, the page counts the channels while it reads them, such as **Reading 12 of 50**. What was there before you followed a channel counts as read, so you start with no dots. After that Goodboy reads about once a minute while its window is in front, and every five minutes when it isn't.

A channel that can't be read keeps its rows and says since when, with **Retry**. When Slack refuses your key, the page asks you to connect again. When this Mac can't read the key, the page says so and tries again every minute.

### Reading a thread

A thread opens beside the list it came from, with its names, links, lists, code and reactions.

A long thread shows its first message, the one that is about you and what is new. The rest folds into one line that opens. A line marked **New** says where you stopped. A message an agent sent with your key says **by an agent**. Files show their name.

When Slack doesn't give the thread, the page says so, with **Retry** and **Open in Slack**. A thread that is gone from Slack says that instead.

**Open in Slack** opens the same thread there. Goodboy never marks anything as read in Slack.

| Key             | What it does                                              |
| --------------- | --------------------------------------------------------- |
| **J** and **K** | The next and the previous row, or thread.                 |
| **Enter**       | Opens the row.                                            |
| **E**           | **Done**.                                                 |
| **L**           | **Later**.                                                |
| **R**           | Opens the thread with the reply field ready.              |
| **O**           | Opens the thread in Slack.                                |
| **/**           | Opens the search.                                         |
| **Esc**         | Closes the search or the reply, or goes back to the list. |

### Ask about a thread

**Ask about this thread** answers a question about the messages on screen, such as what they want from you.

The answer stays in the panel. It names the provider that read the thread, and says **the first and the last 48 messages** when a long thread didn't fit. **Stop** ends a question, and **Clear** forgets them all. They also go when you quit Goodboy.

When your code can tell more, the answer offers **Check in your code**. The panel shows the short account the agent gets with your question. The agent only reads.

Your question goes to the first provider in your order that can read without tools: Claude, Copilot, OpenCode or one that runs through it. Nothing is asked until you press.

You can also ask Fido, with your voice or in its chat, once **Fido can read your Slack threads** is on in **Accounts**. Fido reads only public channels you follow. It can also say who named you today. For a private channel or a direct message, ask here.

### Reply and react

Press **Reply**, write, then press the button that names the channel it goes to.

**Draft it** writes the reply for you, from the thread and what you asked about it. The line above the field says so, and **Undo** brings your own words back. What is yours to decide stays in square brackets, and the reply can't be sent while one is left. A draft never wakes a whole channel. When someone writes after it was started, the draft stays and a line says that newer messages came. When you ask Fido for a reply, the thread opens with this draft already started.

Your words stay in the field when you leave the thread, until you send them, press **Discard**, connect another person's Slack or quit Goodboy. While **Sign replies** is on for the workspace, a drafted reply ends with **Written by Goodboy**, also after you edit it. A reply you write yourself ends with nothing.

When your key can only read, a line says so and **Let it reply** takes the place of **Reply**. It opens the steps to connect again right there. Your words and your channels stay, and nothing is sent until you press the button. With a key that can't react, you see the reactions and can't add one.

If Slack refuses, the text stays with the reason under it, and one button beside it when something can be done: **Let it reply**, **Connect again** or **Open in Slack**. If Slack doesn't answer, or something on the network answers in its place, Goodboy looks for your message in the thread first. When it isn't there, the page says that it may have been sent. **Send again** looks once more, and posts only when Slack says the message is not there.

Press a reaction to add yours or take it back, and hover it to see who reacted. The button beside them adds a new one.

When an agent has a reply ready for the thread, its draft waits here too, with **Send**, **Edit** and **Discard**.

### From a thread to a session

**Start a session** opens the goal with the thread already in it, and you can edit it first.

In a private channel or a direct message the goal holds those words too, and the agents of the session read them. The title says only **Slack thread** or **Slack messages** until you change it. No branch and no pull request gets the name of the channel or the person from Goodboy. Nothing is sent before you press the button under the text. A long direct message gives its newest messages, and the first line says how many.

**Link to a session** ties the thread to work you already have. After that, the thread shows a button that opens the session. A direct message shows its three newest sessions and keeps **Start a session** beside them. A session made from a thread opens that thread in Team.

### From a thread to a task

**Create a task** writes a Linear, Jira, GitLab or GitHub task from the thread, and you read it before it exists.

Goodboy drafts the title and the text, and you change what you want. You pick the team, project or repository. In Linear, Jira and GitLab you can also pick a person. From a private channel or a direct message Goodboy chooses no place for you. When GitHub or GitLab says that the place is public, a line under it tells you. Under the text you see how the task ends, with the link of the thread. The task holds what is on the sheet and nothing else.

Press the button that names the place, such as **Create in Linear**. The thread then shows the key of the task, which opens it, until you quit Goodboy. **Share it in the thread** puts the link in the reply field, and you send it.

A second press for the same thread says **This thread already has a task**. When the answer gets lost, the sheet says that the task may be there and opens the place, so you can look first.

### Connect Slack

Press **Connect Slack** on the page, or open **Accounts**. Choose what your key may read: private channels, direct messages and your groups are on until you switch them off. Slack then makes a private app for you, and you paste its key here.

Then pick your channels. The ones named like a project are ticked for you. If you joined none, press **Continue without channels**.

A key from an older version keeps working, and reads public channels only. To add the rest, connect again: the old key stays until Slack accepts the new one, and your channels stay ticked.

A key that can't reply stops you once, and **Keep it for reading** saves it as it is. If you came to add a reaction, a key that can't react stops you the same way.

When your company has to approve the app, choose **Public channels only** or ask your admin.

What agents may do is a separate choice, under [Slack: what agents can do](inbox.md#slack-what-agents-can-do). They can't open a private channel or a direct message. They read one only in the goal of a session you start from it.

## Under the hood

- **When someone names you**: `tellTeamCalls` and `quietTeamCalls` in `apps/desktop/src/store/slices/team/` light and put out the line. `teamAlertOf` in `apps/desktop/src/features/team/alerts/` says which row gets one. Tests: `apps/desktop/src/store/slices/team/teamCalls.sqlite.test.ts`.
- **Threads that wait for you**: `teamRowsOf` in `apps/desktop/src/features/team/rows/` gives every row and number. [Team rows](../architecture/team-rows.md) holds the rules and their words. `TeamFeed` in `apps/desktop/src/app/components/TeamFeed/` keeps the number beside Team true while the page is closed.
- **Threads that wait for you**, the marks: `markTeamRow` and `undoTeamMark` in `apps/desktop/src/store/slices/team/` write one transaction each. A press takes the newest message that was read (`teamFetchedTsOf`), so an answer known only by its time still counts when it is read. `useTeamActions` sets the hour of Later with `tomorrowAtNine`. `useTeamFocus` moves the focus after a row leaves.
- **Connect Slack**: `SlackConnect` in `apps/desktop/src/features/connect/tools/` holds the steps, and `slackScopesOf` turns the choices into permissions. `slackPermissions.test.ts` holds them together with the texts and with `SECURITY.md`.
- **Your channels**: `teamBoardOf` in `apps/desktop/src/features/team/view/` splits busy and quiet channels and answers the search. `useTeamSteady` keeps the order while the pointer is over the list. How Slack is read is in [Team reader](../architecture/team-reader.md).
- **Reading a thread**: `teamBlocksOf` picks what is drawn of a long thread. `useTeamSeen` writes the newest message on screen only when the window has the focus and Slack gave the thread. `TeamThreadProblem` says why it didn't, and `retryTeamRead` asks again. `slackMrkdwnToMarkdown` draws the text, and `slackPlainTextOf` makes the one line titles.
- **Ask about a thread**: `useTeamDock` over the functions in `apps/desktop/src/features/team/work/`. `threadQuoteOf` puts each message in an untrusted block: the first one, then the newest that fit 14,000 characters, each masked before it is cut. `askAboutThread` keeps the questions in `teamChats`, in memory only, and calls `readMailAnswer`, the reader without tools that Mail uses. `checkThreadInCode` gives the agent the question and the account, never the thread.
- **Reply and react**, the draft: `draftThreadReply` cleans the text with `harmlessMentionsOf` and refuses a link you didn't give. `putTeamDraft` drops a draft when the text changed since the press, and `hasNewerMessages` compares the thread with what the draft read. `sendTeamReply` refuses a draft with an open bracket (`hasOpenChoice`) and signs drafts only. Tests: `apps/desktop/src/features/team/work/threadWork.sqlite.test.ts`.
- **Ask about a thread**, Fido: the readers in `apps/desktop/src/features/team/look/` list and print only what `slack_public_channels` or `slack_public_thread` found public a moment before. `withPublicNames` names a linked channel only from that answer. `useTeamOnScreen` tells Fido which thread is open. `team.draftReply` leaves the goal in `teamAsks`, and the open reply takes it once (`takeTeamAsk`), after a reply that is being sent. That draft skips a provider you refused for Slack (`refusedReadersOf`). Tests: `apps/desktop/src/store/slices/voice/voiceThreads.sqlite.test.ts`, `apps/desktop/src/features/team/components/TeamPage/TeamPage.asked.sqlite.test.tsx`.
- **Reply and react**: `sendTeamReply` posts and `pressTeamReaction` toggles. Drafts of agents come from `useSlackDraft`. `slackRefusalOf` in `apps/desktop/src/features/integrations/slack/` is the one table from an answer of Slack to its sentence and its button, for replies, reactions and drafts of agents. `slackKeyLimitOf` gives the line of a key that can't reply, `slackActOfFix` tells the steps what you were doing, and `withNewSlackKey` frees the replies the old key held. Tests: `apps/desktop/src/store/slices/team/index.sqlite.test.ts`, `apps/desktop/src/features/integrations/slack/slackRefusalOf.test.ts`, `apps/desktop/src/features/team/components/TeamPage/TeamPage.readOnlyKey.sqlite.test.tsx`.
- **From a thread to a session**: `teamLaunchSpecOf` in `apps/desktop/src/features/team/session/` writes the goal and covers codes and keys in it. A thread that isn't public asks no provider for a brief, and its words stay out of the title of the session and of its task (`seededTitleOf`). `isPrivateSlackTask` keeps the room out of branches (`branchIdentifiersOf`), pull requests and the lines on linked tasks that Scribe reads. Scribe still reads the goal, like every agent. `useThreadSessions` finds the linked sessions.
- **From a thread to a task**: `TeamTaskSheet` asks Slack for the link of the first message, or of the newest one in a direct message with no thread. `threadTaskSourceOf` in `apps/desktop/src/features/team/work/` builds the source over `threadQuoteOf`. The sheet is `TaskSheet` in `apps/desktop/src/features/tracker-create/`, and [hosts.md](../hosts.md#create-a-task-on-a-host) holds how a task is written once. `noteTeamTask` keeps the key in `teamTasks`, in memory only. Tests: `apps/desktop/src/features/team/components/TeamReader/TeamTaskSheet/index.test.tsx`.
