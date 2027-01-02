# Changelog

Release notes for Goodboy, newest first. Entries from v0.5.0 on follow the
format in `docs/changelog.md`: an opening sentence, New,
Improved and Fixed sections, and a hidden comment with each entry's area
and reference. `.github/workflows/release.yml` reads the section for the
version being tagged and uses it verbatim as the GitHub release body and
the in-app updater's notes. Add the entry for the next version in the same
PR that bumps the version numbers, before the tag is pushed: the release
build fails if it can't find a matching `## Goodboy vX.Y.Z` heading. This
file is in `.prettierignore`: the meta comment sits on the line right below
each entry's heading, with no blank line, and a formatter would push it down
onto its own paragraph.

## Goodboy v0.79.0

This release puts your tools and pages side by side, keeps long chats whole, and sorts the settings into one order.

### New

#### Tools on any side of a session
<!-- gb area=sessions pr=3038 -->

Put the Terminal or the Browser on the left, right, top or bottom of a session. Drag it there, or pick a side from its menu. What runs in it keeps running while it moves.

#### Pages beside your sessions
<!-- gb area=app pr=3038 -->

Keep the Board open beside a session, and each card you click opens next to it. Mail, Team, Tasks, Chat and the Calendar can stand beside a session or beside each other. When the window is narrow, the panes that don't fit show their names, and a click switches to one.

#### Move a Lead to another model
<!-- gb area=agents pr=3038 -->

Change the model or the provider of a Lead in the middle of its chat. It goes on from the plan, your decisions and answers, the files changed and the reports of its agents. **Notes**, in the menu of the Lead, shows what it goes on from.

### Improved

#### Long chats
<!-- gb area=agents pr=3038 -->

When a chat is over 70% full, the line under its title says so. A Lead with a long chat starts a fresh session by itself when none of its agents is at work, and keeps your goal, limits and answers.

#### Keys when a chat changes provider
<!-- gb area=providers pr=3038 -->

When a chat moves to another provider, or a Lead works with an agent on another one, Goodboy hides the keys and passwords it recognizes and that provider never got. The agent can ask you for one.

#### Settings in one order
<!-- gb area=settings screen=settings/app pr=3038 -->

Settings shows what is yours and what is only for the open workspace. How far agents go and the permission rules are on one page, all limits are on another, and **About you** is there too. You can connect a mailbox from **Accounts**, and the Guide starts with one piece of work, from goal to merge.

#### Less waiting on GitHub
<!-- gb area=app pr=3038 -->

Goodboy asks GitHub less at launch and while you're offline. A refresh you press shows that it's working, and says so when GitHub can't be reached. The app stays quick while several agents write at once.

### Fixed

- Fixed a permission rule on `git push` that held your agents but not Goodboy's own push. Goodboy now asks you first and names the rule. <!-- gb area=agents pr=3038 -->
- Fixed agents that could push, open a pull request or merge through Goodboy against your rules. <!-- gb area=agents pr=3038 -->
- Fixed a card that moved when something new arrived in the chat while it waited for your answer. <!-- gb area=sessions pr=3038 -->
- Fixed an agent that stayed stuck when its chat got too long for its model. <!-- gb area=agents pr=3038 -->
- Fixed a decision an agent took from a mail or a page reading like one of yours. <!-- gb area=agents pr=3038 -->
- Fixed a branch that said Nothing committed when git couldn't be read. <!-- gb area=sessions pr=3038 -->
- Fixed Next offering a pull request, or the removal of a worktree, for a branch with an open request on GitLab or Bitbucket. <!-- gb area=review pr=3038 -->
- Fixed a mailbox or a calendar that had stopped and still said Connected in Accounts. <!-- gb area=integrations pr=3038 -->
- Fixed the title of the Calendar cut on a narrow page. <!-- gb area=app pr=3038 -->
- Fixed menus that opened to one row or to nothing. A single action is now a button. <!-- gb area=app pr=3038 -->
- Fixed the text of a pull request cut under the page head. <!-- gb area=review pr=3038 -->
- Fixed the branch missing from the head of an agent's page. <!-- gb area=agents pr=3038 -->

## Goodboy v0.78.1

This release gets your agents' files into the pages they work on, GitHub included.

### Improved

#### Files an agent puts in a page
<!-- gb area=agents pr=3034 -->

An agent can now attach the files of a project that works in its own folder, and the ones it made in a session with no project. It also presses a menu entry or a link that opens a file chooser. When a page shows no sign of the files, the agent looks at the page and tells you, instead of saying it's done.

### Fixed

- Fixed a picture that stayed on "Uploading" when an agent added it to a GitHub description or comment. <!-- gb area=agents pr=3034 -->
- Fixed the Mac turning `--` into a long dash and straight quotes into curly ones while you type. <!-- gb area=app pr=3034 -->
- Fixed files that got lost when an agent attached them on a busy page. <!-- gb area=agents pr=3034 -->
- Fixed an upload that worked being told as failed when the page lists its files away from the button. <!-- gb area=agents pr=3034 -->

## Goodboy v0.78.0

This release asks before a repository's own agent files can act, keeps long chats smooth, and repairs many small things.

### New

#### Start a run from a workflow
<!-- gb area=workflows screen=workflows pr=3033 -->

Each workflow in the list has **Start a run**, and so does its page. It opens a new session with the workflow chosen, and you write the goal. When it can't start, the button on the page tells you why.

### Improved

#### What a repository brings for your agents
<!-- gb area=agents pr=3033 -->

A repository can hold files for your agents, such as skills, hooks and plugins. Goodboy now asks before it loads any of them that isn't known to be harmless, and tells you what it found. Skills and rules that only explain never ask.

An answer you already gave stays, and Goodboy asks again only when those files change. In a session on code from outside the repository, Claude, Codex and OpenCode don't load the instructions, settings, hooks and tool servers it brings.

#### Long chats while an agent writes
<!-- gb area=sessions pr=3033 -->

A chat with hundreds of messages stays smooth while a reply arrives.

#### Small windows and open panels
<!-- gb area=app pr=3033 -->

In a small window the list of Settings pages opens over the page, and Settings and your name stay in the sidebar when you have pinned sessions. Fields, run progress and branch titles keep their room beside an open panel, and Mail and Calendar stay readable when they are narrow.

#### Work in the background
<!-- gb area=sessions pr=3033 -->

Goodboy runs fewer git commands while a page shows your branches.

### Fixed

- Fixed the terminal taking your keys when you opened another page. <!-- gb area=app pr=3033 -->
- Fixed **Retry** on a failed agent in Next adding an idle agent. The same agent now goes on with its task. <!-- gb area=agents pr=3033 -->
- Fixed a ready plan leaving Next while another agent waits for your answer. <!-- gb area=agents pr=3033 -->
- Fixed a plan that waits for your approval sliding under your pointer on a slow computer. <!-- gb area=sessions pr=3033 -->
- Fixed the Changed files card missing when a reply ended while the folder was still being read. <!-- gb area=sessions pr=3033 -->
- Fixed merged branches no longer being offered for deletion after a restart. <!-- gb area=sessions pr=3033 -->
- Fixed a session that kept saying "checking GitLab" or "checking Bitbucket" after the host had refused to answer. <!-- gb area=review pr=3033 -->
- Fixed the merge request of a project that uses its own GitLab account. <!-- gb area=review pr=3033 -->
- Fixed the message after you add a missing right by signing in to GitHub. It now tells you to push again. <!-- gb area=integrations pr=3033 -->
- Fixed a broken piece of Gemini's output showing as a reply. <!-- gb area=providers pr=3033 -->
- Fixed a web page with one very long line full of totals holding the browser up. <!-- gb area=agents pr=3033 -->
- Fixed a new browser tab missing from the strip until it had an address. <!-- gb area=app pr=3033 -->
- Fixed a panel staying narrow after it moved to another page. <!-- gb area=app pr=3033 -->
- Fixed the page going empty when you closed a session beside an open tool. <!-- gb area=sessions pr=3033 -->
- Fixed a question showing twice when an agent answered it. <!-- gb area=agents pr=3033 -->
- Fixed an agent that doesn't start offering to install it first. **Check again** now comes first. <!-- gb area=providers pr=3033 -->
- Fixed lines of the Guide that named buttons and pages by an old name. <!-- gb area=app pr=3033 -->

## Goodboy v0.77.0

This release lets you start a project in a plain folder, work there with the Lead, and put it online when you want.

### New

#### Projects that stay on your computer
<!-- gb area=sessions screen=settings/workspace/projects image=local-projects pr=3031 -->

A project that isn't online works in its own folder, and the Lead can send its agents there. One agent writes at a time while others read, and the files are saved before each reply, so you can undo it. **Start a new one** makes an empty folder, and you don't need git to begin.

If you're used to a branch for each session: a local repository you add from now on works in its folder too. To get the branches back, publish it or press **Work on branches** in Workspace, Projects. Repositories you already work on keep theirs.

#### Publish a project
<!-- gb area=sessions screen=settings/workspace/projects image=publish-a-project pr=3031 -->

Press **Publish** when you want the project online. Goodboy makes the repository on GitHub, or uses an empty one you already have, and new sessions then work on their own branch.

You see the files first. If one changes after you looked, you get the new list and nothing goes online. Files named like a secret stay out. Earlier commits go online too, so when one holds such a file you look at it first. Goodboy goes by the names of files: it doesn't find a key pasted in your code.

#### A folder of your choice for worktrees
<!-- gb area=storage screen=settings/app/storage image=worktree-folder pr=3031 -->

In Settings, Storage, you can pick the folder where new worktrees go, on another disk too. The ones you have stay where they are. When that disk isn't connected, Goodboy says so and removes nothing.

### Improved

#### Permissions for the Lead's agents
<!-- gb area=agents pr=3031 -->

When an agent of the Lead asks for your permission, the Lead waits for you, however long you take. Your answer reaches the agent and its work goes on from there.

#### Prompts that start sooner
<!-- gb area=agents pr=3031 -->

With a project in the session, the Lead starts on your message sooner, and you can go on soon after its last word. Your message shows in its chat as soon as you send it.

#### Files and forms in the browser
<!-- gb area=agents pr=3031 -->

An agent now attaches files the way you would and waits for the page to take them. Its row says **Uploading 4 files**, or why they didn't arrive. It also fills in dates, finds its way through long lists, and says when a page shows nothing new.

#### Questions in the browser
<!-- gb area=agents pr=3031 -->

At level 5, an agent asks you a little more often than before, near money, access and things that are hard to take back. It asks before it says yes to a box that only says "Are you sure?" or that speaks of money or access. It also asks before it presses **Continue** on such a page, or a button with an amount on it.

Goodboy looks for words it knows, in six languages, so it doesn't catch everything. Keep an eye on a page where a press can cost you something.

#### Slack drafts with your voice
<!-- gb area=integrations pr=3031 -->

If one request has Fido read something and then write a reply in Slack, it asks you before it opens the draft.

#### Installing an agent
<!-- gb area=providers screen=settings/providers pr=3031 -->

Setup now says that an agent is downloading and for how long. Each provider also shows as soon as it answers, without waiting for the slowest one.

### Fixed

- Fixed undo losing a file that an agent had only renamed from small to capital letters. <!-- gb area=sessions pr=3031 -->
- Fixed system files, such as folder thumbnails, going into the first commit of a folder. <!-- gb area=sessions pr=3031 -->
- Fixed a session not updating on your iPhone when an agent's answer had the path of a file in it. <!-- gb area=app pr=3031 -->
- Fixed a saved command running only its first line from the Run menu. <!-- gb area=scripts pr=3031 -->
- Fixed a script you stopped showing as an error. <!-- gb area=scripts pr=3031 -->
- Fixed a branch staying behind when its worktree couldn't be made. <!-- gb area=sessions pr=3031 -->
- Fixed the card that opens the browser having no button when it couldn't read your level. It now has **Retry**. <!-- gb area=agents pr=3031 -->
- Fixed bits of markup showing in an agent's answer. <!-- gb area=agents pr=3031 -->

## Goodboy v0.76.0

This release shows each step of the Lead's work in the browser, and asks you less while it works there.

### New

#### Each step in the browser, in the chat
<!-- gb area=agents pr=3030 -->

While an agent works in the browser, its row in the chat lists what it does in plain words, with the step it's on and any that failed. **Stop** is on the row. When the work is over the list closes to one line, and a press opens it again. The page of the agent shows the same list.

#### A pointer in the page
<!-- gb area=agents pr=3030 -->

A pointer moves over the page to what the agent is about to press, and a mark shows the field it types in. Neither one touches your mouse, and both go away when the work ends.

#### Files into a page
<!-- gb area=agents pr=3030 -->

On macOS an agent can put files into a page's file field without a system window. It takes only files of the session or files you attached, never a hidden or a secret one. Below level 5 it asks you first, with the name and the folder of each file.

### Improved

#### Fewer questions in the browser
<!-- gb area=agents pr=3030 -->

At level 5 a job in the browser asks once, before it starts. That yes covers clicking, typing, attaching files, saving and posting on the site for the session. After it, only paying, deleting, merging, sharing, signing in, inviting or messaging people asks.

Below level 5 every save still asks, and from level 2 your yes to open a site holds for the session. **Take back** and **Stop** work at once.

### Fixed

- Fixed an agent asking before it pressed plain buttons such as Edit, Show more or Back, or opened a link with a long title. <!-- gb area=agents pr=3030 -->
- Fixed a question about a page going away after a few minutes. It waits in the chat and over the page, and your answer continues the work from that step. <!-- gb area=agents pr=3030 -->

## Goodboy v0.75.1

This release looks for the cause of a bug in your code, starting from its Slack thread.

### New

#### Look into a bug from its Slack thread
<!-- gb area=integrations pr=3029 -->

Press **Look into it** on a thread, or `I`, and an agent looks for the cause in your code. You get the cause, the lines with who changed them last, how sure it is and how to prove it.

In a public channel the agent starts at once when Goodboy can hold it to the folders of your projects. Otherwise you read what the agent gets first, then press **Check in your code**. It never gets the thread itself.

From there, **Create a task** and **Start a session** open with the analysis in them, and **Draft a reply** writes an answer for the thread. Each one waits for your press.

#### Look into the open thread with your voice
<!-- gb area=app pr=3029 -->

With a Slack thread open, say "look into this" and Fido starts it, as if you had pressed the button. When no thread is open, Fido says so and starts nothing.

### Fixed

- Fixed a question about "this mail" going to the Slack thread you have open. Fido tells you which one is open and asks nothing. <!-- gb area=app pr=3029 -->

## Goodboy v0.75.0

This release lets you ask about a Slack thread in a column beside it, and drafts replies the way you write.

### New

#### Ask beside a Slack thread
<!-- gb area=integrations pr=3028 -->

Press **Ask, only you see it** in a thread and a column opens beside it. When the thread isn't enough, it also looks in the rest of the channel, your tasks, your errors, your code, and your meetings if Fido can read them. A line under the answer names what was read, who answered and the cost when the provider tells it.

In a private channel or a direct message no tracker is asked and no agent starts by itself. **Check in your code** is there when you want it.

#### Drafts in your own way
<!-- gb area=integrations screen=connections pr=3028 -->

After your first draft in a thread, press **Write like me**. The first provider in your order that can do it reads up to 60 of your messages in public channels you follow and writes a short note on how you write. Goodboy keeps the note on your computer and sends it with each draft. You can read it, change it or delete it in Accounts, on the Slack page.

#### Ask about the open thread or mail with your voice
<!-- gb area=app pr=3028 -->

Say "ask about this thread: is the bug real?" and Fido puts your question in **Ask**, as if you had typed it. It works for a mail too. The answer stays in the thread or the mail, and Fido doesn't read it.

### Improved

#### Replies in Slack
<!-- gb area=integrations pr=3028 -->

The box under a thread writes to Slack and nothing else, so a question can't end up there. **Draft a reply** under an answer writes the reply from it, and you send it when it's right.

#### The list of Slack threads
<!-- gb area=integrations pr=3028 -->

The threads of a channel are now grouped by day, newest first, and each one that waits for you says why. A small eye on the row tells you when an answer is ready. The button with the sliders opens your Slack account, with the key, the channels and the signature.

#### Keys in Team and Mail
<!-- gb area=app pr=3028 -->

Press `A` to ask about a thread or a mail. `J` and `K` now keep the row on screen in Team, and `O` opens any open thread in Slack.

### Fixed

- Fixed the letters you typed after `Esc` in a field acting as keys in Team and Mail. <!-- gb area=app pr=3028 -->
- Fixed the goal of a session from a Slack thread being lost when you pressed `Esc`. <!-- gb area=integrations pr=3028 -->
- Fixed `E` and `L` in Team acting on another row than the thread you had just left. <!-- gb area=integrations pr=3028 -->

## Goodboy v0.74.4

This release keeps the Lead's browser work in the browser beside the chat, and its agents no longer wipe the text they find in a field.

### Fixed

- Fixed the Lead opening another browser on your computer for a page you have beside the chat. It works there, and says so when it can't do something. <!-- gb area=agents pr=3027 -->
- Fixed an agent replacing all the text of a field when it had to add to it. Emptying a field needs your yes. <!-- gb area=agents pr=3027 -->
- Fixed an agent saying it wrote a text it had not checked. It reads back what the field holds, or says it couldn't. <!-- gb area=agents pr=3027 -->

## Goodboy v0.74.3

This release makes the card of the Lead's next step readable: what it wants to do, in one sentence and a few short steps.

### Fixed

- Fixed the Lead's card showing its whole brief as one block of text. It now says a goal and short steps, and **Show the full brief** opens the rest. <!-- gb area=agents pr=3026 -->
- Fixed the Lead sending an agent to attach a file in the browser, which no agent can do. It says so first, with what is left for you. <!-- gb area=agents pr=3026 -->

## Goodboy v0.74.2

This release fixes the Lead's work in the browser: its agents can now click and type in the page you open for them.

### Fixed

- Fixed every click and every word typed by an agent in the browser being refused with "that control is gone", on a page that hadn't changed. <!-- gb area=agents pr=3025 -->
- Fixed browser work going to a Codex, Copilot or Cursor agent, which can't do it. The next provider in your order takes it, or the Lead says why. <!-- gb area=agents pr=3025 -->
- Fixed the Lead not telling its agent which page to go to when the browser opens at the start of the site. <!-- gb area=agents pr=3025 -->

## Goodboy v0.74.1

This release tells you when your Slack key can only read before you write a reply, and Fido can say who named you.

### Fixed

- Fixed writing a whole Slack reply before learning that your key can only read. Team says it first, and **Let it reply** adds the right. <!-- gb area=integrations pr=3024 -->
- Fixed the wrong reason under a reply or a reaction that Slack refused. The line now says what stopped it, with a button when you can mend it. <!-- gb area=integrations pr=3024 -->
- Fixed a Slack reply going out twice when you retried one that may have been sent. <!-- gb area=integrations pr=3024 -->
- Fixed Fido not finding who named you in Slack. Ask "who named me today?" and it says who, where and when, and opens the thread. <!-- gb area=app pr=3024 -->
- Fixed Fido showing a question as done when it couldn't answer it or read Slack. <!-- gb area=app pr=3024 -->
- Fixed a message you dictate to the Lead keeping the words you took back. <!-- gb area=agents pr=3024 -->

## Goodboy v0.74.0

This release fixes edits, undo and the question about trust in projects with a less common git setup.

### Fixed

- Fixed Goodboy not asking if you trust a project when git can't read its config. <!-- gb area=agents pr=3023 -->
- Fixed an edit of the Lead being refused in a file whose lines end in CRLF. <!-- gb area=agents pr=3023 -->
- Fixed undo being refused for a script when git is set to ignore file permissions. <!-- gb area=sessions pr=3023 -->
- Fixed Settings not naming your global git ignore when its path has an accent. <!-- gb area=settings pr=3023 -->

## Goodboy v0.73.1

This release adds Cline, Goose, Devin and Vercel AI Gateway to the agents and services you can use.

### New

#### Cline, Goose and Devin in Accounts
<!-- gb area=providers screen=connections pr=3022 -->

Add **Cline**, **Goose** or **Devin** under **Coding agents**. Goodboy fills in the command, and **Check connection** names the install or the sign in when one is missing.

Goodboy runs Cline and Goose in the mode that asks before every tool. Allow each one, or use **Full access**.

#### Vercel AI Gateway in Accounts
<!-- gb area=providers screen=connections pr=3022 -->

Add **Vercel AI Gateway** with one key, under **Models with a key**. Goodboy checks the key first, then lists the models and you turn on the ones you want.

### Improved

#### Adding an agent or a service
<!-- gb area=providers screen=connections pr=3022 -->

The agents and services you can add are now in alphabetical order. When you add a service, Goodboy leaves out the models that the service marks as not for text, such as image and embedding models.

### Fixed

- Fixed an agent you added starting before it was in the mode that asks. The turn now waits, and ends if the agent stays in one that doesn't. <!-- gb area=agents pr=3022 -->
- Fixed **Check connection** staying on "Testing" when the check itself broke. The form says so and you can retry. <!-- gb area=providers pr=3022 -->
- Fixed a slow agent, or one that needs a sign in, reading as a program that isn't an agent. <!-- gb area=providers pr=3022 -->
- Fixed the form to add a service saying "Connected" when there was no model to add. <!-- gb area=providers pr=3022 -->
- Fixed the form you just opened closing when an earlier one finished saving. <!-- gb area=providers pr=3022 -->

## Goodboy v0.73.0

This release lets you dictate into every field where you write words, and learns the names you correct.

### New

#### Words you use
<!-- gb area=settings screen=settings/app pr=3021 -->

Correct a dictated name twice and Fido spells it right from then on, in any field and in what you say to it. The first time, a small hint asks if you want to remember the word. Press **Add word** and one correction is enough.

The list is in Settings › Voice and meetings, where you add a word by hand or remove one. It stays on your computer, and nothing is learned from a mail you write.

### Improved

#### Dictation in every text field
<!-- gb area=app pr=3021 -->

Put the cursor in a message, a note, a name or a search box, hold `fn` and speak. Your words get the spaces and the capital letters that fit the text around them, and `⌘Z` takes them out again. You can keep typing while they arrive.

A field for a password, a key or a token takes no dictation.

### Fixed

- Fixed the last word going missing when you let go of the talk key. <!-- gb area=app pr=3021 -->
- Fixed a dictated sentence written twice after a pause, and words written from noise. <!-- gb area=app pr=3021 -->
- Fixed a second dictation dropping the one before it. <!-- gb area=app pr=3021 -->
- Fixed "trial period" and "un buon punto" losing their last word to a punctuation mark. <!-- gb area=app pr=3021 -->

## Goodboy v0.72.1

This release keeps your mail fresh by itself, and checks your key when you add a provider.

### New

#### Mail refreshes by itself
<!-- gb area=inbox pr=3020 -->

Goodboy now reads your mail every five minutes. It also reads it when you come back to the window, when the Mac wakes up and when the network is back. A line beside the title says how long ago that was.

We added **Refresh mail** beside the title too. It reads at once and asks the Mail app of your Mac to fetch. Press `⌘R` on the Mail page, pick it in the palette or tell Fido "refresh my mail".

### Improved

#### Search in Mail
<!-- gb area=inbox pr=3020 -->

Type the words in any order, with or without accents. Every group that holds a match opens while you search.

#### A dot on the mail you haven't opened
<!-- gb area=inbox pr=3020 -->

The dot now shows in the groups and in the list beside an open mail, as it does in For you.

### Fixed

- Fixed the mail list staying old after the Mac slept, after a read that failed and in a second window. <!-- gb area=inbox pr=3020 -->
- Fixed a draft, a question or a goal getting lost when you open another mail. They stay until you quit Goodboy. <!-- gb area=inbox pr=3020 -->
- Fixed a conversation turning unread, or coming back after **Done**, when you answer it from your mail app. <!-- gb area=inbox pr=3020 -->
- Fixed an answered mail staying in For you when your address is written with capital letters. <!-- gb area=inbox pr=3020 -->
- Fixed a mail that says "no answer needed" landing in For you. <!-- gb area=inbox pr=3020 -->
- Fixed the number beside a mail group. It matches the rows in the group. <!-- gb area=inbox pr=3020 -->
- Fixed the keys in Mail. The list follows J and K, and after E the next mail takes the place. <!-- gb area=inbox pr=3020 -->
- Fixed the mail that opens after **Done** staying unread. <!-- gb area=inbox pr=3020 -->
- Fixed a mail with only files opening blank, and Arabic and Hebrew mails reading from the wrong side. <!-- gb area=inbox pr=3020 -->
- Fixed a mail search with no match saying "Nothing needs you". <!-- gb area=inbox pr=3020 -->
- Fixed **Custom API** saying "Connected" when the service shows its models to any key. The form says "Key not checked". <!-- gb area=providers pr=3020 -->
- Fixed the form to add a provider hiding that a service has more than 2,000 models. It shows the total, and stops at a list larger than 8 MB. <!-- gb area=providers pr=3020 -->
- Fixed hidden characters in the name of a model changing how it reads. <!-- gb area=providers pr=3020 -->

## Goodboy v0.72.0

This release lets Fido answer questions about your meetings and your Slack threads, once you turn each one on.

This version updates your data in one direction. To go back to 0.71, restore the backup Goodboy made before updating.

### New

#### Ask Fido about your meetings
<!-- gb area=app screen=connections pr=3019 -->

Ask "what did we decide with Harborline?" and Fido reads the report of that meeting. It opens the transcript only when the report has no answer, or when you ask who said something. If a meeting has no report, **Create report** shows under the answer in the chat.

This is off to begin with. The first time you ask, the chat shows the switch **Fido can read your meetings**, and it's in Accounts too.

#### Ask Fido about Slack
<!-- gb area=app screen=connections pr=3019 -->

Ask "what does Ada need from me on Slack?" and Fido looks in the public channels you follow, and nowhere else. This is off to begin with too, and has its own switch, **Fido can read your Slack threads**. For a private channel or a direct message, ask in the thread itself.

Say "reply to Ada that Friday works" and the thread opens with a draft in the reply field. You read it and press send.

#### You choose which providers get the text
<!-- gb area=providers screen=connections pr=3019 -->

What Fido reads goes to the first provider in your order that can answer without tools and that you allowed. If that one fails, the next one you allowed gets it. Each switch names them, and when a new provider enters your order, Fido asks you before it gets anything. Keys and one-time codes are covered first.

After Fido reads a meeting or a thread, every change in that phrase waits for your yes.

### Fixed

- Fixed a line about Team in the bell, and a task, that brought up the window of another workspace without opening the thread or the task there. <!-- gb area=app pr=3019 -->
- Fixed search missing words in Korean, and Japanese words with a voiced sound. <!-- gb area=app pr=3019 -->

## Goodboy v0.71.5

This release keeps the names of private Slack channels and people out of your branches.

### Fixed

- Fixed a session from a private Slack channel or a direct message naming the channel or the person in its branch and pull request. Existing branches keep their name. <!-- gb area=inbox pr=3018 -->
- Fixed the same session taking its title from the words in the messages. The title now reads "Slack thread" or "Slack messages". <!-- gb area=inbox pr=3018 -->

## Goodboy v0.71.4

This release creates a task from a Slack thread or a mail, in Linear, Jira, GitLab or GitHub.

### New

#### Create a task from a Slack thread
<!-- gb area=inbox pr=3017 -->

Press **Create a task** in a thread and Goodboy drafts the title and the text. You read them, change what you want, pick where the task goes and press **Create**. The task ends with the link of the thread, and its key shows at the top of the thread until you quit Goodboy. **Share it in the thread** puts the link in your reply, and you send it.

From a private channel or a direct message you always pick the place yourself. When GitHub or GitLab says that it's public, a line tells you.

#### Create a task from a mail
<!-- gb area=inbox pr=3017 -->

**Create a task** is under a mail too. You pick the place, and the task ends with the address of the mail, which opens it in the Mail app of your Mac. Jira shows it as plain text, so copy it into your browser there.

### Fixed

- Fixed Anthropic keys in a Slack message or a mail staying readable for the provider. <!-- gb area=app pr=3017 -->

## Goodboy v0.71.3

This release answers questions about a Slack thread, drafts the reply for you, and starts a session from a direct message.

### New

#### Ask about a Slack thread
<!-- gb area=inbox pr=3016 -->

Open a thread in Team and ask what it's about, or what they want from you. The answer stays in the panel until you clear it or quit Goodboy. When your code can tell more, press **Check in your code** and an agent reads it for you.

Nothing is asked until you press. The question and the thread then go to the first provider in your order that can answer without tools, with keys and one-time codes covered.

#### Draft a Slack reply
<!-- gb area=inbox pr=3016 -->

Press **Draft it** in a reply and Goodboy writes it from the thread and what you asked about it. What is yours to decide stays in square brackets, and the reply can't be sent while one is left. **Undo** brings your own words back. If someone writes in the meantime, a line tells you.

#### Sessions from private channels and direct messages
<!-- gb area=inbox pr=3016 -->

**Start a session** and **Link to a session** now work there too. You see the text before anything starts, and the agents of that session read it. They still can't open the channel or the conversation themselves. From a direct message you can start more than one session.

### Improved

#### Slack replies you type aren't signed
<!-- gb area=settings pr=3016 -->

With **Sign replies** on, only a reply that Goodboy drafted ends with "Written by Goodboy". What you type yourself goes out as you wrote it.

### Fixed

- Fixed GitHub's new installation keys staying readable in logs, and keys in a Slack message ending up in the name of a session or a branch. <!-- gb area=app pr=3016 -->
- Fixed a one-time code in italics not being covered before a provider reads a mail. <!-- gb area=inbox pr=3016 -->
- Fixed the focus ring around the goal of a new session being cut at the edges. <!-- gb area=sessions pr=3016 -->
- Fixed long session names running out of a narrow panel. <!-- gb area=inbox pr=3016 -->

## Goodboy v0.71.2

This release connects Slack in three short steps, reads your private channels and direct messages if you want, and tells you when someone names you.

### New

#### The bell tells you who named you in Slack
<!-- gb area=inbox pr=3015 -->

Turn on **Tell me when someone names me** and the bell gets one line for each thread that names you, and for each direct message. It says who and where, never the words. Press it to open the thread. It counts as new until you open the thread, or until Slack says you read it.

Goodboy then also looks in the public channels you joined and don't follow. A thread that names you there comes to **For you** in Team, with a **Follow** button.

#### Private channels and direct messages in Team
<!-- gb area=inbox pr=3015 -->

Team can show the private channels you follow, marked with a lock, and your direct messages in a section of their own. You choose what the key reads when you connect. Agents never see private channels or direct messages.

A key you already have keeps working, and reads public channels only. To add the rest, connect Slack again. Your channels stay ticked.

### Improved

#### Connect Slack in three steps
<!-- gb area=integrations pr=3015 -->

Choose what Goodboy may read, and Slack makes a private app for you. Paste its key, then pick your channels from a list. The ones named like a project are ticked for you. If your company has to approve the app, you can start with public channels only.

### Fixed

- Fixed the switch for what agents read in Slack: it now says **Read other public channels**, because it opens all of them, joined or not. <!-- gb area=integrations pr=3015 -->
- Fixed the keys of a Slack browser session staying readable in logs and reports. <!-- gb area=app pr=3015 -->

## Goodboy v0.71.1

This release puts your own tasks first, and lets Fido search the tasks and errors of every tracker you connected.

### New

#### Fido searches all your trackers
<!-- gb area=inbox pr=3012 -->

Ask "does Sentry have errors about the payout card?" and name a tracker, a project or a state if you like. Fido looks in what Goodboy holds, then asks the tracker itself when nothing fits. When there is still nothing, it says what it searched and names the nearest ones. On GitHub and GitLab it finds issues, and only the pull and merge requests Tasks already holds.

Then ask about one. Fido tells you its state, its person and the last comments, and for an error how often it happens and where in the code. When one sentence reads a task and changes something, Fido asks first.

### Improved

#### Tasks opens on what is yours
<!-- gb area=inbox pr=3012 -->

Tasks has two groups, **For you** and **Others in your projects**. In each, work in progress comes first, then what is in review, then what is to do. What did not change in 60 days waits in one closed line at the end. If you changed this view before, it stays as it was: pick **People** from the grouping button to see the new one.

The rows keep their order while your pointer is on the list, and a column with nothing in it isn't drawn.

### Fixed

- Fixed GitLab merge requests assigned to you, and Bitbucket pull requests you wrote or review, missing from **For you** in Tasks. <!-- gb area=inbox pr=3012 -->
- Fixed Fido saying it can't search Sentry errors, and missing tasks that aren't assigned to you. <!-- gb area=inbox pr=3012 -->
- Fixed a GitHub issue that showed the session of another repository's issue with the same number. <!-- gb area=inbox pr=3012 -->

## Goodboy v0.71.0

This release adds Team, a page for the Slack threads that wait for you, and keeps **Continue at** after a restart.

This version updates your data in one direction. To go back to 0.70, restore the backup Goodboy made before updating.

### New

#### Team, a page for Slack
<!-- gb area=inbox pr=3010 -->

Team opens with the threads that name you or answer you, then the channels you follow. Reply, react, press **Done**, or put a thread aside until 9:00 tomorrow with **Later**. You can start a session from a thread, or link it to one you have. Slack threads moved here from Tasks.

Goodboy reads the public channels you follow, about once a minute while its window is in front and every five minutes when it isn't. It never marks anything as read in Slack, and nothing leaves the page without a press.

Messages stay in memory and go when you quit. On your computer, Goodboy keeps which threads you opened, finished or put aside, how far it read each channel and where an agent wrote for you. It saves the words only when you use a thread for a session or a draft.

#### TrustedRouter in Accounts
<!-- gb area=providers screen=connections pr=3006 -->

Add **TrustedRouter** with your own key, under **Models with a key**. It lists hundreds of models, so the list has a search.

### Improved

#### Continue at survives a restart
<!-- gb area=agents pr=3010 -->

When a usage limit stops an agent, press **Continue at 18:40** once. The agent goes on after the reset even if you restart Goodboy, as long as that workspace is open, or when you next open it. **Cancel** takes it back. If it's more than 24 hours late, nothing starts and you get the button again.

A Lead and the agents that work for it don't show this button. A Lead that stopped goes on with **Retry**.

#### A row for each model you add
<!-- gb area=providers screen=connections pr=3009 -->

When you add your own provider, every model starts off. Turn on the ones you want: each one gets its own row in the model picker and starts as Standard. A provider you already had keeps the models it had on.

All the providers you add share one pause: when one fails three times in a row, the others wait too. An older version of Goodboy shows one model for each provider you added.

#### Agents stay in public Slack channels
<!-- gb area=integrations pr=3010 -->

Agents read and write in the public channels you follow. Goodboy refuses a private channel or a direct message, and a channel that Slack can't tell about. When an agent's reply mentions everyone or a whole group, the mention becomes plain words. A new Slack connection asks you first before an agent reacts, too.

#### Keys for Mail and Team
<!-- gb area=app pr=3010 -->

Press `⌃9` for Mail and `⌃0` for Team. On Linux, press `Ctrl+Shift+9` and `Ctrl+Shift+0`.

### Fixed

- Fixed words between angle brackets, such as `<Button>`, missing from a Slack message. <!-- gb area=inbox pr=3010 -->
- Fixed Slack messages that showed a code in place of a person or a channel Goodboy doesn't know. <!-- gb area=inbox pr=3010 -->
- Fixed an empty band above a code block with no language in reports and pull requests. <!-- gb area=artifacts pr=3010 -->
- Fixed Fido starting a Lead when you ask for something outside the app, such as booking a flight. It says it can't do that. <!-- gb area=app pr=3010 -->
- Fixed turns failing when an added provider had hundreds of models on. <!-- gb area=providers pr=3009 -->

## Goodboy v0.70.1

This release sends a Slack reply only once, wherever you answer it, and counts what a stopped agent spent toward your limit.

### New

#### Green first time in Impact
<!-- gb area=providers screen=impact pr=3008 -->

See for each model on how many jobs your checks were green when the agent first handed in the work. In **Agents**, open a role that changes files to read it, such as "8 of 12 jobs". A dash means there is no result for that model.

### Improved

#### Slack replies go out once
<!-- gb area=inbox pr=3008 -->

Press **Send** and the reply goes out once, even when you also press it in another window or on your phone. If Slack refuses, the draft stays, with the reason under it.

If Slack doesn't answer, Goodboy looks for the message in the thread. When it can't find it, you choose **Open in Slack**, **Send again** or **Discard**. Goodboy 0.70.0 doesn't show a reply in that state, so answer it before you go back to that version.

#### Turns that a limit can't count
<!-- gb area=agents pr=3008 -->

Some turns have no price, such as the ones on Copilot. When the Lead has a limit, its **Spend** says how many turns that is.

### Fixed

- Fixed a run limit that forgot what a stopped agent had cost. It now counts what the agent had reported until then. <!-- gb area=agents pr=3008 -->
- Fixed a run limit that counted only a part of what the Lead had reported in a turn that moved to another provider. <!-- gb area=agents pr=3008 -->
- Fixed **Send** doing nothing on a Slack reaction that waits for your yes. <!-- gb area=inbox pr=3008 -->
- Fixed an agent that could post the same Slack reply again when Slack didn't answer. Goodboy looks in the thread and tells the agent not to repeat it. <!-- gb area=inbox pr=3008 -->
- Fixed Slack turning Goodboy away when you follow many channels. It now reads two things at a time. <!-- gb area=inbox pr=3008 -->
- Fixed two switches in the Slack settings that changed nothing, for private channels and for a note under your own messages. They are gone. <!-- gb area=integrations pr=3008 -->

## Goodboy v0.70.0

This release lets a Lead work on several branches of one project at once, and answers your questions about a mail right under it.

### New

#### Several branches of one project, side by side
<!-- gb area=agents pr=3007 -->

Ask the Lead for more branches of one project, new or existing, and each opens in its own folder, with agents at work side by side. Two agents that write in the same folder take turns, and the one that waits says who uses it. Fido can open one more branch too: say "open the branch retry-cap of ledger-core in this session".

#### Ask about a mail
<!-- gb area=inbox pr=3007 -->

Write a question under a mail, such as what they want or by when, and the answer comes in the same panel, from the whole conversation. Ask again, or press **Stop** to end an answer. When your code can settle the question, **Check in your code** has an agent read your projects. It changes nothing.

#### Fido reads your mail
<!-- gb area=inbox pr=3007 -->

Say "read me the important mails" or "what does Dana want?". Say "reply that Friday works", and a draft shows under the mail, ready to edit. Goodboy never sends it.

### Improved

#### Fewer permission requests from agents
<!-- gb area=agents pr=3007 -->

When an agent asks to read several files in one folder, or asks for the same command twice, you get one card with one answer, such as **Allow all 8**. A command that the job of an agent can't run never asks you: the Lead hears why and goes on another way.

#### Your words shape the reply
<!-- gb area=inbox pr=3007 -->

**Draft a reply** follows what you asked in the panel, so "say no politely" is enough. **Start a session** takes the text of the mail with it, unless you turn that off.

#### A new project asks before its setup runs
<!-- gb area=sessions pr=3007 -->

In a project you just added, the setup of a new folder waits on the Branch page until you press **Run**. After that it runs by itself. Your current projects keep working as before, except one whose agent config you haven't trusted: its setup waits for you too.

#### Your own words decide
<!-- gb area=agents pr=3007 -->

Start from a task and add "then open a PR", and the Lead does it without asking again. The text of the task, a comment or a log describes the work, and only what you write asks for a pull request, a draft or a branch.

### Fixed

- Fixed a plan step marked done when its agent left something to finish. It reads **Not finished**, and the Lead reads the same. <!-- gb area=agents pr=3007 -->
- Fixed an agent that still showed as waiting for a permission after Goodboy had closed its request. <!-- gb area=agents pr=3007 -->
- Fixed a Lead that didn't notice a blocked agent until you wrote again. <!-- gb area=agents pr=3007 -->
- Fixed a CI fixer agent whose requests you couldn't allow, because Goodboy took it for one that only reads. <!-- gb area=agents pr=3007 -->
- Fixed a Lead that could start work when you asked for the plan first. It is told to send the plan and wait for your yes. <!-- gb area=agents pr=3007 -->
- Fixed a closed pull request showing on a branch it didn't come from. When the Lead holds your message, its card names the pull request that closed. <!-- gb area=review pr=3007 -->
- Fixed a question about a mail starting a session with an agent that couldn't see the mail. <!-- gb area=inbox pr=3007 -->
- Fixed Fido offering answers to pick right after it read a page, a log or a chat. It lists them, and you reply in your own words. <!-- gb area=app pr=3007 -->

## Goodboy v0.69.5

This release says what a session needs and takes you there, lets you pull projects from the sidebar, and makes reports and plans easier to read.

### Improved

#### The state of a session says what it is about
<!-- gb area=sessions pr=3005 -->

Under the title you read **New reply from Scribe**, **1 question for you** or **Checks failed**. Point at it to see more, such as who wrote, when and the first lines. Press it to go to the reply, the question or the checks of that branch.

#### Pull projects from the sidebar
<!-- gb area=sessions pr=3005 -->

Click the count beside **Workspace** to see the projects that are behind, each with **Pull**, and **Pull all** for two or more. Each project finishes on its own, and one that fails says why in its row. You can close the list while a pull runs. A project waits while an agent works in its folder on the base branch.

#### Reports and plans that are easier to read
<!-- gb area=artifacts pr=3005 -->

A file name stays whole, and a path in a table shows its last folders. Hover it to read all of it. A wide table scrolls with its first column in place, or turns each row into a block in a narrow panel. Long lists of files fold. A report starts with one line of facts, and agents are asked to put the answer first.

### Fixed

- Fixed the blue bar that covered names while you drag a session in the sidebar. The row now follows the pointer and the others make room for it. <!-- gb area=sessions pr=3005 -->
- Fixed the state of a session opening the last agent you added instead of the one that replied last. <!-- gb area=sessions pr=3005 -->
- Fixed a reply staying unread when an agent finished while the page of the agent that started it was open. <!-- gb area=sessions pr=3005 -->
- Fixed failed checks opening the wrong branch in a session with several. <!-- gb area=review pr=3005 -->
- Fixed the agents button of a request touching the edges of its hover shape. It shows the faces of its agents, open or closed. <!-- gb area=agents pr=3005 -->
- Fixed **Pulling** staying on every project until the slowest one ended. <!-- gb area=sessions pr=3005 -->
- Fixed a saved report losing width to extra margins when you print it. <!-- gb area=artifacts pr=3005 -->
- Fixed the plan touching the bottom edge of a run's head. The head says how far it is, such as "1 of 6 done", with the steps on hover. <!-- gb area=agents pr=3005 -->

## Goodboy v0.69.4

This release connects a mailbox step by step, lets Fido speak in a call when you turn it on, and helps when a site asks for a passkey this Mac doesn't hold.

### Improved

#### Connect a mailbox without the Mail app
<!-- gb area=app pr=3004 -->

Pick Gmail, iCloud, Fastmail, Yahoo or **Other**, and three steps take you through it: your address, an app password, and where to paste it. Goodboy opens the right page of your provider, and says why when a server refuses. New mail arrives with the Mail app closed. A mailbox you read through Mail can move over, with what you marked **Done** or **Later**.

#### Fido in a call
<!-- gb area=app screen=settings/app pr=3004 -->

Fido can read its answers aloud while you are in a call. It is off until you turn on **Read aloud in calls**, in Settings under **Voice and meetings**, below **Read answers aloud**. Others can hear it, through your microphone or when you share the sound of your Mac. When Fido stays silent in a call, its card says why, once per call.

#### A passkey for Google on this Mac
<!-- gb area=app pr=3004 -->

Press **Skip passkey** at Google and sign in another way, and the tab offers **Add passkey**. It opens the passkey page of your Google account, so you can use Touch ID here next time. A passkey kept in iCloud still can't open in a tab.

### Fixed

- Fixed the passkey line above a tab staying with nothing to skip, or saying nothing when a site asked again. It says what to do next. <!-- gb area=app pr=3004 -->
- Fixed one agent that fixes a push showing up to three times on the page of a branch. <!-- gb area=review pr=3004 -->
- Fixed **Apply** failing while an agent works in the folder. **Apply**, **Undo**, **Commit**, **Push** and **Rebase** wait there, and each button says which agent it waits for. <!-- gb area=review pr=3004 -->
- Fixed backslashes showing in the short line of a comment. <!-- gb area=review pr=3004 -->

## Goodboy v0.69.3

This release makes the buttons on a changed line answer the first press on a Mac, and keeps a long branch name in its own place in the list of branches.

### Fixed

- Fixed **Fix now** and **Add comment** on a changed line doing nothing on a Mac when the top of the file was out of view. <!-- gb area=review pr=3002 -->
- Fixed a long branch name running over the project beside it. <!-- gb area=sessions pr=3002 -->

## Goodboy v0.69.2

This release makes mail easier to read and keeps For you to the mails that wait for you.

### Improved

#### Mails that are easier to read
<!-- gb area=app pr=3001 -->

A link shows as its words and says where it goes. A yellow note warns you when the words name one site and the link opens another. Mails keep their titles and lists, and the text stays still while you read.

#### For you holds what waits for you
<!-- gb area=app pr=3001 -->

Offers and automatic notices go to **Put away**, also when they ask you something. Money you received or sent goes to **Good to know**, then to **Receipts**. A bill, a deadline or a question from a person stays in **For you**.

### Fixed

- Fixed newsletters with long links, and offers with most discount codes, hidden as if they held a sign-in code. They show their subject and open like any other mail. <!-- gb area=app pr=3001 -->
- Fixed a notice that asks you to verify an account by a date closed as if it held a sign-in link. <!-- gb area=app pr=3001 -->
- Fixed the open mail giving its place to another one when new mail came in. **Done** and **Later** take the mail on the page. <!-- gb area=app pr=3001 -->
- Fixed **Done** on one newsletter taking all of them away. Newsletters you finished before this version show once more. <!-- gb area=app pr=3001 -->
- Fixed a payment you made shown with a plus. When the mail doesn't say which way the money went, the amount has no sign. <!-- gb area=app pr=3001 -->
- Fixed the Mail page looking empty while Mail is busy. It shows that it is reading your mail and when it tries again. <!-- gb area=app pr=3001 -->
- Fixed a deadline written as January 3 not showing beside the subject. <!-- gb area=app pr=3001 -->

## Goodboy v0.69.1

This release reads the mail of this Mac when folders sit inside other folders, as they do in a Gmail account.

### Fixed

- Fixed Mail on a Mac showing no mail for accounts that keep sent mail inside another folder, such as Gmail. <!-- gb area=app pr=2995 -->
- Fixed Mail on a Mac running out of time on a big inbox. The newest mails show first and the rest follows. <!-- gb area=app pr=2995 -->
- Fixed one folder that can't be read hiding all the others. The list shows, and a line says that sent mail is missing. <!-- gb area=app pr=2995 -->
- Fixed the Mail page saying "Nothing needs you" when it had not read your mail. <!-- gb area=app pr=2995 -->
- Fixed every problem with Mail reading "Mail didn't answer". The page now says what happened and what to do. <!-- gb area=app pr=2995 -->
- Fixed a mail that Mail had not downloaded showing as an empty one. It is counted as missing and asked for again. <!-- gb area=app pr=2995 -->
- Fixed mails getting the date of another one when new mail arrived during the read. <!-- gb area=app pr=2995 -->

## Goodboy v0.69.0

This release connects your mail with one button on a Mac, and pulls a repository even when you have changed files in it.

This version updates your data in one direction. To go back to 0.68, restore the backup Goodboy made before updating.

### New

#### Use the mail of this Mac
<!-- gb area=app image=mail-of-this-mac pr=2993 -->

You can now connect your mail with one button. Press ⌘K, type Mail and press **Use the mail of this Mac**. macOS asks once, then every account that is on in Mail shows up, work accounts included, with no password to type. The button shows on macOS 27.

macOS asks for Goodboy Mail, a small app inside Goodboy that only reads mail and saves the drafts you ask for. You can take your yes back in System Settings › Privacy & Security › Automation.

This is a first version, so Mail opens only from ⌘K for now. We wanted mail to connect the way your calendar does. On other versions of macOS and on Linux, connect with an app password.

### Improved

#### Pull from where you see it
<!-- gb area=app pr=2993 -->

When a repository is behind, press **Workspace** in the sidebar and its **Pull** is on top of Projects, with its name on it. The Overview has it on the row too.

### Fixed
- Fixed Pull missing when a repository had changed files. It now pulls around them, and names the files in the way when it can't. <!-- gb area=app pr=2993 -->

## Goodboy v0.68.6

This release updates the libraries Goodboy is built on and closes known security issues in them.

### Fixed
- Fixed known security issues in the libraries behind your local database, the connection to your iPhone and web addresses. <!-- gb area=app pr=2991 -->
- Fixed the list of certificate authorities Goodboy trusts, which still had one that is no longer safe. A server that uses a retired authority is now refused. <!-- gb area=app pr=2991 -->

## Goodboy v0.68.5

This release shows on Home what you left when nothing waits for you, and gives every page more room above its title.

### Improved

#### Home on a quiet day
<!-- gb area=app image=home pr=2990 -->

When nothing waits for you, **Home** lists the last five sessions you left open. Each one says where it stands, with its pull requests and how long ago it moved. One press opens it.

To start something new, write in the line above the list or hold its microphone and say it. **Today** shows your next meeting and your reminders.

We wanted a quiet day to start from where you stopped.

#### More room above every page
<!-- gb area=app pr=2990 -->

Every main page has more room above its title, and the title stands at the same height from page to page.

#### A press that counts only on a still button
<!-- gb area=agents pr=2990 -->

A press on a question, a plan or a command counts only when the button kept its place. If it moved just before, the card dims for a moment and nothing is sent. Press again and it counts.

### Fixed
- Fixed the rows of the chat list, which ended before the search field. <!-- gb area=sessions pr=2990 -->
- Fixed a shorter next question in a chat that slid down under your pointer. <!-- gb area=sessions pr=2990 -->
- Fixed the title of the Calendar, which was cut in a narrow window. <!-- gb area=app pr=2990 -->

## Goodboy v0.68.4

This release keeps a question in a chat still under your pointer, and fixes an answer that could close the app.

### Fixed
- Fixed a question in a chat that moved just after it appeared, so a press could land on another answer. <!-- gb area=sessions pr=2988 -->
- Fixed an answer from a provider that could close the app. <!-- gb area=providers pr=2988 -->
- Fixed the chat of a Lead stopping short of its end on a Mac, which could leave a plan to approve below the screen. <!-- gb area=agents pr=2988 -->
- Fixed a jump to a tool call in a chat that sometimes stayed at the end. <!-- gb area=sessions pr=2988 -->

## Goodboy v0.68.3

This release fixes the page of a pull request, which squeezed its description at some widths of the window.

### Fixed
- Fixed a pull request page that squeezed its description at some widths of the window. <!-- gb area=review pr=2987 -->

## Goodboy v0.68.2

This release shows a session as what you asked and what came of it, on the Activity page and on the Overview.

### Improved

#### The activity of a session, as what you asked and got
<!-- gb area=sessions image=activity pr=2983 -->

**Activity** shows each thing you asked, with the answer and what came out of it: pull requests, files and reports. What waits for you is on top, and a dot marks what is new.

The Overview shows the newest ones in one line each, with plans, pushes and learnings too. Press one to open it among the agents of the run.

We wanted you to see what happened without opening a chat.

#### Why a request of an agent was stopped
<!-- gb area=agents pr=2983 -->

When Goodboy doesn't run what an agent asked, you read why and what you can do. For a file outside the session's projects, mount that project or tell the Lead to go on without it.

#### Undo brings your ticks back
<!-- gb area=agents pr=2983 -->

On a question that takes more than one answer, **Undo** brings back everything you ticked, so you change one and send again.

### Fixed
- Fixed a session that didn't say why it couldn't load its agents. <!-- gb area=sessions pr=2983 -->
- Fixed a question that stood above the request it came from in a chat. <!-- gb area=agents pr=2983 -->
- Fixed **sends with the rest** on an answer that was no longer going out. <!-- gb area=agents pr=2983 -->
- Fixed the search box of a page, which ended past the edge of its content. <!-- gb area=app pr=2983 -->

## Goodboy v0.68.1

This release makes the agents of a run easy to read: one entry for each thing you asked, with the answer and who did the work.

### Improved

#### The agents of a run, as what you asked and got
<!-- gb area=agents image=agents pr=2982 -->

**Agents** has one entry for each thing you asked, in the order you asked it. An entry shows your request, the answer of the Lead and what came out: pull requests, files and reports. Press it to see who did the work.

One sentence on top says who needs you, what is at work and what is ready. A problem that was solved later isn't red there.

We wanted you to understand a run without opening every agent.

#### One card for a question, in the chat too
<!-- gb area=agents pr=2982 -->

A question in a chat is the same card as on **Home**. One press sends your answer, and **Undo** takes it back for five seconds. You can still write your own, or press **Let an agent decide**.

#### What you say to Fido, in your own words
<!-- gb area=app pr=2982 -->

What you say to Fido reaches the agent in your own words and language. When Fido adds something, or writes a message for you, the chat says so.

If you send while you dictate, every box waits for your last words.

#### What an agent did not run
<!-- gb area=agents pr=2982 -->

An agent tells you what it asked to run and nobody answered, so you know the result came without it.

#### A closer count of the context
<!-- gb area=sessions pr=2982 -->

The **Context** page counts tokens closer to what your agents really read. The warning near the limit uses the count your provider gave for the last turn.

### Fixed
- Fixed agents that finished their work and still showed as stopped. <!-- gb area=agents pr=2982 -->
- Fixed a saved answer that never reached its agent when you marked the agent done before you answered its last question. <!-- gb area=agents pr=2982 -->
- Fixed answers guessed from the words of a question that made no sense as an answer. <!-- gb area=agents pr=2982 -->
- Fixed the number keys on the Overview, which did nothing after a panel closed. <!-- gb area=sessions pr=2982 -->
- Fixed Italian words that dictation could write in English. <!-- gb area=app pr=2982 -->

## Goodboy v0.68.0

This release opens your workspace on a Home that says what waits for you, and keeps every note and reminder under the pen.

This version updates your data in one direction. To go back to 0.67, restore the backup Goodboy made before updating.

### New

#### Home: what waits for you, and what happened
<!-- gb area=app image=home pr=2980 -->

Your workspace opens on **Home**, the first place in the sidebar. It says how many things wait for you, shows the first one whole and takes your answer right there. For five seconds **Undo** brings the answer back.

One more sentence says what works now, what is ready to merge, what happened and when your next meeting is. Press a coloured word to see what is behind it.

We wanted the first page to tell you what to do next, not how much there is.

#### Notes and reminders under the pen
<!-- gb area=app image=notes pr=2980 -->

Press the pen, write and press Enter. The same box finds a note, opens it whole and lets you change it. Your list and the reminder cards of the Board moved here, and the Calendar shows a reminder at its hour.

The words that make a date light up, and one press corrects them. Write "every Monday at 9 check the backups" and the reminder comes back each week, always on one line.

#### Fido, the assistant that runs the app
<!-- gb area=app pr=2980 -->

We gave the assistant you talk to a name of its own. Goodboy is the app, and **Fido** listens, answers and does what you ask in it. On Home, hold the talk key and say one of the answers to send it, with the same Undo.

### Improved

#### Context on one page, the one your agents read
<!-- gb area=sessions image=context pr=2980 -->

The goal, where the work stands, the decisions, the files and the open questions are on one page, and it shows what your agents get. Pick a role, such as Scout, and what it doesn't get turns pale.

#### Linked tasks on the Overview
<!-- gb area=sessions pr=2980 -->

The line under the title holds the linked task, and a plus to link another. Press the count to see them all, open one or unlink it with Undo. You can drag a task from there onto a branch.

#### Where a session stands, in your language
<!-- gb area=sessions pr=2980 -->

The Overview opens with one line that says what is done and what is missing, in the language you write in or the one you set for the workspace. The goal is right under it, and a press opens it.

#### One list of projects, with Pull on the row
<!-- gb area=settings screen=settings/workspace/projects pr=2980 -->

**Projects** in Workspace shows each project once. The ones behind come first in their group, with **Pull** on their row, and **Pull all** updates them together.

#### A workspace menu with only workspaces
<!-- gb area=app pr=2980 -->

Press the name of the workspace to change it. Each row says what waits there, such as a question for you, and a yellow dot on the name tells you when another workspace needs you.

### Fixed
- Fixed older decisions that didn't reach your agents, or the Lead, in a long session. <!-- gb area=agents pr=2980 -->
- Fixed late reminders of your other workspaces, which the pen didn't show. <!-- gb area=app pr=2980 -->
- Fixed an answer that was saved while its agent didn't start, and nothing said so. The session waits for you again, with **Send again**. <!-- gb area=agents pr=2980 -->
- Fixed the hour of a reminder changed by voice, which stayed as it was. <!-- gb area=app pr=2980 -->
- Fixed holding the talk key in the start box, which wrote nothing. <!-- gb area=app pr=2980 -->
- Fixed a branch page that said a rebase stopped after an edit of the commits changed nothing. <!-- gb area=review pr=2980 -->

## Goodboy v0.67.6

This release puts the settings in fewer pages and plain words, and opens the same menu on everything in the app.

### New

#### Stop all your agents with one button
<!-- gb area=agents pr=2979 -->

**Stop 3 agents** is in the top bar, in Search or run and in your voice. It also stops the agents that wait for your permission, and a Lead with its whole run. Nothing starts again by itself, and **Continue** brings them all back.

#### Make a choice the default
<!-- gb area=settings pr=2979 -->

When you change how much a Lead asks, or what agents may edit, the same menu can make it the default of your workspace. The button says what it sets, such as **Make Read only the default**, and Undo is next to it.

### Improved

#### Your rules in one place, and one text for instructions
<!-- gb area=settings image=rules pr=2979 -->

**Rules** in Workspace has six short sections. Instructions is one text now: the Lead, every agent of a run and new chats read it. Goodboy joins the two old texts for you.

If another window changes the text while you write, nothing is replaced and you choose which one stays.

#### Models on one page
<!-- gb area=providers image=models pr=2979 -->

The page says who works with what, which provider comes first, and which models do heavy, standard or light work. The menu of a model moves it or turns it off.

#### Settings of this Mac, a page for each thing
<!-- gb area=settings image=this-mac pr=2979 -->

**Voice and meetings** and **Updates and backup** have their own page. Search finds a setting by everyday words, and by the name it had before.

#### The same menu everywhere
<!-- gb area=app pr=2979 -->

The dots, a right click and the keyboard open the same list, with Stop and Delete last. Events, meetings, workflows and terminal tabs have one too. A session that is still open offers Archive before Delete.

#### Keys in the order you see
<!-- gb area=app pr=2979 -->

`⌃1` to `⌃8` open the places as the sidebar lists them, and Workspace has a key now. `⌘N` always starts a new session.

#### Copy settings and go back to the defaults
<!-- gb area=settings pr=2979 -->

You see the permissions that change before you press. All of it is saved, or none of it, and Undo stays after the box is closed. Going back to the defaults leaves your instructions unless you tick them.

### Fixed
- Fixed settings saved in one window that another window didn't show and could write over. <!-- gb area=settings pr=2979 -->
- Fixed new chats of a workspace, which didn't get your instructions. <!-- gb area=agents pr=2979 -->
- Fixed a saved command that was gone for good after you deleted it. It has Undo now. <!-- gb area=scripts pr=2979 -->
- Fixed a cleanup that could tick folders outside the workspace you picked. <!-- gb area=storage pr=2979 -->
- Fixed a run limit that read No limit when it was the default of $5. <!-- gb area=settings pr=2979 -->

## Goodboy v0.67.5

This release turns the first launch into one page that fills itself in, from the agent you use to your first task.

### New

#### Your code, found on this Mac
<!-- gb area=app pr=2978 -->

The first launch and **New workspace** list the repositories in your code folders, and the one you used last comes first. Goodboy reads only names and dates, never your files, and nothing leaves your Mac.

#### Permissions of a new workspace
<!-- gb area=settings pr=2978 -->

**New workspace** says what new sessions may do, and **Change** lets you pick another mode before you create it.

### Improved

#### The first launch on one page
<!-- gb area=app image=first-launch pr=2978 -->

Goodboy finds the agents you're signed in to and your code, then asks what should get done first. What it already knows is one line that you can change. If you have no task in mind, ask it to explain your project: it only reads.

If you stop halfway, the Board says where you were, and **Go on** takes you back.

#### Install and sign in to an agent
<!-- gb area=providers pr=2978 -->

You see the official command first, and it runs only when you press **Install**. After you sign in, the page shows your account, your plan and how much of the week is left. You don't need Node any more.

#### Allow a command
<!-- gb area=agents pr=2978 -->

You see the whole command, its folder and its branch before you can allow it. A long one shows its start and its end, and asks for **Show all** first. A change to a file shows the lines that change.

**Allow and continue** covers that one command and asks again for the next. Where only the whole tool can be allowed, the button says it lasts until the turn ends.

#### Merge after you say yes
<!-- gb area=review pr=2978 -->

When your goal asks for a merge and you never chose how merging works, Goodboy opens the pull request and asks you in the chat first. A yes counts for that commit: if a newer one comes, it asks again.

#### Import a backup
<!-- gb area=settings pr=2978 -->

The preview says what an import adds, and names what you changed here that it replaces. A folder that another workspace has stays there, and a workspace you didn't choose is never touched. A workspace you disconnected comes back with its folders.

### Fixed
- Fixed a backup that didn't bring your folders back. <!-- gb area=settings pr=2978 -->
- Fixed an import that could erase working rules and settings the backup didn't have. <!-- gb area=settings pr=2978 -->
- Fixed Sign in, which could install an agent again when a check got no answer. <!-- gb area=providers pr=2978 -->
- Fixed the sign in of Copilot, which closed before you were done in the browser. <!-- gb area=providers pr=2978 -->
- Fixed a pull request that could close another project's issue, and a Lead that could rename the wrong branch, when two projects had the same branch name. <!-- gb area=integrations pr=2978 -->
- Fixed long notes and reminders that were cut and couldn't be opened, and reminders whose date couldn't be changed. <!-- gb area=app pr=2978 -->

## Goodboy v0.67.4

This release makes the pull request page say what is left to do, and lets you comment, fix and commit right where you read the code.

### New

#### Commit and restore files from Changes
<!-- gb area=review pr=2974 -->

**Commit 1 file** opens your open files with a tick each and a message. Only what you tick is committed, and your hooks run. A file goes back to your base from its own menu. Both have an Undo.

#### The conversation of a pull request
<!-- gb area=review pr=2974 -->

Read what people wrote in full, answer them and write a comment without leaving Goodboy, on GitHub, GitLab and Bitbucket. You can also hand a comment to an agent.

### Improved

#### What is left before you merge
<!-- gb area=review image=pull-request pr=2974 -->

The line under the title says if the pull request can merge. A short list says what is left, the next step first, and each row has its button. After the merge, the page lists what to clean up: the folder and branch, the ticket and the session.

#### Comments and fixes on the line
<!-- gb area=review image=changes pr=2974 -->

Press a line number to comment, or let an agent fix it there and then. The fix comes back on that line, with Apply, Reply and Discard. A file you viewed comes back with only its new lines, and a big change shows the code that matters first.

#### One button to push
<!-- gb area=review pr=2974 -->

The button is always **Push**, also after a squash. Goodboy asks only when somebody else would lose a commit.

#### Nothing touches a folder where an agent works
<!-- gb area=review pr=2974 -->

While an agent works in a folder, Goodboy doesn't apply, commit, restore or undo anything there. The line names the agent and offers Stop.

### Fixed
- Fixed a folder delete that could lose commits that were on no branch. The folder stays and says why. <!-- gb area=storage pr=2974 -->
- Fixed a Lead that went on by itself after you stopped its session, switched workspace or quit. <!-- gb area=agents pr=2974 -->
- Fixed a Lead that didn't start in a second window. <!-- gb area=agents pr=2974 -->
- Fixed old folders that were never cleaned up because of the files a build tool leaves there. <!-- gb area=storage pr=2974 -->
- Fixed rows in Context that only said there was no explanation. <!-- gb area=sessions pr=2974 -->
- Fixed History in Context, which opened above its button. It opens below now. <!-- gb area=sessions pr=2974 -->
- Fixed the size of the shared context, which read as the size of a whole turn. <!-- gb area=sessions pr=2974 -->
- Fixed the date of the last summary, which was lost when you restarted Goodboy. <!-- gb area=sessions pr=2974 -->
- Fixed menu rows that delete or remove something and were not red. <!-- gb area=app pr=2974 -->
- Fixed cards that changed lane while the Board opened. <!-- gb area=sessions pr=2974 -->
- Fixed agent time, which kept counting after an agent stopped. <!-- gb area=sessions pr=2974 -->
- Fixed a spending limit typed as 1,000 that was saved as one dollar. <!-- gb area=providers pr=2974 -->
- Fixed reading the chat of an agent by voice, which always came back empty. In a long chat it now reads the latest part. <!-- gb area=app pr=2974 -->
- Fixed voice asking for a yes before it changed the theme, the glass or the zoom. <!-- gb area=app pr=2974 -->
- Fixed a reminder said with a date, such as 4 February, that was set for tomorrow. <!-- gb area=app pr=2974 -->

## Goodboy v0.67.3

This release makes connecting your tools a matter of three steps, and keeps more of your chats and of your spend history.

### New

#### Connect a tool in three steps
<!-- gb area=integrations image=accounts pr=2969 -->

Every tool now connects the same way. If this Mac already has the account, one button is enough. GitHub asks for no token, and for the others Goodboy opens the right page with the rights already filled in. When an agent needs a tool you have not connected, the chat says so, and the agent goes on by itself after you connect it.

Accounts is one list: a word says how each account stands, and one button repairs it.

#### Open what is on the page with your voice
<!-- gb area=app pr=2969 -->

With a page open in the browser, say "play the second video" or "open the link about pricing". Say "sign me out of GitHub in the browser" and Goodboy clears that one site, after your yes. A phrase about a page no longer starts a Lead in another session.

### Improved

#### A chat that follows you to another provider
<!-- gb area=agents pr=2969 -->

When an agent changes provider, or Goodboy restarts, the next message carries the conversation so far. A turn that is tried again also knows what was already done.

### Fixed
- Fixed the spend history, which was deleted after 35 days. <!-- gb area=providers pr=2968 -->
- Fixed the size of a change on a card when one of its folders could not be read. <!-- gb area=sessions pr=2969 -->
- Fixed a card that stayed in its old lane for a moment when you came back to the Board. <!-- gb area=sessions pr=2969 -->
- Fixed the last words of an agent that could be lost when you quit. <!-- gb area=sessions pr=2969 -->
- Fixed a chat stuck on an error after its provider lost the session: the message goes out again in a new one. <!-- gb area=agents pr=2969 -->

## Goodboy v0.67.2

This release brings back the colours that say how your work stands, and the trace of what was done in a session.

### Improved

#### State at a glance
<!-- gb area=app image=state-colours pr=2966 -->

A draft is gray, a pull request in review green, one in the merge queue amber, a merged one purple and a closed one red, everywhere in the app. Board cards show the size of the change, the checks and who is at work. The buttons for theme and glass are back in the top bar.

#### The trace of a session
<!-- gb area=sessions image=session-trace pr=2966 -->

Activity shows again each thing that was done: runs, commits, pushes, reviews and merges, when, by whom and with what result. Each branch says its state and how many lines it adds and removes.

### Fixed
- Fixed updates that failed with "403 Forbidden" on a shared network. <!-- gb area=app pr=2966 -->
- Fixed Merge when green, which merged at once on a branch with no required check. <!-- gb area=review pr=2966 -->
- Fixed questions and menus that opened under a browser page. <!-- gb area=app pr=2966 -->
- Fixed the Agents tab of a run: same width as the chat, and each row says who did what. <!-- gb area=agents pr=2966 -->
- Fixed the corners of calendar events and Home cards that covered each other. <!-- gb area=app pr=2966 -->
- Fixed a folder cleanup that could delete the only copy of a file Git ignores, such as a local settings file. <!-- gb area=storage pr=2954 -->
- Fixed agents that kept working after you deleted their session. <!-- gb area=sessions pr=2955 -->
- Fixed old open sessions that lost their chat, and lines lost while the database was busy. <!-- gb area=sessions pr=2958,2961 -->
- Fixed numbers inside an error that read as signed out or as a limit reached. <!-- gb area=providers pr=2956 -->

## Goodboy v0.67.1

This release makes Goodboy calmer: questions wait in the chat where they came up, and the Board and the session page say one thing once.

### New

#### Ask Goodboy six more things
<!-- gb area=app pr=2957 -->

Ask what a pull request says, which workflows you have, how much of your limit is left or how much disk space Goodboy uses. Say "create the pull request as a draft", or give a project a new description. When you hold the key and your goal is clear, the Lead starts at once. Merge, push and delete still ask.

### Improved

#### Answer in the chat of a run
<!-- gb area=agents image=run-chat pr=2957 -->

A plan, a question, a permission or a push is now a card in the chat, at the point where it came up. For most of them a number and Enter are enough; a push wants a click. When it is out of view, one line above the message box says what waits and takes you there. Each agent is two lines: who works, and what is new.

#### A calmer look
<!-- gb area=app image=board pr=2957 -->

Buttons and rows are plain, and one light mark says where you are. The Board has four lanes with titles you can read in full. The session page has one block for what needs you, and plain rows for the rest. Theme and glass are in Settings, under Look and alerts.

### Fixed
- Fixed an answer in Italian that was read by the English voice. <!-- gb area=app pr=2957 -->
- Fixed a spoken question that blocked every other command until you picked an answer: say "none of these". <!-- gb area=app pr=2957 -->
- Fixed a branch that kept saying it could not be read after a late answer from GitHub. <!-- gb area=review pr=2957 -->
- Fixed a run that said Running while it waited for you. <!-- gb area=agents pr=2957 -->
- Fixed a menu opened from the keyboard, where the arrows moved the row behind it. <!-- gb area=app pr=2957 -->
- Fixed old worktrees that Storage offered to remove twice. <!-- gb area=storage pr=2957 -->

## Goodboy v0.67.0

This release adds Mail: a page that shows the mail that needs you, apart from the rest, with the next step ready.

This version updates your data in one direction. To go back to 0.66, restore the backup Goodboy made before updating.

### New

#### Mail
<!-- gb area=app image=mail pr=2948 -->

You can now read your mailbox in Goodboy. Press ⌘K, type Mail and connect Gmail or iCloud with an app password. For you holds what waits for you, Good to know the facts of the day, and Put away newsletters and notices, in groups you can hide.

We wanted your mail to say what to do, not how much there is. Goodboy never sends, moves or deletes a mail.

#### The next step of a mail
<!-- gb area=app pr=2948 -->

Each mail offers the one job it calls for. Goodboy drafts a reply you edit and saves it in your drafts, reviews a GitHub pull request, checks your code before you answer, or adds a bill to Your list with a reminder.

#### Check sender
<!-- gb area=app pr=2948 -->

Press Check sender and Goodboy says who signed a mail, how old the domain is and where its links go. A mail that imitates someone you write to stays closed, and so does a mail with a code until you press Show text.

## Goodboy v0.66.12

This release makes the app keep its word: Read only holds, Quit asks first, and a comment or a tick in a diff is never lost or wrong.

### New

#### Quit asks when agents are at work
<!-- gb area=agents pr=2947 -->

Press ⌘Q while agents work and Goodboy says how many. Stop them and quit, or cancel. What they wrote is kept, and **Continue** picks them up when you are back. With no agent at work it closes at once. Quit from the Dock does not ask.

#### Ask a reviewer to look again
<!-- gb area=review pr=2947 -->

After you fix what a reviewer asked for, press **Ask again** at the top of the pull request or beside that person's name. A failed GitHub check has **Run again** on its row. Both work on GitHub.

#### Change where a pull request goes
<!-- gb area=review pr=2947 -->

The words "into main" under the title are a button on your own pull request. Pick another branch, and **Undo** takes it back. This works on GitHub and GitLab.

### Improved

#### Read only holds at every level
<!-- gb area=agents pr=2947 -->

Pick Read only for new sessions and no run writes files or runs commands, whatever its level. Each provider now has to hold it: one that can't does not start, and the next in your order takes over. One exception stays: a command you always allow in Claude's own settings. If you never picked a mode, nothing changes.

#### Accounts tell the truth
<!-- gb area=integrations pr=2947 -->

A key that ended shows **Key refused** in red and its page takes a new one. With no network the last answer stays. A new key that fails says why, and each form asks for the rights Goodboy needs.

### Fixed
- Fixed files that stayed marked as viewed after they changed, so old marks go away once. <!-- gb area=review pr=2947 -->
- Fixed the text of a comment that was lost when it could not be saved. <!-- gb area=review pr=2947 -->
- Fixed find in a diff, which skipped files further down the page. <!-- gb area=review pr=2947 -->
- Fixed a delete question that did not say a whole run stops and its chat goes. <!-- gb area=agents pr=2947 -->
- Fixed the first agent in setup, which was always Claude when it was ready. <!-- gb area=providers pr=2947 -->
- Fixed a reminder moved to the next morning on a Friday, which rang on Saturday. <!-- gb area=app pr=2947 -->
- Fixed settings that had no effect in a new run: they are gone from the page. <!-- gb area=settings pr=2947 -->
- Fixed a session page that did not show the next thing to do after you answered the last question. <!-- gb area=sessions pr=2947 -->
- Fixed release notes in the app that showed asterisks around the name of a button. <!-- gb area=app pr=2947 -->

## Goodboy v0.66.11

This release makes talking to Goodboy clearer: it shows each step, opens sites by their name, and goes on when a provider is out.

### New

#### See what Goodboy does, step by step
<!-- gb area=app pr=2946 -->

Ask for more than one thing and you get one short list: done, working, waiting. A question opens at its own step, with **Merge** and **Cancel** and their keys. When you talk, one small word shows what to say, in your language. When all is done the list folds to one line, with **Undo** when every step can be undone.

#### Open a site by its name
<!-- gb area=app pr=2946 -->

Say "open YouTube in the browser" or "collegati a Linear" and the site opens in Goodboy, also with no session open. If Goodboy does not know the name, it asks for the address.

### Improved

#### The next provider answers when one is out
<!-- gb area=app pr=2946 -->

If a provider is at its limit or signed out, the next one in your order answers, and one line says so: "Codex is at its limit until 16:00. Claude answered." This works for voice, titles, summaries and other small jobs, also when you picked the model yourself.

#### Italian with English words
<!-- gb area=app pr=2946 -->

Goodboy hears more English words inside an Italian phrase. A session name that came out a little wrong still finds its session, and "sì, vai" is a yes.

### Fixed
- Fixed a failed answer that showed a line of the log and hid the true reason. <!-- gb area=app pr=2946 -->
- Fixed small jobs on Codex that waited for your connectors at each start. <!-- gb area=app pr=2946 -->
- Fixed a Codex answer that was lost after a short break in the network. <!-- gb area=app pr=2946 -->
- Fixed a short spoken command that left nothing on the card. <!-- gb area=app pr=2946 -->

## Goodboy v0.66.10

This release finishes a sign in that opens a second window, keeps files and folders that could go missing, and asks before a project runs programs of its own.

### New

#### Sign in with Google, GitHub or Apple in the browser
<!-- gb area=app pr=2937 -->

A site that signs you in through a second window now works. The window opens as a tab beside the site, closes by itself when you are done, and brings you back signed in. If Google asks for a passkey that lives in another app, press **Skip passkey**, use your password, then add a passkey on this Mac for next time. This works on a Mac.

#### A project's own plugins and hooks wait for your yes
<!-- gb area=app pr=2937 -->

Some projects carry plugins or hooks that an agent runs by itself. Goodboy now finds them for OpenCode, Copilot and Gemini too, and in a copied folder whose Git settings start a program. It asks once if you trust the project, and nothing runs before your yes.

### Improved

#### A sign in that waits for you says so
<!-- gb area=app pr=2937 -->

When the Scout stops at a sign in page, its session shows that it needs you, with the same dot and count as a question. Before, it read as running.

#### Spending limits do what they say
<!-- gb area=app pr=2937 -->

An open alert now shows, a session set to pause at its limit pauses, and a provider past its monthly limit is skipped.

### Fixed
- Fixed pictures and files of sent messages that were removed from the project folder. <!-- gb area=app pr=2937 -->
- Fixed a restore that could remove a folder with the same name as the file. <!-- gb area=app pr=2937 -->
- Fixed an app that opened empty when the disk was full during a database restore. <!-- gb area=app pr=2937 -->
- Fixed answers that stayed silent because Siri or a screen recorder had the microphone. <!-- gb area=app pr=2937 -->
- Fixed a button that built the old plan after you had asked for a change. <!-- gb area=app pr=2937 -->
- Fixed a yes to one command that could cover more than that command. <!-- gb area=app pr=2937 -->
- Fixed a saved sign in that a backup could move to another address, and an import that added a workspace instead of merging. <!-- gb area=app pr=2937 -->
- Fixed a Slack reply, a branch delete and a message with a file that failed without a word. <!-- gb area=app pr=2937 -->
- Fixed one broken calendar link that hid the other calendars. <!-- gb area=app pr=2937 -->

## Goodboy v0.66.9

This release lets you hold one key, say what you need and keep working, while a small card shows the work and a voice reads the answer.

### New

#### Hold fn and talk
<!-- gb area=app pr=2932 -->

On a Mac, hold **fn** in Goodboy, say what you want and let go. **⌃ Space** does the same on a keyboard with no fn, and a tap of it turns listening on or off. **⌥ Space** is free again for your other apps. If you had set your own key, it stays. macOS asks for no new permission.

#### A small card, and your page stays as it was
<!-- gb area=app pr=2932 -->

Talking no longer opens the chat. A card at the bottom right shows your words, then a blue dot with the logo and the name of the model at work, then the answer or the question. You can confirm or cancel right there. Open the chat only when you want the whole conversation.

#### Answers read aloud
<!-- gb area=app pr=2932 -->

Turn on **Reply voice** in Settings, under Voice, and Goodboy reads the answer to what you said. It speaks Italian, English, Spanish and German. The voice runs on your Mac and needs Apple silicon. It stays silent while you are in a call, and Esc stops it.

### Improved

#### The usual model picker, in the Goodboy box
<!-- gb area=app pr=2932 -->

The box now has the picker you know from every other chat, with the provider logo and the effort. Auto says which model it uses, such as Sonnet 5.6 at medium effort.

### Fixed
- Fixed a word said before a question showed, which could confirm it or pick an answer. <!-- gb area=app pr=2932 -->
- Fixed a microphone that could stay open when the window hung while you held the key. <!-- gb area=app pr=2932 -->

## Goodboy v0.66.8

This release lets you ask for work on a site in one sentence, and an agent does it in a tab beside the chat.

### New

#### Ask for it, and an agent works in the browser
<!-- gb area=app pr=2931 -->

Tell the Lead what you need on a site, such as "add a chart of last week's visits". A card shows the site and one button, **Open** and its name. One click opens the site beside the chat and starts a Scout there. If the site wants you to sign in, the Scout waits and starts by itself once you are in. This works on a Mac.

#### You always know whose turn it is
<!-- gb area=app pr=2931 -->

A line above the page says "Scout 2 is working", with the last thing it did, or "Your turn" when it needs you. **Take back** ends its work in that tab at once. The Scout only works while you can see the tab, and it still asks before a press that sends, buys or deletes.

### Improved

#### No more setup before an agent can click
<!-- gb area=app pr=2931 -->

You no longer lend a tab from a menu and then allow clicks in a second step. The card does both, for that one site only. When the site moves to another address, you see both names and choose if the Scout may go on there.

### Fixed
- Fixed a lend that ended each time the page went to another site to sign in: the work goes on when it comes back. <!-- gb area=app pr=2931 -->
- Fixed some buttons that an agent could press in a lent tab without asking you first. <!-- gb area=app pr=2931 -->

## Goodboy v0.66.7

This release makes every page easy to leave and easy to read, and always tells you which model really did the work.

### New

#### Copy your setup files into a branch
<!-- gb area=app pr=2930 -->

A new branch gets files like `.env` when it is made, but a branch you already had did not. Open the branch menu and press **Copy setup files**. Files that are already there stay as they are, and you read which ones were copied.

### Improved

#### One way back, and a head you can read
<!-- gb area=app pr=2930 -->

Every page inside a session has one back button above its title that says where it goes: "Back to Lead" from an agent, "Back to Overview" from a Lead. The title stays on one line, with the state and the model under it. What a run has spent moved into the message box, next to the one Stop, and a run close to its limit shows **Raise** right there.

#### A lighter start
<!-- gb area=app pr=2930 -->

The app loads less before the first page shows, so it opens sooner.

### Fixed
- Fixed a run that named one provider in the list and another on its page. <!-- gb area=app pr=2930 -->
- Fixed work sent to a provider that is signed out, and kept from one that is signed in again. <!-- gb area=app pr=2930 -->
- Fixed a branch page that left out some of the Leads that worked on it. <!-- gb area=app pr=2930 -->
- Fixed the first lines of a chat hidden under the head after an agent reported back. <!-- gb area=app pr=2930 -->
- Fixed the force push question squeezed into a narrow box. <!-- gb area=app pr=2930 -->
- Fixed the folder of a terminal crowding its head: it is now in the foot, next to Run. <!-- gb area=app pr=2930 -->
- Fixed the steps of a plan out of order and stretching the head: they are now on one line. <!-- gb area=app pr=2930 -->
- Fixed **Raise** leaving a run paused after you raised its limit. <!-- gb area=app pr=2930 -->
- Fixed **Esc** closing a whole page when the back button named another one. <!-- gb area=app pr=2930 -->

## Goodboy v0.66.6

This release lets an agent click and type in a browser tab you lend, and asks you before anything is sent.

### New

#### Agents that work in the apps you use
<!-- gb area=app pr=2929 -->

Sign in to a site in the browser, lend the tab to the Lead and press **Let it click and type**. The Lead can then open pages, search, filter and fill in forms there while the tab is open beside the chat. A new lend is still read only until you press it, and **Take back** ends it at once. This works on a Mac.

#### You press yes before it counts
<!-- gb area=app pr=2929 -->

Before a button that sends, saves, buys or deletes, the tab stops and asks: Let the Lead press "Send invoice"? You see the fields it filled in, and nothing goes out until you press **Let it press**. The question also waits for you in Needs you and in the session. Passwords, card numbers and one time codes stay yours: the Lead can't type them.

### Fixed
- Fixed a passkey prompt that sent you to a page your browser could not open. <!-- gb area=app pr=2929 -->
- Fixed web pages covering the edge of the browser pane. <!-- gb area=app pr=2929 -->

## Goodboy v0.66.5

This release makes the assistant hold a conversation, use your terminal and explain how Goodboy works.

### New

#### A conversation that goes on
<!-- gb area=app pr=2928 -->

The assistant now remembers what you said, what it did and what it answered until you start a new topic. Before, it forgot after 30 minutes. Say "open the terminal", then "update it", or answer its question with "the second one". **New topic** in the head of the chat starts clean, and so does saying "new topic".

#### Your terminal and your projects, by voice
<!-- gb area=app pr=2928 -->

Say "press y" and the key goes to the program that waits on screen. Ask what a terminal shows, or have a command run there after you read it and say yes. "Update all my projects" brings main up to date and tells you how each one went. Goodboy never types into a password prompt.

#### Ask how Goodboy works
<!-- gb area=app pr=2928 -->

Ask "how do workflows work?" or "where do I find the shortcuts?" and you get a short answer from the guide, with its page one click away. "What should I do now" gives you one next step.

### Improved

#### Your words, heard and shown better
<!-- gb area=app pr=2928 -->

Your words now show as plain text while you speak, in place of the moving characters. A doubtful phrase is listened to twice, which takes about half a second more. When speech still gets a word wrong, the chat shows the sentence you meant, and you can hover it to read what was heard.

### Fixed
- Fixed Italian phrases written as English ones when you switch between the two languages. <!-- gb area=app pr=2928 -->
- Fixed words that showed up from noise when nobody was speaking. <!-- gb area=app pr=2928 -->
- Fixed an answer landing in the wrong conversation when you changed workspace before it arrived. <!-- gb area=app pr=2928 -->
- Fixed one window losing what you had said in another window of the same workspace. <!-- gb area=app pr=2928 -->
- Fixed the empty workflow list naming a button that does not exist. <!-- gb area=app pr=2928 -->

## Goodboy v0.66.4

This release lets you sign in to sites in the browser with a touch, and take a line out of a transcript.

### New

#### Sign in with a touch
<!-- gb area=app pr=2926 -->

Sites in the browser can now make a passkey, so Touch ID signs you in the next time. The Mac asks for your finger on every use and names the site. The key stays on this Mac, and an agent can't use it. A passkey from another browser or your phone doesn't work here: sign in once another way, then add one in Goodboy.

### Improved

#### Remove a line from a transcript
<!-- gb area=app pr=2926 -->

A saved transcript now lets you take an off topic line out. Point at the line and press **Remove line**, or right click it, and **Undo** puts it back in its place. The mic button on the call pill is gone, because it could drop your words while you were still talking in the call.

### Fixed
- Fixed the Changes tab keeping the old text of an edited file whose name has a quote, a backslash or a tab. <!-- gb area=review pr=2926 -->
- Fixed the diff of a merged or closed pull request still offering Apply, Discard, Reply and Retry under a comment. <!-- gb area=review pr=2926 -->

## Goodboy v0.66.3

This release shows what a fix did right under your comment, and keeps the diff in step with your files.

### Improved

#### What a fix did, right under your comment
<!-- gb area=review pr=2925 -->

A comment in **Changes** now shows its result in place: the answer, the whole change and **Apply**. **Reply** sends the same agent back with your words. An applied comment stays as one line you can open again.

#### Mute yourself from the call pill
<!-- gb area=app pr=2925 -->

The small pill over your calls has a mic button. Press it to keep your voice out of the transcript, without opening Goodboy. The call goes on being transcribed.

### Fixed
- Fixed sites in the browser using the microphone without asking you first. <!-- gb area=app pr=2925 -->
- Fixed the Changes tab keeping the old diff after you applied a fix, until you left the page and came back. <!-- gb area=review pr=2925 -->
- Fixed a note disappearing from the diff when its line was gone. <!-- gb area=review pr=2925 -->
- Fixed "start a session for ACME-12" asking for a project it didn't need, with a Retry that could never work. <!-- gb area=sessions pr=2925 -->

## Goodboy v0.66.2

This release makes talking to Goodboy a conversation in one chat, and turns the window of your calls into a small pill you can move and close.

### New

#### A microphone in the top bar
<!-- gb area=app pr=2923 -->

Click the microphone next to **Search or run**, or tap ⌥Space, and talk. Your words appear in the chat as you say them, each phrase starts when you pause, and you can go on talking while Goodboy works. Holding ⌥Space still works as before.

Click again or press Esc to turn it off. It also turns off when you close the chat, when a meeting starts being recorded and after a quiet minute, and it pauses while another app is in front. While it listens, a step that merges, pushes, sends or deletes needs its own word, such as "merge", or Enter.

The sound stays on your Mac. While it listens, every phrase it hears goes as text to the AI provider you chose, and the chat tells you so the first time.

### Improved

#### One chat with Goodboy
<!-- gb area=app pr=2923 -->

The conversation now lives in one place, the Goodboy chat in the dock, with the newest message always in view. You can widen it to read at full width, and **Voice** in Search or run opens it that way. The separate Voice page and its list of earlier phrases are gone. Your old phrases are still in the chat of their workspace.

Messages are plainer: your words on the right, the answer on the left, and rows you can click to open a session, a task or a pull request. The language, source and workspace tags are gone. The chat also says when the speech model is ready, and a failed download has a button to try again.

#### A small pill for your calls
<!-- gb area=app pr=2924 -->

While a call is transcribed, Goodboy shows a pill with the time, pause and stop over your other apps. Drag it from anywhere, or close it and the transcript goes on. A click beside its buttons no longer brings Goodboy to the front. It grows into a one line card only when you have something to decide.

**Transcribe call** starts with one click, and it is there from the last minute before a meeting even when Goodboy can't hear the call. The first time, Goodboy shows a message to send to the others. After that, the message is one click away for a minute once the call is heard.

### Fixed

- Fixed cards under Next that sometimes showed no sign of work after a click. <!-- gb area=app pr=2923 -->
- Fixed keyboard clicks and music being written down as words. <!-- gb area=app pr=2923 -->
- Fixed the reason of a failed step being cut off in the chat. <!-- gb area=app pr=2923 -->
- Fixed calls in Dia and Safari that Goodboy never noticed. <!-- gb area=app pr=2924 -->
- Fixed meeting reports that failed with the suggested model. <!-- gb area=app pr=2924 -->

## Goodboy v0.66.1

This release shows you that an action is running from the moment you click, and starts a rebase right where you press it.

### Improved

#### Feedback on every click
<!-- gb area=app pr=2922 -->

A button that starts longer work now shows a thin moving ring on its edge from the click until the work ends, with a word for what it does and the seconds after the third one. Menu rows, switches, pickers and the cards under Next do the same, and the mark is still there when you leave a page and come back.

Before, many of them only turned grey, so you couldn't tell work from a dead button.

#### Rebase from the card
<!-- gb area=review pr=2922 -->

**Rebase** under Next now starts the rebase on the spot when the branch has no uncommitted files. The card, the branch page and the sidebar say the same thing while it runs, such as "Replaying 3 of 7", with the seconds. To use a different base, pick **Rebase on another branch…** in the ⋯ menu of the branch.

#### Setup of a new worktree
<!-- gb area=sessions pr=2922 -->

The setup command of a new worktree now shows how long it has been running and has a Stop button.

### Fixed

- Fixed Next suggesting a rebase for a branch with no commits of its own. <!-- gb area=review pr=2922 -->
- Fixed the runs of a Lead showing a wrong branch, or only one when the Lead worked on several. A branch whose worktree is gone keeps its name. <!-- gb area=agents pr=2922 -->
- Fixed the cleanup offering to remove a folder where a Lead still had work going. <!-- gb area=app pr=2922 -->
- Fixed a rebase that stopped without a word when the branch changed while it was being prepared. <!-- gb area=review pr=2922 -->

## Goodboy v0.66.0

This release turns voice into a chat with Goodboy that can look things up, do several steps and tell you when something happens.

This version updates your data in one direction. To go back to 0.65, restore the backup Goodboy made before updating.

### New

#### A chat with Goodboy
<!-- gb area=app pr=2920 -->

You can now open Goodboy in the dock with ⌘J and type or say what you want. It can look at a session, a pull request and its checks, your tasks, your calendar and your settings, then act or answer. Every change shows as a step with Undo, and pushing, merging, sending and deleting still wait for your yes.

Voice is still experimental, and its page says so.

#### Dictation
<!-- gb area=app pr=2920 -->

You can now put the cursor in a message or answer box, hold ⌥ Space and speak: Goodboy writes your words there. It sends nothing, so you read the text and press Enter yourself. The sound never leaves your Mac.

#### Tell me when it happens
<!-- gb area=app pr=2920 -->

You can now say "tell me when the checks on 318 pass" or "when 318 is approved, ask me to merge it". Goodboy watches checks, approvals, merges, agents and sessions for up to 24 hours, and lists what it is waiting for.

#### More things to say
<!-- gb area=app pr=2920 -->

You can now say a setting to change, a reminder with a time, a project to filter the board by, a file diff to open or a command to run in the terminal. A terminal command always shows its exact text and folder and asks first.

### Improved

#### The Voice page
<!-- gb area=app pr=2920 -->

Voice control is now called Voice, and its page shows the same conversation as the chat. You can search what you said earlier, filter it by language and clear the conversation. The speech language moved to Settings, under Voice.

#### Phrases in Italian and English
<!-- gb area=app pr=2920 -->

Goodboy now follows a phrase that mixes Italian and English, and writes the names of your projects and branches the way you do. While you speak it shows only the words it is sure of.

### Fixed

- Fixed a phrase that could wait forever when a provider gave no answer: Goodboy now moves to the next one in your order after 25 seconds. <!-- gb area=app pr=2920 -->

## Goodboy v0.65.0

This release shows you the layout before you drop a pane, gives every session one honest state, and lets the Lead force push safely.

### New

#### Live layout while you drag
<!-- gb area=app pr=2918 -->

You can now see the final layout while you drag a tool, a session or a pane: everything on screen takes its final size before you drop. Terminal, Browser, Monitoring and Ask live in one dock for the whole window, so changing session moves nothing.

We wanted you to understand where a pane goes by looking at it, not by trying.

#### Pinned sessions you can order
<!-- gb area=sessions pr=2918 -->

You can now drag a session onto Pinned in the sidebar, or drag a pinned one to a new place. Shift+Return and the arrow keys do the same, and ⌘Z puts it back.

#### Right click on every row
<!-- gb area=app pr=2918 -->

You can now right click sessions in the sidebar, agents, tabs, projects, events and every other row to get the same menu as its ⋯ button.

#### Rebase conflicts for the Lead
<!-- gb area=review pr=2918 -->

You can now hand a rebase conflict to the Lead of the session with Send to Lead, and add a hint. Without a Lead, Start new Lead starts one on that conflict.

#### New models
<!-- gb area=providers pr=2918 -->

You can now pick Claude Opus 5.6 and Sonnet 5.6, Gemini Helium and new free models on OpenCode. A model your provider's own tool lists shows up in the picker after Test connection.

### Improved

#### Session and agent states
<!-- gb area=sessions pr=2918 -->

Every screen now says the same thing about a run: Running, Needs you, Stopped or Done. A second Goodboy window follows along without a reload, and a Lead waiting for its agents counts as running.

#### Force push from the Lead
<!-- gb area=agents pr=2918 -->

The Lead now force pushes a rebased branch by itself when your files stayed the same, and asks when they changed. Each branch shows whether it was pushed or why not, and Undo force push restores it. Goodboy never force pushes your default or base branch.

#### Lead after a merge
<!-- gb area=agents pr=2918 -->

When every branch of a Lead is merged or closed, your next message waits while you choose: start a new Lead with the notes carried over, or continue there.

#### Session page while it loads
<!-- gb area=sessions pr=2918 -->

A session now opens once its facts are read, so its actions no longer change under your pointer. Not now keeps a suggestion away until the situation changes.

#### Project descriptions
<!-- gb area=app pr=2918 -->

You can now read a long project description in full on the Workspace page, and click a project to edit it.

### Fixed

- Fixed sessions showing as idle while an agent was working, and as running after everything had ended. <!-- gb area=sessions pr=2918 -->
- Fixed agents staying open after a restart or after a later try had replaced them. <!-- gb area=agents pr=2918 -->
- Fixed the Lead asking for permissions it already had when it pushed or rebased a branch. <!-- gb area=agents pr=2918 -->
- Fixed small requests getting a review and extra agents they did not need. <!-- gb area=agents pr=2918 -->
- Fixed Push and Rebase disappearing when your code host could not be reached. <!-- gb area=review pr=2918 -->
- Fixed an agent whose folder was deleted failing with no reason and no way to reopen it. <!-- gb area=agents pr=2918 -->
- Fixed a dropped folder losing commits that were not pushed anywhere. <!-- gb area=storage pr=2918 -->

## Goodboy v0.64.2

This release makes the Lead follow your provider order and keeps its recovery from failed agents out of your chat.

### Fixed

- Fixed the Lead skipping the first provider in your order while it had room, and trying a model your account cannot use several times in a row. <!-- gb area=agents pr=2912 -->
- Fixed the Lead's retries and model changes crowding the chat, and Retry still showing on an agent the Lead had already replaced or was handling. <!-- gb area=agents pr=2911 -->
- Fixed the Lead failing to open an image you attached to a message. <!-- gb area=agents pr=2911 -->
- Fixed a session staying in Needs you because of review comments on a pull request that was already merged or closed. <!-- gb area=sessions pr=2910 -->

## Goodboy v0.64.1

This release lets you lend a browser tab to the Lead, so its helpers can read the page you are looking at.

### New

#### Lend a tab to the Lead
<!-- gb area=app pr=2909 -->

You can now lend a browser tab to the Lead from the page menu. While the tab stays on the same site, the Lead's Scout and Reviewer can read its text and its console, with secrets masked, and a line under the address says who read it and when. The lend ends when the tab leaves the site, when you take it back or when you close the tab.

We wanted the Lead to see what you see when a bug only shows up in the browser, without handing it the whole browser.

### Fixed

- Fixed secret values inside escaped or nested JSON showing through when Goodboy masks secrets. <!-- gb area=app pr=2909 -->

## Goodboy v0.64.0

This release adds the Workspace page, one place for your projects, workflows, models and rules, and makes Settings about this Mac only.

This version updates your data in one direction. To go back to 0.63, restore the backup Goodboy made before updating.

### New

#### Workspace page
<!-- gb area=app image=workspace-page pr=2896,2899,2898,2904 -->

You can now open the Workspace page from Places or from the gear in the name menu. It opens on Overview, with a card each for projects, providers and spend, open pull requests, rules, accounts, who works here and this month, and every card links to where you change it. Projects, Workflows, Rules and Models are tabs of the same page.

We wanted everything that belongs to a workspace in one place instead of spread over Settings and several pages.

#### Rules tab
<!-- gb area=settings pr=2898 -->

You can now set how much your agents may do from one Rules tab. It groups the level, pull requests and merging, the spend for each new run, how agents answer you, repository agent config and secrets in saved scripts, with a short sentence above each section. Searching the old names still finds each row.

#### Workspace details
<!-- gb area=app pr=2897 -->

You can now describe a workspace with a line on what it is and who it is for: a client, a team or just you. Both show under the workspace name on Overview, and you edit them at the top of Projects.

### Improved

#### Workflows in the workspace page
<!-- gb area=workflows pr=2901 -->

Workflows now sit between Projects and Rules on the Workspace page, with Saved steps one click away. An open workflow shows its place in the crumbs, and Esc goes up one step. Run defaults moved to Rules.

#### Settings for this Mac
<!-- gb area=settings pr=2902 -->

Settings now holds only what belongs to this Mac. Everything about the workspace moved to the Workspace page, and searching for an old setting takes you to its new place.

#### One level for the workspace
<!-- gb area=agents pr=2905 -->

The workspace now has a single level. Where Settings and the Lead held two different levels, the Lead's level is kept, and picking a level changes it in one step.

#### Defaults for new sessions and spend per provider
<!-- gb area=settings pr=2905 -->

You can now pick the permissions every new session starts with, and set a monthly limit for each provider, both under Rules. The limit you set shows the same on Overview and in Impact.

#### Mistral in Model APIs
<!-- gb area=providers pr=2903 -->

You can add Mistral with an API key from the Model APIs tiles.

## Goodboy v0.63.1

This release reworks the browser's tabs: they sit in the pane's head with their names, and every tab of the workspace is one click away.

### Improved

#### Tabs in the browser head
<!-- gb area=app pr=2894 -->

Browser tabs now sit in the pane's head with their icon, title and a close button, so you can close a tab without opening it first. Tabs that don't fit wait behind a count.

#### Every tab of the workspace
<!-- gb area=app pr=2894 -->

You can now list every tab of the workspace, grouped by session, and open a tab of another session right where you are, without leaving your session.

### Fixed

- Fixed browser tabs shrinking to a single letter in a narrow pane. <!-- gb area=app pr=2894 -->
- Fixed asleep and closed tabs giving no hint that they reload. <!-- gb area=app pr=2894 -->
- Fixed the line after clearing browser data staying on screen with no way to dismiss it. <!-- gb area=app pr=2894 -->

## Goodboy v0.63.0

This release makes the Lead reliable on long runs: it names the area of each agent, Goodboy prepares it, and every ask gets an answer.

### Improved

#### Areas for the Lead
<!-- gb area=agents pr=2893 -->

The Lead now names the project each agent works in. Goodboy mounts it on its own branch and installs its dependencies before the first agent starts, so agents no longer add projects, fork, or work in a folder that isn't ready. The Lead can also rename an area's branch or drop an area it no longer needs.

#### One level, one rule
<!-- gb area=agents pr=2893 -->

The level you pick now decides one thing: whether Goodboy asks you first. At level 4 and 5 plans start without your approval, and every job keeps its own limits at every level.

#### Answers for every agent
<!-- gb area=agents pr=2893 -->

When an agent asks for something, it gets an answer: its job allows it, or one card asks you. A reviewer answers each of your questions with what it checked, or says it didn't check it.

#### A Lead that remembers
<!-- gb area=agents pr=2893 -->

A Lead you come back to picks up where it left off: it sees the work already done, doesn't start it twice, can drop a step you no longer want, and answers in your language.

#### Facts, not guesses
<!-- gb area=agents pr=2893 -->

The Lead's lines say only what Goodboy saw happen. Worktree ids, home folders and internal ids stay out of the chat.

### Fixed

- Fixed the branch page header jumping down when a rebase stops or fails: the banner now sits under the tabs. <!-- gb area=app pr=2893 -->
- Fixed a rebase failing when the base branch exists only on origin. <!-- gb area=app pr=2893 -->
- Fixed the browser pane's bottom corners not being rounded. <!-- gb area=app pr=2893 -->
- Fixed Stop not stopping an agent that runs from inside an app bundle. <!-- gb area=agents pr=2893 -->
- Fixed a signed-out provider being retried on every delegation. <!-- gb area=agents pr=2893 -->
- Fixed the Lead asking which artifact you meant when your words named none. <!-- gb area=agents pr=2893 -->
- Fixed a new area's setup holding every other mount of the same repository. <!-- gb area=agents pr=2893 -->

## Goodboy v0.62.2

This release stops the Lead from getting stuck on refusals: Goodboy fixes small mistakes itself and asks you when something really can't start.

### Improved

#### A Lead that keeps its agents moving
<!-- gb area=agents pr=2890 -->

When the Lead asks for an agent in a slightly wrong way, Goodboy now corrects the request and starts the agent. A better fitting role is a hint, not a stop, and one wrong agent in a group no longer holds back the others. If two tries in a row still can't start, the Lead stops and shows you why, with a button to try again.

## Goodboy v0.62.1

This release lets the Lead run the model you name and close a pull request it replaced, and keeps broken markers out of the chat.

### Fixed

- Fixed a model you name for an agent being refused when its provider is set as a backup. <!-- gb area=agents pr=2889 -->
- Fixed the Lead not recognizing a model written the way its own model list shows it. <!-- gb area=agents pr=2889 -->
- Fixed the Lead having no way to close a pull request it replaced: a git agent now closes it and keeps the branch. <!-- gb area=agents pr=2889 -->
- Fixed bits of agent markers showing in the chat text. <!-- gb area=agents pr=2889 -->

## Goodboy v0.62.0

This release lets the Terminal open up to three panels and lets tools sit between sessions, with one way to move panels by keyboard.

### New

#### Terminal panels
<!-- gb area=app pr=2877 -->

Drag a shell tab out of the Terminal to open it in a panel of its own, next to another shell or under the page. You can have up to three Terminal panels, and dragging a shell back onto a panel's tabs joins them again.

#### Tools between sessions
<!-- gb area=app pr=2880 -->

Drop the Terminal or the Browser between two sessions, at the left edge of the stage, or under a single session. The tool takes a place on the stage like a session, and the sessions make room for it.

### Improved

#### Moving panels with the keyboard
<!-- gb area=app pr=2881 -->

Sessions on the stage and panels in the dock now move the same way. Lift one with Enter or Space, walk the places with the arrows, and drop with Enter. Command Z undoes every drop, by mouse or keyboard.

### Fixed

- Fixed a shell tab losing its name in a narrow Terminal panel. <!-- gb area=app pr=2886 -->

## Goodboy v0.61.0

This release adds voice control: say or type what you want done in Goodboy, check the steps, and undo them.

### New

#### Voice control
<!-- gb area=app pr=2827 -->

Hold Option and Space on any page, say what you want, and let go. Goodboy shows your words, then the steps it runs, with Undo. Short phrases run at once; longer ones go to a model of your first provider, which never gets the sound or your code. Pushing, merging, sending and deleting always wait for you. Voice works in Italian and English, and the sound never leaves your Mac.

#### The Voice page
<!-- gb area=app pr=2827 -->

The Voice page lists phrases to try, every command the voice can run, and what you said earlier, each with Undo or Retry. You can type a phrase there or in Search or run instead of speaking. A later phrase can say "it" or "that PR", and New topic starts over.

## Goodboy v0.60.1

This release makes dragging sessions and panels clear, and keeps the Lead from stalling on pull request threads and needless questions.

### Improved

#### Drag and drop that shows where it lands
<!-- gb area=app pr=2869 -->

Dragging a session or a panel now shows only the places it can really go, near the pointer. The place under the pointer shows where the panel lands and its size, and a short label at the pointer says the result. Drop marks read clearly in light, dark and glass, and the small slot cards and the dashed outline are gone.

#### A Lead that keeps going on its own
<!-- gb area=agents pr=2887 -->

At the top autonomy level, the Lead now starts the agent it recommends without asking first. Push, merge and delete still wait for you. A planner can read the branch history, an agent that delivers its work with a note counts as done, and the Lead no longer relaunches the same agent on the same brief.

### Fixed


- Fixed a drop at the bottom of the stage showing on one session while it resized both. <!-- gb area=app pr=2876 -->
- Fixed a drag that stayed stuck after Escape, leaving the window or a panel closing. <!-- gb area=app pr=2873 -->
- Fixed the drop arrows showing on every session, also where a drop was not possible. <!-- gb area=app pr=2874 -->
- Fixed agents seeing only the first 50 review threads of a pull request, so threads after them could not be answered or resolved. <!-- gb area=review pr=2883 -->
- Fixed the Lead telling you to change permission settings instead of using its own tools to answer review threads. <!-- gb area=agents pr=2887 -->
- Fixed the images line reading 0 of 1 images still in play; it now offers Show images. <!-- gb area=agents pr=2887 -->

## Goodboy v0.60.0

This release shows every agent of a Lead run as a graph, adds a Git agent for branch work, and gives each agent only the images still in play.

### New

#### Agents as a graph
<!-- gb area=agents pr=2838 -->

A Lead run now has Chat and Agents. Agents draws every agent of the run on one spine, numbered by who started whom, with its role, model and provider. Click an agent to read its story in place: what it made, who started it, the model, the cost, the tries and what it did. A row that waits for you carries its answer.

#### Activity as one spine
<!-- gb area=sessions pr=2838 -->

The Activity page now draws a session's work as one spine: each request you sent, the run it started and the agents that worked on it, in order. Search sits in the page head, and each run is named by what you asked. Every agent has one address, the same in the chat, in Activity and in the head, and the address opens its story.

#### A Git agent for branch work
<!-- gb area=agents pr=2840 -->

The Lead now sends branch and history work to a Git agent: rebase, squash, group commits, retarget a pull request, delete a remote branch. Deleting a branch always asks you first, and it is refused on the default branch or while an open pull request uses it.

### Improved

#### Only the images still in play
<!-- gb area=agents pr=2813 -->

An agent now gets only the images that still matter, not every screenshot of the chat. An image an agent has addressed stops going to new agents. The dock shows how many images are still in play, and you can mark one done or reopen it.

## Goodboy v0.59.4

This release shows how many pull requests of a session are merged, so a session is Done only when all of them are.

### Improved

#### Sessions with some pull requests merged
<!-- gb area=sessions pr=2864 -->

A session with more than one pull request now shows a violet ring that fills as they merge, and its card reads "1 of 2 pull requests merged". The session stays in review until every open pull request is merged.

### Fixed

- Fixed a session showing as Done after only one of its pull requests was merged. <!-- gb area=sessions pr=2864 -->

## Goodboy v0.59.3

This release makes status colors and text easier to read in every theme, and keeps the Lead lean when you ask for a review.

### Improved

#### Clearer colors in every theme
<!-- gb area=app pr=2843 -->

Status colors, secondary text and hints now read clearly in light, dark and glass. Each level of the page has one cue: a panel lifts off the sheet, and a row inside a card sits on a soft veil. Glass has two thicknesses, one for menus and one for sticky bars. Popovers open from the top.

#### A Lead that sends a scout to read
<!-- gb area=agents pr=2822 -->

The Lead now searches and sends a scout to read code, instead of reading it in its own chat. Every later turn stays short and costs less.

### Fixed

- Fixed a review you asked for being refused as too small, with the Lead reviewing by itself instead. <!-- gb area=agents pr=2822 -->
- Fixed a model you named for an agent being swapped for another one. <!-- gb area=agents pr=2822 -->
- Fixed the Lead asking an agent to push a change when you never asked for a push. <!-- gb area=agents pr=2822 -->
- Fixed the terminal folder picker missing open worktrees. <!-- gb area=app pr=2821 -->

## Goodboy v0.59.2

This release lets you raise a low Lead budget from the chat, and makes Allow reach an agent that is still working.

### Improved

#### Raise the budget from the chat
<!-- gb area=agents pr=2814 -->

When a tenth or less of the Lead's limit is left, a card at the end of the chat shows what was spent and what is left, and lets you raise the limit in one click. You can undo a raise. The spend in the Lead head now reads as spent of the limit, so it only grows.

The Lead now follows your Reply length setting, and mentions the budget only when it changes the plan.

#### Messages to a busy agent
<!-- gb area=agents pr=2810 -->

A message to an agent that is still working now waits in a queue and goes out as soon as the agent is free, in the order you sent it. Allow and Deny respond the moment you press them.

#### Agent names as chips
<!-- gb area=agents pr=2806 -->

When the Lead names an agent by its role, the name shows as a chip. Click it to read that agent's transcript.

#### A calmer terminal head
<!-- gb area=app pr=2812 -->

Run now sits in the bottom-right corner of the terminal, and Move and Maximize live in the More menu of every panel. The project label shows only the branch name, with the full names in its tooltip.

### Fixed

- Fixed Allow not reaching an agent that was still working. <!-- gb area=agents pr=2810 -->
- Fixed merged sessions missing from Done on the board after their branch was deleted. <!-- gb area=sessions pr=2815 -->
- Fixed a Lead message you had read disappearing from the chat. <!-- gb area=agents pr=2804 -->
- Fixed the page losing its inset and its motion with the translucent window and the sidebar hidden. <!-- gb area=app pr=2805 -->
- Fixed text showing through a pinned page head with the translucent window. <!-- gb area=app pr=2805 -->
- Fixed two sessions side by side sharing one background. <!-- gb area=sessions pr=2818 -->

## Goodboy v0.59.1

This release keeps toasts in their corner while you type.

### Fixed

- Fixed toasts leaving the bottom corner when there was room for them. <!-- gb area=app pr=2802 -->

## Goodboy v0.59.0

This release adds a translucent window you turn on with one click, and lets Goodboy read a linked Figma frame when an agent can't.

### New

#### Translucent window
<!-- gb area=app image=translucent-window pr=2797 -->

You can now make the window translucent. Click the drop in the top bar and the sidebar, the bars and the menus let your desktop show through, while the page you read stays solid.

Click the drop again to go back. Goodboy remembers your choice on this Mac.

### Improved

#### Figma frames read by Goodboy
<!-- gb area=agents pr=2796 -->

Goodboy now reads a linked Figma frame in its own browser when an agent's provider can't open Figma, and gives the Lead and every agent its text, with a picture when one can be taken.

If you're signed out of Figma, one button opens it so you can sign in, then **Read the frame** reads it.

### Fixed

- Fixed buttons, tabs, chips and search fields using different rounded shapes. <!-- gb area=app pr=2797 -->
- Fixed selected rows looking different in light and dark. <!-- gb area=app pr=2797 -->
- Fixed tasks that only change a README going to an agent other than the docs agent. <!-- gb area=agents pr=2798 -->
- Fixed a workflow suggestion staying open when you pressed Escape. <!-- gb area=workflows pr=2799 -->
- Fixed the Board flashing a session that had just moved to Needs you when you opened it. <!-- gb area=sessions pr=2799 -->

## Goodboy v0.58.4

This release lets the Lead and its agents read the Figma frame you link, and gives every agent role only the permissions its job needs.

### Improved

#### Figma links in the Lead chat
<!-- gb area=agents -->

A Figma frame you link in the Lead chat now reaches the Lead, which passes it on to the agents it starts. When Figma is connected they read the frame themselves. When it isn't, the Lead says so and points you to Connections.

#### Agent permissions by role
<!-- gb area=agents -->

Every agent now gets only the permissions its job needs. The agent that writes your pull request description can update its title and body and answer review threads, but it can't edit files or push.

### Fixed

- Fixed counts looking different from one screen to the next. <!-- gb area=app -->
- Fixed the Monitoring tab count not matching its pane. <!-- gb area=app -->

## Goodboy v0.58.3

This release keeps the Lead on the pull request you already have, and shows you what it's doing while you wait.

### Improved

#### Updates to your open pull request
<!-- gb area=agents -->

When the branch already has a pull request, the Lead and the agents that write for it now update that one instead of asking to open a new one. A message to an agent that had finished starts it again.

#### Live status in the Lead chat
<!-- gb area=agents -->

A line under the last message now says what the Lead is doing, like thinking or waiting for an agent, and how far along the plan is.

#### Transcribing a call from the calendar
<!-- gb area=app -->

You can now start transcribing from the Now bar or the event panel while a meeting is on, even when Goodboy hasn't noticed the call. Calls in Dia, Comet, Vivaldi, Opera, Orion and Zen are now recognized too.

#### Report header
<!-- gb area=artifacts -->

A report now shows its title once, in the page head, with who wrote it and when. Regenerate sits in the head too.

#### Agent role tones
<!-- gb area=agents -->

Builders, checkers, explorers and writers now each carry a quiet tone on their icon, so you can tell them apart in chips, rows and lists.

#### Provider fallback for agents
<!-- gb area=agents -->

When an agent's provider is signed out, out of quota, rate limited or unreachable, the agent now moves to a matching model of another provider and goes on. The Lead gets one line about it.

### Fixed

- Fixed a pushed session branch having no remote branch to track. <!-- gb area=sessions -->
- Fixed a branch that moved away from its remote refusing to push. <!-- gb area=sessions -->
- Fixed the Lead chat showing raw plan text. <!-- gb area=sessions -->

## Goodboy v0.58.2

This release stops session actions from showing up and vanishing a second later.

### Improved

#### Session actions after the branch loads
<!-- gb area=sessions -->

When you open a session, actions like Push or Open a pull request now wait until the branch and its pull request are read. If the read fails, one row offers to read the branch again.

## Goodboy v0.58.1

This release adds a meeting drawer in three tabs and chips for what an answer cites.

### New

#### Light and dark switch
<!-- gb area=app -->

You can now switch the theme in one click with the sun or moon button next to the bell in the top bar.

#### Chips in answers
<!-- gb area=sessions -->

When an answer names an agent, a file or a pull request, it now shows as a chip. Click an agent to read its transcript, or a file to open it at the cited line.

#### Transcription language
<!-- gb area=settings -->

You can now pick the language for meeting transcripts in Settings: Auto, Italian, English, Spanish, French or German. On Auto, the transcript settles on a language only once someone speaks clearly.

#### Newer models
<!-- gb area=providers -->

GPT-6.3 Astra now runs on Codex and OpenRouter, and GLM-5.4 on OpenRouter. Copilot adds Sonnet 5, Fable 5 and 5.1, GPT-6 Sol, GPT-5.6 Sol and Luna, Gemini 4 Argon, Kimi K3 and Grok 4.5.

### Improved

#### Meeting drawer tabs
<!-- gb area=app -->

Report, Notes and Transcript now each get a tab, and every meeting action sits in the drawer head. You can ask for the report you need in one box, and find words in the transcript.

### Fixed

- Fixed sidebar rows missing the linked task key before the title. <!-- gb area=app -->
- Fixed sidebar counts missing their dot with the number beside it. <!-- gb area=app -->
- Fixed projects to pull missing their chip with a pull arrow. <!-- gb area=app -->
- Fixed the help button in a page head being cut off. <!-- gb area=app -->
- Fixed spend for Claude models showing the wrong price for some model names. <!-- gb area=providers -->
- Fixed a failed report giving no reason. <!-- gb area=app -->
- Fixed transcripts containing filler lines made up over silence. <!-- gb area=app -->
- Fixed toasts moving when a browser panel was covered or hidden. <!-- gb area=app -->
- Fixed dragging a panel showing more than one drop card per place. <!-- gb area=app -->
- Fixed chips inside an answer touching between lines. <!-- gb area=sessions -->

## Goodboy v0.58.0

This release adds provider usage in the top bar and a Run menu in every terminal, and puts help in one place.

### New

#### Provider usage in the top bar
<!-- gb area=providers -->

Each provider you use now shows a ring in the top bar that fills as you spend its window. Click it to see each window and when it resets.

#### Run scripts from the terminal
<!-- gb area=scripts -->

You can now run your package scripts, pinned and saved commands from the terminal's Run menu, and see what is running with its port as a link.

It works with no session open too, and offers to start again the services that were running before.

#### One place for help
<!-- gb area=app -->

Press `?` or the help button to open a panel on the right. Search the guides, see the keys for the page you're on, and open what's new or report a bug.

#### Provider tiles
<!-- gb area=providers -->

You can now add a provider by picking its tile, grouped by kind. Junie, Together AI and other agents and APIs come with their command or address already filled in, and a missing agent shows how to install it and sign in.

### Improved

#### Agent cards
<!-- gb area=agents -->

Each agent in the Lead's card now sits on its own row with its provider's icon. A ring around the role icon fills as the agent works toward its estimate, and turns amber when it needs you.

#### Model picker by family
<!-- gb area=providers -->

The model picker now groups each provider's models by family and shows providers as a row of icons, so the list stays short.

#### Shortcuts by group
<!-- gb area=settings -->

The keyboard shortcuts page now shows its keys in groups. You can search by name or by keys, and a row says so when two keys collide.

#### Shorter demo
<!-- gb area=app -->

The playground now walks eight steps, starts on a real task, and draws one outline on the control to press with a single sentence below.

### Fixed

- Fixed the bottom of the page jumping when a panel opened beside it. <!-- gb area=app -->
- Fixed Open in editor skipping PyCharm, GoLand, RustRover, PhpStorm, Rider, CLion and RubyMine. <!-- gb area=app -->
- Fixed the free reset row on a provider page having no padding. <!-- gb area=providers -->
- Fixed a pinned port that is down having no way to unpin from its own row. <!-- gb area=app -->

## Goodboy v0.57.4

This release lets you resize the sidebar again and makes the Monitoring numbers agree.

### Improved

#### Resizable sidebar
<!-- gb area=app -->

You can now drag the edge of the sidebar to make it wider or narrower. It keeps your width, and a double click puts it back.

#### Settings search
<!-- gb area=settings -->

You can now find any setting with Search or run. The settings list no longer has its own search field.

### Fixed

- Fixed Monitoring showing different port counts in the top bar and in its panel. <!-- gb area=app -->
- Fixed the Monitoring search filtering more than the list. <!-- gb area=app -->
- Fixed Monitoring numbers with no label for what they cover. <!-- gb area=app -->
- Fixed the divider beside Settings, Chat and other pages stopping short of the full height. <!-- gb area=app -->
- Fixed the terminal folder picker shortening the name when there was room for all of it. <!-- gb area=app -->

## Goodboy v0.57.3

This release puts every open session in the sidebar and lets you open a pull request by asking the Lead for it.

### Improved

#### Open sessions in the sidebar
<!-- gb area=app -->

Pinned sessions now come first, then every open session, newest first, with no separate list to open. Your avatar shows your initials.

#### Pull requests on request
<!-- gb area=agents -->

You can now ask the Lead for a pull request in the chat and it opens in one step, as a draft when you say draft. Without your ask, the proposal still waits for you.

#### Failed push message
<!-- gb area=agents -->

A push that fails now says why in one line, with the full output under Details.

#### Diff comments
<!-- gb area=review -->

A comment on a line now wraps inside the visible width of the file, even with long lines unwrapped.

### Fixed

- Fixed an allowed command never reaching the agent that asked. <!-- gb area=agents -->
- Fixed a message to the Lead declining another agent's request. <!-- gb area=agents -->
- Fixed a request for a run that had ended staying on screen. <!-- gb area=agents -->
- Fixed the same blocked result reaching the Lead more than once. <!-- gb area=agents -->
- Fixed an agent retrying over and over. <!-- gb area=agents -->
- Fixed a reply you had already read vanishing from the chat. <!-- gb area=agents -->
- Fixed the session head moving while you scrolled. <!-- gb area=review -->
- Fixed long diffs scrolling with stutter. <!-- gb area=review -->
- Fixed a long toast title spilling outside its card. <!-- gb area=app -->
- Fixed the window growing past the screen. <!-- gb area=app -->

## Goodboy v0.57.2

This release moves search to the middle of the top bar and tools to a slim bar at the bottom, and lets you drag a session to any side.

### Improved

#### Top bar and tool bar
<!-- gb area=app -->

Search, back and forward and the notes pen now sit in the middle of the top bar, and notifications in the top right corner. Terminal, Browser, Scripts, Monitoring and Ask move to a slim bar at the bottom right.

#### Projects in the workspace menu
<!-- gb area=app -->

The workspace name now shows when projects are behind. Its menu lists the projects with Pull and Pull all, and switches workspace below.

#### Dragging sessions to any side
<!-- gb area=sessions -->

You can now drag a session to the left, right, top or bottom, or swap it with another. While you drag, the sessions on screen slide aside to open room where the drop lands.

#### Fewer toasts
<!-- gb area=app -->

Placing, swapping or closing a pane, moving a panel or a card and other changes you already see now show no toast. ⌘Z still undoes them.

#### Centered conversations
<!-- gb area=sessions -->

An agent conversation and its head now share one centered column. The chat list has a line between it and the chat, and a session head glides into place when it folds.

## Goodboy v0.57.1

This release sets your messages apart from the agents' cards, in a narrower chat column.

### Improved

#### Chat message layout
<!-- gb area=sessions -->

Your messages are now the only filled bubble in a conversation, with the time and copy under them. Agent cards have an outline instead of a fill, and the conversation and its composer sit in a narrower column.

Each agent in a card shows its role, model and state on one line and its result on the line below.

## Goodboy v0.57.0

This release adds a sidebar with your pinned sessions and lets you open up to four sessions side by side.

### New

#### Sidebar with pinned sessions
<!-- gb area=app -->

You can now reach Board, Tasks, Chat and Calendar from a sidebar, with your pinned sessions below. Hide it from the header, or bring it back with Cmd B. Help moved into your profile menu.

#### One-row header
<!-- gb area=app -->

The header now holds back and forward, search, provider gauges, notifications, your session tools and one New session button. A popover shows each provider's use, limit and reset.

#### Tools as panels
<!-- gb area=app -->

Terminal, Browser and Monitoring now open as panels on the right or at the bottom instead of a full page. Move, Maximize and Restore are on every panel head, and a maximized panel keeps the others running.

#### Sessions side by side
<!-- gb area=app -->

You can now drag a session from the sidebar, the Board or a list to the side of the one you're in, and it opens beside it. Up to four fit. Close a pane and Undo brings it back while its toast is on screen.

#### Home when nothing is open
<!-- gb area=app -->

Home now shows when nothing else is open and returns when you close the last tool. A new Home has six cards, from Needs you to Branches you can clean. If you saved your own Home, add the new cards from Hidden, under Customize.

#### Lead and workflows in Settings
<!-- gb area=workflows -->

Workflows, Run defaults and Saved steps are now one page in Settings under this workspace. Impact opens from the workspace menu or from the Spend card on Home.

### Improved

#### Layout note and reset
<!-- gb area=app -->

After you update, a short note in the sidebar tells you once where things went. You can put the panels of the open session back where they start with Reset panel layout, in Settings, the command palette or the View menu.

#### Home button names
<!-- gb area=app -->

Home buttons now say what they do and to what, such as Open the session, Review branches and Write the report.

#### Meeting reminder toasts
<!-- gb area=app -->

A meeting about to start now shows as a toast with Join call when it has a link. Over another app, the small window sits in the bottom right corner, clear of the Dock.

### Fixed

- Fixed a Sentry error not counting as a new task on Home and in the Tasks badge. <!-- gb area=inbox -->
- Fixed a broken saved layout loading with no message. <!-- gb area=app -->

## Goodboy v0.56.2

This release shows who does what in the Lead chat and lets you add a Figma design from the composer.

### Improved

#### Who does what in the Lead chat
<!-- gb area=agents -->

Agents now sit on one line from first to last, each with its role, task, result, time and state. A waiting agent says who it waits for, and one strip above the composer shows who is working.

#### Figma design from the composer
<!-- gb area=integrations -->

You can now open the + menu, pick Add Figma design and paste a frame link. The design shows as a chip above your message and stays linked to the session until you remove it.

#### Toasts in the corner of the window
<!-- gb area=app -->

Toasts are now smaller and sit at the bottom right of the whole window, over the side panels too. They move aside when the Browser covers that corner.

### Fixed

- Fixed a new Lead session not taking its name from your message or from the task it started from. <!-- gb area=sessions -->
- Fixed your first message leaving view while the Lead starts. <!-- gb area=sessions -->
- Fixed a session started from a task not opening with that task. <!-- gb area=sessions -->
- Fixed the Lead being unable to open images you attach when no project is mounted. <!-- gb area=agents -->
- Fixed the Lead's plan showing as raw text in the chat. <!-- gb area=agents -->
- Fixed waiting answers showing as raw text above the composer. <!-- gb area=agents -->
- Fixed Chat and Ask giving no mark for a model your plan doesn't include. <!-- gb area=providers -->
- Fixed Chat giving no reason when a model isn't in your plan. <!-- gb area=providers -->

## Goodboy v0.56.1

This release lets Chat and Ask run on Cursor, read-only.

### Improved

#### Chat and Ask on Cursor
<!-- gb area=providers -->

You can now pick Cursor in Chat or in a session's Ask, read-only. Goodboy picks it for you when Claude and Codex are at their limit. A project with its own Cursor permissions, hooks or untrusted agent config is left out of the question.

### Fixed

- Fixed a calendar event with a guest from your Contacts failing to open. <!-- gb area=app -->
- Fixed a Cursor answer that read files before replying showing its text more than once. <!-- gb area=providers -->

## Goodboy v0.56.0

This release makes a meeting one page and replaces Ports with Monitoring.

This version updates your data in one direction. To go back to 0.55, restore the backup Goodboy made before updating.

### New

#### Heard calls on the calendar
<!-- gb area=app -->

A call you transcribe outside the calendar now appears at the time it really started and ended. If it overlaps an event, Goodboy attaches it there, and Undo detaches it.

#### One page per meeting
<!-- gb area=app -->

A meeting now opens as one page with a report rail and no tabs. Ask the report a question and read the answer in sections that stay with the meeting.

#### Monitoring
<!-- gb area=app -->

Monitoring replaces Ports. It shows processes grouped by session, with CPU and disk use per folder. A hot or stuck process shows on the rail, and Stop waits five seconds so you can cancel.

#### Multi-select in lists
<!-- gb area=storage -->

You can now select several rows by sweeping, Shift-click or Cmd A in the storage lists, a session's artifacts and its runs. One bar holds the action and its confirm, and a delete has one Undo.

#### Agents chip in the Lead head
<!-- gb area=agents -->

The Agents chip now opens a short list with the working agents first. Show all agents opens the full list in the right rail, grouped In progress and Finished.

### Improved

#### Cmd+K and find
<!-- gb area=app -->

Find is now one bar for the page, the terminal and the browser, apart from search. The palette has one look and a short empty list, and eight shortcuts are retired.

#### New session page
<!-- gb area=sessions -->

Guidance is now a Hint chip with a default and a text for this session. A workflow shows its steps in the picker and can be cleared, and Reset sits in the page head.

#### Calendar week grid
<!-- gb area=app -->

Overlapping events now stack, and a plus chip opens the rest in a popover. A short block keeps its whole title.

#### Jot popover
<!-- gb area=app -->

Kind is now one control beside the field, and Recent lists your rows with their kind and time.

#### Shared motion
<!-- gb area=app -->

Popovers, menus and buttons now share one enter, exit and press motion, and reduced motion turns it off. Drop zones show a small live thumbnail of where a card lands.

#### Pull request panel for a branch without a pull request
<!-- gb area=review -->

You can now drop a branch with no pull request on a side of the dock, and its files and diff open there, with Back to the changes. The branch head loses Switch branch and its Start, Terminal, Browser and Ports icons.

### Fixed

- Fixed text getting highlighted when you drag across storage rows. <!-- gb area=storage -->
- Fixed a bulk delete in Storage removing an artifact or worktree you chose to keep. <!-- gb area=storage -->
- Fixed the Lead being unable to push a new branch from a folder with no base branch set. <!-- gb area=agents -->
- Fixed a call heard outside the calendar showing the wrong start and end. <!-- gb area=app -->

## Goodboy v0.55.2

This release lets you link a Figma frame to a session and shows which MCP servers need a sign-in.

### New

#### Figma frame link on a session
<!-- gb area=sessions -->

You can now link a Figma frame to a session. **Link frame** in the session head takes a frame link, and **Link this frame to the session** does the same from a Figma tab in the browser. Agents that can reach Figma get the link with their task.

#### MCP servers that need a sign-in
<!-- gb area=providers -->

The Cursor and Codex provider pages now list your MCP servers as ready or needing a sign-in, with **Copy login command** for each one that needs it.

### Fixed

- Fixed Cursor agents losing your MCP sign-ins when they work in a worktree. <!-- gb area=providers -->
- Fixed a Cursor agent's refused MCP call asking you to sign in instead of saying it was refused. <!-- gb area=providers -->
- Fixed Cursor agents in Full access, or in a repository with its own Cursor permissions, receiving copied MCP sign-ins. <!-- gb area=providers -->
- Fixed the MCP server list having no way to refresh and showing disabled servers as enabled. <!-- gb area=providers -->
- Fixed a Figma link that fails to remove giving no reason. <!-- gb area=providers -->
- Fixed heavy pages staying blank in the browser. <!-- gb area=app -->

## Goodboy v0.55.1

This release fixes browser tabs that hid when they didn't fit, and pull requests deleted on the host staying in review.

### Fixed

- Fixed browser tabs that don't fit hiding instead of shrinking to their icons. <!-- gb area=app pr=2754 -->
- Fixed a pull request deleted on the host staying in review. <!-- gb area=sessions pr=2756 -->
- Fixed session branches getting names in the language of the goal instead of English. <!-- gb area=sessions pr=2752 -->
- Fixed uneven spacing in the session head. <!-- gb area=sessions pr=2750 -->
- Fixed the details row in the session head getting cut. <!-- gb area=sessions pr=2750 -->
- Fixed cells running together in the ports table. <!-- gb area=app pr=2753 -->
- Fixed uneven layout in the custom providers and custom agents sections in Settings. <!-- gb area=providers pr=2751 -->
- Fixed the command palette changing its order. <!-- gb area=app -->
- Fixed the command palette giving no message when nothing matches. <!-- gb area=app -->
- Fixed date words disappearing when a note changes type. <!-- gb area=app -->

## Goodboy v0.55.0

This release lets the Lead ask for a heavy, standard or light agent, and Models now lists your models by weight.

This version updates your data in one direction. To go back to 0.54, restore the backup Goodboy made before updating.

### New

#### Weight and effort requests from the Lead
<!-- gb area=agents -->

When the Lead hands work to an agent, it now asks for heavy, standard or light, and for an effort that weight offers. Goodboy picks the first model of that weight with room and lowers the effort to what the model supports. The agent's page says what was asked and what ran.

#### Models by weight
<!-- gb area=providers -->

Models now lists your connected models under Heavy, Standard and Light. You can move a model to another weight, turn older versions on, and show only the providers you choose.

#### Weight on each workflow step
<!-- gb area=workflows -->

A step can now follow its role or take Heavy, Standard or Light, with an optional effort. Goodboy picks the model when the step runs, and never on a provider that is Off.

### Improved

#### Shorter Models page
<!-- gb area=providers -->

The page now has three bands: Providers, Models by weight and Lead and chats. The priority switch, the room list, Never picked and Last 5 hours are gone.

#### Run defaults without model rows
<!-- gb area=workflows -->

Run defaults no longer sets a model or an effort per role or task. Pins from the old page show in a notice on Models, and Discard removes them.

#### Newest models on by default
<!-- gb area=providers -->

Only the newest version of each model line is on now, and older versions stay off until you turn them on. A saved choice of Sonnet 4.5 moves to Sonnet 5.5.

### Fixed

- Fixed models with no effort setting offering an effort. <!-- gb area=providers -->
- Fixed a workflow step with a pinned model running on a model of a different weight. <!-- gb area=workflows -->
- Fixed agents that write code being unable to run on Copilot and Gemini. <!-- gb area=agents -->
- Fixed a refused agent giving no real reason. <!-- gb area=agents -->

## Goodboy v0.54.0

This release gives every page one spacing scale and puts the calendar head in one row.

### New

#### Now and next line
<!-- gb area=app -->

You can now see one line above the week that names the live meeting and when it ends, or the next one with its countdown. Join call shows on a live or next call.

#### Meeting drawer beside the week
<!-- gb area=app -->

Click a meeting and its time, source and call link open in a drawer, and the week keeps its place. Open meeting swaps the drawer for Notes, Transcript and Report.

#### Notes drawer
<!-- gb area=app -->

Notes in the calendar head now opens your meetings and your own list in one drawer, with the count of what is due.

#### Agent, provider and model on each row
<!-- gb area=agents -->

Each row on the agents card now leads with the icon of its role and names the provider and model of its last turn. Hover a row and its segment in the strip lights up, and the other way round.

#### Guide button on every page head
<!-- gb area=app -->

Every page head now ends with a `?` that opens the guide at that page. The description lines and the Read the guide links are gone.

### Improved

#### Calendar head in one row
<!-- gb area=app -->

The range, Previous, Today, Next, Day or Week, Notes and Calendars now sit in a single row, and the grid gets the room the rail used.

#### One-line meetings
<!-- gb area=app -->

Every meeting is now one line, the title and then the time. Hover or focus it for the full title, and the +N chip names the meetings it hides.

#### One spacing scale
<!-- gb area=app -->

Gaps and padding now use three distances, and groups are set apart by space, not by lines. Titles, rows and the right edge of actions line up from page to page.

#### Quieter secondary pages
<!-- gb area=app -->

Settings, Accounts, Providers, Help, Tasks, Workflows, Impact, Home and Board lose their description lines, repeated counts and extra boxes.

#### Branch and model in the session head
<!-- gb area=sessions -->

The branch now shows as a chip, and a click copies its name. The head names the model by its display name.

#### Artifacts toolbar
<!-- gb area=artifacts -->

The filters and the files action now share one row. A filter with nothing in it shows no count.

#### Tool calls drawer
<!-- gb area=agents -->

The drawer is now called Tool calls and lists each call with its input and output. It has no reply field and no usage header.

#### Retired screens
<!-- gb area=app -->

Open transcript leaves the Lead dock, and the run kind chip is gone. The phone companion no longer starts an agent with a role.

### Fixed

- Fixed an empty model line showing on a chat turn with no text. <!-- gb area=agents -->
- Fixed the dock opening the whole Lead history. <!-- gb area=sessions -->
- Fixed the call link mark showing only when you hover. <!-- gb area=app -->
- Fixed the now line running past today's column. <!-- gb area=app -->
- Fixed all-day meetings landing outside the row above the grid. <!-- gb area=app -->
- Fixed extra all-day meetings hiding without a +N chip. <!-- gb area=app -->

## Goodboy v0.53.0

This release gives every run one start box, folds the session head while you read, and opens browser tabs outside a session.

This version updates your data in one direction. To go back to 0.52, restore the backup Goodboy made before updating.

### New

#### Browser tabs outside a session
<!-- gb area=app pr=2744 -->

You can now open dock browser tabs on the Board, Home and Calendar too. They belong to the workspace and come back after a restart. A session shows its own tabs, and leaving it brings the workspace tabs back.

#### Droid and Kimi Code agents
<!-- gb area=agents pr=2746 -->

You can now add Droid and Kimi Code as agents. Goodboy fills in the command and checks the install and the sign in. An agent you added that can't chat says why in the model picker.

#### One start box for every run
<!-- gb area=sessions -->

Starting a run now takes one box: files, branch, initiative, limit and guidance on the left, the model and Start on the right. Every start makes a Lead. A workflow suggestion shows after you pause, and Tab takes it.

### Improved

#### Session head that folds while you read
<!-- gb area=sessions pr=2736,2741,2743 -->

The session head now folds to one row as you read, keeping the current tab as a pill. It opens when you scroll up or click it. On the Overview, a click on the title renames the session.

#### One agents card per Lead turn
<!-- gb area=agents pr=2734 -->

Each Lead turn now shows one card with the state, time and cost of every agent, and a plain reason when one failed or waits. Short Lead messages fold into one line.

#### Origin of a comment run
<!-- gb area=review pr=2738 -->

A run started from review comments now shows who sent them, which file and line, and how many are open. A click opens the comments beside the chat.

#### Dock layout
<!-- gb area=app pr=2745 -->

A terminal you move to the bottom now stays there across the Board and sessions. You can drag a tool from the rail to the bottom and back.

#### Calendar starting today
<!-- gb area=app pr=2735 -->

Week now shows seven days from today and Day shows today, so past days stay out of sight until you step back. Today brings you home.

#### Pill page tabs
<!-- gb area=app pr=2737 -->

The selected tab now has a fill that slides to the next one, and Home and End jump to the first and last tab.

### Fixed

- Fixed the Lead limit missing from the chat box footer. <!-- gb area=agents -->
- Fixed the spend chip in the head not splitting the cost by agent. <!-- gb area=agents -->
- Fixed your workspace waiting for older runs to be tidied before it showed. <!-- gb area=app pr=2729 -->
- Fixed run links in Workflows not saying whether they lead to the session Overview or the lead agent. <!-- gb area=workflows pr=2729 -->
- Fixed the scroll track starting behind the head line instead of under it. <!-- gb area=app pr=2739 -->
- Fixed backslashes and padded code in comments and chat showing differently from what you wrote. <!-- gb area=app pr=2734 -->

## Goodboy v0.52.0

This release lets you choose from which level the Lead opens a pull request, and cuts text down to nine styles.

This version updates your data in one direction. To go back to 0.51, restore the backup Goodboy made before updating.

### New

#### Pull request level for the Lead
<!-- gb area=settings pr=2710 -->

You can now set in Settings from which level, 1 to 5, or never, the Lead opens a pull request by itself. Under that level it asks first, and at levels 1 and 2 it now asks by default.

The initiative picker says for each level whether the Lead opens one. If you had set the Lead to ask before every pull request, the row starts on never.

### Improved

#### Fewer text styles
<!-- gb area=app pr=2690 -->

Headings, messages, labels and status lines now share nine text styles instead of seventeen. Captions in the side rails are larger.

#### Faster launch
<!-- gb area=app pr=2698 -->

Goodboy now starts faster, and opening a session no longer flashes a blank page.

### Fixed

- Fixed the pull request panel in the dock disappearing after a restart. <!-- gb area=app -->
- Fixed agent pages missing levels of the trail above them. <!-- gb area=sessions -->
- Fixed a loading crumb in the trail showing nothing until it loaded. <!-- gb area=sessions -->
- Fixed a Board row with no branch doing nothing when you opened it. <!-- gb area=sessions -->

## Goodboy v0.51.3

This release opens your workspace straight away and puts the calendar list under its button.

### Fixed

- Fixed a workspace waiting for its sessions before it opened. <!-- gb area=app -->
- Fixed the session name at the top of a run not opening the Overview, or leaving it right away. <!-- gb area=sessions pr=2717 -->
- Fixed the calendar list pushing the week down instead of opening under its button. <!-- gb area=app pr=2716 -->

## Goodboy v0.51.2

This release keeps the chat where you scrolled and makes the session title open the Overview.

### Fixed

- Fixed the chat jumping while you read. <!-- gb area=agents pr=2707 -->
- Fixed the session title on a run page not opening the Overview, and Back not returning to the run. <!-- gb area=sessions pr=2708 -->
- Fixed a card on the Board not opening its session on the Overview. <!-- gb area=sessions pr=2708 -->
- Fixed the session title on a branch, pull request or artifact page opening a rename instead of the Overview. <!-- gb area=sessions pr=2709 -->
- Fixed a tool dropped under the page in an empty dock showing no panel. <!-- gb area=app pr=2706 -->
- Fixed a pull request tab showing no number. <!-- gb area=app pr=2706 -->

## Goodboy v0.51.1

This release adds one Storage list that cleans every leftover, and lets you drag a branch tile into the dock.

### New

#### Cleanup in Storage
<!-- gb area=storage pr=2689 -->

You can now clean every leftover from **Cleanup**, the first section of **Storage**. It lists worktrees past a merged pull request or an archived session, plus scratch folders, database snapshots, dev copies and browser stores that nothing uses, each with why it is offered and its size. Untick what you keep, then **Clean**: everything goes to the Trash and **Undo** puts it back.

A worktree with unpushed work, a live session or a running process is never offered.

#### Branch tiles in the dock
<!-- gb area=app pr=2686 -->

You can now drag a branch tile from the Overview to the right and it opens in the dock where you let go. A pull request opens as a page, and a branch without one opens a terminal in its folder. **Esc** cancels and `⌘Z` undoes.

### Improved

#### Dragging tabs out of a merged dock cell
<!-- gb area=app pr=2681 -->

You can now drag a tab to the right edge of the dock for a column, onto a panel for a tab or a stack, or to the foot of the page. The outline shows the layout before you drop.

## Goodboy v0.51.0

This release adds one initiative level from 1 to 5 for how far the Lead goes on its own, and lets you add your own providers and agents.

This version updates your data in one direction. To go back to 0.50, restore the backup Goodboy made before updating.

### New

#### Initiative levels
<!-- gb area=agents pr=2680,2684 -->

You can now set how far the Lead goes on its own with one **Initiative** chip on the Lead page and on Start, which replaces the Stops, Edits and Asks chips. Its five levels run from **Asks often** to **Free to act**, and `⌘⇧P` opens it. No level merges, releases, deploys or publishes. After the update, each workspace shows one note that lists what now asks.

From level 3, a new question goes first to an agent who knows the product. **Answer differently** sends your own answer as the next turn.

#### Merging permission
<!-- gb area=settings pr=2688,2685 -->

You can now choose when a run may merge in **Settings › Permissions**: when the goal or the workflow says so, never, or once reviews and checks pass. Agents get your GitHub access only when their goal reaches a pull request.

#### Custom providers
<!-- gb area=providers screen=settings/providers pr=2673 -->

You can now add a provider with your own key. Goodboy tests the key, lists the models it finds and lets you pick the ones agents may use, with optional prices. The key stays in your system keychain.

#### Custom agents
<!-- gb area=providers screen=settings/providers pr=2675,2676 -->

You can now run any agent that speaks the Agent Client Protocol, from its command or a ready preset. **Test the agent** names what went wrong before anything is saved. A saved agent shows in the model picker under its own name.

#### Tools under the page
<!-- gb area=app pr=2674 -->

You can now drag a dock tab to the foot of the page to keep the tool under it, up to two side by side. `Esc` puts it back and `⌘Z` undoes the move.

### Improved

#### Terminals that stay alive
<!-- gb area=app pr=2671 -->

Switching terminal tabs or moving a terminal between the dock and the page now keeps it as it was, and a tab you left keeps receiving output. **Plain renderer** in Settings draws without the graphics card.

#### Places that survive a reload
<!-- gb area=app pr=2679 -->

Calendar, Your list and a meeting now come back after a reload, and Back returns to the last place you were.

#### Route in the model hover
<!-- gb area=agents pr=2682 -->

The model hover on a reply or an agent row now ends with what ran it: a sign in, a key's name or a gateway.

#### Older runs as read only notes
<!-- gb area=workflows pr=2678 -->

Each run from the earlier workflow engine is now saved once as a read only report in its session's Artifacts, titled **Older run** with its goal.

### Fixed

- Fixed a new terminal starting with the wrong width on its first line. <!-- gb area=app pr=2694 -->

## Goodboy v0.50.4

This release lets you run a script and see its page, and gives every agent the same message box.

### New

#### Run scripts
<!-- gb area=scripts pr=2661 -->

You can now run a script from **Run** at the end of the dock head. It opens a terminal tab, starts the script and shows the first port it opens in the browser beside the session.

When no port opens within 30 seconds, the tab asks for you. A run that fails shows its exit code and last lines on hover.

#### Send an element to the Lead
<!-- gb area=agents pr=2672 -->

You can now send what you point at to the Lead. **Select an element** in the browser opens a message box for the Lead of the tab's session. Add a note, files and a model, then **Send** and stay on the page.

### Improved

#### Runs tab
<!-- gb area=workflows pr=2668,2657 -->

The Runs tab now opens the latest Lead, or the newest live run, or the Start a run form when there is none. Other runs sit in the title switcher of the Lead, newest first.

#### Terminal tabs in the dock
<!-- gb area=app pr=2658,2656,2662 -->

The dock Terminal now shows one tab per terminal, with **Restart** once it exits. Hover a tab to see what runs and its listening ports. `+` opens a terminal in the folder of the page you are on.

#### One message box for every agent
<!-- gb area=agents pr=2669,2663 -->

Chat, Ask, transcript replies and the other message fields now share one message box that takes files. `⌘⇧M` opens the picker on the model and `⌘⇧E` on the effort.

#### Meeting call bar
<!-- gb area=app pr=2666 -->

The meeting page now has one bar that follows the call from **Join call** through live, paused and stopping to saved. Capture starts only when you click **Start transcript**. A saved meeting offers **Copy as Markdown** and **Create report**.

#### Agent page outcome
<!-- gb area=agents pr=2659 -->

An agent page now opens on one row with its role, task and state, and one outcome line closes the page with **Back to the Lead**.

## Goodboy v0.50.3

This release lets you trust a repository's agent config before it loads, and regenerate a report with a hint.

### New

#### Repository agent config trust
<!-- gb area=settings pr=2649 -->

You can now trust a repository's agent config. Settings, Permissions lists each repository that ships one, with **Trust this config** or **Stop trusting**. A config loads only once you trust it, and Goodboy asks again when it changes. A fork's branch never loads it.

Repositories you already had stay trusted, with one notice you can dismiss. A turn whose config was held back says so in its first line.

#### Report regeneration with a hint
<!-- gb area=artifacts pr=2655 -->

You can now regenerate a meeting or session report with a hint, or with a chip: Shorter, More numbers, For a non developer. **Undo** brings back the report before, and a failure keeps your report and offers **Retry report**.

### Improved

#### One reading size for messages and documents
<!-- gb area=agents pr=2651 -->

Replies, comments, documents and drawers now read at one size and one spacing. Chat, Ask and the session page show your messages in the same bubble.

### Fixed

- Fixed pages, drawers and panels showing a blank space while they were still loading. <!-- gb area=app pr=2648 -->
- Fixed providers, saved steps, deleted branches, linked issues and API keys saying they were empty before their data arrived. <!-- gb area=app pr=2650 -->
- Fixed Terminal, Monitor, Scripts and Ask in the dock stopping short of the browser's width when you dragged their edge. <!-- gb area=app pr=2653 -->

## Goodboy v0.50.2

This release lets you answer a question where it shows, and shows each meeting's state on the calendar.

### Improved

#### Answering a question where it shows
<!-- gb area=agents pr=2637 -->

The dock, the chat, the run page and the plan card now show a question's options and **Write an answer**, so **Answer** no longer leaves the page. **Undo** stays on offer until the agent starts on your answer.

#### Meeting state on calendar cards
<!-- gb area=app pr=2630,2638,2639 -->

A meeting card now says when it is live, starting soon, waiting for your reply, a maybe, declined or cancelled, and offers **Join call** when the call link is known.

#### Model line on every reply
<!-- gb area=agents pr=2641 -->

Every reply footer, Chat and Ask answer and agent card now shows the model and the time in one line. A run that switched provider shows both models.

#### iPhone merging switch
<!-- gb area=settings pr=2634 -->

A newly paired iPhone can reply and approve, but merging pull requests stays off until you turn on its switch in Settings, iPhone. An iPhone paired earlier has merging turned off once, with a notice on its row.

#### Clear browser data from the browser
<!-- gb area=app pr=2642 -->

**Clear browser data** in the browser's page menu now clears **This site** or **Everything** and says how many sites it removed.

### Fixed

- Fixed a failed session start losing your goal and showing its cause on the wrong workspace's start form. <!-- gb area=sessions pr=2647 -->
- Fixed switching agents not showing the transcript at once. <!-- gb area=agents pr=2643 -->
- Fixed a failed transcript load offering no **Retry**. <!-- gb area=agents pr=2643 -->
- Fixed agent results and Lead batch cards losing their place next to your replies. <!-- gb area=agents pr=2626 -->
- Fixed scrolling up a long transcript losing its trackpad momentum. <!-- gb area=agents pr=2632 -->
- Fixed the terminal not typing accented letters. <!-- gb area=app pr=2629 -->
- Fixed the terminal ignoring Option and Command arrows. <!-- gb area=app pr=2629 -->
- Fixed full screen programs in the terminal looking broken after a tab switch. <!-- gb area=app pr=2629 -->
- Fixed git, editor and script commands handling unusual branch names and paths unsafely. <!-- gb area=app pr=2635 -->
- Fixed the places in the left rail sitting at uneven gaps. <!-- gb area=app pr=2640 -->

## Goodboy v0.50.1

This release makes the Lead ask for a push once in the chat, and keeps the run dock from offering Approve on a plan being replaced.

### Fixed

- Fixed the Lead asking for a push or force push more than once in the chat. <!-- gb area=agents pr=2625 -->
- Fixed a push request out of view having no Push waiting pill to take you to it. <!-- gb area=agents pr=2625 -->
- Fixed the run dock offering Approve for a plan version being replaced while a new one was written. <!-- gb area=agents pr=2619 -->
- Fixed Changes not opening on a diff whose review comment has a run to join. <!-- gb area=review pr=2623 -->

## Goodboy v0.50.0

This release moves the Lead into the chat, has it write a plan only when the work needs one, and lets it fix small things itself.

### New

#### Small edits by the Lead
<!-- gb area=agents pr=2606 -->

For a typo or a short wording change, the Lead now edits the file in your checkout and commits it, with no agent. It edits only a clean file on a branch that is not your base branch. The card shows the files, the lines and the branch, and Undo edit takes it back until you push.

#### Lead notes
<!-- gb area=agents pr=2598 -->

The Lead now keeps notes on the goal, your decisions and the constraints you gave it. Open See notes to read or edit them. When your goal changes, the Lead offers Start a new Lead.

#### One trace for a workflow
<!-- gb area=agents pr=2604 -->

A chain or a plan now shows as one block that links its agents and steps, with a bar for their states. A long run folds its done steps.

### Improved

#### Lead page as a chat
<!-- gb area=agents pr=2597 -->

The Lead page drops the agents column, so the chat takes the page. The dock shows only the action that applies: Stop, Approve or Push.

#### Compact agent cards
<!-- gb area=agents pr=2603,2600 -->

Each agent the Lead starts is now a three line card in the chat: role and verdict, what it said or needs, then the files it changed. Agents answer the Lead with a short verdict.

#### Plans only when the work needs one
<!-- gb area=agents pr=2595,2605,2609,2596 -->

The Lead now writes a short plan when the work has ordered parts, spans two repos or needs two writers. A small change goes to one light agent, and a Reviewer joins only on a large diff.

## Goodboy v0.49.0

This release closes runs an earlier version left open when Goodboy starts, and keeps every step they took readable.

### Improved

#### Older runs stay readable
<!-- gb area=workflows pr=2588 -->

You can now read every step of a run an earlier version left open. Goodboy closes it when it starts and labels it Older run, read only, with no Continue, Retry or Add step.

A run that waits on you now shows Needs you in place of the hint box.

## Goodboy v0.48.3

This release moves the call chip out of your way while you work, asks to stop when the meeting ends, and clears up error messages.

### Improved

#### Call chip while you work
<!-- gb area=app pr=2580 -->

While Goodboy is in front, the top bar now holds the transcript controls: Pause transcript, Stop transcript and Pause me. The chip shows only when you need to decide, and Hide closes it.

In another app, a small chip with the time stays while a transcript runs, and you can drag it where you like.

#### Stop when the meeting ends
<!-- gb area=app pr=2580 -->

When the calendar event ends, the chip now asks "The meeting ended. Stop transcript?" with Keep going beside it. Once the call starts in its app, the chip swaps Join call for the offer to transcribe it.

### Fixed

- Fixed help texts in setup, settings and integrations taking too many words to say what happens. <!-- gb area=app pr=2579 -->
- Fixed Who said what mixing up the two voices on a call. <!-- gb area=app pr=2581 -->
- Fixed error messages that didn't say what happened or what to do next. <!-- gb area=app pr=2584 -->

## Goodboy v0.48.2

This release ends a transcript by itself when the call is over, adds Pause me to keep your voice out, and lets you stop a push or a pull request.

### New

#### Transcript ending with the call
<!-- gb area=app pr=2567,2570 -->

A transcript now stops by itself once the meeting is over, when your next call starts, or after 20 minutes with nothing written, and the text is kept. The call chip shows the time left first, and Keep going cancels the cut.

#### Pause me
<!-- gb area=app pr=2571 -->

You can now press Pause me on the call chip to keep your own voice out of the transcript while the call is still written. Resume me brings it back, and pausing or resuming the transcript never brings your voice back.

### Improved

#### Pause and Resume on the call chip
<!-- gb area=app pr=2574 -->

The lines on the call chip now read in the first person, and Pause transcript or Resume transcript is its main button. Stop transcript sits quietly at the far end.

#### Stop for a push or a pull request
<!-- gb area=sessions pr=2568 -->

Push and Open pull request on the Next card now show Stop while they run. A stopped step goes back to its button, and the pull request text is kept.

#### Home and button wording
<!-- gb area=app pr=2573 -->

The layout controls of Home now wait behind Customize, and Next up shows only while a calendar is connected. Buttons and shortcuts use one verb for one act, such as Start and Send to Lead, and each place shortcut is named after its page.

### Fixed

- Fixed the site, setup and the Guide opening without one line on what Goodboy does: one goal in, a reviewed branch out. <!-- gb area=app pr=2576 -->
- Fixed messages about what Goodboy can't do leaving you without a next step. <!-- gb area=app pr=2577 -->

## Goodboy v0.48.1

This release offers to transcribe a call Goodboy hears, lets you tell the Lead to approve a plan, and has Next push before it opens a pull request.

### New

#### Offer to transcribe a call
<!-- gb area=app pr=2561,2565 -->

When a call starts in a call app or browser Goodboy knows, the call chip now says it hears a call and offers Transcribe this call, with or without a calendar event. Nothing is captured until you press Start transcribing, and Not now sets the offer aside.

#### Approve a plan from the chat
<!-- gb area=agents pr=2563 -->

You can now tell the Lead to go ahead and it approves the plan, with a line in the chat. A question about the plan no longer sends it back to revising, and Approve stays on the plan while an update runs.

### Improved

#### Every branch in the changes dock
<!-- gb area=agents pr=2562 -->

The dock above the composer now lists each branch the Lead works on with its changed files, commits or conflicts, and a row opens that branch's changes. Past three branches, the rest fold under +N more.

#### Push, then pull request from Next
<!-- gb area=sessions pr=2564 -->

The Next card now offers Push, then Open pull request once the branch is pushed. The pull request opens ready for review, and a failed step shows why with Retry. You merge on the pull request page, when you choose.

#### Stopping a transcript
<!-- gb area=app pr=2557 -->

The call chip offers Pause, Resume and Stop, and Stop keeps the text. To delete it, open the meeting and press Delete transcript, with Undo for 30 seconds.

### Fixed

- Fixed call audio playing from your speakers showing up as You in the transcript. <!-- gb area=app pr=2555 -->
- Fixed a fixed review comment naming a commit before it was on the branch. <!-- gb area=review pr=2559 -->
- Fixed a fix left in your working tree looking like a commit. <!-- gb area=review pr=2559 -->

## Goodboy v0.48.0

This release regroups the rail in three groups with one Now pill, and teaches the Lead to read the code, size the work and wake once a step.

This version updates your data in one direction. To go back to 0.46, restore the backup Goodboy made before updating.

### New

#### Rail in three groups
<!-- gb area=app -->

Home, Board, Tasks, Chat and Calendar now sit on top, Workflows and Impact in the middle, then Accounts, Settings and Help. Hover a place to read what it is for. Connections is now Accounts.

#### Shortcuts for places
<!-- gb area=app -->

You can now press Ctrl and a number to open a place, in the order of the rail. Cmd and a number still switch workspaces. Each place shows its shortcut on hover.

#### One Now pill
<!-- gb area=app -->

The top bar now has one pill with what is running and the limit closest to its cap. Open it to see running sessions, scripts, usage, ports and your iPhone. Today's spend now lives in Impact.

#### Help menu
<!-- gb area=app -->

The dog at the bottom of the rail now opens Guide, What's new, Keyboard shortcuts and Report a bug.

### Improved

#### Tools in one order
<!-- gb area=app -->

Tools now sit in one order: Terminal, Browser, Scripts, Ports and Ask. Monitor is now Ports, and each tool opens as a page and says what it looks at.

#### Ask in Chat
<!-- gb area=app -->

Ask in the side panel is now a Chat conversation, so every question you asked sits in one list.

#### Four session tabs
<!-- gb area=sessions -->

A session now has Overview, Runs, Artifacts and Context. The first crumb takes you back.

#### Answering a question on its tile
<!-- gb area=sessions pr=2552 -->

Each open question now has a tile in Needs you on the Overview, and you answer it there. Anywhere else a question shows its text with Answer, which takes you to the tile. Dismiss a question and Undo brings it back.

#### New session form
<!-- gb area=sessions pr=2550 -->

New session now shows the goal, Pick from Tasks, files and Start. One line under the goal says who works, when it stops and its limit, and Change opens the rest. A new session always starts on the Lead.

#### First task in setup
<!-- gb area=app pr=2550 -->

Setup now ends on Write your first task: type what you want and a Lead plans it. With a task tool connected, you can pick an issue above the field to write its goal in.

#### Runs tab as one list
<!-- gb area=sessions pr=2553 -->

A branch's Runs tab now lists its runs, live ones first, and folds the finished ones under their count. A run that needs you says what to do on its row: Answer, Continue or Start. The tab count shows the runs that need you.

#### Impact in three tabs
<!-- gb area=app -->

Impact now has Overview, Spend and Agents. Shipped and Flow are sections of Overview, with the same numbers.

#### Guide in rail order
<!-- gb area=app -->

Each place now has its chapter in the Guide, in rail order, and the chapter opens with what the place is for.

#### Lead sizing the work
<!-- gb area=agents pr=2540 -->

The Lead now reads the code before it starts anyone. A small change goes to one Implement agent with no plan and no review, and the run ends when that agent is done.

#### Lead messages in the first person
<!-- gb area=agents pr=2541,2545 -->

The Lead now says "I", keeps a decision to one line and an answer to five. It wakes once a step has settled, not after every helper.

#### One card per result
<!-- gb area=agents pr=2543 -->

A result now sits on its row in the turn card with its artifacts under it, and the Lead adds one line per step. The rail shows one row per task. An agent's page shows its task, its model, what it was given and Candidates it weighed. Plain web addresses open as links.

#### Spend for this request
<!-- gb area=agents pr=2539 -->

The Lead page now shows what the current request has cost, counted from your last message. A workspace that never set run rules starts each run with a $5 limit, where the run pauses.

#### Runs on their branch
<!-- gb area=sessions pr=2546,2535 -->

A run now belongs to the branch you picked when it started. Switching or forgetting that branch keeps its earlier runs under it, and a run counts on a branch only when it edited files there.

#### Lighter models for planning and review
<!-- gb area=agents pr=2547 -->

A normal planning step and a large review now run one rung below the top model, so they cost less. A model you pinned to a role still wins.

### Fixed

- Fixed a deleted merged branch staying in the session on the Overview and leaving a Reopen or rebase suggestion. <!-- gb area=sessions pr=2537 -->
- Fixed a step that can't run on the model asked for moving to a lighter model instead of one of the same strength. <!-- gb area=agents pr=2536 -->
- Fixed meeting reports suggesting the quickest model instead of a standard one. <!-- gb area=app pr=2536 -->
- Fixed agents getting a retyped summary instead of the whole report or plan when After the plan is on. <!-- gb area=agents pr=2548 -->
- Fixed the browser panel giving no sign when a page wants you to sign in there, with no way to open it in your browser. <!-- gb area=app pr=2538 -->
- Fixed meeting transcripts reading out of the order the lines were said. <!-- gb area=app pr=2542 -->
- Fixed Meetings in Settings having no way to download the speech model or delete all transcripts. <!-- gb area=settings pr=2544 -->
- Fixed the calendar card opening partly out of view for a late event at the bottom of the week. <!-- gb area=app pr=2549 -->
- Fixed the choice of when a run stops for your go reading differently in Settings, the Lead page and the run menu. <!-- gb area=workflows pr=2552 -->
- Fixed the folder setup offer coming back after an agent had worked in that folder. <!-- gb area=sessions pr=2553 -->

## Goodboy v0.46.0

This release makes the calendar a week you can work in, adds a pen to capture a thought, and keeps your notes and a transcript for every meeting.

This version updates your data in one direction. To go back to 0.45, restore the backup Goodboy made before updating.

### New

#### Week and day calendar
<!-- gb area=app -->

The calendar now shows hours, a line for now and overlapping events side by side, with a month rail and a card that opens on the event. Next up on Home shows your next call and what sits on your board.

#### The pen and Your list
<!-- gb area=app -->

You can now press the pen in the top bar to write a thought, a task or a reminder in plain words. Recent captures sit under the field, and Your list holds everything due, across all workspaces. A reminder you missed while Goodboy was closed lands in Needs you.

#### Meeting page
<!-- gb area=app -->

You can now open a meeting from the calendar or from Meetings to write notes and read its transcript, with you and the call told apart. Copy it as Markdown, or delete one transcript or all of them. A transcript stays until you delete it.

#### Transcribing a call from the chip
<!-- gb area=app -->

You can now press Start transcribing on the call chip, read the notice, and Goodboy writes the call down on your Mac as it runs. Stop keeps it, and Stop and delete drops it. The speech model downloads once in the background, and Settings, Meetings shows its progress.

#### Who said what
<!-- gb area=app -->

A transcript now names the people on the call, and you can name a voice on its first line.

#### Prepare report on a meeting
<!-- gb area=app -->

Prepare report turns a meeting into a summary, decisions and actions with the agent you pick, and only when you press it.

#### Photos for guests
<!-- gb area=app -->

Guests on an event now show their photo from your Contacts, with their reply to the invite.

### Improved

#### Calendar out of Experimental
<!-- gb area=app -->

The Experimental chip is gone from the calendar.

## Goodboy v0.45.1

This release lets you hide, move and resize Home cards, and pick the language a workspace's agents answer in.

### New

#### Home card layout
<!-- gb area=app pr=2473,2480 -->

You can now hide a Home card and bring it back from the Hidden row, drag a card to move it, or drag its corner to resize it. Home saves your layout for each workspace.

#### Agent language
<!-- gb area=agents pr=2483 -->

A workspace can now pick the language its agents answer in, under Every run, Agents. Auto follows the language you write in.

### Improved

#### Messages and marks in the Agents rail
<!-- gb area=agents pr=2478,2482 -->

Your messages now sit under the agent they were sent to, and permissions, plans and reports show as small marks on the agent.

#### Provider in routing reasons
<!-- gb area=providers pr=2486 -->

A routing reason now says why a model was chosen and names its provider and rank.

### Fixed

- Fixed the calendar losing its connection. <!-- gb area=app pr=2488 -->
- Fixed a dropped calendar connection offering no Retry or Reconnect. <!-- gb area=app pr=2488 -->
- Fixed the calendar ignoring reminder times written in plain words. <!-- gb area=app pr=2488 -->
- Fixed dock heads showing more than one tool row. <!-- gb area=app pr=2489 -->
- Fixed merged tools in a dock slot refusing to switch. <!-- gb area=app pr=2489 -->
- Fixed the needs-you count differing between the rail, the Home page and the Board. <!-- gb area=sessions pr=2481 -->
- Fixed a stopped run or failure leaving its card and the bell on screen. <!-- gb area=sessions pr=2481 -->
- Fixed a stopped run or Lead still asking after it recovered. <!-- gb area=sessions pr=2476 -->
- Fixed drop pills crowding each other on a narrow panel. <!-- gb area=app pr=2475,2477 -->
- Fixed drop pills being hard to read with forced colors. <!-- gb area=app pr=2475,2477 -->

## Goodboy v0.45.0

This release adds a Calendar place, a chip that opens before each call, and reminders that land in Needs you.

This version updates your data in one direction. To go back to 0.44, restore the backup Goodboy made before updating.

### New

#### Calendar place
<!-- gb area=app pr=2474 -->

Calendar now sits on the rail between Chat and Connections. Today lists each meeting with its time and state, and Week shows the working week as a grid. A meeting opens its panel with Join call, Copy link and the sessions that need you before it.

#### Connecting your calendars
<!-- gb area=integrations pr=2474 -->

You can now connect the calendars on this Mac or paste a calendar link. Each calendar shows, shows as Busy only, counts as Focus or hides.

#### Chip before each call
<!-- gb area=app pr=2474 -->

Five minutes before a call with a link, a small chip now opens over every app with Join call and who needs you. During the call Goodboy holds its notices, and the chip lists what you missed when it ends.

#### Reminders
<!-- gb area=app pr=2474 -->

You can now type a reminder on the Calendar page, or ask for one when CI is green from a pull request menu. A reminder that comes due lands in Needs you, where you can snooze it or mark it done.

## Goodboy v0.44.1

This release opens each workspace on a Home page, shows comments in the diff with their state, and lets your iPhone see every workspace.

### New

#### Home page for each workspace
<!-- gb area=app pr=2462,2464,2465,2467 -->

A workspace now opens on Home, the first door of the rail, with cards for what needs you, what runs, usage, spend and tasks. A session closes back to Home with one button.

#### Asking about the workspace
<!-- gb area=app pr=2469 -->

Ask now works on Home, the Board and every screen with no session. Your question starts a Chat thread for the workspace.

#### iPhone with every workspace
<!-- gb area=app pr=2470 -->

Your iPhone now sees every workspace, shows what the Lead is asking, and can start the next step it proposes.

### Improved

#### Comments in the diff
<!-- gb area=review pr=2461 -->

The diff now shows your comments and the reviewers' under their line, with their state. The file list counts the open threads per file.

#### Tools open between screens
<!-- gb area=app pr=2460,2463,2466 -->

A tool opened on the Board or in a session now stays open when you move on, and the Terminal follows the session you are in. Tools open in the dock beside the Overview.

#### State and action on a branch row
<!-- gb area=sessions pr=2449,2459 -->

Each branch row now says its state in one word and offers the one button that fits it. The word opens a card with the merge order of branches that share files.

### Fixed

- Fixed Rebase from Next skipping the branch choice. <!-- gb area=sessions pr=2455 -->
- Fixed Fix comments missing some open comments in its count. <!-- gb area=review pr=2457 -->
- Fixed Fix comments listing comments without their text. <!-- gb area=review pr=2457 -->
- Fixed Fix comments starting the fix on another branch than the comment's. <!-- gb area=review pr=2457 -->
- Fixed a comment opening on another branch. <!-- gb area=review pr=2458 -->
- Fixed the form that starts a run from comments reading out of order. <!-- gb area=review pr=2456 -->
- Fixed cards whose agent was re-run staying in Needs you. <!-- gb area=sessions pr=2472 -->
- Fixed sessions whose branch is merged or closed staying in Needs you. <!-- gb area=sessions pr=2472 -->
- Fixed the dock count of other workspaces including cards that had left Needs you. <!-- gb area=sessions pr=2472 -->

## Goodboy v0.44.0

This release shows the Lead's cost in each run, and helps your iPhone find your Mac again after a restart.

### Improved

#### Lead cost and share of a run
<!-- gb area=agents pr=2429,2439 -->

Each run now shows the Lead's own cost beside the run total, and warns when the Lead takes too big a share.

#### Element selection in the Browser
<!-- gb area=app pr=2437 -->

You can now select an element on a Browser page (⌘⇧C) and add it, with a note, to the session's message box.

#### Skipped models
<!-- gb area=providers pr=2430 -->

Models your account can't run are now skipped, and the work moves to the next model of the same provider.

#### Newer models
<!-- gb area=providers pr=2440 -->

The latest Gemini, GPT, Fable, Kimi and DeepSeek models now join the pickers.

#### iPhone finds your Mac again
<!-- gb area=settings pr=2435 -->

The iPhone now finds your Mac again after a restart, and pairing shows a code to check on both screens. Going back to 0.43 means pairing the iPhone again.

#### Site data list in the Browser
<!-- gb area=app pr=2451 -->

Show site data now lists the sites that keep data in the Browser and clears the ones you pick (macOS 14 or later).

#### iPhone page in Settings
<!-- gb area=settings pr=2447 -->

Settings, iPhone now walks you through pairing, and a phone icon next to the bell shows whether your iPhone is connected.

#### Board lane names
<!-- gb area=sessions image=board-lanes pr=2432 -->

Board lanes now read Open, Running, In review, Done and Archive.

#### Dock drag labels
<!-- gb area=app pr=2428 -->

Dragging a dock panel now shows one small floating label per place.

### Fixed

- Fixed the bell and its toasts showing the same problem more than once. <!-- gb area=inbox pr=2438,2443 -->
- Fixed the bell and its toasts keeping problems that were already settled. <!-- gb area=inbox pr=2438,2443 -->
- Fixed closing a toast losing its notice in the bell. <!-- gb area=inbox pr=2438,2443 -->
- Fixed Clear site data in the Browser leaving the sites a page signs in through. <!-- gb area=app pr=2441 -->
- Fixed helpers started by the Lead ending without a result. <!-- gb area=agents pr=2434 -->
- Fixed code questions not going to a Scout. <!-- gb area=agents pr=2426 -->
- Fixed the Lead running on a model other than the one you saved for it. <!-- gb area=agents pr=2426 -->
- Fixed the Now section listing an agent more than once. <!-- gb area=sessions pr=2448 -->
- Fixed other windows showing stale questions, drafts and unread rows until a reload. <!-- gb area=sessions pr=2442 -->
- Fixed dock panel heads showing a leftover back button. <!-- gb area=app pr=2427 -->
- Fixed Ask suggesting questions it can't answer. <!-- gb area=sessions pr=2425 -->

## Goodboy v0.43.2

This release lets you move dock panels with the keyboard and drag any tab out of a folded cell.

### Improved

#### Moving dock panels by keyboard
<!-- gb area=app pr=2421 -->

You can now move a dock panel with the keyboard: Tab reaches its head, Enter or Space lifts it, the arrows step through the places in screen order, Enter drops it and Esc cancels. Each step is read aloud, and focus lands on the moved panel.

#### Dragging a tab from a folded cell
<!-- gb area=app pr=2421 -->

When a narrow window folds tools into one cell, every tab now drags on its own and moves only that tool. On a very narrow window one tool lies over the page and the others become its tabs. A new session starts from the last layout you left.

### Fixed

- Fixed the Lead asking before reading your projects. <!-- gb area=agents pr=2416 -->
- Fixed a permission you allowed for the session being asked again. <!-- gb area=agents pr=2416 -->
- Fixed Full access runs still asking for permission. <!-- gb area=agents pr=2416 -->
- Fixed permission asks that didn't say whether the agent wants to edit, read or run a command. <!-- gb area=agents pr=2416 -->

## Goodboy v0.43.1

This release turns the Network tab into a request table, lets you merge dock tools into tabs by drag, and clears one site's data in the Browser.

### Improved

#### Network request table
<!-- gb area=app pr=2406 -->

Network now lists each request with its method, path, status, type, size, time and a bar. Filter by type or Failed only, search, and open a request to read its headers, payload, response and timing. Send request hands it to the agent you name.

#### Merging dock tools into tabs
<!-- gb area=app pr=2405 -->

Drag a tool by its head and drop it on Merge to make it a tab of the panel under the pointer, or on Place left, right, above or below to put it beside. Hold Option over Merge to swap the two, and drag a tab by its name to move that tool alone.

#### Clear site data in the Browser
<!-- gb area=app pr=2415 -->

On macOS, More now has a Clear site data row that removes the cookies and storage of the page you view, then reloads it. Shift-click Reload or ⌘⇧R reloads without the cache.

On Windows and Linux the row reads Clear browser data and clears the whole workspace. Settings, Projects clears the browser data of a workspace.

### Fixed

- Fixed agents answering in a language other than the one you write in. <!-- gb area=agents pr=2413 -->
- Fixed the agents list showing notes you didn't write. <!-- gb area=agents pr=2417 -->
- Fixed messages not reaching an agent after its folder was cleaned up. <!-- gb area=agents pr=2418 -->
- Fixed images you attach to a message not reaching the agent. <!-- gb area=agents pr=2418 -->
- Fixed being unable to delete a merged branch open in a clean worktree. <!-- gb area=sessions pr=2411 -->

## Goodboy v0.43.0

This release lets you pick an element on the page for your agent, keep all five tools in the dock at once, and give a paired phone its own rights.

### New

#### Element picker
<!-- gb area=app pr=2389 -->

You can now select an element in the Browser address row, or press ⌘⇧C, then click the element you mean. A note asks what should change, and Add to message puts the element's file line and its picture into the draft for the agent you name. Shift-click adds up to four.

#### Page errors in their own tab
<!-- gb area=app image=page-errors pr=2398 -->

A red count shows in the Browser address row only while the page has an error. A click opens an Errors tab that groups the same error once, with its count, its first and last time and its stack. Send one group or all of them to an agent.

#### Scripts and Ask in the dock
<!-- gb area=app image=desk-grid pr=2404,2399 -->

Scripts and Ask now open as cells of the dock beside Terminal, Browser and Monitor. They fold, stack and drag by their head like the others, and the dock holds four columns of two, so all five tools can be open at once. Every panel opens with the same head.

Going back to 0.42.1 shows the default dock layout.

#### Phone rights
<!-- gb area=settings pr=2390,2391,2392,2394,2396,2397,2403 -->

A paired phone can now answer questions, approve plans, answer permission asks, raise limits, and stop or continue a run. With the right switched on it can also start a session and merge a pull request or a list of them in order. Settings, iPhone sets the networks and the rights of each phone.

Going back to 0.42.1 shows no paired phones, so pair them again.

### Improved

#### Folding tools in the dock
<!-- gb area=app pr=2402 -->

When you open more tools than fit, the one you used least now folds into a tab of its neighbor. A toast says what folded and offers Undo, and a wider window brings the columns back. On a very narrow window one tool lies over the agent.

### Fixed

- Fixed Monitor mixing its columns in a narrow panel. <!-- gb area=app pr=2402 -->
- Fixed Monitor losing its last data when a scan fails. <!-- gb area=app pr=2402 -->
- Fixed long branch names in the Scripts groups hiding what tells two branches with the same start apart. <!-- gb area=scripts pr=2399 -->

## Goodboy v0.42.1

This release puts Browser tabs in one row, opens Console and Network in a dock you place, and puts Needs you at the top of Running on the Board.

### Improved

#### Browser tabs in one row
<!-- gb area=app pr=2385 -->

The Browser head is now one row, with Back, Forward and Reload first, then your project pins, the session's tabs and New tab. The tab you view is the address: click it or press ⌘L to type a new one.

On the Browser page, the session groups are labels in the same row, and a click folds a group.

#### Console and Network dock
<!-- gb area=app pr=2388 -->

Console and Network now open in one dock under the page or beside it. The icon in the dock head moves it to the other side, and its edge resizes it. Side and size are kept for the Browser pane and the Browser page separately.

A click on a Network row opens the request, with its method, path and status, and a back arrow to the list.

#### Needs you in Running on the Board
<!-- gb area=sessions pr=2362 -->

A session that needs you now sits at the top of Running, the oldest wait first, with a yellow line at its left edge and its wait on the card. Sessions that only run follow with a blue line. The Board badge in the rail still counts what needs you.

The top bar no longer says Needs you, and Sessions shows a small yellow dot while one needs you.

#### Needs you section on the Overview
<!-- gb area=sessions pr=2379 -->

Needs you is now a section head like Next, Projects and Activity. Each item is one row: the reason, who and where and how long ago, and its verbs at the right end. The first row keeps the one filled button.

#### Marked agent in the Agents column
<!-- gb area=agents pr=2383 -->

The Agents column of the Lead page is now an indented list: the Lead first, then one line per agent with a role mark tinted by its state, its brief, its state and its cost. The agent you view is marked on its row.

Folded, the column shows the same list as a strip of marks, each one opening its agent.

### Fixed

- Fixed Ask missing from the foot of the Overview. <!-- gb area=sessions pr=2381 -->
- Fixed Ask opening beside only part of the page. <!-- gb area=sessions pr=2381 -->
- Fixed Ask answers showing code blocks and tables as plain text. <!-- gb area=sessions pr=2381 -->
- Fixed a branch row on the Overview not opening its own page. <!-- gb area=sessions pr=2380 -->
- Fixed a branch row's run count missing runs that worked there. <!-- gb area=sessions pr=2380 -->

## Goodboy v0.42.0

This release makes the Lead follow a workflow as a guide and stop on a failed first check, and gives New session and Start run one launcher.

This version updates your data in one direction. To go back to 0.41, restore the backup Goodboy made before updating.

### New

#### Workflow guide for the Lead
<!-- gb area=workflows image=hold pr=2374,2375,2363 -->

A Lead run that follows a workflow now reads its first check and its stop rule on every turn, and no agent writes code before the Lead reports the first check. Refactor, Plan and ship and Fix a bug come with a check and a stop rule of their own.

When the check fails, the run stops on one card. Switch to the suggested workflow starts a new run with what the Lead found and stops this one, Continue with keeps the workflow, and Stop the run ends it. On the Board the stopped run is one card that opens on this choice.

Usual steps, under the Lead page header, marks each step done, running, skipped, added or moved. Workflows counts these runs too, and their row opens the Lead.

### Improved

#### One launcher for New session and Start run
<!-- gb area=sessions image=launcher pr=2376 -->

New session and Start run now draw the same launcher. Pick The Lead plans it, with a Workflow pill that starts on Auto and names the likely workflow, or One agent, with a Role pill. Follow a workflow is gone: pick the workflow in the pill.

The settings line reads your Every run values. Where it runs replaces the model pill and says which model the Lead starts on and how it picks helpers, and Change sets the model for this run only. Start says why it is off, such as Write the goal first.

#### Workflow guide editor
<!-- gb area=workflows screen=workflows pr=2377 -->

You can now create and edit a workflow on one page, as a guide for the Lead. New workflow and Duplicate workflow open it with your Every run values, and nothing is saved until you press Create workflow.

Each row in the list says when to use that workflow and offers Duplicate workflow.

#### Settings grouped by what you came to change
<!-- gb area=settings screen=settings/app image=settings pr=2361 -->

This Mac now holds Look and alerts, Editor, terminal, git, Keyboard shortcuts, Storage and search, and Backup and reset. This workspace holds Projects, About you, Models, Permissions, Branches, and Replies and commits. Searching General or Advanced still finds their rows.

The Runs page is gone. Run defaults, the Lead and role models and the edit mode new sessions start in now live in Workflows, under Every run.

#### Model and reason on each agent's page
<!-- gb area=agents pr=2352 -->

An agent's page now names its provider, model, effort and step size, with one line on why it runs there: the Lead's own words when the Lead picked it, or the reason your Provider priority gave. When a guard moved the Lead's pick, the line names the cause and quotes the Lead.

Candidates it weighed lists the models the pick looked at, with your order, the room each had left and its recent load. The ones it could not use are struck through with the reason.

#### Redrawn icons and larger rail logo
<!-- gb area=app pr=2370 -->

The app's icons are redrawn as one set, and Ask and Chat now have icons of their own. The Goodboy logo at the foot of the rail is larger.

### Fixed

- Fixed Impact's Agents tab losing the pinned mark on a turn after you removed the pin. <!-- gb area=providers screen=impact pr=2373 -->
- Fixed Impact's Agents tab leaving out fallback and best candidate turns. <!-- gb area=providers screen=impact pr=2373 -->

## Goodboy v0.41.3

This release shows what needs you as cards on the Board, opens Ask beside the session, and lets the Lead pick each helper's model.

### New

#### Agents tab in Impact
<!-- gb area=providers screen=impact pr=2345 -->

Impact now has an Agents tab: which roles worked, on which models, at which effort and for what cost. Open a role to see its models with their turns, cost and failed turns. Pinned by you is the share of turns on a model you pinned.

The cost counts agent turns only, so it is lower than Spend, which also counts chat and background tasks.

### Improved

#### Needs you cards on the Board
<!-- gb area=sessions pr=2355 -->

A row of cards above the lanes now shows each session that waits on you, the oldest first, with the same count as the places rail. A click opens the session at the question, plan or run that needs you. A session with two questions is one card.

The Queue view and the Needs you lane are gone, so each session shows once. Merge 2 in order sits in the In review lane head when approved pull requests have green checks.

#### Ask beside the session
<!-- gb area=sessions pr=2337 -->

Ask is now a pane beside the page, and it stays while you move between Overview, Runs, Artifacts and Context. Ask in the right rail or ⌘L opens it, and Esc closes it. On a narrow window it lies over the right of the page.

Earlier lists your last five threads, and answers show bold text, code and lists, with agents and files as links.

#### Lead picks each helper's model
<!-- gb area=agents pr=2342,2346 -->

The Lead now picks the provider and model of each helper from the providers you turned on, instead of starting every helper on the first in your order. When its pick can't run, the helper starts on the best model left and its reason says why. A Reviewer prefers a different model family from the helper that wrote what it reads.

A pinned role keeps its pin. A queued helper whose provider went off, ran out or is cooling down starts on another model when its turn comes. A helper you continue keeps its model, and the model in the message box sets the Lead only.

#### Provider priority in Models
<!-- gb area=providers pr=2348,2329 -->

Models settings now show Provider order and one Provider priority rule, in place of the Skip a provider near its limit switch. By order, your order wins and a provider at 80% of its limit goes after the rest. By load, the provider with the most room left wins.

Steps and helpers follow the rule unless the Lead picked one that can run, and new workspaces start on By order. Room right now shows how much of its limit each provider used, Never picked lists what a pick can never land on, and Last 5 hours counts each provider's agents. Open a role to see its candidates and the one the rule picks.

#### Workflow steps on the best candidate
<!-- gb area=workflows pr=2351 -->

Workflow steps now pick their model from the same candidates as the Lead's helpers, by your Provider priority, and By load spreads one run across providers. A waiting step moves off a provider that went off, ran out or is cooling down before it starts.

A Reviewer step prefers a different model family from the step that wrote the code, and keeps the same family only when nothing else can run.

#### Every run tab in Workflows
<!-- gb area=workflows screen=workflows pr=2354 -->

Workflows now has an Every run tab, between Workflows and Saved steps, with what every new run starts with: stops for your OK, the limit, guidance, reply length, the models of the Lead and each role, and parallel agents. It writes the same values as Settings, so a change in one shows in the other.

#### Close branch asks about the folder
<!-- gb area=sessions pr=2336 -->

Close branch in a project's menu is now red and asks first, right beside it. A clean branch offers Keep the folder or Remove the folder. A branch with uncommitted changes or commits not pushed keeps its folder. The branch and its pull request stay either way.

New branch sits in the project head, next to Unmount. Unmount waits until the project's branches are closed, and its tooltip says so. Mount a folder is now Mount a project, and every tile shows its diff and run counts without a switch.

#### Quieter marks in activity and notifications
<!-- gb area=review pr=2344 -->

Pull request activity and Notifications now draw each event on the quiet mark Activity uses. Failing checks and errors are solid red, a thread that needs you and a warning solid amber, a passing check a bare check. Each age sits in its own time column.

### Fixed

- Fixed the Lead failing to start helpers on Cursor and Codex. <!-- gb area=agents pr=2356,2357 -->
- Fixed the Lead not reading a PDF or any other file attached to your message. <!-- gb area=agents pr=2360 -->
- Fixed a queued message losing its files when you edit it. <!-- gb area=agents pr=2360 -->
- Fixed Tasks rows not lining up across groups. <!-- gb area=inbox pr=2334 -->
- Fixed status and priority marks in Tasks showing no meaning on hover. <!-- gb area=inbox pr=2334 -->
- Fixed a task title being cut instead of wrapping. <!-- gb area=inbox pr=2334 -->
- Fixed the session Overview not naming the ticket the session came from. <!-- gb area=sessions pr=2347 -->
- Fixed a shell chore going to the wrong helper. <!-- gb area=agents pr=2350 -->
- Fixed a Scout needing an Implementer to read a pull request's head commit and checks. <!-- gb area=agents pr=2350 -->
- Fixed Older plan runs and Models in older plan runs showing in Models when the workspace has no plan run. <!-- gb area=providers pr=2329 -->

## Goodboy v0.41.2

This release shows each model an agent ran on and its effort in the agent card, and makes the Goodboy mark on the rail open What's new.

### Improved

#### Models and effort on the agent card
<!-- gb area=agents pr=2323 -->

You can now rest on an agent's role mark in Activity to read its task in full, its state with the time, and one line per model it ran on with the provider's mark and a small effort meter. Its start, tokens and cost close the card.

#### What's new from the Goodboy mark
<!-- gb area=app pr=2326 -->

The Goodboy mark at the foot of the rail now opens What's new. A dot on it says the installed release has notes you have not read, and opening them clears it.

#### Quieter step marks in Activity
<!-- gb area=sessions pr=2322 -->

The session overview, the Activity page and the run page draw each step on a quieter mark. A finished step is a bare check, and only Needs you and Failed are solid discs, so they stand out in a long log.

#### Browser address suggestions
<!-- gb area=sessions pr=2321 -->

Focusing the address bar lists nothing. Type, and suggestions now float under the address row without moving the page: Open, matching tabs and visited pages that match your words, up to six.

Drag the Browser by its address row to place it on the Desk, like the other tools.

### Fixed

- Fixed a quick double click on a suggestion in Ask asking the same question twice. <!-- gb area=sessions pr=2325 -->
- Fixed a Board hover card coming back after you returned from a session, sometimes stuck over the rail. <!-- gb area=sessions pr=2320 -->
- Fixed a failing source in Tasks showing its notice over the group title. <!-- gb area=inbox pr=2321 -->
- Fixed tool heads on a narrow Desk overlapping. <!-- gb area=sessions pr=2321 -->
- Fixed Browser tabs showing more than one selected state. <!-- gb area=sessions pr=2321 -->
- Fixed the console lacking its own icons. <!-- gb area=sessions pr=2321 -->
- Fixed a Browser tab logging a notification permission error in its console when a page loads. <!-- gb area=sessions pr=2321 -->

## Goodboy v0.41.1

This release makes an archived session keep its branch and pull request, and stops a merged pull request offering review moves.

### Fixed

- Fixed an archived session showing Not on a branch. <!-- gb area=sessions pr=2318 -->
- Fixed Restore on an archived session not bringing back the worktree of each open pull request on the same branch. <!-- gb area=sessions pr=2318 -->
- Fixed Restore giving no reason when a worktree could not come back. <!-- gb area=sessions pr=2318 -->
- Fixed Next offering Review the changes, Fix review conversations or a retry once a pull request is merged or closed. <!-- gb area=review pr=2318 -->

## Goodboy v0.41.0

This release adds a Board queue of what waits on you, an overview that reads top to bottom, and a Desk with your tools beside the session.

This version updates your data in one direction. To go back to 0.40, restore the backup Goodboy made before updating.

### New

#### Board queue
<!-- gb area=sessions image=queue pr=2297,2308 -->

The Board now opens on Queue, with Stages one click away in its head. Needs you lists every question, permission, plan and failed check across your sessions, oldest first. Click a row or press Enter to open the session where it waits, or put it off with Not now or the S key, with Undo.

Running shows one row per agent with what it is doing right now. Space opens a peek with its last steps and a field to message it.

#### Merging ready pull requests in order
<!-- gb area=review pr=2302,2290,2305 -->

Ready to merge on the Board lists approved pull requests with green checks and proposes an order: the smallest change first, and a branch before the one that builds on it. Tick rows and press Merge 2 in order. Goodboy merges them one at a time, updates the next branch when an earlier merge landed, and stops at the first one it can't merge, saying why.

When two sessions change the same file, an Overlaps chip on their rows names the file, proposes which to merge first and offers Message both Implementers. Merge when green in the branch menu hands a GitHub pull request to GitHub to merge once its checks pass.

#### Desk with tools beside the session
<!-- gb area=sessions image=desk pr=2291,2299,2300,2301,2295,2307 -->

Open Terminal, Browser, Scripts, Ask or Monitor from the right rail in a session and the page splits: the overview becomes a column on the left, and the tools fill the rest, up to two columns of two. An agent and its pull request open together, so you can read a failing check while you watch the agent that fixes it.

Close the last tool and the whole overview comes back, with Reopen. Each session keeps its own tools. Leaving parks them, terminals keep running, and coming back brings them back as you left them.

#### Asking the session what it is doing
<!-- gb area=sessions pr=2282 -->

You can now ask the session what it is doing from the Ask line at the foot of the overview. What are you doing? and What is left? answer from the session itself at no cost. Any other question is one Ask turn with its cost, and Open in Ask continues it in the Ask panel. From an answer, Message the Implementer queues a message without interrupting it.

#### Send to Lead for a failed check
<!-- gb area=agents pr=2296 -->

A failed check on the overview now offers Send to Lead. When one open Lead fits it takes one click, with several you pick one, and with none it reads Start new Lead. The move then turns into a quiet row that says when the Lead has read it, with Edit and Undo. Review comments offer Send to Lead too, with the file, the lines and the replies attached.

#### Terminal per worktree with its own port
<!-- gb area=scripts pr=2298,2290,2267 -->

The Terminal panel now has one tab per worktree, named after its project. Above the prompt it suggests one command, such as the failing test of a check or the install a changed lockfile needs, with Run or Add to prompt. A command that migrates, deploys or deletes, or that comes from a log, is typed in and waits for you to press Enter.

Terminals and scripts in a worktree get a port of their own, so two worktrees of one repository no longer start their dev servers on the same port. Scripts also finds Make targets, just recipes, Cargo aliases and Python project scripts.

#### Worktree list on each project
<!-- gb area=storage image=worktrees pr=2293 -->

Worktrees on a project block now lists every worktree of that project, from every session, with its branch, size and state, such as Clean, 2 ahead or Unsaved changes. Remove one from its row with Undo, or press Remove 2 safe to clear only the folders Goodboy can remove safely. New branch adds a worktree to the session you pick.

#### What each agent receives
<!-- gb area=agents pr=2285 -->

A new card in the Context tab, What Goodboy sends, lists the parts of the shared brief each role gets, each with its size in tokens. Under Context window, each running agent shows how full its context is.

### Improved

#### Overview that reads top to bottom
<!-- gb area=sessions image=overview pr=2284,2276,2292 -->

The overview now reads in one order: a short state sentence per project, Needs you, Now, Next, Projects and Activity. Needs you puts the move waiting on you on top with its reason. Now lists the agents at work and what each one does. Next holds up to three moves, and Projects shows one block per project with its branches inside. The tiles and group counts are gone.

Next suggests more: run the failing test of a check, run a script a changed lockfile or migration needs, rerun a check that timed out, ask a quiet Implementer what blocks it, and remove a worktree once its pull request merged. Enter runs the move in front, J and K move between moves, and S puts one off.

#### Failing check logs in place
<!-- gb area=review pr=2286 -->

A branch row now opens the tab its state names: Checks when a check fails, Comments when changes are requested, Commits for a conflict. Its chip names the first failing check. On Checks, a failing GitHub Actions check shows the end of its log under its name, with Open on GitHub for the rest.

#### Activity page with filters
<!-- gb area=sessions pr=2288,2267 -->

Open activity on the overview now opens the full log as a page of its own, and Back returns to the overview. Filter it by kind (Agents, Branches, Checks, Scripts, Context) or by project. Script runs show there with their result and project, and they stay after a restart.

#### Current action on Board cards
<!-- gb area=sessions pr=2287,2266,2304 -->

A Board card, its hover card, the Now rows and Sessions now say what the agent does right now, such as Running pnpm test in payments-api. Each row in Sessions also counts what waits on you in that session.

#### Mounting and unmounting projects with Undo
<!-- gb area=sessions pr=2289,2309 -->

Mount a folder at the head of Projects adds a folder an agent asked for, a folder of the workspace, or a new one, with Undo. Unmount takes the place of Remove from session, asks whether to keep the files or remove the worktree, and offers Undo.

#### Arranging panels by dragging
<!-- gb area=app pr=2270,2263 -->

You can now drag a panel by its head to put it left, right, above or below another, or to swap the two. Move Terminal panel in Search or run does the same from the keyboard, and Reset panel layout puts everything back with Undo. A plan or diff panel shrinks to sit beside the page before it covers it.

#### Keyboard moves in every list
<!-- gb area=app pr=2279 -->

In Chat, Runs, Artifacts, Workflows, Terminal and Monitoring, J and K now move between rows and Enter opens the one in focus. The slash key jumps to the search of the list, on any keyboard layout.

#### Limits for Leads and their agents
<!-- gb area=agents pr=2262 -->

A Lead with a spend limit now runs until it reaches that limit, not until a count of returns. An agent of a Lead has no 30 minute deadline: it waits on a question as long as you need, and reads Needs you after 30 minutes without output. Leads use the same state words as every other row: Running, Needs you, Idle, Stopped and Done.

#### A failed check wakes its Implementer
<!-- gb area=review pr=2281 -->

While a check runs, Goodboy now reads its pull request more often, so the result shows sooner. When a check fails, the Implementer working on that worktree gets one message asking for a fix, and nothing is pushed for you.

#### Retry for failed actions
<!-- gb area=app pr=2261,2272,2273 -->

A one-click action that fails now leaves its row as it was and adds one line to the bell with Retry. Several failures of one action fold into one line with a count. A page that fails to load names what it could not load, with Retry and Details, and waiting shows skeleton rows instead of the word Loading.

#### Stop without asking, with Continue
<!-- gb area=agents pr=2271,2264 -->

Stop all running agents, Stop run and Stop drafting no longer ask first, and their toast offers Continue for the agents that stopped. Archive run and Remove limit act at once with Undo. The session right click folds its rows into Open and Copy submenus.

### Fixed

- Fixed a screenshot dragged straight from a screenshot tool onto a message box not attaching. <!-- gb area=sessions pr=2310 -->
- Fixed a file that can't be read giving no reason. <!-- gb area=sessions pr=2310 -->
- Fixed Write review going to the first pull request of the session instead of the branch on screen. <!-- gb area=review pr=2259 -->
- Fixed Remove from session in a project menu often doing nothing. <!-- gb area=sessions pr=2269 -->
- Fixed Mark all as read in the bell clearing more than the list you look at. <!-- gb area=inbox pr=2278,2254 -->
- Fixed a failed switch of workspace scope losing the list you had. <!-- gb area=inbox pr=2278,2254 -->
- Fixed Impact showing 0 for a figure that failed to load. <!-- gb area=app screen=impact pr=2254 -->
- Fixed the session hover card covering the submenus of a right-click menu. <!-- gb area=sessions pr=2254 -->
- Fixed a long menu or popover being cut off by the window. <!-- gb area=app pr=2256 -->
- Fixed a message sent before a chat finished loading dropping the earlier turns. <!-- gb area=sessions pr=2251 -->
- Fixed a failed stop, save or delete losing your draft. <!-- gb area=sessions pr=2251 -->
- Fixed archiving a chat in Chat without one toast offering Undo. <!-- gb area=sessions pr=2258 -->
- Fixed the chat below not taking the place of an archived chat. <!-- gb area=sessions pr=2258 -->
- Fixed a first visit to Chat not opening a new chat. <!-- gb area=sessions pr=2258 -->
- Fixed Esc twice in the Chat or Ask box not stopping the reply. <!-- gb area=sessions pr=2260 -->
- Fixed list pages each laying out their head differently. <!-- gb area=app pr=2268 -->
- Fixed the Goodboy mark at the foot of the rail acting as a button. <!-- gb area=app pr=2275,2306 -->
- Fixed Settings showing Typed requests under Models, a switch that changed nothing. <!-- gb area=settings pr=2257 -->

## Goodboy v0.40.2

This release brings the live demo and every guide picture onto the new frame.

### Improved

#### Live demo on the 0.40 app
<!-- gb area=app image=demo-chapter-end pr=2247 -->

You can now watch the live demo on the Goodboy site in the 0.40 frame. When a chapter ends, its result stays on screen for a moment, then the next chapter opens by itself, and the last one leads to Get Goodboy. A finished chapter plays again from its row in the chapter list.

#### Guide pictures from the 0.40 app
<!-- gb area=app pr=2248 -->

Every picture in the feature guide and the README now shows the 0.40 frame, in dark and light. The guide text matches the app again.

### Fixed

- Fixed Add comment turning into a draft by itself, Approve showing a permissions error and hints covering the side rails in the live demo. <!-- gb area=app pr=2247 -->

## Goodboy v0.40.1

This release lets a Lead keep going without a hidden time limit and hand work to as many agents as it needs.

### Improved

#### Queued agents for a Lead
<!-- gb area=agents pr=2244 -->

A Lead can now hand work to as many agents as it wants. Four run at once, and the others wait under Queued and start by themselves when a running one ends. Stop clears the queued ones too.

### Fixed

- Fixed a Lead conversation getting blocked for good, with Retry doing nothing. <!-- gb area=agents pr=2244 -->
- Fixed a Lead being refused after 6 hand overs in one turn, or after 10 refused hand overs in a conversation. <!-- gb area=agents pr=2244 -->

## Goodboy v0.40.0

This release brings a new frame with places on the left, tools on the right and your sessions one key away.

This version updates your data in one direction. To go back to 0.39, restore the backup Goodboy made before updating.

### New

#### Sessions in the top bar
<!-- gb area=sessions image=sessions -->

You can now find a session by title or project from Sessions at the left of the top bar, or with `⌘B` from anywhere. Pinned sessions come first, then Needs you, Running, In review and Building, each with its count.

After the update, a card under Sessions says where your sessions went, and it closes the first time you open Sessions.

The sidebar list is gone. The Board still holds every session, and Board in the left rail opens it.

#### Narrow left rail
<!-- gb area=app image=shell -->

A narrow rail on the left now holds the workspace mark, New, then Board, Tasks, Workflows, Chat, Connect and Impact, with Settings, Report and the Goodboy mark at the foot. An amber number on Board counts the sessions that need you, and a dot on Tasks marks new tasks.

With an update waiting, the Goodboy mark reads Update and shows the download percent. A failed download shows an alert on the mark.

#### Tools rail
<!-- gb area=app image=tool-rail -->

The tools rail at the right edge of every page now holds Terminal, Browser, Scripts, Ask and Monitor. A click opens the tool to its left. Monitor is now a panel with the ports in use, and Open full page still makes it a page.

Open more tools and they share the space, up to four in two columns of two. `F6` moves between page and panels, and `⌘⇧W` closes the focused one. Each session keeps its layout and brings it back.

### Improved

#### Fix progress on the row you clicked
<!-- gb area=review image=check-row -->

A failing check, a review comment or a failed push now shows its agent on the row you clicked. The row reads Starting, then Analyzing or Fixing with the current step and time, with Stop and Open transcript on hover. A dot on Checks or Comments says work goes on while you are elsewhere.

The result lands on the same row with one action, such as Review fix, Push, Retry or Analyze again.

#### Comment fixes on their row
<!-- gb area=review image=fix-run-count -->

You can now point at an open comment and press Fix to fix that comment alone. A ready fix reads Fix ready with Review and Apply, and Review shows the change under the row with Apply, Retry with a hint, Discard and Open changes.

A batch shows one quiet count above the list. Waiting comments read Queued with their place, and each comment keeps its result on its row.

#### Fix status on a failed push
<!-- gb area=review -->

The Push failed card now shows the agent's step and time with Stop and Open transcript. It then reads Pushed, Stopped or Failed, with one Retry. A stopped fix no longer reads as failed, and the rebase card does the same when its push fails.

#### Board in place of the list
<!-- gb area=sessions image=board -->

You can now rename a session on its Board card, with Retry when the save fails. Up and Down move through a lane, and Shift with them selects several. The Board header keeps the one session filter: sort, project and Mark all as read.

#### Narrow window layout
<!-- gb area=app -->

In a window narrower than 1100 pixels, both rails now show icons only, with their names on hover. A narrow tool still sits beside the page, and the Browser lies over it.

### Fixed

- Fixed opening a Browser tab before its page had an address. <!-- gb area=app -->
- Fixed a ready plan reading Updating while a new Planner only waited for your go. <!-- gb area=agents -->

## Goodboy v0.39.2

This release lets a comment that asks for a rework start a run, and lets the Lead close what it no longer needs.

### New

#### Start a run from a comment
<!-- gb area=review image=comment-run-start -->

You can now start a run from a comment that asks for a rework. Start a run sits next to Reply and opens the form with the goal written from the comment. It works for your own notes and for comments from GitHub, GitLab and Bitbucket.

The comment reads In a run with the run's state and Open run, and the run's page names the comments it came from. Pick more comments from the branch to start with several, or use Add to the run while it works.

When the fix agent finds a comment is bigger than one change, it reads Needs a run and Start a run is its main button.

#### Lead closing agents and plans
<!-- gb area=agents -->

The Lead can now close an agent, skip it or discard it, and do the same with a plan. The Agents list shows what the Lead did with the reason, and a discarded agent leaves the list.

When plan approval is Ask first, the dock reads The Lead wants to drop plan v1, with Drop plan v1 next to Approve.

### Improved

#### Plan changes from the dock
<!-- gb area=agents image=plan-dock -->

A message you send while a plan waits now goes to the Lead as changes to that plan. The dock reads Updating plan v1 to v2 and Approve stays off until v2 is ready. If the update fails, you can Retry plan v2 or Keep plan v1.

The composer on a Lead's page reads Message Lead.

#### Remote commits in Push
<!-- gb area=review image=push-check-again -->

When the remote moved while you pushed, the card now leads with Check again and lists the commits that are only there, with author and subject. You can then Force push anyway or Rebase on their commits.

#### Self-settling rebase cards
<!-- gb area=review image=rebase-dismiss -->

A rebase card that no longer applies now settles once the branch is fixed, also after a push or a fetch, and a short line says so. A branch keeps one card, and Dismiss hides it for good. The card sits above the title, so it no longer covers it.

#### Overview branches by project
<!-- gb area=sessions image=overview-branches -->

With branches from two projects, the Overview board now groups them under their project. Each branch tile has the menu of its row in the session rail, from the dots on hover, right click or Shift+F10.

#### Action feedback in place
<!-- gb area=app -->

Request review, Mark all as read, Restart now, Restore on an archived card, Locate folders and Check again on a tool page now show they are working and report a failure in place, with Retry where one helps.

#### Faster big sessions
<!-- gb area=sessions -->

The Overview log of a long session now loads in pages after the first frame and ends in Show 50 older rows, so a session with a very long log opens much faster.

#### One note fix at a time on a branch
<!-- gb area=review -->

A fix for a note now starts from your working tree and keeps your uncommitted edits. It waits while a ready fix on the same branch is applied or skipped, so fixes land one at a time.

#### Scripts on the current branch
<!-- gb area=scripts -->

The Scripts shortcut, the terminal and Search or run now start on the branch, agent or run on screen. On a session with several branches, Search or run asks Run on which branch, with the last used first. The Scripts pane is one list per branch.

#### One icon per session state
<!-- gb area=sessions -->

Each session state now draws one icon in the sidebar, the hover card, the collapsed rail, the Board and Search or run. Where Auto meant the Lead, it now says Lead.

#### Cursor as a reading fallback
<!-- gb area=providers -->

When Claude and Codex reach their usage limits, the Lead's reading agents now run on Cursor. An agent that can't start lists each connected provider with its reason and points to Models in Settings.

#### Popover margins
<!-- gb area=app -->

Menus and popovers now open inside the window and keep 12 pixels from every edge.

### Fixed

- Fixed a branch whose pull request was closed without merging reading Merged on the session board. <!-- gb area=sessions -->
- Fixed long text fields losing the caret from view while you type. <!-- gb area=app -->
- Fixed a message you send landing behind the page header. <!-- gb area=sessions -->
- Fixed Goodboy opening with Goodboy hit an error last time after an update. <!-- gb area=storage -->
- Fixed onboarding with an older Claude CLI giving no Update button. <!-- gb area=providers -->
- Fixed installing a CLI with npm failing when your registry was unreachable. <!-- gb area=providers -->
- Fixed a bug report going nowhere when GitHub refused it. <!-- gb area=app -->
- Fixed two security issues, one in how agents run and one in how terminal history is saved. <!-- gb area=settings -->

## Goodboy v0.39.1

This release adds one stop rule for workflows and the Lead, a Plan row to start a run, and fewer buttons on every session page.

### New

#### Fine-tune one run of the Lead
<!-- gb area=agents image=lead-details -->

You can now open Fine-tune this run, the last row of the Stops menu on a run, to see the Lead details beside the chat, like Terminal and Browser. Each row says Ask first or Go ahead, in three groups: Agents, Git and publishing, and Project. What you change there holds for this run only.

### Improved

#### One stop rule for workflows and the Lead
<!-- gb area=workflows image=runs-page -->

Stops for your OK, on Runs in Settings, now sets how often a new run waits for you: Every step, After the plan or Never. Workflows and the Lead follow the same level.

Fine-tune what the Lead does alone opens the Lead's rows under it. When they differ from the level, the row reads Custom with Reset.

#### Stops menu on a run
<!-- gb area=agents image=stops-menu -->

On a Lead's run, Stops now opens Every step, After the plan and Never, each with one line on what it does. When the run's details differ, it reads Custom and the menu adds Reset to the level. A run never changes the default for new runs.

#### Run settings on the run page
<!-- gb area=sessions -->

The line under the crumbs now reads like a sentence: the state, the spend, then Stops after the plan, Ask first and the limit. Each word opens its own menu, and the action, such as Stop run, sits at the end. The settings panel and its toggle are gone.

#### Plan row on the start field
<!-- gb area=sessions image=start-suggest -->

New session and Start a run now ask for a Plan: The Lead plans it, Follow a workflow or One agent. Follow a workflow picks one and offers Keep its steps as written. The run settings read as one sentence, with Change to open them.

#### Workflow suggestions
<!-- gb area=workflows -->

When your ask matches a saved workflow, the Plan row now says Looks like your workflow, with its name and Use it. The Lead no longer takes it on its own. Use it picks Follow a workflow with that workflow, and Start as is gone from Settings.

#### Runs settings page
<!-- gb area=settings -->

The Run defaults page in Settings is now called Runs and asks one thing per band: When a run stops for you, Spending, Agents and Guidance. Searching Run defaults, Rules, Workflow rules or Start as still finds it.

The Models row and the Moved to Connections row are gone from Settings.

#### Replies and commits settings
<!-- gb area=review screen=settings/workspace/review-replies image=replies -->

Voice now shows a reply preview right under it, then Sign replies and Reply wording, with the two templates closed until you open them. After a reply and Commits end the page.

Attribution line is now Sign replies, Mark thread as resolved is Resolve the thread, and Edit the posted reply is Update the reply after a squash. Search still finds the old names.

#### Branch cleanup in Storage
<!-- gb area=storage screen=settings/app/storage image=storage-branches -->

The branches safe to delete and Recently deleted now sit under Worktrees on Storage, for the workspace you pick there, and Check again reads them again. Settings, Branches keeps Naming and After merge.

#### Fewer buttons on a session
<!-- gb area=sessions image=overview-tiles -->

The session head now keeps New and one menu with Ask about this session, Pin, Refresh, Archive and Delete. The Overview keeps the Branches, Spend and Time tiles. Runs drops its Start a run row, and the agent dock drops its Next row.

New artifact shows only on an empty Artifacts page. On the Board, a card's reason, such as 1 question for you, is now the button that opens it.

#### Quieter Tools rail
<!-- gb area=sessions image=tools-rail -->

Terminal and Browser now show no tab count at rest. The count stays in the tooltip, and a dot shows only when a tab changes, no longer while one runs.

### Fixed

- Fixed an agent the Lead started showing Auto as its starter. <!-- gb area=agents -->
- Fixed the empty Browser giving no hint to type an address or open a link from a run. <!-- gb area=sessions -->

## Goodboy v0.39.0

This release brings a new palette in both themes: blue for what you can press, cyan for what is running, and a light mode without heavy borders.

### Improved

#### Blue for actions
<!-- gb area=app image=new-session -->

Start, Push and every other main button are now blue, and so are the switches you turn on, progress meters, the unread dot and the text you select. Blue says you can act, and cyan says something is going on.

The focus ring has its own stronger blue, so you see at once which field you are typing in.

#### Cyan for running work and information
<!-- gb area=sessions image=overview -->

A running agent, step or run now shows a cyan dot or label on the overview, the Board, the top bar and the run page. Notices that only inform, like a closed branch, and open pull requests use the same cyan.

#### Distinct status colors
<!-- gb area=app image=board -->

Red for a failure, green for a step that passed, amber for waiting on you and purple for merged each keep one meaning. A draft pull request is now gray instead of violet, so it no longer looks merged.

Labels on a colored button or badge read in white, and on amber in dark ink, in both themes.

#### Even agent and workspace colors
<!-- gb area=agents image=run-page -->

Each agent kind and each workspace keeps its own hue, now at the same lightness, so no glyph or tile shouts over the others. Workspace colors stay clear of the status colors, so a workspace tile never reads as a state.

#### Softer edges and grays
<!-- gb area=app image=settings -->

In light mode, box edges are softer and the black drop shadows are gone. Secondary buttons are white with a quiet edge, and menus float on a light shadow. Fields, checkboxes and pickers keep a firmer edge.

In dark mode, the grays are cooler and the glow behind the window is gone.

#### New icons
<!-- gb area=app -->

Every icon in the app is now redrawn in one set with softer, rounder lines. A selected or starred item shows a filled icon.

#### Tools rail counts
<!-- gb area=sessions -->

The counts on the Tools rail now sit on the corner of their icon and never cover the label under it, with 9+ past nine. The selected tool is a soft tile instead of a boxed button.

#### Diff and terminal colors
<!-- gb area=review image=diff -->

Added and removed lines now sit on clear green and red rows, the line numbers have their own shade, and changed words stand out inside a row. Code gets one hue per kind of token.

The terminal draws its colors from the same palette, and Find in the terminal marks matches in amber.

## Goodboy v0.38.1

This release fixes runs that failed to start a step on a GitHub Copilot model.

### Fixed

- Fixed runs failing to start their step when they picked a GitHub Copilot model or another connected provider. <!-- gb area=workflows -->

## Goodboy v0.38.0

This release gives every new run a Lead that plans the job and starts the agents it needs.

### New

#### Lead on every run
<!-- gb area=agents image=run-page -->

You can now write what you want done in Start a run and press Start. A Lead plans first, then starts the agents it needs, inside the session where you asked. A preset that fits the ask becomes the Lead's plan, and naming a role with @ still starts that one agent alone.

The run page names the Lead and its state in the crumb row, and the button that ends it reads Stop run.

#### Start a run on a branch
<!-- gb area=sessions image=runs-start -->

You can now pick a branch for a run with the Branch chip in Start a run. It reads Any branch until you pick one, and a failed start keeps your pick for Retry.

The header of a branch page has Start a run on this branch, which opens the field on Runs with that branch picked.

### Improved

#### Work switch removed
<!-- gb area=agents image=board-run -->

The sidebar no longer has a Work page and Settings no longer has a Work switch: what the switch turned on is on for everyone. Every Lead follows its permission rows, and a note you write while its agents work goes in at once. On a branch, the Work tab is now Runs.

A Board card in Needs you names the run that waits, and its button says what it does: Review plan, Answer the Lead or Open run.

#### Who leads a run
<!-- gb area=sessions -->

Each row on Runs now says who leads it: a Lead, a Lead that follows a preset, or one agent such as the Implementer. How in Start a run offers Lead, Preset and Agent.

#### The Lead in place of the Auto agent
<!-- gb area=agents -->

Models, the Kind chip and Run defaults now name the Auto agent the Lead. Run defaults has Lead asks you under Workflow asks you, so workflows can keep asking at every step while a Lead goes on after the plan.

#### Continuing older runs
<!-- gb area=workflows -->

A run started earlier on the Orchestrator, a preset or the Auto agent still shows on Runs and picks up with Continue the way it started. An orchestrated row adds a gray older run.

#### Tasks picker by source
<!-- gb area=sessions image=task-picker -->

Pick from Tasks now lists your open tasks by source, newest first. Tabs on top narrow it to one source and count what matches the search. A source that didn't load says so in the list, with Retry.

#### Starred projects first
<!-- gb area=sessions image=projects -->

Projects on the start page now opens on Starred, then Recent, the folders your latest sessions worked in, then All projects. The star on a row, or ⌘S on the highlighted row, stars or unstars it. The folder list on the Overview uses the same groups.

#### State at the top of Context
<!-- gb area=sessions image=context -->

The State now heads the Context tab in a box with a count of blockers or of steps left, its first sentence and one row per blocker. The Summary card lists Next as numbered steps and Learned as facts, and each group shows three with one Show all.

#### Branch names from the goal
<!-- gb area=sessions -->

A new branch is now named from two to five meaningful words of the goal, English or Italian, with a ticket id in the goal such as HBL-1528 first. Words like the, for or per are left out.

#### One tile per branch
<!-- gb area=sessions image=branch-tile -->

Each branch on the Overview is now one tile: its name and project, one state such as Running or Waits for you, a short line with its pull request number and what waits, and at most one button for the next step. The tile opens the branch page.

#### Ports under the branch name
<!-- gb area=sessions -->

The ports a branch runs now show next to Not pushed under its name on the branch page: two at most, then a count. A click opens the port, and Ports opens Monitoring on the branch.

### Fixed

- Fixed images failing to attach with paste, drop or the paperclip in New session and in a reply to an agent. <!-- gb area=sessions -->
- Fixed an image pasted in chat disappearing a moment later. <!-- gb area=sessions -->
- Fixed runs started by a Lead, and the agents it starts, missing under their branch on Runs and the board in older sessions. <!-- gb area=agents -->
- Fixed the pictures of the light mode entry in 0.37.0 not staying light in a dark window. <!-- gb area=app -->

## Goodboy v0.37.0

This release puts providers and integrations on one Connections page and leaves Settings with only settings.

### New

#### Connections in the sidebar
<!-- gb area=providers screen=connections image=connections-door -->

You can now open Connections from the sidebar after Chat, or from the Go menu. An amber dot on it says a provider or an integration needs you, and its tooltip says why. ⌘K finds it as Connections, Providers or Integrations.

#### Providers and integrations on one page
<!-- gb area=providers screen=connections image=connections -->

Connections shows a tile for every provider on this Mac and every integration of the workspace. A tile says its state in one word, and a provider tile carries its 5-hour and weekly usage.

What is not set up waits in a low row under each group, with the step that sets it up. Refresh checks them all again, and Which model each role uses opens Models.

#### Provider page
<!-- gb area=providers screen=connections image=provider-page -->

A provider page opens from its tile with its state, plan and CLI at the top, then Usage, the models in the picker and your account. You can add an API key in place, and a failed save keeps what you typed.

#### Integration page
<!-- gb area=integrations screen=connections image=integration-page -->

An integration page shows the account, the key and when it was last checked, and what the tool does in this workspace. When the key is missing from this Mac, Paste a new key replaces it in place after checking it. Slack's page splits into Channels, What agents can do and Signature.

### Improved

#### Settings with only settings
<!-- gb area=settings screen=settings/app image=settings-rail -->

The Settings rail now groups This Mac and your workspace, and ends with a row to Connections. Updates sit in General, and Git, the built-in terminal, search and experiments move to Advanced. iPhone shows once a phone is paired, and Models is a page of the workspace.

A link to the old Providers or Integrations pages, from a notification or a restored window, opens the same provider or tool in Connections.

#### Every setting in one place
<!-- gb area=settings image=branches -->

The branch prefix and name template now sit in Branches, under Naming. The attribution line joins Replies, secrets found in saved scripts sit on Permissions, and Suggest cleanup after is the last row of Storage, Worktrees. Backup has Export and Import bands, and deleting data or disconnecting sits in a Danger zone.

#### Run defaults in three bands
<!-- gb area=settings image=run-defaults -->

Run defaults now reads as New runs, Agents and Guidance, with rows in place of chips. New runs holds what workflows and the Auto agent ask you, Start as, the Limit on spend and a line to Models.

#### Models grid
<!-- gb area=settings image=models -->

Every role and task on the Models page now sits on one grid, so name, job, model, effort and source line up. The first line points to Connections for accounts and usage.

#### Settings search
<!-- gb area=settings screen=settings/app -->

Search settings now lists the rows that match, each with its page and band. Pick one and the page opens on that row and lights it. ⌘K lists settings by name too.

#### Grouped Asks you panel
<!-- gb area=agents image=v1-lead-permissions -->

The Asks you panel of a Lead now opens with one line of what the Lead asks you before, then its rows under Agents, Git and publishing, Project and Finish. A row you changed is marked Changed, with Reset beside it, and the option in use stands out from the others.

#### A clearer light mode
<!-- gb area=app image=v1-overview theme=light -->

Light mode now separates the page, the sidebar and cards by tone, with darker secondary text and an amber that no longer looks red. The picked option of a switch such as Light, Dark or System is raised and outlined, so it reads at a glance.

#### Solid session head
<!-- gb area=sessions -->

The session head is now solid and no longer blurs what scrolls under it, so the conversation never shows through its controls.

#### Setting reset and save errors
<!-- gb area=settings screen=settings/app -->

A setting that differs from its default now has its own reset, on This Mac pages too. When a save fails, the old value comes back with a message under the row and Retry, instead of a toast.

## Goodboy v0.36.0

This release adds Work and the Lead, with a choice of what the Lead asks you, and ends the Overview with the full log.

This version updates your data in one direction. To go back to 0.35, restore the backup Goodboy made before updating.

### New

#### Work and the Lead
<!-- gb area=agents screen=settings/app image=work-page pr=2229 -->

You can now turn on Work (experimental) in Settings, under Experiments, and the agent that leads a run is called the Lead. A Work section in the sidebar lists every Lead of the workspace, filtered by All open, Needs you, Working and Finished, and a row opens it in its session.

Start work opens one composer from Work, a session, a branch row or the palette, with the session, project and branch filled in from where you started.

The Lead reads a note you send while its agents work, and its state reads Working, Waits for you, Resting, Stopped or Finished.

#### Lead permission rows
<!-- gb area=agents image=permission-rows pr=2229 -->

You can now choose what the Lead asks you, one row per decision: approve the plan, start agents that read or write, push a branch, open a pull request, add dependencies, change protected files, add a project and close the work. Start from Every step, After the plan or Never, for this Lead or as the workspace default.

Force push always asks, merge is always yours, and agents never push: Goodboy pushes what they committed.

#### Answering asks above the composer
<!-- gb area=agents image=push-ask pr=2229 -->

A row set to Ask now waits above the composer, one at a time: Push or Don't push, Open the pull request, Allow a dependency or a protected file, or Do it without. A pull request waits until its branch is pushed.

An agent that needs a dependency or a protected file you haven't allowed stops before it starts and asks you. A change that touches them anyway is not pushed.

#### What went in to an agent
<!-- gb area=agents image=went-in pr=2229 -->

An agent page now lists what it was given when it started: the notes, artifacts, guidance and images that went in.

### Improved

#### Full log at the end of the Overview
<!-- gb area=sessions image=overview-log pr=2229 -->

The Overview now ends with the Log, always open and drawn with the same trace as the Agents rail. Open the full log scrolls down to it, and the Log drawer is gone.

#### One status mark per sidebar row
<!-- gb area=app image=sidebar-marks pr=2229 -->

Every sidebar row now shows one mark in one column: needs you or failed first, then running, then unread. Icon buttons and rail icons share one stroke.

#### Status marks across pages
<!-- gb area=review image=files-rail pr=2229 -->

Files now carry one status letter in the tree, All files and the diff header, green for added and red for deleted. Terminal and Browser counts sit at the icon's corner, and tab and bell counts look like the sidebar's.

#### Context tab heads
<!-- gb area=sessions image=context-tab pr=2229 -->

Every Context card now has one head row with its title, count and one action, on one edge. Projects and Linked no longer scroll over the status line, and Linked history reads History with its count.

#### Git words for commit edits
<!-- gb area=review pr=2229 -->

Commit history now says Reword, Drop commit, Fixup and Squash, and marks a commit Reworded or Dropped on Apply.

Other actions say what they do: Undo restore, Undo force push, Resend approval, Restore this run, Remove from session and Dismiss.

#### Start next steps without asking
<!-- gb area=sessions pr=2229 -->

Autopilot in the session menu is now Start next steps without asking, and Ask before starting each step turns it off. The menu and the hover card show the state as Asks you.

### Fixed

- Fixed a row for work not on a branch showing after that work had finished. <!-- gb area=sessions pr=2229 -->

## Goodboy v0.35.1

This release gives every session page one head, and adds an Agents rail to the run page and Changes to the branch page.

### New

#### Agents rail on the run page
<!-- gb area=agents image=agent-page pr=2227 -->

The run page now has an Agents rail on its left, with the count in its header and the activity trace of every agent. Click a row and that agent opens in the centre, with the rail still beside it.

#### Ask in a side panel
<!-- gb area=sessions pr=2227 -->

Ask, in the session head, now opens as a panel beside the page, so you can ask about the session while you read it. The same button closes it.

### Improved

#### One head for every session page
<!-- gb area=sessions image=overview pr=2227 -->

Every session page now shows the same head: the title, New, Ask, pin and refresh, with the tabs Overview, Runs, Artifacts, Questions and Context under it. A session with exactly one branch adds Changes at the end.

Overview opens on tiles for branches, questions, artifacts, spend and time, then a board of the branches grouped by state.

#### Crumbs and a back button below a tab
<!-- gb area=sessions image=artifact-page pr=2227 -->

A branch, a pull request, an artifact or a run now keeps the session head and shows crumbs in place of the tabs, with a back button to the page above. Esc goes one crumb up, and a long trail folds its middle into a menu.

#### Changes on the branch page
<!-- gb area=review image=branch-changes pr=2227 -->

The branch page tabs are now Conversation, Changes, Commits, Checks, Work and Comments. Changes keeps its files in a rail on the left of the diff, switched between Changed and All files.

#### One head on the run page
<!-- gb area=agents image=run-page pr=2227 -->

The run page now has one head: the crumbs, the run's state and its controls, with Pause run and Stop there while a workflow runs.

#### Wider transcript
<!-- gb area=agents image=run-page-agents-rail pr=2227 -->

The transcript now sits in a wider centred column. Rows load ahead of view, so scrolling no longer jumps.

#### Shared frame for Terminal and Browser docks
<!-- gb area=sessions image=terminal-dock-rail pr=2227 -->

The Terminal and Browser docks now share one header and tab strip, and the tools rail sits on the dock's left edge. Each dock has Open full page, and Dock on the full page puts it back.

#### Button styles by intent
<!-- gb area=app pr=2227 -->

Rebase and force push now read as caution. Removing a worktree, deleting a branch, discarding changes and Stop read as destructive. A row or a header has at most one filled button.

Actions say what they do: Rebase on their commits, Abort rebase and Restore stashed files replace the old wording.

### Fixed

- Fixed the Browser dock showing its page in the wrong place and size at any app zoom other than 100%. <!-- gb area=sessions pr=2227 -->
- Fixed saved places from older versions reopening differently than they were saved. <!-- gb area=app pr=2227 -->
- Fixed a saved Explore file not opening on Changes with All files. <!-- gb area=app pr=2227 -->
- Fixed a long file tree stopping its scrolling and updates after you switched between Changed and All files and back. <!-- gb area=review pr=2227 -->
- Fixed an Auto run that started no agents missing from the Overview board. <!-- gb area=agents pr=2227 -->
- Fixed a reply with a mistyped outcome marker showing cut off, with the marker leaking into the outcome line. <!-- gb area=agents pr=2227 -->

## Goodboy v0.35.0

This release adds a pull request overview with a rail, one title band for every page, and a browser console with width presets.

This version updates your data in one direction. To go back to 0.34, restore the backup Goodboy made before updating.

### New

#### Media in pull request bodies
<!-- gb area=review pr=2224 -->

Images, collapsible details and video in a description or a comment now show in place. Avatars load through the app, and a sign-in token goes only to the attachment host of its own tool.

#### Browser console
<!-- gb area=sessions pr=2224 -->

You can now open a console under the page with the Console button after More, or `⌘⇧J`. It lists what the page logged with its errors, and the requests that failed. Send to the agent puts both lists on the message box as one file.

#### Browser width presets
<!-- gb area=sessions pr=2224 -->

Develop now holds Desktop, Tablet and Phone. A preset shows the page at that width and sends a matching user agent, so a site answers as it would on that device. A closed tab forgets its preset.

#### Send a browser page to an agent
<!-- gb area=sessions pr=2224 -->

You can now put the text you see on a page on the message box as a chip with `⌘⇧S`, or Send to the agent under More. Nothing goes to the agent until you send the message.

### Improved

#### Pull request overview with a rail
<!-- gb area=review image=pr-overview pr=2224 -->

The overview is now a reading column and a rail. The column holds the merge verdict, the description in a card and a timeline folded into groups, each person with a face. The rail lists Reviewers, Checks, People and Linked issues.

GitLab and Bitbucket merge requests get the same rail and the same folded timeline.

#### Terminal page without a title band
<!-- gb area=sessions image=terminal-page pr=2224 -->

Close now sits in the top row and Dock joins the tab row, after Change folder and the port. The page keeps its name for screen readers and gives the room to the terminal.

#### One title band for every page
<!-- gb area=app pr=2224 -->

Every page now opens on the same 48px band, with underlined page tabs and a centred reading column. Text passes under a frosted pinned row, and the review pane uses the same comment body and person chip as the pull request page.

#### Links, files and folders open the same way
<!-- gb area=app pr=2224 -->

A link in text, a file, a folder, a plan and a report now open the same way, following the Links setting. A click with a modifier key keeps its meaning, and a failure to open says so.

#### Pull request actions show their result in place
<!-- gb area=review pr=2224 -->

An action now runs once per pull request. A second press waits, and the result shows on one line with Retry, with no toast on top.

#### Faster launch with skeletons
<!-- gb area=app pr=2224 -->

The shell now shows as soon as the workspace is known, with skeletons for what has not loaded. Sessions load light rows first, and the browser stops polling while nobody looks at it.

### Fixed

- Fixed focus getting lost instead of returning to the rail button that opened an overlay. <!-- gb area=app pr=2224 -->
- Fixed a launch that failed while you switched workspace leaving the shell half loaded. <!-- gb area=app pr=2224 -->

## Goodboy v0.34.0

This release makes the browser show pages by title, find text in a page, suggest from your tabs and open local files beside the session.

This version updates your data in one direction. To go back to 0.33, restore the backup Goodboy made before updating.

### New

#### Local files in a browser tab
<!-- gb area=sessions pr=2202 -->

You can now type the path of a local page, image or PDF in the address, after ⌘L or in ⌘K, and it opens in a tab beside the session. The tab takes the page's title, and Reload reads the file again.

The page reads only the files in its folder and the folders under it. A missing file, a folder or another kind of file says why under the address.

#### Find in page
<!-- gb area=sessions pr=2203 -->

You can now press ⌘F to open a find bar under the address row while the browser is on screen. It says Found or Not found, Enter and ⇧Enter step through the matches, and Esc or Done clears the highlight.

#### Suggestions as you type an address
<!-- gb area=sessions pr=2203 -->

The address is now a command field. A word finds a tab of any session, a project pin or a page this session visited, and words are never searched on the web. Enter opens beside the session, and ⌘Enter opens your own browser.

#### Browser keys
<!-- gb area=sessions pr=2203 -->

You can now use browser keys while the browser is on screen: ⌘T opens a tab, ⌘W closes the shown one, ⌘⇧T reopens the last you closed, ⌘⇧[ and ⌘⇧] step through the tabs and ⌘D pins or unpins. Elsewhere these keys keep their other meaning, and each one can be changed on the shortcuts page.

On macOS, the browser keys and ⌘K work after you click into a page too.

#### Web links beside the session
<!-- gb area=sessions pr=2204 -->

A web address in a terminal, a port chip and a running service's port now open beside the session, on the tab already showing that page when there is one. Rest on a link to see where a click goes.

Settings → App → General → Open with → Links picks In Goodboy or In your browser. ⌘-click always opens your own browser.

#### Inspect in Safari
<!-- gb area=sessions pr=2203 -->

On macOS, you can now make the shown tab visible in Safari's Develop menu with Inspect in Safari under More, to see why a page renders differently here.

### Improved

#### Page title in the address
<!-- gb area=sessions image=address pr=2203 -->

The address row now shows the page as its icon, title and host. Click it or press ⌘L to see the full address and type a new one, and Esc puts the title back. More holds Open in your browser, Open as page, Copy address, Duplicate and Close tab.

While a page loads, a thin line runs under the address and Reload becomes Stop. Back and Forward turn off when there is nothing behind or ahead.

#### Tab list with pins and sleeping tabs
<!-- gb area=sessions image=tab-list pr=2204 -->

The project's pins now come first, then the tabs of this session. A tab hidden for 10 minutes sleeps and carries a sleep mark. The list folds to a rail of site icons, and opens as that rail in a narrow pane.

#### Browser page without a title band
<!-- gb area=sessions image=browser-page pr=2203 -->

The Browser page now goes straight from the trail to the address row and the page. Beside the session, at the right of the trail, puts the browser back next to the work, and New tab is the last row of the tab list.

#### Placeholder for a hidden page
<!-- gb area=sessions pr=2204 -->

When a menu, dialog or tooltip crosses a browser page, the page now shows its icon, title, host and the reason it is hidden, instead of a blank box.

### Fixed

- Fixed an error line under the browser address hiding the tabs below it. <!-- gb area=sessions pr=2202 -->

## Goodboy v0.33.2

This release puts the model picker in every message box, makes ⌘R reload what you're looking at, and puts live work first on Runs.

### Improved

#### Model picker in every message box
<!-- gb area=agents image=composer pr=2208 -->

Every box that talks to an agent now has one look, with the model picker beside Send: the agent and Auto pages, Chat, Ask, Start a run and New session. The Settings line above the box no longer has a model picker of its own.

Attached files sit above the text in every box, with the same file count under it.

#### Reload with ⌘R
<!-- gb area=app pr=2195 -->

⌘R now reloads the browser tab when the browser has your keyboard or your last click, and refreshes the session on a session page. It never reloads the whole window. Reload Goodboy moves to ⌘⇧R in the View menu.

#### Live work first on Runs
<!-- gb area=sessions pr=2219 -->

By branch now lists the branches that need you first, then the running ones, then open branches by latest activity. Branches whose pull requests are all merged or closed, or whose worktree is gone, fold under one Finished row at the bottom.

Finished runs read in lighter text, and archived runs no longer show on Runs. The run page still restores them.

#### Wider browser pane
<!-- gb area=sessions pr=2194 -->

The browser pane beside a session now drags as wide as the window allows, past its old limit of 1000 pixels. It opens at 720 pixels and keeps the width you choose.

### Fixed

- Fixed dropping an image on the agent page asking you to drop the file on a message box. <!-- gb area=agents pr=2208 -->
- Fixed approving a plan from Auto not starting Build. <!-- gb area=agents pr=2217 -->
- Fixed a second approve starting a second Implementer on the same plan. <!-- gb area=agents pr=2217 -->
- Fixed a passkey sign-in in a Browser tab leaving a page stuck on its passkey step. <!-- gb area=sessions pr=2197 -->

## Goodboy v0.33.1

This release fixes opening Goodboy with a browser tab that has no address.

### Fixed

- Fixed opening Goodboy, or using it, with a browser tab that had no address, for example a restored one. <!-- gb area=sessions pr=2210 -->

## Goodboy v0.33.0

This release docks Terminal and Browser on the right of every screen and opens Settings and every other section as a page.

### New

#### Terminal and Browser in the right dock
<!-- gb area=sessions image=right-dock pr=2191 -->

You can now open Terminal and Browser from the right rail on every screen of a workspace, each as a dock beside the page. On a session it shows that session's terminal or tabs, anywhere else the workspace's. The rail buttons count running terminals and open tabs.

On a session page the rail also holds Explore, Context, Ask, Agents and Scripts.

Open as page in the dock header grows the dock into a page, and Dock in the page header puts it back on the same tab. The dock stays open as you move between sessions, the Board and other pages.

### Improved

#### Sidebar order and Board
<!-- gb area=app image=sidebar pr=2184,2186,2191 -->

The sidebar now lists New session, then Board, Tasks, Workflows, Chat, Impact and Monitoring, then your sessions. The first row and its page are called Board, and Search or run still finds it by Sessions. Monitoring shows its count of ports in use.

The Go menu of the macOS menu bar and Search or run list the same pages in the same order, and Browser is in both.

#### Settings, Help and Report a bug in the sidebar foot
<!-- gb area=app image=help pr=2187 -->

The foot of the sidebar now holds Settings, then the Goodboy line with the version and a bug icon for Report a bug. The folded sidebar shows the same three. A click on the Goodboy line opens Help, which has two tabs, Guide and What's new, with Sponsor on GitHub at the top.

Keyboard shortcuts lives in Settings, Shortcuts, and Pair an iPhone in Settings, iPhone.

#### Settings as a page
<!-- gb area=settings screen=settings/app image=settings-page pr=2188 -->

Settings now opens as a page beside the sidebar, like every other page, with Back to app and a trail at the top. Its sections sit in their own rail with Search settings in the first row. Any sidebar row leaves Settings in one click, and Settings is lit in the foot while it is open.

#### Sidebar toggle in the top bar
<!-- gb area=app pr=2181,2188 -->

The sidebar toggle is now the first control of the top bar. The toggle and `⌘B` work on every page, Settings included, and a new session no longer opens a folded sidebar. Every page rail folds from the top left of its first row.

The arrows read Back and Forward, and the search field reads Search or run, the same words as in the menu bar and the Guide.

#### Session pages rail
<!-- gb area=sessions image=session-pages pr=2183 -->

The rail beside a session now lists its pages, Overview, Runs, Artifacts and Questions, with the same counts, dots and tooltips whether it is open, folded to icons or shown from the sidebar. Hide session pages folds it, and folded it keeps More session actions at its foot.

#### One page at a time
<!-- gb area=sessions pr=2189 -->

Tasks, Chat, Workflows, Impact, Monitoring, Notifications, Settings and Help now open in the same place, over the page they replace. A session drawer such as Context or Ask waits hidden while a page is open, and comes back as it was, with its draft and its scroll.

`Esc` and `⌘W` act on the page you see, never on a hidden drawer.

#### Five-row menus
<!-- gb area=app pr=2182 -->

Menus with a fixed list of actions now keep to five rows. The Go menu lists Back and Forward, then Board, Tasks, Workflows, Chat, Impact, Monitoring and Notifications, then Show or Hide Terminal and Show or Hide Browser.

#### Terminal dock shortcut
<!-- gb area=sessions pr=2191 -->

Control and backtick now show or hide the Terminal dock on any screen, and `⌘⌥T` does the same. It used to open the Terminal page. Open as page in the dock still gets you there.

### Fixed

- Fixed the open session's row reading as the current place when you opened Help, What's new, Notifications or New workspace. <!-- gb area=app pr=2186 -->

## Goodboy v0.32.1

This release adds a new Claude Fable model to the list and shows each push on the Auto card with how it ended.

### New

#### Claude Fable 5.2
<!-- gb area=providers pr=2178 -->

Claude Fable 5.2 is now in the Claude catalog, with a 1M context window and every effort from low to max. Cursor offers the same family, priced like the Claude row.

Cursor also accepts the fast Opus 5.5 models and Grok 4.7 at low, high and xhigh effort.

### Improved

#### Push card run and result
<!-- gb area=agents pr=2169 -->

Force push on an Auto card now answers in place: the button reads Pushing at once, and when the push ends each branch gets its own line. A line says pushed with Put back, Not pushed, or the reason it failed with Retry push.

The card and the agent's result chip use the same words, and a failed push shows on the card instead of in a toast.

### Fixed

- Fixed a force push in flight not showing as Pushing after a reload or in a second window. <!-- gb area=agents pr=2171 -->
- Fixed a force push cut short by Goodboy closing not offering Retry push. <!-- gb area=agents pr=2171 -->
- Fixed sites whose menus or sign-in pages didn't work in a browser tab. <!-- gb area=sessions pr=2180 -->
- Fixed sites in a browser tab serving an old version of their pages. <!-- gb area=sessions pr=2180 -->
- Fixed the Browser page showing the address row over an empty area instead of the live tab. <!-- gb area=sessions pr=2180 -->

## Goodboy v0.32.0

This release opens a browser beside your session, keeps the drawer the side slot replaced, and lets Auto pick the narrowest role that fits.

This version updates your data in one direction. To go back to 0.31, restore the backup Goodboy made before updating.

### New

#### A browser beside your session
<!-- gb area=sessions image=browser-pane pr=2155,2162,2163,2168 -->

You can now open Browser in the session tools to get a pane in the side slot, beside the work. It has an address row with Back, Forward, Reload and Pin to the project, a strip of tabs and a list of the session's tabs. A bare host opens on https, localhost on http, and words are refused, so nothing goes to a search engine.

Tabs belong to the session and come back after a restart at their address. Pin a tab to the project and it shows in every session of that project. A page in a tab reaches no Goodboy command, a popup opens as a tab in the same session, and downloads are refused.

#### Browser page
<!-- gb area=sessions image=browser-page pr=2157,2164,2167 -->

You can now open Browser in the sidebar to see every tab of the workspace, grouped by session, then the pins of each project. Pick a tab to show it there without opening its session first, and the tile counts the open tabs.

Open as page in the pane moves the live tab to the page, and Back beside the session moves it back. The page keeps its place, scroll and half typed form, and nothing reloads.

#### Open servers and links in the browser
<!-- gb area=sessions pr=2166 -->

You can now click the port chip of a terminal tab or the port of a running Service to open it in the session's browser, or to show the tab already on that server. A plain click on a web link inside a session opens it beside the work, and Cmd-click (Ctrl-click off macOS) opens your own browser.

`⌘L` focuses the address row while the pane or the Browser page is on screen. `⌘K` lists the session's tabs and puts Open first for a typed address, while a bare word stays a search.

#### Browser profiles per workspace
<!-- gb area=sessions pr=2165 -->

On macOS 14 and later, each workspace now keeps its own cookies and site data, so sign-ins in one workspace never show in another. On macOS 13 every workspace shares one store.

Goodboy runs one workspace's tabs at a time, across windows. Switching workspace closes the other one's tabs, and they reopen at their address when you show them.

#### Sleeping tabs
<!-- gb area=sessions pr=2161 -->

A tab hidden for 10 minutes now closes its page and frees the memory, and keeps its address and title in the list. More than four live tabs in a window closes the one hidden longest. A tab you're looking at never closes, and a closed tab reopens at its last address when you show it.

### Improved

#### Waiting drawer in the side slot
<!-- gb area=sessions image=slot-waiting pr=2156,2159 -->

A drawer that opens in the side slot now keeps the one it replaced, waiting in a chip at the left of the drawer head. Esc, the close button or `⌘⇧W` (Close the Drawer in the File menu) brings it back, a tool keeps its state while it waits, and a third open drops the oldest.

The session tools column names its two groups, Read and Work, and marks the tool waiting behind the slot with a ring.

#### Sidebar tool tiles
<!-- gb area=app image=side-tiles pr=2157,2164 -->

Terminal, Browser and Monitoring now share one row of 48px tiles under the doors, each with a count or a warning dot. The sessions list keeps its height, and New terminal sits on the Terminal page, in the palette and in the menu.

#### Auto role choice
<!-- gb area=agents pr=2158 -->

Auto now reaches for a CI fixer when a check is red, the agent that writes pull request text for that text, a Tester for tests and Docs for documentation. The Implementer is the fallback for code changes.

A new Implementer child whose task fits a narrower role is refused once, with the role named. Auto can resend it with a reason, and the child page shows "Why not Tester" under why Auto chose Implementer.

#### Frosted sticky headers
<!-- gb area=app pr=2154 -->

The pinned back row and the status bar of a report, plan or wireframe now frost the page that passes under them instead of drawing a shadow. The text stays readable under the blur, and with reduced transparency on they're opaque.

### Fixed

- Fixed an empty Needs you card on a session Overview leaving a gap above Running. <!-- gb area=sessions pr=2151 -->
- Fixed the Projects card of a session showing its branch details one branch at a time. <!-- gb area=sessions pr=2153 -->

## Goodboy v0.31.14

This release lets Auto decide on every child that comes back, and lets you message an Auto child.

### New

#### Auto child returns
<!-- gb area=agents pr=2146,2148 -->

A child of Auto that can't finish now does what it can and returns its report with one request: a shell, a writer, another role, a decision or you.

Auto gets the return at once, while the other children keep running, and decides on each one: continue it, replace it with another child, or release it. Repeated returns are capped and hand the tree back to you.

#### Messages and stops for Auto children
<!-- gb area=agents pr=2149 -->

Auto can now continue a child with new instructions, send it a message that runs as its next turn, or stop it. A stopped child keeps its work.

A message you type on an Auto child continues its work inside the tree, in its role and on the model Auto picked, so the answer reaches Auto in its next delivery. A child of a finished tree keeps a plain turn.

### Improved

#### Returned Auto child state
<!-- gb area=agents image=child-returned pr=2145,2148 -->

A child that came back with a request now reads Idle with "Returned to Auto" and its request while Auto decides, then Done once Auto continued, replaced or released it.

Failed is kept for a real error and always comes with a sentence instead of a code.

### Fixed

- Fixed history drafts and report evidence listing commits that disagreed with the count beside them. <!-- gb area=sessions pr=2142 -->
- Fixed the pull request activity on GitLab and Bitbucket missing its comments line when the pull request detail doesn't load. <!-- gb area=review pr=2143 -->
- Fixed a running process not following a branch renamed more than once. <!-- gb area=scripts pr=2144 -->

## Goodboy v0.31.13

This release adds a Work tab and a merge box that ranks what blocks the merge on the Branch page, and every process now names its branch.

### New

#### Work tab on the Branch page
<!-- gb area=review image=work-tab pr=2132,2141 -->

The Branch page now has a sixth tab, Work, with the runs, questions and artifacts of that branch in one place, with or without a pull request. Answered questions fold with their answer, and the tab count shows what waits for you.

Open branch on Runs, Questions and Artifacts lands on Work, and Back from a run or an artifact opened there returns to Work.

#### Process branch tracking
<!-- gb area=scripts pr=2136,2127 -->

Shells, scripts and agent processes now remember the session, agent, run and branch they started on, and keep that branch when the worktree switches. In Monitoring, Opened by links back to each of them.

The Branch page shows Running here, the ports open on that branch with what opened them. All ports of this branch opens Monitoring filtered to it.

#### Last command in terminal rows
<!-- gb area=scripts pr=2136 -->

A zsh terminal row now reads the command that's running, or how the last one ended, such as pnpm test failed, exit 1. Your own shell files stay untouched, and Settings, General, Built-in terminal turns it off.

### Improved

#### Merge box
<!-- gb area=review image=merge-box pr=2133,2141 -->

The Pull request tab now opens on one merge box. A verdict says whether it can merge, with the next steps under it, then one row per thing that holds the merge, worst first, each opening where it gets fixed. What passes folds into one quiet line.

The side column lists reviewers, then review apps under Bots, linked issues and the author. A long description folds after five lines.

#### Activity filters and review app rows
<!-- gb area=review pr=2135 -->

Activity now filters by All, People, Bots, Pushes and Checks, each with its count, and a filter with nothing in it isn't offered. Pushes in a row by one author fold into one row.

Each review app gets one row with its verdict, such as 1 issue, and its summary folds behind Show summary.

#### Branch tab counts
<!-- gb area=review image=branch-counts pr=2126,2130,2139 -->

Every branch tab now shows its count again in faint ink, with color only for what needs you: open comments, changed files with lines added and removed, commits and checks. The Files toggle on Changes reads the same number.

On Comments, Open and Resolved sit side by side with their counts, and bot comments preview as plain text.

#### Headers that step aside
<!-- gb area=app pr=2129,2134 -->

When you scroll down a page, its header now slides away, then comes back on a small scroll up, at the top, or when you change tab. The back row stays pinned, with a soft shade where content passes under it.

Every page and drawer with a scroller works this way. The composer stays where it is, and new messages never move the header.

#### Monitoring and Terminal state
<!-- gb area=scripts pr=2127 -->

Monitoring now keeps its search, its open folds and its scroll position when you leave and come back, and Terminal keeps its Archived fold. Monitoring can show one branch, with a chip that clears it.

### Fixed

- Fixed a message to an Auto helper losing that helper's role and tools, and the model Auto picked for it. <!-- gb area=agents pr=2128 -->
- Fixed the Runs header and its rows disagreeing about a running agent. <!-- gb area=workflows pr=2137 -->
- Fixed a review app on GitHub being listed among the reviewers instead of under Bots. <!-- gb area=review pr=2133 -->
- Fixed the Comments tab, the merge box and the activity showing different numbers of open threads. <!-- gb area=review pr=2135,2139 -->
- Fixed the Bots filter in the activity counting a different number than the review app rows it lists. <!-- gb area=review pr=2139 -->
- Fixed reviewers showing Nobody asked yet while they load. <!-- gb area=review pr=2133 -->
- Fixed opening a branch resetting the grouping you chose on Runs, Questions and Artifacts. <!-- gb area=workflows pr=2132 -->
- Fixed plans that fail to load on Artifacts loading forever instead of offering Retry. <!-- gb area=artifacts pr=2132 -->
- Fixed a relative time such as 40m ago wrapping onto two lines. <!-- gb area=app pr=2141 -->

## Goodboy v0.31.12

This release makes every session, run and agent read the same way, with one page and one dock for each and errors that say what to do next.

### Improved

#### One page for every agent
<!-- gb area=agents image=one-page-per-agent pr=2119 -->

Every door to an agent or a step now lands on its page, in every kind of run. The page says who the agent is, why it started, its brief and what came back, and its composer targets that agent.

The panel beside a chat reads Steps and keeps the error a Failed points at. A failed Auto child has one Retry, in the dock.

#### One dock for every conversation
<!-- gb area=sessions image=one-dock pr=2114,2103 -->

Session, agent, step and Auto conversations now share one dock joined to the box. Permission asks and questions read one at a time, with a record left in the transcript, and Failed, Stopped and limit states read there too.

One labeled Stop names what it stops, such as Stop Auto and 2 agents. A message sent over an open permission ask denies it, with the text as the reason.

#### One word per state
<!-- gb area=sessions pr=2118 -->

Every state now reads one word from one table, in the glance, rows, tails, the sidebar and the Agents panel. An error reads Failed, a limit reads Paused, and a stopped Auto or agent reads Needs you with one sentence.

An Auto that stopped replying raises the same sidebar mark, banner and dock badge as a failed agent. In Overview, one Auto is one block, with its agents folded under it.

#### One page for every run
<!-- gb area=workflows image=every-run-one-page pr=2116 -->

Preset and orchestrated runs now share one head and one step list, and a step opens as its own page for both. The run page reads the step state in one word, with step verbs in the step head.

The Runs list groups by branch or by state, renames a row in place and says what each run needs. The Agents panel reads top down, and a folded parent says 1 of 2 helpers failed.

#### Blocked step alerts
<!-- gb area=workflows image=blocked-step-reaches-you pr=2122 -->

A halted step now raises Needs you in Sessions, Overview and the glance, and the notification names the agent with Not finished. The run page shows one word and Open step N, and the reason lives on the step page.

On the step page the dock is the only field: text answers the step, no text asks it to go on, and the draft comes back if the send fails.

#### Context and linked work
<!-- gb area=sessions image=context-and-linked-work pr=2115 -->

Context is now one column: goal, decisions with their marks, summary and explanations. Marks stay until Mark as read, in every window, and Answered folds behind its count when nothing waits.

Linked work lives in the rail, and a record opens with a way back. A record that left the session or lost its connection says so, and the branch tab reads Changes.

#### Questions and artifacts by branch
<!-- gb area=artifacts image=by-branch pr=2120 -->

Questions and Artifacts now group by branch, the way Runs does. A branch with a waiting question goes first, answered ones fold into a count, and work with no branch goes to No branch.

Artifacts show their state as a word on the row, and used ones fold into a count. The Branch page links N runs and N questions, each landing with its group open.

#### Next step on the Branch page
<!-- gb area=review image=branch-next-step pr=2112 -->

The Branch page now has one primary button picked by state: Mark ready, Merge, Fix comments, Fix checks, Remove worktree or Archive. Five tabs hold the facts: Pull request, Comments, Changes, Commits and Checks.

Merge asks for a confirm that names the target. Remove worktree says what goes and what stays, and has an Undo. Fix checks starts one agent and shows its work inline.

#### Errors with a next step
<!-- gb area=app pr=2117,2121 -->

Every reported error now ends with what to do next: nothing was changed, your work is kept, check the state before trying again, try loading again, or a settings action. Turn errors read plain and name the agent's provider, with the raw text under Show details.

Each action keeps one name: Retry, Continue, Skip step, Decline, Mark as read and Fix with an agent. Reply replaces turn in the chat controls.

#### Five rows in every menu
<!-- gb area=app image=five-row-menus pr=2123 -->

Every menu behind the three dots now holds five rows at most, in any state. Artifact, record, comment drawer, branch, commit, worktree and port menus were cut to five, and the least needed rows go first.

Every cut row stays on right click and in the palette. A nested port row keeps Stop and Force stop.

#### Generated titles
<!-- gb area=sessions pr=2113 -->

Generated titles for runs, agents and sessions now come from the goal, so a model thinking aloud no longer becomes a title and a title you edited is never replaced.

A run with an old bad title shows the one derived from the goal, and your stored data stays as it is.

#### Tooltips and hover cards
<!-- gb area=app pr=2111 -->

A tooltip now stays quiet while a hover card is open, on rail session dots, board cards and the project dot. Tooltips show plain text, so raw markdown markers leave the rail summary and session titles.

#### Back navigation in sessions
<!-- gb area=sessions pr=2103,2104,2109 -->

A back row now names the parent on every session page, and Back lands exactly on it, also from a deep link. Esc walks one ladder: leave a box with text, close the panel, then what the back row does.

Tools stay open when you move inside a session. Every door to a question opens it in Questions, and when nothing is left, Close returns to where you came from.

#### One head for every tool
<!-- gb area=sessions pr=2108 -->

Every tool drawer now has one head: icon, name, one action and an Open page arrow before Close. Ask moves above the line, a suggested script runs in one press, and Explore says how many files changed with one Changed only switch.

#### Stop and message delivery
<!-- gb area=sessions pr=2106 -->

Stop now has one path, and a stopped step reads Stopped with Continue to resume it. A sent message is kept until the agent starts, and if it can't start, it stays above the box as Not delivered with Retry.

Closing the window with live work opens one sheet. Composer and question drafts survive a reload and an archive.

#### Plan reader comments
<!-- gb area=artifacts pr=2110 -->

The plan page now has one filled button and one confirm when comments aren't sent. A typed comment is kept as a draft on blur, Esc and a press. After a run, unsent comments go to the agent that ran the plan, or you copy them.

#### Overview line and notifications
<!-- gb area=sessions pr=2105 -->

Overview now puts the status line and the summary in one block under the title. A notification opens the place it talks about, from the bell, the toast and the Notifications page, and its button names that place.

### Fixed

- Fixed a reload losing the row, the scope and the archived page you were on. <!-- gb area=sessions pr=2107 -->
- Fixed the board showing partial facts on its first paint. <!-- gb area=sessions pr=2107 -->
- Fixed a failed board read leaving no way to retry. <!-- gb area=sessions pr=2107 -->
- Fixed a waiting permission being lost after a reload or a relaunch. <!-- gb area=agents pr=2107 -->
- Fixed Auto waits from a hidden window not reaching the board. <!-- gb area=agents pr=2107 -->
- Fixed a plan showing as needing you for a Planner that wasn't its own. <!-- gb area=agents pr=2107 -->
- Fixed opening Settings moving the text you were reading. <!-- gb area=sessions pr=2103 -->
- Fixed a drawer reveal pushing rows out of view. <!-- gb area=sessions pr=2103 -->
- Fixed holding Enter chaining answers. <!-- gb area=sessions pr=2109 -->
- Fixed a late Send as message pulling you back. <!-- gb area=sessions pr=2109 -->
- Fixed a notice with three or more actions overflowing in a narrow window. <!-- gb area=app pr=2111 -->
- Fixed a queued pull request looking the same as an open one. <!-- gb area=review pr=2111 -->
- Fixed two mounts in a series showing a branch switch with a single group. <!-- gb area=review pr=2120 -->
- Fixed the agent cost footer showing a different cost from the agent header. <!-- gb area=agents -->

## Goodboy v0.31.11

This release makes commits on your machine go up before anything else.

### Fixed

- Fixed a pull request offering Merge before its commits were pushed. <!-- gb area=review -->
- Fixed a plan Auto already took still looking available. <!-- gb area=agents -->
- Fixed a plan asking for approval at Never. <!-- gb area=agents -->
- Fixed an old stop of the agent that rewrites history staying in Needs you after a newer stop on its branch replaced it. <!-- gb area=agents -->

## Goodboy v0.31.10

This release shows what a run is doing right after its last step.

### Improved

#### Working row of a run
<!-- gb area=workflows -->

While an orchestrated run picks its next step, the moving row now sits right after the last step and above the planned ones, instead of under the page.

### Fixed

- Fixed every decision in a plan nesting inside the one before it. <!-- gb area=agents -->

## Goodboy v0.31.9

This release makes the branch page say each thing once, with the tabs as the one way around a branch.

### Improved

#### Branch tabs
<!-- gb area=review -->

The tabs under the title are now the only way around a branch, and a folded session rail stays on the session pages. **Files** shows the lines added and removed in color, and **Commits** shows the count with the commits not pushed in amber.

#### Pull request page
<!-- gb area=review -->

The Commits and Changes cards are gone, since the tabs carry them. With no pull request the status cards go too and the line under the title says what matters. **Push and create pull request** is the one primary, and **Into** starts on the branch's base.

## Goodboy v0.31.8

This release lets you keep chatting with Auto after you decline a step.

### Fixed

- Fixed Auto chats breaking on every message after you declined a step Auto proposed, including chats already stuck. <!-- gb area=agents -->

## Goodboy v0.31.7

This release lets a run go on past a step that can't finish, and puts every waiting message in one queue above the message box.

### Improved

#### Message queue
<!-- gb area=agents image=one-queue -->

Every message an agent hasn't read yet now waits in one list above the message box, in every chat, with Edit, Remove and Send now. The chat shows a message only once the agent has read it.

#### Steps that can't finish
<!-- gb area=workflows image=stuck-step -->

With Never or After the plan, a step that can't finish now ends as Not finished and the run goes on without it, with Keep working on its row. With Every step it stops and offers Skip and go on, and two in a row stop the run at any level.

#### Queued hints on the run page
<!-- gb area=workflows -->

Queued hints now sit on the run's own line with one fixed line over the input, so the page keeps its space and scrolls. An image on a hint shows once.

### Fixed

- Fixed a finished Auto run leaving Review plan, Start on its plan and Continue on a replaced agent under Needs you. <!-- gb area=agents -->
- Fixed a plan Auto approved reading Ready to run in Artifacts instead of Approved. <!-- gb area=agents -->
- Fixed a run step that lost its folder having no way to add a project. <!-- gb area=workflows -->
- Fixed the workspace name on the Auto limit not opening its Run defaults. <!-- gb area=agents -->

## Goodboy v0.31.6

This release stops Auto from giving up when a project is missing, and lets you attach files to a run before it has a worktree.

### Fixed

- Fixed Auto saying it can't work without a folder. <!-- gb area=agents -->
- Fixed attaching files to a hint or a goal on a run with no worktree yet. <!-- gb area=agents -->
- Fixed messages waiting for an Auto agent missing their own Waits for line and moving once delivered. <!-- gb area=agents -->
- Fixed the Auto agent header crowding its title in a narrow window and showing a stray provider icon. <!-- gb area=sessions -->

## Goodboy v0.31.5

This release makes branches easier to tell apart in the folded session rail and quiets the Running card.

### Improved

#### Branches in the folded session rail
<!-- gb area=sessions -->

In the folded session rail, only a branch that needs you or is open now keeps its own icon. The rest share one branches button with a count, and it opens a list of every branch.

#### Running card
<!-- gb area=sessions -->

A working row on the Overview now shows its time only, and the branch name appears only when the session has two or more branches.

## Goodboy v0.31.4

This release removes the full-width line under scrolled page headers and cleans up diffs and branch pages.

### Fixed

- Fixed a line across the whole window under a page header while scrolling. <!-- gb area=app -->
- Fixed a blank band under the file header of a diff card when a hunk has no function name. <!-- gb area=review -->
- Fixed wrapped code in comment previews and proposed changes hanging under the gutter instead of under the code. <!-- gb area=review -->
- Fixed comment text in previews being smaller than body size. <!-- gb area=review -->
- Fixed a branch with no pull request showing a different title on some tabs. <!-- gb area=review -->
- Fixed the drafted pull request description including fixup commits and repeating its headline. <!-- gb area=review -->
- Fixed the Done card on the Overview repeating the unread count. <!-- gb area=sessions -->
- Fixed a seen row showing an empty dot gutter. <!-- gb area=sessions -->

## Goodboy v0.31.3

This release makes orchestrated run summaries name things you can find in the app.

### Fixed

- Fixed orchestrated run summaries and reasons naming review threads, decisions and commits by labels a step made up. <!-- gb area=agents -->

## Goodboy v0.31.2

This release keeps what you're typing in the Orchestrator hint box when a step ends.

### Fixed

- Fixed the Orchestrator hint box losing unsent text when a step ended or the run finished. <!-- gb area=agents -->
- Fixed a failed send replacing a newer draft in the Orchestrator hint box. <!-- gb area=agents -->
- Fixed a diff whose text is missing failing silently. <!-- gb area=review -->

## Goodboy v0.31.1

This release adds an identifier peek in the right drawer, a folded sidebar that shows only sessions with news, and named session tools.

### New

#### Identifier peek in the right drawer
<!-- gb area=review image=peek-drawer -->

Choosing a result in the identifier popover now opens the right drawer and never moves the page. A changed file shows its diff scrolled to the match, and an unchanged file shows its source with a quiet one-line note.

The popover lists the definition first, then changed files, then unchanged ones. A file shows once, under Defined in, with a Changed tag, and a long folder path ends in an ellipsis at the start so the file name is never cut.

#### Folded sidebar with news
<!-- gb area=sessions -->

The folded sidebar now draws only sessions that need you, are running or have unread news, in that order, up to seven. Quiet sessions fold into the +N count and stay in its flyout.

In the folded session rail, a pull request is drawn as its state icon, with its number, branch and state in the tooltip.

#### Named session tools
<!-- gb area=sessions image=tool-rail -->

Each tool in the session rail now carries its name under its icon, in a slightly smaller caption. The captions hide together when the window is under 480px tall, and the tooltips stay.

### Improved

#### Smoother streaming
<!-- gb area=app -->

Busy workspaces now stay smooth while agents write.

#### Comment counts
<!-- gb area=review -->

The fix button and the run line now read Fixing 1 of 4 threads: the threads still being fixed out of the run. The comment drawer counts comments.

A covered comment row reads In the fix run instead of repeating Fixing, and the Open and Resolved switch is quieter and reads as a filter.

#### Help search
<!-- gb area=app -->

Title matches now lead the results, and each guide result shows a line of context with the match marked. What's new shows three rows, with a button for the rest.

### Fixed

- Fixed Setup reopening at the Agents step right after your first session started. <!-- gb area=app -->
- Fixed a cut status word on a branch row having no tooltip. <!-- gb area=review -->
- Fixed a fix run question showing more than one Answer button on its card. <!-- gb area=review -->
- Fixed Next in the file list not looking like a button. <!-- gb area=review -->
- Fixed Settings waiting for detection before naming the default editor, such as VS Code. <!-- gb area=settings -->
- Fixed the top bar usage chip looking empty when it has no figures. <!-- gb area=app -->
- Fixed Shortcuts showing a Read only subtitle under its title. <!-- gb area=settings -->

## Goodboy v0.31.0

This release adds one Needs you card and tabs on the branch page, makes the Sessions page the Board, shortens setup and speeds up the app.

### New

#### One Needs you card
<!-- gb area=sessions image=needs-you-card -->

Runs waiting for you, open questions and fixes to review now sit in one Needs you card on the session Overview, which reads Nothing needs you when it's empty.

New since you looked is one row after it that opens to the three newest. A branch without a pull request reads No PR, and one branch alone draws no Branches card.

#### Tabs on the branch page
<!-- gb area=review image=branch-tabs -->

The branch page now has a tab strip under its title: Pull request, Comments, Files, Commits and Checks, each with its count. In the sidebar a branch is one row with one pill, and its pages are those tabs.

#### A shorter setup
<!-- gb area=app image=setup-card -->

Setup is now three steps: Agents, Workspace and First session, with Linear or Jira connecting from the first session step. Welcome is the head of the Agents step.

The Setup card shows on an empty Board as a compact checklist with a progress meter, puts the open step first with one button and folds finished steps into one line.

#### Run defaults in one place
<!-- gb area=settings -->

Run defaults is now one page in Settings, under This workspace, and the Workflows studio no longer has a Run defaults tab. The start form, Auto and that page share one limit, and the Auto limit you had is folded in.

On the start form, settings read Label: value and tint when changed. Asks you, Limit and Guidance wait under More until they differ, and a chip links to the page that owns its default with Change default.

#### One Help window
<!-- gb area=app -->

Guide, What's new and Shortcuts are now one Help window with one search. Shortcuts is a read only sheet that links to Settings to change keys.

Windows that replace the sidebar show Back to app with Esc, and their Close buttons are gone.

#### Ask this session
<!-- gb area=sessions -->

Ask now has its own icon, reads Ask this session on hover and opens with a Scope chip naming the session. Questions use the same bubble as Chat, and Start work from chat adds a brief to the session you're asking about.

### Improved

#### Sessions page as the Board
<!-- gb area=sessions -->

The Sessions page now shows the Board only. The list lives in the sidebar with one filter menu, and finished sessions go in a Done group that starts shut. Mark all sessions as read is in the palette.

The top bar no longer counts what needs you, and its running slot reads Idle when nothing runs, so nothing slides.

#### Comment groups
<!-- gb area=review -->

Comments now group as Needs you, Working and Done, and read Question, Fix to review and Fixed. One header button follows the state, fixes count threads, and a comment is a Draft in the list until it's posted.

The header shows open, need-you and unread thread counts, and the pull request page no longer repeats the commit and file counts in its two cards.

#### Diffs on a narrow window
<!-- gb area=review -->

Under about 1470px the file list now folds behind a Files button, and Split is greyed with Needs 880px. The file list head reads Viewed 2 of 6 with a Next button, and rows show a check instead of a second checkbox.

Diff bodies load as each file scrolls into view and show a skeleton or a Retry while they load.

#### A lighter agent page
<!-- gb area=agents -->

The agent page header now drops the Stop chip and the Running word, and View transcript sits in the menu. Stop is the square in the message box.

Each Auto delegation is one line with its role, task, state and time. Picking up reads Continue everywhere, and Resume, Resume run and Continue the run are gone.

#### A goal that names a branch
<!-- gb area=workflows -->

A goal that names an existing branch now uses that branch instead of cutting a new one, and two names offer a picker. When the branch is checked out in another worktree, you can open that worktree or start on a new branch.

A run whose Planner is reworking the plan shows as Revising plan with the time the Planner has worked, and Review plan returns when it's done.

#### Switching workspace
<!-- gb area=app -->

The top bar chip now names the workspace you're opening at once, and the board shows its loading state. A failed switch says Couldn't open with the name and a Retry, and leaves the current workspace untouched.

#### A quicker app
<!-- gb area=app -->

The app now starts faster, and the download is smaller. The Branch page, artifacts, the wireframe reader, the file diff drawer and the database migration code load when you first need them.

Loading skeletons no longer flash on fast loads and fade out when data arrives. Opening a session from the board cross-fades, and the board comes back at the same scroll. A lens you leave keeps its scroll and open items.

#### Skills removed
<!-- gb area=settings -->

There is no Skills page in Settings and no slash skill prefix in the composer now. A message starting with a slash sends as plain text.

This version ignores skill files in your project folders, and your saved skill rows stay in the database.

### Fixed

- Fixed the branch header and the Push button quoting different numbers of commits not pushed. <!-- gb area=review -->
- Fixed the branch header missing a note when the remote has commits you lack. <!-- gb area=review -->
- Fixed a finished run or agent showing a needs-you count. <!-- gb area=sessions -->
- Fixed a failed start giving no reason and no way to connect a provider or copy details. <!-- gb area=providers -->
- Fixed a refused token on Tasks giving no way to reconnect. <!-- gb area=inbox -->
- Fixed Unread needing a reconnect on older GitLab and Bitbucket connections. <!-- gb area=integrations -->
- Fixed a queued message being sent twice. <!-- gb area=agents -->
- Fixed archiving or restoring a session being undone when the window regained focus. <!-- gb area=sessions -->
- Fixed terminal scrollback files being open to other users. <!-- gb area=app -->
- Fixed terminal scrollback files staying around after their tab never returned. <!-- gb area=app -->
- Fixed Rebase on main missing from Branch actions while the branch is behind and another step leads. <!-- gb area=review -->
- Fixed the board skeleton hanging when there is nothing to check. <!-- gb area=sessions -->
- Fixed the notification bell showing a second dot beside its count. <!-- gb area=inbox -->

## Goodboy v0.30.0

This release counts the review threads you haven't read on the pull request page, and Comments marks them for that visit.

This version updates your data in one direction. To go back to 0.29, restore the backup Goodboy made before updating.

### New

#### Unread review threads
<!-- gb area=review image=unread-threads -->

The line at the top of the pull request page now also counts the threads you haven't read, after the open ones and the ones that need you.

In Comments, each unread thread gets a dot in the margin for that visit. Your own replies never make a thread unread, and threads from before the update count as read.

## Goodboy v0.29.10

This release makes Needs you read like Waiting for you, and shows the open questions of a stopped run.

### Improved

#### Needs you groups
<!-- gb area=sessions image=needs-you -->

Needs you now drops its grey group bars. Decide and Fix are quiet labels with a count, shown only when both are there, and every row lines up with the rows of Waiting for you.

#### Questions on a stopped run
<!-- gb area=workflows image=stopped-questions -->

A run that stopped on its limit, on a failure or because you stopped it now shows its open questions on the run page, where you can answer them. On every question card, Blocking sits on the top row and the question starts on its own line below.

## Goodboy v0.29.9

This release adds image thumbnails with a viewer and hints on the run track, and shows pictures in What's new whole.

### Improved

#### Image thumbnails
<!-- gb area=agents image=attachments -->

Images in a message or a run goal now show as one row of thumbnails that fits the message, with a count for the rest. Other files keep their chip.

#### Image viewer
<!-- gb area=agents image=viewer -->

Opening an image now shows the others from the same message in a rail on the left. Move with the arrow keys or a click, and Escape takes you back to the thumbnail.

#### Hints on the run track
<!-- gb area=workflows image=hint-node -->

A hint is now a round node on the run's line, with its text, its images and a link to the step that read it. A long hint opens with Show more.

### Fixed

- Fixed pictures in What's new being zoomed in and cut at the sides. <!-- gb area=app -->
- Fixed steps going to the wrong repository in a project with several repositories. <!-- gb area=workflows -->
- Fixed the terminal panel failing to open in the installed app. <!-- gb area=app -->
- Fixed keys 1 to 4 picking on the wrong question after you moved to another open question. <!-- gb area=agents -->

## Goodboy v0.29.8

This release groups agents by state, shows answers under each question and shrinks the blocking question card.

### Improved

#### Agents grouped by state
<!-- gb area=agents image=rail-groups -->

In an Auto run the Agents rail now shows Working, Waiting and Done with a count each and one summary line. Done stays folded while others work, and each row shows its full title, then the role and time.

#### Answers under questions
<!-- gb area=sessions image=questions-answer -->

An answered question now shows the answer on a second line under it, marked You or Agent, instead of a cut off column. In Artifacts, each state is a word with a small dot.

#### Blocking question card
<!-- gb area=agents image=question-card -->

A question that blocks an agent is now one quiet card: Blocking sits beside the question, the choices are plain numbered rows, and Let an agent decide shares a line with Answer.

#### Quieter header and sidebar
<!-- gb area=sessions -->

The limit and the other settings under the session title now show their border only on hover or focus. In the sidebar, group labels are small and faint, project names stand out and branch names are muted.

## Goodboy v0.29.7

This release adds five clear text levels across the app and answers with real code blocks and tables.

### Improved

#### Five text levels
<!-- gb area=sessions image=type-levels -->

Titles now read at 18 on 28, and headings, prose, rows and meta each have their own size. Figures line up only where they are numbers, such as costs, times and counts.

#### Code blocks and tables in answers
<!-- gb area=agents image=code-blocks -->

A code block now has a header with its language, Wrap and Copy, and Show more never cuts it. Tables have quiet headers, one line between rows and numbers aligned right.

#### Overview and runs in groups
<!-- gb area=sessions -->

Group labels now stand above their rows with room between groups, and a row's name leads it. The Runs page opens with one line, and the step that runs now is the strongest line on the run page.

### Fixed

- Fixed the starting limit for Orchestrated, Preset and Auto runs and for a start with no kind. <!-- gb area=sessions -->
- Fixed a typed amount being lost when you retry a start. <!-- gb area=sessions -->
- Fixed a long answer stopping on a heading with nothing under it. <!-- gb area=agents -->
- Fixed the Runs list overflowing its card when the list is narrow. <!-- gb area=sessions -->

## Goodboy v0.29.6

This release keeps headings in answers apart, lines Show more up with the text, and makes the picked Next step choice easy to see.

### Improved

#### Answer sections
<!-- gb area=agents image=answer-sections -->

A heading inside an answer now sits 24px under the text before it and close to the text it opens. A long answer stops at the end of its last whole block, and Show more lines up with the text.

#### Picked choice in Next step
<!-- gb area=agents image=next-step-choice -->

In Auto's Next step card the picked choice is now filled and outlined like any selected row, and Recommended is quiet text beside the advised one.

### Fixed

- Fixed Stop appearing again on the Writing the answer line of a running agent. <!-- gb area=agents -->

## Goodboy v0.29.5

This release puts agent chats in one calm column, keeps your sent message in view, and makes the Next step card short and quiet.

### Improved

#### Agent chat column
<!-- gb area=agents image=reading-column -->

The chat, its header and the message box now sit in one 720px column. Messages read larger with more room between lines, turns and blocks, and a long answer shows 12 lines before Show more. Copy appears when you point at a message or tab to it.

#### Sent message anchor
<!-- gb area=agents image=sent-anchor -->

When you send, your message now moves near the top and the reply grows below it. The view no longer jumps while you read, Jump to latest brings you back, and the last line never sits against the message box.

#### Next step card
<!-- gb area=agents image=next-step-card -->

Auto's Next step is now one neutral card with a status dot. The choices sit in one row with Recommended as a quiet tag, a hint opens only when you ask for it, and one button starts the step.

## Goodboy v0.29.4

This release adds one start form for every way in, and a limit that is exactly what the form shows.

### Improved

#### One start form
<!-- gb area=sessions image=start-form -->

New session, a session's Runs page, ⌘K and setup's Scout run now share one form. Pick Auto, Agent, Orchestrated or Preset, or pick none and Auto picks, and each kind shows only the chips it uses.

#### Guidance for every kind of run
<!-- gb area=sessions -->

Guidance now starts from your workspace text and can change for one run. Orchestrated and Preset hand it to the Orchestrator, an agent reads it in its brief, and an Auto agent and its helpers read it on every turn.

#### Run questions on the run page
<!-- gb area=workflows image=run-questions -->

A run's page now shows its questions as the same card as the transcript, with the suggested answers, the recommended one and one or many picks. Several questions page as 1 of 2 and the last Answer sends them together.

#### Steps that lost their branch
<!-- gb area=workflows image=blocked-step -->

A run step whose branch was detached from the session now shows as waiting for that branch, with Reattach, Use the session's branch or Pick a branch. A new hint waits instead of adding another stuck step, and detaching a branch a run uses asks first.

### Fixed

- Fixed a run step getting a reminder to continue while its agent waited on your answer. <!-- gb area=workflows -->
- Fixed earlier open questions in a run staying open after the agent asked again. <!-- gb area=workflows -->
- Fixed answering the newest question not moving the run. <!-- gb area=workflows -->
- Fixed the transcript card giving no count of questions left and no jump to the next one. <!-- gb area=workflows -->
- Fixed a run getting a different limit than the form showed, with No limit not meaning no limit. <!-- gb area=workflows -->
- Fixed the run page hiding whether its limit is the default or set for this run. <!-- gb area=workflows -->
- Fixed the limit menu showing no session limit, no monthly limit per provider and no amount spent. <!-- gb area=sessions -->
- Fixed a run started from the chat or a suggestion ignoring the Run defaults limit it showed. <!-- gb area=workflows -->
- Fixed Edits on the start form having no effect before the first agent started. <!-- gb area=sessions -->
- Fixed the Model chip looking and working differently on New session and on a session's Runs page. <!-- gb area=sessions -->
- Fixed agents guessing the language instead of replying and asking in the language of the session goal. <!-- gb area=agents -->
- Fixed an agent that finds missing dependencies asking you how to install them. <!-- gb area=agents -->
- Fixed Auto's replies breaking a word into two paragraphs. <!-- gb area=agents -->
- Fixed Auto's hand over notes showing as raw text. <!-- gb area=agents -->
- Fixed a Planner being refused for a task that says not to run a command. <!-- gb area=agents -->
- Fixed refusals giving no hint about what to change. <!-- gb area=agents -->
- Fixed the chat stopping in silence when Auto keeps being refused. <!-- gb area=agents -->

## Goodboy v0.29.3

This release makes runs and agents read like a person wrote them, shows every agent's model by name, and links every failure to its transcript.

### Improved

#### Runs and agents in plain words
<!-- gb area=sessions image=new-since -->

New since you last looked and Done now show each run as its kind, its agent count and its progress, such as Orchestrated, 3 agents, 3 of 5 steps, and say only what needs you. Agent rows show their role and provider, and titles drop tags, hashes and slash lists.

#### Agents panel launches
<!-- gb area=agents image=agents-fold -->

A run you started never folds away in the Agents panel now. A finished run keeps one line under it with its helper count and the most urgent state, and an agent with helpers folds to a count such as 2 helpers, Failed.

A fold opens by itself when a hidden helper needs you.

#### Agent cards with model names
<!-- gb area=agents image=auto-cards -->

Auto's agent cards, the Agents panel and the Runs grid now show the model by name with its effort, such as Sonnet 5.5 High, never a routing id. A whole Auto card opens its agent; Stop is in its right click menu and on the agent's page.

### Fixed

- Fixed a failed turn offering no way to reach the transcript at the call that failed. <!-- gb area=agents -->
- Fixed a blocked Auto run cutting its reason short. <!-- gb area=agents -->
- Fixed a run that needs a human call offering no View transcript. <!-- gb area=workflows -->
- Fixed Retry, Stop and Message this agent each appearing twice on a screen. <!-- gb area=sessions -->
- Fixed a model Goodboy no longer lists showing its raw id instead of its name. <!-- gb area=agents -->
- Fixed the limit chip not saying whether its amount is the default or which run it limits. <!-- gb area=sessions -->
- Fixed a single agent showing a spending limit it wouldn't stop at. <!-- gb area=sessions -->
- Fixed tooltips opening away from what they describe or outside the window. <!-- gb area=sessions -->
- Fixed a cut title having no full text on hover or keyboard focus. <!-- gb area=sessions -->
- Fixed Model, run settings, Asks you and limit menus opening past the window edge. <!-- gb area=sessions -->
## Goodboy v0.29.2

This release makes agents follow the decisions a session already made and keeps a run's steps on the branch the run started on.

### Fixed

- Fixed agents asking you to confirm an active session decision, even when it was written as an assumption. <!-- gb area=agents -->
- Fixed the Orchestrator's step briefs not naming the decisions that govern the step. <!-- gb area=workflows -->
- Fixed a run's steps leaving the branch the run started on when another agent added a branch or you switched branch. <!-- gb area=workflows -->
- Fixed a step starting in another worktree when its branch was removed. <!-- gb area=workflows -->
- Fixed the images of your hints not being described in the step brief and not reaching the step. <!-- gb area=workflows -->
- Fixed agents in a worktree linking dependencies or build output from another folder instead of installing them there. <!-- gb area=agents -->
- Fixed the Orchestrator and the Planner being able to run commands or edit when your settings allowed more. <!-- gb area=workflows -->

## Goodboy v0.29.1

This release lets you answer every question a run asks from its page in one go.

### Improved

#### Answering a run's questions at once
<!-- gb area=workflows image=run-answers -->

When the agent of a run asks several questions, the run page now lists each one with its own answer field and one Send answers button. The agent gets every answer together and resumes once.

If a send fails, what you typed stays and Retry sends the same answers again.

### Fixed

- Fixed an answer that didn't reach the agent having no error or Retry on the run page. <!-- gb area=workflows -->
- Fixed a question another agent was already answering showing up in the answers you send. <!-- gb area=workflows -->

## Goodboy v0.29.0

This release lets you choose how much Auto asks you, and has Auto propose its next step as a card.

### New

#### Auto asks-you level
<!-- gb area=agents image=asks-you -->

You can now choose how much Auto asks you: Every step, After the plan or Never. Pick it in Start a run, change it from the running agent's settings line, or set a workspace default in Settings.

After the plan is the default and waits only for the plan.

#### Next step card from Auto
<!-- gb area=agents image=next-step -->

Auto now proposes the next agent as a card with one main action, up to two alternatives and a hint field, instead of ending on a yes or no question. Keys 1 to 3 pick, and a hint you add survives a retry.

### Improved

#### Auto plan card
<!-- gb area=agents image=plan-card -->

The Auto plan card now shows the first steps with their file and risk counts, and View plan opens the plan. Approve plan sits at the top right of the plan view and keeps the run inside Auto.

#### Agent messages in one reading order
<!-- gb area=agents image=reading-order -->

Every agent message now starts with a one line outcome, then its artifacts, then chips, with the rest folded under Notes. Goodboy corrects the outcome when checks fail or a push didn't go through.

#### Auto plan writing
<!-- gb area=agents -->

The Claude Auto lead now writes a real plan instead of a prose one, and stays limited to reading and searching.

#### Folder filter from the Changes card
<!-- gb area=review -->

You can now click a folder in the Changes card of a pull request to open Files showing only that folder. Clear brings the whole tree back.

### Fixed

- Fixed the plan view closing instead of offering Tell Auto when Auto didn't hear a saved plan approval. <!-- gb area=agents -->
- Fixed another window's change to the Asks you level not applying at the next handoff. <!-- gb area=agents -->
- Fixed a pending confirmation being lost when you switched to Never. <!-- gb area=agents -->
- Fixed a decline from another window cancelling a child you had just confirmed. <!-- gb area=agents -->

## Goodboy v0.28.7

This release shows Auto's agents at work as live cards and opens a pull request on two short cards.

### Improved

#### Auto agents at work
<!-- gb area=agents image=auto-agents -->

A running Auto child now shows as a live card in the chat with its state, how long it has run, what it's doing right now, Open and Stop. A Working now strip above the message field lists the agents still running.

Opening a child from the chat reveals its row in Agents while Auto stays in view.

#### Messages to a busy Auto
<!-- gb area=agents image=auto-queue -->

A message you send to Auto while its agents work now reads "Waits for" under it, with Send now to hand it to Auto at once without stopping the agents.

#### Pull request on two short cards
<!-- gb area=review image=pr-cards -->

The Pull request page of a branch now opens on Commits and Changes cards instead of a list of every commit and file, and each card opens its tab. A branch with an open pull request counts its open review threads and the ones that need you.

#### Compact commits with day headings
<!-- gb area=review image=compact-commits -->

The Commits list now uses one line per commit under day headings and keeps squash, reorder and the other history actions. Your own commits drop the author name, and other authors show as initials with the full name on hover.

#### Agents panel that follows you
<!-- gb area=agents image=agents-panel -->

The Agents panel now scrolls to the agent you're on and opens the fold that hides it. Its rows line up in icon, chevron and time columns.

### Fixed

- Fixed a report, wireframe or plan an Auto agent produced not showing in the Auto chat as a card you can open. <!-- gb area=artifacts -->
- Fixed Auto losing an agent it had decided to start when the app restarted. <!-- gb area=agents -->
- Fixed a message to a blocked or stopped Auto conversation looking sent instead of saying Not delivered. <!-- gb area=agents -->
- Fixed a waiting message staying waiting after all of Auto's agents had ended. <!-- gb area=agents -->
- Fixed opening a pull request failing instead of using the base branch name. <!-- gb area=review -->
- Fixed the collapsed sidebar showing a number that overlapped the icon. <!-- gb area=app -->
- Fixed Auto claiming a Scout's result couldn't be saved when the Scout wrote no report. <!-- gb area=agents -->
- Fixed a blocked Scout being reported as ended. <!-- gb area=agents -->
- Fixed Auto sending a Reviewer to audit a commit range it couldn't read. <!-- gb area=agents -->
- Fixed a message waiting for Auto vanishing when you stopped Auto. <!-- gb area=agents -->
- Fixed the clock on a running Auto child not matching Working now and the Agents panel. <!-- gb area=agents -->
- Fixed the Changes card of a pull request losing the whole branch while the Files tab showed one commit. <!-- gb area=review -->
- Fixed Auto briefs missing the pull request, threads and checks of each mount they mention. <!-- gb area=agents -->
- Fixed Auto briefs saying none instead of unknown for a mount that wasn't read. <!-- gb area=agents -->

## Goodboy v0.28.6

This release adds a model chip where a run starts and plans parts in waves so parts that share files never run together.

### Improved

#### Model chip for runs
<!-- gb area=sessions image=model-chip -->

You can now pick the model of a run where you start it. Start a run and the New session page show a Model chip next to Run as, which follows your default and applies to that run only.

An orchestrated run shows its Orchestrator model next to Kind, and Settings > Models has a Runs section for the Auto agent and the Orchestrator.

#### Steps that end without a result
<!-- gb area=workflows image=step-ended -->

A step whose agent stopped without saying it's done now reads "This step ended without a result", with Continue and Mark step done on the run page and the agent page.

#### Plan parts in waves
<!-- gb area=workflows image=plan-waves -->

The plan page now groups parts into Runs first and Then, in parallel, and shows the files of each part and any file two parts share. A part you start by hand while another works on the same files waits and says which part it waits for.

#### Clean up merged branches
<!-- gb area=review -->

A merged branch now says Merged, work complete and offers Clean up, which removes its folder and local branch after one inline confirmation and refuses when work would be lost. Clean up N merged handles several branches at once.

#### New since you last looked
<!-- gb area=sessions image=new-since -->

A session with unseen activity now lists it under New since you last looked at the top of its overview, with Mark all seen. Its blue dot says what is new on hover.

#### Fix the push card
<!-- gb area=review image=push-reinstall -->

The Fix the push card now keeps the agent, its progress and its result when you leave the page or reload. Before a push, a worktree with missing dependencies gets Reinstall dependencies, which installs them and retries the push.

#### Run questions on the run page
<!-- gb area=workflows image=run-answer -->

A run waiting for your answer now shows the question on the run page with an answer field, so you can reply without opening the agent chat.

#### Copilot in setup
<!-- gb area=providers image=copilot-setup -->

Copilot now appears in the agents step of setup, next to the other agents.

#### Page error log
<!-- gb area=app -->

If a page of the app fails, its error, stack and component path are now written to the local app log.

### Fixed

- Fixed a step waiting forever when its agent left a command running in the background after saying it was done. <!-- gb area=workflows -->
- Fixed writing to an agent that was still wrapping up starting a second copy of it on the same conversation. <!-- gb area=agents -->
- Fixed a plan running two parts on the same files at once. <!-- gb area=workflows -->
- Fixed a merged branch showing the behind-main dot, a behind count, rebase offers or an old rebase conflict. <!-- gb area=review -->
- Fixed your queued hints being marked as read when the Orchestrator couldn't start the step it decided on. <!-- gb area=workflows -->
- Fixed session and agent titles keeping a "Title:" label or a leaked sentence. <!-- gb area=sessions -->
- Fixed a fix run over more than 12 comments showing only the first 12 as Fixing. <!-- gb area=review -->
- Fixed each Copilot turn after the first showing the whole session's premium requests. <!-- gb area=providers -->
- Fixed read-only Copilot runs accepting extra permission flags written with a value. <!-- gb area=providers -->
- Fixed Storage leaving out the Claude Code sessions Goodboy runs in its scratch folders and history copies. <!-- gb area=storage -->
- Fixed the Running list group under Needs you repeating the title instead of reading Waiting for you. <!-- gb area=sessions -->

## Goodboy v0.28.5

This release adds Copilot as a provider and groups the Running list by what you do next.

### New

#### Copilot as a provider
<!-- gb area=providers -->

You can now connect the Copilot command line tool, pick its models in the model picker and run turns on it. A Copilot turn shows how many premium requests it used instead of a cost.

### Improved

#### Running list grouped by what you do next
<!-- gb area=sessions -->

The Running list on the session overview is now grouped into Needs you, Running and Stopped. Each row shows one short status with the cause on a second line.

#### Session tools order
<!-- gb area=sessions -->

The tools at the right of a session now run from reading to acting: Explore, Context, Ask, Agents, Scripts, then Terminal. The count of sessions that need you is a small dot and a quiet number, red only when something is broken.

### Fixed

- Fixed green on a run's step bar reading as passed when it only marked a role. <!-- gb area=sessions -->

## Goodboy v0.28.4

This release makes Start a run say what it starts, and shows the question on a blocked run and the reason a push failed.

### Improved

#### Run as choice in Start a run
<!-- gb area=sessions -->

Start a run now has a Run as choice (Auto, Orchestrated, a preset or a role), and the line under the box says what Start does. It also takes images and files with the paperclip, paste or drop.

#### Question on a blocked run
<!-- gb area=workflows -->

A step that stopped on a question now shows it on the run page with an Answer field and Open agent chat. A run the Orchestrator stopped on a human call says why and offers Add a hint and continue instead of Retry.

#### Fix run comment status
<!-- gb area=review -->

Comments covered by a fix run now say Fixing, Fixed in a commit with See diff, or why the fix failed. A finished fix run groups its comments under "Fix run finished: N fixes ready for you" with Apply and resolve.

#### Failed push reasons
<!-- gb area=review -->

When a push stops on a repository check, the failure now names the check and shows its first findings. Let an agent fix the push starts an agent on the same branch that fixes it without skipping the check.

### Fixed

- Fixed an Auto run getting a 5 dollar limit you never set. <!-- gb area=agents -->
- Fixed a run's title showing a leaked reply such as "Title: the user asked for a". <!-- gb area=workflows -->
- Fixed items under Left that name no role showing as steps. <!-- gb area=workflows -->
- Fixed a planned step that repeats an existing one showing twice. <!-- gb area=workflows -->
- Fixed the Kind menu of a running run letting you change it. <!-- gb area=workflows -->
- Fixed Restart as on a stopped run starting a second run on the same branch. <!-- gb area=workflows -->
- Fixed comments you just sent to a fix run coming back selected when the fix was ready. <!-- gb area=review -->
- Fixed the Comments view saying "Nothing is waiting for the push" right after a push failed. <!-- gb area=review -->

## Goodboy v0.28.3

This release lets you attach files dropped on a message box again.

### Fixed

- Fixed dropping an image or a file on a message box, a hint or a new run showing "Couldn't attach" for any file. <!-- gb area=sessions -->

## Goodboy v0.28.2

This release lets a new install of Goodboy, or an update from an older version, open on its first start.

### Fixed

- Fixed "Migration failed: authorization denied" stopping a new install, or an update from an older version, at the first start. <!-- gb area=storage -->

## Goodboy v0.28.1

This release lets Goodboy open again after the update that stopped it at start, with your updated data kept.

### Fixed

- Fixed Goodboy 0.28.0 stopping at start with "Migration failed: authorization denied". <!-- gb area=storage -->

## Goodboy v0.28.0

This release counts what needs you across sessions and workspaces, and lets you stop agents and re-run what terminals ran.

This version updates your data in one direction. To go back to 0.27, restore the backup Goodboy made before updating.

### New

#### Needs you across sessions and workspaces
<!-- gb area=sessions screen=notifications -->

A card in Needs you now says why, and its round button goes where the reason clears. A stopped or limit-paused run, an Auto agent that needs your OK and a Slack reply waiting for approval all count, longest wait first.

The Sessions door shows how many sessions need you, red when one is broken, and the workspace picker and the dock badge add up your other workspaces too. Goodboy also shows a system banner and a number on the app icon when a session needs you while you're in another app.

#### Stopping an agent from its message box
<!-- gb area=agents -->

A running agent now has a Stop square in the message box and a Stop in its header. Esc pressed twice stops it, and a slow stop reads Stopping and then offers Force stop.

Stop all running agents stops every running agent of a session in one action. Deny answers only the call in front of you, and Never allow in the card's menu bans the command for the whole session.

#### Copy, re-run and send back commands
<!-- gb area=scripts -->

You can now copy a command an agent ran, re-run it in a terminal (typed, never run for you) or send it back to the agent from its card. Shell blocks in messages get Copy and Run in terminal.

Click a file path with a line number in the terminal or a script's output (Cmd-click in the terminal) to open your editor at that line. You can also ask the agent about a script's or terminal's output in one click.

#### Terminals and scripts after a restart
<!-- gb area=scripts -->

After a restart, a terminal that ran a command now shows "ended when Goodboy quit" with Run it again. Scripts offers to start the services that were running, and Restart on an exited terminal runs its last command again.

Scripts and Terminal in the session tools show a dot when a script runs or fails, and a script that ends in another session raises a toast with Open output. Start all services starts the whole stack.

#### Set up clones a repository
<!-- gb area=app -->

Set up can now clone a repository from GitHub, GitLab or Bitbucket into a folder you choose. The first workspace step lists the folders where your code usually lives: tick them and press Look to find your repositories.

The last step uses the same Start a run field as every session and opens on your first issue when a task tool is connected. An empty board over a repository with no commit offers Make the first commit in place.

#### Pull request series in Branches
<!-- gb area=review -->

Branches now shows Part 2 of 3 and a series strip for pull requests an agent declared as a series, and Next offers Merge in order, which stops at the first part that can't merge.

A merge carries the commit you reviewed on GitHub, GitLab and Bitbucket: if the branch moved since, nothing merges and Goodboy asks you to refresh and review again. A branch whose online copy moved reads Diverged, and the new pull request form offers Force push behind the usual confirm.

#### Changeable keyboard shortcuts
<!-- gb area=settings screen=settings/app -->

In Settings, Keyboard shortcuts, you can now click a row's keys to give it another chord. Conflicts are refused, each row has a Reset, and a changed key shows in every tooltip, the Guide and field hints.

Terminal tabs get previous, next, tab N and F2 rename. On Linux and Windows the view shortcuts are Ctrl+Shift+Alt plus the same key.

#### Ignored files and setup for new branches
<!-- gb area=settings screen=settings/workspace/projects -->

You can now tick the git-ignored files, such as local environment and config files, that a new branch should start with. Goodboy also proposes its setup (pnpm install) on the branch with a Run button.

Nothing runs and no secret travels unless you choose it.

#### Backup import preview
<!-- gb area=storage screen=settings/app/storage -->

Backup import now lists every allow rule and script, refuses a file that changed after the preview, and needs its own consent for allow-anything rules. Scripts come in disabled, and a restore brings back each workspace's After merge setting.

Storage says when a terminal keeps a clean folder from going, closes it on a click and offers Undo after a removal.

#### Continuing a stopped turn at a chosen time
<!-- gb area=providers screen=settings/providers -->

When a usage limit has no other provider to move to, the stopped turn now offers Continue at 18:40. Nothing starts until you click it, and you can cancel it.

Provider limits now trip at the same point everywhere: spend that reaches the cap counts as over it, and the budget month follows your local calendar.

### Improved

#### Database recovery
<!-- gb area=app -->

When Goodboy can't open its database, the start screen now offers Retry first, then Move aside and restart, which keeps the old file next to a new empty one. A failure in one page, drawer or studio shows a recoverable message in that panel instead of replacing the whole window.

#### State of the task on the overview
<!-- gb area=sessions -->

The overview now shows the one-sentence State of the task under the goal, with when it was written, gray when it's old or when a pull request moved after it. The Done card lists the last three finished items with who did them and how long ago.

When every branch of a session is merged or closed, Next offers Archive this session, and the Done lane has a menu to archive what's in it or what's older than 7 days, each with Undo.

#### One look for icons, forms, menus and motion
<!-- gb area=app -->

Icons now share one size and stroke weight, form fields type at 13px, and menus, bars and drag ghosts share one floating surface. Looping working signs pause in a hidden window.

The sidebar ranks Sessions and Tasks first, then Workflows, Chat and Terminal. The theme moved from the top bar to Settings and the palette, and the top bar says Search or run.

#### More contrast and screen reader
<!-- gb area=settings screen=settings/app -->

Settings, General now has a More contrast switch, which is also on when your system asks for it. A screen reader hears one sentence per finished turn and when a session needs you, instead of every transcript row.

### Fixed

- Fixed merge, mark ready, reopen, convert to draft and close acting on the wrong repository instead of the branch on screen. <!-- gb area=review -->
- Fixed GitLab and Bitbucket review comments not refreshing on their own. <!-- gb area=review -->
- Fixed sessions falling back to Full access when a workspace or its saved permission mode was missing or unknown. <!-- gb area=settings -->
- Fixed a single `*` in a permission rule crossing `;`, `&&` or `|`. <!-- gb area=agents -->
- Fixed issue and check text reaching agents without being marked as untrusted. <!-- gb area=agents -->
- Fixed a turn being able to use another workspace's integration credentials through the bridge. <!-- gb area=integrations -->
- Fixed the bridge socket having no limits on line size, users, connections or idle time. <!-- gb area=integrations -->
- Fixed the phone connection accepting idle and flooding connections. <!-- gb area=app -->
- Fixed the phone connection showing deleted sessions and absolute paths. <!-- gb area=app -->
- Fixed the phone connection accepting an agent that isn't in the session. <!-- gb area=app -->
- Fixed a new iPhone pairing without asking for your OK. <!-- gb area=app -->
- Fixed paired iPhones having no name or Revoke of their own. <!-- gb area=app -->
- Fixed iPhone turns running above Edits allowed. <!-- gb area=app -->
- Fixed a prompt with a pasted key showing in the process list for Claude and Codex runs. <!-- gb area=agents -->
- Fixed the process monitor showing prompt text. <!-- gb area=agents -->
- Fixed the app accepting raw database statements and git revisions that could write files outside its own folders. <!-- gb area=storage -->
- Fixed files the app reads or deletes for you not being checked against their own folder, so a bad link or stray path could reach other files. <!-- gb area=storage -->
- Fixed provider install and login, editor launch and file open running things outside fixed lists. <!-- gb area=providers -->
- Fixed Open opening executable files. <!-- gb area=providers -->
- Fixed connected GitLab, Jira and Bitbucket accounts sending their token to hosts other than the one they were connected with. <!-- gb area=integrations -->
- Fixed GitLab and Jira connections working without https. <!-- gb area=integrations -->
- Fixed Goodboy's data folder and database files being readable by other users. <!-- gb area=storage -->
- Fixed leftover temporary chat folders from a crash staying after start. <!-- gb area=storage -->
- Fixed bug reports, the process monitor and git errors leaving some keys visible, including Linear, Sentry, Atlassian and Slack app tokens and bearer values. <!-- gb area=app -->
- Fixed forgetting a key not removing it at once. <!-- gb area=providers -->
- Fixed API key checks printing the key instead of saying valid, rejected or not checked. <!-- gb area=providers -->
- Fixed a failed save leaving a key behind. <!-- gb area=providers -->
- Fixed GitHub actions silently using the account signed in to gh when the saved key couldn't be read. <!-- gb area=integrations -->
- Fixed a message full of nested notes or hostile text freezing the window. <!-- gb area=sessions -->
- Fixed a link that couldn't be opened showing an error report instead of a notification. <!-- gb area=app -->
- Fixed mailto links opening instead of showing as plain text. <!-- gb area=app -->
- Fixed remote images reaching some reserved network ranges. <!-- gb area=app -->
- Fixed unexpected keys in model output slipping past validation. <!-- gb area=app -->
- Fixed undoing an archive whose sessions couldn't be restored saying Undone instead of saying nothing changed. <!-- gb area=sessions -->
- Fixed a broken artifact hiding the rest of a session's artifacts. <!-- gb area=artifacts -->
- Fixed saving a workspace setting letting a second window undo another one's change. <!-- gb area=settings -->
- Fixed a refused setting value not showing its name. <!-- gb area=settings -->
- Fixed pinned sessions, the Auto limit, the terminal folder and a folder's face staying behind when you deleted the workspace or folder. <!-- gb area=settings -->
- Fixed a setting that folders override not saying how many folders use their own value. <!-- gb area=settings screen=settings/workspace/projects -->
- Fixed a folder's own After merge rule not being marked From project. <!-- gb area=settings screen=settings/workspace/projects -->
- Fixed a setting saved in one window not showing in your other windows at once. <!-- gb area=settings -->
- Fixed a reply being marked seen while the window wasn't in front. <!-- gb area=settings -->
- Fixed background screens checking terminals, ports and Auto agents while the window was hidden. <!-- gb area=app -->
- Fixed idle Auto sessions still polling. <!-- gb area=app -->
- Fixed Send looking and being named differently in the session, Ask and Chat composers. <!-- gb area=sessions -->
- Fixed a refused send overwriting what you typed meanwhile. <!-- gb area=sessions -->
- Fixed comment boxes saving, cancelling and showing buttons differently from one another. <!-- gb area=review -->
- Fixed long reply threads folding differently across the app. <!-- gb area=review -->
- Fixed a Chat answer starting anyway when you stopped it before the provider had started. <!-- gb area=sessions -->
- Fixed image preview letting focus wander instead of landing on Close, staying inside on Tab and returning to where you were. <!-- gb area=app -->
- Fixed rail flyouts and session hover cards not following their anchor on scroll and resize. <!-- gb area=app -->
- Fixed the task drag ghost slipping under popovers. <!-- gb area=app -->
- Fixed a session with no title not reading Untitled session in the Now popover, toasts and the rail. <!-- gb area=sessions -->
- Fixed the switcher showing last seen times in an inconsistent form. <!-- gb area=sessions -->
- Fixed the Files tree indenting each level differently from the Changes tree. <!-- gb area=sessions -->
- Fixed Auto agents and CI fixer not having their own colors. <!-- gb area=app -->
- Fixed placeholders, integration chip labels and control borders losing contrast on some surfaces. <!-- gb area=app -->
- Fixed being able to create chained starts (After another workflow). <!-- gb area=workflows -->
- Fixed the New session field, the Scripts pane and failed turns using inconsistent labels. <!-- gb area=app -->
- Fixed skills you write in Goodboy not being saved in the Goodboy skills folder of your project. <!-- gb area=settings -->
- Fixed opening the bell marking everything as read, not only what you saw. <!-- gb area=app screen=notifications -->
- Fixed the bell not scrolling past eight rows, counting every unread notification and showing the number on its icon. <!-- gb area=app screen=notifications -->
- Fixed Needs action listing things you no longer owed. <!-- gb area=inbox screen=notifications -->
- Fixed a link such as Open spend staying in the list after you used it. <!-- gb area=inbox screen=notifications -->
- Fixed Tasks not marking what arrived since you last looked with a dot and a 2 new count. <!-- gb area=inbox screen=inbox -->
- Fixed the sidebar row not showing a dot for something assigned to you. <!-- gb area=inbox screen=inbox -->
- Fixed a list showing an agent that waits for a permission as Running instead of Needs permission. <!-- gb area=agents -->
- Fixed the Runs page not putting what needs you first. <!-- gb area=agents -->
- Fixed a running agent that had been silent and idle for 5 minutes not saying Quiet for N min. <!-- gb area=agents -->
- Fixed a window that stops answering leaving no report you can send. <!-- gb area=agents -->
- Fixed the Agents tool leaving out agents you started yourself. <!-- gb area=agents -->
- Fixed an agent in the Agents tool not opening beside the tree, with j and k to hop between agents. <!-- gb area=agents -->
- Fixed switching workspace quickly showing the previous workspace's sessions. <!-- gb area=sessions -->
- Fixed a failed load not keeping the workspace you were in. <!-- gb area=sessions -->
- Fixed moving a folder into the open workspace, or merging workspaces, stopping running agents. <!-- gb area=agents -->
- Fixed Planner runs not being cancellable. <!-- gb area=agents -->
- Fixed memory growing without bound on a stuck side job or a flood of blank agent lines. <!-- gb area=agents -->
- Fixed cancelling a provider login leaving what it started running. <!-- gb area=providers -->
- Fixed a terminal or script that stopped reading freezing the window or Stop. <!-- gb area=providers -->
- Fixed starting a turn or a chat re-running the CLI version checks. <!-- gb area=agents -->
- Fixed an agent that was still streaming losing its history next to the live output. <!-- gb area=agents -->
- Fixed moving a conversation to another model not carrying your original request or saying what was carried over and left out. <!-- gb area=agents -->
- Fixed a message sent twice starting two runs. <!-- gb area=agents -->
- Fixed a branch whose remote couldn't be reached looking up to date instead of reporting the failed fetch. <!-- gb area=review -->
- Fixed changed-file lists misreading non-English file names. <!-- gb area=review -->
- Fixed a project whose only remote has an unusual name being probed on one remote and pushed to another. <!-- gb area=review -->
- Fixed moving a project's folder touching a neighbor folder with a similar name. <!-- gb area=storage -->
- Fixed undoing a bootstrap move losing a branch that gained commits. <!-- gb area=storage -->
- Fixed a branch whose name contains a pipe missing from branch cleanup. <!-- gb area=review -->
- Fixed Goodboy overwriting an ignore file it couldn't read. <!-- gb area=review -->
- Fixed a redirect to another host receiving your key. <!-- gb area=integrations -->
- Fixed rate-limited reads on GitLab, Bitbucket and Jira not retrying on their own. <!-- gb area=integrations -->
- Fixed merge requests Goodboy opened on GitLab force deleting the source branch. <!-- gb area=integrations -->
- Fixed a draft title being prefixed twice. <!-- gb area=integrations -->
- Fixed a hung gh command wedging a card. <!-- gb area=integrations -->
- Fixed merging a GitLab merge request from Tasks ignoring the merge method the project prefers. <!-- gb area=inbox screen=inbox -->
- Fixed task lists showing a slow answer for a workspace you left. <!-- gb area=inbox screen=inbox -->
- Fixed Next not offering to move the linked Linear or Jira item of a shipped session to Done. <!-- gb area=integrations -->
- Fixed a failed push not offering Retry push or saying your work was still on the branch. <!-- gb area=app -->
- Fixed a rejected Linear or Bitbucket sign-in not offering Reconnect. <!-- gb area=app -->
- Fixed GitLab or Bitbucket going quiet with no notice, Retry or back-online message. <!-- gb area=integrations -->
- Fixed an empty board not showing the five lanes with one line each and a single New session. <!-- gb area=sessions -->
- Fixed an empty Activity not showing the steps a run takes. <!-- gb area=sessions -->
- Fixed What was done leaving out the files a turn wrote. <!-- gb area=sessions -->
- Fixed the restore question not naming the other agent that wrote the same file. <!-- gb area=sessions -->
- Fixed a rebase started in a terminal not showing a banner with Continue, Open terminal and Abort. <!-- gb area=review -->
- Fixed a failed rebase action not staying with its own branch. <!-- gb area=review -->
- Fixed pushing from the header, the panel or after a rebase leaving different traces in the pull request description, the edited replies and the history entry. <!-- gb area=review -->
- Fixed pressing create again opening a second pull request when Goodboy couldn't save the link to the first. <!-- gb area=review -->
- Fixed a hint typed under Fix with agent not applying when you pressed the verb from the Next list. <!-- gb area=review -->
- Fixed cards on the overview, board and switcher cutting titles and actions at narrow widths. <!-- gb area=sessions -->
- Fixed long run step and card names being cut instead of wrapping. <!-- gb area=sessions -->
- Fixed a step whose name matches its role showing the role twice. <!-- gb area=workflows screen=workflows/steps -->
- Fixed a failed module load showing an error string instead of plain words. <!-- gb area=workflows screen=workflows/steps -->

## Goodboy v0.27.15

This release keeps menus next to the button that opened them, and wraps a long row instead of stretching the menu.

### Improved

#### Menus next to their button
<!-- gb area=sessions image=next-menu -->

Menus now have a fixed maximum width and open under their button. A stopped rebase folded into an Update card reads as a title naming the branch that stopped, with a short detail under it.

A long detail wraps to three lines at most.

### Fixed

- Fixed a long agent reply with many unclosed plan or handoff tags stalling the transcript while it rendered. <!-- gb area=sessions -->

## Goodboy v0.27.14

This release brings back Auto on Cursor, lets Codex agents rebase in their worktree and makes pull request writes act on the branch on screen.

### Improved

#### Icon-only session tools
<!-- gb area=sessions image=tool-rail -->

Ask, Terminal, Explore, Context, Agents and Scripts are now icons in a narrow rail, with the name and shortcut on hover. The Context dot sits on its icon.

### Fixed

- Fixed Auto not running on Cursor. <!-- gb area=app -->
- Fixed Codex agents stopping with Operation not permitted when they rebased, merged or committed inside a session worktree. <!-- gb area=app -->
- Fixed pull request actions, reviewers, linked issues and the pull request text going to the wrong repository instead of the branch on screen. <!-- gb area=review -->
- Fixed a refused review request not saying why. <!-- gb area=review -->
- Fixed Needs you asking you to approve a plan, or saying Auto was stuck, for an agent that was deleted. <!-- gb area=sessions -->
- Fixed opening the bell marking every notification read. <!-- gb area=app -->
- Fixed an Auto agent waiting for your OK or your answer reading Queued with Stop agent. <!-- gb area=sessions -->
- Fixed the run's spend cap chip counting only the run's spend against the session limit. <!-- gb area=workflows -->
- Fixed script output breaking accents, check marks and emoji. <!-- gb area=app -->
- Fixed the unread reply button on a board card opening the first agent of the session instead of the one that replied. <!-- gb area=sessions -->
- Fixed a review thread's new commits preview reading the wrong repository. <!-- gb area=review -->
- Fixed a review thread's new commits preview not saying when it couldn't read the commit. <!-- gb area=review -->
- Fixed Change folder in a terminal gluing the cd to a half-typed command. <!-- gb area=app -->

## Goodboy v0.27.13

This release makes the Pull request page lead with its next step and sorts the Overview into five cards.

### New

#### Next step on the Pull request page
<!-- gb area=review -->

The branch header's one button is now the next step: Request review, Fix checks, Fix comments, Mark ready for review, the merge method, Push or Rebase on main. Other actions wait in the ⋯ menu with their reason.

A strip under the title says Checks, Review, Merge and Branch once, and Checks opens its tab. Reviewers sit in a side column with their verdict.

#### Page for a branch with no pull request
<!-- gb area=review -->

Every branch row now lands on Pull request. With no pull request yet, the page names the branch, says whether it's pushed and how far ahead or behind it is, and offers Push or Rebase on main.

Its strip shows Local checks: Passed or Declined from the last pre-push hook since Goodboy started, else Not run.

#### Overview in five cards
<!-- gb area=sessions -->

The Overview now sorts a session into Needs you, Running, Next, Branches and Done, in that order, each with its count. An empty card stays hidden.

Running rows show the kind, the step bar and the run's own primary button. Open the full log, in the session menu and `⌘K`, shows the whole log.

#### Asks you for runs
<!-- gb area=workflows -->

Asks you now sets when a run stops for you. Its values Every step, After the plan and Never replace Ask me, Balanced and Autopilot for runs, and search still finds the old names.

Asks you is a chip on the run page, in Run defaults and on the New session page for Orchestrated and Preset workflows, where it opens on Every step.

### Improved

#### Run settings in popovers
<!-- gb area=workflows -->

The run page now shows a line of chips: Kind, Asks you, Limit and Models, each with one popover that names where its value comes from. Once work started, the Kind chip starts a second run with the same goal, and the first one keeps going.

#### One button on each run page
<!-- gb area=workflows -->

The run header now shows one primary: Answer, Raise limit, the next step, or Pause and Resume run. Stop run moved to the ⋯ menu, behind its confirm.

#### Settings chips on agent pages
<!-- gb area=agents -->

Agent and Auto agent pages now show their settings as chips above the composer, which keeps only the message. An Auto limit never passes the session limit: the smaller one wins.

#### Run defaults chips
<!-- gb area=settings -->

Settings, Run defaults now sets Asks you, Limit, Models and the Auto limit with the run page's chips. While a session is open, New runs in this session start as sets that session's default, with Undo.

#### Named session tools
<!-- gb area=sessions -->

Session tools now show a word beside the icon. Archive, Delete and Restore moved to More session actions next to Pin, and Spend and limit opens the session spend.

### Fixed

- Fixed the branch header keeping its button and push while the rebase panel showed a stop. <!-- gb area=sessions -->
- Fixed the GitLab merge request form not opening from the branch on screen with its title and description filled in. <!-- gb area=review -->
- Fixed branch tabs, Checks and pull request actions reading the session's write branch instead of the branch on screen. <!-- gb area=review -->
- Fixed a merge held by an open rebase stop pointing at a hidden Rebase button. <!-- gb area=review -->

## Goodboy v0.27.12

This release makes New session start from the task and ask what kind of run, and shows a stopped rebase in one panel you can act on.

### New

#### New session from the task
<!-- gb area=sessions -->

You can now write the task first, or use Pick from Tasks. Then What kind of run? offers Workflow or Agent, each with one line and an example, and the form shows only that kind's controls.

Not sure? Describe it and Auto picks lets Auto choose. Where is optional: leave it on Auto picks, or pin folders yourself.

#### Folders picked by agents
<!-- gb area=agents -->

With nothing pinned in Where, a new session now adds the workspace's only repo, the repo of a linked GitHub or GitLab issue, and the repos the task names. Past the session's allowance, a folder becomes a suggestion you accept.

An Auto agent that writes, with no folder, adds the repo its task names before it asks where to work.

#### Stopped rebase panel
<!-- gb area=sessions -->

A stopped rebase now shows one panel on its own branch page, with the files or the new online commits and one row of actions to resolve, keep, undo or retry. A failed action keeps its error in the panel with Retry.

The stop survives a restart and opens on its own branch. In Next, its row names the branch and offers the action that fixes it.

### Improved

#### One name for each kind of run
<!-- gb area=sessions -->

The route line, Change, Settings and the Runs list now call a run Workflow or Agent, then Orchestrated, Preset, Auto agent or the role, the same names New session uses. `⌘K` offers New workflow session and New agent session.

#### Update all for stopped branches
<!-- gb area=sessions -->

In Next, Update all now rebases the branches behind and the stopped ones, one at a time, and brings online commits in where they moved. It never starts Auto: a conflict stays as its own row, and a branch that fails keeps its error on its row.

#### Goal offer notice
<!-- gb area=sessions -->

When a session has linked work and no goal, the overview now shows a notice with the issue, Write title and goal and Not now.

### Fixed

- Fixed the Pull request page showing the create form instead of the pull request of the branch you opened. <!-- gb area=review -->
- Fixed the Checks tab on the Pull request page not reading the branch you opened. <!-- gb area=review -->
- Fixed a branch losing its known pull request when its pull request check came back empty. <!-- gb area=review -->
- Fixed the Conflict chip, the rebase line and the Next row staying after git showed the branch rebased and clean. <!-- gb area=sessions -->
- Fixed a stopped rebase on a merged, closed or removed branch staying in Next. <!-- gb area=sessions -->
- Fixed an orchestrated run in the Overview opening the Runs list instead of that run. <!-- gb area=sessions -->
- Fixed the rebase panel not offering Push for a branch with no pull request and unpushed commits. <!-- gb area=sessions -->
- Fixed pickers such as Group by and the terminal picker not moving with the arrow keys, closing on Escape and Tab, or marking the current value. <!-- gb area=app -->

## Goodboy v0.27.11

This release makes Start a run the one way to start work, and shows how and why Auto runs each run.

### New

#### Changing how Auto runs a run
<!-- gb area=sessions -->

Under a run that Start a run routed, one line now shows what Auto chose and why. Change runs it as a plan with steps or as one agent, starts it from another preset or none, and switches between Follow the preset and Adapt as it goes.

A run that already started work starts again as what you picked, with what the first one found. Start every run in this session like this keeps your choice for the session, and Settings, Workspace sets it for new runs.

#### Presets as the plan a run starts from
<!-- gb area=workflows -->

A run from a preset now keeps the preset's steps as its plan. With Adapt as it goes, Auto can add, move or skip a step, and the checklist tags each one with its reason.

With Follow the preset, Auto stops and asks before any change, with Add it, Skip or Switch to adapt. A pinned step always runs as the preset wrote it.

### Improved

#### Start a run as the one way to start
<!-- gb area=sessions -->

The separate start forms, the New session tabs and the Start an agent popover are gone. New session is now your folders above the Start a run field, and the New menu keeps Start a run, Write a report and Draw a wireframe.

Type @Scout or another role to start that role at once.

#### Preset matching by what presets do
<!-- gb area=workflows -->

Start a run now picks a preset when your ask shares words with its description or step titles, not only its name. A name match still ranks first, and among equal matches the preset you used last in the session wins.

## Goodboy v0.27.10

This release adds Start a run, which picks how to run what you write, and groups Next by what you do.

### New

#### Start a run
<!-- gb area=sessions -->

You can now write what you want done at the top of New session or a session's Runs page and press Start. Goodboy picks a plan, one of your presets or one agent from what you wrote, and keeps the reason with the run.

If the start fails, your text stays and Start becomes Retry. Start a run is also in the New menu and in `⌘K`, which offers it from each preset.

### Improved

#### Next grouped by what you do
<!-- gb area=sessions -->

In the new overview, Next now sorts its rows into Decide, Fix, Update and Ship, in that order, each folding behind its name with its count. A branch, pull request or plan shows once per group.

Fix retries every stuck agent at once, Update rebases every branch behind with Rebase all, and a click on a row opens its place.

#### One Runs entry for every run
<!-- gb area=sessions -->

Preset runs, orchestrated runs, Auto conversations and the agents you started now sit in one rail entry, Runs, one row per request, newest first. A link to the old Orchestrated, Agents or Auto agents page opens Runs.

### Fixed

- Fixed an agent Auto started that you stopped or declined staying in Next instead of moving to What was done with Retry. <!-- gb area=agents -->
- Fixed an agent Auto started that a later agent replaced on the same branch waiting in Next. <!-- gb area=agents -->
- Fixed deleted or moved Auto agents showing as stuck in Next, Now or What was done. <!-- gb area=agents -->
- Fixed a stuck agent in Next reading as the request Auto sent it instead of its role and state. <!-- gb area=agents -->
- Fixed a stopped rebase of a branch that is still behind getting a card of its own instead of joining the branches behind card. <!-- gb area=sessions -->

## Goodboy v0.27.9

This release shows the way up from where you are on every page, and writes agent text in live wherever it lands.

### Improved

#### Page trail
<!-- gb area=app -->

Each page in a session now draws a trail above its title, from the session down to the run, agent, artifact, branch, file or issue you're on. A crumb takes you up to that level, `⌘↑` goes up one, and Back after a crumb returns where you were.

Tasks, Impact spend records and archived chats name their place in the band at the top of the studio, and an opened issue has its own address, so Back returns to the list.

#### Live text from agents
<!-- gb area=agents -->

Ask answers and the workspace chat now write in with the same fade as an agent's conversation. Auto child results, an agent's recorded outcome and the Debugger finding write in as they land.

Review replies, decisions, commit and pull request text, Orchestrator cards and handoffs fade in once as a run lands them. Text you open later or load after a reload shows whole.

## Goodboy v0.27.8

This release makes the Agents drawer read like Activity and opens a Goodboy menu on right click for every row.

### Improved

#### Agents drawer as a tree
<!-- gb area=agents -->

The Agents drawer now reads like the Activity rail: Now on top, each agent joined to the one that started it, the newest launch first. Every parent folds with its chevron or the arrow keys, and a settled tree folds to one row with its agent count.

An agent Auto starts is named by its task, the same name in the drawer, the transcript, Next and Now.

#### Goodboy menu on right click
<!-- gb area=app -->

A right click on a session, agent, branch, pull request, changed file, check, review comment, decision or question row now opens its Goodboy menu, never the system menu. Selected text, text fields and the terminal keep the system menu.

#### Now card with a Stuck state
<!-- gb area=sessions -->

The Now card now keeps its groups in the order they started and shows one count of what waits on you, which takes you to Next.

When an agent Auto started can't go on, Now says Stuck, names it and gives the reason in words, with Answer and Stop, and Retry when the agent can run again. A finished agent shows what it reported.

#### One color per branch state
<!-- gb area=sessions -->

Each branch state now has one color across the Now card and the rail: merged violet, approved and ready to merge green, open and in review blue, changes requested and conflicts amber, failing checks red. Every branch row says one fact.

### Fixed

- Fixed Auto setting money aside for each agent it started, which stopped new agents before the limit was really spent. <!-- gb area=agents -->
- Fixed an agent Auto started being cut at 30 minutes while it kept working, instead of only after 30 minutes with no activity. <!-- gb area=agents -->
- Fixed a stopped, timed out or failed agent Auto started starting over instead of continuing its own work in its worktree. <!-- gb area=agents -->
- Fixed running agents not being allowed to finish when a limit was reached. <!-- gb area=agents -->

## Goodboy v0.27.7

This release has Auto check and push what its agents write, and shows Claude and Cursor answers sooner.

### New

#### Auto checks and pushes agent work
<!-- gb area=agents -->

You can now mark a project script as an Auto check from its row in the folder's scripts. When an agent Auto started finishes its changes, Goodboy runs those scripts, and the card says Checks green, Checks red or Not checked with the reason.

Auto can ask Goodboy to push the agent's branch once the agent is done and its checks aren't red. A force push keeps a backup of the online commit, waits for your Force push or Don't push, and Put back restores it. Agents Auto starts can't push on their own.

#### Role glyphs in the Preset menu
<!-- gb area=workflows screen=workflows -->

Each preset in the Preset menu now shows one role glyph per step, in step order, with +n after the fifth. Hover or focus a glyph for a card with its role, step, model, effort and instruction.

### Improved

#### Focused briefs for Auto agents
<!-- gb area=agents -->

An agent Auto starts now reads its own brief and the goal, without the session's decisions. Auto can hand it chosen decisions in full and give a Scout a branch's commits, pull request, open review threads and checks.

#### Claude and Cursor answers as they arrive
<!-- gb area=agents -->

With a Claude or Cursor CLI that offers partial output, an answer now writes in as the model produces it, so the first words show sooner. Other providers and older CLIs write in whole blocks as before.

#### One hover card for facts
<!-- gb area=app -->

A timeline role or model, a check, a usage limit, a commit mark, a diff file header, an artifact badge, an Agents row and a branch row now open one card of labeled facts on hover or keyboard focus. Tooltips that repeated the text on screen are gone.

## Goodboy v0.27.6

This release makes answers write in at a steady pace and adds a new session overview to try.

### New

#### Live answer writing
<!-- gb area=agents -->

An agent's answer now writes in at a steady pace, with the newest words fading in softly. Only live text moves: a reload, search and copy show the whole text, and with reduced motion on it appears at once.

On a long answer the view holds at its top while the rest writes in below, and Jump to latest follows it.

#### Session overview toggle
<!-- gb area=sessions -->

A Classic and New toggle now sits left of New in a session header. Classic stays the default, and the choice holds for every window.

The new overview opens with Now: one row per branch with a track of seven steps, the step it stands at and what blocks it. Next is one stack of cards, What was done lists finished work by day, and Full log opens the log in a drawer.

#### Agents panel for runs and Auto
<!-- gb area=agents -->

Opening a preset run or Auto no longer swaps the session rail for its agents. Agents in the session tools (⌘⌥L) now shows them as a tree, and an agent opens its transcript in the drawer, where Back to agents returns.

### Improved

#### Auto spend limit
<!-- gb area=agents -->

An Auto tree now stops only at the spend limit you set. It pauses at the limit and says what it spent, and Raise to or Change limit sets a new one in place so the tree goes on.

#### One line per branch in the Projects card
<!-- gb area=sessions -->

Each branch is now one line: its pull request state as a colored glyph, its title or branch name, and one chip only when something needs you. Live branches come first and finished ones fold into one line.

Click a branch and its pages open under its row, with no level to step back from.

#### Branch states in Rebase all
<!-- gb area=sessions -->

While Rebase all runs, each branch row now shows its own state: Rebasing, Queued, Conflict, Auto resolving, Rebased by Auto or Failed with the cause in its tooltip. The card header counts Rebasing 2 of 9 with Abort beside it.

### Fixed

- Fixed a message typed in an agent's drawer going to Auto and sharing Auto's draft. <!-- gb area=agents -->
- Fixed the usage card clipping its values. <!-- gb area=agents -->
- Fixed the chat moving while you scrolled up and a row above showed or grew. <!-- gb area=agents -->
- Fixed the diff moving while you scrolled up and a file above showed for the first time. <!-- gb area=review -->

## Goodboy v0.27.5

This release keeps the files list beside the diff in place while you scroll the changes.

### Fixed

- Fixed the files list beside the diff jumping up or down while you scrolled the diff. <!-- gb area=review pr=2023 -->

## Goodboy v0.27.4

This release makes Next name the branch it opens a pull request for, and brings back the Projects name in the rail.

### Fixed

- Fixed the session rail calling a git project's card Folders. <!-- gb area=sessions pr=2021 -->
- Fixed the plus buttons in the rail not lining up on one edge. <!-- gb area=sessions pr=2021 -->
- Fixed Open a pull request in Next not naming its branch. <!-- gb area=sessions pr=2019 -->
- Fixed pull request cards disappearing for every branch while any agent ran. <!-- gb area=sessions pr=2019 -->
- Fixed Next still offering Start Implementer after Auto handed a plan to an Implementer. <!-- gb area=agents pr=2020 -->
- Fixed a plan Auto revised showing its old text until you switched sessions. <!-- gb area=agents pr=2020 -->

## Goodboy v0.27.3

This release makes a folder without git a full workspace and lets Auto pick each model from the role, the provider and the step.

### New

#### Plain folders without git
<!-- gb area=storage -->

A folder with no git history now opens as a workspace. Goodboy asks what it's for, Code project or Documents, and preselects the answer from what the folder holds.

In a Documents folder, Word, PDF, Pages, Keynote, Numbers, Excel and PowerPoint files are read and never rewritten.

#### In-place edits with every turn saved
<!-- gb area=sessions -->

One session now writes in a plain folder at a time, in the folder itself. Another session that wants to write waits, and can answer without editing meanwhile.

Goodboy saves the files a turn may change before it runs, and each writing turn ends in a card with Review changes and Restore turn. Changes in the session rail lists every turn with its files.

#### First commit and git that appears later
<!-- gb area=sessions -->

You can now track a Code folder with git when it's created or later from Settings, Folders. Goodboy shows what goes in before the first commit and leaves out dependencies, build output and secrets.

When git appears in a folder on its own, a Code folder switches to it between turns, and a Documents folder asks once.

#### Models by role, provider and step
<!-- gb area=providers -->

Auto now picks a model for each role from one ladder per provider, five rungs from Quick to Top, and a small or large step moves the rung. The Models page shows what Auto runs for each size.

A switch for typed requests, off by default, lets a short classifier start a Scout, Planner, Debugger or Reviewer when it's sure.

#### Boot splash
<!-- gb area=app -->

Goodboy now starts on a splash with the tile, the name and a progress bar that fills with each boot phase, then crossfades into the app. Light theme never flashes dark.

### Improved

#### Select without checkboxes
<!-- gb area=sessions -->

Sidebar sessions and Board cards now select by clicking with Shift, Option, Command or Control, or with Select in the row menu. Branches, Review and Storage keep their checkboxes.

#### Branch rows
<!-- gb area=sessions -->

A branch row now reads the pull request title, else the branch name, with one signal: failing checks, a conflict or commits behind. The host shows as a logo alone.

#### Light theme backdrop
<!-- gb area=app -->

The backdrop glow is now stronger in light theme.

#### Agents and Auto agents markers
<!-- gb area=sessions -->

Agents no longer reads Deprecated. Auto agents keeps its Experimental marker, now in the attention yellow.

#### Composer toolbar in a narrow drawer
<!-- gb area=sessions -->

The composer toolbar now stays inside a narrow drawer.

### Fixed

- Fixed a failed Auto start not keeping its cause on the row. <!-- gb area=agents -->
- Fixed a history rewrite being handed to Auto, which now says to use the History flow or an Implementer. <!-- gb area=agents -->
- Fixed Auto giving a task that runs a command to a role without a shell. <!-- gb area=agents -->
- Fixed artifact text inside a code fence showing in the chat. <!-- gb area=artifacts -->
- Fixed an unclosed artifact block showing as an artifact instead of text. <!-- gb area=artifacts -->
- Fixed a child's answer in the drawer not rendering as markdown. <!-- gb area=agents -->
- Fixed the close shortcut not closing the terminal tab with the sessions list on screen. <!-- gb area=app -->
- Fixed a run's count row losing its place when the run opened or folded. <!-- gb area=agents -->
## Goodboy v0.27.2

This release turns setup into one guided flow and makes every surface say folder instead of project.

### New

#### Setup in four steps
<!-- gb area=app -->

You can now set up Goodboy in four steps: Agents, Tools, Workspace and First session. Setup pauses and resumes, and Home offers Resume setup while it's unfinished.

Agents are checked one by one, with sign in and install in place. One New workspace form covers repositories and plain folders.

#### Home with one New workspace door
<!-- gb area=app -->

Home now shows one New workspace door, also on ⌘N. Each workspace row says how many folders it holds.

#### Rebase all
<!-- gb area=sessions -->

A rebase conflict now asks you in place. Rebase all rebases the clean branches and hands only the conflicted ones to one Auto run, with an option to tidy commits.

### Improved

#### Folder instead of project
<!-- gb area=app -->

Every surface now says folder for a Goodboy folder. Search and the palette still find the old words.

#### Session rail and sidebar
<!-- gb area=sessions -->

The plus on the Folders card connects a folder, and the plus on a folder row makes a branch or worktree. Sessions and Monitoring show a dot instead of top bar banners, and Impact is back in the sidebar.

The Sessions filter has been rebuilt. Archive asks first, with one confirm for many sessions, and keeps agents running. Long branch names are cut at the end.

#### Next and Activity
<!-- gb area=inbox -->

Next no longer repeats what Activity offers, and Activity icons now match what they stand for. Runs, Orchestrated, Agents and Auto agents explain themselves in two lines.

#### Auto results in each agent's card
<!-- gb area=agents -->

Each agent's result now sits in that agent's card, under the turn that read it.

#### Guide and Settings
<!-- gb area=settings -->

The Guide now opens on chapter pages, with search. Settings is a tree with App, Workspace, Providers and models and Integrations, and iPhone pairing sits in Settings.

#### Search and the palette
<!-- gb area=app -->

⌘K and ⌘F now open in a compact form.

#### One update card
<!-- gb area=app -->

Updates now use one card, and the version pill stays on one line. What's new shows dates.

#### Rows with their actions
<!-- gb area=app -->

Notification, commit, storage and branch rows now show their actions where they belong. The macOS menu bar and the Goodboy menu have been rebuilt.

#### Provider and integration pages
<!-- gb area=providers -->

Provider and integration pages now have one menu, and their dots only mean needs you.

#### Newer models and corrected prices
<!-- gb area=providers -->

Haiku 5.5, GPT-6 Luna and Sol, and the current Cursor, Gemini, OpenRouter and opencode rows are now listed, with corrected prices and context windows.

### Fixed

- Fixed file versions ignoring the session marker. <!-- gb area=sessions -->

## Goodboy v0.27.1

This release gives every start one verb and lets you send a hint to keep a finished orchestrated run going.

### Improved

#### One verb for every start
<!-- gb area=sessions -->

Starting work now reads the same everywhere: Run a workflow, Run an Orchestrator, Start an agent and Start an auto. Search still finds the old names.

#### Roles in a readable list
<!-- gb area=agents -->

The Role picker in Start an agent now opens under its chip as a one column list, each role with its icon, its name and a one line hint.

#### Experimental and Deprecated markers
<!-- gb area=agents -->

On the session rail, Auto agents now carries a quiet Experimental marker and Agents a Deprecated one. Hover a marker to read why in one short line.

#### Start an auto from the Auto agents page
<!-- gb area=agents -->

You can now start an auto from the Auto agents page, from its empty state or from its header. Both open the Auto form of the New drawer, with files, model and limit.

#### Continue a complete orchestrated run
<!-- gb area=workflows -->

You can now continue a complete orchestrated run. Send a hint, with files if you need them, and the Orchestrator picks the next step. When the run can't reopen, it stays complete, keeps your text and shows the reason with Retry.

Add step is on preset runs only, since the Orchestrator picks the steps of an orchestrated run.

#### Open the agent that asked a question
<!-- gb area=sessions -->

You can now open the agent that asked a question from the role in its title, or from the menu of a Questions row. An agent you started opens its conversation at the question, and a step of a run opens on that run.

### Fixed

- Fixed the dimmed area behind a drawer squaring off the rounded top left corner of the page. <!-- gb area=app -->
- Fixed a drawer beside the page running under the session tools column in a narrow window and hiding its buttons and Close. <!-- gb area=app -->

## Goodboy v0.27.0

This release gives each session its own rail and tools column, and puts every page under one shared header.

This version updates your data in one direction. To go back to 0.26, restore the backup Goodboy made before updating.

### New

#### A session rail beside the page
<!-- gb area=sessions -->

The sidebar always shows the workspace, and an open session now has its own rail with its pages, a Projects card and a Linked card. It steps into a worktree, a run or Auto, with a back row to return.

The Projects card is a tree of projects and their branches, each branch with its pull request state and its Pull request, Comments, Files and Checks. The foot shows what the session spent against its limit, with Archive and Delete under it.

⌘B folds the sidebar, and ⌥⌘B folds the session rail or the inner column of any page, such as the chat list. In a narrow window the sidebar folds first, then the rail.

#### Session tools in one column
<!-- gb area=sessions -->

Ask, Terminal, Explore, Context and Scripts now sit as icons in a thin column at the right of the session, the same on every page. Each opens its pane beside the page, one at a time, also with ⌘L, ⌘⌥T, ⌘⌥X, ⌘⌥C and ⌘⌥S. The terminal pane switches its folder from one picker.

#### Repository status in the top bar
<!-- gb area=app -->

A Repositories entry beside the workspace switcher now says which repos have something to pull, such as 3 behind or Diverged. Goodboy checks for you without moving a local branch, and Settings lets you change how often or turn it off.

Its list puts the repos that need you first, with Pull on each and Pull all when two can pull. The rest fold into one line, such as 18 up to date.

#### Orchestrated runs on their own page
<!-- gb area=workflows -->

Orchestrated runs now have their own page after Runs. A run reads as a checklist of steps, each with why it was chosen, and the line under it says what the Orchestrator does next. You can send a hint for the next decision, or Send now to have it read at once.

#### Four ways to start a session
<!-- gb area=sessions -->

New session now asks how you want to start: Pick up a task, Run a workflow, Orchestrate or Ask an agent. The New menu on the Overview opens the same forms beside the page.

#### Auto agents page
<!-- gb area=agents -->

Auto now has its own page beside Agents, marked Experimental, and no longer needs a switch in Settings. Each handoff shows its role and result, and an agent Auto started opens in a pane with its brief and conversation.

Auto asks which project to use when it can't open one, and images you attach reach the agents it starts. When it can't decide its next step, it reads Blocked with the reason and Retry. Stop and Retry work from every Goodboy window.

### Improved

#### One header on every page
<!-- gb area=app -->

Every page now starts on the same header row, at the same height and inset. A page that loads shows its own skeleton, and an empty page says so under its title.

#### Review comments open in a drawer
<!-- gb area=review -->

Comments is now one full list. A row opens the comment in a drawer with the code around the line and its thread, with Fix, Reply and Skip on F, R and S. J and K move to the next or previous comment.

#### Rename a session from its title
<!-- gb area=sessions -->

You can now rename a session by clicking its title on the Overview. Enter saves and Escape cancels, and a name can run to 120 characters. A rename that fails keeps your text and offers Retry.

#### Board and List on the Sessions page
<!-- gb area=sessions -->

The Sessions page now switches between Board and List and remembers your choice. A Board card shows the title, the project and one signal, with a thin line at its edge in its stage color, blue and breathing while running.

List puts each session on one row and groups the rows by the same stages as the board.

#### Quiet sessions move to Inactive
<!-- gb area=sessions -->

A session with no activity for a while now moves to an Inactive group at the bottom of the sidebar, and its row says how long, such as inactive 5d. Pinned, open, running and waiting sessions stay where they are, and touching one brings it back up.

#### Agent pages read as a conversation
<!-- gb area=agents -->

An agent page now shows each turn as your message, one line for its steps, the final answer and a footer with model, time and cost. View transcript opens the full record in a pane.

#### Tasks grouped and filtered
<!-- gb area=inbox -->

Tasks now shows For me or All, with a filter menu and Group by. Enter opens an issue in a pane, Enter again starts work on it, and Open full gives it the whole page.

#### Preset runs step by step
<!-- gb area=workflows -->

A preset run now opens in the session rail with its steps, Add step and its limit, and the line under the page names the next thing to do. Pause run and Stop run sit in the run header.

The time on a step counts only the time agents worked, never a wait for you. The Runs list is one grid grouped In progress, Finished and Archived.

#### Limit is the one word for spend
<!-- gb area=workflows -->

Spend cap now reads Limit everywhere: runs, sessions, Auto and Run defaults. A run that stops at its limit says so with Raise limit, and the limit at the foot of the session rail opens its editor.

#### Workflow history and one terminal list
<!-- gb area=workflows -->

A workflow row now shows its last run and opens the history of its runs in a drawer. The Terminal page lists every terminal in one grid, grouped by session.

#### Changed files in a rail on the right
<!-- gb area=review -->

The changed files of a branch now sit in a rail on the right of Files, with the lines added and removed in two aligned columns. Drag the rail wider or fold it, and open it again with Files in the toolbar, F or /.

#### Context as cards, questions in a drawer
<!-- gb area=sessions -->

Context now reads as one scroll of cards: goal, decisions, summary and Explanations, each with its count. Explanations is the new name for what agents explained about your topics.

The Questions page lists Needs you and Answered, and a row opens its card in a drawer.

#### Chat on one reading column
<!-- gb area=agents -->

The chat title, answers and message box now share one column at every width. A session started from a chat leaves one quiet line under the answer that opens it, and a chat row starts with its state, which turns into a checkbox to select it.

#### Selects open under their trigger
<!-- gb area=app -->

Every select, picker and filter now opens under its trigger, aligned to its start. Each preset in a start form shows the provider marks of its steps, and Report a bug opens beside its icon.

#### Workspace switcher in one click
<!-- gb area=app -->

The workspace switcher now puts the current workspace on top with Link a repository and Manage projects, then the others in one list. A click switches, and the window icon opens one in a new window.

#### Row actions in sight
<!-- gb area=app -->

Chat rows, notifications, files in Explore, scripts, artifacts, review comments and line comments now show their actions or a menu without waiting for the pointer. A menu holds two or more actions, and a lone action is a quiet button.

### Fixed

- Fixed a fix for a failed check moving to another worktree after one was added. <!-- gb area=review -->
- Fixed a long chat losing its place while new turns arrive. <!-- gb area=sessions -->
- Fixed Retry on an agent that Auto started not going through Auto. <!-- gb area=agents -->
- Fixed a worktree that git refuses to remove losing its card in Next, with no error and no way to try again. <!-- gb area=sessions -->
- Fixed Auto still reading that it was deciding what to do next after you answered it. <!-- gb area=agents -->
- Fixed a message sent to Auto from another window arriving twice. <!-- gb area=agents -->
- Fixed a right click on a board card or a list row selecting a word instead of opening its menu. <!-- gb area=sessions -->
- Fixed an orchestrated run showing its guidance twice. <!-- gb area=workflows -->
- Fixed an icon in a filled button not taking the color of its label. <!-- gb area=app -->
- Fixed a drawer losing its content while it fades out over the page. <!-- gb area=app -->

## Goodboy v0.26.0

This release adds one New drawer to start a run, an agent or a document, and takes a failed check from Analyze to Push.

This version updates your data in one direction. To go back to 0.25, restore the backup Goodboy made before updating.

### New

#### The New drawer
<!-- gb area=sessions image=new-drawer -->

New in a session now opens one drawer with three tabs. Run takes a goal and plans the steps, as Orchestrate or from a saved preset. Agent starts one role. Write drafts a report or a wireframe.

The button is filled when nothing in the session is running, blocked or waiting on a question, and neutral otherwise. Autonomy, Starts and Spend cap sit at the end of Run, and Save as preset keeps a run you like.

#### Fix a failed check from Analyze to Push
<!-- gb area=review image=ci-fix -->

You can now take a failed check from Analyze to Push. Analyze asks an agent why the check failed, Start fix commits a fix on the branch, and Push sends it. A committed fix reads Fixed, not pushed, and both the Checks row and the Next card offer Push.

The Debugger drawer opens with the outcome in one line, Push as its one primary action, and Analyze, Fix and Push as one-line steps. After the push it shows the check result: it passed, or it still fails with Analyze again. Nothing restarts on its own.

#### Terminals grouped by worktree
<!-- gb area=app image=terminal-tabs -->

The Terminal page now groups terminals by session with one row per worktree. Each worktree shows its terminals as tabs with a plus to add one, and a port a terminal listens on shows as a chip you can click to open on localhost.

Tabs come back after a reload or a restart in the same order with the same active tab. A restart reopens each on its folder with its saved scrollback and the line "Session restored. The previous process ended."

#### Hints when a fix starts
<!-- gb area=review -->

You can now add a hint to every start that launches a fix. Add a hint opens a field for what the agent should weigh, and your words go with the start.

A failed start keeps what you typed. The hint is never posted to GitHub, GitLab or Bitbucket.

#### Auto agent, an experiment in Settings
<!-- gb area=agents screen=settings/app -->

You can now try Auto agent by turning it on in Settings, under Experiments. Auto answers a question itself and, when there is something to make, hands it to a Planner, Implementer, Tester, Reviewer or another role, chooses a model for each and reads what comes back.

Auto shows as one row in the Overview. Its chat has a Work list, a card for each agent it starts and Approve plan, and you set a Spend cap once per workspace. Move to Auto in an agent's menu hands it an agent you started, and Detach from Auto takes it back.

### Improved

#### One selector on the New session page
<!-- gb area=sessions image=new-session-page -->

The New session page now has one compact selector with Pick up a task, Run a workflow and Ask an agent, and a line under it that says what the choice does.

Run a workflow and Ask an agent are the same forms as in the New drawer, at page width.

#### Esc closes New session and keeps your draft
<!-- gb area=sessions -->

Esc now closes the New session page and takes you back to where you were. If you wrote something, Esc asks whether to keep the draft or discard it, and keeping it leaves New session ready with your text.

#### Fix and Transcript tabs in the fix run drawer
<!-- gb area=review image=fix-run-tabs -->

The fix run drawer now has two tabs. Fix shows the status, the comments the run covers, what it did and its commits. Transcript shows the whole conversation.

It opens on Transcript while the run works, and on Fix once it ended or asks a question. A dot on the other tab says when something new happens there.

#### One Push at a time
<!-- gb area=review image=one-push -->

Push in the Branch header now always covers every ready comment. When nothing needs a decision it pushes on that click and says what went out in one line.

Otherwise a preview lists every commit that goes out, and its one Push sends them all. Push only this one in a comment's actions sends just that fix.

#### Buttons say working, done or failed
<!-- gb area=review -->

While Push, Rebase, Merge or another Branch header action runs, its button now shows a pending word such as Pushing and ignores more clicks. When it finishes, a line under the header says what happened until you dismiss it or start the next action.

#### Next shows the role on its button
<!-- gb area=sessions image=next-grid -->

Next now offers one short button such as Start, Analyze or Push. When the button starts an agent, its icon is that agent's role in its color, and other ways to do it sit in the more menu.

Not now says Dismissed with Undo, and Cmd+Z brings back dismissed suggestions in reverse order.

#### Short worktree names
<!-- gb area=sessions -->

A new worktree now gets a short folder name, with the session and the branch shown next to it. Worktrees you already have keep their folder.

#### Images show in the message box and in chat
<!-- gb area=agents image=chat-image -->

An image you attach now shows as a thumbnail in the message box and in your message, and a click opens it large.

#### One rule for drawers
<!-- gb area=app -->

Drawers now push the page when there is room and lie over it when there isn't, and the New drawer always lies over it. Closing a drawer over the page leaves the page where it is, and the drawer fades out.

Drawers open with focus on the panel instead of on the close button.

#### The provider row in the step picker
<!-- gb area=workflows -->

Pin a model in a workflow step now shows the compact provider row of the model picker, then Model, Version and Effort, instead of large named cards.

#### Autonomy levels
<!-- gb area=workflows -->

The three autonomy levels now read Ask me, Balanced and Autopilot in the run drawer, the run menu and Run defaults. Your saved choice carries over.

### Fixed

- Fixed Stop not telling you when an agent couldn't be stopped. <!-- gb area=agents -->
- Fixed a queued message being lost when the provider refused it. <!-- gb area=agents -->
- Fixed a long decision in an opened Activity row spilling out of the column. <!-- gb area=sessions -->
- Fixed a parallel search waiting for good when one of its agents ended blocked or stopped. <!-- gb area=agents -->
- Fixed a change typed in the Planner's chat not reaching the Planner with its current plan. <!-- gb area=workflows -->
- Fixed the Planner's chat not saying when the plan didn't change. <!-- gb area=workflows -->

## Goodboy v0.25.1

This release lets you mark changed decisions as read and adds Reset chat to Ask.

### Improved

#### Mark the changed decisions as read
<!-- gb area=sessions image=mark-read -->

Mark as read on the changed section of Decisions now clears what changed since you last looked and the dot on Context. Only Decisions has a changed section.

#### Reset chat in Ask
<!-- gb area=agents image=ask-reset -->

Reset chat in the Ask header now starts a new chat and keeps the old one under Earlier. Cmd+N is the new thing of the page you are on: a new chat on Chat, a new terminal on Terminal, Reset chat inside Ask. Cmd+K goes anywhere else.

#### The chat transcript fills the column
<!-- gb area=agents image=transcript-width -->

Messages in a chat now use the whole column instead of a narrow strip beside empty space, and long replies read the same on a wide window.

#### Side column info lines up
<!-- gb area=sessions image=side-column -->

The side column now puts every count and dot on one edge, and Chat and Terminal always show their plus. Chat counts running chats and shows a dot for a new reply. A session with several branches reads "3 branches" with no diff, and one branch keeps its +/- diff.

### Fixed

- Fixed the diff stat column being cut when a count has many digits. <!-- gb area=review -->
- Fixed a question showing as raw text instead of a question card you can answer. <!-- gb area=agents -->
- Fixed a context block showing as text in the transcript. <!-- gb area=agents -->

## Goodboy v0.25.0

This release lets you edit branch history live with Undo and Redo, and moves the session terminal to a drawer.

### New

#### Edit branch history live
<!-- gb area=review image=live-edit -->

You can now edit branch history live. Commits applies each edit to the branch at once, with Undo and Redo in the header. A conflict stops the edit and leaves the branch as it was, and uncommitted work is stashed first and brought back after.

#### Previous versions
<!-- gb area=review -->

Every history edit and rebase now keeps a version of the branch. The Previous versions drawer lists them with the reason each was kept, and Reset branch returns to one.

#### Fix a failed push
<!-- gb area=review image=push-failed -->

When a push fails, Fix with agent now starts an agent on the failure, and Open terminal here opens a terminal on the worktree with the command ready. The agent commits and Goodboy pushes again.

#### Read queued messages
<!-- gb area=workflows image=queue-read -->

When a run finishes with messages waiting, Read queued message now hands them to the Orchestrator in one turn. A stopped run offers Resume and read. Nothing starts on its own.

### Improved

#### Rebase from the base row
<!-- gb area=review image=rebase-base-row -->

The base row of Commits now says how far the branch is behind and holds one Rebase onto latest button. Pick another branch in the row to rebase onto it. A version of the current history is kept.

#### One terminal list, in a drawer
<!-- gb area=sessions image=terminal-drawer -->

A session's terminal now opens in a right drawer next to the transcript and shares one list with the Terminal page. Cmd+Alt+T toggles it on the active worktree. The session terminal lens is gone.

#### A clearer Monitoring grid
<!-- gb area=sessions image=monitoring-grid -->

Monitoring now has column headers. Agent children are indented, and terminal rows say what they are, with the process and its pid.

#### Running counts in the column
<!-- gb area=sessions image=running-counts -->

Terminal and Monitoring in the side column now show how many are running and in use, and a dot when the column is collapsed. Pinned ports are still checked while Monitoring is closed.

#### Actions in the file header
<!-- gb area=review image=file-actions -->

A file's header now holds icon actions with tooltips for Open in editor, Show whole file and Copy path. Show whole file opens a drawer with its own unified and split switch.

#### Resolve in one run
<!-- gb area=review image=resolve-words -->

Resolve is now one run with one set of words for Working, Ready, Applied, Failed and a question. A reply the agent asks for shows as a question, and a final report no longer reads as one.

#### Branches follow your agents
<!-- gb area=agents -->

An agent that renames or splits a branch now does it through Goodboy, so the mounted worktree follows the new name. A branch deleted on the remote shows a Remove button, and Restore branch when Goodboy kept a copy.

#### Queue is the primary
<!-- gb area=agents -->

In the message box, Queue is now the primary action on the right, and Read now sits beside it as a ghost button.

### Fixed

- Fixed a tooltip sticking in the file tree after you scroll. <!-- gb area=review -->
- Fixed search fields showing two focus rings. <!-- gb area=app -->
- Fixed Resolve saying a thread was no longer on the branch when it was. <!-- gb area=review -->
- Fixed Continue being offered while the run works. <!-- gb area=review -->
- Fixed a final report showing as a question. <!-- gb area=agents -->
- Fixed a new agent not opening on Transcript when its Brief is empty. <!-- gb area=agents -->

## Goodboy v0.24.1

This release sorts ports into four groups and makes Terminal work like Chat.

### Improved

#### Ports in four groups
<!-- gb area=sessions image=ports -->

Monitoring now lists a port in one group only: Pinned, Run by Goodboy, From workspace or Listening on this Mac. Pin a port adds one with an optional description, and a row's menu offers Pin, Edit description, Unpin and Hide. Show hidden ports brings hidden ones back.

#### Terminal works like Chat
<!-- gb area=sessions image=terminal-page -->

Terminal now opens a page like Chat, with a first-run state and any linked worktree one click away. Cmd+K has Terminal and New terminal, and a + beside Terminal in the side column starts one.

#### A tidier side column
<!-- gb area=app image=side-column -->

The + now sits on the Chat and Terminal doors, and New session is the first row of your sessions. A session row shows its branch name, its diff and a Running tone, and the column spacing is even.

#### The Debugger drawer in boxes
<!-- gb area=review image=debugger-drawer -->

The Debugger drawer now shows what it was given, the cleaned failing log and its proposed fix in separate boxes. When it offers options, Start fix begins the one you choose.

#### A clearer identifier popover
<!-- gb area=review image=identifier-popover -->

Double click an identifier in Files and the popover now lists the definition first, then the uses, changed lines first. Paths are split into folder and name, long snippets are cut, and Show more opens the rest with arrow keys.

#### Artifact pages use the full column
<!-- gb area=artifacts image=artifact-width -->

Plans and reports now fill the page's column instead of a narrow reading strip. The drawer keeps the reading width.

#### Shorter feature pages
<!-- gb area=app -->

Every feature page in the docs and on the site is now a name and up to three sentences.

#### Legacy layout removed
<!-- gb area=settings -->

The Legacy layout switch in Settings, App, General is removed, and with it the top bar buttons and footer it brought back. The side column is the only layout.

### Fixed

- Fixed a terminal tab staying open after you exit its shell. <!-- gb area=sessions -->
- Fixed picking from a list inside a popover closing the popover. <!-- gb area=app -->
- Fixed Needs you staying on a blocked agent after you delete it. <!-- gb area=agents -->
- Fixed Not now not fading while a step runs. <!-- gb area=sessions -->
- Fixed Force push N commits not counting your commits. <!-- gb area=review -->
- Fixed a failed push not saying why. <!-- gb area=review -->
- Fixed stacked guide lines in the diff tree. <!-- gb area=review -->
- Fixed the Explore folder dot showing the wrong color. <!-- gb area=sessions -->
- Fixed a Workspace folder chip showing where it wasn't needed. <!-- gb area=sessions -->

## Goodboy v0.24.0

This release turns the Branch page into one page, adds Terminal and Monitoring, and lets one drawer fix every open comment.

This version updates your data in one direction. To go back to 0.23, restore the backup Goodboy made before updating.

### New

#### The Branch page is one page
<!-- gb area=review image=branch-page -->

The Branch page is now one page. A rail on the left lists the sections of the branch, Overview, Comments, Files, Commits and Checks, and only the ones that make sense. There is no tab strip and no back link: the crumb above the title is the way up.

Every section sits on one centred column, so nothing moves when you switch. Comments lists your notes and the host's threads together, with a chip on each row, and Post to GitHub moves a note into your review draft. A branch with no pull request opens a create form with an agent that writes the text, the base branch, Draft or Ready, reviewers and the issues it closes.

In Files, Show more lines opens the context around a change, up to the whole file, and a double click on a name shows where it is defined and used. A pull request held for a merge reads Queued, with Cancel auto-merge in its menu.

#### Fix comments in one drawer
<!-- gb area=review image=fix-comments -->

Fix comments now opens a drawer beside the page with every open comment, your notes and the host's, grouped by file. Start fix runs one agent through the ones you check, and Analyze only leaves its changes as proposals.

Each comment ends in a plain outcome: Fix proposed with Apply fix, Question with Answer, No change with the reply it drafted, or Failed with Retry. Apply 3 fixes and Post 2 replies act on all of them, with one Undo. A branch runs one fix at a time, and later work says Queued.

#### Analyze a failing check
<!-- gb area=review image=analyze-fix -->

Analyze on a failing check now starts the Debugger. It reads the log and the changed files without changing anything, then shows its finding and a proposed fix in a drawer. Start fix begins an Implementer on the branch with that proposal in one click, and Dismiss drops it.

#### Terminal
<!-- gb area=sessions image=terminal-studio -->

One studio now lists every terminal of the workspace and of its sessions. A new terminal opens in the workspace folder, with chips to open one in any worktree or the main checkout. A busy terminal shows its command, an exited one offers Restart, and the shells and their output are still there after a reload. ⌃` opens it from anywhere.

#### Monitoring
<!-- gb area=sessions image=monitoring -->

Monitoring now says which ports are taken and by whom: a worktree, a main checkout, or a script, terminal or agent Goodboy started. Watch a port adds one, and a port held while other worktrees run agents against the same project says so. Stop acts on the row at once, Force stop follows if the process stays, and Leftovers lists what an earlier run left behind.

#### Start one session from several issues
<!-- gb area=sessions image=start-many -->

You can now pick several issues in Tasks and start one session from them. The first names the branch, the brief is written from the whole set, and every issue is linked to the session. The button reads Start from HBL-412 and 2 more, and a line under it lists the issues the session closes when it merges.

#### Write a title and goal from linked work
<!-- gb area=sessions -->

A session started blank and linked to issues now offers Write on its Overview. Goodboy drafts a title and a goal from the linked issues, and you edit them before Use title and goal. One Undo takes both back, and nothing is written until you press it.

#### Test a provider connection
<!-- gb area=providers screen=settings/providers -->

Test connection on Claude, Codex and Cursor now makes a real account call and shows how long it took, or why it failed. History lists recent changes to the provider's account in a popover.

### Improved

#### Drawers sit beside the page
<!-- gb area=app image=drawers -->

The plan, report, file and diff drawers now open in their own container beside the page, and you drag the edge to resize each. Where there is no room, a drawer lies over the page. The page keeps its width, and Expand is gone.

#### One title and one main button on the run page
<!-- gb area=workflows image=run-header -->

The run page now has one title, one main button and plain crumbs: Session, Runs, Run. Review plan, Resume or Stop run sits at the right, and step rows show the model over its effort. Make preset is gone.

#### A rebase is one job
<!-- gb area=sessions -->

A rebase now shows as one banner under the Branch header, on every section. When it would touch files you haven't committed, Stash and rebase sets them aside and brings them back. If that conflicts, they stay in a stash and the banner says so.

A stopped rewrite offers Retry with a note, and a result that differs from your branch opens as a review before you accept it.

#### Commits shows one column
<!-- gb area=review -->

At rest, Commits is now the branch as it is, with Rebase on main on its first row and a Keys button under the list. The panel with what the branch becomes opens when you plan a change. Backups sits in the menu, and Restore previous history asks beside its button.

#### Explore shows the project and what changed
<!-- gb area=sessions image=explore-changes -->

A chip in Explore now says which project you are browsing, and opens a list when the session has several. Changed files carry M, A or D, and Changed lists only those. A file opens in a drawer with colored code, and a changed file adds a Changes view. Browse files on a project in the Overview opens Explore there.

#### Scripts shows what is running
<!-- gb area=scripts image=scripts-live -->

Scripts now groups each project into Services and Tasks. A running service shows its port, uptime, CPU, memory and last output line, with Stop and Restart in view, and says when another worktree holds its port. A task shows its result, duration and age. A project with nothing pinned shows Suggested scripts with a Pin on each.

#### Filters in a rail for Tasks and Notifications
<!-- gb area=inbox screen=inbox -->

Tasks and Notifications now put their filters in a rail beside the list, and fold them into one Filters button in a narrow window. Tasks opens with nothing open beside the list: Enter or a click opens a row, and Esc closes it.

#### Settings, Projects reads in groups
<!-- gb area=settings screen=settings/workspace/projects -->

Starred projects now sit under their own heading, apart from Other projects. A project's scripts live in its card with a Pin on each, and one Terminal folder row says where new terminals start. Pickers with six or more projects show the same two headings.

#### Sessions has a filter and a list that stays put
<!-- gb area=sessions -->

The funnel in the Sessions header now narrows the list by status or project, sorts it and groups it by PR state, Stage or Project. A badge counts the filters, and a line under the list says how many it hides, with Clear. Sessions that need you stay on top, and the rest follow their last activity.

#### Move an issue between the session and a branch
<!-- gb area=sessions -->

Move to on a linked issue now puts it on the session or on any open branch of its project, at once, with an Undo toast. You can also drag the issue chip onto a branch row, and hold Alt to copy it instead.

#### The models you see are the models that run
<!-- gb area=settings screen=settings/providers image=models-page -->

One rule now picks the model for every role, step and run, and the Models page, the run pill and the builders all read it. A pin on a provider that is Off shows why it is skipped. Reset all to Auto asks beside its button.

#### Theme toggle in the top bar
<!-- gb area=app -->

A button in the top bar now switches between light and dark. Settings keeps the choice of following your system.

#### One row of create buttons
<!-- gb area=app -->

The sidebar now starts with + Session, + Chat and + Terminal in one row.

#### Confirms open beside their button
<!-- gb area=app -->

Delete, Close, Reset and Remove now ask in a popover anchored to the button you pressed, with Esc to cancel. Anything you can take back acts at once and offers Undo.

#### Tooltips show the shortcut
<!-- gb area=app -->

An icon button's tooltip now names its key, written the same way everywhere, and a cut-off name shows in full on hover.

#### An update card beside the chip
<!-- gb area=app -->

An update that is ready now opens a card beside its chip with Restart now, Later and What's new. Later snoozes that version.

#### A Words chapter in the Guide
<!-- gb area=app -->

The Guide now has a Words chapter near its start, with the terms Goodboy uses, one sentence each.

#### A chat that starts on one stage
<!-- gb area=agents -->

A chat with no message now shows one centred stage: Ask about your workspace, the message box and up to three suggested questions.

### Fixed

- Fixed issues tracked in the Board's Ongoing row not showing as starred in Tasks. <!-- gb area=sessions -->
- Fixed a project's old model settings overriding the Models page. <!-- gb area=settings -->
- Fixed Open on a folder in Explore not opening the folder. <!-- gb area=sessions -->
- Fixed a link to a folder not listing as a folder. <!-- gb area=sessions -->
- Fixed Start fix on a check and Continue on an agent starting two runs when pressed from two places. <!-- gb area=agents -->
- Fixed tooltips showing a shortcut in different formats. <!-- gb area=app -->

## Goodboy v0.23.2

This release makes providers say what they know and shows the model each task runs on the Models page.

### Improved

#### Providers say what they know
<!-- gb area=providers screen=settings/providers image=provider-standing -->

A check that times out now says Can't check and keeps the last state it knew, never Not signed in. Tokens found on this Mac show apart from a confirmed sign-in, and a refused run leaves a quiet line in the transcript. Auto stops picking a provider that keeps refusing runs.

#### The Models page shows each model
<!-- gb area=settings screen=settings/providers image=models-will-use -->

Each role and task now prints the model it runs, marked Pinned or Auto, with the reason when a pin is skipped and Back to Auto for pins that can't run. A project's own model settings show on the page, with Use this page instead to clear them.

### Fixed

- Fixed the Orchestrator running a different model than the one you set when a project is mounted. <!-- gb area=agents -->
- Fixed Run plan coming back after you approve a plan. <!-- gb area=sessions -->
- Fixed the message box leaving the window on an agent page. <!-- gb area=agents -->
- Fixed Delete all notifications opening away from its button and not deleting what it says. <!-- gb area=inbox -->
- Fixed Mark all seen and Discard being hidden in a menu. <!-- gb area=agents -->
- Fixed Tasks opening the first issue on its own. <!-- gb area=inbox -->
- Fixed the diff tree losing your folds and opening a folder as you scroll. <!-- gb area=review -->
- Fixed a rebase not saying which uncommitted files stop it. <!-- gb area=sessions -->
- Fixed the pull request form changing while the agent that writes its text is working. <!-- gb area=review -->
- Fixed Open in editor not opening your editor. <!-- gb area=app -->
- Fixed tooltips covering the menu they belong to. <!-- gb area=app -->
- Fixed the Guide missing from the Goodboy menu. <!-- gb area=app -->
- Fixed Chat not reopening your last chat. <!-- gb area=sessions -->
- Fixed the collapsed rail moving your pins. <!-- gb area=sessions -->
- Fixed scripts leaving processes running after they stop. <!-- gb area=scripts -->
- Fixed processes a turn started running on after the turn stopped. <!-- gb area=scripts -->

## Goodboy v0.23.1

This release keeps the provider you pick in the model picker for workflow steps, agent start and handoffs.

### Fixed

- Fixed the model picker in workflow presets, steps, agent start and handoffs snapping back to the previous provider. <!-- gb area=workflows -->

## Goodboy v0.23.0

This release adds a page for the pull request on every host, review notes in their own drawer, and Tasks in place of Inbox.

### New

#### A page for the pull request
<!-- gb area=review image=pull-request-page -->

The Pull request tab is now the first tab of the Branch page, on GitHub, GitLab and Bitbucket. Rename the pull request and edit its description in place, then read its activity, reviewers and checks beside it. Merge offers the methods the host allows, and a branch with no pull request offers Create pull request on the same tab.

#### Review notes in their own drawer
<!-- gb area=review image=review-notes -->

Notes N now opens the notes you left on your own diff in a drawer, apart from the comments on the pull request. Fix, accept, close and delete work on a note as on a comment, and fixes on notes stack in the same lane as fixes on comments. Resolving a note never touches a thread on the host.

#### Branches of a session in the sidebar
<!-- gb area=sessions image=branch-rows -->

A session now lists its branches under its row in the sidebar, and one click switches the page to a branch. You can move pins up and down, and pinned sessions show on the rail when the sidebar is folded, with a flyout for the rest.

#### Start from an issue in one block
<!-- gb area=sessions image=start-from-issue -->

Start from an issue now opens the New session draft with the issue picked and its brief being written. Pick how to work and press Start: the session, the run and a Follow toast come in one step. Review pull request starts a review from Tasks or from a pasted pull request link.

### Improved

#### Model and effort on every step row
<!-- gb area=workflows image=step-rows -->

Rows in Activity and Runs now show the model and its effort instead of the role name, with the role as a small icon. Runs gets the same hover card as Activity, and both read in the same order: icon, title, model, then time and cost.

#### Comments say where each fix stands
<!-- gb area=review image=comment-tally -->

One tally now counts what needs you, in the sidebar, on the Comments tab and in the run bar. A push that failed shows in red. Starting a fix shows Fix run started, or Fix queued after the current fix, with Follow. A comment reads the same on every host.

#### One main button per header
<!-- gb area=app image=header-actions -->

Each page header now keeps one primary button and puts the rest in one overflow menu. Delete, Archive and Discard ask inline under the header, with Esc to cancel and focus back on the button that opened them.

#### Cleaner overview and lists
<!-- gb area=sessions image=overview-lists -->

The Overview now keeps every worktree on one row, with a failed action shown as a notice under it. The agent page, Artifacts and Scripts lists drop their trash columns for a row menu, and the report page has one heading.

#### A calmer top bar
<!-- gb area=app image=top-bar -->

The top bar now keeps Now, Limits, Spend and the bell. Impact opens from Spend, and the theme lives in Settings. Providers past the first few collapse into a +N chip.

#### One frame for every page
<!-- gb area=app image=one-frame -->

Every page now has the same title row, the same controls and one type scale, with the buttons, fields and chips on one size ladder. Empty, loading and failed states look alike on each page, and a list keeps its rows when a refresh fails.

#### Provider policy in one place
<!-- gb area=settings image=policy-failures -->

What happens when a provider is out now lives in Providers, and Run defaults shows a summary with a link. A wireframe, a report or a publish that fails shows a notice that names the fix, with Details for the raw error.

#### Tasks in place of Inbox
<!-- gb area=app image=tasks-words -->

The door, the bell and the palette now say Tasks. Each job has one verb: Start for a task, Fix for a comment, Reply and Resolve for a thread. A permission is not an approval, and Waiting for your permission says which one you owe.

### Fixed

- Fixed workflows handing a step to the Resolve agent and stopping on Couldn't fix. <!-- gb area=workflows -->
- Fixed a step that ends with no result not saying so. <!-- gb area=workflows -->
- Fixed a failed summary, title or Orchestrator reply not trying the other models you allow. <!-- gb area=providers -->
- Fixed the agent page not opening on its Brief from every door. <!-- gb area=agents -->
- Fixed an agent not remembering the tab you picked. <!-- gb area=agents -->
- Fixed the agent header showing longer than usual instead of elapsed time. <!-- gb area=agents -->
- Fixed the Brief reading 0 turns or ready on a running agent. <!-- gb area=agents -->
- Fixed a run on its own sitting idle when it starts or between two steps. <!-- gb area=workflows -->
- Fixed a run that can't go on not saying why it stopped. <!-- gb area=workflows -->
- Fixed a step the Orchestrator couldn't create leaving the run hanging without a notice. <!-- gb area=workflows -->
- Fixed a step waiting on your answer not saying so in the run bar. <!-- gb area=workflows -->
- Fixed accepting a fix that hits a conflict closing the note. <!-- gb area=review -->
- Fixed a note opened from another branch of a multi-project session not switching to that branch first. <!-- gb area=review -->
- Fixed Back after a click on a branch row not returning to the branch you left. <!-- gb area=sessions -->
- Fixed editing the pull request on one branch saving onto a pull request with the same number on another. <!-- gb area=review -->
- Fixed the Activity of the pull request page not updating after Merge, Close or Ready. <!-- gb area=review -->
- Fixed the rebase row not naming the branch it rebases onto. <!-- gb area=review -->
- Fixed the sidebar flyout of many pins not scrolling. <!-- gb area=sessions -->
- Fixed some pins in the sidebar flyout being unreachable by keyboard. <!-- gb area=sessions -->
- Fixed pressing E editing the title on a pull request you weren't looking at. <!-- gb area=review -->
- Fixed drawers not taking focus when they open or giving it back when they close. <!-- gb area=app -->
- Fixed Esc closing a drawer before it left a draft. <!-- gb area=app -->
- Fixed the pull request page not counting a fix to review or a failed push as waiting for you. <!-- gb area=review -->
- Fixed merging a pull request from a multi-project session using the wrong host. <!-- gb area=review -->
- Fixed opening a fork pull request checking out a local branch that only shares its name. <!-- gb area=review -->
- Fixed a GitLab merge request with no approval left reading as approved. <!-- gb area=review -->
- Fixed pipeline jobs of a fork merge request not loading. <!-- gb area=review -->
- Fixed Merge offering Rebase on projects that don't merge by fast forward. <!-- gb area=review -->
- Fixed Merge offering other methods where the project requires Squash. <!-- gb area=review -->
- Fixed checks that can't be read loading forever. <!-- gb area=review -->
- Fixed the pull request tab on Bitbucket not asking you to connect it when there is no connection. <!-- gb area=review -->
- Fixed the action column of the project rows in the Overview cutting off Reopen, Close branch and Push at some window widths. <!-- gb area=sessions -->

## Goodboy v0.22.0

This release lets you approve a plan in a drawer where you read it, and adds pinned sessions and clearer checks.

### New

#### Approve a plan where you read it
<!-- gb area=workflows image=plan-drawer -->

Review plan on a run now opens the Planner's plan in a drawer over the run page. Select text or click a block to comment, send the comments to the Planner for a new version, or press Edit and change the plan by hand. Approve is the one filled button, and a question the Planner asked comes first.

Approving moves the run on at once. One toast, Plan approved, offers Follow the run when you are on another page. The palette, search and chat open the same drawer.

#### Pin sessions to the top
<!-- gb area=sessions -->

You can now pin a session from its right-click menu or the command palette. Pin session moves it to a Pinned group above the rest, in the order you pinned them, whatever the sort, grouping or project filter. Unpin session puts it back.

A pinned session you archive returns to Pinned when you restore it.

#### Checks say what they know
<!-- gb area=review -->

The Checks tab now reads checks, reviewers and review requests apart, so a check Goodboy can't read no longer hides who approved. It opens with one line of counts, then groups the runs as Failing, Running, Passed and Skipped.

When the GitHub access Goodboy uses can't read checks, the tab names the repository and the fix for that access, and Merge says Checks unknown instead of ready.

### Improved

#### Branch pages sit in the middle
<!-- gb area=review image=branch-centred -->

Every tab of the Branch page now sits on one centred column, the header and Ask included, so nothing moves when you switch tabs. The file tree has a rail of its own at the left edge that never moves the page.

A branch chip in the header switches branches or starts a new one, and the pull request description opens when the pull request has one.

#### Done and Archived always on the Board
<!-- gb area=sessions image=board-lanes -->

The Board now shows six lanes at all times, in the order of the work: building, running, needs you, in review, done and archived. Done and archived are lanes with every card, and an empty lane says so in one line, such as Nothing done yet.

The lanes sit in one centred frame with the title and the buttons.

#### Session marks say what waits
<!-- gb area=sessions -->

A session's mark in the sidebar is now red only when something broke, amber when you must answer, approve or act, and green when its pull request is ready to merge. A done session is a filled violet disc with a check.

The open session sits in one card with its pages, and the row, the hover card and the Board card give the same reason in the same words.

#### The run page reads top to bottom
<!-- gb area=workflows -->

The run page now puts the composer at the bottom, draws a line under the header once the steps scroll, indents sub-agents under their agent and folds a finished set into one row. Pause and Stop run are one pair in the header, and Review plan is one click away while the run waits for its plan.

#### Settings in one column
<!-- gb area=settings screen=settings/app -->

Settings now uses the left column for its pages, with Back to app and Search settings above them, whether the sidebar is open or folded to the rail. The page fills one sheet with no band above it, each page is one line, and a dot marks a page that needs you.

#### Empty pages explain themselves
<!-- gb area=app -->

Lists and pages now share four looks: first time, nothing matches, can't load and not connected. Each says what belongs there or why it is empty, with one action such as Start a run, Clear filter, Retry or Connect a tool, and a permission problem names the fix.

Notices and the Needs you card keep their tone as one line inside the card.

### Fixed

- Fixed the drawer not covering the page from top to bottom, with a scrim behind it, on a small window. <!-- gb area=app -->
- Fixed Ask not showing its shortcut `⌘L` the way search shows `⌘K`. <!-- gb area=sessions -->
- Fixed a run in Activity not highlighting when you point at it again, and rows showing no focus ring. <!-- gb area=sessions -->
- Fixed the Classic bars setting reading as Classic bars instead of Legacy layout. <!-- gb area=settings -->
- Fixed the first comment in the Fix run drawer being cut short. <!-- gb area=review -->
- Fixed the theme flickering when you switch it. <!-- gb area=app -->
- Fixed the Done mark not reading as complete for a finished session. <!-- gb area=sessions -->
- Fixed a closed or merged pull request showing as Draft, even when it was a draft. <!-- gb area=review -->
- Fixed a session whose pull request waits in the merge queue showing in Needs you. <!-- gb area=sessions -->
- Fixed the Branch header not saying why Merge is blocked, such as 1 check still running. <!-- gb area=review -->
- Fixed several comments not going into one Fix run. <!-- gb area=review -->
- Fixed picking a branch a teammate pushed not letting you keep working on it. <!-- gb area=sessions -->
- Fixed a stranded worktree staying broken. <!-- gb area=sessions -->
- Fixed the diff tree not opening on the branch's changes. <!-- gb area=review -->
- Fixed accepting a fix whose draft went stale showing a raw error. <!-- gb area=review -->
- Fixed Auto picking models you hide. <!-- gb area=providers -->
- Fixed comments sent while a branch was fixing not waiting as Queued after the current fix. <!-- gb area=review -->
## Goodboy v0.21.2

This release makes Ask work with Claude again and shows branches an agent adds in the session.

### Fixed

- Fixed a branch attached after the session opened not showing its diff in Overview and Branch. <!-- gb area=sessions -->
- Fixed agents in a run creating branches that weren't attached to the session or named with your branch prefix. <!-- gb area=agents -->
- Fixed the session Scripts page listing more than the scripts pinned for the workspace and your saved ones. <!-- gb area=scripts -->
- Fixed a reply-only answer to a review comment waiting instead of posting to GitHub right away. <!-- gb area=review -->
- Fixed a reply you posted by hand on a review comment going unrecognised. <!-- gb area=review -->
- Fixed review threads having no way to fix anyway, reply only, rewrite the reply with a hint, or edit it. <!-- gb area=review -->
- Fixed session rows, the switcher and the hover card showing the title without the ticket key before it. <!-- gb area=sessions -->
- Fixed Ask failing at once with an unrecognised model when you used Claude. <!-- gb area=sessions -->
- Fixed sub-pages such as new run, a run, workflow studio, create PR and loading states sitting off the middle, unlike their pages. <!-- gb area=app -->

## Goodboy v0.21.1

This release puts session pages, Settings and the doors back in the middle of the window.

### Fixed

- Fixed session pages, Settings and the doors leaving the middle of the window, while Branch, the diff and lists keep the full width. <!-- gb area=app -->
- Fixed a panel opened on the right covering the page instead of moving it left to make room. <!-- gb area=sessions -->
- Fixed the Ask button sitting out of line with the page. <!-- gb area=sessions -->

## Goodboy v0.21.0

This release puts every place and every session in one left column, with pages on one left edge and panels on the right.

This version updates your data in one direction. To go back to 0.20, restore the backup Goodboy made before updating.

### New

#### One left column for every place
<!-- gb area=app image=left-column -->

You can now reach Board, Inbox, Chat, Workflows and your sessions from one column on the left, beside every screen. Settings, the Goodboy row and the bug report button sit at the bottom.

Press ⌘B to fold it into a slim bar of icons. Rest the pointer on the window edge and the full column comes back over the page.

#### Top bar and Settings list
<!-- gb area=app -->

Board and Chat now live in the column, and Impact is the icon beside the bell. The top bar keeps Back, Forward, search, your spend and the limits of each provider, and the Limits chips open the Providers menu.

Settings swaps the column for its own list of pages, and Back to app returns to your sessions.

#### Session rows with status
<!-- gb area=sessions image=session-rows -->

Every session is now one line with a sign for needs you, running, done, idle or archived. Rest on a row for a card with the full title, the pull request and its checks, the agents, the spend and the age.

The Sessions menu sorts, groups by pull request state, stage or project, filters by project and shows archived. Needs you comes first by default, and your choice is kept per workspace.

#### Ask in a session
<!-- gb area=sessions image=ask-in-session -->

You can now open a panel that reads the session for you with the Ask button at the right end of a session's page bar, or ⌘L. Right now lists comments by word, running agents, open questions and cost, with no model call, and three questions to start from.

Answers carry buttons for what you can do next, like Answer question 2 or Review 3 ready. Nothing runs in one click, and a link in an answer moves the page beside the panel.

#### One left edge, panels on the right
<!-- gb area=app -->

Every page now starts at the same left edge. Context, Ask, transcripts, plans and reports open in the space on the right, so the page you were reading doesn't shift. In a narrow window the panel lies over the page.

Plans, transcripts and chats read in a comfortable line width.

#### Diff split and comments in place
<!-- gb area=review -->

Split in the Display menu now shows old and new side by side, and a narrow window falls back to Unified and says so. A comment box spans both halves and opens where you clicked.

Write review opens as a panel from the diff toolbar.

#### Fix run transcript beside comments
<!-- gb area=review -->

A fix run's agent now opens beside the Comments tab, with the run summary on top and a field to write to the agent. There is no separate Fix run page: opening it from Activity, Needs you or ⌘K lands on Comments with the transcript open.

### Improved

#### ⌘K ranked by what a session needs
<!-- gb area=app -->

In a session, an empty ⌘K now lists Next steps first, then the verbs for this session in the order its state calls for, then Runs, then recent places. On the Board it starts with the sessions that need you.

Start a run asks you to confirm the session, the project, the model and the steps before anything starts.

#### Run naming
<!-- gb area=workflows -->

A workflow you start is now a run in menus, in ⌘K, in the Runs page and in the Guide: Start a run, Stop run, Open Runs. Workflow stays the name of the saved recipe.

#### Reports and wireframes in a side panel
<!-- gb area=artifacts -->

A report or wireframe row in Activity, or a chip in a transcript, now opens in a panel on the right, with Open in Artifacts and Expand in its header.

#### Classic bars
<!-- gb area=settings screen=settings/app -->

You can bring back the 0.20 layout with Settings, App, General, Classic bars: Board and Chat in the top bar, the footer with its doors, and the sessions list only inside a session.

## Goodboy v0.20.0

This release adds one fix run that works through the comments you pick, with five words for every comment and bulk fix, answer and accept.

This version updates your data in one direction. To go back to 0.19, restore the backup Goodboy made before updating.

### New

#### One fix run for the comments you pick
<!-- gb area=review -->

You can now fix one comment or many in one fix run: one agent in one copy of your branch, working through the comments in order and reporting each as it finishes. You can accept the first fix while the others are still going.

A line under the tabs says what the run is doing and counts its comments by word, each count a filter for the list. It shows the model with Open transcript and Stop.

A run starts on the model set for resolving, never on the one you used last. A model you pick in the panel holds for the session, and the panel says so.

#### Comment states in a fix run
<!-- gb area=review -->

A comment in a fix run now reads Working, Needs you, Ready, Couldn't fix or Done, in the list, on the Branch page, in Activity and in Needs you. A comment that is not in a fix run reads Open, and Done keeps a quiet word after it: Pushed, Resolved on GitHub, Skipped or Answered.

The list groups by these words, Needs you on top and Done closed. Activity shows one row per fix run, and Needs you shows one row per pull request.

#### Questions from the fix agent
<!-- gb area=review -->

The agent no longer asks permission to commit. It asks only when a comment reads two ways that lead to different code.

The question shows in that comment's thread with its options, the recommended one marked, a field for your own words and one Continue the fix run. The same question shows on the Fix run page.

#### Fix launch panel
<!-- gb area=review -->

Fix now opens its panel in the right column, in place of the thread: the comments it covers with a check to drop any, the model it runs on and an optional note. Start fixing begins, and Esc closes it.

The Overview and the Board open this same panel and start nothing by themselves.

#### Bulk fix, answer, retry and accept
<!-- gb area=review -->

With no run going, Fix 9 open comments checks every comment you can fix and opens the panel, and Cmd+A checks the same set. While a run waits on two or more questions, Use the recommended answers opens them all with the recommended option chosen, and Continue sends them to the same run.

Retry 1 that couldn't fix puts every failed comment back in the same run. The Ready group has Accept 5, checked Ready comments make the bar say Accept 3, and Undo or Cmd+Z reverses it. Nothing leaves your machine until Push.

### Improved

#### Couldn't fix says why
<!-- gb area=review -->

A comment that couldn't be fixed now says why in one sentence: the fix didn't start, the provider stopped it, every provider is over its spend cap, you stopped it, the app closed, or it conflicts with a fix you accepted.

Retry in this run continues in the same copy of the branch, and Start over with a new agent begins a new run.

#### Checks failed note on Ready comments
<!-- gb area=review -->

When the checks fail after a fix, the comment now stays Ready with a Checks failed note beside it, and you decide whether to accept.

### Fixed

- Fixed a fix agent's replies being ignored for comments from GitLab, Bitbucket and notes on your machine. <!-- gb area=review -->
- Fixed a fix agent's reply being cut short by a reason with an arrow or angle brackets. <!-- gb area=review -->
- Fixed checks in a fix run failing to find your installed packages. <!-- gb area=review -->
- Fixed Activity naming a day twice when the feed crosses midnight. <!-- gb area=sessions -->

## Goodboy v0.19.0

This release makes Activity read newest first and say who did the work, and opens plans beside the Planner so you can comment on them.

This version updates your data in one direction. To go back to 0.18, restore the backup Goodboy made before updating.

### New

#### Newest-first Activity
<!-- gb area=sessions -->

Activity now reads like a git graph: the newest row on top, the steps of a run above the run row, and the clock never rising as you go down. Each run gets a lane in its own colour, dashed up to Now while the run is live, and a click on the lane opens the run page.

A finished run or step folds into one indented count row on its lane, such as 3 subagents or 6 steps and 1 question answered. Click it or press Right to open it and Left to fold it. A branch that is still working stays open.

#### Role and model on every row
<!-- gb area=sessions -->

Each agent row now starts with its role as a small icon, and a workflow row has an icon of its own. On the right, the provider and the model that ran come before the duration, with the cost under it. When a step moved to another model, every model shows in the order it ran, as Kimi K3 → Sonnet 5.5.

A run shows Sonnet 5.5 + 1 on two models and 4 models on more. Rest the pointer on a role icon or a model to open its card with the model and effort, start and finish, tokens, cost and why a model took over. `I` on a focused row opens it.

#### Plans beside the Planner
<!-- gb area=artifacts -->

In the Planner's chat and in its Brief, a plan is now one row as wide as the page, with its version, its state and Run plan. Press it to read the plan in a drawer at half the window, with the agent still where you were. Expand gives it the whole pane, and Open in Artifacts is the only button that leaves.

While the Planner reworks a plan, the row and the drawer say Revising to v2, and Run plan is off with the reason. When the new version lands, the earlier row turns into a slim line, Plan v1 replaced by v2, that opens v1.

#### Comments on a plan
<!-- gb area=artifacts -->

You can now point at a heading, a paragraph or a few selected words of a plan and leave a comment, on the Artifacts page or in the drawer. A comment stays a draft, kept across a restart, until you press Send to Planner. It posts them in plan order, each with the text it points at, and asks for the full updated plan.

When the new version lands, each comment reads Addressed or Not changed in v2. A run held for your approval takes comments too, with Approve plan next to Send to Planner.

### Improved

#### Run plan from a workflow
<!-- gb area=artifacts -->

A plan that came from a workflow now continues that workflow. When the workflow can't take it, nothing starts and the toast says why, with Open the run. Only a plan whose run was discarded starts an agent outside the workflow, and the toast says so.

#### Discard unassigned notes
<!-- gb area=review -->

Each note under Unassigned notes now has Discard next to Move to, and Discard all appears from two notes. Discard acts at once and offers Undo, and Cmd+Z brings the same note back. Move to opens a chooser when the session has several branches.

#### Create PR keeps the pull request text
<!-- gb area=review -->

Create PR now pushes the branch and opens the draft pull request as soon as the agent that writes your pull request description finishes, even if you left the page. The text shows in that agent's transcript and in its Brief as Pull request text.

When a step fails, the reason and the text stay, and Retry runs the step again. A later question to that agent only replaces the parts it answers.

#### Send a question as a message
<!-- gb area=workflows -->

A blocking question now has Send as message. Write what you mean, press it, and the agent gets your words as a normal message while the question closes.

### Fixed

- Fixed a step's first message showing in an older format instead of its text. <!-- gb area=workflows -->
- Fixed a reply saying earlier steps are waiting on a confirmation showing up as a blocking question. <!-- gb area=workflows -->
- Fixed Ask agent in the note box of a line losing what you wrote under the quoted lines. <!-- gb area=review -->
- Fixed a repeated step transition or credential notice showing more than once in the transcript. <!-- gb area=sessions -->
- Fixed Activity labels sitting away from their own marker. <!-- gb area=sessions -->
- Fixed Activity children stepping in by the wrong amount. <!-- gb area=sessions -->
- Fixed icon buttons losing part of their icon in the smallest size. <!-- gb area=app -->
- Fixed the Files tab showing the diff out of the order of the tree. <!-- gb area=review -->
- Fixed the Files tab losing your place when you moved between files. <!-- gb area=review -->
- Fixed file names with accents or spaces showing wrongly in the Files tab. <!-- gb area=review -->

## Goodboy v0.18.1

This release adds a changed-files tree to the Files tab, with reading progress, filters and keys, and lets you comment on a whole file.

### New

#### Changed files tree
<!-- gb area=review -->

The Files tab now lists the changed files as a tree beside the code, folders first, with a progress ring on each folder that fills as you mark its files Viewed. A click jumps to the file in one continuous diff, and generated files wait in a closed Generated row.

Type in the filter to narrow the files, turn on Unviewed or With notes, or group the tree by kind. A narrow window folds the tree to a thin strip.

#### Comment on a whole file
<!-- gb area=review -->

Every file header, and its row in the tree, now has Comment on file. On a branch with a GitHub or GitLab pull request it drafts a review comment on the file, and without a pull request it saves a note. Either one shows under the file header and in Comments, like a line comment.

### Improved

#### Keys for the Files tab
<!-- gb area=review -->

`J` and `K` (or `[` and `]`) move between files, `H` and `L` close and open a folder, `V` marks a file viewed and goes to the next one, `N` goes to the next unviewed file, `F` focuses the tree, `/` or `T` the filter, and `⌘⇧B` shows or hides the tree.

#### One line above the diff
<!-- gb area=review -->

A single line above the code now says what you compare, and Display holds Unified, Split and Wrap long lines. The file count and the added and removed totals live in the tree, and the N files button is gone.

## Goodboy v0.18.0

This release replaces four review pages with one Branch page and shows Activity as one row per launch.

This version updates your data in one direction. To go back to 0.17, restore the backup Goodboy made before updating.

### New

#### One Branch page
<!-- gb area=review -->

A branch now has one page with the tabs Comments, Files, Commits and Checks. It replaces the PR, Review, Diff and Rewrite history pages, and the trail above it is the same from every door: the palette, a notification, a chat card or the board.

Comments holds the threads and the one you opened. Files reads the code and writes your review. Commits reshapes the history and recovers a rewrite. Checks shows the CI run and the step that failed.

#### One Push in the header
<!-- gb area=review -->

You can now pick the commits in the Branch header and press Push with their count. An inline preview shows what leaves before it does, and a thread and the diff no longer carry a Push of their own.

#### Fix run page
<!-- gb area=review -->

A Resolver run now opens as a read-only Fix run: the comment it answers, its transcript and the commit it made. Open comments on a launch takes you to the threads on the Branch page.

#### Needs you block and Log tab
<!-- gb area=sessions -->

Activity now starts with a Needs you block: the questions, failed steps and comments that wait for you, each with its button. The Log tab keeps the facts, such as links, branches and pull request events.

#### Notes per branch
<!-- gb area=review -->

A note is now saved with its project and its branch, and shows on that branch. Notes that have no branch wait under Unassigned notes on the Session overview.

#### Unlink a task with Undo
<!-- gb area=integrations -->

A task chip opens the task, and its cross now unlinks at once. The toast says Unlinked NW-142 and keeps Undo. Cmd+Z undoes the last operation when focus is not in a text field, and Re-link on the unlink in the Log restores the placements.

### Improved

#### One row per launch
<!-- gb area=sessions -->

Activity now shows one row per launch: a Resolver launch with its comments, a workflow run or an agent. Rows lose the model column and the empty action slots, and cost and duration stay.

#### Subagents under their step
<!-- gb area=workflows -->

The subagents of a step now hang from the step as a count, and a run reads in the order it ran, from the first step to the last.

#### Reading width
<!-- gb area=app -->

Session, Agent and Fix run now keep reading text to 72 characters in one column. The Branch tabs use the full width of the pane.

## Goodboy v0.17.1

This release makes the Resolver Brief always show its comment and next action, and gives every provider page the same CLI row.

### Improved

#### Resolver Brief
<!-- gb area=review -->

The Brief of a Resolver now always shows the review comment, the reply, the commit, the state in plain words and the next action, also when the thread belongs to another pull request. A thread that is gone says so and offers Open in Review.

#### Providers and models summary
<!-- gb area=providers screen=settings/providers -->

The row for the provider order is now When a provider is out. A role and a chat row summarize their models in the same shape, and each provider page shows how many models are pinned.

#### CLI row on every provider page
<!-- gb area=providers screen=settings/providers -->

The CLI row and its update notice now sit under the Account rows of every provider page, also before you sign in.

### Fixed

- Fixed a step's subagents hanging from the group above it instead of the step's ball in Activity. <!-- gb area=sessions -->
- Fixed a CLI update ending without saying whether it updated, stayed unchanged with the binary on your PATH, or failed. <!-- gb area=providers screen=settings/providers -->

## Goodboy v0.17.0

This release hangs every Activity group on a numbered ball, sends your review comment to the agent as you wrote it, and gives each thing one name.

This version updates your data in one direction. To go back to 0.16, restore the backup Goodboy made before updating.

### New

#### Numbered Activity groups
<!-- gb area=sessions -->

Every group in Activity now opens from an indented, numbered ball with its own lane. Run context and questions live inside the run they belong to.

The right side of a row is quieter, and a model name shows only when it differs from the agent's default. The provider icon is always there.

#### Review comment as the agent's message
<!-- gb area=review -->

When you resolve a review comment, the agent now gets your words as written. The rules Goodboy adds sit behind Instructions, so you see what you wrote and what was added.

### Improved

#### One name per thing
<!-- gb area=app -->

Rules is now Run defaults, the Workflows lens in a session is Runs, and Spend limit is Spend cap. Delete, Remove, Archive, Stop and Retry each mean one thing. The old names still find the new ones in `⌘K`.

#### Run defaults in the builder
<!-- gb area=workflows -->

The workflow builder now shows From your rules only when a control differs from your run defaults, and the list wording is shorter.

#### Type and spacing scale
<!-- gb area=app -->

Every surface now uses the same type sizes and the same 4px spacing steps, in session, chat, review and app chrome.

## Goodboy v0.16.1

This release lets you put a linked task on a branch in one step, and opens Settings on the page you used last.

### New

#### Put a linked task on a branch
<!-- gb area=inbox -->

After you link a task, one step now puts it on a branch or a worktree, so the work starts where the task lives.

### Improved

#### Settings opening page
<!-- gb area=settings -->

Settings now opens on the last page you used, and on General after a relaunch. The settings home, the Help page and the Storage chip are gone, and the danger actions sit at the bottom of their page.

#### Run defaults
<!-- gb area=workflows -->

The Rules tab in Workflows is now three controls: when to ask, the spend cap and providers with guidance. The Pay-as-you-go note is gone.

#### Studio exits and door look
<!-- gb area=app -->

Close, Esc and Back now leave every studio for the same place, and each door has one selected look. Providers have one home, with Connect when none is set up.

The breadcrumb shows plain ancestors, and the Now chip goes to the place it names.

#### Reply length
<!-- gb area=sessions -->

The choice now reads Short, Normal or Long. A long transcript message is shortened, and the handoff stays closed until you open it.

One id, name and limit show on each surface, and the Board at rest and the Impact tiles are quieter.

#### Shorter copy and one scale
<!-- gb area=app -->

Copy and empty states now say less. Rows are 13, titles 16 and meta 12 on a 4px grid, and Activity agent rows show the provider icon.

### Fixed

- Fixed the Rules tab in Workflows cutting off its content when it was taller than the window. <!-- gb area=workflows -->

## Goodboy v0.16.0

This release adds workflow rules that set when runs ask you, branch names you choose, and tasks you can link to a branch or the workspace.

This version updates your data in one direction. To go back to 0.15, restore the backup Goodboy made before updating.

### New

#### Workflow rules
<!-- gb area=workflows screen=workflows image=workflow-rules -->

You can now set how every run in the workspace starts from a Rules tab in Workflows: when it asks you, a default spend cap per run, and standing guidance. Ask after the plan waits once, when the plan is written. Approve it and the rest runs on its own. Each run keeps the copy of the rules it started with, and the builder opens from them.

Providers sums up your provider order and what each one has left. Spread by what I have left sends a step with no pinned provider to the one with room and puts a provider past 80% last. It starts on in workspaces created from 0.16.0, and off in the ones you already have.

Polish tidies the standing guidance into one rule per line. Orchestrated runs send it to the agent that coordinates the steps, and in other runs a Guidance tag marks each step that received it.

#### Branch names
<!-- gb area=sessions image=branch-names -->

You can now choose how new sessions name their branches, in workspace settings under New sessions: task id first, the default, without a task id, or Custom with placeholders for the prefix, the task id, a short name and your user. The preview shows the name your last session would get and says when git would refuse it.

#### Tasks linked to a branch or the workspace
<!-- gb area=inbox -->

Link work now links a task to This session, This branch or Whole workspace, or to the session and its branch at once, and says whether merging the pull request closes it. Don't close writes Part of in the pull request instead.

Branch tasks show on their project row, workspace tasks in an Ongoing row on the Board that filters the cards, and the Inbox lists every session of a task.

#### Learned
<!-- gb area=agents image=learned -->

You can now list topics under Explain more when it touches, in About you, and Goodboy keeps what agents explained about them. You find it in the Learned tab of the Context drawer, under that field and as rows in Activity, with Dismiss and Undo.

Learned items are written for you, and agents never receive them.

#### Images in chat
<!-- gb area=sessions -->

You can now paste, drop or attach up to 10 images to a chat message, in PNG, JPEG, GIF or WebP. Claude and Codex read them with your message, and the message shows them as tiles. If a message fails to send, its text and images go back to the composer.

### Improved

#### Context for each role
<!-- gb area=agents -->

Reviewers, debuggers and Resolvers now also read the session's decisions. Each tab of the Context drawer says under Visible to which roles receive it, and a folded run ends with Context +N when its agents added decisions or learnings.

### Fixed

- Fixed Board card titles sitting out of line with the line under them. <!-- gb area=sessions -->
- Fixed the selection checkbox showing all the time instead of only on hover, on focus or while you select. <!-- gb area=sessions -->

## Goodboy v0.15.5

This release adds a Settings home, a provider order for each workspace, and finished runs that fold into one row.

### New

#### Settings home
<!-- gb area=settings screen=settings/app image=settings-home -->

Settings, its footer button, `Cmd+,` and the palette now open on a home with App, Workspace, Providers & models and Integrations as cards, each page with its status. Pick a page and the cards become the rail. The Settings crumb takes you back to the home.

Workspace settings are pages now, each part in its own card. Copy settings from another workspace or restore the defaults in one inline flow that previews every change, and reset a single field where it differs from the default. Turning a folder into a repository happens inline on Projects.

Every studio rail and the Inbox filters resize by drag, keys or a double click, and remember their width. An Open with card in General picks the editor and the browser that files, links and artifacts open in.

#### Provider order and Auto
<!-- gb area=providers screen=settings/providers image=provider-policy -->

Providers in Defaults is now one ordered list where each provider is On, Backup only or Off. Drag a row, or press Alt and an arrow, to change the order. Auto, pinned models, sessions, background tasks, workflow steps and the agent that coordinates workflows all follow it, so an Off provider is never offered or estimated. The footer Providers button opens your limits and the same list.

Each role in Defaults shows how it runs, and Models for that role takes up to three models for Auto to pick from. The provider order is saved in a new shape: if you go back to 0.15.4, it reads no order and starts work on any connected provider.

#### Pause, resume and skip
<!-- gb area=workflows screen=workflows -->

You can now pause a run: Pause lets the step in flight finish and starts nothing new. Resume picks up where the run was, Skip cancels the step that is running, and a step that has gone quiet offers Ask it to continue. If you go back to 0.15.4, a paused run shows as stopped.

The step editor keeps Done as its one button and moves Duplicate, Save as step, Move and Delete into a menu, with Undo on Delete. A step follows its role or pins a model, and a step added to a running run opens the same editor.

#### Fix for diff notes
<!-- gb area=review -->

A note in the diff now offers Fix, Close note and Delete, and the toolbar offers Fix N notes. Both open the fix strip under the diff with the model the fixers run on, and Start launches one agent per note. The notes drawer groups your notes by state, and Open in Review lands on them even with a pull request open.

### Improved

#### Finished runs fold into one row
<!-- gb area=workflows -->

A finished workflow run or agent chain with three rows or more now folds into one row with its steps, answered questions, total time, cost and models. Runs that ask you something, failed or still run stay open, and so does one that finishes while you watch.

A long group opens on the rows nearest the one you clicked, with Show more for the rest. A squashed history reads as groups, with a chip for each kind of change. In a narrow row the model shrinks to its icon before the title gives way.

#### One selection bar for every list
<!-- gb area=sessions image=selection-bar -->

The Board, the session list, chats, Review comments, branches, worktree folders and the artifacts of deleted sessions now share one selection bar: a checkbox on each row, the count, Select all and the actions. Delete and Remove confirm above the bar. `X` selects the row under the pointer and `Esc` clears.

Every chat row shows its model, and a chat can be deleted from its row or its header.

#### One composer for every agent field
<!-- gb area=agents -->

Chat, kickoff, answers, review replies, diff comments and workflow fields now share one composer: Write and Preview, markdown, and files by paste, drop or Attach where the field takes them. Start agent and the issue kickoff now start on `Enter`, and review replies send on `Cmd+Enter`. Keys from before 0.15.5, in Shortcuts, brings the old keys back.

The hint for the agent that coordinates a run takes several lines, markdown and images, and the next agent reads them.

#### Artifacts grouped by state, with Undo
<!-- gb area=artifacts -->

Artifact lists now group by state: Needs you, Ready, Running, Ran and Recently deleted. Each row says its state, such as Ready to run or Partly ran, and carries its action and a date, and New marks what arrived in the last day that you haven't opened. Delete works on every kind with Undo, and Recently deleted restores.

#### Storage, branches and pinned scripts
<!-- gb area=storage screen=settings/app/storage -->

Branches now has its own page in App settings, with a Recently deleted group you can restore from. Storage also lists the Claude Code, Codex and Cursor folders on your Mac, read only, with their size. Pin a script per project and it shows in the lens, under `$` in the palette and on the Projects page.

### Fixed

- Fixed context updates not showing in the Context drawer with their model and cost. <!-- gb area=sessions -->
- Fixed the Context drawer having no Update now to queue one. <!-- gb area=sessions -->
- Fixed shortcuts listed in the app that didn't work. <!-- gb area=app -->
- Fixed the Inbox not opening on its first row. <!-- gb area=app -->
- Fixed the Guide not explaining how Goodboy listens. <!-- gb area=app -->
- Fixed the session overview saying more than once what waits on you. <!-- gb area=sessions -->
- Fixed a chat linked to a session not showing where it came from. <!-- gb area=sessions -->
- Fixed the footer chip not showing your version. <!-- gb area=app -->
- Fixed the update pill drawing too much attention. <!-- gb area=app -->
- Fixed Follow on X missing from the footer menu. <!-- gb area=app -->
- Fixed agents showing no kind chip with an icon and a name. <!-- gb area=agents -->
- Fixed dog drawings showing around the app beyond the logo. <!-- gb area=agents -->
- Fixed Reply showing in the Inbox on records you can't reply to. <!-- gb area=inbox screen=inbox -->
- Fixed model names in the picker using a different font from the rest of the interface. <!-- gb area=providers -->

## Goodboy v0.15.4

This release makes Impact count deleted sessions and what they shipped, and Auto run the newest model of each line.

### Improved

#### Impact counts deleted sessions
<!-- gb area=providers screen=impact image=impact-deleted -->

Impact now counts every session you ran, archived and deleted ones too: their sessions, spend, merged pull requests and time. The summary says how many were deleted, and their rows carry a Deleted label and don't open. A pull request still open when you deleted its session is checked again when Impact opens, so a later merge still counts.

Reviews resolved counts only comments that were resolved, and comments sent to an agent show apart in Shipped. Impact, the Spend tab and the cost in the top bar add up spend the same way. Deleting a session now says that its cost and shipped work stay in Impact.

#### Model shown before one-click agents start
<!-- gb area=agents image=runs-on -->

Next steps that start an Implementer, Reviewer, Resolver, PR reviewer or debugger in one click now show Runs on with the model and effort the agent starts on. Change picks another one for that start. The next moves offered under a finished agent show the same line.

#### Newest models in Auto
<!-- gb area=providers screen=settings/providers -->

Roles that ran on Sonnet 5 now run on Sonnet 5.5, and Codex roles on GPT-6.1 Sol. On a Claude CLI older than 2.1.284, or a Codex CLI older than 0.160, Auto keeps Sonnet 5 and GPT-5.6 Sol. New chats without a default model start on the newest Sonnet.

A model you turn off under Models in the picker is left out of Auto and of the agent that coordinates workflows, and a background task never moves to a more expensive model because of it. Re-checks of fixed comments get their own row under Review in Defaults.

### Fixed

- Fixed Restore built-in workflows stopping on an error. <!-- gb area=workflows screen=workflows -->
- Fixed a confirmation closing with nothing done when its action failed. <!-- gb area=app -->
- Fixed a workflow losing settings you saved after you reopened it. <!-- gb area=workflows screen=workflows -->
- Fixed Resolve, the session kickoff, Explore and Next steps starting agents on the wrong provider and model. <!-- gb area=agents -->
- Fixed cost estimates for Gemini 3.6 Flash and Gemini 3 Flash on Cursor showing the wrong prices. <!-- gb area=providers -->
- Fixed the breadcrumb ending its parts with different chevrons. <!-- gb area=app -->
- Fixed page icons not taking their page's color. <!-- gb area=app -->
- Fixed Inbox going dark in the footer while you filter it by a tool, with no ring on that tool's icon. <!-- gb area=inbox screen=inbox -->
- Fixed Chat sitting on a different column from the other pages. <!-- gb area=agents -->
- Fixed a finished workflow run showing a Now line after its last step. <!-- gb area=workflows -->

## Goodboy v0.15.3

This release lets you start a project from an empty folder and pick the model new chats start on.

### New

#### Start a project from nothing
<!-- gb area=app image=start-a-project pr=1952 -->

You can now choose Start a new project on the empty screen, in the workspace launcher or in the setup wizard. Goodboy makes the folder, starts a git repository on main with a first commit that holds only an ignore file, and opens a first session that works right in that folder.

Publish creates a repository on your GitHub account, private or public, or links one you already have. When main is on the remote, Move my work puts everything you haven't committed into a session named bootstrap with its own worktree, and the project folder is clean again. From then on the project works like any other.

#### Default model for new chats
<!-- gb area=providers screen=settings/providers -->

You can now pick the provider, model and effort that new chats in a workspace start on. Set it with Make default in the chat model picker, or under Chat in Defaults in the provider settings. Back to automatic clears it.

When the saved provider isn't connected, the chat starts on the automatic model. Chats you already have keep theirs.

### Improved

#### Start a repository from the git pill
<!-- gb area=app pr=1952 -->

The git pill of a project with no repository now offers Start a repository, then Make the first commit, and Publish once there is a commit, instead of asking you to run git yourself.

#### Context changes as a diff
<!-- gb area=sessions -->

The activity timeline now labels a change to a task's decisions as Context and shows it as a diff, +N for what was added and -M for what was removed. Rows where nothing changed are hidden.

### Fixed

- Fixed decision changes in the activity timeline showing 0 added and 0 removed after a reload. <!-- gb area=sessions -->
- Fixed the re-check agent sitting at the top level of the activity timeline instead of under the Resolver that worked its thread. <!-- gb area=review -->
- Fixed crash reports leaving out the error message when a request failed with one. <!-- gb area=app -->

## Goodboy v0.15.2

This release adds a new GPT model for Codex agents and lists workflow steps from the top, step 1 first.

### New

#### GPT-6.1 Sol on Codex
<!-- gb area=providers pr=1951 -->

Codex agents can now run GPT-6.1 Sol. It shows in the model picker with the same effort levels as the other Codex models, and its usage is priced in the cost view. It needs Codex CLI 0.160 or newer.

### Improved

#### Workflow steps read top down
<!-- gb area=workflows screen=workflows image=workflow-plan-order pr=1949 -->

The workflow builder now lists steps from the top: step 1 first, then the rest in the order they run, with Add step at the end. This holds in Preset, Custom and Orchestrated modes, in the kickoff and in the Workflows Studio editor.

Move step up now means earlier, and ArrowUp on a step's grip follows it. A step you add scrolls into view. The activity timeline and the run detail still read from the bottom up to now.

### Fixed

- Fixed cost estimates for GPT-5.6, Opus 5.5 and Gemini Flash agents using old prices. <!-- gb area=providers pr=1951 -->
- Fixed Opus 4.6 offering an effort level it can't run. <!-- gb area=providers pr=1951 -->

## Goodboy v0.15.1

This release starts suggested agents briefed and on the model you pick, and resumes stopped agents in one action.

### Improved

#### Suggested agents start briefed
<!-- gb area=agents pr=1948 -->

A suggested agent now starts with the reason it was requested and what the previous agent wrote. Choose its provider, model and effort on the card before you press Start.

#### Resume stopped agents together
<!-- gb area=workflows pr=1948 -->

When a restart stops agents, Next steps now offers one Resume all for the session, and each workflow run offers Resume all for its own stopped agents.

### Fixed

- Fixed an agent started from a suggested card waiting for a first message that never came. <!-- gb area=agents pr=1948 -->
- Fixed an agent handed work by a different role ending Blocked instead of finishing on its own. <!-- gb area=agents pr=1948 -->

## Goodboy v0.15.0

This release makes Goodboy open faster and redraw lists less, and makes times and budget errors read the same everywhere.

This version updates your data in one direction. To go back to 0.14, restore the backup Goodboy made before updating.

### Improved

#### A faster app
<!-- gb area=app pr=1942 -->

Goodboy now opens with a much smaller first load. The session list, inbox, diff files and timeline redraw less when something changes, and finding a session among hundreds is quicker.

Slow operations no longer hold up the window while they run.

#### One time format
<!-- gb area=app pr=1942 -->

Times now read like "Sep 29" on a 24-hour clock everywhere in the app.

#### Budget errors
<!-- gb area=settings pr=1942 -->

Every screen that reports a budget error now reads the same.

#### Local log
<!-- gb area=app pr=1942 -->

Release builds now write a local log of what the app did, with credentials redacted.

### Fixed

- Fixed switching or disconnecting a workspace leaving blocked and deciding work running. <!-- gb area=sessions pr=1942 -->
- Fixed copying a report that fails opening GitHub with nothing on the clipboard. <!-- gb area=app pr=1942 -->
- Fixed the diff, the change counters and the ahead and behind distance ignoring the base branch you chose. <!-- gb area=sessions pr=1942 -->
- Fixed git and network calls hanging with no end. <!-- gb area=app pr=1942 -->

## Goodboy v0.14.0

This release lets you fix review comments in parallel on GitHub, GitLab and Bitbucket, and start sessions from a chat.

This version updates your data in one direction. To go back to 0.13, restore the backup Goodboy made before updating.

### New

#### Fix review comments in parallel
<!-- gb area=review image=review -->

You can now press Fix on a comment, or select several with the box that shows on hover, X or `Cmd+A`, and press Fix N separately. A strip under the header sets the model and commit style. Each comment gets its own agent in its own copy of your branch.

Accepting a fix puts it on your branch. If it collides with a fix you accepted before, the branch stays as it was and the comment says to redo it on top. A retry keeps the model, commit style and hint the comment started with.

#### Review pull requests from GitLab and Bitbucket
<!-- gb area=review -->

The picker under the Review title now lists every pull request and merge request of the session with its provider icon and open count. Notes on this machine come last. A session with two projects on two providers shows two entries.

Reply and push work the same on each. Bitbucket can't resolve a thread, so its comments offer Reply, and the push confirm says the thread stays open for the reviewer.

#### Commits view in Review
<!-- gb area=review -->

Review now has two views, Comments and Commits, and `V` switches them. Commits lists the branch commits since the base with each resolve commit linked to its comment. Three presets set how they land: Keep as they are, Fold each into its original, One commit for the review.

A preview shows the resulting commits, the predicted outcome and the reply each comment carries once the commits move. Rewrite goes through Rewrite history, and Undo puts every comment back on its commit. The preset you pick is remembered per project.

#### Git state on each comment
<!-- gb area=review -->

A comment whose fix you already pushed now reads Already on origin. One that someone else's commit seems to have fixed reads Looks fixed, with the commit and its author. Both offer Reply and resolve and never push. A thread you already answered reads You replied and offers Resolve only.

#### Re-check a fix that went missing
<!-- gb area=review -->

When the commit of a fix is no longer on the branch or on origin, the comment now reads Fix went missing. A fix that only moved to another commit reads Folded in and stays in the push.

Otherwise Re-check starts a read-only agent that answers Already fixed here, No longer relevant or Still needed. A verdict never closes or fixes anything by itself.

#### Start a session from a chat
<!-- gb area=app image=chat-room -->

You can now start a session from a chat. Start session creates it and opens it on its overview with the title and goal, and nothing running yet. Under Drafted by you choose the model that writes the brief, and under Runs on the model and effort the session starts from.

Add to a session opens one you pick with the brief waiting in its message box, unsent. A session started from a chat shows From chat in its overview and opens that chat.

#### Model and effort for each chat
<!-- gb area=app -->

The chat message box now uses the same model picker as sessions, with an effort level kept for that chat. Each answer names the model and effort that wrote it, and a chat row shows the provider icons of the models it used.

#### Sessions linked to a chat
<!-- gb area=app -->

When a session came from a chat, the chat header now shows 1 session with a dot in the color of the session's stage. The chip lists each session with its stage and whether it was started or added from the chat, and the note under the answer that started it stays after you restart Goodboy.

#### Manage your chats
<!-- gb area=app -->

You can now hover a chat for Pin and the menu, or right click it: Rename, Mark as unread, Pin, Archive and Delete. Delete asks first, offers Archive instead, and leaves any session started from the chat alone.

Archived chats sit under Archived at the bottom of the list, with Restore and Delete on hover. An archived chat opens with a banner, and sending a message restores it.

### Improved

#### Two-row agent header
<!-- gb area=agents image=agent-header -->

The title, the Brief and Transcript tabs and the actions now share one row, and role, status, time and model sit on one line under it. Delete is an icon with a confirm anchored to it. The chips for what the agent received show once you open its first message.

#### Folded resolves and subagents
<!-- gb area=sessions -->

Resolves started together on one pull request now fold into a single row with a summary of their states, and the row opens on a click or Enter. An agent with three or more subagents folds them the same way.

A Resolver row shows the state of its comment, such as Ready for you or Pushed, and anything failed or waiting on you counts in the need-you chip.

#### Manage a resolve from its Brief
<!-- gb area=review -->

A Resolver now opens on its Brief, where Accept, Edit, Reply and Skip sit beside the comment, the fix and the reply. Push now pushes exactly that fix, after a confirm that lists any earlier local commits it would take along. A resolve that fixed several comments shows Open in Review instead.

#### Review comment states and filters
<!-- gb area=review -->

The Review header now shows one summary line, and a filter menu trims the list by state. A comment reads Comment changed only when the reviewer edited the original text after the draft. A new reply shows as New reply and never blocks Accept.

#### Failed drafts offer a next step
<!-- gb area=review -->

A failed draft now says why in plain words, shows the last command the agent ran and links to the transcript. Try again, Try another model and Add a hint start a new attempt, and earlier attempts fold into one line.

When the branch on origin moved, Sync and try again asks first and stops if the new commits conflict.

### Fixed

- Fixed Esc closing the drawer or palette behind an open confirm popover before the popover. <!-- gb area=app -->
- Fixed undoing a history rewrite leaving the resolve commits off their comments. <!-- gb area=review -->
- Fixed a fix folded into another commit dropping out of the push. <!-- gb area=review -->
- Fixed a reply going out before its push landed. <!-- gb area=review -->
- Fixed a Resolver opening on its transcript instead of its Brief. <!-- gb area=agents -->
- Fixed a Resolver's tab resetting when you came back to it. <!-- gb area=agents -->
- Fixed a running agent with no summary yet showing a raw marker in the Latest band of its Brief. <!-- gb area=agents -->

## Goodboy v0.13.1

This release adds a new Sonnet model to the picker and shows in Chat when it is working or has a new reply.

### New

#### Claude Sonnet 5.5
<!-- gb area=providers screen=settings/providers -->

Sonnet 5.5 is now available for Claude, Cursor and OpenRouter. Pick it for an agent or a turn from the model picker, with any of its five effort levels. Your default models stay as they are.

### Improved

#### Projects for work started from a chat
<!-- gb area=app image=chat -->

Start work now picks projects and sessions from a search, not a select. Leave the project empty, pick one, or pick several and the new session opens on all of them.

#### Chat activity marks
<!-- gb area=app -->

The Chat button in the top bar now pulses while a chat is answering and shows a dot when a reply lands in a chat you aren't looking at. The same marks sit on each chat in the list, and opening the chat clears them.

### Fixed

- Fixed a Resolver that committed its fix showing Draft failed. <!-- gb area=review -->
- Fixed threads queued behind a Resolver sitting on Drafting. <!-- gb area=review -->
- Fixed a failed resolve run saying only The run stopped on an error instead of why. <!-- gb area=review -->
- Fixed Esc taking Goodboy out of full screen on macOS. <!-- gb area=app -->

## Goodboy v0.13.0

This release adds Chat for asking the whole workspace a question, and one card for answering every agent question with a number key.

This version updates your data in one direction. To go back to 0.12, restore the backup Goodboy made before updating.

### New

#### Ask the workspace in Chat
<!-- gb area=app image=chat -->

You can now ask questions about the workspace in Chat, right of Board, without starting a session. It reads every project and never changes a file, and each answer lists the files it read. Pick Claude or Codex for each chat.

Start work drafts a title, a goal, what the chat established and the files it named. Edit any of it, then start a new session or send it to one that is already running.

Any search in `Cmd+K` starts with Ask in Chat. Chats you leave for seven days move to Idle, dimmed, and Archive idle clears them with an Undo.

### Improved

#### Answer a question from one card
<!-- gb area=agents image=question-card -->

Each question is now one card: who asks, whether it blocks, the question and its answers as numbered tiles with the recommended one tagged. Pick with a number key and press Enter, or write something else in line. The same card sits in the Questions view, at the end of the transcript and at the top of the agent's Brief.

#### Questions view
<!-- gb area=sessions image=questions -->

The Questions view now lists every question waiting on you next to the one you are answering, and `j` and `k` move through the list. Scrolled up in a transcript, the pill reads 1 question waiting and brings its card back into view.

### Fixed

- Fixed What's new in the update popover showing only the release you have instead of every release the update brings. <!-- gb area=app -->
## Goodboy v0.12.3

This release adds one search for linking tracker work to a session, and decisions you can open and remove in place.

### Improved

#### Link work from one search
<!-- gb area=sessions -->

You can now link any tracker item to a session from one search. Press `L` or use Link work on the session overview to search every connected tracker, with recent inbox items first and a filter per source. An issue code or a pasted link works too.

#### Open and remove decisions in place
<!-- gb area=sessions -->

You can now click a decision to open it, then edit or remove it right there. A removed decision stays in the list, struck through, with Undo until you leave. Closed decisions split into Removed by you and Replaced, and you can restore the ones you removed.

#### Folded commit control
<!-- gb area=review image=history-row -->

A commit folded into another now has Keep title, Keep both and Separate in one control, and the row buttons no longer cover it. Hovering any commit of a fold, or its After Apply node, highlights the whole group.

#### Copy a worktree path
<!-- gb area=sessions -->

Copy worktree path in `Cmd+K` now copies a session's only worktree at once. With several, pick one by project, branch and path, or press `Cmd+Enter` to copy them all.

#### Provider limits in the top bar
<!-- gb area=providers image=limits -->

The top bar now shows each provider's limits as its icon and bars, without the card, the label or the weekly percentage. Providers with no figures sit under +N, and the percentage is in the tooltip.

#### Inter typeface
<!-- gb area=app image=inter pr=1924 -->

The app now uses Inter, the same type as the website and the documents it creates.

### Fixed

- Fixed picking a file in a long diff stopping a few files away from it. <!-- gb area=review -->
- Fixed an agent waiting on your answer not opening on its Brief. <!-- gb area=agents -->
- Fixed the workspace tile sitting off the line of the collapsed sidebar icons. <!-- gb area=app -->

## Goodboy v0.12.2

This release makes a waiting agent the only thing marked in the activity, and lets the start of any word in `Cmd+K` find an action.

### Improved

#### One signal for a question in the activity
<!-- gb area=sessions image=one-signal pr=1920 -->

When an agent asks you something, only its own row is marked in the activity, instead of the whole list lighting up. Its questions row stays quiet with a plain Answer, and the needs-you count appears only when the filter hides the agent.

### Fixed

- Fixed `Cmd+K` not finding Fold down when you typed "fold". <!-- gb area=app pr=1918 -->

## Goodboy v0.12.1

This release rebuilds Rewrite history: drag commits to fold, squash or move them, and see what the branch becomes before you apply.

### New

#### Rewrite history with two graphs
<!-- gb area=review image=history-plan -->

You can now see the branch as it is Now, next to what it becomes After Apply, with a color for each kind of change. Drag a commit between two others to move it, or onto another to fold it in.

Rename, squash or remove a commit from its row, its menu, a right click or `Cmd+K`. Every planned change is listed and can be undone on its own.

#### Trial run before a rewrite
<!-- gb area=review image=history-trial -->

Apply now tries each change on a temporary copy and checks the result before it moves your branch. If a step stops, the page says which one and why, and your branch stays as it was.

#### Backups before a rewrite
<!-- gb area=review image=history-result -->

Every rewrite now saves a backup first. The result shows it with Restore it, and Backups on the page lists the older ones. Apply and update online replaces the online branch only when nothing newer is there.

### Fixed

- Fixed Codex in workspace-write mode and Claude outside bypass mode having write access to Goodboy's data folder. <!-- gb area=agents -->

## Goodboy v0.12.0

This release adds a right-click menu on every object, a command palette built around actions, and search across everything in Goodboy.

This version updates your data in one direction. To go back to 0.11, restore the backup Goodboy made before updating.

### New

#### Right-click menus
<!-- gb area=app -->

You can now right click sessions, agents, workflow runs, artifacts, pull requests, worktree rows, diff files and messages to get every action they have. The `⋯` menu, the right click and the command palette list the same actions in the same order, and an action that can't run says why.

`Shift+F10` and the Menu key open it on the focused row, and Control-click works like a right click.

#### Command palette
<!-- gb area=app image=palette -->

`Cmd+K` now opens on what you're looking at, named in a chip, with its actions first. Typing gives one list ranked by match and recent use, and sessions from every workspace are listed.

The right arrow opens every action of a row, and a preview on the side describes the highlighted one.

#### Search across Goodboy
<!-- gb area=app image=search -->

`Cmd+F` now searches sessions, messages, agents, plans, reports, decisions, questions, issues, pull requests, branches, workflows and diff comments. Narrow it by type, project, provider, status and date, from the filter row or typed (`type:plan`, `in:ledger-core`, `after:7d`). A result opens where it lives with the words marked, and `Cmd+G` walks the matches.

The index lives in Goodboy's database on your machine. In a focused terminal, `Cmd+F` finds text in the scrollback.

#### Reasons on decisions
<!-- gb area=sessions -->

When Goodboy records a decision from a session, it now keeps the reason that came with it. The Decisions tab of the context drawer shows it as a muted line under the decision, with Show more when it runs past two lines.

#### Pull request, Diff and Review as layers
<!-- gb area=review -->

From a session, the pull request, its Diff and its Review now open as one path in the trail, and Back walks it. Every link to a pull request lands on its page, which shows the next step as its one main action, such as Mark ready for review on a draft.

Merge and Close confirm right under the header.

#### Review as one flow
<!-- gb area=review image=review -->

Review now lists the comments on the left, grouped as Open, Waiting for the push and Done, with the one you picked on the right. Draft fixes for several comments at once, accept, edit or skip each reply, then send them all with one Push that confirms first.

Without a pull request, Review lists the session's notes with Open a pull request.

#### Write review form
<!-- gb area=review -->

Write review now puts its form under the diff: your line comments, the verdict and the summary, then one button named after the verdict. `Cmd+Enter` in the summary sends it.

#### Changelog list
<!-- gb area=app -->

The release list no longer shows the date on every row. Only minor and major releases carry a mark, the ones that update your data in one direction.

### Improved

#### Next step on worktree rows and Diff
<!-- gb area=sessions -->

The worktree row and the Diff header now show one main action picked from the branch state, such as Rebase on main, Push 3 commits or Create PR. A branch whose rebase stopped reads Rebase stopped, next to Open terminal and Abort rebase.

### Fixed

- Fixed menus offering Open for the artifact, agent or run already on screen. <!-- gb area=app -->
- Fixed the actions on an agent card not working with the keyboard or a screen reader. <!-- gb area=agents -->

## Goodboy v0.11.6

This release lets agents pick up where they were after a restart or an update, and ends every form on one action row.

### New

#### Agents resuming after a restart
<!-- gb area=agents -->

When you restart Goodboy or install an update, the agents that were running now pick up where they stopped, with a note in their transcript. Every window reopens where it was.

Reloading a window with `Cmd+R` keeps its running agents going. An agent cut off any other way reads Stopped by restart, with Resume one click away.

#### Pick up a task with the workflow builder
<!-- gb area=workflows -->

Pick up a task now opens the same workflow builder as Run a workflow, with the issue as the goal. Start links the issue, mounts its project, creates the session and starts the run in one action.

### Improved

#### Action row on every form
<!-- gb area=app image=form-actions -->

Every form, popover and creation flow now ends the same way: quiet options on the left, the main action on the right, right after the content. Footer bars with a divider are gone.

#### Open questions shown once
<!-- gb area=sessions image=question-once -->

A question an agent asks now shows once in the session activity, on the row of the agent that asked. Next step, the needs-you callout and the sidebar don't repeat it.

Answer on a workflow row opens the agent that asked, right at its question.

#### Theme switch fade
<!-- gb area=app -->

Switching between light and dark now fades the whole window at once while the theme icon turns. With reduced motion the switch stays instant.

#### Busy state on actions
<!-- gb area=app -->

Next step actions, pull request and Resolve verbs, Continue, Start step and Restore now show busy while they run and ignore a second click. A failure is logged once, naming what failed.

### Fixed

- Fixed the push count including commits the branch's own remote already had. <!-- gb area=sessions -->
- Fixed the push count not dropping to zero right after a push from the app, an agent or a terminal. <!-- gb area=sessions -->
- Fixed a branch whose remote was force-pushed offering a push that fails instead of reading diverged. <!-- gb area=sessions -->
- Fixed a Resolver you start not showing on its queue row until you reloaded. <!-- gb area=review -->
- Fixed Stop showing an agent as idle when its process refused to stop. <!-- gb area=agents -->
- Fixed a next step with alternatives not showing its choices beside the main action. <!-- gb area=sessions -->
- Fixed Mark ready and Merge from a next step acting on a different project or branch than the suggestion named. <!-- gb area=review -->
- Fixed Change decision on a resolved comment not reopening the decision so you could pick again. <!-- gb area=review -->
- Fixed a pull request action that can't reach its pull request looking like it worked. <!-- gb area=review -->

## Goodboy v0.11.5

This release brings back the kickoff with Start blank and the full workflow builder, and sessions now find pull requests made elsewhere.

### New

#### Run a workflow
<!-- gb area=workflows image=kickoff-workflow -->

New opens the kickoff again, with Pick up a task, Run a workflow and Ask an agent, in place of the setup steps on the Overview from 0.11.4.

Run a workflow is the same builder as in a session: pick Orchestrated, Custom or Preset, edit the plan, add guidance, and set Can use, Starts, Autorun and a spend cap. Start workflow creates the session and starts the run in one action.

#### Start blank
<!-- gb area=sessions -->

You can now open a new session straight on its Overview with Start blank in the kickoff header, then add the goal, projects and work when you're ready.

#### Refresh a session
<!-- gb area=sessions -->

You can now refresh a session with Refresh, next to Archive and Delete in the session header, which re-reads projects, branches and pull requests right away. It also runs from `Cmd+Shift+R` and the command palette.

Pull requests an agent opened or you made in a terminal also show up when the turn ends or when you come back to the window.

### Improved

#### Project filter in the Inbox
<!-- gb area=inbox screen=inbox image=inbox-source -->

The Project filter now shows for Sentry errors, and for GitHub or GitLab items when several projects live on that host. Linear and Jira stay one flat list.

Launching a session from a Sentry error or a GitHub or GitLab item mounts the project it belongs to, and the launch panel says why.

### Fixed

- Fixed deleting a workflow run leaving its agents and their open questions behind. <!-- gb area=workflows -->
- Fixed `Esc` taking the window out of macOS full screen. <!-- gb area=app -->
- Fixed pasting an issue code such as a Sentry short code into the Overview link picker not finding the issue. <!-- gb area=inbox -->

## Goodboy v0.11.4

This release opens new sessions blank on their overview with a three-step setup, and puts every kind of workflow one pick away.

### New

#### Blank sessions with step-by-step setup
<!-- gb area=sessions image=session-start -->

New now opens a session right away, with nothing to fill in first, on its Overview. Set up this session walks you through Goal, Project and Start the work, and you can skip any step and reopen it later from the same list.

Press New again before you touch the session and you land back on it, so empty sessions don't pile up. Picking up an issue stays in the Inbox.

#### Any workflow from Start the work
<!-- gb area=workflows image=workflow-picker -->

Start the work now lists your workflows, the built-in ones, and an orchestrated or custom workflow. Picking any of them opens the workflow form filled in with your goal, so you can change the steps before it starts. Start agent runs one agent instead.

### Fixed

- Fixed a session with no goal yet not reading Untitled session in the sidebar, on the board and in delete confirmations. <!-- gb area=sessions -->

## Goodboy v0.11.3

This release adds a bug report from any screen with one shortcut, GitHub pull requests in the Inbox, and a free disk space chip in the header.

### New

#### Report a bug from any screen
<!-- gb area=app image=report-sheet -->

You can now press `Cmd+I` (`Ctrl+Shift+I` on Windows and Linux) to open a one-line report sheet over whatever you're looking at. The footer chip, the command palette, Settings, the Help menu on macOS and Report this on a notification open the same sheet.

Your version, system, screen and CLI versions come along as chips you can remove, and What gets sent shows exactly what leaves. Secrets, home folders, emails and project names are stripped first. Goodboy files the issue through gh when you're signed in, or opens it prefilled on GitHub.

If Goodboy crashed or hit an error last time, a toast offers to report it with the error attached. The crash and startup error screens show the same sheet.

#### GitHub pull requests in the Inbox
<!-- gb area=inbox screen=inbox -->

Pull requests waiting on your review and your own open pull requests from the last week now show in the Inbox, next to GitLab and Bitbucket, with the same detail pane and Pick up flow.

#### Link an inbox item to a session
<!-- gb area=inbox screen=inbox -->

You can now link an inbox item to a session with Link to a session, next to Launch session. Pick one of the workspace's sessions to link the task without starting a new one. The Project filter folds projects with no items under Show N empty.

#### Free disk space chip
<!-- gb area=storage screen=settings/app/storage image=storage-chip -->

When at least 1 GB of worktree folders can go, the top bar now shows a Free N GB chip. A click opens Storage on every workspace, scrolled to the folders.

### Improved

#### Changes in the context drawer
<!-- gb area=sessions image=context-drawer -->

The Context chip shows a dot when something changed since you last looked, and the drawer lists added, removed and reworded decisions first. Every tab reads as labelled blocks with a count, and Summary lists open questions after Next.

#### Guide to how Goodboy works
<!-- gb area=app -->

The Guide has 18 short chapters that follow a task from setting up a workspace to keyboard shortcuts, with search and links that open the screen each chapter describes. Open it from the command palette.

#### Storage groups
<!-- gb area=storage screen=settings/app/storage -->

Storage now reads as Free up space and Clean up branches, each with its own group. The workspace picker sits in the page header next to Check again.

#### Titled workspace settings sections
<!-- gb area=settings screen=settings/workspace/projects -->

Projects, About you, New sessions and After a pull request merges each get a title and a one-line description, like Providers and Models.

#### Agent brief usage
<!-- gb area=agents -->

The agent brief now shows usage in the same row and detail popover as a turn in the transcript. Its header puts name, role and status on one line, with provider, model and effort under it.

#### Theme switch
<!-- gb area=settings screen=settings/app -->

The theme setting is now a Light, Dark and System switch instead of a dropdown. In light mode the Goodboy mark in the footer sits on a dark chip.

### Fixed

- Fixed board columns with no sessions having different heights. <!-- gb area=sessions -->
- Fixed the inbox not showing the linked session for merge requests, Bitbucket pull requests, looked-up codes and tasks linked from a pasted link. <!-- gb area=inbox -->
- Fixed linking a Sentry issue from a session not listing the issues of every linked Sentry project. <!-- gb area=inbox -->
- Fixed the Context chip counting every past decision change as new on a session you never opened. <!-- gb area=sessions -->

## Goodboy v0.11.2

This release fixes Rewrite history not opening, personal details in reports, and a failed report save that looked done.

### Fixed

- Fixed Rewrite history not opening from the diff. <!-- gb area=review -->
- Fixed crash, boot and notification reports including your home folder, email addresses, secrets and link parameters. <!-- gb area=app -->
- Fixed the inbox showing an error banner over Sentry issues that had already loaded. <!-- gb area=inbox -->
- Fixed an inbox loading error showing [object Object] instead of its real message. <!-- gb area=inbox -->
- Fixed text fading out and back in when you switch between light and dark mode. <!-- gb area=app -->
- Fixed reports, wireframes and plans with long markdown bodies not saving reliably. <!-- gb area=artifacts -->
- Fixed a report or wireframe agent showing green when its artifact wasn't saved. <!-- gb area=artifacts -->

## Goodboy v0.11.1

This release makes every screen name a model the same way.

### Fixed

- Fixed screens naming the same model differently. <!-- gb area=agents -->

## Goodboy v0.11.0

This release lets you start work right after picking up an issue, and reconnect a project you moved.

This version updates your data in one direction. To go back to 0.10, restore the backup Goodboy made before updating.

### New

#### Start work after picking up an issue
<!-- gb area=sessions image=pickup-kickoff -->

Once you settle an issue's brief in Pick up a task, How to work on it now opens underneath with the goal already filled in. Run a workflow or ask an agent, and one click links the issue, creates the session and starts the work.

#### Project chip in Ask an agent
<!-- gb area=agents image=project-chip -->

Ask an agent now has a project chip next to role and model when the workspace has more than one repo project. With a single project it's picked for you.

#### Reopened review notes
<!-- gb area=review -->

Reopening a resolved review note now starts a new conversation next to the closed one, so both stay visible in Review.

### Improved

#### Merged branches with new commits
<!-- gb area=storage screen=settings/app/storage image=merged-new-commits -->

A branch that gained commits after its pull request merged now reads Merged, then N new commits, on the session overview and under Needs a look in Storage. After-merge cleanup keeps such a branch instead of deleting it.

#### Issue lookups
<!-- gb area=inbox screen=inbox -->

A lookup that hits a rate limit now shows a countdown and tries again on its own, and Looking up names the trackers it asked. Linear and Jira hits show who the issue is assigned to. Starred issues refresh with one request per tracker where the tracker allows it.

#### Import preview
<!-- gb area=settings -->

Importing a settings bundle now shows how many workspaces, projects, skills, workflows, rules, scripts and integrations it adds or updates before you confirm.

#### Faster Rewrite history previews
<!-- gb area=review -->

Rewrite history now previews a long plan in a fraction of the time, so editing the plan stays responsive.

### Fixed

- Fixed picking a moved project's new folder in the workspace picker adding a new project instead of reconnecting the existing one. <!-- gb area=app -->
- Fixed Continue with workflow missing for a session whose only workflow run was discarded. <!-- gb area=workflows -->
- Fixed a dismissed next step coming back. <!-- gb area=sessions -->
- Fixed clicking a starred issue opening the tracker in the browser instead of its details in Goodboy. <!-- gb area=inbox -->
- Fixed opening an artifact in your browser not using your default browser on macOS and Windows. <!-- gb area=artifacts -->
- Fixed a turn that falls back to another provider after hitting a limit showing two stop errors. <!-- gb area=sessions -->
- Fixed the security findings page describing checks it doesn't run. <!-- gb area=settings -->

## Goodboy v0.10.0

This release adds Rewrite history for any branch, issue lookup by code, and version history for decisions and wireframes.

This version updates your data in one direction. To go back to 0.9, restore the backup Goodboy made before updating.

### New

#### Rewrite history for any branch
<!-- gb area=review -->

You can now rewrite a branch's history from a Rewrite history page under any branch: reword, squash, fold into or drop a commit, or drag one to reorder the plan before you apply it. Goodboy tries the plan in a copy first, and a conflict names the files both commits change.

Apply pushes with a lease and keeps the old history as a backup you can restore. If the remote gained commits in the meantime, bring them into the plan and push again. Rebase on main works the same way and calls an agent only for a conflict.

Suggest a message drafts a squash or reword for you, and a pull request description Goodboy wrote updates after the push, unless you edited it.

#### Review without a pull request
<!-- gb area=review -->

Review no longer needs a pull request. Internal notes on a branch read like comments, and Resolve on one works the same way it does on a review thread.

#### Numbered decisions
<!-- gb area=sessions -->

Decisions in a session are now numbered, so a reworded or replaced one still points back to what changed, with a reason attached. An agent or the session summary can propose the same operations you can: replace, reword or withdraw one, always with a byline.

#### Wireframe version history
<!-- gb area=artifacts -->

Every wireframe now keeps its past versions. Compare two side by side to see exactly what changed, and bring in a wireframe made outside Goodboy through the same import flow.

Ask for a change from a composer under the stage instead of leaving Goodboy, and the request tracks against the version it started from.

#### Artifact revisions
<!-- gb area=artifacts -->

Plans, reports and wireframes now keep every revision. The artifact's details list them newest first with who wrote each one, and Restore brings an older one back as a new revision, so the history stays intact.

#### Issue lookup by code or link
<!-- gb area=inbox screen=inbox -->

You can now type or paste an issue code or link in the Inbox search or in Pick up a task, and Goodboy looks it up in the right tracker, even when the issue isn't assigned to you. Hits show in a Not in your inbox group and open like any other issue.

When a lookup fails, the row says why, with Sign in again or Try again.

#### Starred issues
<!-- gb area=inbox screen=inbox -->

You can now star an issue from the Inbox, with the same star used for projects, and it stays in a Starred group at the top of the Inbox and of Pick up a task. Closed starred issues sink to the bottom of the group, where Unstar closed clears them with an Undo.

#### After-merge branch cleanup
<!-- gb area=storage screen=settings/app/storage image=storage-branches -->

You can now set a default for every workspace: ask me, delete the branch on this Mac, or delete it on the remote too, with an override per project. Goodboy deletes a branch only if it still points at the merged commit, and a deleted branch can be restored for 14 days.

Storage gets a Branches section: made by Goodboy, yours or all local, sorted into Safe to delete and Needs a look, each with its session and whether it lives on the remote, only on this Mac, or is gone on the remote.

#### More next steps
<!-- gb area=sessions -->

The Next slot now reads what the session is doing and suggests eleven more moves, such as approving a pending permission, retrying a failed agent, fixing failing checks, merging a pull request or cleaning up a merged worktree.

Merge and cleanup ask for one more click. A suggestion you dismiss stays dismissed, and once a Scout finishes cleanly, Next offers to continue with your workspace's first library workflow.

#### Agent permissions in Slack
<!-- gb area=integrations screen=settings/tools -->

You can now pick the channels Goodboy follows, then choose what agents can do there: read threads, reply or react, each allowed, ask me first or never. Agents never start a conversation or send a direct message. An optional signature goes under the messages an agent writes, and under yours too if you want.

A reply waiting for you shows as a card in the session's transcript and in the Slack thread, ready to send, edit or discard. Each thread says whether it is answered or still open.

### Improved

#### Three ways to start a session
<!-- gb area=sessions image=start-three-ways -->

A new session now asks how you want to start, with three tabs: Pick up a task, Run a workflow and Ask an agent. Ask an agent is a real composer with the role and model below it. The role starts on Scout every time, and every other role needs a prompt.

In a session's Overview, Run workflow now sits next to Start agent, and reports and wireframes move into a Create menu.

#### Pull request page
<!-- gb area=review -->

A pull request now has its own page, with its state action and Write review at the top, then its details, checks and activity. Review keeps only the conversations, and the pull request page sends you there when some are waiting.

#### Write it for me on new pull requests
<!-- gb area=review -->

Write it for me now fills the title and body of a new pull request, and you check them before pressing Create.

#### Report as a document
<!-- gb area=artifacts image=report-document -->

A report now renders as one real document, not a stack of print sheets, with the type scale and font Goodboy uses everywhere else. You can open it straight in your browser, and see the folder it and every other artifact live in on disk.

#### Reconnecting workspaces and moved projects
<!-- gb area=settings screen=settings/workspace/projects -->

Adding a folder that belongs to a disconnected workspace now shows its name and how many sessions it holds, with Reconnect as a choice instead of a silent reconnect.

If you moved projects on disk, Locate moved projects finds them by repository identity, not only by name, moves them and repairs their git worktrees, with Undo move if you picked wrong.

#### Export and import your setup
<!-- gb area=settings screen=settings/workspace/projects -->

You can now export your setup in groups, with folder paths off by default and keys never included. Open security findings stay out unless you add them.

Import shows what it adds and updates before it writes anything, and it never deletes. Integrations you import ask you to sign in again.

#### Linear assignee from the detail
<!-- gb area=integrations screen=settings/tools -->

You can now change a Linear issue's assignee, or unassign it, straight from its detail in Goodboy. The Integrations page now says how many of your tools are connected.

#### Resolve again
<!-- gb area=review -->

The Resolver's menu in the trail now has Resolve again, which rereads the comment and tries once more. It stays hidden while an attempt on the same comment is still running.

#### Before and after pictures in release notes
<!-- gb area=app -->

A release note can now show a before and an after picture next to the words, and the main changes of earlier releases from 0.5 onward carry theirs.

### Fixed

- Fixed a branch merged with squash not reading as merged in the branch menu and the diff header. <!-- gb area=review -->
- Fixed bulk actions in Storage not naming the scope they act on. <!-- gb area=storage -->

## Goodboy v0.9.0

This release walks you through setup in a new session, gives every provider one settings page, and scans saved scripts for secrets.

This version updates your data in one direction. To go back to 0.8, restore the backup Goodboy made before updating.

### New

#### Guided session start
<!-- gb area=sessions -->

A new session now opens as a wizard: connect a provider, pick a project and code host, add your first tasks, and start the first agent. The footer's Goodboy chip stays out of the way until that first agent finishes.

Picking up a task, running a workflow, or asking an agent all start the same way, from one draft. A title Goodboy chose for you carries a quiet marker until you rename it.

#### Secret scan for scripts
<!-- gb area=app -->

Saving a script now scans it for tokens and keys, and a new Security findings page under App lists what it found. Dismiss a match that isn't a secret, or flag it again if you change your mind.

### Improved

#### Provider page
<!-- gb area=providers screen=settings/providers image=provider-page -->

Every provider now lives on one page with its usage, models, permissions and account in clearly separated groups. Connecting Linear, Jira or Sentry walks you through numbered steps instead of one bare form, and Sentry can link more than one project per workspace.

Codex reads its usage straight from its own app server, and a free reset is one click from the provider page when Codex offers one.

#### Property list for linked tools
<!-- gb area=integrations screen=settings/tools image=property-list -->

Linear, Jira, Sentry, Slack, GitHub and GitLab items in Review and Inbox now show the same label and value list, with a byline naming who opened it and when. Opening one no longer jumps as it loads.

#### Tool calls, turns and composer
<!-- gb area=sessions image=tool-calls -->

A tool call now shows its real state, running, waiting on you, stopped or denied, instead of one generic spinner. Every turn ends with a footer naming its provider, model and cost, with the full breakdown one click away.

The message field now has a single plus menu for attaching files, running a script, starting a workflow or asking another agent, replacing the separate buttons around it.

#### Release notes inside the app
<!-- gb area=app -->

Release notes now ship inside the app and open instantly, searchable by area, instead of loading from the network. An update downloads in the background as soon as Goodboy finds one, and a card tells you what changed once it's ready to restart into.

#### Repo status in Projects
<!-- gb area=sessions -->

The Projects block now fetches every repo when you open it, tells you how many are behind, uncommitted or diverged, and updates all of them at once. A branch says plainly whether it only exists locally, is gone on the remote, or is ahead of main, and a session sharing a branch with another one points you to it.

#### Project list in workspace settings
<!-- gb area=settings screen=settings/workspace/projects -->

Workspace settings now keeps starred projects first, holds the order still while you work in it, shows eight at a time with Show more, and adds a filter once you have ten. Click a project to edit its description, base branch and folder in place, and a missing folder is flagged on its row.

Settings now opens on App, and workspace settings opens from the gear on the current workspace in the workspace popover. The rail names what needs you on each page, such as folders not found, and Storage can show one workspace, removed ones, or the whole machine.

#### Hiding Goodboy's folder from git
<!-- gb area=settings screen=settings/workspace/projects -->

Goodboy now checks whether git already ignores its project folder before asking you to hide it, so a project covered by a global or repository rule is left alone. Where it still needs an answer, it asks once per project: existing rule, this Mac, this project, or every project.

### Fixed

- Fixed Linear links and the diff pane in Review looping endlessly when a linked pull request or mounted project changed. <!-- gb area=inbox -->
- Fixed the page crumb menu row missing its label. <!-- gb area=app -->
- Fixed scroll fade painting a fading overlay on top of the viewport edge. <!-- gb area=app -->

## Goodboy v0.8.0

This release makes Back work the same way everywhere, and gives every provider the permission mode you picked.

This version updates your data in one direction. To go back to 0.7, restore the backup Goodboy made before updating.

### New

#### Shared navigation history
<!-- gb area=app image=resolve-tabs pr=1899 -->

Studios, drawers and lenses now share one navigation history: opening one adds a step, closing it removes one, and Back or Esc walks it the same way everywhere.

The Resolve panel has a Comment tab and an Agent tab instead of a separate full page and return pills, and a Resolver notification opens straight to the right one. The Review conversation now opens in the same drawer as everything else, so Back restores it like any other panel.

### Improved

#### Permission modes for every provider
<!-- gb area=providers screen=settings/providers image=permission-modes pr=1892 -->

Cursor, Codex, Antigravity and the opencode-based providers now receive the session's permission mode, not only Claude. When a provider can't honor a mode exactly, Goodboy runs it as the next stricter one, and the mode picker grays out the modes it can't honor and says why.

Signing in to a provider now opens exactly one tab, with a link to reopen it if it didn't show up. Claude's usage chip reads both the 5 hour and the weekly window, Codex reads the right one, and the chip stacks both bars.

#### One control for lists you pick from
<!-- gb area=app pr=1896 -->

Every dropdown and hand-built list in the app now works the same way: type to filter, search once a list passes eight options, pick more than one where that makes sense, and see why an option is unavailable.

#### Consistent type, radii and shadows
<!-- gb area=app image=calmer-look pr=1893,1901 -->

Type sizes, corner radii and shadows now follow one scale across the app, and settings, model defaults and other boxed sections sit on a shared framed background. Tables with many columns stripe every five rows.

The session list shows each stage with a tone bar instead of a colored rail, the theme toggle is back in the top bar with a smooth crossfade, and scrollbars draw as a themed overlay that follows your system's "always show scrollbars" setting.

#### Reconnecting and importing workspaces
<!-- gb area=settings pr=1894 -->

Re-adding the folder of a disconnected workspace now reconnects it and every project inside it. Importing a workspace bundle restores your workflows as they were, including deleted ones and custom steps, and skips workspaces that are still disconnected.

Notifications, the inbox and Add workspace no longer switch your open workspace behind your back and cancel whatever was running in it.

### Fixed

- Fixed Goodboy getting stuck at launch after an interrupted database wipe. <!-- gb area=app pr=1897 -->
- Fixed Resolve failing with an approval revision error for a comment that was already in the queue. <!-- gb area=review pr=1891 -->
- Fixed the pull request redirect into Review breaking Back. <!-- gb area=review pr=1898 -->
- Fixed the linked pull request chip not switching sessions properly. <!-- gb area=review pr=1898 -->
- Fixed the activity filter not showing a count of the rows it hides. <!-- gb area=sessions pr=1898 -->
- Fixed the activity filter hiding suggestions. <!-- gb area=sessions pr=1898 -->
- Fixed the activity filter hiding a row you had just started. <!-- gb area=sessions pr=1898 -->
- Fixed a leftover rebase marker from another worktree making Goodboy think a rebase was in progress. <!-- gb area=sessions pr=1898 -->
- Fixed clicking a link or a control inside a description or a pull request overview toggling the block open or closed. <!-- gb area=review pr=1900 -->
- Fixed tool images from Linear, Jira and GitHub not loading from the tenant you're connected to. <!-- gb area=integrations pr=1900 -->
- Fixed Goodboy calling your own Slack token a bot. <!-- gb area=integrations pr=1900 -->
- Fixed no clear error appearing when you paste a bot token by mistake. <!-- gb area=integrations pr=1900 -->
- Fixed one-off run copies showing up in the preset list. <!-- gb area=workflows pr=1900 -->
- Fixed reworded decisions counting as both added and removed. <!-- gb area=sessions pr=1900 -->
- Fixed the running summary dropping the newest decisions. <!-- gb area=sessions pr=1900 -->
- Fixed handoff chips opening more than one section at a time. <!-- gb area=agents pr=1900 -->
- Fixed handoff chips not staying visible. <!-- gb area=agents pr=1900 -->
- Fixed handoff chips having no All chip to show every section. <!-- gb area=agents pr=1900 -->
- Fixed the Scripts panel listing a monorepo's scripts without grouping them by package. <!-- gb area=scripts pr=1902 -->

## Goodboy v0.7.0

This release saves plans, reports and wireframes as files you can open, and writes your replies to reviewers in your voice.

This version updates your data in one direction. To go back to 0.6, restore the backup Goodboy made before updating.

### New

#### Artifacts saved as files
<!-- gb area=artifacts pr=1886 -->

Each plan, report and wireframe is now also saved as a folder inside its workspace folder, with a page you can open in a browser. The folder follows each new revision, and artifacts made before this version are copied after the first launch. Show in Finder, in the Details panel, opens it.

#### Review replies in your voice
<!-- gb area=review screen=settings/workspace/review-replies image=review-replies pr=1886 -->

Replies to review comments now follow two templates, one for a fix and one for a change you decline, and the agent writes only the reason. In Settings, under Review replies, pick Terse, Friendly, Formal or Like my replies, which reads your last 20 replies and writes a short style note you can edit.

You also choose whether replies are signed, whether the thread is resolved after the reply, and how fix commits are written. A preview updates as you type.

#### Three built-in workflows
<!-- gb area=workflows screen=workflows image=builtin-workflows pr=1886 -->

Plan and ship, Fix a bug and a third workflow now come with the app, with their steps ready to run. Your workspaces get them at the next launch, unless you already have a workflow with that name. If you edit or delete one, Restore built-in workflows puts it back.

### Improved

#### Fixes on a branch that moved
<!-- gb area=review pr=1886 -->

When you approve a fix and the branch got new commits in the meantime, Goodboy now applies the fix on top of the latest one, so a second review round on the same pull request goes through. If the fix no longer fits, the branch stays as it was and Goodboy says so.

In the commit list, a fix made for an earlier commit shows which one, as fixup of or replaces.

#### Leftover artifacts in Storage
<!-- gb area=storage screen=settings/app/storage image=storage-artifacts pr=1886 -->

Storage now lists the plans, reports and wireframes left behind by deleted sessions, with their size and when you last opened them. Open one, keep it for 30 days or for good, or delete it with its files. The ones you haven't opened in a long time are grouped for one bulk delete.

### Fixed

- Fixed learning your reply style using a provider that had reached its usage limit. <!-- gb area=review pr=1886 -->
- Fixed built-in workflow names losing their capital letters in run titles and in the path at the top of the window. <!-- gb area=workflows pr=1886 -->

## Goodboy v0.6.0

This release moves review comments through eight clear states, lets you stop an agent and continue later, and shows how close you are to each provider's limit.

This version updates your data in one direction. To go back to 0.5, restore the backup Goodboy made before updating.

### New

#### Provider usage limits
<!-- gb area=providers screen=settings/providers image=usage-limits pr=1884 -->

A chip in the top bar now shows how much of each plan provider you've used, from 80% on, and the reset day once you run out. The provider page opens on Usage, with each window, when it resets, and what you spent in Goodboy today, over the last 7 days and this month.

When a provider reaches its limit, Auto moves to another one and names it.

#### Stopping and continuing agents
<!-- gb area=agents pr=1884 -->

A stopped agent now shows as stopped, not failed, with a Continue button, and an agent that was running when Goodboy quit comes back as stopped. While an agent works, Enter queues your message for when it finishes and `⌘Enter` sends it right away. Queued messages can be edited, removed or sent.

The top of each chat shows what the agent was given when it started, and the exact text is one click away.

#### Starred projects and profile parts
<!-- gb area=settings screen=settings/workspace/projects pr=1884 -->

You can now star the projects you work on most and add a short description. Agents and the Planner look at starred projects first, and pickers list them on top. Your profile is split into roles, work, working rules and topics you want explained, and each agent reads only the parts it needs.

#### Storage for worktree folders
<!-- gb area=storage screen=settings/app/storage pr=1884 -->

Storage now lists the worktree folders on disk by repository, with size and state, and removes the safe ones in bulk while skipping folders with unsaved work. Goodboy lets you know once when idle folders pass 10 GB, and sooner when the disk is nearly full.

### Improved

#### Review comment states
<!-- gb area=review image=review-states pr=1884 -->

Each comment is now New, Working, Needs you, Ready, Approved, Resolved, Failed or Later, with one sentence and one action. Open comments are grouped by file, with the agent working on each one underneath. Select several to approve them or set them aside, then close them on GitHub in one go.

If Goodboy quits while posting replies, it checks GitHub before trying again, so a reply isn't posted twice.

#### Shared diff view
<!-- gb area=review image=diff-view pr=1884 -->

Changes under review, the review you're writing and a single open file now share one diff view, with syntax colors and file headers that stay in view. Press `T` to jump to a file and `[` or `]` to move between files. Code in chat uses the same colors.

#### Comment threads on Linear and GitLab
<!-- gb area=integrations pr=1884 -->

Replies on Linear and GitLab issues now sit under the comment they answer, and Reply posts into that thread. Each tool shows comments the same way, with one box to write in at the bottom.

#### Plans, reports and wireframes
<!-- gb area=artifacts pr=1884 -->

Plans now follow a fixed shape: each part says how you know it is done and which files it touches. Plans and reports open in their own window with Print and Copy, and a wireframe exports as a folder with one page per screen.

#### Saved steps and time estimates
<!-- gb area=workflows screen=workflows pr=1884 -->

Steps you save now have their own tab in Workflows, and time estimates use your past runs from the first day. When an agent asks a question in plain text, the step waits for your answer. Failed now means the agent crashed or could not start; an agent that is alive but stuck shows as Blocked.

### Fixed

- Fixed tasks on Auto, from titles to pull request drafts, using a provider that had reached its limit. <!-- gb area=providers pr=1884 -->
- Fixed workflow steps giving their agent no place to ask you questions. <!-- gb area=workflows pr=1884 -->
- Fixed the agent summary not starting with who started the agent and what it is doing now. <!-- gb area=agents pr=1884 -->

## Goodboy v0.5.3

This release gives every screen one layout: a centered column, one header, one main action, and details in a side drawer.

### New

#### Choose how a session starts
<!-- gb area=sessions pr=1882 -->

An empty session now asks how you want to begin: from a task in your tracker, with a workflow and a goal, or with a Scout that looks around first. Goodboy keeps your last choice for each workspace.

### Improved

#### One view for plans, reports and wireframes
<!-- gb area=artifacts pr=1882 -->

Plans, reports and wireframes now open in the same view, with details and chat in a side drawer. A plan lists its parts with what done means and which files each one touches, and a wireframe opens on its flow.

#### Inbox list
<!-- gb area=inbox screen=inbox image=inbox pr=1882 -->

The inbox now lists items by day, newest first, with filters on the side and keyboard shortcuts. Each item has the same header and one main action, with the rest under `⋯`. Merge, Close and Decline ask before acting.

#### Workflow step tree
<!-- gb area=workflows screen=workflows image=workflow-tree pr=1882 -->

The Workflows page now shows each workflow as a tree of steps you edit in place, and imports several workflows from other workspaces at once.

#### Model picker
<!-- gb area=agents pr=1882 -->

The picker now says Auto when Goodboy chooses for you, with a Suggested row that says why, next to the model you last used here. You pick which models the picker shows.

#### Script output drawer
<!-- gb area=scripts pr=1882 -->

Script output now opens in a side drawer from the top bar or from `$`, with Stop, Run again and the exit code. The Scripts page groups scripts by project, with an inline editor.

### Fixed

- Fixed Start agent asking for instructions before opening the agent's chat. <!-- gb area=agents pr=1882 -->
- Fixed sidebar rows and board cards showing different step progress. <!-- gb area=sessions pr=1882 -->
- Fixed the workspace page not letting you rename it in place or add projects from one menu. <!-- gb area=settings pr=1882 -->
- Fixed chips, idle states and borders being hard to tell apart. <!-- gb area=app pr=1882 -->

## Goodboy v0.5.2

This release shows time left on agents and runs, with a new top bar and footer and one reading column in each pane.

### New

#### Time left on agents and runs
<!-- gb area=agents image=time-left pr=1880 -->

A running agent or workflow run now shows how much time it has left, with the time spent in the tooltip. Start agent and the workflow run banner show an estimate before you launch, and a finished run says when it took longer than usual.

### Improved

#### Top bar
<!-- gb area=app image=top-bar pr=1880 -->

On macOS the window buttons now sit in the top bar, and you can drag the window from anywhere on it. The search box in the middle opens the palette, also with `⌘K`. The Now chip lists what needs you, what is running and the scripts in progress, and Spend opens Impact.

#### Footer
<!-- gb area=app pr=1880 -->

The footer now holds Inbox, Workflows and Settings. The Goodboy chip next to them has the version, updates, the setup checklist, bug reports and shortcuts. Settings opens on the current workspace.

#### Reading column and side drawer
<!-- gb area=app pr=1880 -->

Each pane now reads in the same centered column, and details open in a drawer on the right instead of covering the page.

#### Auto per provider
<!-- gb area=providers screen=settings/providers pr=1880 -->

Auto now starts each role and task on the workspace's default provider, with a chosen model for each provider. Custom agents and reports run on Sonnet 5 Medium, and plan drafting on Sonnet 5.

### Fixed

- Fixed the model name disappearing from agent rows as the window narrowed. <!-- gb area=agents pr=1880 -->
- Fixed model and effort showing apart in agent rows. <!-- gb area=agents pr=1880 -->
- Fixed popovers, dialogs, toasts and the palette looking different from one another. <!-- gb area=app pr=1880 -->

## Goodboy v0.5.1

This release makes Resolve close review threads on GitHub, and keeps your work safe when you remove a leftover folder.

### Improved

#### Resolve closing threads on GitHub
<!-- gb area=review pr=1878 -->

After Goodboy replies to a review comment, it now resolves the thread on GitHub when your account is allowed to. The result says how many replies went out, how many threads closed and how many stayed open for the reviewer. Confirming twice posts once.

#### All review comments in the list
<!-- gb area=review pr=1878 -->

Conversations now shows the open review threads of the whole pull request, not only the first page. If GitHub can't be reached, you see the error and a Retry button instead of an empty list.

#### Resolve from a selection
<!-- gb area=review image=resolve-selection pr=1878 -->

You can now tick the comments you want and press Resolve, or resolve the new comments from the header. Both open one menu with your connected providers and models.

#### Safe leftover worktree folders
<!-- gb area=storage pr=1878 -->

Removing a leftover worktree folder now skips folders with uncommitted changes or unpushed commits, and says why. You can still remove one after confirming.

#### Older versions and newer data
<!-- gb area=app pr=1878 -->

If you open an older Goodboy after a newer one updated your data, it now stops and offers the backup made before the update, instead of opening data it can't read.

#### Done and Archived in the board dock
<!-- gb area=sessions image=board-dock pr=1878 -->

Done and Archived now fold into two icons with a count at the side of the board. Hover to preview, click to open.

### Fixed

- Fixed `$` in the composer not listing the scripts each project defines, next to your saved scripts. <!-- gb area=scripts pr=1878 -->
- Fixed time estimates showing up late. <!-- gb area=workflows pr=1878 -->
- Fixed editing a built-in workflow step saving a new copy each time you left the field. <!-- gb area=workflows pr=1878 -->
- Fixed the restore confirmation not naming the workspace it resets. <!-- gb area=settings pr=1878 -->
- Fixed Merge and Close on GitLab not asking before acting. <!-- gb area=integrations pr=1878 -->
## Goodboy v0.5.0

This release shows your work as one tree, from the session overview down to a single agent.

### New

#### Time left on a running step
<!-- gb area=workflows pr=1875 -->

You can now see how long a running step has left: it fills its ring as it works, based on how long similar steps took. Paused time and time waiting on you are left out, and the workflow builder shows an estimate before you start.

#### Session briefs from an issue
<!-- gb area=sessions pr=1875 -->

Starting a session from an issue now drafts a short title and goal with a link back to the issue, instead of copying its text. You can accept it, edit it or discard it.

#### Outdated provider CLIs
<!-- gb area=providers screen=settings/providers pr=1875 -->

When a model needs a newer CLI than the one installed, Goodboy now shows both versions and an Update button, in Providers and in the chat.

### Improved

#### One tree for sessions, runs and agents
<!-- gb area=sessions image=work-tree pr=1875 -->

The overview, a workflow run, an agent's subagents and the workflow builder now draw work the same way: numbered steps with provider, model, effort, time and cost in the same columns. Click the colored line to open the workflow, or a row to open that agent, question or artifact.

A step waiting on your answer, a failed step and a queued one look different at a glance. The next action for a stuck step sits above the tabs, and agents that finished show as done on their own.

#### Workflow builder with a run preview
<!-- gb area=workflows screen=workflows image=workflow-builder pr=1875 -->

The builder now shows the plan as a tree before the run starts. In custom and preset plans you can change each step's provider, model, effort, role and instructions in place. Autorun is a toggle, and each run gets a generated title.

#### Notifications you can scan
<!-- gb area=inbox screen=notifications image=notifications pr=1875 -->

Notifications now show as one compact row each, with filters and counts. The list opens on this workspace, and `j`, `k` and `e` move through it.

#### Screens at any window size
<!-- gb area=app pr=1875 -->

Errors and warnings now use one notice with a colored edge and an icon. The top bar keeps its right side in place on small windows, row titles stay readable as the window narrows, and shortcuts are grouped by task.

### Fixed

- Fixed queued nested steps showing above later steps in the overview. <!-- gb area=sessions pr=1875 -->
- Fixed a hint sent with Read not showing as read. <!-- gb area=agents pr=1875 -->
- Fixed the input staying filled after you sent a hint. <!-- gb area=agents pr=1875 -->
- Fixed long issue descriptions cutting the session goal mid-sentence. <!-- gb area=sessions pr=1875 -->
- Fixed workflow rows showing the raw goal instead of a title. <!-- gb area=workflows pr=1875 -->
- Fixed questions from an agent inside a workflow missing from the workflow. <!-- gb area=workflows pr=1875 -->
- Fixed the collapsed sidebar avatar and the footer chip being out of line. <!-- gb area=app pr=1875 -->
- Fixed the logo staying the same in light and dark. <!-- gb area=app pr=1875 -->
- Fixed having no way to close a workflow from its header or from its row in the activity feed. <!-- gb area=workflows pr=1875 -->

## Goodboy v0.4.3

This release makes the board and your sessions answer every click again, and keeps the board's shape on wide screens.

### Clicks on the board and sessions

The board and an open session respond to clicks and hover again. In 0.4.2 they could ignore both while the top bar and footer still worked.

### Board width on any screen

Columns now grow up to a comfortable width and the board stays centered, so a wide or zoomed-out window no longer stretches it. Cards keep one height, and their menu appears when you hover them.

## Goodboy v0.4.2

This release makes Goodboy faster and steadier, with the same look in light and dark mode.

### Performance and polish

Goodboy now does less work at startup and on the busiest screens. Colors, toasts, settings and the board follow one consistent style in both themes.

### Fixed

- Fixed several issues across sessions, workflows, mounts, updates and notifications.
- Fixed a goal made only of spaces counting as a goal.
- Fixed agents not knowing that opening a pull request or merge request needs an explicit mount.

## Goodboy v0.4.1

This release stops autorun from sending an agent the same instructions over and over.

### Autorun turns

Autorun now moves on to the next cluster, or closes the step when it was the last one, instead of sending instructions again after every reply once a cluster had finished.

Autorun also stops an agent and tells you when it has sent too many turns without you. Anything you write to that agent resets the count.

## Goodboy v0.4.0

This release moves Goodboy to the FSL-1.1-MIT license.

### FSL-1.1-MIT license

Goodboy now ships under [FSL-1.1-MIT](https://github.com/akhayam99/goodboy/blob/v0.4.0/LICENSE.md). Nothing changes in how the app works, and every feature is still included.

## Goodboy v0.3.15

This release lets you queue a hint or have it read now, and makes the context bar show what the model is really holding.

### Codex runs outside a git repository

A workflow run pinned to Codex now starts when the session has no git worktree. When a Planner call fails, the error carries the last line the CLI printed instead of a bare exit code.

### Queued and immediate hints

You can now pick how a hint is read. Queue reads it at the next decision. Read now restarts the decision in flight, or stops the running step and decides again.

Every hint you write stays in the context of the agent that runs the workflow for the rest of the run. The list keeps every hint with when it was read, and you can remove a queued one.

### Workflow card layout

The workflow card now reads top down. The agent that runs the workflow comes first, with autorun and Stop at the top right and one call to action for the state the run is in. Agents and their subagents follow, then what is done and what is missing side by side, then a two-line goal. Hints open under their own button.

Role models are gone from the card: a preference for a provider or a model on a step is now a hint.

### Auto for task models

Every task model row now starts on Auto, which shows the model Goodboy picks and why. Back to auto undoes an override. Auto passes a real effort to the CLI, so a low default in your own CLI config no longer affects Goodboy's tasks. Branch naming is gone from the list.

### Context bar

The context bar now shows what the model is really holding. For Codex it reads the last request from the session Codex keeps on disk, where a short task used to read 2.8M of a 1M window. Gemini takes the last step of a multi-request turn, and Cursor shows a context only when the turn was a single request.

### Fixed

- Fixed a budget fallback striking the planned model only when the turn ended, instead of when it started on the other one.
- Fixed an invalid model pinned on a run failing the decision instead of falling back to the task model.
- Fixed Cursor's cache writes missing from usage.

## Goodboy v0.3.14

This release groups the model picker by family, splits each model into a version and a variant, and shows the whole selection when closed.

### Model families

Gemini, Kimi, Grok, GLM, DeepSeek and Nemotron are now grouped as one chip per family under every provider, so Cursor goes from nineteen chips to eleven.

### Version and variant

The version row now lists the numbers, and a Variant row lists the sizes, like Flash or Sol. The Variant row shows whenever the chosen version has one, even with a single member, so GPT 6 still says Astra.

### Closed picker label

The closed picker now names the whole selection, such as Composer 2.5 Fast or GPT 5.6 Sol High, and the tooltip says the same with the provider in front. Composer Fast and plain Composer no longer read identically.

Your saved selections keep their meaning.

### Report layout and PDF

Report agents now get a layout kit: a summary lead, metrics tiles, fact rows, a timeline, callouts and inline status pills, drawn the same in the app and in the PDF. What you ask for still wins over the default shape.

The PDF no longer clips list numbers, strands a section rule at the bottom of a page, or prints the logo as a black square.

### Fixed

- Fixed picking a model without an effort setting, like Composer, after one that had it leaving `high` saved in the selection.
- Fixed the picker showing a line of CLI arguments at its bottom.
- Fixed an unclosed callout in a report swallowing the rest of the document.
- Fixed task boxes `[ ]`, `[x]` and `[~]` not showing as boxes in reports.

## Goodboy v0.3.13

This release adds Claude Opus 5.5, eleven more Cursor families, three more Kimi models and a longer OpenRouter list.

### Claude Opus 5.5

You can now pick Opus 5.5, one step above Opus 5 in the Anthropic catalog. Opus 5 stays the default, because Opus 5.5 needs Claude CLI 2.1.280 or newer. On an older CLI, Goodboy tells you to update and the turn goes to Opus 5.

Its price is an estimate carried over from Opus 5, so every cost it reports reads as approximate.

### More OpenRouter models

The OpenRouter list grows from 8 models to 37 and is grouped by family, so the picker shows version ladders instead of flat rows. Gemini 3.1 Pro, DeepSeek V4 and Grok 4 point at models that exist again, and 29 more arrive across Anthropic, OpenAI, Google, DeepSeek, Moonshot, Z.ai and xAI, each at the price OpenRouter publishes.

### More Cursor families

Cursor now lists Opus 5.5 and Opus 4.8, Fable 5.1 and Fable 5, Grok 4.7, four Gemini Flash lines, Gemini 3.1 Pro and Kimi K2.7 Code. That is twenty eight combinations, each with its own rate, and the ones Cursor keeps behind Max Mode are marked.

The automatic Planner pick on Cursor moves to Fable 5.1, and the mid tier to Gemini 3.1 Pro.

### More Kimi models

Kimi K2.7 Code, its high speed twin and Kimi K2.6 now sit beside K3 in the catalog, and each reports its own cost.

### Fixed

- Fixed a saved OpenRouter model that had been withdrawn falling back to the provider default.
- Fixed a model that both a direct provider and OpenRouter ship, like Kimi K3 and Grok, going to OpenRouter instead of the direct provider.
- Fixed a turn refused for an outdated CLI failing outright instead of naming the version it needs and retrying on the closest model in the same family.
- Fixed some Cursor combinations in the picker being billed at the most expensive rate Goodboy knows.

## Goodboy v0.3.12

This release stops asking you a question an agent is already answering, and drops the tinted blocks from the transcript.

### Questions an agent is answering

A question you handed to an agent now shows a single row saying an agent is answering it, with nothing to fill in. It leaves your queue, so the stepper walks only what is still yours.

The row opens the agent, from the transcript, the Questions lens and the brief alike, and Answer it yourself takes the question back.

### Transcript card colors

Transcript cards now show their kind in the left rail and the icon, and the surface behind stays the app background. The answer you picked keeps its fill, and your own message keeps its bubble.

### Fixed

- Fixed putting the second half of a split on its own branch and worktree being refused when that branch didn't exist yet.
- Fixed the refusal for a branch held by another worktree not saying which one.
- Fixed the trail repeating the question text twice at the end of the breadcrumb.

## Goodboy v0.3.11

This release holds work until you answer a blocking question, sends every answer in a batch together, and lets an agent answer for you.

### Blocking questions

An agent can now mark a question as blocking: the plan or report isn't produced until you answer, and you can't dismiss it. Questions that only pick between defensible defaults still ride along with the work, answered by the agent with the assumption recorded.

Answers are staged. Continue walks a cluster without touching anything, and Send is the only moment something leaves, so you can change your mind until then. An agent gets its turn once nothing it asked is still open.

The card now uses two colors instead of four, and says up front whether one answer is expected or several. An agent waiting on you says needs you, and its questions open where you answer them.

### Letting an agent answer for you

You can now hand a question to an agent that answers in your place. The option sits last among the answers; pick it, add a hint and choose the model to run it on. Nothing starts until Send.

The answer counts as yours, and the card says a machine wrote it. The delegate shows up as a child agent everywhere children do. It can put a question to you, but it can't hand that question on again.

### Whole step handoffs

A workflow step reading the previous step's output now gets it whole instead of cut mid sentence. A good summary is kept, Scouts and standalone runs are summarized, and when no summary exists the next agent gets a far longer excerpt that says what it is.

If your account can't reach the summarizer model, Goodboy moves to another provider, and one notification names the model, the one that took over and where to change it.

### Newest evidence in reports and wireframes

Reports and wireframes are now built from the newest messages first. The newest message is served whole, older ones keep a small reserve, and what is left is shared out. Where a cut is still needed, it lands on a paragraph, a line or a sentence.

### Typeset artifact PDF

An exported report or wireframe now comes out as an A4 document: one type scale throughout, horizontal rules in place of table grids, callouts tinted by tone, and prose at a reading width while tables and code run the full width. A Load image card no longer reaches the paper.

### Fixed

- Fixed a question from a deleted agent staying open with nobody left to answer it.
- Fixed answers an agent had already received being sent to it again on a later round.

## Goodboy v0.3.10

This release gives each pull request comment four moves, publishes the reply you wrote, and stops a merged branch from counting its old changes.

### Four moves on a comment

You can now act on a pull request comment with four moves. Fix it sends an agent back in with your instructions, or with none, which tells it to read the comment again. Discuss posts a reply and leaves the comment open. Close settles it as won't fix. Resolve pushes, posts the reply and resolves the thread for that one comment.

The reply you edit is the reply that ships, so rewriting the agent's proposed reply works in both directions. Publishing one comment still pushes the branch, but the reply and the thread resolution cover only that comment.

The surface is now two columns: the conversation at a reading width, and commit, changes, checks, run and related comments in a quiet rail beside it.

### Comment panel over the whole pane

Opening a comment now covers the whole Review pane, header and publish dock included, and the controls wrap instead of falling off the edge. Every state offers one primary action based on where the comment is. Later is gone: moving to another comment does that job, and comments already deferred keep their Resume.

View agent carries the comment with it. The agent surface says which comment sent you there and takes you back with the queue as you left it, and the comment shows the run's phase, its last reply and its cost.

### Merged branch changes

A branch that has landed now reads clean. Once the base carries the work, by merge, squash or rebase, only what you start on the branch afterwards counts.

The session overview now reads top down: what the session is for, what has been decided, then where it runs. Projects and their branch mounts sit closer together, and the rule under the title is gone.

## Goodboy v0.3.9

This release lets you add a step to a finished workflow, name a custom workflow before it starts, and use autorun on agents outside a workflow.

### Add a step to a running workflow

You can now append a step to a live run, and to one that has already finished, for when the workflow is done and you want one more agent on it.

A run started from a preset takes its own copy of the template, so other runs on that preset and every future attach stay as they were, and the copy keeps the preset's name. The request is turned down if the run was discarded, its template is gone, or the workflow is choosing its own next step at that moment.

### Workflow name field

The builder now has a Workflow name field in every mode, showing the computed default until you type over it. The name you pick survives closing the builder half way, and an empty name blocks the start.

Renaming a preset you picked in the builder runs the workflow under the new name and leaves the shared preset name alone. Renaming the preset itself, from its own page, warns you while you edit that the new name shows on every run and every future attach.

### Autorun outside workflows

Autorun now covers agents that run outside a workflow, with a toggle in the Agents pane. An agent that already stopped stays stopped: the switch decides what happens next. A workflow attached to a session with autorun on starts with autorun on.

### Fixed

- Fixed a turn that hit a usage limit and moved to another provider landing on the weakest model of its class instead of a peer of the one it lost.
- Fixed a fallback handing implementation work to a model that only thinks the problem through.

## Goodboy v0.3.8

This release adds a destination menu to the session trail and turns the resolve queue into one inbox.

### Session destination menu

The crumb at the top of a session now opens a menu of everywhere that session goes: Work, Output, Context and Tools, with the keyboard chord for each destination on its own row. Review and Questions carry a number when something is waiting on you.

Opening the command palette with nothing typed shows the lenses again.

### Artifacts from their message

A report or wireframe block in the transcript is now a chip that opens the artifacts page on that document. A block whose artifact isn't in the session says so instead of doing nothing.

The overview header now carries Questions, Review and Artifacts counts, each reading the same source as the page it sends you to.

### Resolve queue as one inbox

Approved comments now stay in the queue with their own badge, and the tab and the publish bar count the same rows. Arrows walk the list, Enter drops into the comment, Escape comes back, and deciding one moves to the next.

One fix can answer several comments: the panel names which ones before you approve, and marks the ones already parked or refused. Badges now say what a comment is, like Question for you and Comment changed, and the publish bar appears only on the queue.

### One scripts page

The scripts page is now one page and one rail, holding the scripts you saved and the ones read from a project manifest. Every row carries one verb, with Copy, Edit and Delete behind a menu. A search reaches into every package, and the row tells you how the last run ended.

### Filter strips and panels

The artifact filter strip in the narrow rail now wraps onto a second line instead of hiding its last tab, and the activity filter panel opens under its own button with a scrollbar that says when there is more below.

### Fixed

- Fixed the session destination menu being cut off, leaving the Context group unreachable.
- Fixed Escape closing the destination menu and also closing the session in the agent overlay behind it.
- Fixed a row doing nothing when you picked the destination you were already in.
- Fixed a plan revision opening the older document.
- Fixed a block announcing a plan revision doing nothing when clicked.
- Fixed keyboard focus being lost after deciding a comment from the keyboard.
- Fixed approving a comment moving the panel on after you had opened another one.
- Fixed arrow keys on a parked or completed comment jumping to the top of the queue.
- Fixed Escape inside a reply moving focus away and leaving the draft in the field.
- Fixed a comment with no fix offering to approve one.
- Fixed the first press on the first package's collapse doing nothing.
- Fixed a collapsed package staying collapsed during a search and hiding its matches.
- Fixed searching hiding the package a script was running in and the button that stops it.
- Fixed Escape not dismissing a script row's menu.
- Fixed Copy giving no sign that the command had been copied.
- Fixed a stopped script showing an empty panel.
- Fixed the activity filter panel opening upward over the session title when there was room below.
- Fixed the finished register's toggle sitting centered in a column that starts at the left.

## Goodboy v0.3.7

This release runs wireframes and reports as scouted flows, gives the artifact a third of its screen back, and makes Save PDF print the whole report.

### Scouted wireframes and reports

Asking for a wireframe or a report now starts a run: Scouts fan out in parallel across the repositories you picked, each claim they bring back is checked against the files on disk, and only then does the producing agent write the document.

You choose which repositories the run reads, in the creation pane, before you press the button. A change report now describes every repository its diff touched, with one Scout per repository, and a session summary sends none.

The producing agent may ask you questions and still produces the artifact in the same turn, using its own recommended answer and naming the assumption in the document. Answering refines what you already have. A run also survives a reload.

### More room for the artifact

The artifact now gets back a third of the screen. Three bands became one: metadata and provenance sit behind the details disclosure, and a report's Preview, Edit and Regenerate are actions in the band. Opening an artifact no longer hides the list, which a rail carries alongside when the pane is wide enough.

You can see the agents behind an artifact while it is made and afterwards: which ones were spawned, which repository and branch each read, and why it was chosen. The creation pane's choices are inline chips, so nothing sits below the fold.

### Full-report PDF

Save PDF now prints the whole report instead of its first page. The page is A4, with a wider column, tables that repeat their header across pages and never break through a row, and callouts and chips that stay visible with background graphics switched off.

The window that opens after Save PDF scrolls, and Escape closes it.

### Fixed

- Fixed an answered question producing a second artifact instead of a new revision of the one you were improving.
- Fixed a finished run being marked failed after the next session switch.
- Fixed the creation pane reading the old worktree after a repository was repointed under the same name and branch.
- Fixed repositories being read in the session's order rather than the order you chose, so the theme could come from the one you picked second.
- Fixed a Scout turn being spent on a repository whose diff named no file.
- Fixed a report agent being told that a wireframe was being drawn.
- Fixed body text being clipped instead of wrapped in a narrow pane, including in Workflows and Inbox.
- Fixed every callout showing a stray bracket in its text, on screen and on paper.

## Goodboy v0.3.6

This release has two Scouts read the repository before a wireframe is drawn, so what they can't prove no longer becomes a screen.

### Scouts before a wireframe

Creating a wireframe now starts two agents that read the mounted repository in parallel and hand their reports to the agent that draws. One reads the routes, panes and screens nearest what the goal names. The other reads the types, store slices, queries and API shapes behind those screens.

In a repository with more than one package, the app picks the root first, scored against the goal and the brief, and names it in the creation pane before anything is spent.

### Unproven claims left out

Every claim a Scout makes has to end in a path, and those paths are checked before the wireframe is written. A report carries what it proved, like `verified 7 of 12 cited paths`. A claim whose only support is a missing path is never drawn as a screen or used as a theme value.

A report that proves less than half of what it cites is demoted to notes. If both are demoted, the wireframe is written from the evidence it would have had before, and the pack says scouting produced nothing usable.

### Fidelity decided by the app

A wireframe's fidelity label now matches its document. High applies only if you asked for high and a design file was found. Otherwise the artifact is captured as plain, with a line saying it was downgraded because no design source survived.

### Scouting that can't finish

Stop now reaches a Scout that hasn't started. A Scout that doesn't finish is cancelled, and the wireframe is written with a line about what is missing.

Nothing is scouted when no repository is mounted, when routing comes back blocked, or when the session is over budget. Each of those takes the single agent path, and the pane says so before you spend anything.

### High fidelity from your repository's files

High fidelity now walks the repository to find the Tailwind config wherever it lives, stylesheets, components under any `components`, `ui`, `design-system` or `ds` subtree, and the layout and page entry points, skipping the usual build output. Before, a repository that kept its code elsewhere produced an empty profile.

The pane also tells three states apart before you spend anything: no repository is mounted, a repository was walked and nothing was found, or a profile was read.

### Two-band wireframe header

The wireframe header now has two bands instead of seven: identity with the section switch and the exports as icons, then one toolbar with the view switch, the screen tabs, the canvas controls and the variant action. Kind, scope, revision, date and the agent that wrote it sit behind a disclosure, and the design sources are chips on one row.

### Fit to pane

Fit now uses the smaller of the width and height ratios, so a desktop screen fits the pane instead of running off the bottom at any zoom.

### Styled print sheet

Save PDF now comes out styled, with page padding, the letterhead fields laid out and the contents list numbered. Before, the print window came out unstyled.

### Screens attached to a brief

The creation pane now takes files alongside the brief, shown as chips with a thumbnail. Their paths go to the model as their own part of the pack, listed in Included context.

An attachment lives for the session: discarding the draft deletes the files, and a restart clears both the paths and the files.

### Fixed

- Fixed Stop being ignored by a Scout that hadn't started.
- Fixed a session over budget still starting Scouts.
- Fixed a repository declaring its packages on one line losing its pinned root.
- Fixed artifacts failing to open in the demo.
- Fixed the attachments field naming a control that doesn't exist.

## Goodboy v0.3.5

This release puts every screen of a wireframe on one sheet, and the sheet prints.

### Wireframe contact sheet

The studio now has a Screen and Contact sheet pair at the head of its controls. The sheet lays out every screen in document order, each in a device frame sized from its own viewport, numbered, titled and carrying its notes.

The sheet is live: following a hotspot keeps you on the sheet and moves the current screen ring to where you landed. Every frame label has an Open control that takes you to that screen on its own.

### Wireframe target

The creation pane now asks for a target, mobile, desktop or both, and takes both unless you say otherwise. Before, every wireframe came back as phone screens. A desktop only document prints landscape, on wider plates.

### Printing a wireframe

A wireframe now prints as the contact sheet, under the same letterhead and meta fields as a report, and a frame never splits across a page. A wireframe whose document can't be read still refuses to print, and says what is wrong with it.

Desktop and tablet frames fall to the height of their own content on paper, and a phone keeps its full height.

### Exported PDF as a document

The report sheet now has a letterhead with the brand mark, a properties block, a contents block built from the document's own headings, a heading ladder sized for paper and a dated meta line. The boot message that printed across page one is gone, along with the duplicated title.

Code blocks are colored the same way as on screen for ts, json, bash, sql, rust and diff. Any other language prints plain.

### Wireframe flow

The flow now ranks the screens and keeps the primary path straight. Each connection has a role: spine, branch, skip, back or self. Dash, routing side and arrowhead stay, so nothing is lost in greyscale. No label sits on a line and no line crosses a screen.

### Wireframes with unrecognized values

One value Goodboy doesn't recognize no longer rejects a whole wireframe. Unrecognized presentation values move to the nearest known one, and an unknown property is dropped. A document that needed either says so in a collapsed line above the screen tabs, grouped by field.

A document that would be unrenderable or untrue is still refused: an unknown kind of node, ids and transition targets that don't line up, duplicates, size limits, the version, and text patterns that keep markup, scripts and outside addresses out of the app.

### Evidence for workflow steps

A report or wireframe step scheduled by a workflow now gets the same evidence pack the pane builds when you start one by hand, scoped to the workflow run.

A workflow step can't choose a report type or wireframe fidelity, so it takes session summary and low fidelity, which doesn't read design files from a mounted repository.

### Artifact excerpts in the evidence pack

An artifact in the pack is now excerpted by what it is: a wireframe contributes its screen titles and transitions, and a report its headings. A document that can't be read falls back to the old slice, and the inventory row in the creation pane says which of the three it did.

### Actions in an empty session

A session with nothing run yet now offers all four actions: Create agent, Add workflow, Create report and Create wireframe. Create report is disabled with its reason on it, because there is nothing to work from. Create wireframe stays live, since a wireframe from a goal and a brief is a fair thing to ask for.

### Your goal in the pack

Whatever you wrote as the session goal now goes out as its own part of the pack, listed in Included context and counted in the clip notes. Use the session goal in the creation pane inserts what you wrote, not the title.

### Fixed

- Fixed the block an artifact agent hands back arriving in the transcript as raw marker text with escaped newlines.
- Fixed the artifact header using four kinds of button and shifting sideways every time an export changed state.
- Fixed the outline rail scrolling away when you clicked an entry in it.
- Fixed the activity filter listing sixteen near identical rows.
- Fixed a mobile screen never fitting the wireframe canvas, with its bottom behind a nested scrollbar.
- Fixed printing anything longer than a page producing one page.

## Goodboy v0.3.4

This release makes a report or a wireframe start from a setup pane that shows what is sent before anything runs.

### Setup pane for reports and wireframes

Create report and Create wireframe now open a pane where you say what you want, pick the type or fidelity, choose whether it's based on the whole session or one workflow run, and see exactly what is sent before anything starts. Opening the pane starts nothing, and a draft survives navigating away and a restart.

Your brief goes to the model alongside the evidence, redacted like the rest and clipped when long, with the clip declared.

### Included context

The disclosure under the brief is generated from the evidence pack itself, so it says what was collected, what was missing and what was cut short.

Based on a run doesn't restrict the evidence to that run: session events, checks and the local change stay session wide for a report, and session plans stay session wide for a wireframe. A change report sees only paths, counts and commit subjects, never file contents, and Checks means script runs from this session, never CI.

### Plans, reports and wireframes together

Plans, reports and wireframes now sit side by side in one filtered list. A generation that produced nothing is visible and says so, with a stop control while it runs and try again once it has failed.

### Artifact and Conversation tabs

An artifact now has an Artifact tab and a Conversation tab, the second with the transcript and composer of the agent that produced it, so there is one message history and one draft. Attaching the artifact to the conversation is explicit and includes your edits. A message to that agent produces another output, not a new version of the one you are reading.

### Artifact build record

Each generation now keeps your brief, a sanitized inventory of the evidence that was sent, what was omitted, and the source run apart from the run that executed it. An artifact made before this release has no record and says so.

### Agent picker roles

Report and wireframe are gone from the manual agent picker, where they sat next to Implementer as if you were staffing a team. Workflow steps still route to both.

### Artifacts in Activity

Reports and wireframes now appear on the Activity timeline beside plans, nested under the workflow run that produced them when there was one, and a row opens the artifact itself.

Plans, reports and wireframes are three sub rows under one Artifacts category in the filter, and a stored choice to hide plans carries over.

### Fixed

- Fixed Create report and Create wireframe staying greyed out after a restart, even with a finished report on screen.

## Goodboy v0.3.3

This release lets an agent hand back a wireframe: screens you click through, drawn in the app.

### Wireframes drawn in the app

A wireframe agent now hands back a document of screens and the transitions between them, and Goodboy draws it natively. The document is checked against a closed schema, which keeps scripts, markup and outside addresses out of the app.

A document that breaks a rule is shown with what is wrong with it rather than half drawn.

### Clickable wireframe studio

The studio opens on the first screen, with a tab per screen and live hotspots, so you move through the flow by clicking, with back and forward across the screens you visited. The canvas fits the pane on open and on every screen change, and a zoom you set by hand stays until you fit again.

Under it sits the flow of every screen and transition between them, routed so the labels can be read. You can copy the document or save it as JSON.

### Plain or styled wireframes

A wireframe comes plain, or styled from the design files of a mounted project: the colors, type and radii found there, with the files it read named on the artifact. When nothing is found it says so and uses the generic theme.

Converting one into the other creates a separate variant and leaves the original alone.

### Where a wireframe starts

You can start a wireframe in the same two places as a report: after a session has run, and on a finished workflow. The wireframe role is now selectable.

### Fixed

- Fixed a security issue in the evidence a wireframe sends to the model provider.

## Goodboy v0.3.2

This release lets an agent hand back a report that Goodboy stores, renders and keeps.

### Reports written by an agent

A report agent now reads an evidence pack Goodboy builds rather than the repository itself: the session, its agents, the local diff, the branch commits and the checks that ran. It writes a session summary, or a local change report that covers what the working tree and the branch hold right now.

Both are named for what they read, and neither reads a pull request. The type once named for one was built from the local diff all along, and a report saved under the old name still opens.

### Report studio

The report opens with an outline that follows the document, a body you can edit, and its sources as chips that open the plan or the agent behind them. Every artifact in the session sits in a rail beside it.

You can copy it, save it as markdown, or send it to the print sheet for a PDF. Regenerate replays the evidence the agent was given. After a restart that evidence is gone, so the button is off and says why.

### Where a report starts

A report is offered after a session has run and on a finished workflow, with no prompt in the middle of one. The report role is now selectable.

### Fixed

- Fixed a security issue in the evidence a report sends to the model provider.

## Goodboy v0.3.1

This release lets you repair a plan that comes back unreadable, and moves every plan you have to a new store on first launch.

### Repairing an unreadable plan

When an agent ends a turn with something that looks like a plan and Goodboy can't read it, you now see that the output came back unreadable, with the offer to repair it in the same place. Before, the output was dropped and the only clue was the plan never appearing.

A plan is still the only thing an agent hands back that Goodboy stores and re-opens.

### Plans in a new store

On first launch of 0.3.1, every plan you have moves into a general store: the title, body, status, dates, the agent that wrote it and the workflow run it belongs to all come across.

The move runs once, behind the snapshot Goodboy saves before a migration that rewrites data. If it would leave any record pointing at something that no longer exists, it stops and your database stays as it was.

### Fixed

- Fixed replaying a turn that produced a plan storing a second copy of it.
## Goodboy v0.3.0

This release makes a role mean the same thing wherever you pick it, and lets a workflow step be a documentation step.

### One meaning per role

A role now means the same thing in a workflow step, a role picker and a plan. `writer` is the Docs role, `debugger` is the Investigator, `generic` is a custom agent, and a name that matches nothing falls back to a custom agent instead of running as a role you never asked for.

`docs` is a role in its own right, so a workflow step can be a documentation step rather than a coder asked to write prose.

### Fixed

- Fixed the Reviewer running the test suite itself instead of leaving it to the Tester.
- Fixed the Tester editing production code to make a failing test pass.
- Fixed the first turn running a different role than the one you picked.

## Goodboy v0.2.34

This release lets agents read every project in the workspace, and keeps an agent's plans and history when you delete it.

### Reading across the workspace

Every agent can now read every project listed in the workspace, whichever projects happen to be checked out. The directory an agent starts in decides where it runs, not which projects it may look at.

### Plans kept when an agent is deleted

You can now delete an agent and keep what it produced: its plans, the record of which plans ran, its review comments and the questions it raised. Its transcript and tool output are still destroyed, and deleting can't be undone.

### Agent name on plans

A plan now shows the agent that ran it wherever the plan is summarized, with the number of further runs beside it. The full history is one click away.

### Fixed

- Fixed workflow steps reporting a routing change when they ran on exactly the model they planned.
- Fixed a plan run more than once showing different agents as its most recent run.

## Goodboy v0.2.33

This release adds every Cursor model to the Cursor picker and moves the workflow actions next to the end of the conversation.

### Full Cursor model list

The Cursor picker now lists every model the Cursor CLI accepts, including Kimi K3, GLM 5.2, Grok 4.6, Gemini 3.8 Flash, Muse Spark 1.3, Sonnet 5 and the Terra and Luna variants of GPT-5.6. Each comes with the effort levels and the rate Cursor publishes for it, so the effort chips and the cost match the model.

Automatic routing uses them too. A cheap role on Cursor runs on GPT-5.6 Luna and a budget fallback lands on GPT-5.6 Terra, both Max Mode models, so on a legacy request-based Cursor plan automatic routing can now reach Max Mode.

Picking Kimi K3 or Muse Spark from Moonshot or OpenCode still runs them there, not through Cursor.

### Workflow actions in the chat

Check completion and Skip blocked step now sit between the last message and the composer, instead of at the top of the session. They appear only in the chat of the agent working the current step, including the agents clustered under it.

### Fixed

- Fixed Gemini turns failing to start and the effort you pick not reaching the model.

## Goodboy v0.2.32

This release makes agents mount the project they're about to write in and leave the ones they only read alone.

### Fixed

- Fixed read-only projects named in a goal or plan filling a session's automatic mount slots, so the project the agent had to write in waited for your approval.
- Fixed an agent losing its turn when it asked to write in a project, instead of picking the work back up inside that mount.
- Fixed a project named only in the goal text counting as approved.

## Goodboy v0.2.31

This release fixes picking a session while the sidebar is grouped by pull request, and adds Sentry to the `Link an issue` picker.

### Fixed

- Fixed the app failing when you picked a session while the sidebar was grouped by pull request, or not grouped at all.
- Fixed the `Link an issue` picker leaving out Sentry when Sentry was connected.
- Fixed the `Link an issue` empty state naming a fixed four trackers instead of the ones on offer.

## Goodboy v0.2.30

This release starts turns in the folder the session is already in, and lets a Claude turn reach the session's other repositories.

### Turns without a folder prompt

A turn in a session with more than one repository now starts in one of them and says which. You choose a different one when you want to, not before any work begins.

On Claude, a turn can now also work in the session's other repositories, which only Codex could do before. The control that asked for a write destination now says what it sets: the folder where commands and git run.

A project mounted as a plain folder rather than a repository stays outside that reach.

## Goodboy v0.2.29

This release lets a workflow that works across several repositories keep running instead of stopping to ask which one it writes in.

### Repository choice for workflow steps

Steps now pick a repository on their own: the mount you chose if you chose one, otherwise the first the session took. The pick lasts for that turn and never replaces a choice you made.

The workflow now says which mount its steps are writing in, and the same control lets you pin a different one for every turn after it. A retry that waits out a provider limit returns to the mount it started on.

## Goodboy v0.2.28

This release gives every workflow step a model picked for that step, shown on the step and yours to override.

### Model for each workflow step

Each step now gets its own provider and model, taken from the models you have connected that aren't cooling down or blocked. Your configured defaults apply when nobody chose.

The choice shows on the step with a short reason. Open it to see the models within reach, the efforts each supports and the published price, and pin a step to one model or hand it back. A pin you set wins over the plan, and each child of a fan-out picks its own model from its own work.

If the model a step was running on goes away, Goodboy replaces it with one in the same price tier.

### Fixed

- Fixed the Custom tab in the workflow builder needing the Planner to run before you could write steps by hand.
- Fixed re-planning throwing away hand-written steps before the new plan had worked.
- Fixed a refusal naming a model that never ran.
- Fixed a model pinned for a run being dropped without a word when its provider went cold.
- Fixed preset workflows and new sessions starting on models that were out of reach.
- Fixed a fan-out child losing the model pinned for the run.
- Fixed a plan with a single unfamiliar field being discarded whole and in silence.
- Fixed a model still inside budget being swapped out as soon as a spend warning appeared.

## Goodboy v0.2.27

This release lets a project hold several worktrees in one session, with every command, fix and push landing in the one you chose.

### Several worktrees on one project

You can now pick a destination by name among several worktrees on one project. Every row control acts on its own row: switching a branch, pushing, rebasing and opening a terminal stay where you pressed them. A fix runs in the worktree it was queued against, and a publication pushes from the worktree its preview was built on, or asks for a new preview if that worktree has moved.

When a session holds more than one and you haven't chosen, it says so and waits, and a turn won't start until you do. With exactly one, that one is the destination.

Existing sessions keep their selection. Fixes and previews saved before this release that can't be matched to one worktree stay readable and ask to be run again.

### Worktree status on rows

A worktree nobody has read now says unknown, with the reason, instead of "No changes". A merge, rebase, cherry-pick or bisect left half done is named on its row, and the main checkout no longer wears the same mark as a worktree.

### Review comment links

Every way into a review comment now carries the pull request and the project it came from, so opening one lands in the right place. A comment that is gone says so with a way to try again, and a thread GitHub has resolved no longer reappears as open work.

### Archive and delete confirmations

Archiving now happens on the first press and offers an undo, from every place that offers it. Deleting says what stays: the branch and its commits remain in the repository, and a worktree still holding uncommitted work is kept and listed in Settings.

Closing a pull request or marking it ready confirms first, and the merge confirmation names the branches and says the branch isn't deleted. You can reclaim the disk space of archived worktrees in Settings, Storage. The session timeline now records archive and restore, a change of destination, a dismissed question and the outcome of a publication.

### Merge availability

The merge control now says why a merge can't happen: merged, closed, still a draft, already queued with GitHub, or in conflict with the base branch, and it names the branch. A failing check or a requested review doesn't block it, and the confirmation states both.

Two windows, or a window and the companion app, can no longer start the same merge, close or ready at once.

### Merged check when removing a worktree

Removing a worktree now checks whether its branch is merged into the base that project uses, and says which base. When it can't tell, it says so and keeps the files.

### Model variant in the routing picker

The variant you choose, such as Fast or Thinking, now carries through retries, resets and workflow steps, and the picker shows the one that runs.

### Codex, Gemini and Cursor models

Automatic work on Codex now uses models a ChatGPT account can use. Sol, Terra and Luna are separate entries priced apart, which gives Codex a working cheap tier and mid tier.

Gemini adds 3.8 Flash and 3.7 Flash and moves its defaults there. 3.5 Flash is retired and a stored selection moves to its replacement. Cursor's models match the CLI again, and where no published rate exists, spend is marked approximate.

### Fixed

- Fixed detaching the worktree you were writing into leaving the session with a destination that no longer exists.
- Fixed a failed removal disappearing without its path, its cause and a way to try again.
- Fixed an agent spawned on a specific worktree not running its first turn there.
- Fixed deleting an agent releasing only one of the worktrees it held.
- Fixed a summary not running in the worktree its turn wrote to.
- Fixed past spend losing its prices when a model is retired.

## Goodboy v0.2.26

This release splits the resolve queue into five outcomes and makes pull request state read the same on every surface.

### Five resolve outcomes

The resolve queue now has five outcomes instead of one bucket: fix ready, reply ready, nothing to change, run failed and run stopped. Each has its next step in words and its own icon. A fix that exists only on your machine is labelled that way, and an approved change that hasn't gone out reads `Approved, not published`.

The queue counts what is in it and hides empty buckets, and a `retryable` filter narrows it to the states a retry can move. `Publish` now commits to one of three things before you press it: send the fix out, close the threads without one, or post replies. Closing without a fix asks you to confirm.

### Pull request state

Merged, closed and approved now read the same on every provider, the board and the sidebar. Approval and error no longer share a dot, and plan and agent status show a written label and a reason.

### Detaching a project

Detach now takes the project out of the session, and `Unmount branch` still covers the narrower case. A mount an agent or a terminal is still holding is refused instead of deleted.

A row left over from before can leave through `Remove from session`, and a directory still on disk shows up in workspace settings.

### Fixed

- Fixed three places advertising skills when the workspace had turned them off.
- Fixed the composer's placeholder naming a slash command it didn't accept.
- Fixed the command palette listing only four of seventeen lens destinations and their shortcuts.
- Fixed `Fix all` promising more than it did by renaming it `Start resolve run`.

## Goodboy v0.2.25

This release shows where a session is about to write and updates the Gemini and OpenCode model lists to match what resolves.

### Session destination control

The chat now shows where the session is about to write. Open the control to see every project and worktree with its branch and path, and pick one for the session's next turns once you confirm it.

While a turn runs, the header keeps showing the destination that turn started with, and names a newly picked one beside it only when the two differ. With nothing mounted, it names the session's scratch folder.

### Gemini and OpenCode model lists

Gemini adds `gemini-3.6-flash`, verified against its CLI, with its own cost and routing weight.

OpenCode's free tier moved: `minimax-m2.5-free`, `nemotron-3-super-free` and `ring-2.6-1t-free` are gone from the picker, and the six free models that still resolve have their real context windows. A session still pointed at a retired model falls back to a working one.

### Fixed

- Fixed a detached project coming back attached after a reload when its worktree stayed on disk.
- Fixed restoring an archived task leaving it empty with no sign that part of the restore hadn't loaded.
- Fixed the delete-session icon button drawing a colored border at rest.
- Fixed opening a session in your editor failing without a toast or explanation.
- Fixed a failed session rename showing the new title until the next restart.
- Fixed the composer offering a skills slash command when the skills feature was turned off.
- Fixed the permission picker showing Bypass when the session was declining every action that needed approval.
- Fixed editing a budget rule leaving a moment with no rule in force and losing its history.
- Fixed a failed merge, close, reopen or mark-ready on a pull request showing nothing but a button that stopped spinning.
- Fixed clicking create agent twice in a row spawning two agents.
- Fixed the empty projects state naming where to add a project instead of taking you there.
- Fixed the command palette listing a Recents group that never held anything.

## Goodboy v0.2.24

This release gives a session with several mounts of one project a single rebase row that rebases the branch you picked.

### One rebase row

A session with several mounts of one project now shows one rebase row instead of one per mount. With a single branch behind, it rebases directly. With several, a popover lists project, branch and distance, and each entry rebases its own mount.

Mounts recorded before this release still get their row and still rebase.

### Quiet completed mounts

A mount whose pull request is merged or closed no longer shows how far behind its branch is, offers a rebase or gets polled for distance. The branch, the diff, the request link and the detach controls all stay.

### Remove the worktree of a completed mount

A completed row now has `Remove worktree`, scoped to that one mount. The branch and its commits stay in the repository, the row stays in the session, and the `Mount` control on a detached row brings the checkout back.

Goodboy doesn't remove it by itself when a pull request merges.

### Removal warning counts

The removal confirmation now also counts ignored paths that aren't obviously reproducible, such as a local env file or a development database, and names them.

### Fixed

- Fixed Create agent and Add workflow looking like flat grey text in a session's activity header.
- Fixed rebasing one branch of a stack silencing the rebase suggestions of its siblings.

## Goodboy v0.2.23

This release keeps the workspace name in one place and lets agents mount a project without asking for every one.

### Workspace name in the top bar

The workspace name now stays at the top bar's left on the board, inside a session and under a studio, and the Goodboy mark moves to the center. The sidebar header reads Sessions, and the collapsed rail no longer has a second workspace switcher.

At the smallest window the mark slides a little off center instead of overlapping a long workspace name.

### Agent mounts without asking

An agent can now mount a project the goal didn't name without asking each time. A session holding no more than one project gains one unnamed project on its own, and approval is still required past two unnamed projects.

The deferral says which limit it hit and no longer shows as a red error card. When it belongs to the conversation you're reading, its suggestion appears there with one action.

### Mount project control

The projects block now has a labelled Mount project control, present whether or not anything is mounted. An empty block is one quiet row with a sentence, and the picker tells a workspace with no projects from one where everything is already mounted.

### Detach with a cost check

Detaching now measures the mount first: uncommitted files, unpushed commits and whether the branch has an upstream. A clean published worktree is removed after a short confirmation.

Anything else asks first, naming the branch, the path and the exact counts, and saying that the branch and its commits stay in the repository while uncommitted file content does not. Detach and keep files is one click away, and with several mounts the confirmation covers all of them.

### Branch mount on the wrong branch

A mount found on a different branch than the one recorded now checks whether that branch is held elsewhere, turns off the control that can't work and says why, and always leaves one control that resolves the note. Checking again no longer clears the note when the mount couldn't be read.

### Reliable project mounts

Adopting a branch already checked out elsewhere now works, a session can't get stuck in mount recovery, and detaching a project removes the directory of every one of its mounts, not only the first.

### Board and session detail rows

The board's cards now carry the work, and the filters moved out of the way. The session detail has one row style: one visible action per row plus the chevron, terminal state behind a count, and completed mounts under the project header. Show completed and hide completed replace a toggle that never said which way it went.

### Refuse a review comment

You can now refuse a reviewer comment with a reply that is posted while the thread stays open. Resolve is now a board: the queue reads top to bottom with a fixed status column, shared runs are grouped once, and the commit that carries the fix is shown.

The entry point between the workflow and agent controls is gone. Review is the only way in.

## Goodboy v0.2.22

This release turns review comments into one queue you work through, and fixes mounting a branch.

### Review comment queue

Every comment waiting on you now sits in one list, oldest first, each row leading with the reviewer's own words and the agent's proposal underneath. Nothing leaves without your approval: a publication refuses any commit no acceptance covers, and a deferred item never counts as resolved.

Before you accept, you see every comment the proposal answers, quoted with its file and line, and a short change renders each hunk whole. Green means two runs really happened, one on your current code and one on the proposal. A short change with green checks can be accepted from the row, and `Accept all` appears only when every listed item qualifies.

Publishing is three lines in the dock that expand in place: the commits going out, the replies being posted and the notes marked done, with one button. Publishing no longer closes threads on GitHub. Resolution is kept on your machine, and the thread stays open for the reviewer to close.

### Mount forking

Creating a mount no longer fails, and an agent that asks for a mount no longer wakes up in the directory it left and asks again. A fork that comes back holding the mount it started from, or a branch nobody asked for, is refused.

A chain of continuation turns now stops and says why in the turn instead of going quiet.

## Goodboy v0.2.21

This release lets a session hold several branches of the same project at once, each with its own worktree, branch and pull request.

### Several branches and pull requests per project

A project can now own as many mounts as the work needs. Each mount is a row under its project in the overview, with its own branch, request state and actions, and each one mounts and unmounts on its own. Two branches of the same repository show two different pull requests, and a merge on one doesn't stop the other from being followed.

Your agent still does the splitting. It now says whether a new branch moves the mount or starts a second line of work, through commands that fork, switch, attach, unmount and inspect a mount by name. A session with several mounts that doesn't name one gets a refusal listing the candidates.

Pull requests from one split can be declared as a series, so a part carries `Part of` its ticket rather than a closing reference. Deleting a session now removes its worktree, unless a running agent, a bound terminal or a busy branch needs it, and keeps its mounts, requests and spend in Impact. A worktree abandoned by a deleted session can now be found and cleaned up.

## Goodboy v0.2.20

This release makes Review one surface, with a single publisher that shows you the exact replies and commits before it posts anything.

### One publisher for review conversations

Everything you send back to GitHub now goes out through one publisher. It shows a preview of the exact replies and commits first, pushes first, and confirms the remote moved before it posts a reply. If a required push fails, nothing is closed and nothing is sent.

A publication survives a restart, retrying never posts the same reply twice, and two sessions on the same pull request take turns.

### Review conversation list

The conversation list now stays on screen from Fix through Publish, with a detail pane beside it and a publication dock at the foot that shows what is being sent. Conversations are grouped by what they need from you.

The combined fix attempt now starts one agent per file rather than one per comment. An agent that stops to ask you a question no longer drags its siblings down, and answering resumes only the threads still waiting.

### One destination for a pull request

Details, activity, checks, writing a review and creating a pull request are now modes of the Review surface, and every entry point lands there. Local notes moved into PR activity, and drafting a pull request for a session that has none happens inline.

Repositories on GitLab, Bitbucket and unrecognized remotes still open on their own code host.

### Pending resolutions storage

The old pending resolutions storage is gone. Impact metrics now count from the durable conversation records, and every existing row comes through the upgrade intact.

## Goodboy v0.2.19

This release adds importing a workflow from another workspace and makes tasks left on auto follow the workspace default provider.

### Workflow import from another workspace

You can now import a custom workflow from another workspace. In the workflows rail, pick a project from another workspace, pick one of its custom workflows and import.

The copy lands in the current workspace with every step field kept, including role, prompt, expected output, provider, model, effort and verbosity, and is selected once the list refreshes. Library presets aren't listed, since they already exist everywhere.

### Auto tasks and the default provider

Tasks left on auto now resolve against the workspace default provider first, with the session provider only as a fallback. That covers session and workflow summaries, handoff, goal reprocessing, naming, PR and MR drafts, rebase and the Planner picker.

Workflow Studio generation no longer uses the first connected provider on a fixed cheap model, configured effort reaches the agent it was set for, and an exact model such as `gpt-5.6-terra` no longer collapses to the first variant of its family.

### Overview timeline rail

The overview timeline now draws its rail as one neutral spine through NOW, day rules and every row, with one column per depth and a single elbow where a parent branches into a child. An open run keeps a dashed line up to NOW, and a closed one stops at its top marker.

### Creating a pull request with an agent

Handing pull request creation to an agent now moves you to the session overview with the agent started toast. The project mount row, the PR lens empty state, the action bar and the create panel stay closed while that agent is pending or running, so a second agent can't open a duplicate PR.

## Goodboy v0.2.18

This release adds a Tools scope in Settings for connecting Linear, Jira, GitLab, Bitbucket, Sentry, Slack and GitHub.

### Tools scope in Settings

Settings now has a Tools scope next to Providers and models, listing tools with their connection status. A detail pane holds the setup form, or the connected identity with a disconnect control.

The footer, onboarding, the convert flow and the inbox summary now send an unconnected tool there and a connected one to the inbox.

### One resolve turn at a time

Resolve turns now ask for a lease on the session worktree first, so only one writer runs at a time and waiting turns run in order. A turn whose window closed before it started no longer blocks the worktree, and a resolve attempt left marked running is closed once its process exits.

### Dirty worktree block

The block that keeps resolve turns off a worktree with uncommitted changes now survives a reload and holds until the tree is clean. A database error while checking the Resolver is now reported as an error rather than a missing agent.

### Grouped mounts and detaches

Consecutive mount and detach events now fold into a single timeline row listing what was mounted and what was detached.

### Provider pool override

The workspace provider pool you choose now survives a reload and is no longer overwritten by the next unrelated settings save.

### Goodboy signature in italics

The Goodboy signature on outbound comments now renders in italics for GitHub, GitLab, Bitbucket, Jira, Linear and Slack.
## Goodboy v0.2.17

This release renders images agents write in place and adds a signature you can turn off to the comments Goodboy posts.

### Images rendered in place

You can now see an image an agent writes into the worktree instead of a bare file path. It renders in a markdown message and in the tool call that produced it.

### Goodboy signature on comments

Every comment Goodboy posts to GitHub, GitLab, Bitbucket, Jira, Linear or Slack now ends with a line saying Goodboy wrote it. It's on by default, and a workspace setting turns it off.

A review summary carries the signature once, not on every inline comment.

### Summarizer provider switching

When a summarizer hits its provider's usage limit, it now switches to an aligned model on another connected provider and tells you once. The exhausted provider is set aside until it's available again.

### GPT-6 Astra in the codex catalog

OpenAI's GPT-6 Astra is now available for agents from the codex model catalog, with its price and its place in the automatic routing order.

### Inbox selection

The inbox no longer selects the first item when you open it, so its empty summary state is reachable. The item header has a close control that takes you back to nothing selected.

### Resolver outcomes after a restart

What a Resolver decided, committed or drafted on a pull request review comment now survives a restart. Nothing else changes for you.

## Goodboy v0.2.16

This release merges Budget into Impact studio and retires the Sentry lens into the Inbox.

### Website landing page

The Goodboy website, not the app, has a new landing page built around what Goodboy does for you rather than how it's built. It also answers a review right on the scrolling provider belt, and its structured data matches.

### Faster commands

Commands that used to run on the app's main thread now run in the background, so the window stays responsive. Saving, deleting and rescanning skills no longer holds up everything else while they touch the disk.

### Sentry in the Inbox

Sentry issues now open in the Inbox with the record focused, the way every other integration works. Sentry records gain a session scope chip and an unlink action. The Sentry lens and the `cmd+alt+3` shortcut are gone.

### Budget in Impact studio

Budget now lives in Impact studio as one rail beside the four impact sections, with spend by provider and by session behind a single window picker. A spend section sits under Overview, and Budget leaves settings and the more popover. Old links keep working.

## Goodboy v0.2.15

This release shows the session you're in on every page and renders markdown in session titles.

### Rebase suggestion after it runs

The rebase suggestion now disappears the moment the agent starts, instead of sitting above NOW as "Rebasing". It comes back only if the base branch moves further ahead or the rebase fails.

### Session label above every page

Every lens and detail page now shows a small line above its title naming the session, so you always know which one you're in. Click it to return to the overview.

### Markdown in session titles

Session titles now render inline code, bold and italic on the overview header, board cards, sidebar rows and breadcrumbs, the way you typed them.

### Workflow steps on the timeline

Workflow steps now sit on the same rail as the activity timeline, with a marker per step status and dashed segments leading to steps that haven't started.

### Manifest rail in Scripts

Scripts now show a side rail listing every package manifest with its script count, so you can jump between the root and any workspace package.

### Inbox Enter and Clear filters

Enter on the selected inbox row now opens it in the launch dock, and Cmd/Ctrl+Enter there still starts the session. Clear filters now sits in the rail whenever a search, kind or provider filter is active.

### Mount and resolve actions on board cards

Board cards now offer the same actions as the activity suggestions, with the same icons: mounting a pending project and resolving open review comments, next to the existing run and question actions.

### Mounts need your approval

Every path that mounts a project is now write-only. A project a bridge command or a workflow step would have mounted becomes a proposal you approve instead.

### Faster boot and streaming

Reading a project's git status now takes fewer git processes. Settings, the guide, workflows, the inbox, the diff viewer and more studios load only when you first open them, and the terminal loads once one mounts, which trims the app's start-up size.

A long streaming transcript now updates incrementally instead of rebuilding on every tick.

### Consistent icon sizes

Icon sizes across the rest of the app now come from the same three size tokens as everywhere else, so no icon is left with a one-off size.

## Goodboy v0.2.14

This release moves suggestions into the activity timeline, rebuilds the inbox and the scripts pane, and puts settings on one surface.

### Suggestions above NOW

Suggestions now sit in the activity timeline above the NOW mark as compact rows with their action, on a dashed rail, and the activity filter can hide them. The overview block is gone.

Agents now read a project without mounting it and mount one only to write. A mount the goal doesn't name becomes a suggestion you approve or dismiss.

### One icon language

Projects, mounts, worktrees, run states and the common actions (archive, delete, rename, restore, open outside) now share one icon each across the app. Session stages and suggestions use the same icons everywhere, and the footer integration strip is muted for providers that aren't connected.

### Faster session switching

Opening a session no longer freezes the window. The overview reads git status once per mount, and the timeline and mount rows show skeletons while the first data loads.

### Inbox as a triage list

The inbox is now a wider triage list with search, kind tabs and provider chips that show their counts. Records group by age with the urgent ones first, rows take two lines, the first record is selected on open, and arrow keys move through them.

A compact summary replaces the empty placeholder, and a provider deep link with no records no longer hides the inbox behind an invisible filter.

### Scripts pane by project

Pick a project in a rail to see only its scripts: your own first, then that mount's manifest scripts, with the root package open and workspace packages collapsed. Inside a package, scripts group by what they do, with an icon and a color each. Search counts matches on other projects too.

### Settings on one surface

App, workspace, providers and models, and budget settings now share one Settings studio with a scope rail. The footer buttons, the command palette, Cmd/Ctrl+, and every deep link land on the right scope and scroll to their section.

### One workflow draft engine

The Workflow Studio, the in-session builder and the step library form now edit the same draft with the same validation. Resetting a step's model to auto clamps the effort to the model that actually runs, and a workflow without steps can't be saved.

### Suggestions heading in the overview

The session overview no longer shows a Suggestions heading when the only suggestions belong to other surfaces.

### Newest version in the model picker

Switching the model group in the picker (Opus, Sonnet, Fable) now selects the newest version of that group, so Opus means Opus 5 unless you pick an older one.

## Goodboy v0.2.13

This release makes the Inbox the only door to your integrations and adds Claude Fable 5.1.

### Integrations in the Inbox

Tracker chips, the board's merge request click, the footer icons and the onboarding links now open the Inbox, preselected on the right provider, kind or record. Old links keep working.

The separate studios for GitHub issues, GitLab, Linear, Sentry, Jira, Slack and Bitbucket are gone. Session-scoped surfaces, such as a session's PR panel and the review hub, are unchanged.

### One detail view for every record

The eight provider detail panels now share one header and one launch dock, so starting a session from an issue, a merge request, a thread or an error looks and behaves the same everywhere. GitLab merge requests gain the launch dock.

### Claude Fable 5.1

Fable 5.1 is now in the Anthropic catalog with its own pricing, and sits above Fable 5 for the thinking roles. Code roles keep their Opus defaults. It needs Claude Code 2.1.251 or newer on your machine.

## Goodboy v0.2.12

This release adds one Inbox that reads work from every connected provider and keeps the app responsive when you open a session.

### Responsive session overview

Opening a session whose overview suggests a rebase no longer locks the app, and the overview stays responsive.

### Inbox for every integration

You can now read work items from every connected provider in one Inbox, reachable from the footer: GitHub, GitLab, Linear, Jira, Sentry, Slack and Bitbucket. The rail has search, provider chips and a kind filter with counts over newest-first rows, and you launch a session from a record just as in the studios.

The per-provider studios stay as they are for now.

## Goodboy v0.2.11

This release adds a Scripts page with a hierarchy and makes the review board the one home for resolve work.

### Scripts page hierarchy

The Scripts page now has a scrollable row of project tabs with counts. User scripts group per project under collapsible headers, manifest packages collapse with the root package open, and each header shows its package manager and script count.

Search filters both sections and expands what matches. Running scripts pulse, and the top bar counter now includes scripts running in archived sessions.

### Resolve in the review board

The review lens is now the one home for resolve work, with Review, Threads and Resolvers tabs covering drafts and diff, thread triage, Resolver lanes and the batch push of queued resolutions.

The GitHub Studio Resolve tab and the resolve lens are gone, and old links land on the review lens. The board's draft-comments chip now opens it, and amend and squash live in the diff lens.

### Questions on the timeline

Open questions now stay on the session timeline after you answer them. They show in the asking agent's lane, colored like the rest of its chain, with their answered or dismissed state, and consecutive rows merge the way context changes do.

### One engine for next steps

Overview next steps, the composer's plan-ready card and the sidebar nudge now come from one suggestion engine with one ranking: questions to answer first, then a workflow step ready to start, a plan ready to run, review threads worth resolving, and branches behind main worth rebasing. They look and behave the same everywhere.

### Summarizer without tools

The session summarizer no longer explores the repository at your expense. Its built-in tools are now disabled, matching the Planner, so it only summarizes the turn.

## Goodboy v0.2.10

This release rebuilds the notifications inbox around groups and removes the notifications that state the obvious.

### Grouped notifications inbox

The Notifications Studio now groups repeated failures into one row with a count, the newest entry up front and older ones a click away. Each row shows its severity, unread state and context.

A severity filter and an unread-only toggle sit next to the bulk actions, and clearing a filter that hides everything is one click.

### Fewer notifications

We removed a dozen notifications that stated the obvious, such as session created, branch changed, title generated and summary saved, so what remains is actionable. Unrelated errors of the same severity no longer merge into one entry.

The boundary-drift warning now has an Open agent button that takes you straight to that agent's chat.

### Autorun waits for the summarizer

A static workflow whose step finishes while the session summarizer is still running now advances on its own once the summarizer is done. Autorun waits for the summarizer, goes ahead anyway if it hangs, and doesn't hold your turn while it waits.

### Implementer spawn from the brief

Spawning an Implementer from a Planner's brief now fans out across the plan's clusters, the same as spawning from the plan card.

## Goodboy v0.2.9

This release lists your project's own scripts automatically and keeps the app responsive during deletes and fast-forwards.

### Scripts found automatically

The Scripts surface now lists every script your project already defines: the root package manifest, every workspace package in a monorepo (pnpm or npm workspaces) and the Composer manifest, grouped per package with the package manager detected from the lockfile.

Nothing is imported or duplicated. The list is scanned fresh when you open the lens, and discovered scripts run, stop and survive a reload like the ones you write by hand.

### Responsive deletes and fast-forwards

Deleting a session or worktree and fast-forwarding a project no longer lock the window. The work now runs in the background and the app stays responsive.

### Session breadcrumb

The session breadcrumb now shows section icons, the live status of the selected agent and the pending count on the resolve crumb, and the current step is easier to read. Scripts and terminal no longer share near-identical icons.

### Aligned detail pages

Agent, Resolver, pull request and integration detail pages now lead with their title at the same size and position as the overview, with the chips below.

### Split work labels

An agent that fans its work out now names the group after its children instead of calling them all "Scouts". The parent says it delegated and how many children are still running.

## Goodboy v0.2.8

This release turns base branches into a searchable picker, stops suggested next steps from spawning twice and keeps one commit per resolved thread.

### Searchable base branch

The base branch fields in the overview project row, the git pill and settings are now a searchable select that loads the repository's local and remote branches when you open it. You can still type a branch that isn't listed, and one action returns to the default.

### Suggested next step card

The suggested next step in the transcript is now a card that follows its agent: it shows live status while the agent runs, says so when it ends, and can't spawn a second one. The agent links back to the message that suggested it.

### Resolver amends commits

Asking the Resolver for further changes on a thread it already resolved now amends its own unpushed commit, keeping one commit per thread, and the queued resolution follows the new commit. Once a commit is on a remote, the Resolver makes normal commits and never rewrites shared history.

## Goodboy v0.2.7

This release routes agents around a provider that hits its usage limit and keeps scripts and terminals attached after a refresh.

### Provider usage limits

When a provider announces its usage limit mid-run, the turn now fails properly, reroutes to another connected provider and sets the limited one aside until the reset time it declares. If no alternative exists, one notification names the reset time and the run retries itself then.

### Scripts and terminals after a refresh

Reloading the app now re-attaches to running scripts and terminals, so the running indicator returns and stop works on recovered runs. Each project row's terminal and scripts icons also show a small activity dot while something is running there.

### Chained workflows

An after-run workflow now starts as soon as its predecessor finishes, and loading a workspace restarts chains left stalled by earlier versions.

### Resolver judgment on threads

The fix and analyze preset modes are gone. One hint field remains, and the Resolver decides per thread whether to implement the change or leave a justified wontfix. The Resolver also has its own row in the Provider Studio role models, so you can set its default model.

### Replies in your language

Replies now follow the language of the latest message you wrote in the session, not the goal's language, so writing Italian in an English-goal session gets an Italian answer. Automatic steps still use the goal's language.

### Errors in the bell

System failures such as audit retries and context near the limit now show in the notification bell as grouped, saved entries.

### Fixed

- Fixed deleting a session keeping its transcripts and turn events.
- Fixed deleting or archiving a session leaving its cached data behind.
- Fixed sessions left running after a crash staying that way until you switched workspace.
- Fixed the needs-you popover missing its per-reason icon and tone.
- Fixed the draft-comments chip on a board card not opening the review board.
- Fixed Review locally landing outside the review board.
- Fixed the first workflow lane always being violet and adjacent lanes looking alike.
- Fixed a run stalling when a turn finished while the next step was being chosen.
- Fixed the board not showing a session as running while the next step was being chosen.
- Fixed a plan produced by an agent chain floating on the spine instead of joining the chain's colored lane.
- Fixed Claude turns seeing your personal claude.ai connectors.
- Fixed Codex agents being unable to reach the network or the in-app bridge from their sandbox.
- Fixed the worktree menu missing from each project row.

## Goodboy v0.2.6

This release lets Codex agents commit and mount again, makes pausing autorun let the step finish and groups repeated notifications.

### Codex commits and mounts

Codex agents in session worktrees can now commit, and a project they request mid-run is ready inside the same run. A failed turn no longer loses the mounts it asked for.

### Pausing autorun

Turning autorun off now pauses safely: the running step finishes and no new one starts. The immediate kill is a separate Stop now action with its own confirmation.

### One notification per story

Cluster handoffs now produce a real summary instead of raw output behind a permanent warning. The notification panel folds repeats into one group with a count, inline expansion and per-group retry and dismiss, and the bell badge counts stories, not repeats.

### Fixed

- Fixed a project row with changes and no pull request missing Create PR, or Create MR on GitLab remotes.
- Fixed the chain icon on trace chips overlapping the label.

## Goodboy v0.2.5

This release names branches after the work, opens scripts on the project you're in and gives every workflow its own color.

### Branches named after the work

The branch prefix setting now applies everywhere a branch is cut, resolving project, workspace and global scopes in that order. The name derives when the project mounts, from the linked task identifier plus the goal. Sessions without a task use their goal, and untitled ones use a short session id.

### Scripts open where you are

Opening scripts from a project row now lands on that project's scripts, with All one click away. The overview header has a scripts shortcut again for the workspace-wide view. Projects and scripts sort alphabetically, and group headers show a count.

### Workflow lane colors

Every workflow lane now takes its own color, in creation order starting from violet, so two workflows in one session no longer share a color in the activity trace. The slot that looked like the app accent is gone.

## Goodboy v0.2.4

This release shares one git pill across three or more projects and makes detaching and base branches clearer.

### One git pill for many projects

With three or more repository projects, the board header now shows a single pill: a summed badge for everything that needs action, a warning when any checkout does, and a popover listing every project by urgency. Two projects or fewer keep their own pills.

One click opens a project's detail: counts, base branch, fast-forward, open in editor. When fast-forward is blocked, the reason shows right under the button.

### Detaching and base branch editing

Detaching a project now confirms inline: a clean worktree is removed, while uncommitted changes stay on disk with the path shown and a toast to find them later. You can edit the base branch on the "Compared with" row of the sync popover. The rebase toast can open its agent as soon as it starts.

Both surfaces also get a shared gutter, clearer section separation and denser project rows.

## Goodboy v0.2.3

This release replaces the board's git banner with a pill per project and lets each project choose its own base branch.

### Git pill per project

The full-width main checkout band above the board is gone. Each repository project now shows a compact branch pill next to the board controls, with a count badge for commits to pull, uncommitted changes or conflicts.

The detail, the fast-forward action, open in editor and the first-time git setup guide all live in the pill, so workspaces with several projects see the state of each checkout.

### Base branch per project

Each project now has its own base branch, used for new session branches, diffs, rebases, sync state and new pull requests. Edit it from the git pill on the board or from the workspace settings. Leave it empty and Goodboy follows the repository's default branch.

### Fixed

- Fixed a burst of decision changes filling the activity trace with one row each.
- Fixed the session cost floating in the breadcrumb instead of sitting next to the context gauge.
- Fixed stray dividers under the breadcrumb, the Board button and the sidebar stage labels.
- Fixed filter buttons using different icons.

## Goodboy v0.2.2

This release gives every mounted project its own row in the overview and lets a session start from an issue without picking a project.

### Project rows in the overview

Every mounted project now gets its own row in the overview: the branch, the diff so far, its pull request, and terminal and scripts buttons that open in that project. Rebase and push live in one sync control on the row, with a badge when the branch is behind main and the full ahead/behind detail one click away. Mounting another project is one action at the top of the page.

The Plan and Pull requests lists are gone from the overview: plans keep their own view, and pull requests live on the project rows and in the activity trace. A Suggestions section appears only when there is something worth doing: review comments waiting for a Resolver, or a branch behind main ready to rebase.

### Sessions from issues without a project

Launching a session from a Linear or GitHub issue, or from Sentry, GitLab, Jira, Slack or Bitbucket, no longer asks which project to use. The session starts empty and the agent mounts the projects the goal needs. Reviewing a pull request still opens on its repository.

### Sessions by project

Each session in the sidebar shows its mounted project, or a count with the names on hover when there are several. A shared filter in the sidebar and on the board narrows both to the projects you pick, with a bucket for sessions that haven't mounted anything.

### Fixed

- Fixed an agent created between two workflow steps jumping below the workflow in the activity trace.
- Fixed Merged not showing purple with the merge icon in the activity trace.
- Fixed Approved using a different check icon from the rest of the app.
- Fixed agent labels not sitting centered in their chip.
- Fixed the chain link not sitting at the left edge of the chip when an agent is part of a chain.

## Goodboy v0.2.1

This release makes scripts, integration keys and plans follow the project they belong to.

### Scripts per project

A script now names its project and runs in that project's worktree for the session you're in, so a session that mounts several repositories runs each script where it was written to run. If the project isn't mounted in the session, the run is refused with the reason on the button.

With more than one project, the list groups by project, chips filter it to one, and the editor picks the project for a new script. With a single project the panel looks as it did.

### Integration keys per project

A session working in a project with its own Linear, Sentry, GitLab, Jira or Bitbucket connection now uses that connection, and falls back to the workspace one otherwise. GitHub follows the same order.

A connection whose key has gone missing from the keychain now says so in settings instead of showing as connected.

### Review work in the overview

The session overview now has a Resolve section showing the unresolved review comments on the session's pull request, the open Resolvers, or the resolutions waiting to be pushed, whichever applies. Click it to open resolve. With nothing waiting, the section isn't shown.

### Group workspaces removed

Settings no longer offers to merge whole workspaces into each other. Adding a project whose folder lives in another workspace still offers to move it across.

### Fixed

- Fixed scripts failing to start after the upgrade to v0.2.0.
- Fixed exporting and importing your configuration failing.
- Fixed an exported file leaving out the projects of each workspace.
- Fixed the mobile companion failing to build its snapshot.
- Fixed the branch name on the overview not updating after an agent renamed the branch.
- Fixed a plan whose workflow run was discarded still showing in the overview as the session's plan.

## Goodboy v0.2.0

This release turns the workspace into a container of projects, and sessions start empty and grow into the projects they touch.

### Workspaces with projects

What used to be a workspace, one repository, is now a project. A workspace is the container above it: name it after the company or the context, and link the projects that belong there (for example payments-api, ledger-core and notify-relay).

A single repository still works as a workspace with one project. Old composite workspaces dissolve into this model, with existing data migrated in place and the active composite becoming a workspace with its members as projects.

### Empty sessions

Creating a session now asks for nothing: it opens untitled, and the title writes itself from your first message unless you set one by hand. When work needs to write into a project, a worktree and a branch appear and the session records why in its activity timeline.

Agents can request a project with a reason, and you can add one with the "+ project" chip. Pull requests are tracked per project, and the session page shows the whole story in one document. The lens sidebar is gone; the left panel is your sessions.

### Empty session start

An empty session now offers two ways in, create an agent or add a workflow, with the open issues from your connected trackers under them, minus those another session already picked up. Choosing one links it, writes the goal if the session has none and titles the session after it. With no open issues, the line says so and shows the icons that open each studio.

Answered questions now appear in the activity feed as their own category, so you can filter them, and the terminal and scripts are one click from the session header, next to the folder and the archive.

### Integrations per workspace

Linear, Sentry, Slack, Jira, Bitbucket, GitLab and GitHub now connect at the workspace, so every project inside shares the connection, and a project can carry its own config where that matters. GitHub tokens join the same credential system as the others, with the gh CLI still available as a fallback. Secrets stay in the OS keychain.

### Workspace profile

Each workspace keeps a profile: a short bio in your own words, asked once during onboarding and editable in Settings. Agents read it and adapt: a non-developer gets outcomes instead of raw diffs, and a platform engineer gets cross-project reasoning. The profile is also saved as a file in your Goodboy folder for your reference, never with secrets in it.

### Database migration and snapshot

First boot on 0.2.0 migrates the database to the new shape, and 0.1.x cannot
read it afterwards. Before migrating, Goodboy saves a snapshot of the database
next to the original; restoring that file is the way back if anything goes
wrong. The sessions you already had come across with their history, each one
attached to the project it worked in. The migration also clears years of accumulated dead weight: unused
columns, an unreachable parallel-groups feature, mixed timestamp formats, and
missing foreign keys.

This release also makes Slack connect as you, stops the activity feed rewriting what it shows and opens popovers at full height again.

### Slack connects as you

The Slack connection now takes your own user token instead of a bot token. It reads the public channels you have joined, with no invitations to hand out, and replies and reactions go out under your name. The five permissions it asks for are unchanged.

Goodboy now carries a ready app into Slack's creation flow: one button, then install and paste. If you already made an app for Goodboy, a second path adds the permissions to it. A connection you made with a bot token keeps working until you replace it.

### Popovers at full height

Popovers anchored to a small control now open at their full height, instead of as a sliver a few pixels tall with the contents cut off. This covers the branch chip, the reviewer picker, the pull request switcher, the Jira transition and assignee menus and the run spend limit.

They take the room available between the control and the edge of what encloses them, scroll inside themselves when the content is taller, and flip above the control when there is more room there. The Activity filter also lists its seven categories one per row again.

### Chain marking in the activity feed

Agents in a chain keep their role and name in the activity feed. Every agent in a chain, the one that started it and the ones it spawned, now carries a small chain link on its role chip, and the colored lane still draws the tree.

### Discarded workflow runs

A discarded workflow run now reads as over: its lane, the lanes of everything under it and its chip recede together while keeping the run's own color. Cards and rows elsewhere share one value for this.

### Sidebar integrations

The session sidebar now lists only the integrations this session can reach. A provider you never connected isn't shown, and the footer still offers the full set when you want to add one. A provider that went away but still holds a linked issue or an open pull request keeps its row.

### Restored runs in the feed

The activity feed now records when a discarded workflow is restored, filed under the same filter as the discard, so a restored run stops being reported as discarded.

### Report screenshots on the issue

Screenshots in a report now attach to the issue Goodboy files and show in its body, the same place they land when you drag them into a comment. Goodboy no longer offers to create a public repository on your GitHub account to host them.

If the upload fails, the report is still filed and the images stay staged on disk, with one click to open the issue and the folder side by side.
## Goodboy v0.1.84

This release adds a full trace of everything a session did to the activity feed, and lets every agent reach your connected integrations.

### Session trace in the activity feed

You can now read everything a session did in the activity feed. It opens with the worktree and its copyable path, and every branch created or switched, issue linked or unlinked, pull request created, approved, merged or closed, workflow discarded or deleted, and decision change gets its own row.

A filter on the Activity header picks which categories show, and Goodboy remembers it across sessions. The count of hidden categories sits next to the icon, and Decisions start hidden.

An agent that spawned others reads as a chain, in a colored lane labeled with the path of names.

### Integrations for every agent

Any agent Goodboy runs (Claude, Codex, Cursor, Gemini, opencode) can now read and act on Linear, Sentry, GitLab, Jira, Bitbucket and Slack through a `query` command, on macOS and Linux. Before, only Claude could reach Linear.

Your credentials never leave Goodboy: the agent names a provider and an action, and the app runs it with the key it already holds.

### Suggestions that start agents

You can now follow an agent you started from a suggestion. The suggestion turns into a live status row with the agent's kind, name and current state, and a **Go to chat** button. Suggestions still on offer carry the colored chip of the role they would start.

### Several tasks in a new session

You can now link several tasks when you start a session. The picker stays open, each task gets its own chip with a remove control, and switching the provider tab keeps your picks. From two tasks on, an action next to the goal field drafts one goal covering all of them, still yours to edit.

### Report screenshots in GitHub issues

Screenshots from Report an issue now land inside the GitHub issue. On first send Goodboy asks before creating a small public assets repository on your account, then uploads the images there and embeds them in the body. If you decline or an upload fails, the issue is filed as before, with the drag reminder.

### In-place rename and Up next

You can now rename an agent from its detail header, by double click or the pencil on hover. The session overview also shows an Up next band above the feed with the next step of a run waiting between steps.

### Fixed

- Fixed spend and budget lines and actions appearing on the card of the agent driving a run.
- Fixed `pnpm tauri dev` failing on startup.

## Goodboy v0.1.83

This release turns the Overview into a live activity feed, makes Context two surfaces you edit in place, and offers an integration key to every project.

### Overview activity feed

The Overview is now one chronological feed of everything that happened in a session, newest first, with the request, the pull request and the running cost above it. Each run has its own colored lane beside the spine, so a workflow and its steps read as one thread.

Plans, decisions and open questions appear where they were produced, and each row opens the surface it belongs to.

### Editable Context

Context is now one lens holding Session summary and Decisions, and the goal moved up into the Overview. You can edit the block you clicked rather than the whole document, and Decisions read as rows.

### Shared integration keys

Connect GitHub, Linear, Sentry or Jira once with a personal API key and every workspace is offered it. You can override it for a single project.

### Footer integrations

The footer now shows the glyphs of what you have connected, each opening its studio, followed by one action to link a new one.

### Workflow presets on the canvas

You can now generate a workflow preset on the canvas itself, and duplicate a preset. The autosave indicator no longer flickers between saving and saved on every keystroke.

### Answering open questions in place

Suggested answers sit on one row with the suggested one first, and a question can offer checkboxes as well as radio buttons. An open question also appears in the Brief of the step waiting on it.

### Compact Report an issue

Report an issue now leads with its title, guesses the kind from what you wrote, and confirms in the app instead of sending you to a browser.

### Finished work in every lens

Every lens now shows active work at the top and finished work below it, instead of hiding completed workflows, agents, Resolvers, questions and plans behind a toggle.

### Orchestrated launch view

The launch view now fits on one screen. It picks the model and effort the agent driving the run uses, in place of the Models by role block, and switching approach no longer turns autorun back on.

### Model picker for connected providers

The model picker now offers only the providers you connected and ends with an entry that opens Providers. The model you choose mid-chat is the one the next turn runs on.

### One breadcrumb across every lens

Selecting an agent, a Resolver or a workflow step now keeps the page you were reading in place, and the breadcrumb follows the object rather than where you jumped from.

### Consistent actions, measures and type

Actions now live in one place per surface, detail surfaces share one column width, and one type scale runs across the panes. A plan is violet instead of the green a Resolver uses. Icon-only controls say what they do on hover, and archiving asks for confirmation like deleting does.

### Agent outcome first

An agent's Brief now shows its stats on one compact metadata line, and the composer takes less space, so the transcript gets more room.

### Session language

A session now settles its language from the goal and carries it into every step. A goal written in Italian no longer drifts into English partway through.

### Autorun by choice

A run no longer starts with autorun unless something asks for it. A stored session preference is still honored, and a discarded workflow is no longer filed as completed.

### Degraded handoff and stuck steps

A degraded handoff now names what was thinned and what survived, and a step that ended in error offers a way forward without typing a sentence into the chat.

### Session creation and Resolve

Creating a session reads as three decisions, with the integration glyph on the task it came from and the create action next to the branch name. The Resolve lens shows work it used to hide, and its header stays still when you switch tabs.

### Fixed

- Fixed tall popovers losing their action row off screen.
- Fixed setup checklist items not leading to what they name.
- Fixed a goal created from a Linear task cutting off a long description.
- Fixed a step panel losing the newest turn.
- Fixed a plan not naming its consumer when that consumer is a workflow step.
- Fixed an orchestrated workflow being named with a counter instead of its goal.
- Fixed sidebar icons shifting by a pixel when you hover a row.
- Fixed Context showing an empty pane when you reopened a session.
- Fixed the day rule drawing directly under NOW.
- Fixed the running marker missing a filled dot inside its ring.
- Fixed a marker not covering the lane it sits on.
- Fixed a role showing a shortened name.
- Fixed pending steps not heading the feed, with their lane not reaching them.
- Fixed feed timestamps missing hours and minutes.
- Fixed NOW losing its dot.
- Fixed runs falling back to the spine instead of keeping their own lane.
- Fixed the brand mark in the top bar and the app icon missing the plain lockup on a brand tile.

## Goodboy v0.1.82

This release lets you fast-forward your checkout from Goodboy, and says so when it can't read your repository instead of reporting it in sync.

### Repository status and fast-forward

Goodboy now says when it can't read your checkout and names what went wrong, instead of reporting "In sync and clean". A file in conflict counts once, and a merge, rebase, cherry-pick or bisect left in progress shows in the panel.

When your branch is behind its upstream and the tree is clean, the checkout panel offers a fast-forward that names the branch and the upstream. It never rebases and never stashes, and when it can't run, the control stays visible and disabled with the reason.

### First-run checklist

The setup checklist now counts what the app already has when it opens, so a workspace, a code host, a connected tool, a session, an agent and a plan tick as soon as they exist, and a ticked step stays ticked. The wizard's progress dots mark where you are, one per screen you see.

### Session actions menu

Archive, unarchive and delete now live in a Session actions menu in the session header, beside the editor and git actions. They use the same confirm as the keyboard shortcuts, and a failed archive or delete reports inside it instead of as a toast.

### Slack in setup

The first-run tools step now offers Slack beside Linear and Jira, and that step is called Connect your tools. A Slack connect that fails partway now leaves nothing behind in your keychain, so you can reconnect or disconnect.

### Fixed

- Fixed a run paused by the session budget offering two controls that opened the same budget screen.
- Fixed first-run screens with no workspace using a different empty state from the rest of the app.
- Fixed push and rebase being offered when Goodboy didn't know how far ahead or behind the branch was.
- Fixed a remote address carrying a token appearing in git error text.

## Goodboy v0.1.81

This release brings up the board without waiting on provider detection, and a failure now leaves a screen with a next step instead of taking the window down.

### Faster launch

The board now appears first and provider detection catches up behind it, which saves between one and seven and a half seconds a launch. A provider Goodboy hasn't checked yet counts as not connected.

### Crash screen and recovery

The crash screen now leads with Try again, wraps the error instead of clipping it, and offers Report, which opens a prefilled GitHub issue in your browser with the error, the app version and where it broke. It becomes an issue only when you submit the form there.

If Goodboy can't open its database, the window now opens on a recovery screen that names the file and tells you to move it aside, so the next launch creates a fresh one.

### Fixed

- Fixed an agent row with an unrecognized kind taking the window down.
- Fixed the Diff lens printing `0 files` above the banner saying it couldn't read the repository.
- Fixed creating a GitHub repository not checking the name and visibility it got back against what you asked for.
- Fixed a repository left behind by a failed step not being named with its URL.
- Fixed Settings counting storage in the operating system's language instead of the app's.
- Fixed the app icon and favicon using a teal that neither the app nor the site uses.

## Goodboy v0.1.80

This release makes every launch show a painted window, and lets you work in a folder that has no git repository.

### Window paints on every launch

Every launch now reaches a painted window, and it opens in Goodboy's charcoal rather than a black rectangle. When a startup phase takes longer than usual, the splash says so and offers to restart, and if boot fails outright the error screen offers a retry that re-runs it.

Each launch also writes its phases and timings to a launch log in your Goodboy folder, with no paths and no credentials, so a boot you can't reproduce is still one you can report.

### Folders without git

A folder without a git repository is now a workspace you can use as it is, with a way to link a code host whenever you want one. You can create a new GitHub repository from the app and choose public or private yourself, and Goodboy tells you what it is about to make first. Declining costs nothing and the offer stays.

### Skeleton while a lens loads

Collections that haven't loaded now show a skeleton, so an empty state means Goodboy looked and found nothing.

### Fixed

- Fixed status dots in the session rail having no labels for screen readers.

## Goodboy v0.1.79

This release turns the Resolver into a dashboard and adds a spending limit you set for each run.

### Resolver dashboard

Resolver detail now opens on a dashboard with a run recap card on top and a lead and contextual actions per thread, and the transcript moves to a tab.

Every thread state offers a next action, and a locked action shows as a disabled button with the reason. Hints can now be attached to the fix-anyway and rework actions as well as redo.

### Run spending limit

You can now set a spending limit in dollars per run, from a popover on the run's meta row, in the panel of the agent driving the run and in the workflow creation form. Choose whether hitting it notifies you or pauses the run. The limit defaults to unlimited.

### Active Resolver count

The session overview and the Resolve row in the sidebar now read one count of active Resolvers, so they agree. The overview says `N active resolvers`, queued replies get their own line, `N resolutions ready to push`, and Resolve keeps a dot when something is queued but nothing is active.

### Shipped pull requests in Impact Studio

Impact Studio now records shipped pull requests, so the panel fills from the first refresh after you update. Sessions record their repository, so two repositories sharing a branch name no longer share pull requests and spend.

### Visible failed commits

A failed `git commit` now shows as a visible error on the turn, with the cause named and the turn marked retryable, for every provider that reports tool failures back to Goodboy.

### Fixed

- Fixed dynamic workflow runs showing a "Step X of Y" subtitle against a total that doesn't exist.
- Fixed the stop message sometimes missing when a run was stopped by its budget.

## Goodboy v0.1.78

This release gives the board and every session one sidebar, and a workflow run now carries a recap of what it has landed.

### Single sidebar

One sidebar now carries navigation across the board, a session, the collapsed rail and the peek that opens when you hover it. It opens with the workspace identity, the switcher and Preferences, then Board, then the session title when a lens is open.

The breadcrumb sits in the page above the lens, and integration lenses show the tool name their sidebar row uses, like `Overview > GitHub > PR #12`. A list view no longer shows a crumb for an item you haven't opened.

### Workflow run recap

A workflow run now carries a recap of every decision, what it has landed and what is still open, shown in the run detail under the steps. It's rewritten on each decision until the run is done or blocked.

### Fixed

- Fixed the workspace switcher opening two popovers at once when the sidebar was collapsed or peeking.
- Fixed a run's recap going missing after a decision that never closed.
- Fixed autorun, stop and retry appearing twice on a run, in the chat and in its panel.

## Goodboy v0.1.77

This release makes every sidebar control reachable with several mounts, and the board now says when it is still checking a pull request.

### Sidebar controls with several mounts

With two or more project mounts, you can now reach the sidebar's Open, Branch, Archive and Delete controls. The mount switcher row scrolls horizontally, with a fade at each edge when there's more to reach. With a single mount it looks as before.

### Pull request checking state

A session whose pull request state hasn't arrived now says it is still checking, in place, instead of being placed on the board as if the answer were in. A session GitHub couldn't be reached for shows a quiet offline marker and is retried. A running agent, an error or an open question still outrank both.

A GitHub call that never returns no longer freezes a card, and the card retries instead.

### Stopping state on a run

Stopping a run while the agent driving it is choosing the next step now reads as stopping, on the rail card and the collapsed row, until the decision ends. A stop is no longer overwritten if that decision fails, so the run stays stopped by you.

### Images in pull request bodies

Images in a pull request or merge request body now show as a placeholder naming their host, and load only when you click, one at a time, since loading a remote image tells its host you opened the page. This covers GitLab merge requests, Bitbucket pull requests and Slack threads.

### Autorun label

The session overview lane, the board card and the activity bar now say Autorun in the same tone as the toggle, and the in-app guide's color legend matches. Delete on a session card now sits behind a divider instead of beside Archive.

### Needs you summary

The session overview no longer says "Nothing needs you right now" while Resolvers are running. A Resolver started without a source comment now counts on both the overview and the rail.

### Security hardening

This release tightens what the app's interface can reach. Nothing changes in how you use Goodboy.

## Goodboy v0.1.76

This release puts the stop for a hands-free run in the chat header you're already watching, not only in the sidebar.

### Stop from the chat header

You can now stop a hands-free run from the chat header. It carries the autorun state and the stop, in the slot the manual advance button used to sit in, with the same label and confirm as the workflow detail.

After a stop the control becomes the way back: a static run resumes from the same click, and a run driven by an agent gets a Resume beside it.

### Stopping state while choosing

Stopping a run while the agent is choosing the next step now reads as stopping, not "Choosing the next step", until the choice lands. It doesn't read as stopped, because the run isn't stopped until the decision comes back.

### Draft comment badges in the dark theme

Draft-comment badges on the board and in the diff, and the review-requested badge beside them, now use a tone that stays readable in both themes.

### Disconnect confirmation

The Disconnect button inside an integration's form now asks first, like the button in the studio header does. Each integration keeps its own description of what disconnecting does.

### Fixed

- Fixed the stage reason on a session's overview showing a tooltip that repeated the line in front of you.
- Fixed the autorun toggle on the workflow detail reading "Autorun" whether it was on or off.
- Fixed deleting a single session asking "Delete 1 sessions?".
- Fixed hands-free mode having different names in the workflow builder, the cluster notice and the step notice.
- Fixed the Slack setup text omitting that connecting also reads your workspace's member list.
- Fixed a supported provider missing from lists in chat, routing, budgets, onboarding and the phone companion.
- Fixed the session view menu running off the screen edge when there was no room below.

## Goodboy v0.1.75

This release stops the step in flight when you turn autorun off, and labels raw output that stands in for a summary.

### Stop and resume an orchestrated run

Turning autorun off while a step is running now asks "Stop this run?". Confirm, and the turn is canceled, the step in flight is marked skipped, and everything it already wrote is kept. Resume clears the stop, turns autorun back on and asks for the next step.

A stopped run now reads as stopped rather than as a failure, and a stop sent while the agent is choosing the next step is no longer erased when the choice lands.

### Raw output labels

When a step's output can't be summarized, Goodboy shows the raw truncated output and now labels it as raw, with one inbox notification per agent and a retry action. This holds for steps inside a cluster, a Scout's branches and parallel steps, as it already did for sequential ones.

### Keyboard focus on hover controls

The remove and delete buttons on chat attachments, goal attachments and provider credentials now appear on keyboard focus, and so does the copy button on an assistant message.

### Fixed

- Fixed counts reading "1 agents", "1 sessions" and "1 folders".
- Fixed the pull request pane using two names for linked work.
- Fixed the routing status chip reading in all caps, with a screen-reader label that differed from it.
- Fixed the permission, issue, reviewer and Resolver menus staying open on Escape and running off the screen when there was no room below.
- Fixed the stage reason and the edit-branch control on the session overview showing the browser's tooltip instead of Goodboy's.

## Goodboy v0.1.74

This release marks outdated review threads like GitHub does, keeps the note you send with its decision, and names what broke when a comment push fails.

### Your note on decisions

The note you type into "Not done? Say what is missing" now stays with the decision it triggered. It appears as a "your note" chip on the decision card, and in full above the agent's own text when you open the card, so the two never read as one voice.

Standing hints are unchanged and keep their own Clear hints control.

### Outdated review threads

A review thread whose code a later commit superseded now carries an "Outdated" mark in the pull request conversation and on the resolve board. Outdated threads aren't hidden or collapsed, and they stay selected when you resolve all.

### Comment push errors

A failed push of resolve verdicts now names the stage, says what is still queued and links to the session. Retry re-runs the push and skips any reply already posted.

### Fixed

- Fixed the diff viewer and the review board offering no way to retry after a load error.
- Fixed hover-only actions on the file tree, the review lines and the diff comment rows not appearing on keyboard focus.
- Fixed Resolver verdict and status chips reading in all caps.

## Goodboy v0.1.73

This release lets you start a workspace before a repository exists, and gives a failed integration list a retry.

### Workspaces without a repository

You can now start a workspace without a repository on the developer path too, and link a code host later from the footer. Until then you work in plain folders, with no branch, diff or pull requests, and once you link one, new sessions get their own branch and worktree.

Sessions you created before linking keep working as plain folders.

### Retry on integration errors

A failed integration list now offers a retry in the error itself, in all five studio inboxes and on a Linear task opened inside a session. Jira and Slack get the same control in place.

### Workflow step handoff

A workflow step now passes on its own summary even when it runs long, trimmed to the last whole line that fits, with a note pointing at the full step output. An empty summary still counts as a failure. The "degraded handoff" marker now appears when the handoff actually degraded.

### Merge request form

The GitLab merge request form now keeps its Create button pinned below the form, so expanding the agent options doesn't push it off screen.

### Fixed

- Fixed busy buttons using a spinner where the app uses a pulsing dot.
- Fixed two animated styles not stopping when the system asks for reduced motion.
- Fixed the new-script form drawing a box around itself unlike every other create surface.
- Fixed the budget cap editor separating its threshold section with a border instead of a divider.
- Fixed the integrations menu in the footer cutting off hard instead of scrolling with a fade.
- Fixed the cost colors block in the guide sitting with more space above it than its neighbors.

## Goodboy v0.1.72

This release adds Linux packages, saves credentials to the system keyring there, and makes shortcuts answer to Ctrl.

### Linux downloads

You can now download Goodboy for Linux as an AppImage, deb or rpm, attached to the same release as the macOS build. They need glibc 2.39 or newer, so Ubuntu 24.04 and Debian 13 upward.

The AppImage needs FUSE 2 (`sudo apt install libfuse2`, or run it with `--appimage-extract-and-run`). The packages are unsigned, and on Linux a new version is a new package from the release page. The macOS build is unchanged.

### Keyring credentials on Linux

On Linux, integration tokens and provider credentials now go to the system keyring (Secret Service, GNOME Keyring or KWallet), so a keyring daemon has to be running before you can save one. macOS keeps the Keychain.

### Ctrl shortcuts on Linux

Shortcuts now use Ctrl off macOS, and the shortcuts screen and hover hints show the combination you press. On GNOME the terminal lens sits on Ctrl+Alt+T, which GNOME keeps for its own terminal, so open that lens from the session's lens list.

## Goodboy v0.1.71

This release opens the window while Goodboy looks for your CLIs, and lets a phone start a session from a Jira issue.

### Faster window open

The window now opens before Goodboy has found your provider CLIs, and the checks run together in the background. The splash still names its phase, and the provider list still arrives filled in.

### Jira on your phone

Jira issues now reach the mobile companion, and you can start a session from one with the goal already written. Asking the companion for a provider it doesn't support is now refused by name instead of returning every issue. GitHub, Slack and Bitbucket stay out on purpose.

### Support message on the Beta badge

The Beta badge in the footer now opens a popover saying Goodboy is free and open source, with one action that opens GitHub Sponsors in your browser.

## Goodboy v0.1.70

This release adds a bug control to the top bar, so you can file an issue without leaving the page you were on.

### Issue control in the top bar

You can now file an issue from the top bar. The bug control sits between running scripts and notifications, takes an issue type and a description, and keeps your draft when you close it. A dot on the trigger shows a draft is waiting.

Its primary action opens the full form on the same draft, and the full form now clears the draft once the report is filed. On the direct path the created issue opens in your browser. The issue type reaches GitHub as the first line of the issue body.

### Sentry issue in a session

A linked Sentry issue now shows in the session as it does in the Sentry studio: level, culprit, status, events, users, first seen and last seen. Loading is a skeleton and a failure is a retryable error strip.

### GitHub issues linked by hand

You can now link a GitHub issue to a session from the link menu, next to Linear, Sentry, GitLab, Jira and Slack. A hand-linked issue survives the next pull request refresh.

### Fixed

- Fixed a workflow attaching in the background pulling you out of the lens you were reading.
- Fixed a workflow run reporting done and then being summarized again.
- Fixed the model you picked from a different provider in a routing row or a library step form saving the wrong pair.

## Goodboy v0.1.69

This release keeps your message when a budget is spent, adds a fallback model per agent role, and lets you report an issue without leaving the app.

### Send anyway over budget

When every connected provider is over its cap, your text and attachments now come back to the composer instead of vanishing. A line above the composer says so and offers Send anyway, which runs that one turn on your preferred provider.

The same line shows in the ordinary case too, naming where the next turn is about to go and why when a budget or a disconnected provider moves it.

### Fallback model by role

Agent roles in the providers studio now take an optional second model under each pinned role, where that role goes first when its primary choice fails. Left alone it reads Automatic and routing works as before.

The fallback inherits the role's effort and is set per workspace. One pointing at a disconnected provider or an unknown model is dropped and the automatic choice runs instead.

### Report an issue in the app

Settings now has Report an issue, also in the command palette. It takes the version, an area, a title and your notes, and shows a read-only preview of exactly what is sent.

With the GitHub CLI or a token that reaches the repo, it files the issue and hands back the link. Otherwise it opens GitHub's new-issue page with the fields filled in. Nothing else is read from the app, the issue posts publicly under your GitHub account, and the form says so. For a screenshot, drag one onto the issue once it opens.

### Blocked workflow step on the board

A blocked workflow step now shows outside the workflow pane. The pipeline lane reads Blocked at the failed step, the board card offers Skip blocked step with a confirm, and a hands-free run that stops says so once, naming the step.

### Provider choice in routing rows

Both routing rows now keep the provider you pick. A mismatched pair is repaired to the model's real provider instead of deleting what you saved, including when you connect a provider from inside the open picker.

## Goodboy v0.1.68

This release moves work to another provider when you cross a budget threshold, and marks which cost figures were measured and which were estimated.

### Budget threshold diverts work

The threshold you set for budget alerts now also moves work: past it, the next turn prefers another connected provider, and over the cap that provider is excluded as before. A turn that lands elsewhere for a budget reason writes a line in the transcript naming where it went and why.

Spend past the threshold still runs on the same provider when no other has room, so nothing that used to run is blocked. Session soft caps are unchanged.

### Measured and estimated spend

The budget studio now marks each model row: `unpriced` when Goodboy has no rate and the run recorded nothing, `approx` when the figure comes from an estimated rate, and no mark when the price is real. Where turns went uncounted, the provider says so above its cap control.

An unknown Cursor model is now priced at the most expensive rate instead of the cheapest, so a cap errs toward protecting your money.

### Spend in Impact Studio

Impact Studio now shows a spend total for the window, the sessions that cost the most, and a figure on each merged pull request. A pull request's spend is the spend of the sessions on its branch.

### Resolving GitLab threads in review

You can now resolve or reopen a GitLab merge request thread from the review card, and the card reconciles with GitLab after every write.

## Goodboy v0.1.67

This release regroups the footer and the top bar, and a workspace can now hold more than one code host.

### Grouped footer integrations

Integration buttons in the footer are now three groups split by a divider: code hosts (GitHub, GitLab, Bitbucket), trackers (Linear, Jira, Sentry) and conversation tools (Slack). A group shows only what you connected, as a glyph, and ends with an add control that lists every integration of that kind with its state.

In a workspace with no repository the code-host group gives way to the "Add a repo" action, and Sentry drops out of the trackers.

### Settings, updates and changelog in the footer

Settings and the update control moved to the footer, and Budget, Impact and the changelog sit behind one More control beside them. The top bar now reports only what is happening. More carries a dot until you open the notes for your version, and today's spend still opens the budget studio in one click.

### Several code hosts per workspace

A workspace can now hold any mix of the three code hosts, so you can use GitHub for code and GitLab for tickets. GitHub now counts as connected whenever it has a valid token, whatever the repository's remote is.

Connect forms now say your token is stored in your keychain, sent to the vendor over HTTPS, and never touches Goodboy's own servers.

### Disconnect from the studio

Every integration studio now has a disconnect in its header, behind a confirm, that clears the credential from your keychain and the workspace's record of it. For GitHub it removes this workspace's token and never touches a system `gh` login.

### Token error messages

A refused GitHub token now says which of six things happened and what to do next: rejected, expired, missing the repo scope or an SSO authorization, rate limited, certificate not verified, or github.com unreachable. Anything unrecognized still quotes what `gh` said.

### Fixed

- Fixed the onboarding wizard not closing on Escape wherever "Skip setup" is offered.
- Fixed "Connect a provider" missing from the command palette.
- Fixed the onboarding checklist's hide control pointing at the sidebar for a control in the top bar.
- Fixed the code-host onboarding step saying you can only use one at a time.
- Fixed a GitLab failure breaking the pull request panel when the GitHub half succeeded.
- Fixed review comments resolving to a different pull request depending on which linked task loaded first.
- Fixed the empty-provider nudge in the footer ignoring reduced-motion settings.
## Goodboy v0.1.66

This release adds Bitbucket to the footer and shows the real state of queued pull requests.

### Connect Bitbucket from the footer

You can now connect Bitbucket from the footer, next to the other code hosts. Once connected, it opens the repository's pull requests, and Start session works from there.

The workspace view is read only: approving, requesting changes, merging, declining and commenting stay inside a session. A composite workspace shows an empty state that points you back into one.

### Pull request check and queue states

Pull requests now show their real check state. Queued or running checks read as pending, and CI only shows green once it has passed.

A pull request in the merge queue now reads "In merge queue #3" instead of open, and auto-merge keeps its own wording.

### Linear issue comments

You can now comment on a Linear issue from the studio and the session pane, through the same composer the other hosts use. The comment Linear returns lands in the thread you're reading.

### Popovers over full-page views

Notifications and the workspace selector now open above an integration studio, a studio page or settings. The four popovers are wider and taller, and workspace settings moved onto the workspace row.

### Fixed

- Fixed the board control in the collapsed session rail looking different from its expanded twin and sitting in a shorter box than the Overview row.
- Fixed clicking the pull request card in a GitHub session doing nothing when that pull request was already selected.
- Fixed Plans showing its consumed toggle inside the empty state instead of in a row underneath, like workflows, agents and resolve.

## Goodboy v0.1.65

This release adds Slack as a host, so you can read a thread, answer it and turn it into a session.

### Slack threads

You can now connect a Slack workspace with a bot token and read its threads in Goodboy. Goodboy checks the token against Slack, tells you the five scopes the bot needs, and keeps it in your operating system keychain.

From the footer, a Slack studio opens on the channels the bot has joined, then their threads, then the whole thread with avatars and author names. You can reply in the thread and react to any message. A reply posts as the connected bot, and the line above the box says so before you send.

Start session from thread opens a session with the goal and branch taken from the conversation. Pasting a Slack permalink into Link work does the same, and the thread gets its own lens in the session rail. If Slack rejects a call, the pane shows Slack's own error name instead of an empty list.

### Workflows newest first with start times

The workflows lane now lists runs newest first, like the agents and resolve lanes. Each card shows when it was attached, such as `5m ago`, `yesterday` or `12 dec 2025`.

The same time format now appears in the GitHub, GitLab, Jira and Bitbucket inbox rows.

### Moonshot provider mark

The Moonshot AI provider now shows the vendor's own mark instead of a stock crescent moon, drawn to match every other provider mark. Its color now matches the blue in that mark.

### Fixed

- Fixed the workflow reorder arrows moving cards the wrong way.
- Fixed reordering workflows resetting every run's creation time to the moment you dragged it.
- Fixed auto-run workflows advancing runs in an arbitrary order instead of oldest first.

## Goodboy v0.1.64

This release adds Bitbucket pull requests you can read, review, vote on and merge, and one comment thread shared by five hosts.

### Bitbucket pull requests

You can now connect a Bitbucket Cloud workspace with your account email and an Atlassian API token. The `pr` lens then finds the pull request for your session's branch and shows it in full: description, branches, changed files as a diff, build statuses and the review conversation.

You can approve, revoke your approval, request changes, withdraw that request, comment, reply, merge and decline. Merge and decline ask before they fire. The checks tab opens with a plain line like "2 failed, 1 in progress", and GitHub's checks tab has it too.

Start session on any pull request seeds the goal and branch name from it. Pasting a Bitbucket pull request URL into Link work does the same.

### Shared comment thread

GitLab, Jira, Linear, GitHub and Bitbucket now share one comment thread, with the same avatar, header, card and composer. A broken avatar URL now falls back to the author's initial everywhere.

### Unused pull request view removed

We removed an old tabbed pull request view that nothing used anymore.

### Fixed

- Fixed the GitLab approve button disappearing when the approval state failed to load.
- Fixed leaving the plans lens or the GitHub issue lens and coming back reopening whatever you last had focused instead of the list.
- Fixed the mobile companion's issue lookups querying GitLab for a provider added without its own handling.
- Fixed the workflow gate message on the session overview showing different text from everywhere else.

## Goodboy v0.1.63

This release adds Jira, where you can assign and transition issues, and Moonshot with Kimi K3, and makes Plans work like every other lens.

### Jira issues

You can now connect a Jira Cloud site with your account email and an API token. A Jira row appears in the left rail next to Linear, Sentry and GitLab, and each issue opens in full: summary, description, status, priority, assignee, labels, dates and comments.

You can comment, assign or unassign, move an issue through its workflow, and edit its description. The move menu comes from the transitions Jira reports for that issue.

Start session on any issue seeds the goal and branch name from the ticket and links the ticket. Pasting a Jira issue URL into Link work does the same.

### Moonshot provider with Kimi K3

Moonshot is now a provider with its own connect flow, key and mark in the picker. Kimi K3 appears everywhere you pick a model, with the full effort ladder.

It sits in the mid cost bracket, and automatic routing can use it for mid-tier work.

### Plans lens

Plans now works like workflows. With no active plans you see an empty state, with consumed plans behind a count you can reveal. Active plans show as a list, and clicking one opens it as a subpage with a breadcrumb and a back button. The right-hand panel is gone.

Clicking a plan chip in a transcript while on the Plans lens now opens that plan, and so does clicking Plans in the breadcrumb while a plan is open.

### Fixed

- Fixed the Jira comment box giving no hint that it sends plain text.
- Fixed the issue list showing a different status from the detail after you acted on an issue.
- Fixed the previous issue's title flashing under a new issue when you switched in the inbox right after a write.
- Fixed the onboarding tracker step showing Jira as a greyed-out badge.
- Fixed the onboarding tools step staying open after you connected only Jira.

## Goodboy v0.1.62

This release opens a linked Linear, Sentry or GitLab issue on that issue, and shows the review thread in the chat card.

### Linked Linear, Sentry and GitLab issues

Clicking a linked Linear, Sentry or GitLab issue from Linked work or the pull request pane now opens that issue's detail instead of the full inbox. In a session with two linked GitHub tasks, it opens the one you clicked.

A linked pull request chip inside a Linear issue now opens the pull request in the app.

### Review thread in the chat card

You can now open a review thread in the chat card when a resolve fans out, with the comment bodies, authors and resolved state. It uses the same thread view as the pull request conversation.

Replying and resolving stay in the queue that batches them.

### Workflow step start errors

A workflow step that refuses to start now says why: you get a notification addressed to the session instead of a button that resets with no message. Failures that were silent before now surface too.

One unanswered question from a free agent no longer blocks every workflow run in the session, and the next-step badge shows the model the run will use.

### Answer chips in English

Yes-no questions from an agent now show `yes` and `no` chips in English. Completed work on an integration lens also folds behind a count instead of listing every closed issue.

### Fixed

- Fixed opening the diff from a Resolver landing on the commit the previous Resolver was looking at.
- Fixed a failed resolution push not showing in the resolve lens until you visited the overview.
- Fixed a Resolver that failed to start giving no message.
- Fixed a console warning appearing in release builds when an agent was assigned a kind.

## Goodboy v0.1.61

This release opens linked GitHub issues inside the session, says when a plan run is held back, and keeps a Resolver verdict through a restart.

### GitHub issue lens

A linked GitHub issue now opens inside the session from every place that lists one: the "Closes #N" lines in a pull request body, the work items on the pull request pane, and linked work on the session overview. An issue mentioned by a pull request opens even when it isn't linked as a task.

Two labels now match what they do: the Resolver thread card and the pull request pane no longer promise a browser tab. The issue links in the create-PR form still open in your browser, so a half-written pull request isn't lost.

### Held-back plan runs

Pressing Run plan with an unanswered question in the session now tells you the run is held back instead of doing nothing. The "Implementer started" toast no longer appears for a run that never began, on the auto-advance path too.

### Resolver verdicts after a restart

A queued resolution now keeps its verdict when you restart the app before pushing, so the thread is still resolved when you push. A queued thread no longer reads as open after a restart when it carries a verdict.

### Fixed

- Fixed the session goal editor wiping your draft when you closed it with Escape or Cancel.
- Fixed editing the goal field directly leaving a stale draft that a later save wrote over newer text.
- Fixed six performance logs printing to the console in release builds.

## Goodboy v0.1.60

This release brings the GitLab merge request conversation, approvals and issue comments into Goodboy, and keeps a retried resolution from posting its reply twice.

### Merge request conversation

You can now read a GitLab merge request's conversation in a new Conversation tab: threads with replies, the file and line for diff comments, and a resolved badge. System notes are filtered out and counted. An Approvals row shows how many approvals are in, how many the project requires, and who gave them.

From the same panel you can reply in a thread, post a note, approve or revoke your approval, close, reopen and toggle draft.

### GitLab issue comments and editing

GitLab issues now have the same tabbed layout as merge requests, with notes oldest first and a composer at the bottom. You can edit the description inline.

### Open-question gate

Starting a workflow step now refuses by default when its run has an unanswered question, so a phone tap can no longer force a run past a question the desktop blocks on. Every refusal reaches you: the panel asks for an answer, the mobile companion shows the real reason, and background starts raise a notification.

Forcing a skip past a blocked step now carries into dynamic runs too. Skipping a stuck step from the sidebar checks the database first, even for a session you haven't opened.

### Retried resolutions

A retried resolution now posts its reply once. Goodboy records that the reply went out before it resolves the thread, so a retry skips straight to resolving. A Resolver that fails now says so, and two Resolvers can't start at the same time.

### Review drafts per pull request

Publishing a review now posts only the drafts that belong to the target pull request. Drafts for other pull requests stay where they are and are reported.

### Fixed

- Fixed deleting a provider API key or removing a budget cap without asking first.
- Fixed switching agents carrying the previous agent's diff jump and merge dialog over.
- Fixed spawning from the composer pulling you into the chat view.
- Fixed a disabled Run control losing its tooltip.
- Fixed the questions pane flashing "no open questions" and the pull request pane showing nothing before they loaded.
- Fixed the companion setup printing the raw exception when it failed.
- Fixed the link-issue form showing its error somewhere other than the footer.

## Goodboy v0.1.59

This release adds approving a pull request and commenting on a GitHub issue from inside Goodboy.

### Review from the pull request panel

You can now approve, request changes or comment from a new Review action in the pull request panel, with an optional summary. It's hidden on merged and closed pull requests, and the verdict goes to the pull request on screen.

Submitting a verdict also publishes any review drafts staged in that session.

### GitHub issue conversation

The issue detail now has a Conversation tab with the full thread, and a composer that posts back to GitHub. If a post fails, it keeps what you typed and shows what GitHub returned. Linear, GitLab and Sentry issues stay read only.

### Queued resolutions without a verdict

A queued resolution with no verdict now posts its reply and leaves the thread open, and the toast says so. Before, it resolved the thread on GitHub. A batch that hits an error now keeps going through the remaining threads and refreshes what it closed.

### Blocked workflow start buttons

Both run start buttons now show when a workflow is blocked by an unanswered question. Starting anyway takes a deliberate second click through the same confirm as the next-step action, and starting a step agent refuses an unconfirmed start of a blocked run.

### Fixed

- Fixed a linked GitHub issue landing in the pull request pane instead of opening the issue.
- Fixed some external links not opening.

## Goodboy v0.1.58

This release cleans up a session's worktree when you delete it, and adds a Storage section in Settings to see and reclaim what archived sessions use.

### Session deletion cleans its worktree

Deleting a session now removes its worktree every time, even when a dev server is still running inside it. Goodboy stops every process in the session's terminals first, and reports the path if it still can't remove the folder.

On startup, folders Goodboy lost track of are offered for cleanup, never removed automatically.

### Storage for archived sessions

Settings now has a Storage section above the danger zone, showing the database size and what archived sessions' transcripts and worktrees add up to. You can prune archived transcripts or remove archived worktrees, each confirmed twice. Removing worktrees keeps the branches. Nothing runs automatically.

### Issue-to-PR loop on GitHub and GitLab

Linked issues now get a "Link issue" action that adds the reference to an already open pull request, so the issue closes with it. On GitLab, a work item now also completes when its merge request merges, as on GitHub.

### Issue description editing for Linear and GitLab

You can now edit a Linear or GitLab issue description in place, with the same editor GitHub issues have. It writes straight back to the provider.

### Resolver verdicts after a restart

A Resolver's verdicts now survive a restart, so the "no verdicts" warning no longer blames the agent for threads it had resolved.

### Fixed

- Fixed the "update available" chip pulsing forever instead of resting after three pulses.
- Fixed spawning a Resolver showing a spinner instead of a status dot.

## Goodboy v0.1.57

This release brings one visual style to every screen, one-click provider connect, side-by-side diffs and clearer workflow runs.

### One style for every lens

The integrations lens, the inspector and the workflows lens now share the same headers, rows and empty states. Agent cards come down to three tiers, a pulsing dot now means something is running, and creating something no longer moves you elsewhere.

The Resolver panel is easier to read: comment previews stop showing raw source, and control markers no longer reach the screen.

### One-click provider connect

Connecting a provider is now one button instead of a terminal and a pasted command. Goodboy opens the login page for you, and the inbox is told when the provider connects.

Every pane is centered in its surface, dates and money read the same everywhere, and a GitHub or GitLab issue opens in full inside the session pane.

### Workflow run state and titles

A workflow run now gets a generated title you can rename from its header, and its lifecycle actions live in the detail header. The strip shows one clear state, open questions surface even under autorun, and a run records why it stopped.

### Detail panes and split diff

GitHub, Linear, Sentry and GitLab detail panes now show their properties in a grid in the header band instead of a right-hand column. The split diff gives both sides exactly half the width, so every file has the same layout.

Hunk headers now read like `Lines 16-30, in export const FlowProvider`.

### Resolution reply format

A Resolver's reply on a review thread now has a fixed shape: the verdict, its explanation, and the resolution with a link to the commit that carries the fix. The model writes only the explanation.

### Fable on coding roles

Fable is no longer substituted onto a coding role when a run lands on Anthropic. It stays available for roles that only think.

### Session pull requests

The session's code-host pane now lists every pull request on the branch, with its state and the one you're reading marked. Click one to switch.

### Fixed

- Fixed a Resolver's diff needing the inspector to open.
- Fixed the diff shortcut claiming a file while it was still loading.
- Fixed the overview skeleton looking different from the pane that replaces it.
- Fixed the issue inbox skeleton growing without limit.
- Fixed a step summary never finishing when it ran too long.
- Fixed toasts sitting below the panels they warn about.
- Fixed a refused model pick being ignored with no notification.
