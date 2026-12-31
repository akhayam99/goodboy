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

The button with the sliders opens your Slack account: the key, the channels, **Tell me when someone names me**, what agents can do, their signature and how you write. ⌘K opens it too, under **Slack**. The search button filters every thread by person, channel or word.

The first time, the page counts the channels while it reads them, such as **Reading 12 of 50**. What was there before you followed a channel counts as read, so you start with no dots. After that Goodboy reads about once a minute while its window is in front, and every five minutes when it isn't.

A channel that can't be read keeps its rows and says since when, with **Retry**. When Slack refuses your key, the page asks you to connect again. When this Mac can't read the key, the page says so and tries again every minute.

### Reading a thread

A thread opens beside the list it came from, with its names, links, lists, code and reactions.

The list of a channel has the newest thread on top, under **Today**, **Yesterday** or its day. A thread that waits for you says why there too, such as **Named you**. No row moves while a thread is open, and a new thread comes in at its place. In **For you** it comes in on top. When you go back, the page is on the row of the thread you left, and the keys act on it.

A long thread shows its first message, the one that is about you and what is new. The rest folds into one line that opens. A line marked **New** says where you stopped. A message an agent sent with your key says **by an agent**. Files show their name.

When Slack doesn't give the thread, the page says so, with **Retry** and **Open in Slack**. A thread that is gone from Slack says that instead.

**Open in Slack** opens the same thread there. Goodboy never marks anything as read in Slack.

