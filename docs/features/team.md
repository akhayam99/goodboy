# Team

The Slack threads that wait for you, then the channels you follow. Nothing leaves this page without a press.

### Threads that wait for you

Team puts the threads that name you or answer you on top, under **For you**.

Each row says who wrote, in which channel, and why it is here: **Named you**, **Replied to you** or **Back from Later**. A blue dot marks what you have not read yet, here or in Slack. The number beside **Team** in the sidebar counts these rows, read or not. A dot joins it while one of them is new.

A row leaves when you reply, react or press **Done**. The 👀 reaction doesn't count, because it only says that you are looking. A row you read also leaves when its message is seven days old, and an unread one after 90 days. Who answers after an agent wrote with your key counts as an answer to you.

**Later** puts a thread aside until 9:00 tomorrow. It comes back sooner when a person writes in it, and then it stays until you deal with it. **Done** and **Later** both have an **Undo**. A later mention brings a finished thread back.

When nothing waits, the page says **No open mentions or answers in recent threads**. Recent means the newest 200 messages of each channel, and the threads that moved while Goodboy follows them. An answer in an older thread shows in Slack only.

### Your channels

Each channel you follow shows its three newest threads, and a line opens the rest.

A thread that is in **For you** is not drawn twice: its channel says how many are there. Channels where only robots wrote come after the ones with people. A channel with nothing new and no message in the last day waits closed under **quiet channels**.

The button with the sliders chooses the channels. The search button filters every thread by person, channel or word.

The first time, the page counts the channels while it reads them, such as **Reading 12 of 50**. What was there before you followed a channel counts as read, so you start with no dots. After that Goodboy reads about once a minute while its window is in front, and every five minutes when it isn't.

A channel that can't be read keeps its rows and says since when, with **Retry**. When Slack refuses your key, the page asks you to connect again.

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

### Reply and react

Press **Reply**, write, then press the button that names the channel it goes to.

Your words stay in the field when you leave the thread, until you send them, press **Discard**, connect another person's Slack or quit Goodboy. While **Sign replies** is on for the workspace, the message ends with **Written by Goodboy**.

If Slack refuses, the text stays with the reason under it. If Slack doesn't answer, Goodboy looks for your message in the thread first. When it isn't there, the page says that it may have been sent. **Send again** looks once more, and posts only when Slack says the message is not there.

Press a reaction to add yours or take it back, and hover it to see who reacted. The button beside them adds a new one.

When an agent has a reply ready for the thread, its draft waits here too, with **Send**, **Edit** and **Discard**.

### From a thread to a session

**Start a session** opens the goal with the thread already in it, and you can edit it first.

**Link to a session** ties the thread to work you already have. After that, the thread shows a button that opens the session. A session made from a thread opens that thread in Team.

### Connect Slack

Press **Connect Slack** on the page, or open **Accounts**, and paste your own key.

Then pick the channels you want to read. Team reads public channels. What agents may do in them is a separate choice, under [Slack: what agents can do](inbox.md#slack-what-agents-can-do).

## Under the hood

- **Threads that wait for you**: `teamRowsOf` in `apps/desktop/src/features/team/rows/` gives every row and number. [Team rows](../architecture/team-rows.md) holds the rules and their words. `TeamFeed` in `apps/desktop/src/app/components/TeamFeed/` keeps the number beside Team true while the page is closed.
- **Threads that wait for you**, the marks: `markTeamRow` and `undoTeamMark` in `apps/desktop/src/store/slices/team/` write one transaction each. A press takes the newest message that was read (`teamFetchedTsOf`), so an answer known only by its time still counts when it is read. `useTeamActions` sets the hour of Later with `tomorrowAtNine`. `useTeamFocus` moves the focus after a row leaves.
- **Your channels**: `teamBoardOf` in `apps/desktop/src/features/team/view/` splits busy and quiet channels and answers the search. `useTeamSteady` keeps the order while the pointer is over the list. How Slack is read is in [Team reader](../architecture/team-reader.md).
- **Reading a thread**: `teamBlocksOf` picks what is drawn of a long thread. `useTeamSeen` writes the newest message on screen only when the window has the focus and Slack gave the thread. `TeamThreadProblem` says why it didn't, and `retryTeamRead` asks again. `slackMrkdwnToMarkdown` draws the text, and `slackPlainTextOf` makes the one line titles.
- **Reply and react**: `sendTeamReply` posts and `pressTeamReaction` toggles. Drafts of agents come from `useSlackDraft`. Tests: `apps/desktop/src/store/slices/team/index.sqlite.test.ts`.
- **From a thread to a session**: `teamLaunchSpecOf` in `apps/desktop/src/features/team/session/` writes the goal, and `useThreadSessions` finds the linked sessions.