| Key             | What it does                                            |
| --------------- | ------------------------------------------------------- |
| **J** and **K** | The next and the previous row, or thread.               |
| **Enter**       | Opens the row.                                          |
| **E**           | **Done**.                                               |
| **L**           | **Later**.                                              |
| **R**           | Opens the thread with the reply field ready.            |
| **A**           | Opens the thread with the question field ready.         |
| **I**           | Opens the thread and starts **Look into it**.           |
| **O**           | Opens the thread in Slack.                              |
| **/**           | Opens the search.                                       |
| **Esc**         | Closes one thing at a time, then goes back to the list. |

### Ask about a thread

**Ask, only you see it** opens a column beside the thread, where you ask an agent about the thread.

The box under the thread writes to Slack, and nothing you ask can go there. In a smaller window the list makes room for the column and comes back when you close it. In a narrow one the column is a page of its own, with a button back to the thread. Fido and the column take the place of each other, and neither loses your words. **Esc** closes the column, and leaves a task or a session open when you typed in it. After **Esc** in a page field with words, the letters rest until you press **Esc**, **Tab** or an arrow, or click.

The answer stays in the column. It says **The first and the last 48 messages** when a long thread didn't fit. **Stop** ends a question, and **Clear** forgets them all. They also go when you quit Goodboy. Each thread keeps its own column and question.

Ask and go: a small eye on the row says that your question is running, that the answer is ready or that it failed. It goes away once you had the answer on screen.

**Draft a reply** under an answer writes a reply from that answer in the box under the thread. Nothing is sent.

When the thread is not enough, it looks further by itself: more of the channel, another thread, your tasks and errors, your code. It looks in your meetings only while **Fido can read your meetings** is on. One line says what it is reading, and **Stop** ends that too.

The line under the answer names what was read, who answered and the cost when the provider tells it. Press a thread, a task or a meeting there to open it. What could not be read is named too. After 3 rounds or 6 reads it answers with what it has, and says so. A file in the answer opens in your editor, or shows in its folder when there is none.

In a private channel or a direct message nothing goes out by itself: no tracker is asked and no agent starts. There the answer offers **Check in your code**, and the column shows the short account the agent gets with your question. The agent only reads. You get the same offer when no provider of yours can be held to the folders of your projects.

Your question goes to the first provider in your order that can read without tools: Claude, Copilot, OpenCode or one that runs through it. Nothing is asked until you press or tell Fido to ask.

With the thread open, say "ask about this thread: is the bug real?" and your question goes in **Ask**, as if you had typed it. Say no question and Ask opens with the cursor in it. This works in a private channel too. The answer stays in the column, and Fido doesn't read it.

You can also ask Fido, with your voice or in its chat, once **Fido can read your Slack threads** is on in **Accounts**. Fido reads only public channels you follow. It can also say who named you today. For a private channel or a direct message, ask here.

### From a bug to its cause

**Look into it**, on a thread, looks for the cause of a bug in your code. The button shows when a project of yours has its code here.

First a provider without tools reads the thread, with the tasks and errors it needs. It writes a short account: what happens, what should happen, when, how to repeat it and the names to look for.

Then an agent that only reads gets that account and nothing else. In a public channel it starts at once, and **What the agent got** shows the account. In a private channel or a direct message you read the account first and press **Check in your code**. The same holds when no provider of yours can be held to the folders of your projects, and the account says so.

The column shows what is being read, for how long, and **Stop**. You can leave the thread: the row keeps the mark, and a line in the bell says when it is ready, waits for you or failed.

You get the cause, the first three lines with the rest behind a press, how sure it is, how to prove it and what stayed open. Lines that don't exist are left out, and so is a file that sits in more than one project when the agent opened none of them, or several. A file over 8 MB isn't read, so its lines are left out too. Who changed a line last comes from git, never from the agent. When a project wasn't on its main branch, the analysis names the branch that was read. When no cause is found, it says what was looked at.

Then **Create a task** and **Start a session** open with the analysis in them, and **Draft a reply** writes the answer for the thread. When the look read a task that the thread names, **Open** with its key comes first. Each one waits for your press, and each look keeps its own. The analysis goes when you press **Clear** or quit Goodboy.

With the thread open, tell Fido "look into this". Its card names the channel, or says only that it is a private one or a direct message. With a mail open, or with nothing open, Fido says so and starts nothing.

### Reply and react

Write in the box under the thread, then press the button that names the channel it goes to.

Enter starts a new line, and only the button or **⌘↵** sends. The cursor then stays in the empty box.

**Draft it** writes the reply for you, from the thread and what you asked about it. The line above the field names what it was written from, the places the answer read too, and **Undo** brings your own words back. With a draft in the field the button is **Draft again**. What is yours to decide stays in square brackets, and the reply can't be sent while one is left. A draft never wakes a whole channel. When someone writes after it was started, the draft stays and a line says that newer messages came. When you ask Fido for a reply, the thread opens with this draft already started.

An answer can hold things the thread may not see. A draft is told to leave out the addresses, names of clients, amounts and long numbers that came from your tasks or your code. Write one in your question to let it in. The key of a task it opened, such as LED-12, and a small count, such as "in 7 places", can stay. When a private detail gets in every draft, the line says so: ask again or write it by hand.

Your words stay in the field when you leave the thread, until you send them, press **Discard**, connect another person's Slack or quit Goodboy. While **Sign replies** is on for the workspace, a drafted reply ends with **Written by Goodboy**, also after you edit it. A reply you write yourself ends with nothing. The signature on the Slack account is another one: it goes under messages an agent sends. **Open Sign replies** beside it leads to yours.

When your key can only read, a line says so and **Let it reply** takes the place of the box. It opens the steps to connect again right there. Your words and your channels stay, and nothing is sent until you press the button. With a key that can't react, you see the reactions and can't add one.

If Slack refuses, the text stays with the reason under it, and one button beside it when something can be done: **Let it reply**, **Connect again** or **Open in Slack**. If Slack doesn't answer, or something on the network answers in its place, Goodboy looks for your message in the thread first. When it isn't there, the page says that it may have been sent. **Send again** looks once more, and posts only when Slack says the message is not there.

Press a reaction to add yours or take it back, and hover it to see who reacted. The button beside them adds a new one.

When an agent has a reply ready for the thread, its draft waits here too, with **Send**, **Edit** and **Discard**.

### Drafts in your own way

**Draft it** can write the way you write, once you let it learn from your own messages.

After your first draft a line under the field offers **Write like me**, once. Press it, and the provider named there reads up to 60 of your newest messages in the public channels you follow. The draft is then written again, and **Undo** gives the first one back.

What it learned is a short note: how long and how formal you write, your greetings, emoji and punctuation, and a few phrases you repeat. A reply stays in the language of its thread.

The note is yours. In **Accounts**, under **How you write** on the Slack page, you can read it, change it, press **Learn again** or **Delete** it. It is kept on this computer. It goes with each draft. Two workspaces with the same Slack person share it.

It takes 15 messages of yours, and the page says how many it found. Private channels, direct messages and the text of others that you forward are never read for it. Neither is what agents wrote, a reply signed **Written by Goodboy**, or a message that Slack says an app posted.

### From a thread to a session

**Start a session**, in the column, opens the goal with the thread already in it, and you can edit it first.

In a private channel or a direct message the goal holds those words too, and the agents of the session read them. The title says only **Slack thread** or **Slack messages** until you change it. No branch and no pull request gets the name of the channel or the person from Goodboy. Nothing is sent before you press the button under the text. A long direct message gives its newest messages, and the first line says how many.

**Link to a session** ties the thread to work you already have. After that, a button beside the name of the channel opens the session. A direct message opens its three newest sessions there and keeps **Start a session** in the column. A session made from a thread opens that thread in Team.

### From a thread to a task

**Create a task** writes a Linear, Jira, GitLab or GitHub task from the thread, and you read it before it exists.

Goodboy drafts the title and the text, and you change what you want. You pick the team, project or repository. In Linear, Jira and GitLab you can also pick a person. From a private channel or a direct message Goodboy chooses no place for you. When GitHub or GitLab says that the place is public, a line under it tells you. Under the text you see how the task ends: the link to the thread, said by its channel, and the signature. The task holds what is on the sheet and nothing else.

Press the button that names the place, such as **Create in Linear**. The key of the task then stays beside the name of the channel and opens it, until you quit Goodboy. **Share it in the thread** puts the link in the reply field, and you send it.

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
- **Reading a thread**, the list: `teamListOf` orders it, `useTeamSelection` holds the time each row was first seen with, and `teamDaysOf` cuts the days. `teamStateOf`, `teamRowLineOf` and `teamWhenOf` give the word, the line and the time of a row, on the page too. The line leaves out your own name when the word is **Named you**. `TeamBoardPage` moves the cursor to every thread that opens. Tests: `apps/desktop/src/features/team/view/teamListOf.test.ts`, `apps/desktop/src/features/team/components/TeamPage/TeamPage.list.sqlite.test.tsx`.
- **Reading a thread**: `teamBlocksOf` picks what is drawn of a long thread. `useTeamSeen` writes the newest message on screen only when the window has the focus and Slack gave the thread. `TeamThreadProblem` says why it didn't, and `retryTeamRead` asks again. `slackMrkdwnToMarkdown` draws the text, and `slackPlainTextOf` makes the one line titles.
- **Ask about a thread**: `TeamAside` in `apps/desktop/src/features/team/components/TeamReader/`, loaded on the first press, draws the column. `useThreadQuestions` runs the functions in `apps/desktop/src/features/team/work/`. `teamAsides` keeps the open column, the question and the answers you saw for each thread. Replies live apart in `teamReplies`, so no question can end up in one. `useTeamAside` gives the place to Fido or to the column. `teamAnswerMarkOf` gives the mark of a row, and `useAnswersSeen` puts it out once the answer is in view. Tests: `apps/desktop/src/features/team/components/TeamPage/TeamPage.aside.sqlite.test.tsx`.
- **Ask about a thread**, the focus: when the thing that had it goes, `useColumnFocus` gives it to the first field of the open form, or to Ask. `hasFieldFocus` keeps what comes late or comes back away from a field in use. `keepField` in `useReplyFocus` gives the reply the cursor after a send, unless you left it. `useSentenceRest` keeps the plain keys quiet after Esc in a field with words inside `StudioDetail`, here and in Mail. `useFormEscape` keeps a task or a session open once you typed in it. Tests: `apps/desktop/src/features/team/components/TeamPage/TeamPage.words.sqlite.test.tsx`.
- **Ask about a thread**, what is read: `threadQuoteOf` puts each message in an untrusted block, masked before it is cut. It takes the first one, then the newest that fit 14,000 characters. `askAboutThread` keeps the questions in `teamChats`, in memory only, and calls `threadAnswerOf`.
- **Ask about a thread**, the loop: `threadAnswerOf` asks `readMailAnswer`, the reader without tools that Mail uses, for an answer or a need from a closed list (`threadNeedsOf`). `readThreadNeed` does the read with the functions of Fido in `features/voice/tools/look/untrusted/`, and `lookBlocksOf` frames the result. `THREAD_LOOK_LIMITS` holds the ceiling. `answerMs` is the time of the last answer, also after a sleep. `cancelThreadRead` ends a late call. `isThreadPublic` asks Slack before the first read that goes out. `readCodeNeed` and `checkThreadInCode` give the agent the question and the account, never the thread, and `confinedRoutingOf` picks who may start by itself. `sumSpendOf` stays empty when one call told no cost, a lost call too. A failed question keeps its sources and cost. Tests: `apps/desktop/src/features/team/work/threadLook.sqlite.test.ts`.
- **From a bug to its cause**: `lookIntoThread` in `apps/desktop/src/features/team/bug/` keeps the look as a turn of `teamChats`, in memory only. `bugAccountOf` runs the reader with the limits of Ask, and `bugAccountFrom` takes links and addresses out of the account. `readBugInCode` starts the agent with `askCodeOnce`, for 10 minutes at most. `startLookWhenHeld` starts it by itself, on the press and on **Retry**, only on what `confinedRoutingOf` gives and only while the look still runs. `bugFindingOf` checks and masks the answer. `code_lines_read` in `apps/desktop/src-tauri/src/code_lines.rs` says which lines exist and asks git for their last change and the branch, in 20 seconds at most and without a fetch. What comes later is left out. `foundPlacesOf` picks the project of each place. Tests: `apps/desktop/src/features/team/bug/lookIntoThread.sqlite.test.ts`.
- **From a bug to its cause**, how it ends: `stopThreadLook` keeps an account that was written. The cost stays empty when the agent was stopped or broke, since it told none. `tellLookOver` puts one line in the bell when the thread is not on screen, and it settles with the app that held the analysis. `list.look` presses it through `useThreadLook`. Tests: `apps/desktop/src/features/team/components/TeamPage/TeamPage.look.sqlite.test.tsx`.
- **From a bug to its cause**, the next steps: `bugAnalysisOf` writes the text that the task and the goal get, with no name of a person. `readTaskOf` finds the task of the thread by its key or link, never by its title. `draftThreadReply` refuses a path outside the repository (`hasForeignPath`). Tests: `apps/desktop/src/features/team/bug/bugAnalysisOf.test.ts`.
- **Reply and react**, the draft: `draftThreadReply` cleans the text with `harmlessMentionsOf` and refuses a link you didn't give. `draftSourcesOf` names what the draft was written from, with the names of the line under the answer (`lookNameOf`). `useThreadDraft` drops a draft when the Slack account changed since the press, `putTeamDraft` drops it when the text did, and `hasNewerMessages` compares the thread with what the draft read. `sendTeamReply` refuses a draft with an open bracket (`hasOpenChoice`) and signs drafts only. Tests: `apps/desktop/src/features/team/work/threadWork.sqlite.test.ts`.
- **Reply and react**, what a draft may hold: `hasPrivateFact` refuses a number, a link or a mail address of an answer that read a task or the code. It passes when the thread or you wrote it. `withoutReadTasks` lets the key of an opened task pass, and `isPlainCount` a small count. The dates Goodboy adds to the messages are no words of the thread. `readMailAnswer` tells the reason (`refusalOf`) only when every provider was refused for it. Tests: `apps/desktop/src/features/team/work/threadWork.sqlite.test.ts`, `apps/desktop/src/features/team/work/isPlainCount.test.ts`.
- **Ask about a thread**, Fido: the readers in `apps/desktop/src/features/team/look/` list and print only what `slack_public_channels` or `slack_public_thread` found public a moment before. `withPublicNames` names a linked channel only from that answer. `useTeamOnScreen` tells Fido which thread is open. `list.ask` presses Ask through `useThreadOpenAsk`, so a spoken question runs `pressThreadQuestion` like a typed one. `team.draftReply` leaves the goal in `teamAsks`, and the open reply takes it once (`takeTeamAsk`), after a reply that is being sent. That draft skips a provider you refused for Slack (`refusedReadersOf`). Tests: `apps/desktop/src/store/slices/voice/voiceThreads.sqlite.test.ts`, `apps/desktop/src/features/team/components/TeamPage/TeamPage.asked.sqlite.test.tsx`, `apps/desktop/src/features/team/components/TeamPage/TeamPage.spoken.sqlite.test.tsx`.
- **Reply and react**: `sendTeamReply` posts and `pressTeamReaction` toggles. Drafts of agents come from `useSlackDraft`. `slackRefusalOf` in `apps/desktop/src/features/integrations/slack/` is the one table from an answer of Slack to its sentence and its button, for replies, reactions and drafts of agents. `slackKeyLimitOf` gives the line of a key that can't reply, `slackActOfFix` tells the steps what you were doing, and `withNewSlackKey` frees the replies the old key held. Tests: `apps/desktop/src/store/slices/team/index.sqlite.test.ts`, `apps/desktop/src/features/integrations/slack/slackRefusalOf.test.ts`, `apps/desktop/src/features/team/components/TeamPage/TeamPage.readOnlyKey.sqlite.test.tsx`.
- **Drafts in your own way**: `ownMessagesOf` in `apps/desktop/src/features/team/way/` picks the messages and `ownWordsOf` takes out code, quotes, mentions and links. `ownFeedOf` gives nothing while Team still holds the person of an older key. `learnTeamWay` asks the reader without tools and saves the note, 600 characters at most, only when the row is still the one it started from. The row is `slack.way:<team>:<user>` in the settings. An empty note means that the offer was made or the note deleted, so it isn't offered again. `draftThreadReply` puts the note in an untrusted block. `forgetTeamWays` removes the notes of people no workspace is connected as. Tests: `apps/desktop/src/features/team/way/teamWay.sqlite.test.ts`, `apps/desktop/src/features/team/components/TeamPage/TeamPage.way.sqlite.test.tsx`, `apps/desktop/src/features/integrations/slack/SlackSettings/SlackWay.sqlite.test.tsx`.
- **From a thread to a session**: `teamLaunchSpecOf` in `apps/desktop/src/features/team/session/` writes the goal and covers codes and keys in it. A thread that isn't public asks no provider for a brief, and its words stay out of the title of the session and of its task (`seededTitleOf`). `isPrivateSlackTask` keeps the room out of branches (`branchIdentifiersOf`), pull requests and the lines on linked tasks that Scribe reads. Scribe still reads the goal, like every agent. `useThreadSessions` finds the linked sessions.
- **From a thread to a task**: `TeamTaskSheet` asks Slack for the link of the first message, or of the newest one in a direct message with no thread. `threadTaskSourceOf` in `apps/desktop/src/features/team/work/` builds the source over `threadQuoteOf`. The sheet is `TaskSheet` in `apps/desktop/src/features/tracker-create/`, and [hosts.md](../hosts.md#create-a-task-on-a-host) holds how a task is written once. `noteTeamTask` keeps the key in `teamTasks`, in memory only. Tests: `apps/desktop/src/features/team/components/TeamReader/TeamTaskSheet/index.test.tsx`.
