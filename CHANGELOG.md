# Changelog

Release notes for Goodboy, newest first. Entries from v0.5.0 on follow the
format in `docs/release-command.md` (Format): an opening sentence, New,
Improved and Fixed sections, and a hidden comment with each entry's area
and reference. `.github/workflows/release.yml` reads the section for the
version being tagged and uses it verbatim as the GitHub release body and
the in-app updater's notes. Add the entry for the next version in the same
PR that bumps the version numbers, before the tag is pushed: the release
build fails if it can't find a matching `## Goodboy vX.Y.Z` heading. This
file is in `.prettierignore`: the meta comment sits on the line right below
each entry's heading, with no blank line, and a formatter would push it down
onto its own paragraph.

## Goodboy v0.59.1

A toast keeps to its corner when the message field beside it leaves room.

### Fixed

- A toast stays in the bottom corner unless the message field below it would be covered. <!-- gb area=app pr=2802 -->

## Goodboy v0.59.0

You can make the window translucent with one click, and Goodboy reads a linked Figma frame itself when an agent cannot.

### New

#### A translucent window
<!-- gb area=app image=translucent-window pr=2797 -->

Click the drop in the top bar and the sidebar, the bars and the menus let your desktop show through. The page you read stays solid, so text keeps its contrast. Click the drop again to go back. Goodboy remembers your choice on this Mac.

### Improved

#### Goodboy reads a Figma frame for you
<!-- gb area=agents pr=2796 -->

When an agent's provider cannot open Figma, Goodboy reads the linked frame in its own browser and gives the Lead and every agent its text, with a picture when one can be taken. Signed out of Figma, one button opens it so you can sign in, then **Read the frame** reads it.

### Fixed

- Buttons, tabs, chips and search fields share one rounded shape, and selected rows read the same in light and dark. <!-- gb area=app pr=2797 -->
- The Lead gives a task that only changes a README to the docs agent. <!-- gb area=agents pr=2798 -->
- Escape closes a workflow suggestion as soon as it shows. <!-- gb area=workflows pr=2799 -->
- Opening the Board no longer flashes a session that just moved to Needs you. <!-- gb area=sessions pr=2799 -->

## Goodboy v0.58.4

The Lead and its agents read the Figma frame you link, every agent role does exactly what its job needs, and counters read the same everywhere.

### Improved

#### The Lead reads your Figma link
<!-- gb area=agents -->

A Figma frame linked in the Lead chat reaches the Lead with its node, and the Lead passes it on to the agents it starts. When Figma is connected they read the frame themselves. When it is not, the Lead says so in one line and points to Connections.

#### One set of rights per agent role
<!-- gb area=agents -->

Each agent role has one list of what it may do, and every step follows it. The scribe can update the pull request title and body and answer review threads, without editing files or pushing.

#### Counters look the same everywhere
<!-- gb area=app -->

Every count is a small dot with the number beside it. The Monitoring tab counts what the session shows in its pane.

## Goodboy v0.58.3

The Lead updates the pull request you already have, shows what it is doing in the chat, reports read cleanly, and any ongoing call can be transcribed.

### Improved

#### The Lead works on the open pull request
<!-- gb area=agents -->

When the branch already has a pull request, the Lead and its writers update that one. No more asks to open a new one. Your open questions stay in front of the Lead, and a message to an agent that had finished starts it again.

#### Live status in the Lead chat
<!-- gb area=agents -->

A line under the last message says what the Lead is doing right now, like thinking or waiting for an agent, with how far along the plan is.

#### Transcribe a call from the calendar
<!-- gb area=app -->

While a meeting is on, the Now bar and the event panel offer Start transcribing next to Join call, even when Goodboy has not noticed the call. Once it runs, both show the clock and Stop. Calls in Dia, Comet, Vivaldi, Opera, Orion and Zen are now recognized too.

#### Reports read cleanly
<!-- gb area=artifacts -->

A report shows its title once, in the page head, with who wrote it and when. The kind reads right, like Review, and hyphens in the text no longer look spaced out. Regenerate sits in the head.

#### Agents wear a calm tone by role
<!-- gb area=agents -->

Builders, checkers, explorers and writers each carry a quiet tone on their icon, so you can tell them apart at a glance in chips, rows and lists.

#### A dot on the pull chip
<!-- gb area=app -->

The chip that pulls new commits for your projects carries a blue dot, so it stands out.

#### Agents switch provider when one stops
<!-- gb area=agents -->

When a helper's provider is signed out, out of quota, rate limited or unreachable, the helper moves to a matching model of another provider and goes on. The Lead gets one line about it.

### Fixed

- A pushed session branch now tracks its remote branch. <!-- gb area=sessions -->
- A branch that moved away from its remote can be pushed over origin from Next, and the Lead chat never shows plan code. <!-- gb area=sessions -->

## Goodboy v0.58.2

Opening a session no longer shows actions that vanish a second later.

### Improved

#### Session actions wait for the branch
<!-- gb area=sessions -->

When you open a session, actions like Push or Open a pull request wait until the branch and its pull request are read. A placeholder holds their place until then. If the read fails, one row offers to read the branch again instead of guessing.

## Goodboy v0.58.1

A meeting drawer in three tabs, chips for what an answer cites, a light and dark switch, and newer models.

### New

#### Switch light and dark from the top bar
<!-- gb area=app -->

A sun or moon button next to the bell switches the theme in one click.

#### Chips for what an answer cites
<!-- gb area=sessions -->

When an answer names an agent, a file or a pull request, it shows as a chip. Click an agent to read its transcript, or a file to open it at the cited line.

#### Choose the transcription language
<!-- gb area=settings -->

Pick Auto, Italian, English, Spanish, French or German for meeting transcripts in Settings. On Auto, the transcript settles on a language only once someone speaks clearly.

#### Newer models
<!-- gb area=providers -->

GPT-6.3 Astra runs on Codex and OpenRouter, and GLM-5.4 on OpenRouter. Copilot adds Sonnet 5, Fable 5 and 5.1, GPT-6 Sol, GPT-5.6 Sol and Luna, Gemini 4 Argon, Kimi K3 and Grok 4.5.

### Improved

#### A meeting drawer in three tabs
<!-- gb area=app -->

Report, Notes and Transcript each get a tab, and every meeting action sits in the drawer head. Ask for the report you need in one box. If it fails, the reason shows under the box and your question stays. Find words in the transcript, where each speaker is named once per turn.

### Fixed

- Sidebar rows show the linked task key before the title again. <!-- gb area=app -->
- Sidebar counts show a dot with the number beside it, and projects to pull show as a chip with a pull arrow. <!-- gb area=app -->
- The help button in a page head is shown whole. <!-- gb area=app -->
- Spend for Claude models reads the right price for every model name. <!-- gb area=providers -->
- A failed report shows why it failed. <!-- gb area=app -->
- Transcripts drop filler lines made up over silence. <!-- gb area=app -->
- Toasts stay in place when a browser panel is covered or hidden. <!-- gb area=app -->
- Dragging a panel shows one drop card per place. <!-- gb area=app -->
- Chips inside an answer keep a gap between lines. <!-- gb area=sessions -->

## Goodboy v0.58.0

Your providers at a glance, a Run menu in every terminal, one place for help, clearer agent cards, and a calmer demo.

### New

#### Provider usage in the top bar
<!-- gb area=providers -->

Each provider you use shows a ring in the top bar that fills as you spend its window. Click it to see each window and when it resets.

#### Run scripts from the terminal
<!-- gb area=scripts -->

The Run menu in the terminal lists your package scripts by folder, your pinned and saved commands, and what is running, with its port as a link. Edit or delete a saved command from its row. It works with no session open too, and offers to start again the services that were running before.

#### One place for help
<!-- gb area=app -->

Press `?` or the help button for a panel on the right: search the guides, see the keys for the page you are on, and open what is new or report a bug.

#### Add providers from ready tiles
<!-- gb area=providers -->

Add a provider by picking its tile, grouped by kind. Junie, Together AI and other agents and APIs come with their command or address already filled in, and a missing agent shows how to install it and sign in.

### Improved

#### Agent cards you read at a glance
<!-- gb area=agents -->

Each agent in the Lead's card sits on its own row with its provider's icon. A ring around the role icon fills as the agent works toward its estimate, and turns amber when it needs you. What it made sits under the agent that made it.

#### A model picker grouped by family
<!-- gb area=providers -->

The model picker groups each provider's models by family and shows providers as a row of icons, so the list stays short.

#### Shortcuts grouped by what they do
<!-- gb area=settings -->

The keyboard shortcuts page shows its keys in groups on up to three columns. Search by name or by keys, and a row says so when two keys collide.

#### A shorter, calmer demo
<!-- gb area=app -->

The playground walks eight steps under four ticks, starts on a real task, and draws one outline on the control to press with a single sentence below.

### Fixed

- The page bottom stays still when a panel opens beside it. <!-- gb area=app -->
- Open in editor also finds PyCharm, GoLand, RustRover, PhpStorm, Rider, CLion and RubyMine, at the right line. <!-- gb area=app -->
- The free reset row on a provider page has its padding back. <!-- gb area=providers -->
- A pinned port that is down can be unpinned from its own row. <!-- gb area=app -->

## Goodboy v0.57.4

A sidebar you can resize again, a calmer Settings, and Monitoring numbers that agree.

### Improved

#### Resize the sidebar
<!-- gb area=app -->

Drag the edge of the sidebar to make it wider or narrower. It keeps your width, and a double click puts it back.

#### Settings without the extra search
<!-- gb area=settings -->

Find any setting with Search or run. The settings list no longer has its own search field or a heading for this Mac.

#### Content sits like a card
<!-- gb area=app -->

The main content keeps a small gap on the right, so its corners show where panels can sit side by side.

### Fixed

- Monitoring counts the same ports in the top bar and in its panel, the search filters only the list, and each number says what it covers. <!-- gb area=app -->
- The divider beside Settings, Chat and other pages runs the full height. <!-- gb area=app -->
- The terminal folder picker shows the whole name when there is room. <!-- gb area=app -->

## Goodboy v0.57.3

Every session in the sidebar, a Lead that stops repeating itself, permissions that stick, and a pull request in one step.

### Improved

#### Every open session sits in the sidebar
<!-- gb area=app -->

Pinned sessions come first, then every open session, newest first, with no separate list to open. Your avatar shows your initials.

#### Open a pull request by asking for it
<!-- gb area=agents -->

Ask the Lead for a pull request in the chat and it opens in one step, as a draft when you say draft. Without your ask, the proposal still waits for you.

#### A failed push reads in one line
<!-- gb area=agents -->

A push that fails says why in one line, with the full output under Details.

#### Comments in a diff stay in view
<!-- gb area=review -->

A comment on a line wraps inside the visible width of the file, even with long lines unwrapped.

### Fixed

- Allowing a command now reaches the agent that asked, a message to the Lead no longer turns down another agent's request, and a request for a run that ended disappears. <!-- gb area=agents -->
- The same blocked result reaches the Lead once, retries stop at their limit, and a reply you already read stays in the chat. <!-- gb area=agents -->
- The session head stays still while you scroll, and long diffs scroll without stutter. <!-- gb area=review -->
- A long toast title stays inside its card, and the window can no longer grow past the screen. <!-- gb area=app -->

## Goodboy v0.57.2

A calmer window: search in the middle, tools at the bottom, sessions you can drag anywhere, and fewer toasts.

### Improved

#### The top bar keeps only what you look for
<!-- gb area=app -->

Search, back and forward and the notes pen sit in the middle of the top bar, and notifications sit in the top right corner. Terminal, Browser, Scripts, Monitoring and Ask move to a slim bar at the bottom right. New session sits under the workspace name in the sidebar.

#### Projects live in the workspace menu
<!-- gb area=app -->

The workspace name shows when projects are behind. Its menu lists the projects with Pull and Pull all, filters them once there are more than six, and switches workspace below.

#### Drag a session to any side
<!-- gb area=sessions -->

While you drag, the sessions on screen slide aside to open the room where the drop lands, and small cards show the other places: left, right, top, bottom or swap. A session already placed moves by dragging its head.

#### Fewer toasts
<!-- gb area=app -->

Placing, swapping or closing a pane, moving a panel or a card and other changes you already see show no toast. ⌘Z still undoes them.

#### Conversations sit in the middle
<!-- gb area=sessions -->

An agent conversation and its head share one centred column. The chat list has a line between it and the chat, and a session head glides into place when it folds.

## Goodboy v0.57.1

A cleaner chat: your messages stand apart from the agents' cards, in a narrower column.

### Improved

#### Your messages stand apart in a chat
<!-- gb area=sessions -->

Your messages are the only filled bubble in a conversation, with the time and copy under them. Agent cards have an outline instead of a fill, and every reply reads at the same size. The conversation and its composer sit in a narrower column. Each agent in a card shows its role, model and state on one line and its result on the line below.

## Goodboy v0.57.0

Sessions side by side, a sidebar with your pins, one light header, tools as panels, a Home that steps aside, and meeting reminders as toasts.

### New

#### A sidebar for places and pinned sessions
<!-- gb area=app -->

Board, Tasks, Chat and Calendar sit in a sidebar, with your pinned sessions below. Accounts, Settings and your name sit at the foot, and Help moved into your profile menu. Hide the sidebar from the header, or bring it back with Cmd B.

#### One light header
<!-- gb area=app -->

The header is one row: back and forward beside search, the pen, provider gauges, notifications, your session tools and one New session button. The gauges stay in view, and a popover shows each provider's use, limit and reset.

#### Tools open only as panels
<!-- gb area=app -->

Terminal, Browser and Monitoring no longer have a full page. They open on the right or at the bottom, and every panel head has Move, Maximize and Restore. Maximize keeps the other panels running, so a terminal keeps its output.

#### Sessions side by side
<!-- gb area=app -->

Drag a session from the sidebar, the Board or a list to the side of the one you are in, and it opens beside it. Up to four fit. Option Return in the palette and Option-click a sidebar row do the same. Close a pane and Undo brings it back while its toast is on screen.

#### A Home that gives way to your tools
<!-- gb area=app -->

Home shows when nothing else is open and returns when you close the last tool. A new Home has six cards: Needs you, Next meetings, New tasks, Transcripts to finish, Space used and Branches you can clean. Needs you leaves when nothing needs you. If you saved your own Home, it keeps your cards. Add the new ones from Hidden, under Customize.

#### Lead and workflows in Settings
<!-- gb area=workflows -->

Workflows, Run defaults and Saved steps are one page in Settings under this workspace. The composer shows a Workflow chip only when a workflow is taken. Open the page from Settings or the command palette. Impact opens from the workspace menu or from the Spend card on Home.

### Improved

#### A note about what moved, and a reset
<!-- gb area=app -->

After you update, a short note in the sidebar says where things went, once. Reset panel layout is in Settings, in the command palette and in the View menu. It shows the sidebar and puts the panels of the open session back where they start.

#### Clear names on Home buttons
<!-- gb area=app -->

Home buttons now say what they do and to what, such as Open the session, Review branches, Review storage and Write the report.

#### Meeting reminders as toasts
<!-- gb area=app -->

A meeting about to start shows as a toast while Goodboy is in front, with Join call when it has a link and a plain reminder when it has none. Over another app, the small window sits in the bottom right corner, clear of the Dock. These notices stay below other toasts until you close them. Toasts now enter and leave smoothly.

### Fixed

- A Sentry error now counts as a new task on Home and in the Tasks badge. <!-- gb area=inbox -->
- A saved layout that cannot be read starts the default layout and says so, instead of failing silently. <!-- gb area=app -->

## Goodboy v0.56.2

A Lead chat that shows who does what, Figma designs from the composer, and quieter toasts in the corner of the window.

### Improved

#### The Lead chat shows who does what
<!-- gb area=agents -->

Agents sit on one line from first to last, each with its role, task, result, time and state. A waiting agent says who it waits for. When the Lead sends more work to an agent, the chat says so. One strip above the composer shows who is working.

#### Add a Figma design from the composer
<!-- gb area=integrations -->

Open the + menu, pick Add Figma design and paste a frame link. The design shows as a chip above your message and stays linked to the session until you remove it.

#### Toasts in the corner of the window
<!-- gb area=app -->

Toasts are smaller and sit at the bottom right of the whole window, over the side panels too. They move aside when the Browser covers that corner.

### Fixed

- A new Lead session takes its name from your message, or from the task it started from. <!-- gb area=sessions -->
- Your first message stays in view while the Lead starts, and a session started from a task opens with that task. <!-- gb area=sessions -->
- The Lead can open images you attach when no project is mounted. <!-- gb area=agents -->
- The Lead's plan no longer shows as raw text in the chat. <!-- gb area=agents -->
- Answers that wait for an agent read as plain words above the composer. <!-- gb area=agents -->
- A model your plan does not include is marked after Chat or Ask tries it, with a clear message in Chat. <!-- gb area=providers -->

## Goodboy v0.56.1

Calendar events open safely again, and Chat and Ask now run on Cursor, read-only.

### Improved

#### Chat and Ask run on Cursor
<!-- gb area=providers -->

Pick Cursor in Chat or in a session's Ask, read-only. Goodboy picks it for you when Claude and Codex are at their limit. A project with its own Cursor permissions, hooks or untrusted agent config is left out of the question.

### Fixed

- Opening a calendar event no longer closes the app when a guest is in your Contacts. <!-- gb area=app -->
- A Cursor answer that read files before replying shows its text once, with the files it read. <!-- gb area=providers -->

## Goodboy v0.56.0

A meeting is one page, the calendar holds busy days, Monitoring replaces Ports, and Cmd+K, find and the new session page get quieter.

This version updates your data in one direction. To go back to 0.55, restore the backup Goodboy made before updating.

### New

#### A heard call shows on the calendar
<!-- gb area=app -->

A call you transcribe outside the calendar appears at the time it really started and ended. If it overlaps an event, Goodboy attaches it there, and Undo detaches it. Rejoining the same call adds to the same capture, and two captures merge with Undo.

#### One page for a meeting, and questions for its report
<!-- gb area=app -->

A meeting opens as one page with a report rail and no tabs. Ask the report a question and read the answer in sections that stay with the meeting.

#### Monitoring replaces Ports
<!-- gb area=app -->

Monitoring shows totals, processes grouped by session, and CPU and disk use per folder. A hot or stuck process shows on the rail, the Now chip and the pane. Stop waits five seconds with Cancel and Stop now, and a group has Stop all.

#### Select several rows, then act once
<!-- gb area=storage -->

Sweep across rows, Shift-click a range, toggle with Cmd and select all with Cmd A in the storage lists, a session's artifacts and its runs. One bar holds the verb and its confirm in place, and a delete has one Undo.

#### Agents from a chip in the Lead head
<!-- gb area=agents -->

The Agents chip opens a short list with the working agents first, then the ones that ended last. Each row shows the task of the agent, then its result. Show all agents opens the full list in the right rail, grouped In progress and Finished, and the chat keeps its width.

### Improved

#### Cmd+K and find are split and quieter
<!-- gb area=app -->

The palette has one look, one key footer and a short empty list that follows the rail order. Find is one bar for the page, the terminal and the browser, apart from search. Eight shortcuts are retired, and the shortcuts page shows the key planes with a search.

#### A calmer new session page
<!-- gb area=sessions -->

Guidance is a Hint chip with a default and a text for this session. The footer has two rows, a workflow shows its steps in the picker and can be cleared, and the model is Auto, Light, Standard or Heavy. Reset sits in the page head.

#### A week grid that fits busy days
<!-- gb area=app -->

Overlapping events stack, and a plus chip opens the rest in a popover. Blocks, lines and the now line are redrawn, a short block keeps its whole title, and the calendar head has three sections.

#### A quieter jot popover
<!-- gb area=app -->

Kind is one control beside the field, and the preview shows only when, repo and meeting chips. Recent lists your rows with their kind and time, and the footer shows the keys.

#### Motion lives in the design system
<!-- gb area=app -->

Popovers, menus and buttons share one enter, exit and press motion, and reduced motion turns it off. Drop zones are quiet and show a small live thumbnail of where a card lands.

#### A pull request panel for a branch with no pull request
<!-- gb area=review -->

Drop a branch with no pull request on a side of the dock and its files and diff open there, with Back to the changes. The branch head loses Switch branch and its Start, Terminal, Browser and Ports icons.

### Fixed

- Dragging across storage rows no longer highlights text. <!-- gb area=storage -->
- In Storage, an artifact or worktree you choose to keep leaves the selection, so a bulk delete skips it. <!-- gb area=storage -->
- The Lead can push a new branch from a folder with no base branch set, by using the default branch of the repository. <!-- gb area=agents -->
- A call heard outside the calendar saves its real start and end, not the auto stop limit. <!-- gb area=app -->

## Goodboy v0.55.2

Link a Figma frame to a session, carry MCP sign-ins into Cursor worktrees, and open heavier pages in the browser.

### New

#### Link a Figma frame to a session
<!-- gb area=sessions -->

**Link frame** in the session head takes a Figma frame link, and **Link this frame to the session** does the same from a Figma tab in the browser. Agents that can reach Figma get the link with their task, so they can read the frame.

#### See which MCP servers need a sign-in
<!-- gb area=providers -->

The Cursor and Codex provider pages list your MCP servers as ready or needing a sign-in, with **Copy login command** for each one that needs it.

### Fixed

- Cursor agents keep your MCP sign-ins when they work in a worktree. <!-- gb area=providers -->
- Goodboy allows Cursor agents only read tools from MCP servers, and a refused call says so instead of asking to sign in. <!-- gb area=providers -->
- Cursor agents in Full access, or in a repository with its own Cursor permissions, get no copied MCP sign-ins. <!-- gb area=providers -->
- The MCP server list can be refreshed, shows disabled servers as disabled, and a Figma link that fails to remove says why. <!-- gb area=providers -->
- The browser lets pages open blank pop-ups and stops copying large responses, which could leave heavy pages blank. <!-- gb area=app -->

## Goodboy v0.55.1

Browser tabs shrink to icons, a deleted pull request leaves review, and session branches are named in English.

### Fixed

- Browser tabs that do not fit shrink to their icons instead of hiding. <!-- gb area=app pr=2754 -->
- A pull request deleted on the host leaves review instead of staying in it. <!-- gb area=sessions pr=2756 -->
- Session branches get English names whatever language the goal is in. <!-- gb area=sessions pr=2752 -->
- The session head keeps even spacing and its details row no longer gets cut. <!-- gb area=sessions pr=2750 -->
- The ports table keeps its cells apart. <!-- gb area=app pr=2753 -->
- Custom providers and custom agents sections in Settings are laid out evenly. <!-- gb area=providers pr=2751 -->
- The command palette keeps its order, says when nothing matches and keeps date words when a note changes type. <!-- gb area=app -->

## Goodboy v0.55.0

The Lead asks for a heavy, standard or light agent, and Models lists your models by weight.

This version updates your data in one direction. To go back to 0.54, restore the backup Goodboy made before updating.

### New

#### The Lead asks for a weight and an effort
<!-- gb area=agents -->

When the Lead hands work to an agent, it asks for heavy, standard or light, and for an effort that weight offers. Goodboy picks the first model of that weight with room and lowers the effort to what the model supports. The agent's page says what was asked and what ran.

#### Models by weight
<!-- gb area=providers -->

Models lists your connected models under Heavy, Standard and Light. Move a model to another weight, turn older versions on, and show only the providers you choose. A provider you have not connected shows no models.

#### A weight on each workflow step
<!-- gb area=workflows -->

A step follows its role or takes Heavy, Standard or Light, with an optional effort. Goodboy picks the model when the step runs, and never on a provider that is Off.

### Improved

#### A shorter Models page
<!-- gb area=providers -->

The page has three bands: Providers, Models by weight and Lead and chats. The order is the rule, so the priority switch, the room list, Never picked and Last 5 hours are gone.

#### No model rows for roles and tasks
<!-- gb area=workflows -->

Run defaults no longer sets a model or an effort per role or task. Pins from the old page show in a notice on Models, and Discard removes them.

#### Newest models on by default
<!-- gb area=providers -->

Only the newest version of each model line is on, and older versions stay off until you turn them on. A saved choice of Sonnet 4.5 moves to Sonnet 5.5.

### Fixed

- Models with no effort setting no longer offer an effort. <!-- gb area=providers -->
- A step that pinned a model now runs on a model of the same weight. <!-- gb area=workflows -->
- An agent that writes code can run on Copilot and Gemini too, and a refused agent now says the real reason. <!-- gb area=agents -->

## Goodboy v0.54.0

Every page shares one spacing scale, the calendar head fits one row, and the agents card says which agent did what.

### New

#### A line for what is on now and what is next
<!-- gb area=app -->

One line above the week names the meeting that is live and when it ends, or the next one with its countdown and the free time before it. Join call shows on a live or next call and fills in the last five minutes.

#### Open a meeting in a drawer beside the week
<!-- gb area=app -->

Click a meeting and its time, source and call link open in a drawer, and the week keeps its place. Open meeting swaps the drawer for Notes, Transcript and Report beside the week. Esc closes it and puts focus back on the meeting.

#### Notes in a drawer
<!-- gb area=app -->

Notes in the calendar head opens your meetings and your own list in one drawer, with the count of what is due. Each tab has a button that opens its full page.

#### Which agent did what
<!-- gb area=agents -->

Each row on the agents card leads with the icon of its role and names the provider and model of its last turn. Hover a row and its segment in the strip lights up, and the other way round.

#### A question mark ends every page head
<!-- gb area=app -->

Every page head ends with a `?` that opens the guide at that page. The description lines and the Read the guide links are gone.

### Improved

#### One row for the calendar head
<!-- gb area=app -->

The range, Previous, Today, Next, Day or Week, Notes and Calendars sit in a single row. The month calendar opens from the range, and the grid gets the room the rail used.

#### Meetings you can read at a glance
<!-- gb area=app -->

Every meeting is one line, the title and then the time. Hover or focus it for the full title, and the +N chip names the meetings it hides. Busy and focus time sit behind the meetings as a quiet band.

#### One spacing scale on every page
<!-- gb area=app -->

Gaps and padding use three distances, and groups are set apart by space, not by lines. Titles, rows and the right edge of actions line up on the same lines from page to page.

#### Quieter secondary pages
<!-- gb area=app -->

Settings, Accounts, Providers, Help, Tasks, Workflows, Impact, Home and Board lose their description lines, repeated counts and extra boxes. Each says a fact once, and Impact reads as groups.

#### The branch and the model in the session head
<!-- gb area=sessions -->

The branch shows as a chip, and a click copies its name. The head names the model by its display name.

#### One toolbar row on the Artifacts tab
<!-- gb area=artifacts -->

The filters and the files action share one row. A filter with nothing in it shows no count.

#### A simpler tool calls drawer
<!-- gb area=agents -->

The drawer is called Tool calls and lists each call with its input and output. It has no reply field and no usage header, and a child agent has one row design everywhere.

#### Retired screens removed
<!-- gb area=app -->

Open transcript leaves the Lead dock, and the run kind chip is gone. The phone companion no longer starts an agent with a role.

### Fixed

- A chat turn with no text shows no empty model line. <!-- gb area=agents -->
- The dock no longer opens the whole Lead history. <!-- gb area=sessions -->
- The call link mark shows without hovering. <!-- gb area=app -->
- The now line runs across today's column only. <!-- gb area=app -->
- A meeting that lasts the whole day sits in one row above the grid, and a day with more shows a +N. <!-- gb area=app -->

## Goodboy v0.53.0

Every run starts from one box, the session head folds while you read, and the browser opens tabs outside a session.

This version updates your data in one direction. To go back to 0.52, restore the backup Goodboy made before updating.

### New

#### Browser tabs outside a session
<!-- gb area=app pr=2744 -->

The dock browser opens tabs on the Board, Home and Calendar too. They belong to the workspace and come back after a restart. Open a session and it shows its own tabs, and leaving it brings the workspace tabs back.

#### Droid and Kimi Code join the agents
<!-- gb area=agents pr=2746 -->

Add Droid and Add Kimi Code fill in the command and check the install and the sign in. An agent you added that cannot chat says why in the model picker.

#### Start every run from one box
<!-- gb area=sessions -->

The start form is one box with a footer: files, branch, initiative, limit and guidance on the left, the model and Start on the right. Every start makes a Lead. A workflow suggestion shows after you pause, and Tab takes it.

### Improved

#### A compact session head that folds while you read
<!-- gb area=sessions pr=2736,2741,2743 -->

The head is a trail and a title row on every session page. As you read it folds to one row that keeps the current tab as a pill, and it opens when you scroll up or click it. On the Overview a click on the title renames the session.

#### One agents card for each Lead turn
<!-- gb area=agents pr=2734 -->

Each Lead turn shows one card with a strip of the agents and a row for each: state, time, cost, and a plain reason when it failed or waits. Short Lead messages fold into one line.

#### Where a comment run came from
<!-- gb area=review pr=2738 -->

A run started from review comments shows its origin as one line in the head: who, which file and line, and how many are open. A click opens the comments beside the chat, and the chat quotes them once at the top.

#### The dock keeps its layout
<!-- gb area=app pr=2745 -->

A terminal you move to the bottom stays there across the Board and sessions. Terminal tabs shrink like browser tabs and then scroll. Drag a tool from the rail to the bottom and back.

#### The calendar starts today
<!-- gb area=app pr=2735 -->

Week shows seven days from today and Day shows today, so past days stay out of sight until you step back. Previous steps back by the days on screen, and Today brings you home.

#### Page tabs are pills
<!-- gb area=app pr=2737 -->

The selected tab has a fill that slides to the next one, and Home and End jump to the first and last tab.

### Fixed

- The Lead limit sits in the chat box footer, and the spend chip in the head splits the cost by agent. <!-- gb area=agents -->
- Goodboy shows your workspace first and tidies older runs right after. <!-- gb area=app pr=2729 -->
- Run links in Workflows say where they lead: the session Overview or the lead agent. <!-- gb area=workflows pr=2729 -->
- The scroll track starts under the head line instead of behind it. <!-- gb area=app pr=2739 -->
- Backslashes and padded code in comments and chat read as written. <!-- gb area=app pr=2734 -->

## Goodboy v0.52.0

You choose from which level the Lead opens a pull request, text reads in fewer, clearer styles, and Goodboy opens with less to load.

This version updates your data in one direction. To go back to 0.51, restore the backup Goodboy made before updating.

### New

#### Choose from which level the Lead opens a pull request
<!-- gb area=settings pr=2710 -->

Settings has a row for when the Lead opens a pull request by itself: from level 1 to 5, or never. Under that level it asks first, and at levels 1 and 2 it now asks by default. The initiative picker says for each level whether the Lead opens one. If you had set the Lead to ask before every pull request, the row starts on never.

### Improved

#### Fewer text styles across the app
<!-- gb area=app pr=2690 -->

Headings, messages, labels and status lines share nine text styles instead of seventeen, so quiet text no longer splits into four near-equal greys. Captions in the side rails grow from 9 to 11 px.

#### Goodboy starts with less to load
<!-- gb area=app pr=2698 -->

A launch fetches about a sixth less code. The session page loads in the first quiet moment after start, so opening a session shows no blank.

### Fixed

- The pull request panel in the dock now comes back after a restart. <!-- gb area=app -->
- Agent pages show every level of the trail above them, and a crumb that is still loading shows a placeholder. <!-- gb area=sessions -->
- A Board row with no branch opens the session Overview. <!-- gb area=sessions -->

## Goodboy v0.51.3

A workspace opens at once, the session name takes you to the Overview, and the calendar list opens under its button.

### Fixed

- Opening a workspace shows it at once, and its sessions fill in right after. <!-- gb area=app -->
- The session name at the top of a run opens the Overview again and stays there. <!-- gb area=sessions pr=2717 -->
- The calendar list opens in a popover under its button instead of pushing the week down. <!-- gb area=app pr=2716 -->

## Goodboy v0.51.2

The chat stays where you scroll, a session title takes you back to the Overview, and a tool under the page shows its panel.

### Fixed

- The chat stays where you scrolled while you read, and moves only for a message you send. <!-- gb area=agents pr=2707 -->
- On a run page the session title opens the Overview, and Back returns to the run. A card on the Board opens its session on the Overview. <!-- gb area=sessions pr=2708 -->
- On a branch, pull request or artifact page the session title opens the Overview instead of a rename. <!-- gb area=sessions pr=2709 -->
- A tool dropped under the page in an empty dock shows its panel, and a pull request tab shows its number. <!-- gb area=app pr=2706 -->


## Goodboy v0.51.1

Clean every leftover from one list in Storage, drag a branch tile into the dock, and drag tabs out of a merged dock cell.

### New

#### Clean up leftovers from Storage
<!-- gb area=storage pr=2689 -->

**Cleanup**, the first section of **Storage**, lists worktrees past a merged pull request or an archived session, plus scratch folders, database snapshots, dev copies and browser stores that nothing uses. Each row says why it is offered and its size. Untick what you keep, then **Clean**: everything goes to the Trash and **Undo** puts it back.

A worktree with unpushed work, a live session or a running process is never offered.

#### Drag a branch into the dock
<!-- gb area=app pr=2686 -->

Drag a branch tile from the Overview to the right and it opens in the dock where you let go. A pull request opens as a page with its title, checks, files and conversation, and a branch without one opens a terminal in its folder. **Esc** cancels and `⌘Z` undoes.

### Improved

#### Drag a tab out of a merged dock cell
<!-- gb area=app pr=2681 -->

Drag a tab to the right edge of the dock for a column, onto a panel for a tab or a stack, or to the foot of the page. The outline shows the layout before you drop. Each tab shows its icon, its name and an x that closes that tool.

## Goodboy v0.51.0

One initiative level sets how far the Lead goes on its own, you can add your own providers and agents, and tools can sit under the page.

This version updates your data in one direction. To go back to 0.50, restore the backup Goodboy made before updating.

### New

#### One initiative level from 1 to 5
<!-- gb area=agents pr=2680,2684 -->

One **Initiative** chip on the Lead page and on Start replaces the Stops, Edits and Asks chips. Its five levels run from **Asks often** to **Free to act**, and `⌘⇧P` opens it. No level merges, releases, deploys or publishes. After the update, each workspace shows one note that lists what now asks.

From level 3, a new question goes first to an agent who knows the product. **Answer differently** sends your own answer as the next turn.

#### Choose when a run may merge
<!-- gb area=settings pr=2688,2685 -->

**Settings › Permissions** has **What a goal may reach**, with one Merging row: when the goal or the workflow says so, never, or once reviews and checks pass. A sentence under the row says what this workspace does, and the level chip follows it.

Agents get your GitHub access only when their goal reaches a pull request.

#### Add a provider with your own key
<!-- gb area=providers screen=settings/providers pr=2673 -->

**Add a provider** takes a name, an address and a key. Goodboy tests the key, lists the models it finds and lets you pick the ones agents may use, with optional prices. The key stays in your system keychain. Without a price, spend says price unknown.

#### Run an agent of your choice
<!-- gb area=providers screen=settings/providers pr=2675,2676 -->

**Agents you run** adds any agent that speaks the Agent Client Protocol, from its command and arguments, or from a ready preset. **Test the agent** starts it once and names what went wrong before anything is saved. A saved agent shows in the model picker under its own name.

#### Tools under the page
<!-- gb area=app pr=2674 -->

Drag a dock tab to the foot of the page to keep the tool under it, on any page, up to two side by side. A preview shows the layout before you drop. `Esc` puts it back and `⌘Z` undoes the move.

### Improved

#### Terminals stay alive
<!-- gb area=app pr=2671 -->

Switching terminal tabs or moving a terminal between the dock and the page keeps it as it was, and a tab you left keeps receiving output. Errors and suggestions float over the terminal, so it never changes size while you type. **Plain renderer** in Settings draws without the graphics card.

#### Back returns to every place
<!-- gb area=app pr=2679 -->

Calendar, Your list and a meeting come back after a reload, and Back returns to the last place you were.

#### Replies name the route that ran them
<!-- gb area=agents pr=2682 -->

The model hover on a reply or an agent row ends with what ran it: a sign in, a key's name or a gateway. Older replies show no route.

#### Older runs become read only notes
<!-- gb area=workflows pr=2678 -->

Each run from the earlier workflow engine is saved once as a read only report in its session's Artifacts, titled **Older run** with its goal.

### Fixed

- A new terminal now uses its real width from the first line. <!-- gb area=app pr=2694 -->

## Goodboy v0.50.4

Runs open on the latest Lead, each terminal gets its own dock tab, and one message box sends text and files to any agent.

### New

#### Run a script and see its page
<!-- gb area=scripts pr=2661 -->

**Run** at the end of the dock head lists the scripts of the folder. A pick opens a new terminal tab, starts the script and shows the first port it opens in the browser beside the session.

When no port opens within 30 seconds, the tab asks for you. A run that fails shows its exit code and last lines on hover.

#### Send what you point at to the Lead
<!-- gb area=agents pr=2672 -->

In the browser, **Select an element** opens a message box under the address row, addressed to the Lead of the tab's session. Add a note, files and a model, then **Send** and stay on the page. A line confirms the Lead has it, with **Retry** and **Undo**. With no open Lead, Send starts one.

### Improved

#### Runs open on the latest Lead
<!-- gb area=workflows pr=2668,2657 -->

The Runs tab opens the latest Lead, or the newest live run, or the Start a run form when there is none. Other runs sit in the title switcher of the Lead, newest first, each with its state. Going up from a Lead or a run lands on the Overview.

The Lead page head is one row: session title, run title, state, one spend chip and a menu with reply length and actions.

#### Each terminal is a dock tab
<!-- gb area=app pr=2658,2656,2662 -->

The dock Terminal shows one tab per terminal with a state dot, its name and **Restart** once it exits. Hover a tab to see what runs, its folder, branch and uptime, with one button per listening port. `+` opens a terminal in the folder of the page you are on.

Changing page keeps what each dock panel shows.

#### One message box for every agent
<!-- gb area=agents pr=2669,2663 -->

Chat, Ask, transcript replies, denial reasons, wireframe changes, **Move to Auto**, **Launch session** and **Turn into work** share one message box that takes files. Workspace Ask takes images and a model, and opens the answer in Chat.

The model chip marks a choice that differs from the default and offers **Use default**. `⌘⇧M` opens the picker on the model and `⌘⇧E` on the effort.

#### The meeting head follows the call
<!-- gb area=app pr=2666 -->

The meeting page head holds one bar that follows the call from **Join call** and **Start transcript** through live, paused and stopping to saved. Capture starts only when you click **Start transcript**. A saved meeting offers **Copy as Markdown** and **Create report**.

#### Agent pages state their outcome once
<!-- gb area=agents pr=2659 -->

An agent page opens on one row with its role, task and state. The brief folds to two lines, and one outcome line closes the page with **Back to the Lead**.

## Goodboy v0.50.3

Trust a repository's agent config before it loads, regenerate a report with a hint, and read every message at one size.

### New

#### Trust a repository's agent config
<!-- gb area=settings pr=2649 -->

Settings, Permissions lists each repository that ships its own agent config, with **Trust this config** or **Stop trusting**. A repository's config loads only once you trust it, and Goodboy asks again when the config changes. A fork's branch never loads it.

Repositories you already had stay trusted, with one notice you can dismiss. A turn whose config was held back says so in its first line, and a Cursor turn on Full access waits until you trust the config.

#### Regenerate a report with a hint
<!-- gb area=artifacts pr=2655 -->

Meeting and session reports share **Create report** and **Regenerate**, with a hint field and three chips: Shorter, More numbers, For a non developer. Regenerate rewrites the report in place and keeps the current one readable while it writes. **Undo** brings back the report before, and a failure keeps your report and offers **Retry report**.

### Improved

#### One reading size for messages and documents
<!-- gb area=agents pr=2651 -->

Replies, comments, documents and drawers read at one size and one spacing. Inline code scales with its text without a box, artifact headings keep their proportion and code blocks run full width. Chat, Ask and the session page show your messages in the same bubble.

### Fixed

- Pages, drawers and panels that are still loading show a skeleton in their own shape instead of a blank space. <!-- gb area=app pr=2648 -->
- Providers, saved steps, deleted branches, linked issues and API keys wait for their data before saying they are empty. <!-- gb area=app pr=2650 -->
- Terminal, Monitor, Scripts and Ask in the dock widen as far as the browser when you drag their edge. <!-- gb area=app pr=2653 -->

## Goodboy v0.50.2

Answer a question where it shows, read each meeting's state on the calendar, and see the model behind every reply in one line.

### Improved

#### Answer a question where it shows
<!-- gb area=agents pr=2637 -->

The dock, the chat, the run page, plan notes and the plan card show a question's options and **Write an answer**, so **Answer** no longer leaves the page. After you send, **Answer sent** offers **Undo** until the agent starts on your answer.

#### Calendar cards show each meeting's state
<!-- gb area=app pr=2630,2638,2639 -->

A meeting card says when it is live, starting soon, waiting for your reply, a maybe, declined or cancelled, and offers **Join call** when the call link is known. The now line draws over every meeting, with its time in the hour margin. A card keeps its title first and its full time range.

#### One line names the model on every reply
<!-- gb area=agents pr=2641 -->

Every reply footer, Chat and Ask answer and agent card shows the model and the time in one line. Effort and route sit in its hover. A run that switched provider shows both models.

#### Merging from an iPhone is its own switch
<!-- gb area=settings pr=2634 -->

A newly paired iPhone can reply and approve. Merging pull requests stays off until you turn on its switch in Settings, iPhone. An iPhone paired earlier has merging turned off once, with a notice on its row.

#### Clear browser data from the browser
<!-- gb area=app pr=2642 -->

**Clear browser data** in the browser's page menu clears **This site** or **Everything** and says how many sites it removed. The Settings row opens the browser there.

### Fixed

- A failed session start shows its cause on the start form of its own workspace and keeps your goal. <!-- gb area=sessions pr=2647 -->
- Switching agents shows the transcript at once, or a skeleton while it loads, and a failed load offers **Retry**. <!-- gb area=agents pr=2643 -->
- Agent results and Lead batch cards keep their place next to your replies. <!-- gb area=agents pr=2626 -->
- Scrolling up a long transcript keeps its trackpad momentum. <!-- gb area=agents pr=2632 -->
- The terminal types accented letters, moves with Option and Command arrows, and redraws full screen programs after a tab switch. <!-- gb area=app pr=2629 -->
- Git, editor and script commands handle unusual branch names and paths safely. <!-- gb area=app pr=2635 -->
- The places in the left rail sit at one even gap. <!-- gb area=app pr=2640 -->

## Goodboy v0.50.1

The Lead asks for a push once in the chat, the run dock waits while a new plan is written, and Changes opens on a comment with a run to join.

### Fixed

- The Lead asks for a push or force push once, in the chat. When that row is out of view, a Push waiting pill takes you to it. <!-- gb area=agents pr=2625 -->
- While the Planner writes a new plan version, the run dock no longer offers Approve for the version being replaced. <!-- gb area=agents pr=2619 -->
- Changes opens on a diff whose review comment has a run to join. <!-- gb area=review pr=2623 -->

## Goodboy v0.50.0

The Lead works in the chat, writes a plan only when the work needs one, fixes small things itself and keeps notes you can edit.

### New

#### The Lead edits small things itself
<!-- gb area=agents pr=2606 -->

For a typo or a short wording change, the Lead edits the file in your checkout and commits it, with no agent. It edits only a clean file on a branch that is not your base branch. The card shows the files, the lines and the branch, and Undo edit takes it back until you push.

#### Notes the Lead keeps
<!-- gb area=agents pr=2598 -->

The Lead keeps notes on the goal, your decisions and the constraints you gave it. Open See notes to read or edit them, and what you change stays as you wrote it. When your goal changes, the Lead offers Start a new Lead.

#### One trace for a workflow
<!-- gb area=agents pr=2604 -->

A chain or a plan shows as one block that links its agents and steps, with a bar for their states and a line where one step hands off to the next. A long run folds its done steps, and the plan's steps and changes read in place.

### Improved

#### The Lead page is a chat
<!-- gb area=agents pr=2597 -->

The Lead page drops the agents column, so the chat takes the page. The dock shows only the action that applies: Stop, Approve or Push.

#### Agents as compact cards
<!-- gb area=agents pr=2603,2600 -->

Each agent the Lead starts is a three line card in the chat: role and verdict, what it said or needs, then the files it changed with Transcript and Changes. Agents answer the Lead with a short verdict.

#### A plan only when the work needs one
<!-- gb area=agents pr=2595,2605,2609,2596 -->

The Lead writes a short plan when the work has ordered parts, spans two repos or needs two writers. A small change goes to one light agent, a bug with an unknown cause starts with one Investigator, and a Reviewer joins only on a large diff.

## Goodboy v0.49.0

Runs left open by an earlier version close when Goodboy starts, and you can still read every step they took.

### Improved

#### Older runs stay readable
<!-- gb area=workflows pr=2588 -->

A run an earlier version left open closes when Goodboy starts. It keeps its steps and their errors, reads Older run, read only, and offers no Continue, Retry or Add step.

A run that waits on you shows Needs you in place of the hint box.

## Goodboy v0.48.3

The call chip steps aside while you work in Goodboy, asks to stop when the meeting ends, and error messages say what happened and what to do next.

### Improved

#### The call chip steps aside
<!-- gb area=app pr=2580 -->

While Goodboy is in front, the top bar holds the transcript with Pause transcript, Stop transcript and Pause me. The chip shows only when you need to decide, and Hide closes it. In another app a small chip with the time stays while a transcript runs, and you can drag it where you like.

#### Stop when the meeting ends
<!-- gb area=app pr=2580 -->

When the calendar event ends, the chip asks quietly: The meeting ended. Stop transcript? with Keep going beside it. Once the call starts in its app, the chip swaps Join call for the offer to transcribe it.

### Fixed

- Help texts in setup, settings and integrations say what happens in a few words. <!-- gb area=app pr=2579 -->
- Who said what tells two voices on a call apart more reliably. <!-- gb area=app pr=2581 -->
- Error messages say what happened and what to do next. <!-- gb area=app pr=2584 -->

## Goodboy v0.48.2

A transcript ends by itself when the call is over, Pause me keeps your voice out, and Push and Open pull request can be stopped.

### New

#### A transcript ends when the call is over
<!-- gb area=app pr=2567,2570 -->

The transcript stops by itself once the meeting is over, when your next call starts, or after 20 minutes with nothing written, and the text is kept. The call chip shows the time left first, and Keep going cancels the cut.

#### Pause me keeps your voice out
<!-- gb area=app pr=2571 -->

Pause me on the call chip keeps your own voice out of the transcript while the call goes on being written. Resume me brings it back, and pausing or resuming the transcript never turns it on again.

### Improved

#### Pause and Resume lead the call chip
<!-- gb area=app pr=2574 -->

The lines on the call chip read in the first person, and Pause transcript or Resume transcript is its main button. Stop transcript sits quietly at the far end.

#### Stop a push or a pull request
<!-- gb area=sessions pr=2568 -->

Push and Open pull request on the Next card show Stop while they run. A stopped step goes back to its button, and the pull request text is kept.

#### Home and its buttons say what they do
<!-- gb area=app pr=2573 -->

The layout controls of Home wait behind Customize, and Next up shows only while a calendar is connected. Buttons and shortcuts use one verb for one act, such as Start and Send to Lead, and each place shortcut is named after its page.

### Fixed

- The site, setup and the Guide open with one line on what Goodboy does: one goal in, a reviewed branch out. <!-- gb area=app pr=2576 -->
- Messages that said what Goodboy can't do now say what happens next or what you can do. <!-- gb area=app pr=2577 -->

## Goodboy v0.48.1

Goodboy offers to transcribe a call it hears, the Lead approves a plan when you tell it to, and Next pushes before it opens a pull request.

### New

#### Transcribe a call Goodboy hears
<!-- gb area=app pr=2561,2565 -->

When a call starts in a call app or browser Goodboy knows, the call chip says it hears a call and offers Transcribe this call, with or without a calendar event. Nothing is captured until you press Start transcribing, and Not now sets the offer aside.

#### Approve a plan from the chat
<!-- gb area=agents pr=2563 -->

Tell the Lead to go ahead and it approves the plan, with a line in the chat. A question about the plan no longer sends it back to revising, and Approve stays on the plan while an update runs.

### Improved

#### Every branch in the changes dock
<!-- gb area=agents pr=2562 -->

The dock above the composer lists each branch the Lead works on with its changed files, commits or conflicts, and a row opens that branch's changes. It has no button, and past three branches the rest fold under +N more.

#### Next pushes, then opens a pull request
<!-- gb area=sessions pr=2564 -->

The Next card offers Push, then Open pull request once the branch is pushed. The pull request opens ready for review, and a failed step shows why with Retry. You merge on the pull request page, when you choose.

#### Stop keeps the call text
<!-- gb area=app pr=2557 -->

The call chip offers Pause, Resume and Stop, and Stop keeps the text. To delete it, open the meeting and press Delete transcript, with Undo for 30 seconds.

### Fixed

- Call audio playing from your speakers no longer shows up as You in the transcript. <!-- gb area=app pr=2555 -->
- A fixed review comment names a commit only once it is on the branch, and a fix left in your working tree says it is not committed yet. <!-- gb area=review pr=2559 -->

## Goodboy v0.48.0

A calmer map with the rail in three groups and one Now pill, and a Lead that reads the code, sizes the work and wakes once a step.

This version updates your data in one direction. To go back to 0.46, restore the backup Goodboy made before updating.

### New

#### A left rail in three groups
<!-- gb area=app -->

Home, Board, Tasks, Chat and Calendar sit on top, Workflows and Impact in the middle, then Accounts, Settings and Help. Hover a place to read what it is for. Connections is now Accounts.

#### Ctrl+1 to 9 for places
<!-- gb area=app -->

Press Ctrl and a number to open a place, in the order of the rail. Cmd and a number still switch workspaces. Each place shows its shortcut on hover.

#### One Now pill
<!-- gb area=app -->

The top bar has one pill with what is running and the limit closest to its cap. Open it to see running sessions, scripts, usage, ports and your iPhone. Today's spend now lives in Impact.

#### Help in one menu
<!-- gb area=app -->

The dog at the bottom of the rail opens Guide, What's new, Keyboard shortcuts and Report a bug.

### Improved

#### Tools in one order
<!-- gb area=app -->

Terminal, Browser, Scripts, Ports and Ask, in that order. Monitor is now Ports, and each tool opens as a page and says what it looks at.

#### Ask joins Chat
<!-- gb area=app -->

Ask in the side panel is a Chat conversation, so every question you asked sits in one list.

#### Four session tabs
<!-- gb area=sessions -->

A session has Overview, Runs, Artifacts and Context. The first crumb takes you back.

#### Answer every question on its tile
<!-- gb area=sessions pr=2552 -->

Each open question has a tile in Needs you on the Overview, and you answer it there. Anywhere else a question shows its text with Answer, which takes you to the tile. Dismiss a question and Undo brings it back.

#### A quieter start form
<!-- gb area=sessions pr=2550 -->

New session shows the goal, Pick from Tasks, files and Start. One line under the goal says who works, when it stops and its limit, and Change opens the rest. A new session always starts on the Lead.

#### Setup ends on your first task
<!-- gb area=app pr=2550 -->

The last step of setup is Write your first task: type what you want and a Lead plans it. With a task tool connected, pick an issue above the field to write its goal in.

#### The Runs tab is one list
<!-- gb area=sessions pr=2553 -->

A branch's Runs tab lists its runs, live ones first, and folds the finished ones under their count. A run that needs you says what to do on its row: Answer, Continue or Start. The tab count shows the runs that need you.

#### Impact in three tabs
<!-- gb area=app -->

Overview, Spend and Agents. Shipped and Flow are now sections of Overview, with the same numbers.

#### The Guide follows the rail
<!-- gb area=app -->

Each place has its chapter, in rail order, and the chapter opens with what the place is for.

#### The Lead sizes the work itself
<!-- gb area=agents pr=2540 -->

The Lead reads the code before it starts anyone. A small change goes to one Implement agent with no plan and no review, and the run ends when that agent is done.

#### A shorter Lead in the first person
<!-- gb area=agents pr=2541,2545 -->

The Lead says "I", keeps a decision to one line and an answer to five. It wakes once a step has settled, not after every helper.

#### One card per result
<!-- gb area=agents pr=2543 -->

A result sits on its row in the turn card with its artifacts under it, and the Lead adds one line per step. The rail shows one row per task. An agent's page shows its task, its model, what it was given and Candidates it weighed. Plain web addresses open as links.

#### Spend for this request
<!-- gb area=agents pr=2539 -->

The Lead page shows what the current request has cost, counted from your last message. A workspace that never set run rules starts each run with a $5 limit, where the run pauses.

#### Runs stay on their branch
<!-- gb area=sessions pr=2546,2535 -->

A run belongs to the branch you picked when it started. Switching or forgetting that branch keeps its earlier runs under it, and a run counts on a branch only when it edited files there.

#### Lighter models for planning and review
<!-- gb area=agents pr=2547 -->

A normal planning step and a large review run one rung below the top model, so they cost less. A model you pinned to a role still wins.

### Fixed

- Deleting a merged branch on the Overview takes it out of the session at once, with Undo, and leaves no Reopen or rebase suggestion for it. <!-- gb area=sessions pr=2537 -->
- A step that can't run on the model asked for moves to another of the same strength instead of a lighter one. <!-- gb area=agents pr=2536 -->
- Meeting reports suggest a standard model instead of the quickest one. <!-- gb area=app pr=2536 -->
- With After the plan on, a writer starts from the approved plan, and helpers get the whole report or plan instead of a retyped summary. <!-- gb area=agents pr=2548 -->
- The browser panel says when a page wants you to sign in there, since it keeps its own sign-ins for each workspace, and offers Open in your browser. <!-- gb area=app pr=2538 -->
- Meeting transcripts read in the order the lines were said. <!-- gb area=app pr=2542 -->
- Meetings in Settings shows the speech model and your transcripts, with Download speech model and Delete all transcripts. <!-- gb area=settings pr=2544 -->
- The calendar card opens fully in view, also for a late event at the bottom of the week. <!-- gb area=app pr=2549 -->
- The choice of when a run stops for your go reads Stops on every screen: Settings, the Lead page and the run menu. <!-- gb area=workflows pr=2552 -->
- The folder setup offer goes away for good once an agent has worked in that folder. <!-- gb area=sessions pr=2553 -->

## Goodboy v0.46.0

The calendar becomes a week you can work in, the pen captures a thought, and every meeting keeps your notes and a transcript you can turn into a report.

This version updates your data in one direction. To go back to 0.45, restore the backup Goodboy made before updating.

### New

#### A week and a day you can work in
<!-- gb area=app -->

The calendar shows hours, a line for now and overlapping events side by side, with a month rail and a card that opens on the event. Next up on Home shows your next call and what sits on your board.

#### The pen and Your list
<!-- gb area=app -->

Press the pen in the top bar to write a thought, a task or a reminder in plain words. Recent captures sit under the field, and Your list holds everything due, across all workspaces. A reminder you missed while Goodboy was closed lands in Needs you.

#### A page for every meeting
<!-- gb area=app -->

Open a meeting from the calendar or from Meetings to write notes and read its transcript, with you and the call told apart. Copy it as Markdown, or delete one transcript or all of them. A transcript stays until you delete it.

#### Transcribe a call from the chip
<!-- gb area=app -->

Start transcribing on the call chip, read the notice and Goodboy writes the call down on your Mac as it runs. Stop to keep it, or Stop and delete to drop it. The speech model downloads once in the background, and Settings, Meetings shows its progress.

#### Who said what
<!-- gb area=app -->

A transcript names the people on the call, and you can name a voice on its first line.

#### Prepare report on a meeting
<!-- gb area=app -->

Prepare report turns a meeting into a summary, decisions and actions with the agent you pick, and only when you press it.

#### Photos for guests
<!-- gb area=app -->

Guests on an event show their photo from your Contacts, with their reply to the invite.

### Improved

#### The calendar leaves Experimental
<!-- gb area=app -->

The Experimental chip is gone from the calendar.

## Goodboy v0.45.1

Home cards can be hidden, moved and resized, a workspace picks the language its agents answer in, and the needs-you count reads the same everywhere.

### New

#### Hide, move and resize the Home cards
<!-- gb area=app pr=2473,2480 -->

Hide a Home card and bring it back from the Hidden row, drag a card to move it, or drag its corner to resize it. Home saves your layout for each workspace.

#### A language for your agents
<!-- gb area=agents pr=2483 -->

A workspace can pick the language its agents answer in, under Every run, Agents. Auto follows the language you write in.

### Improved

#### A quieter Agents rail
<!-- gb area=agents pr=2478,2482 -->

Your messages sit under the agent they were sent to, and permissions, plans and reports show as small marks on the agent.

#### Drop pills on a narrow panel
<!-- gb area=app pr=2475,2477 -->

Drop pills no longer crowd each other, and they stay readable with forced colors.

#### Routing reasons name the provider
<!-- gb area=providers pr=2486 -->

A routing reason says why a model was chosen and names its provider and rank.

### Fixed

- The calendar keeps its connection, offers Retry or Reconnect when it drops, and reads reminder times written in plain words. <!-- gb area=app pr=2488 -->
- Each dock head has one compact tool row. <!-- gb area=app pr=2489 -->
- Merged tools in a dock slot switch again. <!-- gb area=app pr=2489 -->
- The needs-you count reads the same on the rail, the Home page and the Board, and a stopped run or failure clears its card and the bell together. <!-- gb area=sessions pr=2481 -->
- A run or Lead that was stopped no longer keeps asking once it recovered. <!-- gb area=sessions pr=2476 -->

## Goodboy v0.45.0

Your calendar gets a place in Goodboy, a chip opens before each call, and reminders land in Needs you.

This version updates your data in one direction. To go back to 0.44, restore the backup Goodboy made before updating.

### New

#### A Calendar place
<!-- gb area=app pr=2474 -->

Calendar sits on the rail between Chat and Connections. Today lists each meeting with its time and state, and Week shows the working week as a grid. A meeting opens its panel with Join call, Copy link and the sessions that need you before it.

#### Connect your calendars
<!-- gb area=integrations pr=2474 -->

Connect the calendars on this Mac or paste a calendar link. Each calendar shows, shows as Busy only, counts as Focus or hides.

#### A chip before each call
<!-- gb area=app pr=2474 -->

Five minutes before a call with a link, a small chip opens over every app with Join call and who needs you. During the call Goodboy holds its notices, and the chip lists what you missed when it ends.

#### Reminders
<!-- gb area=app pr=2474 -->

Type a reminder on the Calendar page, or ask for one when CI is green from a pull request menu. A reminder that comes due lands in Needs you, where you can snooze it or mark it done.

## Goodboy v0.44.1

A workspace opens on a Home page, the diff shows comments with their state, tools stay open from screen to screen, and your iPhone sees every workspace.

### New

#### A Home page for each workspace
<!-- gb area=app pr=2462,2464,2465,2467 -->

A workspace opens on Home, the first door of the rail, with cards for what needs you, what runs, usage, spend and tasks. A session closes back to Home with one button.

#### Ask about the workspace from any screen
<!-- gb area=app pr=2469 -->

Ask works on Home, the Board and every screen with no session. Your question starts a Chat thread for the workspace.

#### Your iPhone sees every workspace
<!-- gb area=app pr=2470 -->

Your iPhone sees every workspace, shows what the Lead is asking, and can start the next step it proposes.

### Improved

#### Comments in the diff
<!-- gb area=review pr=2461 -->

The diff shows your comments and the reviewers' under their line, with their state. The file list counts the open threads per file.

#### Tools stay open between screens
<!-- gb area=app pr=2460,2463,2466 -->

A tool opened on the Board or in a session stays open when you move on, and the Terminal follows the session you are in. Tools open in the dock beside the Overview.

#### One word and one move on a branch row
<!-- gb area=sessions pr=2449,2459 -->

Each branch row says its state in one word and offers the one button that fits it. The word opens a card with the merge order of branches that share files.

### Fixed

- Rebase from Next opens the branch choice again. <!-- gb area=sessions pr=2455 -->
- Fix comments counts every open comment, lists each by its text and starts the fix on the comment's own branch. <!-- gb area=review pr=2457 -->
- A comment opens on its own branch. <!-- gb area=review pr=2458 -->
- The form that starts a run from comments reads top to bottom. <!-- gb area=review pr=2456 -->
- Cards whose agent was re-run, and sessions whose branch is merged or closed, leave Needs you. The dock count of other workspaces follows the same rule. <!-- gb area=sessions pr=2472 -->

## Goodboy v0.44.0

The iPhone finds your Mac again, the Lead's cost shows in each run, and the bell stops repeating itself.

### Improved

#### Lead cost and share of a run
<!-- gb area=agents pr=2429,2439 -->

Each run shows the Lead's own cost beside the run total, and warns when the Lead takes too big a share.

#### Select an element on the Browser page
<!-- gb area=app pr=2437 -->

Select an element on a Browser page (⌘⇧C) and add it, with a note, to the session's message box.

#### Models your account cannot run are skipped
<!-- gb area=providers pr=2430 -->

Models your account can't run are skipped, and the work moves to the next model of the same provider.

#### Newer models on every provider
<!-- gb area=providers pr=2440 -->

The latest Gemini, GPT, Fable, Kimi and DeepSeek models join the pickers.

#### The iPhone finds your Mac again
<!-- gb area=settings pr=2435 -->

The iPhone finds your Mac again after a restart, and pairing shows a code to check on both screens. Going back to 0.43 means pairing the iPhone again.

#### Show the sites that keep data in the Browser
<!-- gb area=app pr=2451 -->

Show site data lists the sites that keep data in the Browser and clears the ones you pick (macOS 14 or later).

#### The iPhone page in Settings
<!-- gb area=settings pr=2447 -->

Settings, iPhone walks you through pairing, and a phone icon next to the bell shows whether your iPhone is connected.

#### Board lanes named by what they hold
<!-- gb area=sessions image=board-lanes pr=2432 -->

Board lanes read Open, Running, In review, Done and Archive.

#### Floating drag targets in the dock
<!-- gb area=app pr=2428 -->

Dragging a dock panel shows one small floating label per place.

### Fixed

- The bell and its toasts show each problem once and drop what is settled, and closing a toast keeps its notice in the bell. <!-- gb area=inbox pr=2438,2443 -->
- Clear site data in the Browser also clears the sites a page signs in through. <!-- gb area=app pr=2441 -->
- Fewer helpers started by the Lead end without a result. <!-- gb area=agents pr=2434 -->
- The Lead hands code questions to a Scout and runs on the model you saved for it. <!-- gb area=agents pr=2426 -->
- The Now section lists each agent once. <!-- gb area=sessions pr=2448 -->
- Other windows show fresh questions, drafts and unread rows without a reload. <!-- gb area=sessions pr=2442 -->
- Dock panel heads no longer show a leftover back button. <!-- gb area=app pr=2427 -->
- Ask suggests only questions it can answer. <!-- gb area=sessions pr=2425 -->

## Goodboy v0.43.2

Move dock panels with the keyboard, drag any tab out of a folded cell, and read your projects without extra asks.

### Improved

#### Move dock panels by keyboard
<!-- gb area=app pr=2421 -->

Tab reaches a panel's head. Enter or Space lifts it, the arrows step through the places in screen order, Enter drops it and Esc cancels. Each step is read aloud, and focus lands on the moved panel.

#### Drag any tab from a folded cell
<!-- gb area=app pr=2421 -->

When a narrow window folds tools into one cell, every tab drags on its own and moves only that tool. On a very narrow window one tool lies over the page and the others become its tabs. A new session starts from the last layout you left.

### Fixed

- The Lead reads your projects without asking, and a permission you allow for the session stays allowed. <!-- gb area=agents pr=2416 -->
- Full access runs without permission asks. <!-- gb area=agents pr=2416 -->
- Permission asks name what the agent wants to do: edit, read or run a command. <!-- gb area=agents pr=2416 -->

## Goodboy v0.43.1

The Network tab becomes a request table, tools in the dock merge into tabs by drag, and the Browser clears one site's data.

### Improved

#### Network tab as a request table
<!-- gb area=app pr=2406 -->

Network lists each request with its method, path, status, type, size, time and a bar. Filter by type or Failed only, search, and open a request to read its headers, payload, response and timing. Send request hands it to the agent you name.

#### Merge dock tools into tabs
<!-- gb area=app pr=2405 -->

Drag a tool by its head and cards show where it can land: Place left, Place right, Place above, Place below, or Merge to make it a tab of the panel under the pointer. Hold Option over Merge to swap the two. Drag a tab by its name to move that tool alone.

#### Clear site data in the Browser
<!-- gb area=app pr=2415 -->

On macOS, More has a Clear site data row that removes the cookies and storage of the page you view, then reloads it, and Shift-click Reload or ⌘⇧R reloads without the cache. On Windows and Linux the row reads Clear browser data and clears the whole workspace. Settings, Projects clears the browser data of a workspace.

### Fixed

- Agents answer in the language you write in. <!-- gb area=agents pr=2413 -->
- The agents list shows only the notes you wrote. <!-- gb area=agents pr=2417 -->
- Messages reach an agent after its folder was cleaned up, and images you attach to a message reach the agent. <!-- gb area=agents pr=2418 -->
- Merged branches open in a clean worktree can be deleted. <!-- gb area=sessions pr=2411 -->

## Goodboy v0.43.0

Pick an element on the page for your agent, keep all five tools in the dock at once, and let a paired phone decide, start and merge with the rights you give it.

### New

#### Pick an element and add it to your message
<!-- gb area=app pr=2389 -->

Select an element in the Browser address row, or press ⌘⇧C, then click the element you mean. A note asks what should change, and Add to message puts the element's file line and its picture into the draft for the agent you name. Shift-click adds up to four.

#### Page errors in their own tab
<!-- gb area=app image=page-errors pr=2398 -->

A red count shows in the Browser address row only while the page has an error. A click opens an Errors tab that groups the same error once, with its count, its first and last time and its stack. Send one group or all of them to an agent.

#### Scripts and Ask dock like every tool
<!-- gb area=app image=desk-grid pr=2404,2399 -->

Scripts and Ask open as cells of the dock beside Terminal, Browser and Monitor. They fold, stack and drag by their head like the others, and the dock holds four columns of two, so all five tools can be open at once. Every panel opens with the same head.

Going back to 0.42.1 shows the default dock layout.

#### Phones with their own rights
<!-- gb area=settings pr=2390,2391,2392,2394,2396,2397,2403 -->

A paired phone can answer questions, approve plans, answer permission asks, raise limits, and stop or continue a run. With the right switched on it can also start a session and merge a pull request or a list of them in order. Settings, iPhone sets the networks and the rights of each phone.

Going back to 0.42.1 shows no paired phones, so pair them again.

### Improved

#### The dock folds a tool instead of squeezing it
<!-- gb area=app pr=2402 -->

Open more tools than fit and the one you used least folds into a tab of its neighbor. A toast says what folded and offers Undo, and a wider window brings the columns back. On a very narrow window one tool lies over the agent.

### Fixed

- Monitor keeps its columns apart in a narrow panel and keeps its last data when a scan fails. <!-- gb area=app pr=2402 -->
- Long branch names in the Scripts groups cut in the middle, so two branches with the same start read differently. <!-- gb area=scripts pr=2399 -->

## Goodboy v0.42.1

The Board and the Overview read cleaner, the Browser keeps its tabs in one row, and Console and Network open in a dock you place.

### Improved

#### Browser tabs in one row
<!-- gb area=app pr=2385 -->

The Browser head is one row: Back, Forward, Reload, your project pins, the session's tabs, New tab, then Pin, Console, More, Open full page and Close. The tab you view is the address. Click it or press ⌘L to type a new one.

On the Browser page, the session groups are labels in the same row, and a click folds a group.

#### Console and Network in a dock
<!-- gb area=app pr=2388 -->

Console and Network open in one dock under the page or beside it. The icon in the dock head moves it to the other side, and its edge resizes it. Side and size are kept for the Browser pane and the Browser page separately.

A click on a Network row opens the request, with its method, path and status, and a back arrow to the list.

#### The Board puts Needs you in Running
<!-- gb area=sessions pr=2362 -->

A session that needs you sits at the top of Running, the oldest wait first, with a yellow line at its left edge and its wait on the card. Sessions that only run follow with a blue line. The Board badge in the rail still counts what needs you.

The top bar no longer says Needs you, and Sessions shows a small yellow dot while one needs you.

#### Needs you reads like the rest of the Overview
<!-- gb area=sessions pr=2379 -->

Needs you is a section head like Next, Projects and Activity. Each item is one row: the reason, who and where and how long ago, and its verbs at the right end. The first row keeps the one filled button.

#### The Agents column marks who you view
<!-- gb area=agents pr=2383 -->

The Agents column of the Lead page is an indented list: the Lead first, then one line per agent with a role mark tinted by its state, its brief, its state and its cost. The agent you view is marked on its row. Folded, the column shows the same list as a strip of marks, each one opening its agent.

### Fixed

- Ask sits again at the foot of the Overview and opens beside the whole page, and its answers show code blocks and tables. <!-- gb area=sessions pr=2381 -->
- A branch row on the Overview opens its own page, and its run count includes every run that worked there. <!-- gb area=sessions pr=2380 -->

## Goodboy v0.42.0

The Lead follows a workflow as a guide and stops on a failed first check, and New session and Start run share one launcher.

This version updates your data in one direction. To go back to 0.41, restore the backup Goodboy made before updating.

### New

#### The Lead follows a workflow and stops on a failed check
<!-- gb area=workflows image=hold pr=2374,2375,2363 -->

A Lead run that follows a workflow reads its first check and its stop rule on every turn, and no agent writes code before the Lead reports the first check. Refactor, Plan and ship and Fix a bug come with a check and a stop rule of their own.

When the check fails, the run stops on one card. Switch to the suggested workflow starts a new run with what the Lead found and stops this one, Continue with keeps the workflow, and Stop the run ends it. On the Board the stopped run is one card that opens on this choice.

Usual steps, under the Lead page header, marks each step done, running, skipped, added or moved. Workflows counts these runs too, and their row opens the Lead.

### Improved

#### New session and Start run share one launcher
<!-- gb area=sessions image=launcher pr=2376 -->

New session and Start run draw the same launcher. Pick The Lead plans it, with a Workflow pill that starts on Auto and names the likely workflow, or One agent, with a Role pill. Follow a workflow is gone: pick the workflow in the pill.

The settings line reads your Every run values. Where it runs replaces the model pill and says which model the Lead starts on and how it picks helpers, and Change sets the model for this run only. Start says why it is off, such as Write the goal first.

#### Create and edit a workflow as a guide
<!-- gb area=workflows screen=workflows pr=2377 -->

One page creates and edits a workflow: Use it when, First, check, Stop and ask when, Then suggest, the usual steps, Keep steps in order and Models. New workflow and Duplicate workflow open it with your Every run values, and nothing is saved until you press Create workflow. Each row in the list says when to use that workflow and offers Duplicate workflow.

#### Settings grouped by what you came to change
<!-- gb area=settings screen=settings/app image=settings pr=2361 -->

This Mac holds Look and alerts, Editor, terminal, git, Keyboard shortcuts, Storage and search, and Backup and reset. This workspace holds Projects, About you, Models, Permissions, Branches, and Replies and commits. Searching General or Advanced still finds their rows.

The Runs page is gone. Run defaults, the Lead and role models and the edit mode new sessions start in live in Workflows, Every run, and Run defaults are in Workflows, at the end of the rail, opens it.

#### Each agent says where it runs and why
<!-- gb area=agents pr=2352 -->

An agent's page names its provider, model, effort and step size, with one line on why it runs there: the Lead's own words when the Lead picked it, or the reason your Provider priority gave. When a guard moved the Lead's pick, the line names the cause and quotes the Lead.

Candidates it weighed lists the models the pick looked at, with your order, the room each had left and its recent load. The ones it could not use are struck through with the reason.

#### Redrawn icons and a larger rail logo
<!-- gb area=app pr=2370 -->

The app's icons are redrawn as one set, and Ask and Chat have icons of their own. The Goodboy logo at the foot of the rail is larger.

### Fixed

- Impact's Agents tab now keeps a turn as pinned after you remove the pin, and counts fallback and best candidate turns. <!-- gb area=providers screen=impact pr=2373 -->

## Goodboy v0.41.3

The Board shows what needs you as cards, Ask opens beside the session, and the Lead picks each helper's model.

### New

#### Agents tab in Impact
<!-- gb area=providers screen=impact pr=2345 -->

Impact has an Agents tab: which roles did the agent work, on which models, at which effort and for what cost. Open a role to see its models with their turns, cost and failed turns. Pinned by you is the share of turns on a model you pinned.

The cost counts agent turns only, so it is lower than Spend, which also counts chat and background tasks.

### Improved

#### Needs you cards on the Board
<!-- gb area=sessions pr=2355 -->

A row of cards above the lanes shows each session that waits on you, the oldest first, with the same count as the places rail. A click opens the session at the question, plan or run that needs you. A session with two questions is one card.

The Queue view and the Needs you lane are gone, so each session shows once. Merge 2 in order sits in the In review lane head when approved pull requests have green checks.

#### Ask opens beside the session
<!-- gb area=sessions pr=2337 -->

Ask is a pane beside the page, and it stays while you move between Overview, Runs, Artifacts and Context. Ask in the right rail or ⌘L opens it, and Esc closes it. On a narrow window it lies over the right of the page.

Earlier lists your last five threads, and answers show bold text, code and lists, with agents and files as links.

#### The Lead picks each helper's model
<!-- gb area=agents pr=2342,2346 -->

The Lead picks the provider and model of each helper from the providers you turned on, instead of starting every helper on the first in your order. When its pick cannot run, the helper starts on the best model left and its reason says why. A kept pick shows the Lead's own reason, and a Reviewer prefers a different model family from the helper that wrote what it reads.

A pinned role keeps its pin. A queued helper whose provider went off, ran out or is cooling down starts on another model when its turn comes. A helper you continue keeps its model, and when its provider is cooling down, the message says until when. The model in the message box sets the Lead only.

#### Provider priority in Models
<!-- gb area=providers pr=2348,2329 -->

The workspace's Models settings show Provider order and one Provider priority rule in place of the Skip a provider near its limit switch. By order, your order wins and a provider at 80% of its limit goes after the rest. By load, the provider with the most room left wins. Steps and helpers follow it unless the Lead picked one that can run, and new workspaces start on By order.

Room right now shows how much of its limit each provider used, Never picked lists what a pick can never land on, and Last 5 hours counts the agents on each provider. Open a role to see its candidates right now and the one the rule picks.

#### Workflow steps start on the best candidate
<!-- gb area=workflows pr=2351 -->

Workflow steps pick their model from the same candidates as the Lead's helpers, by your Provider priority, and By load spreads one run across providers. A waiting step moves off a provider that went off, ran out or is cooling down before it starts. A Reviewer step prefers a different model family from the step that wrote the code, and keeps the same family only when nothing else can run.

#### Every run tab in Workflows
<!-- gb area=workflows screen=workflows pr=2354 -->

Workflows has an Every run tab, between Workflows and Saved steps, with what every new run starts with: stops for your OK, the limit, guidance, reply length, the models of the Lead and each role, and parallel agents. It writes the same values as Settings, so a change in one shows in the other.

#### Close branch asks about the folder
<!-- gb area=sessions pr=2336 -->

Close branch in a project's menu is red and asks first, right beside it. A clean branch offers Keep the folder or Remove the folder. A branch with uncommitted changes or commits not pushed keeps its folder. The branch and its pull request stay either way.

New branch sits in the project head, next to Unmount. Unmount waits until the project's branches are closed, and its tooltip says so. Mount a folder is now Mount a project, and every tile shows its diff and run counts without a switch.

#### Quieter marks in pull request activity and notifications
<!-- gb area=review pr=2344 -->

Pull request activity and Notifications draw each event on the quiet mark Activity uses. Failing checks and errors are solid red, a thread that needs you and a warning solid amber, a passing check a bare check. Each age sits in its own time column.

### Fixed

- The Lead now starts helpers on Cursor and Codex reliably. <!-- gb area=agents pr=2356,2357 -->
- The Lead now reads a PDF or any other file attached to your message, and a queued message keeps all its files when you edit it. <!-- gb area=agents pr=2360 -->
- Tasks rows line up across groups, status and priority marks show their meaning on hover, groups head with one status word, and a task title wraps instead of being cut. <!-- gb area=inbox pr=2334 -->
- The session Overview names the ticket the session came from, first on its facts line. A click opens it, and Open in Linear sits in its menu. <!-- gb area=sessions pr=2347 -->
- The Lead sends a shell chore to the right helper, and a Scout reads a pull request's head commit and checks without an Implementer. <!-- gb area=agents pr=2350 -->
- In Models, Older plan runs and Models in older plan runs show only while the workspace has a plan run. <!-- gb area=providers pr=2329 -->

## Goodboy v0.41.2

The agent card names each model an agent ran on and its effort, and the Goodboy mark on the rail opens What's new.

### Improved

#### Agent card shows each model and its effort
<!-- gb area=agents pr=2323 -->

Rest on an agent's role mark in Activity to read its whole story: the task in full, its state with the time, such as Done in 15m or Needs you, asked 3m ago, then one line per model it ran on with the provider's mark and a small effort meter. Its start, tokens and cost close the card.

#### The Goodboy mark opens What's new
<!-- gb area=app pr=2326 -->

The Goodboy mark at the foot of the rail opens What's new. A dot on it says the installed release has notes you have not read, and opening them clears it. The mark now lines up with the bottom edge of the page beside it.

#### Quieter step marks in Activity
<!-- gb area=sessions pr=2322 -->

The session overview, the Activity page and the run page draw each step on a quieter mark. A finished step is a bare check, and only Needs you and Failed are solid discs, so they stand out in a long log.

#### Browser address bar suggests as you type
<!-- gb area=sessions pr=2321 -->

Focusing the address bar lists nothing. Type, and suggestions float under the address row without moving the page: Open, matching tabs and visited pages that match your words, up to six.

Drag the Browser by its address row to place it on the Desk, like the other tools.

### Fixed

- A quick double click on a suggestion in Ask asked the same question twice. One click now asks once. <!-- gb area=sessions pr=2325 -->
- A Board hover card could come back after you returned from a session, sometimes stuck over the rail. It now closes on a click elsewhere or a page change. <!-- gb area=sessions pr=2320 -->
- In Tasks, a source that fails shows its notice inside its own group, under the title, instead of over the group title. <!-- gb area=inbox pr=2321 -->
- Tool heads on a narrow Desk no longer overlap: the title is cut short first and extra buttons fold into More. Terminal keeps Open full page in More. <!-- gb area=sessions pr=2321 -->
- Browser tabs show one selected state, like Terminal tabs, and the console has its own icons. <!-- gb area=sessions pr=2321 -->
- A Browser tab no longer logs a notification permission error in its console when a page loads. <!-- gb area=sessions pr=2321 -->

## Goodboy v0.41.1

An archived session keeps its branch and pull request, and a merged pull request stops offering review moves.

### Fixed

- An archived session showed Not on a branch. Its overview now names the branch and its pull request, with the pull request state. <!-- gb area=sessions pr=2318 -->
- Restore on an archived session brings back the worktree of each open pull request on the same branch, and says why when one cannot come back. <!-- gb area=sessions pr=2318 -->
- Once a pull request is merged or closed, Next stops offering Review the changes, Fix review conversations or a retry for that work. <!-- gb area=review pr=2318 -->

## Goodboy v0.41.0

A session overview that reads top to bottom, a Board that opens on what waits on you, and a Desk that puts your tools beside the session.

This version updates your data in one direction. To go back to 0.40, restore the backup Goodboy made before updating.

### New

#### The Board opens on a queue of what waits on you
<!-- gb area=sessions image=queue pr=2297,2308 -->

The Board opens on Queue, with Stages one click away in its head. Needs you lists every question, permission, plan and failed check across your sessions, oldest first. Click a row or press Enter to open the session where it waits, or put it off with Not now or the S key, with Undo.

Running shows one row per agent with what it is doing right now. Space opens a peek with its last steps and a field to message it.

#### Merge ready pull requests in order
<!-- gb area=review pr=2302,2290,2305 -->

Ready to merge on the Board lists approved pull requests with green checks and proposes an order: the smallest change first, and a branch before the one that builds on it. Tick rows and press Merge 2 in order. Goodboy merges them one at a time, updates the next branch when an earlier merge landed in its repository, and stops at the first one it cannot merge, saying why.

When two sessions change the same file, an Overlaps chip on their rows names the file, proposes which to merge first and offers Message both Implementers. Merge when green in the branch menu hands a GitHub pull request to GitHub to merge once its checks pass.

#### The Desk puts your tools beside the session
<!-- gb area=sessions image=desk pr=2291,2299,2300,2301,2295,2307 -->

Open Terminal, Browser, Scripts, Ask or Monitor from the right rail in a session and the page splits: the overview becomes a column on the left, and the tools fill the rest, up to two columns of two. An agent and its pull request open together, so you can read a failing check while you watch the agent that fixes it.

Close the last tool and the whole overview comes back, with Reopen. Each session keeps its own tools. Leaving parks them, terminals keep running, and coming back brings them back as you left them.

#### Ask the session what it is doing
<!-- gb area=sessions pr=2282 -->

The Ask line at the foot of the overview has two starters, What are you doing? and What is left?, which answer from the session itself at no cost. Any other question is one Ask turn with its cost, and Open in Ask continues it in the Ask panel. From an answer, Message the Implementer queues a message without interrupting it.

#### Send a failed check to a Lead
<!-- gb area=agents pr=2296 -->

A failed check on the overview offers Send to Lead. When one open Lead fits it takes one click, with several you pick one, and with none it reads Start new Lead. The move then turns into a quiet row that says when the Lead has read it, with Edit and Undo. Review comments offer Send to Lead too, with the file, the lines and the replies attached.

#### A terminal per worktree, each on its own port
<!-- gb area=scripts pr=2298,2290,2267 -->

The Terminal panel has one tab per worktree, named after its project. Above the prompt it suggests one command, such as the failing test of a check or the install a changed lockfile needs, with Run or Add to prompt. A command that migrates, deploys or deletes, or that comes from a log, is typed in and waits for you to press Enter.

Terminals and scripts in a worktree get a port of their own, so two worktrees of one repository no longer start their dev servers on the same port. Scripts also finds Make targets, just recipes, Cargo aliases and Python project scripts.

#### Manage a project's worktrees from its block
<!-- gb area=storage image=worktrees pr=2293 -->

Worktrees on a project block lists every worktree of that project, from every session, with its branch, size and state, such as Clean, 2 ahead or Unsaved changes. Remove one from its row with Undo, or press Remove 2 safe to clear only the folders Goodboy can remove safely. New branch adds a worktree to the session you pick.

#### The Context tab shows what each agent receives
<!-- gb area=agents pr=2285 -->

A new card, What Goodboy sends, lists the parts of the shared brief each role gets, each with its size in tokens. Under Context window, each running agent shows how full its context is.

### Improved

#### The session overview reads top to bottom
<!-- gb area=sessions image=overview pr=2284,2276,2292 -->

The overview reads in one order: a short state sentence per project, Needs you, Now, Next, Projects and Activity. Needs you puts the move waiting on you on top with its reason. Now lists the agents at work and what each one does. Next holds up to three moves, and Projects shows one block per project with its branches inside. The tiles and group counts are gone.

Next suggests more: run the failing test of a check, run a script a changed lockfile or migration needs, rerun a check that timed out, ask a quiet Implementer what blocks it, and remove a worktree once its pull request merged. Enter runs the move in front, J and K move between moves, and S puts one off.

#### Failing checks show their log in place
<!-- gb area=review pr=2286 -->

A branch row opens the tab its state names: Checks when a check fails, Comments when changes are requested, Commits for a conflict. Its chip names the first failing check. On Checks, a failing GitHub Actions check shows the end of its log under its name, with Open on GitHub for the rest.

#### Activity has its own page with filters
<!-- gb area=sessions pr=2288,2267 -->

Open activity on the overview opens the full log as a page of its own, and Back returns to the overview. Filter it by kind (Agents, Branches, Checks, Scripts, Context) or by project. Script runs show there with their result and project, and they stay after a restart.

#### Board cards say what the agent is doing
<!-- gb area=sessions pr=2287,2266,2304 -->

A Board card, its hover card, the Now rows and Sessions say what the agent does right now, such as Running pnpm test in payments-api. Each row in Sessions also counts what waits on you in that session.

#### Mount and unmount projects with Undo
<!-- gb area=sessions pr=2289,2309 -->

Mount a folder at the head of Projects adds a folder an agent asked for, a folder of the workspace, or a new one, with Undo. Unmount takes the place of Remove from session, asks whether to keep the files or remove the worktree, and offers Undo.

#### Arrange panels by dragging them
<!-- gb area=app pr=2270,2263 -->

Drag a panel by its head to put it left, right, above or below another, or to swap the two. Move Terminal panel in Search or run does the same from the keyboard, and Reset panel layout puts everything back with Undo. A plan or diff panel shrinks to sit beside the page before it covers it, and the page stays clickable when it does.

#### J, K, Enter and / work in every list
<!-- gb area=app pr=2279 -->

In Chat, Runs, Artifacts, Workflows, Terminal and Monitoring, J and K move between rows and Enter opens the one in focus. The slash key jumps to the search of the list, on any keyboard layout.

#### Leads and their agents stop at your limits
<!-- gb area=agents pr=2262 -->

A Lead with a spend limit runs until it reaches that limit, not until a count of returns. An agent of a Lead has no 30 minute deadline: it waits on a question as long as you need, and reads Needs you after 30 minutes without output. Leads use the same state words as every other row: Running, Needs you, Idle, Stopped and Done.

#### A failed check wakes its Implementer
<!-- gb area=review pr=2281 -->

While a check runs, Goodboy reads its pull request more often, so the result shows sooner. When a check fails, the Implementer working on that worktree gets one message asking for a fix, and nothing is pushed for you.

#### Failed actions keep the row and offer Retry
<!-- gb area=app pr=2261,2272,2273 -->

A one-click action that fails leaves its row as it was and adds one line to the bell with Retry. Several failures of one action fold into one line with a count. A page that fails to load names what it could not load, with Retry and Details, and waiting shows skeleton rows instead of the word Loading.

#### Stop acts at once and offers Continue
<!-- gb area=agents pr=2271,2264 -->

Stop all running agents, Stop run and Stop drafting no longer ask first, and their toast offers Continue for the agents that stopped. Archive run and Remove limit act at once with Undo. The session right click folds its rows into Open and Copy submenus.

### Fixed

- A screenshot dragged straight from a screenshot tool onto a message box attaches again. A file that still cannot be read says why. <!-- gb area=sessions pr=2310 -->
- Write review used to go to the first pull request of the session. It now goes to the one of the branch on screen and names it under the form. <!-- gb area=review pr=2259 -->
- Remove from session in a project menu often did nothing. Unmount now works from the menu and the project head. <!-- gb area=sessions pr=2269 -->
- Mark all as read in the bell clears only the list you look at, and a failed switch of workspace scope keeps the list you had. <!-- gb area=inbox pr=2278,2254 -->
- Impact shows a dash and not loaded for a figure that failed to load, instead of 0. <!-- gb area=app screen=impact pr=2254 -->
- A right-click menu closes the session hover card, which used to cover its submenus. <!-- gb area=sessions pr=2254 -->
- A long menu or popover scrolls inside the window instead of being cut off. <!-- gb area=app pr=2256 -->
- A message sent before a chat finished loading no longer drops the earlier turns, and a failed stop, save or delete keeps your draft. <!-- gb area=sessions pr=2251 -->
- Chat: archiving shows one toast with Undo, the chat below takes the place of the one you archived, and a first visit opens a new chat. <!-- gb area=sessions pr=2258 -->
- Esc twice in the Chat or Ask box stops the reply, as it does in a session. <!-- gb area=sessions pr=2260 -->
- List pages share one head: the title row holds one action, and search, filters and grouping sit in a row under it. <!-- gb area=app pr=2268 -->
- The Goodboy mark at the foot of the rail is no longer a button. Help and What's new open from Help in the menu bar or from Search or run. <!-- gb area=app pr=2275,2306 -->
- Settings no longer shows Typed requests under Models, a switch that changed nothing. <!-- gb area=settings pr=2257 -->

## Goodboy v0.40.2

The live demo runs on the new frame and plays its chapters back to back, and every guide picture shows the app as it is today.

### Improved

#### The live demo runs on the 0.40 app
<!-- gb area=app image=demo-chapter-end pr=2247 -->

The live demo on the Goodboy site now shows the 0.40 frame. When a chapter ends, its result stays on screen for a moment, then the next chapter opens by itself, and the last one leads to Get Goodboy. A finished chapter plays again from its row in the chapter list.

#### Guide pictures show the 0.40 app
<!-- gb area=app pr=2248 -->

Every picture in the feature guide and the README now shows the 0.40 frame, in dark and light. The guide text matches the app again: the Context tab, the welcome inside the Agents step of setup, and Force push under Branch actions.

### Fixed

- In the live demo, Add comment no longer turns into a draft by itself, Approve no longer shows a permissions error, and hints no longer cover the side rails. <!-- gb area=app pr=2247 -->

## Goodboy v0.40.1

A Lead keeps going for as long as your settings allow: no hidden time limit, and no cap on the agents it hands work to.

### Improved

#### A Lead starts as many agents as the work needs
<!-- gb area=agents pr=2244 -->

A Lead can hand work to as many agents as it wants. Four run at once. The others wait under Queued, and each starts by itself when a running one ends. Stop clears the queued ones too.

### Fixed

- A Lead conversation was blocked for good 24 hours after it started, and Retry did nothing. That limit is gone: Retry or your next message brings it back. <!-- gb area=agents pr=2244 -->
- A Lead was refused after 6 hand overs in one turn, or after 10 refused hand overs in a conversation. Both caps are gone. <!-- gb area=agents pr=2244 -->

## Goodboy v0.40.0

A new frame: places on the left, tools on the right, your sessions one key away, and every fix shows its work on the row you clicked.

This version updates your data in one direction. To go back to 0.39, restore the backup Goodboy made before updating.

### New

#### Your sessions moved to Sessions in the top bar
<!-- gb area=sessions image=sessions -->

The sidebar list is gone. Click Sessions at the left of the top bar, or press `⌘B` from anywhere, to find a session by title or project. Pinned sessions come first, then Needs you, Running, In review and Building, each with its count. Arrows move, Enter opens, and Open Board shows finished sessions too.

After the update, a card under Sessions says where your sessions went, with Show sessions. It closes the first time you open Sessions.

The Board still holds every session. Board in the left rail opens it, and stays lit while a session is open: click it to go back to the Board.

#### Places on the left, in one narrow rail
<!-- gb area=app image=shell -->

A narrow rail on the left holds the workspace mark, New, then Board, Tasks, Workflows, Chat, Connect and Impact, with Settings, Report and the Goodboy mark at the foot. It never folds or resizes. An amber number on Board counts the sessions that need you, and a dot on Tasks marks new tasks. New chat sits in the Chat page header.

With an update waiting, the Goodboy mark reads Update and shows the download percent while it downloads. A failed download shows an alert on the mark.

#### Tools open from a rail at the right edge
<!-- gb area=app image=tool-rail -->

The tools rail sits at the right edge of every page: Terminal, Browser, Scripts, Ask and Monitor. A click opens the tool to its left, and the rail never moves. Monitor is now a panel with the ports in use, and Open full page still makes it a page.

Open more tools and they share the space, up to four in two columns of two. `F6` moves between page and panels, `⌘⇧W` closes the focused one, and a button in their heads stacks two tools or sets them side by side. Each session keeps its layout and brings it back. Goodboy saves it in its database, so an older build cannot open the database after this update.

### Improved

#### Fixes show their work on the row you clicked
<!-- gb area=review image=check-row -->

A failing check, a review comment and a failed push show their agent where you clicked. The row reads Starting, then Analyzing or Fixing with the current step and time, with Stop and Open transcript on hover. The line above the tabs is gone, and a dot on Checks or Comments says work goes on while you are elsewhere. While you stay on a tab, rows keep their place.

The result lands on the same row with one action: Cause found with Review fix, Fixed, not pushed with Push, Failed or Stopped with Retry, and No fix found with Analyze again. Review fix opens the proposal under the row with Apply fix.

#### Comment fixes answer on their row
<!-- gb area=review image=fix-run-count -->

Point at an open comment for Fix to fix that comment alone. A ready fix reads Fix ready with Review and Apply, and Review shows the change under the row with Apply, Retry with a hint, Discard and Open changes. Discard throws the fix away and the comment is open again. In the Fix comments drawer, Discard means the same, and parking a comment is Skip.

A batch shows one quiet count above the list, with Stop all, Open transcript and any skipped checks in its menu. Waiting comments read Queued with their place, and when the run ends each comment keeps its result on its row. The board, the session marks and Ask use the same words, such as 2 comments failed.

#### A failed push shows the agent fixing it
<!-- gb area=review -->

The Push failed card shows the agent's step and time with Stop and Open transcript, and no Retry while it works. It then reads Pushed, Stopped or Failed, with one Retry. A stopped fix no longer reads as failed, and the rebase card does the same when its push fails.

#### The Board takes over from the list
<!-- gb area=sessions image=board -->

Rename a session on its Board card, with Retry when the save fails. Up and Down move through a lane, Shift with them selects several, and the bar says how to select. The Board header keeps the one session filter: sort, project and Mark all as read.

#### Narrow windows keep the page in view
<!-- gb area=app -->

In a window narrower than 1100 pixels both rails show icons only, with their names on hover. A narrow tool still sits beside the page, and the Browser lies over it. `⌘⇧W`, `Esc` outside the page or a click beside it closes it.

### Fixed

- Goodboy no longer crashes when a Browser tab opens or comes back before its page has an address. <!-- gb area=app -->
- A plan stays ready to approve while a new Planner only waits for your go, instead of reading Updating. <!-- gb area=agents -->

## Goodboy v0.39.2

A comment that asks for a rework becomes a run, the Lead hears changes to a waiting plan, and every action answers where you clicked.

### New

#### Start a run from a comment
<!-- gb area=review image=comment-run-start -->

A comment that asks for a rework offers Start a run next to Reply. The form opens in the comment pane with the goal written from the comment, a Plan row and the branch. It works for your own notes and for comments from GitHub, GitLab and Bitbucket.

The run is linked to the comment. The comment reads In a run, with the run's state and Open run, and the run's page names the comments it came from. Start with several comments by picking more from the branch, or use Add to the run while it works.

When the fix agent finds a comment is bigger than one change, it reads Needs a run and Start a run is its one main button. Fix N comments counts only the small ones. A reply on the host waits for the push you allow.

#### The Lead closes what it no longer needs
<!-- gb area=agents -->

The Lead can close an agent, skip it or discard it, and does the same with a plan. The Agents list reads Closed by the Lead, Skipped by the Lead or Discarded by the Lead, with the reason, and a discarded agent leaves the list.

When plan approval is Ask first, the dock reads The Lead wants to drop plan v1, with Drop plan v1 next to Approve.

### Improved

#### The plan dock follows the plan
<!-- gb area=agents image=plan-dock -->

A message sent while a plan waits goes to the Lead as changes to that plan. The dock reads Updating plan v1 to v2 and Approve stays off until v2 is ready. When the update fails, it reads Plan v2 failed with Retry plan v2 and Keep plan v1.

The composer on a Lead's page reads Message Lead.

#### Push lists what is new on origin
<!-- gb area=review image=push-check-again -->

When origin moved while you pushed, the card leads with Check again. It lists the commits that are only on origin, with author and subject, then asks Force push anyway or Rebase on their commits. Fix with an agent and Open terminal here start from what origin holds now.

#### Stale rebase cards settle by themselves
<!-- gb area=review image=rebase-dismiss -->

A rebase card that no longer applies settles once the branch is fixed, also after a push or a fetch, and a short line says so. A branch keeps one card, and Dismiss hides it for good. The card sits above the title, so it no longer covers it.

#### Overview branches group by project
<!-- gb area=sessions image=overview-branches -->

With branches from two projects, the Overview board groups them under their project. Each branch tile has the menu of its row in the session rail: dots on hover, right click and Shift+F10. It lists the actions that fit a branch of a project attached to the session, and the tile shows a pointer.

#### Every action answers where you click
<!-- gb area=app -->

Request review, Mark all as read, Restart now, Restore on an archived card, Locate folders and Check again on a tool page now show they are working and report a failure in place, with Retry where one helps.

#### Big sessions open fast
<!-- gb area=sessions -->

The Overview log of a long session loads in pages after the first frame and ends in Show 50 older rows. Opening a session with a very long log is much faster.

#### One note fix at a time on a branch
<!-- gb area=review -->

A fix for a note starts from your working tree and keeps your uncommitted edits. It waits while a ready fix on the same branch is applied or skipped, so fixes land one at a time.

#### Scripts run on the branch you are on
<!-- gb area=scripts -->

The Scripts shortcut, the terminal and Search or run start on the branch, agent or run on screen. On a session with several branches, Search or run asks Run on which branch, with the last used first. The Scripts pane is one list per branch, with Start all services in each branch head.

#### One mark for each session state
<!-- gb area=sessions -->

Each session state draws one icon in the sidebar, the hover card, the collapsed rail, the Board and Search or run. Where Auto meant the Lead, it now says Lead.

#### Reading roles fall back to Cursor
<!-- gb area=providers -->

When Claude and Codex reach their usage limits, the Lead's reading agents run on Cursor. An agent that cannot start lists each connected provider with its reason and points to Models in Settings. The Stopped N processes line no longer names a CLI's own helpers after each turn.

#### Popovers keep a margin from the window edge
<!-- gb area=app -->

Menus and popovers open inside the window and keep 12 pixels from every edge.

### Fixed

- A branch whose pull request was closed without merging reads Closed on the session board, in its own group, instead of Merged. <!-- gb area=sessions -->
- Long text fields keep the caret in view while you type. <!-- gb area=app -->
- A message you send lands just below the page header instead of behind it. <!-- gb area=sessions -->
- Goodboy no longer opens with Goodboy hit an error last time after an update. Queries wait for the database to finish updating. <!-- gb area=storage -->
- Onboarding with an older Claude CLI shows Update needed, with an Update button, and no longer spends a request on the check. <!-- gb area=providers -->
- Installing a CLI with npm falls back to the public registry when your registry is unreachable. <!-- gb area=providers -->
- When GitHub refuses a bug report, Goodboy opens it as a prefilled issue in your browser. <!-- gb area=app -->
- Two security issues, one in how agents run and one in how terminal history is saved, are fixed. <!-- gb area=settings -->

## Goodboy v0.39.1

Cleaner flows: one stop rule for workflows and the Lead, a Plan row to start a run, and fewer buttons on every session page.

### New

#### Fine-tune one run of the Lead
<!-- gb area=agents image=lead-details -->

Fine-tune this run, the last row of the Stops menu on a run, opens the Lead details beside the chat, like Terminal and Browser. Each row says Ask first or Go ahead, in three groups: Agents, Git and publishing, and Project. What you change there holds for this run only.

### Improved

#### One stop rule for workflows and the Lead
<!-- gb area=workflows image=runs-page -->

Stops for your OK, on Runs in Settings, sets how often a new run waits for you: Every step, After the plan or Never. Workflows and the Lead follow the same level. When the two saved levels differ, the row names both until you pick one.

Fine-tune what the Lead does alone opens the Lead's rows under it. When they differ from the level, the row reads Custom with Reset, and picking a level resets them.

#### Stops on a run is a menu of three levels
<!-- gb area=agents image=stops-menu -->

On a Lead's run, Stops opens Every step, After the plan and Never, each with one line on what it does. When the run's details differ, it reads Custom and the menu adds Reset to the level. A run never changes the default for new runs.

#### Run settings read as words on the run page
<!-- gb area=sessions -->

The line under the crumbs reads like a sentence: the state, the spend, then Stops after the plan, Ask first and the limit. Each word opens its own menu, and the action, such as Stop run, sits at the end. The settings panel and its toggle are gone, and a Lead and an agent page show the same line.

#### A Plan row on the start field
<!-- gb area=sessions image=start-suggest -->

New session and Start a run ask for a Plan: The Lead plans it, Follow a workflow or One agent. Follow a workflow picks one and offers Keep its steps as written. The run settings read as one sentence, with Change to open them, and the field says workflow, never preset.

#### Workflows are suggested, not taken
<!-- gb area=workflows -->

When your ask matches a saved workflow, the Plan row says Looks like your workflow, with its name and Use it. The Lead no longer takes it on its own. Use it picks Follow a workflow with that workflow, and its steps may still change. Start as is gone from Settings.

#### Run defaults is now Runs
<!-- gb area=settings -->

The Run defaults page in Settings is called Runs and asks one thing per band: When a run stops for you, Spending, Agents and Guidance. Parallel agents sits in a closed Advanced, and Guidance is one field with Polish. Searching Run defaults, Rules, Workflow rules or Start as still finds it.

The Models row and the Moved to Connections row are gone from Settings: Models is the next page, and Connections sits in the sidebar.

#### Replies and commits in one column
<!-- gb area=review screen=settings/workspace/review-replies image=replies -->

Voice shows a reply preview right under it. Sign replies and Reply wording follow, with the two templates closed until you open them, and Insert puts a placeholder where you type. After a reply and Commits end the page.

Attribution line is now Sign replies, Mark thread as resolved is Resolve the thread, and Edit the posted reply is Update the reply after a squash. Search still finds the old names.

#### Branch cleanup sits in Storage
<!-- gb area=storage screen=settings/app/storage image=storage-branches -->

The branches safe to delete and Recently deleted sit under Worktrees on Storage, for the workspace you pick there, and Check again reads them again. Settings, Branches keeps Naming and After merge.

#### Fewer buttons on a session
<!-- gb area=sessions image=overview-tiles -->

The session head keeps New and one menu with Ask about this session, Pin, Refresh, Archive and Delete. The Overview keeps the Branches, Spend and Time tiles, since Questions and Artifacts count on their tabs. Runs drops its Start a run row, because New starts one, and the agent dock drops its Next row.

New artifact shows only on an empty Artifacts page. On the Board, a card's reason, such as 1 question for you, is now the button that opens it.

#### A quiet Tools rail
<!-- gb area=sessions image=tools-rail -->

Terminal and Browser show no tab count at rest. The count stays in the tooltip, and a dot shows only when a tab changes, no longer while one runs.

### Fixed

- An agent the Lead started says The Lead started this agent in its brief, instead of naming Auto. <!-- gb area=agents -->
- The empty Browser says Type an address, or open a link from a run. <!-- gb area=sessions -->

## Goodboy v0.39.0

A new palette in both themes: blue for what you can press, cyan for what is running, and a light mode without heavy borders.

### Improved

#### Blue for what you can press
<!-- gb area=app image=new-session -->

Start, Push and every other main button are blue now, and so are the switches you turn on, progress meters, the unread dot and the text you select.

Before, the main button was cyan and information was blue. The two have swapped: blue says you can act, cyan says something is going on.

The focus ring has its own stronger blue, so you see at once which field you are typing in.

#### Cyan for running work and information
<!-- gb area=sessions image=overview -->

A running agent, step or run shows a cyan dot or label on the overview, the Board, the top bar and the run page. Notices that only inform, like a closed branch, and open pull requests use the same cyan.

#### Status colors you can tell apart
<!-- gb area=app image=board -->

Red for a failure, green for a step that passed, amber for waiting on you and purple for merged each keep one meaning. A draft pull request is gray instead of violet, so it no longer looks merged.

Labels on a colored button or badge read in white, and on amber in dark ink, in both themes.

#### Agent and workspace colors at one weight
<!-- gb area=agents image=run-page -->

Each agent kind and each workspace keeps its own hue, now at the same lightness, so no glyph or tile shouts over the others. Workspace colors stay clear of the status colors, so a workspace tile never reads as a state.

#### Quieter grays and edges in both themes
<!-- gb area=app image=settings -->

In light, box edges are softer and the black drop shadows are gone. Secondary buttons are white with a quiet edge, and menus float on a light shadow. Fields, checkboxes and pickers keep a firmer edge, so you still find them at a glance.

In dark, the grays are cooler and the glow behind the window is gone.

#### New icons
<!-- gb area=app -->

Every icon in the app is redrawn in one set with softer, rounder lines. Check marks and large icons are drawn heavier, and a selected or starred item shows a filled icon.

#### Counts sit on their icon
<!-- gb area=sessions -->

The counts on the Tools rail sit on the corner of their icon and never cover the label under it, with 9+ past nine. The selected tool is a soft tile instead of a boxed button.

#### Diff and terminal colors from one palette
<!-- gb area=review image=diff -->

Added and removed lines sit on clear green and red rows, the line numbers have their own column shade, and changed words stand out inside a row. Code gets one hue per kind of token.

The terminal draws its colors from the same palette, and Find in the terminal marks matches in amber.

## Goodboy v0.38.1

Runs start their next step when the orchestrator picks a GitHub Copilot model.

### Fixed

- Runs that pick a GitHub Copilot model, or another connected provider, start their step instead of failing. <!-- gb area=workflows -->

## Goodboy v0.38.0

Work folds into Runs: every new run in a session has a Lead that plans the job and starts the agents it needs.

### New

#### Every new run has a Lead
<!-- gb area=agents image=run-page -->

Write what you want done in Start a run and press Start. A Lead plans first, then starts the agents it needs, inside the session where you asked. A preset that fits the ask becomes the Lead's plan, and naming a role with @ still starts that one agent alone.

The run page names the Lead and its state in the crumb row, and the button that ends it reads Stop run.

#### Start a run on a branch
<!-- gb area=sessions image=runs-start -->

The Start a run field has a Branch chip with the session's branches. It reads Any branch until you pick one, and the run works on the branch you picked. A failed start keeps it for Retry.

The header of a branch page has Start a run on this branch, which opens the field on Runs with that branch picked.

### Improved

#### No more Work page or Work switch
<!-- gb area=agents image=board-run -->

The sidebar has no Work page and Settings has no Work switch: what the switch turned on is on for everyone. Every Lead follows its permission rows, and a note you write while its agents work goes in at once. A window left on Work opens on the Board. On a branch, the Work tab is now Runs.

A Board card in Needs you names the run that waits, and its button says what it does: Review plan, Answer the Lead or Open run.

#### Runs say who leads them
<!-- gb area=sessions -->

Each row on Runs says who leads it: a Lead, a Lead that follows a preset, or one agent such as the Implementer. How in Start a run offers Lead, Preset and Agent, and Start as in Run defaults offers Lead with a preset that fits, or Lead.

#### The Auto agent is the Lead
<!-- gb area=agents -->

Models, the Kind chip and Run defaults name the Auto agent the Lead. Run defaults has Lead asks you under Workflow asks you, so workflows can keep asking at every step while a Lead goes on after the plan.

#### Older runs keep their engine
<!-- gb area=workflows -->

A run started before on the orchestrator, a preset or the Auto agent still shows on Runs and picks up with Continue on the engine it started on. An orchestrated row adds a gray older run.

#### Pick from Tasks by source
<!-- gb area=sessions image=task-picker -->

Pick from Tasks lists your open tasks by source, newest first. Tabs on top narrow it to one source and count what matches the search. Each row shows the key, the title, its state and its repo or project. Arrows move and Enter picks. A source that didn't load says so in the list with Retry.

#### Starred folders lead the Projects picker
<!-- gb area=sessions image=projects -->

Projects on the start page opens on Starred, then Recent, the folders your latest sessions worked in, then All projects. The star on a row, or ⌘S on the highlighted row, stars or unstars it. The folder list on the Overview uses the same groups.

#### The Context tab leads with the State
<!-- gb area=sessions image=context -->

The State heads the Context tab in a box with a count of blockers or of steps left, its first sentence and one row per blocker. The Summary card lists Next as numbered steps and Learned as facts. Each group shows three and opens the rest with one Show all.

#### Branch names from the goal's words
<!-- gb area=sessions -->

A new branch is named from two to five meaningful words of the goal, English or Italian, with a ticket id in the goal such as HBL-1528 first. Words like the, for or per are left out.

#### One tile per branch on the Overview
<!-- gb area=sessions image=branch-tile -->

Each branch on the Overview is one tile: its name and project, one state such as Running or Waits for you, a short line with its pull request number and what waits, and at most one button for the next step. The tile opens the branch page, where its changes, commits, checks, runs and questions live.

#### Running ports sit under the branch name
<!-- gb area=sessions -->

The ports a branch runs show next to Not pushed under its name on the branch page: two at most, then a count. A click opens the port, and Ports opens Monitoring on the branch.

### Fixed

- Paste, drop and the paperclip attach images again in New session and in a reply to an agent. <!-- gb area=sessions -->
- An image pasted in chat no longer disappears a moment later. <!-- gb area=sessions -->
- Runs started by a Lead, and the agents it starts, show under their branch on Runs and the board, in older sessions too. <!-- gb area=agents -->
- The pictures of the light mode entry in 0.37.0 show light mode in a dark window too. <!-- gb area=app -->

## Goodboy v0.37.0

Providers and integrations share one home, Connections, and Settings keeps only settings, each one in a single place.

### New

#### Connections in the sidebar
<!-- gb area=providers screen=connections image=connections-door -->

Connections sits in the sidebar after Chat, and in the Go menu. An amber dot on it says a provider or an integration needs you, and its tooltip says why. ⌘K finds it as Connections, Providers or Integrations, and lists each provider and tool by name.

#### Providers and integrations on one page
<!-- gb area=providers screen=connections image=connections -->

Connections shows a tile for every provider on this Mac and every integration of the workspace. A tile says its state in one word, and a provider tile carries its 5-hour and weekly usage. What is not set up waits in a low row under each group, with the step that sets it up.

Refresh checks them all again, and Which model each role uses opens Models.

#### A page for each provider
<!-- gb area=providers screen=connections image=provider-page -->

A provider page opens from its tile with its state, plan and CLI at the top, then Usage, the models in the picker and your account. What works with the provider folds into a closed row at the end. An API key is added in place, and a failed save keeps what you typed.

#### A page for each integration
<!-- gb area=integrations screen=connections image=integration-page -->

An integration page shows the account, the key and when it was last checked, and what the tool does in this workspace. When the key is missing from this Mac, Paste a new key replaces it in place: the key is checked before it is saved, and the connection stays as it is. Slack's page splits into Channels, What agents can do and Signature.

### Improved

#### Settings keeps only settings
<!-- gb area=settings screen=settings/app image=settings-rail -->

The Settings rail groups This Mac and your workspace, and ends with a row to Connections. Updates sit in General, and Git, the built-in terminal, search and experiments move to Advanced. iPhone shows once a phone is paired, and Models is a page of the workspace.

A link to the old Providers or Integrations pages, from a notification or a restored window, opens the same provider or tool in Connections.

#### Every setting in one place
<!-- gb area=settings image=branches -->

The branch prefix and name template sit in Branches, under Naming. The attribution line joins Replies, secrets found in saved scripts sit on Permissions, and Suggest cleanup after is the last row of Storage, Worktrees. Backup has Export and Import bands, and deleting data or disconnecting sits in a Danger zone.

#### Run defaults in three bands
<!-- gb area=settings image=run-defaults -->

Run defaults reads as New runs, Agents and Guidance, with rows in place of chips. New runs holds what workflows and the Auto agent ask you, Start as, the Limit on spend and a line to Models.

#### Models on one grid
<!-- gb area=settings image=models -->

Every role and task on the Models page sits on one grid: name, job, model, effort and source line up. Each group has its own band, and the first line points to Connections for accounts and usage.

#### Search finds the setting
<!-- gb area=settings screen=settings/app -->

Search settings lists the rows that match, each with its page and band. Pick one and the page opens on that row and lights it. ⌘K lists settings by name too.

#### Asks you reads in groups
<!-- gb area=agents image=v1-lead-permissions -->

The Asks you panel of a Lead opens with one line of what the Lead asks you before, then its rows under Agents, Git and publishing, Project and Finish. A row you changed is marked Changed, with Reset beside it, and the option in use stands out from the others. The four fixed rules sit quietly at the end.

#### A clearer light mode
<!-- gb area=app image=v1-overview theme=light -->

Light mode separates the page, the sidebar and cards by tone, with darker secondary text and an amber that no longer looks red. The picked option of a switch such as Light, Dark or System is raised and outlined, so it reads at a glance.

#### A solid session head
<!-- gb area=sessions -->

The session head no longer blurs what scrolls under it. It is solid, so the conversation never shows through its controls.

#### Reset and errors on the row
<!-- gb area=settings screen=settings/app -->

A setting that differs from its default has its own reset, on This Mac pages too. A save that fails puts the old value back and says so under the row, with Retry, instead of a toast.

## Goodboy v0.36.0

Work brings the Lead and asks you answer as rows, the Overview ends with the full log, and commit edits use git words.

This version updates your data in one direction. To go back to 0.35, restore the backup Goodboy made before updating.

### New

#### Work and the Lead
<!-- gb area=agents screen=settings/app image=work-page pr=2229 -->

Turn on Work (experimental) in Settings, under Experiments, and the agent that leads a run is called the Lead. A Work section in the sidebar lists every Lead of the workspace, filtered by All open, Needs you, Working and Finished, and a row opens it in its session.

Start work opens one composer from Work, a session, a branch row or the palette, with the session, project and branch filled in from where you started.

The Lead reads a note you send while its agents work, and its state reads Working, Waits for you, Resting, Stopped or Finished.

#### Choose what the Lead asks you
<!-- gb area=agents image=permission-rows pr=2229 -->

Asks you opens one row per decision: approve the plan, start agents that read or write, push a branch, open a pull request, add dependencies, change protected files, add a project and close the work. Start from Every step, After the plan or Never, for this Lead or as the workspace default, and Use default puts a row back.

Force push always asks, merge is always yours, and agents never push: Goodboy pushes what they committed.

#### Answer asks above the composer
<!-- gb area=agents image=push-ask pr=2229 -->

A row set to Ask waits above the composer, one at a time: Push or Don't push, Open the pull request, Allow a dependency or a protected file, or Do it without. A pull request waits until its branch is pushed.

An agent that needs a dependency or a protected file you have not allowed stops before it starts and asks you. A change that touches them anyway is not pushed.

#### What went in to an agent
<!-- gb area=agents image=went-in pr=2229 -->

An agent page lists what it was given when it started: the notes, artifacts, guidance and images that went in.

### Improved

#### The full log at the end of the Overview
<!-- gb area=sessions image=overview-log pr=2229 -->

The Overview ends with the Log, always open and drawn with the same trace as the Agents rail. Open the full log scrolls down to it, and the Log drawer is gone.

#### One status mark per sidebar row
<!-- gb area=app image=sidebar-marks pr=2229 -->

Every sidebar row shows one mark in one column: needs you or failed first, then running, then unread. Icon buttons and rail icons share one stroke.

#### Marks that match across pages
<!-- gb area=review image=files-rail pr=2229 -->

Files carry one status letter in the tree, All files and the diff header, green for added and red for deleted. Terminal and Browser counts sit at the icon's corner, and tab and bell counts look like the sidebar's.

#### A tidier Context tab
<!-- gb area=sessions image=context-tab pr=2229 -->

Every Context card has one head row with its title, count and one action, on one edge. Projects and Linked no longer scroll over the status line, and Linked history reads History with its count.

#### Git words for commit edits
<!-- gb area=review pr=2229 -->

Commit history says Reword, Drop commit, Fixup and Squash, and marks a commit Reworded or Dropped on Apply.

Other actions say what they do: Undo restore, Undo force push, Resend approval, Restore this run, Remove from session and Dismiss.

#### Start next steps without asking
<!-- gb area=sessions pr=2229 -->

Autopilot in the session menu is now Start next steps without asking, and Ask before starting each step turns it off. The menu and the hover card show the state as Asks you.

### Fixed

- A row for work not on a branch shows only while something there is live, not for work that already finished. <!-- gb area=sessions pr=2229 -->

## Goodboy v0.35.1

Every session page shares one head, details open as crumbs, the run page lists its agents on the left and Changes sits on the branch page.

### New

#### An Agents rail on the run page
<!-- gb area=agents image=agent-page pr=2227 -->

The run page has an Agents rail on its left, with the count in its header and the activity trace of every agent. Click a row and that agent opens in the centre, with the rail still beside it.

#### Ask in a side panel
<!-- gb area=sessions pr=2227 -->

Ask, in the session head, opens as a panel beside the page, so you can ask about the session while you read it. The same button closes it.

### Improved

#### One head for every session page
<!-- gb area=sessions image=overview pr=2227 -->

Every session page shows the same head: the title, New, Ask, pin and refresh, with the tabs Overview, Runs, Artifacts, Questions and Context under it. A session with exactly one branch adds Changes at the end.

Overview opens on tiles for branches, questions, artifacts, spend and time, then a board of the branches grouped by state.

#### Crumbs and a back button below a tab
<!-- gb area=sessions image=artifact-page pr=2227 -->

A branch, a pull request, an artifact or a run keeps the session head and shows crumbs in place of the tabs, with a back button to the page above. Esc goes one crumb up, and a long trail folds its middle into a menu.

#### Changes on the branch page
<!-- gb area=review image=branch-changes pr=2227 -->

The branch page tabs are Conversation, Changes, Commits, Checks, Work and Comments. Changes keeps its files in a rail on the left of the diff, switched between Changed and All files, and All files takes the place of the Explore panel.

#### One head on the run page
<!-- gb area=agents image=run-page pr=2227 -->

The run page has one head: the crumbs, the run's state and its controls, with Pause run and Stop there while a workflow runs.

#### A wider transcript that scrolls smoothly
<!-- gb area=agents image=run-page-agents-rail pr=2227 -->

The transcript sits in a wider centred column. Rows load ahead of view, so scrolling no longer jumps.

#### Terminal and Browser docks share one frame
<!-- gb area=sessions image=terminal-dock-rail pr=2227 -->

The Terminal and Browser docks share one header and tab strip, and the tools rail sits on the dock's left edge. Each dock has Open full page, and Dock on the full page puts it back.

#### Buttons by intent, with plain names
<!-- gb area=app pr=2227 -->

Rebase and force push read as caution. Removing a worktree, deleting a branch, discarding changes and Stop read as destructive. A row or a header has at most one filled button.

Actions say what they do: Rebase on their commits, Abort rebase and Restore stashed files replace the old wording.

### Fixed

- The Browser dock shows its page at the right place and size at any app zoom, not only at 100%. <!-- gb area=sessions pr=2227 -->
- Saved places from older versions reopen as they were, and a saved Explore file opens on Changes with All files. <!-- gb area=app pr=2227 -->
- A long file tree switched between Changed and All files and back keeps scrolling and updating. <!-- gb area=review pr=2227 -->
- An Auto run that started no agents shows as running or failed on the Overview board. <!-- gb area=agents pr=2227 -->
- A reply with a mistyped outcome marker shows in full, and the marker no longer leaks into the outcome line. <!-- gb area=agents pr=2227 -->

## Goodboy v0.35.0

Pull requests get an overview with faces and a rail, pages share one title band, the browser gains a console and width presets, and launch is faster.

This version updates your data in one direction. To go back to 0.34, restore the backup Goodboy made before updating.

### New

#### Images and video in pull request bodies
<!-- gb area=review pr=2224 -->

Images, collapsible details and video in a description or a comment show in place. Avatars load through the app, and a sign-in token goes only to the attachment host of its own tool.

#### Browser console and network rows
<!-- gb area=sessions pr=2224 -->

The Console button after More, or `⌘⇧J`, opens a console under the page. It lists what the page logged with its errors, and the requests that failed. Send to the agent puts both lists on the message box as one file.

#### Browser width presets
<!-- gb area=sessions pr=2224 -->

Develop holds Desktop, Tablet and Phone. A preset shows the page at that width and sends a matching user agent, so a site answers as it would on that device. A closed tab forgets its preset.

#### Send a browser page to an agent
<!-- gb area=sessions pr=2224 -->

`⌘⇧S`, or Send to the agent under More, puts the text you see on the page on the message box as a chip. Nothing goes to the agent until you send the message.

### Improved

#### A pull request overview with a rail
<!-- gb area=review image=pr-overview pr=2224 -->

The overview is a reading column and a rail. The column holds the merge verdict, the description in a card and a timeline folded into groups, each person with a face. The rail lists Reviewers, Checks, People and Linked issues.

GitLab and Bitbucket merge requests get the same rail and the same folded timeline.

#### The Terminal page drops its title band
<!-- gb area=sessions image=terminal-page pr=2224 -->

Close sits in the top row and Dock joins the tab row, after Change folder and the port. The page keeps its name for screen readers and gives the room to the terminal.

#### One title band for every page
<!-- gb area=app pr=2224 -->

Every page opens on the same 48px band, with underlined page tabs and a centred reading column. Text passes under a frosted pinned row, and the review pane uses the same comment body and person chip as the pull request page.

#### Links, files and folders open in one place
<!-- gb area=app pr=2224 -->

A link in text, a file, a folder, a plan and a report open through one router that follows the Links setting. A click with a modifier key keeps its meaning, and a failure to open says so.

#### Pull request actions show their result in place
<!-- gb area=review pr=2224 -->

An action runs once per pull request. A second press waits, and the result shows on one line with Retry, with no toast on top.

#### A faster launch with skeletons
<!-- gb area=app pr=2224 -->

The shell shows as soon as the workspace is known, with skeletons for what has not loaded. Launch reads run together, sessions load light rows first, and the browser stops polling while nobody looks at it.

### Fixed

- Focus returns to the rail button that opened an overlay once it closes. <!-- gb area=app pr=2224 -->
- A launch that fails while you switch workspace restores the shell instead of leaving it half loaded. <!-- gb area=app pr=2224 -->

## Goodboy v0.34.0

The browser shows each page by its title, finds text in it, suggests from your tabs as you type and opens local files beside the session.

This version updates your data in one direction. To go back to 0.33, restore the backup Goodboy made before updating.

### New

#### Open local files in a browser tab
<!-- gb area=sessions pr=2202 -->

Type the path of a local page, image or PDF in the address, after ⌘L or in ⌘K, and it opens in a tab beside the session. The tab takes the page's title, and Reload reads the file again.

The page reads only the files in its folder and the folders under it. Opened from your home folder, Downloads, Documents or Desktop, it reads only itself and its styles, scripts and images. A missing file, a folder or another kind of file says why under the address.

#### Find in page
<!-- gb area=sessions pr=2203 -->

⌘F opens a find bar under the address row while the browser is on screen. It says Found or Not found, Enter and ⇧Enter step through the matches, and Esc or Done clears the highlight.

#### Suggestions as you type an address
<!-- gb area=sessions pr=2203 -->

The address is a command field. A word finds a tab of any session, a project pin or a page this session visited, and words are never searched on the web. Enter opens beside the session, and ⌘Enter opens your own browser.

#### Browser keys
<!-- gb area=sessions pr=2203 -->

While the browser is on screen, ⌘T opens a tab, ⌘W closes the shown one, ⌘⇧T reopens the last you closed, ⌘⇧[ and ⌘⇧] step through the tabs and ⌘D pins or unpins. Elsewhere these keys keep their other meaning, and each one can be changed on the shortcuts page.

On macOS, the browser keys and ⌘K work after you click into a page too.

#### Web links open beside the session
<!-- gb area=sessions pr=2204 -->

A web address in a terminal, a port chip and a running service's port open beside the session, on the tab already showing that page when there is one. Rest on a link to see where a click goes.

Settings → App → General → Open with → Links picks In Goodboy or In your browser. ⌘-click always opens your own browser.

#### Inspect in Safari
<!-- gb area=sessions pr=2203 -->

On macOS, Inspect in Safari under More makes the shown tab visible in Safari's Develop menu, to see why a page renders differently here.

### Improved

#### The address shows the page title
<!-- gb area=sessions image=address pr=2203 -->

The address row shows the page as its icon, title and host. Click it or press ⌘L to see the full address and type a new one, and Esc puts the title back. More holds Open in your browser, Open as page, Copy address, Duplicate and Close tab.

While a page loads, a thin line runs under the address and Reload becomes Stop. Back and Forward turn off when there is nothing behind or ahead.

#### The tab list puts pins first and marks sleeping tabs
<!-- gb area=sessions image=tab-list pr=2204 -->

The project's pins come first, then the tabs of this session. A tab hidden for 10 minutes sleeps, and carries a sleep mark. The list folds to a rail of site icons, and opens as that rail in a narrow pane.

#### The Browser page drops its title band
<!-- gb area=sessions image=browser-page pr=2203 -->

The Browser page goes straight from the trail to the address row and the page. Beside the session, at the right of the trail, puts the browser back next to the work, and New tab is the last row of the tab list.

#### A menu over a page shows what it hides
<!-- gb area=sessions pr=2204 -->

When a menu, dialog or tooltip crosses a browser page, the page shows its icon, title, host and the reason it is hidden, instead of a blank box.

### Fixed

- An error line under the browser address no longer hides the tabs below it. <!-- gb area=sessions pr=2202 -->

## Goodboy v0.33.2

Every message box holds its model picker, ⌘R reloads what you're looking at, and Runs puts live work first.

### Improved

#### The model picker in every message box
<!-- gb area=agents image=composer pr=2208 -->

Every box that talks to an agent has one look, with the model picker beside Send: the agent and Auto pages, Chat, Ask, Start a run and New session. The Settings line above the box no longer has a model picker of its own.

Attached files sit above the text in every box, with the same file count under it.

#### ⌘R reloads where you are
<!-- gb area=app pr=2195 -->

⌘R reloads the browser tab when the browser has your keyboard or your last click, and refreshes the session on a session page. It never reloads the whole window. Reload Goodboy moves to ⌘⇧R in the View menu, and Refresh session now uses ⌘R.

#### Runs puts live work first
<!-- gb area=sessions pr=2219 -->

By branch lists the branches that need you first, then the running ones, then open branches by latest activity. No branch follows the same order instead of sitting last. Branches whose pull requests are all merged or closed, or whose worktree is gone, fold under one Finished row at the bottom, and Show opens it.

Finished runs read in lighter text, and archived runs no longer show on Runs. The run page still restores them.

#### The browser pane widens to the window
<!-- gb area=sessions pr=2194 -->

The browser pane beside a session drags as wide as the window allows, past its old limit of 1000 pixels. It opens at 720 pixels and keeps the width you choose.

### Fixed

- Dropping an image on the agent page lands in its message box again, instead of asking you to drop the file on a message box. <!-- gb area=agents pr=2208 -->
- Approving a plan from Auto starts Build, and a second approve no longer starts a second implementer on the same plan. <!-- gb area=agents pr=2217 -->
- A passkey sign-in in a Browser tab shows a notice with Open in your browser, instead of a page stuck on its passkey step. <!-- gb area=sessions pr=2197 -->

## Goodboy v0.33.1

Goodboy stays open when a browser tab has no address yet.

### Fixed

- Goodboy no longer crashes at launch, or while it is open, when a browser tab has no address yet, for example a tab restored at launch. <!-- gb area=sessions pr=2210 -->

## Goodboy v0.33.0

Every section opens as a page in one place, Settings sits beside the sidebar, and Terminal and Browser dock on the right of every screen.

### New

#### Terminal and Browser in the right dock
<!-- gb area=sessions image=right-dock pr=2191 -->

The right rail shows on every screen of a workspace. On a session page it holds Explore, Context, Ask, Agents and Scripts, and Terminal and Browser sit at its foot everywhere. Each opens a dock beside the page: on a session it shows that session's terminal or tabs, anywhere else the workspace's. The rail buttons count running terminals and open tabs.

Open as page in the dock header grows the dock into a page, and Dock in the page header puts it back on the same tab. The dock stays open as you move between sessions, the Board and other pages.

### Improved

#### Board and the sidebar
<!-- gb area=app image=sidebar pr=2184,2186,2191 -->

The sidebar lists New session, then Board, Tasks, Workflows, Chat, Impact and Monitoring, then your sessions. The first row and its page are called Board, and Search or run still finds it by Sessions. Monitoring is a row with its count of ports in use, and the Terminal, Browser and Monitoring tiles are gone.

The Go menu of the macOS menu bar and Search or run list the same pages in the same order, and Browser is in both.

#### Settings, Help and Report a bug in the sidebar foot
<!-- gb area=app image=help pr=2187 -->

The foot of the sidebar holds Settings, then the Goodboy line with the version and a bug icon for Report a bug. The folded sidebar shows the same three. A click on the Goodboy line opens Help, which has two tabs, Guide and What's new, with Sponsor on GitHub at the top.

The menu that used to open from the Goodboy line is gone. Keyboard shortcuts lives in Settings, Shortcuts, and Pair an iPhone in Settings, iPhone.

#### Settings as a page
<!-- gb area=settings screen=settings/app image=settings-page pr=2188 -->

Settings opens as a page beside the sidebar, like every other page, with Back to app and a trail at the top. Its sections sit in their own rail with Search settings in the first row, and the rail folds by itself on a narrow window. The sidebar stays live: any row leaves Settings in one click, and Settings is lit in the foot while it is open.

#### The sidebar toggle in the top bar
<!-- gb area=app pr=2181,2188 -->

The sidebar toggle is the first control of the top bar, above the column it folds. The toggle and `⌘B` work on every page, Settings included, and only they decide whether the sidebar stays folded: a new session no longer opens it. Every page rail folds from the top left of its first row, with Hide or Show and the rail's name.

The arrows read Back and Forward, and the search field reads Search or run, the same words as in the menu bar and the Guide.

#### The session pages rail
<!-- gb area=sessions image=session-pages pr=2183 -->

The rail beside a session lists its pages, Overview, Runs, Artifacts and Questions, with the same counts, dots and tooltips whether it is open, folded to icons or shown from the sidebar. Hide session pages folds it, and folded it keeps More session actions at its foot.

#### One page at a time, and drawers that wait
<!-- gb area=sessions pr=2189 -->

Tasks, Chat, Workflows, Impact, Monitoring, Notifications, Settings and Help open in the same place, over the page they replace. A session drawer such as Context or Ask waits hidden while a page is open, and comes back as it was, with its draft and its scroll.

`Esc` and `⌘W` act on the page you see, never on a hidden drawer. A drawer shortcut on a page leaves the page and shows its drawer.

#### Menus of five rows
<!-- gb area=app pr=2182 -->

Menus with a fixed list of actions keep to five rows. The Go menu lists Back and Forward, then Board, Tasks, Workflows, Chat, Impact, Monitoring and Notifications, then Show or Hide Terminal and Show or Hide Browser.

#### Control and backtick shows the Terminal dock
<!-- gb area=sessions pr=2191 -->

Control and backtick shows or hides the Terminal dock on any screen, and `⌘⌥T` does the same. It used to open the Terminal page. Open as page in the dock still gets you there.

### Fixed

- Help, What's new, Notifications and New workspace light their own control, so the open session's row no longer reads as the current place. <!-- gb area=app pr=2186 -->

## Goodboy v0.32.1

The Auto push card shows each push and how it ended, browser tabs run real sites, and the newest Claude Fable joins the model list.

### New

#### Claude Fable 5.2 in the model list
<!-- gb area=providers pr=2178 -->

Claude Fable 5.2 is in the Claude catalog, with a 1M context window and every effort from low to max. Cursor offers the same family, priced like the Claude row.

Cursor also accepts the fast Opus 5.5 models and Grok 4.7 at low, high and xhigh effort.

### Improved

#### The push card shows its run and its result
<!-- gb area=agents pr=2169 -->

Force push on an Auto card now answers in place. The button reads Pushing at once and takes no second click. When the push ends, each branch gets its own line: pushed with Put back, Not pushed, or the reason it failed with Retry push.

The card and the agent's result chip use the same words, and a failed push shows on the card instead of in a toast.

### Fixed

- A force push in flight shows as Pushing after a reload and in a second window, and one cut short by Goodboy closing offers Retry push. <!-- gb area=agents pr=2171 -->
- Sites whose menus or sign-in pages didn't work in a browser tab now do, and sites that served an old version of their pages serve the current one. <!-- gb area=sessions pr=2180 -->
- The Browser page shows the live tab again, instead of the address row over an empty area. <!-- gb area=sessions pr=2180 -->

## Goodboy v0.32.0

A browser opens beside your session, the side slot keeps the drawer it replaced, and Auto picks the narrowest role that fits.

This version updates your data in one direction. To go back to 0.31, restore the backup Goodboy made before updating.

### New

#### A browser beside your session
<!-- gb area=sessions image=browser-pane pr=2155,2162,2163,2168 -->

Browser in the session tools opens a pane in the side slot, beside the work. It has an address row with Back, Forward, Reload and Pin to the project, a strip of tabs and a list of the session's tabs. A bare host opens on https, localhost on http, and words are refused. Nothing goes to a search engine.

Tabs belong to the session and come back after a restart at their address. Pin a tab to the project and it shows in every session of that project. A page in a tab reaches no Goodboy command, a popup opens as a tab in the same session, and downloads are refused.

#### The Browser page and its tile
<!-- gb area=sessions image=browser-page pr=2157,2164,2167 -->

Browser in the sidebar opens one page with every tab of the workspace, grouped by session, then the pins of each project. Pick a tab to show it there, without opening its session first. The tile counts the open tabs, and the trail at the top goes back to the session. A reload returns to the same tab.

Open as page in the pane moves the live tab to the page, and Back beside the session moves it back. The page keeps its place, scroll and half typed form, and nothing reloads.

#### Open servers and links in the browser
<!-- gb area=sessions pr=2166 -->

The port chip of a terminal tab and the port of a running Service open `http://localhost:<port>` in the session's browser, or show the tab already on that server. A plain click on a web link inside a session opens it beside the work. Cmd-click (Ctrl-click off macOS) opens your own browser. Resting on a localhost link shows a card with the tab title and what a click does.

`⌘L` focuses the address row while the pane or the Browser page is on screen, and stays Ask about this session everywhere else. `⌘K` lists the session's tabs and puts Open first for a typed address: a scheme, a localhost name, a port or a path. A bare word such as plan.md stays a search.

#### Browser profiles per workspace
<!-- gb area=sessions pr=2165 -->

On macOS 14 and later, sign-ins in one workspace never show in another: each workspace keeps its own cookies and site data. On macOS 13 every workspace shares one store. Goodboy runs one workspace's tabs at a time, across windows. Switching workspace closes the other one's tabs. They stay in the list and reopen at their address when you show them.

#### Hidden tabs sleep, and four stay live
<!-- gb area=sessions pr=2161 -->

A tab hidden for 10 minutes closes its page and frees the memory. It keeps its address and title in the list. More than four live tabs in a window closes the one hidden longest. A tab you are looking at never closes. Show a closed tab and it reopens at its last address.

### Improved

#### The side slot keeps the drawer it replaced
<!-- gb area=sessions image=slot-waiting pr=2156,2159 -->

A drawer that opens in the side slot no longer throws away the one it replaced. That one waits in a chip at the left of the drawer head. Esc, the close button or `⌘⇧W` (Close the Drawer in the File menu) brings it back, and a tool keeps its state while it waits. A third open drops the oldest.

The session tools column names its two groups, Read and Work, and marks the tool waiting behind the slot with a ring.

#### Terminal, Browser and Monitoring share one row of tiles
<!-- gb area=app image=side-tiles pr=2157,2164 -->

The sidebar gives each tool a 48px tile with a count or a warning dot, in one row under the doors, instead of a row each. The sessions list keeps its height. New terminal sits on the Terminal page, in the palette and in the menu, no longer on the sidebar row.

#### Auto picks the narrowest role that fits
<!-- gb area=agents pr=2158 -->

Auto reaches for a CI fixer when a check is red, a Scribe for pull request text, a Tester for tests and Docs for the README or changelog. The Implementer is the fallback for code changes.

A new Implementer child whose task fits a narrower role is refused once, with the role named. Auto can resend it with a reason, and the child page shows "Why not Tester" under why Auto chose Implementer.

#### Sticky headers blur what scrolls under them
<!-- gb area=app pr=2154 -->

The pinned back row and the status bar of a report, plan or wireframe frost the page that passes under them, instead of drawing a shadow. They keep even padding top and bottom, and the text stays readable under the blur. With reduced transparency on, they are opaque.

### Fixed

- An empty Needs you card on a session Overview no longer leaves a gap, so Running sits right under the summary. <!-- gb area=sessions pr=2151 -->
- The Projects card of a session shows branch counts, the Rebase all line and the Next row once every branch is read, all at once instead of branch by branch. <!-- gb area=sessions pr=2153 -->

## Goodboy v0.31.14

Auto decides on every child that comes back, continues, messages or stops its children, and you can message an Auto child.

### New

#### Auto children return a report and one request
<!-- gb area=agents pr=2146,2148 -->

A child of Auto that can't finish does what it can and returns its report with one request: a shell, a writer, another role, a decision or you. It no longer ends blocked with no shape.

Auto gets the return at once, while the other children keep running, and decides on each one: continue it, replace it with another child, or release it. Repeated returns are capped and hand the tree back to you.

#### Auto continues, messages and stops its children
<!-- gb area=agents pr=2149 -->

Auto can continue a child with new instructions, send it a message that runs as its next turn, or stop it. A stopped child keeps its work.

A message you type on an Auto child continues its work inside the tree, in its role and on the model Auto picked, so the answer reaches Auto in its next delivery. A child of a finished tree keeps a plain turn.

### Improved

#### A returned Auto child reads Idle
<!-- gb area=agents image=child-returned pr=2145,2148 -->

A child that came back with a request reads Idle with "Returned to Auto" and its request while Auto decides, then Done once Auto continued, replaced or released it. It no longer reads Blocked, Failed and Needs you at once.

Failed is kept for a real error and always comes with a sentence instead of a code.

### Fixed

- History drafts and report evidence list commits against the branch's configured base, so the commits and the count beside them agree. <!-- gb area=sessions pr=2142 -->
- On GitLab and Bitbucket, the pull request activity shows the comments line even when the pull request detail doesn't load. <!-- gb area=review pr=2143 -->
- A running process follows a branch renamed more than once to the right branch, even when an old name is recreated. <!-- gb area=scripts pr=2144 -->

## Goodboy v0.31.13

The Branch page ranks what blocks the merge and gathers its runs, questions and artifacts, and every process names the branch it runs on.

### New

#### A Work tab on the Branch page
<!-- gb area=review image=work-tab pr=2132,2141 -->

The Branch page has a sixth tab, Work: the runs, questions and artifacts of that branch in one place, with or without a pull request. The three sections line up in one grid, answered questions fold with their answer, and the tab count shows what waits for you, a run and the question it waits on counted once.

Open branch on Runs, Questions and Artifacts lands on Work, and Back from a run or an artifact opened there returns to Work.

#### Processes know their branch
<!-- gb area=scripts pr=2136,2127 -->

Shells, scripts and agent processes remember the session, agent, run and branch they started on, and keep that branch when the worktree switches. In Monitoring, Opened by is a chain of links back to each of them.

The Branch page shows Running here, the ports open on that branch with what opened them. All ports of this branch opens Monitoring filtered to it.

#### Terminal rows show the last command
<!-- gb area=scripts pr=2136 -->

A zsh terminal row reads the command that is running, or how the last one ended, such as pnpm test failed, exit 1. Your own shell files stay untouched, and Settings, General, Built-in terminal turns it off.

### Improved

#### A merge box that ranks what blocks the merge
<!-- gb area=review image=merge-box pr=2133,2141 -->

The Pull request tab opens on one merge box. A verdict answers whether it can merge, with the next steps under it in the order the branch header takes them, then one row per thing that holds the merge, worst first, each opening where it gets fixed. What passes folds into one quiet line.

The side column lists reviewers, then review apps under Bots with one word each, linked issues and the author. A long description folds after five lines.

#### Activity filters and one row per review app
<!-- gb area=review pr=2135 -->

Activity filters by All, People, Bots, Pushes and Checks, each with its count, and a filter with nothing in it is not offered. Pushes in a row by one author fold into one row.

Each review app gets one row with its verdict, such as 1 issue, and its summary folds behind Show summary.

#### Counts on every branch tab
<!-- gb area=review image=branch-counts pr=2126,2130,2139 -->

Every branch tab shows its count again in faint ink, with color only for what needs you: open comments, changed files with lines added and removed, commits and checks. The Files toggle on Changes reads the same number.

On Comments, Open and Resolved sit side by side with their counts, and bot comments preview as plain text.

#### Headers step aside while you read
<!-- gb area=app pr=2129,2134 -->

Scroll down a page and its header slides away, then comes back on a small scroll up, at the top, or when you change tab. The back row stays pinned, and a soft shade marks where content passes under it.

Every page and drawer with a scroller works this way. The composer stays where it is, and new messages never move the header.

#### Monitoring and Terminal keep their place
<!-- gb area=scripts pr=2127 -->

Monitoring keeps its search, its open folds and its scroll position when you leave and come back, and Terminal keeps its Archived fold. Monitoring can show one branch, with a chip that clears it.

### Fixed

- A message you type to an Auto helper keeps that helper's role and tools, and runs on the model Auto picked for it. <!-- gb area=agents pr=2128 -->
- A running agent never reads as finished, so the Runs header and its rows agree. <!-- gb area=workflows pr=2137 -->
- A review app on GitHub is listed under Bots instead of among the reviewers. <!-- gb area=review pr=2133 -->
- The Comments tab, the merge box and the activity show the same number of open threads. <!-- gb area=review pr=2135,2139 -->
- The Bots filter in the activity counts the review app rows it lists. <!-- gb area=review pr=2139 -->
- Reviewers show a short placeholder while they load instead of Nobody asked yet. <!-- gb area=review pr=2133 -->
- Opening a branch keeps the grouping you chose on Runs, Questions and Artifacts. <!-- gb area=workflows pr=2132 -->
- Plans that fail to load on Artifacts show Retry instead of loading forever. <!-- gb area=artifacts pr=2132 -->
- A relative time such as 40m ago stays on one line. <!-- gb area=app pr=2141 -->

## Goodboy v0.31.12

Every session page, run and agent reads the same way: one page, one dock, one word per state, and an error that says what to do next.

### Improved

#### One page for every agent
<!-- gb area=agents image=one-page-per-agent pr=2119 -->

Every door to an agent or a step lands on its page, in every kind of run. The page says who the agent is, why it started, its brief and what came back, and its composer targets that agent. The panel beside a chat reads Steps and keeps the error a Failed here points at.

A failed Auto child has one Retry, in the dock. Chat cards are named by noun, and Earlier in this reply folds only what is off screen.

#### One dock for every conversation
<!-- gb area=sessions image=one-dock pr=2114,2103 -->

Session, agent, step and Auto conversations share one dock joined to the box. Permission asks and questions read one at a time, with a record left in the transcript, and Failed, Stopped and limit states read there too.

One labeled Stop names what it stops, such as Stop Auto and 2 agents. A message sent over an open permission ask denies it, with the text as the reason.

#### One word per state
<!-- gb area=sessions pr=2118 -->

Every state reads one word from one table, in the glance, rows, tails, the sidebar and the Agents panel. An error reads Failed, a limit reads Paused, and a stopped Auto or agent reads Needs you with one sentence.

An Auto that stopped replying raises the same sidebar mark, banner and dock badge as a failed agent. In Overview, one Auto is one block, with its agents folded under it.

#### Every run has one page
<!-- gb area=workflows image=every-run-one-page pr=2116 -->

Preset and orchestrated runs share one head and one step list, and a step opens as its own page for both. The run page reads the step state in one word, and step verbs sit in the step head.

The Runs list groups by branch or by state, renames a row in place and says what each run needs. The Agents panel reads top down, and a folded parent says 1 of 2 helpers failed.

#### A blocked step reaches you
<!-- gb area=workflows image=blocked-step-reaches-you pr=2122 -->

A halted step raises Needs you in Sessions, Overview and the glance, and the notification names the agent with Not finished. The run page shows one word and Open step N. The reason lives on the step page.

On the step page the dock is the only field. Text answers the step, no text asks it to go on, and the draft comes back if the send fails.

#### Context and linked work
<!-- gb area=sessions image=context-and-linked-work pr=2115 -->

Context is one column: goal, decisions with their marks, summary and explanations. Marks stay until Mark as read, in every window. Questions name their asker and run, and Answered folds behind its count when nothing waits.

Linked work lives in the rail, and a record opens with a way back. A record that left the session or lost its connection says so. The branch tab reads Changes.

#### Questions and artifacts by branch
<!-- gb area=artifacts image=by-branch pr=2120 -->

Questions and Artifacts group by branch, the way Runs does. A branch with a waiting question goes first, answered ones fold into a count, and work with no branch goes to No branch.

Artifacts show their state as a word on the row, and used ones fold into a count. The Branch page links N runs and N questions, each landing with its group open.

#### The branch page shows one next step
<!-- gb area=review image=branch-next-step pr=2112 -->

The Branch page has one primary button picked by state: Mark ready, Merge, Fix comments, Fix checks, Remove worktree or Archive. Five tabs hold the facts: Pull request, Comments, Changes, Commits and Checks.

Merge asks for a confirm that names the target. Remove worktree says what goes and what stays, and has an Undo. Fix checks starts one agent and shows its work inline.

#### Errors say what to do next
<!-- gb area=app pr=2117,2121 -->

Every reported error ends with what to do next: nothing was changed, your work is kept, check the state before trying again, try loading again, or a settings action. Turn errors read plain and name the agent's provider, with the raw text under Show details.

Each action keeps one name: Retry, Continue, Skip step, Decline, Mark as read and Fix with an agent. Reply replaces turn in the chat controls.

#### Five rows in every menu
<!-- gb area=app image=five-row-menus pr=2123 -->

Every menu behind the three dots holds five rows at most, in any state. Artifact, record, comment drawer, branch, commit, worktree and port menus were cut to five, and the least needed rows go first.

Every cut row stays on right click and in the palette. A nested port row keeps Stop and Force stop.

#### Titles come from the goal
<!-- gb area=sessions pr=2113 -->

Generated titles for runs, agents and sessions come from a closed title tag or from the words of the goal. A model thinking aloud no longer becomes a title, and a title you edited is never replaced.

A run with an old bad title shows the goal derived one, and your stored data stays as it is.

#### One hover shows one thing
<!-- gb area=app pr=2111 -->

A tooltip stays quiet while a hover card is open, on rail session dots, board cards and the project dot. Tooltips show plain text, so raw markdown markers leave the rail summary and session titles.

#### Session pages go back where they came from
<!-- gb area=sessions pr=2103,2104,2109 -->

A back row names the parent on every session page, and Back lands exactly on it, also from a deep link. Esc walks one ladder: leave a box with text, close the panel, then what the back row does.

Tools stay open when you move inside a session. Every door to a question opens it in Questions, and when nothing is left, Close returns to where you came from.

#### One head for every tool
<!-- gb area=sessions pr=2108 -->

Every tool drawer wears one head: icon, name, one action and an Open page arrow before Close. Ask moves above the line, a suggested script runs in one press, and Explore says how many files changed with one Changed only switch.

#### Messages and stops never get lost
<!-- gb area=sessions pr=2106 -->

Stop has one path, and a stopped step reads Stopped with Continue to resume it. A sent message is kept until the agent starts. If it cannot start, it stays above the box as Not delivered with Retry.

Closing the window with live work opens one sheet. Composer and question drafts survive a reload and an archive.

#### The plan reader loses nothing
<!-- gb area=artifacts pr=2110 -->

The plan page has one filled button and one confirm when comments are not sent. A typed comment is kept as a draft on blur, Esc and a press. After a run, unsent comments go to the agent that ran the plan, or you copy them.

#### One overview line, notifications that land
<!-- gb area=sessions pr=2105 -->

Overview puts the status line and the summary in one block under the title. A notification opens the place it talks about, from the bell, the toast and the Notifications page, and its button names that place.

### Fixed

- A reload keeps the row, the scope and the archived page you were on. <!-- gb area=sessions pr=2107 -->
- The board reads every fact before its first paint, and a failed read shows one line with Retry above the lanes. <!-- gb area=sessions pr=2107 -->
- A waiting permission survives a reload and a relaunch, and Auto waits reach the board from a hidden window. <!-- gb area=agents pr=2107 -->
- A plan needs you only for its own planner. <!-- gb area=agents pr=2107 -->
- Opening Settings no longer moves the text you are reading, and a drawer reveal no longer pushes rows out of view. <!-- gb area=sessions pr=2103 -->
- Holding Enter no longer chains answers, and a late Send as message does not pull you back. <!-- gb area=sessions pr=2109 -->
- A notice with three or more actions wraps them under the text in a narrow window. <!-- gb area=app pr=2111 -->
- A queued pull request reads gray, apart from the blue of an open one. <!-- gb area=review pr=2111 -->
- Two mounts in a series no longer show a branch switch with a single group. <!-- gb area=review pr=2120 -->
- The agent cost footer now shows the same cost as the agent header. <!-- gb area=agents -->

## Goodboy v0.31.11

Commits on your machine go up before anything else.

### Fixed

- With commits not pushed, Push is the primary on a pull request and the merge waits, Blocked in the Merge cell. <!-- gb area=review -->
- A plan Auto already took reads Used, and at Never it asks for no approval. <!-- gb area=agents -->
- An old History rewriter stop leaves Needs you once a newer stop on its branch replaced it. <!-- gb area=agents -->

## Goodboy v0.31.10

A run shows what it is doing right after the last step.

### Improved

#### The working row of a run
<!-- gb area=workflows -->

While an orchestrated run picks its next step, the moving row sits right after the last step and above the planned ones, not under the page.

### Fixed

- A plan with a badly closed block no longer nests every decision inside the one before it. <!-- gb area=agents -->

## Goodboy v0.31.9

The branch page says each thing once.

### Improved

#### One way around a branch
<!-- gb area=review -->

The tabs under the title are the only way around a branch: a folded session rail stays on the session pages. **Files** shows the lines added and removed in color, and **Commits** shows the count with the commits not pushed in amber.

#### A quieter pull request page
<!-- gb area=review -->

The Commits and Changes cards are gone, since the tabs carry them. With no pull request the status cards go too and the line under the title says what matters. **Push and create pull request** is the one primary, and **Into** starts on the branch's base.

## Goodboy v0.31.8

Declining a step no longer locks an Auto chat.

### Fixed

- Declining a step Auto proposed no longer breaks the chat on every message. Chats already stuck this way open again by themselves. <!-- gb area=agents -->

## Goodboy v0.31.7

A step that cannot finish no longer stops the run, and every waiting message sits in one place.

### Improved

#### One queue above the message box
<!-- gb area=agents image=one-queue -->

Every message an agent has not read yet waits in one list above the message box, in every chat, with Edit, Remove and Send now. The chat shows a message only once the agent has read it.

#### Steps that cannot finish
<!-- gb area=workflows image=stuck-step -->

With Never or After the plan, a step that cannot finish ends as Not finished and the run goes on without it, with Keep working on its row. With Every step it stops and offers Skip and go on. Two in a row stop the run at any level.

#### Queued hints leave the run page readable
<!-- gb area=workflows -->

Queued hints sit on the run's own line with one fixed line over the input, so the page keeps its space and scrolls. An image on a hint shows once.

### Fixed

- A finished Auto run leaves nothing stale under Needs you: no Review plan, no Start on its plan, no Continue on a replaced agent. <!-- gb area=agents -->
- A plan Auto approved reads Approved in Artifacts, not Ready to run. <!-- gb area=agents -->
- A run step that lost its folder offers Add a project when it has nowhere else to write. <!-- gb area=workflows -->
- The workspace name on the Auto limit opens its Run defaults. <!-- gb area=agents -->

## Goodboy v0.31.6

Auto no longer stops when a project is missing, and files attach to a run before it has a worktree.

### Fixed

- Auto no longer says it cannot work without a folder: it adds the project, or asks in one step, on the branch you named. <!-- gb area=agents -->
- Attaching files to a hint or a goal on a run with no worktree yet works, and the orchestrator reads them. <!-- gb area=agents -->
- Messages waiting for an Auto agent show after the running row, each with its own Waits for line, and keep their place once delivered. <!-- gb area=agents -->
- The agent header keeps its title readable on Auto: settings move under it when narrow, and the stray provider icon is gone. <!-- gb area=sessions -->

## Goodboy v0.31.5

The folded session rail tells branches apart, and the Running card says only what differs.

### Improved

#### Branches in the folded session rail
<!-- gb area=sessions -->

Only a branch that needs you or is open keeps its own icon. The rest share one branches button with a count, and it opens a list of every branch.

#### A quieter Running card
<!-- gb area=sessions -->

A working row on the Overview shows its time only, and the branch name appears only when the session has two or more branches.

## Goodboy v0.31.4

Scrolled pages lose the full-width line under the header, and diffs and branch pages read cleaner.

### Fixed

- Scrolling a page no longer draws a line across the whole window under its header; the content fades under it instead. <!-- gb area=app -->
- Diff cards lose the blank band under the file header when a hunk has no function name. <!-- gb area=review -->
- Wrapped code in comment previews and proposed changes hangs under the code instead of under the gutter, and the comment text is body size. <!-- gb area=review -->
- A branch with no pull request is titled by its branch name on every tab. <!-- gb area=review -->
- The drafted pull request description skips fixup commits and does not repeat its headline. <!-- gb area=review -->
- The Done card on the Overview no longer repeats the unread count, and a seen row has no empty dot gutter. <!-- gb area=sessions -->

## Goodboy v0.31.3

Orchestrated run summaries name things you can find in the app.

### Fixed

- Orchestrated run summaries and reasons name review threads, decisions and commits by what you can find in the app, never by a label a step made up. <!-- gb area=agents -->

## Goodboy v0.31.2

The orchestrator hint box keeps what you are typing when a step ends.

### Fixed

- The orchestrator hint box keeps unsent text when a step ends or the run finishes, and a failed send never replaces a newer draft. <!-- gb area=agents -->
- A diff whose text is missing shows as not loaded instead of throwing in the background. <!-- gb area=review -->

## Goodboy v0.31.1

An identifier peek in the right drawer, a folded sidebar that shows only sessions with news, named session tools and a smoother stream.

### New

#### Identifier peek in the right drawer
<!-- gb area=review image=peek-drawer -->

Choosing any result in the identifier popover opens the right drawer and never moves the page. A changed file shows its diff scrolled to the match, and an unchanged file shows its source with a quiet one-line note.

The popover lists the definition first, then changed files, then unchanged ones. A file shows once, under Defined in, with a Changed tag. A long folder path ends in an ellipsis at the start, so the folders next to the file stay whole and the file name is never cut.

#### Folded sidebar shows sessions with news
<!-- gb area=sessions -->

The folded sidebar draws only sessions that need you, are running or have unread news, in that order, up to seven. Quiet sessions fold into the +N count and stay in its flyout.

In the folded session rail, a pull request is drawn as its state icon. Its number, branch and state are in the tooltip.

#### Every session tool is named
<!-- gb area=sessions image=tool-rail -->

Each tool in the session rail carries its name under its icon, in a slightly smaller caption. The captions hide together when the window is under 480px tall, and the tooltips stay.

### Improved

#### Smoother streaming in busy workspaces
<!-- gb area=app -->

Streaming output no longer re-checks every sidebar, board and top bar value on each chunk, so busy workspaces stay smooth while agents write.

#### Comments say what they count
<!-- gb area=review -->

The fix button and the run line read Fixing 1 of 4 threads: the threads still being fixed out of the run. The comment drawer counts comments.

A covered comment row reads In the fix run instead of repeating Fixing, and the Open and Resolved switch is quieter and reads as a filter.

#### Help search ranks title matches first
<!-- gb area=app -->

Title matches lead the results, and each guide result shows a line of context with the match marked. What's new shows three rows, with a button for the rest.

### Fixed

- Setup no longer reopens at the Agents step right after your first session starts. <!-- gb area=app -->
- Branch rows keep the width of the status word, with the word in a tooltip when it is cut. <!-- gb area=review -->
- A fix run question has one Answer button on its card. <!-- gb area=review -->
- Next in the file list is drawn as a button. <!-- gb area=review -->
- Settings names the default editor, such as VS Code, before detection finishes. <!-- gb area=settings -->
- The top bar usage chip with no figures shows a glyph. <!-- gb area=app -->
- Shortcuts no longer shows a Read only subtitle under its title. <!-- gb area=settings -->

## Goodboy v0.31.0

One Needs you card, a Sessions page that is the Board, tabs on the branch page, a shorter setup and a quicker app, and Skills are removed.

### New

#### One Needs you card
<!-- gb area=sessions image=needs-you-card -->

Runs waiting for you, open questions and fixes to review sit in one Needs you card on the session Overview. It reads Nothing needs you when it is empty.

New since you looked is one row after it that opens to the three newest. A branch without a pull request reads No PR, and one branch alone draws no Branches card.

#### Tabs on the branch page
<!-- gb area=review image=branch-tabs -->

The branch page has a tab strip under its title: Pull request, Comments, Files, Commits and Checks, each with its count. In the sidebar a branch is one row with one pill, and its pages are those tabs.

#### A shorter setup
<!-- gb area=app image=setup-card -->

Setup is three steps: Agents, Workspace and First session. Welcome is the head of the Agents step, and Linear or Jira connect from the first session step.

The Setup card shows on an empty Board, reads as a compact checklist with a progress meter, puts the open step first with one button and folds finished steps into one line.

#### Run defaults in one place
<!-- gb area=settings -->

Run defaults is one page in Settings, under This workspace, and the Workflows studio no longer has a Run defaults tab. The start form, Auto and that page share one limit, and the Auto limit you had is folded in.

On the start form, settings read Label: value and tint when changed. Asks you, Limit and Guidance wait under More until they differ, and a chip links to the page that owns its default with Change default.

#### One Help window
<!-- gb area=app -->

Guide, What's new and Shortcuts are one Help window with one search. Shortcuts is a read only sheet that links to Settings to change keys.

Windows that replace the sidebar show Back to app with Esc, and their Close buttons are gone.

#### Ask this session
<!-- gb area=sessions -->

Ask has its own icon, reads Ask this session on hover and opens with a Scope chip naming the session. Questions use the same bubble as Chat, and Start work from chat adds a brief to the session you are asking about.

### Improved

#### The Board is the Sessions page
<!-- gb area=sessions -->

The Sessions page shows the Board only. The list lives in the sidebar with one filter menu, and finished sessions close it in a Done group that starts shut. Mark all sessions as read is in the palette.

The top bar no longer counts what needs you, and its running slot reads Idle when nothing runs, so nothing slides.

#### Comments grouped by what needs you
<!-- gb area=review -->

Comments group as Needs you, Working and Done, and read Question, Fix to review and Fixed. One header button follows the state, and fixes count threads. A comment is a Draft in the list until it is posted.

The header shows open, need-you and unread thread counts, and the pull request page no longer repeats the commit and file counts in its two cards.

#### Diffs on a narrow window
<!-- gb area=review -->

Under about 1470px the file list folds behind a Files button, and Split is greyed with Needs 880px. The file list head reads Viewed 2 of 6 with a Next button, and rows show a check instead of a second checkbox.

Diff bodies load as each file scrolls into view and show a skeleton or a Retry while they load.

#### A lighter agent page
<!-- gb area=agents -->

The agent page header drops the Stop chip and the Running word, and View transcript sits in the menu. Stop is the square in the message box.

Each Auto delegation is one line with its role, task, state and time. Picking up reads Continue everywhere, and Resume, Resume run and Continue the run are gone.

#### A goal can name an existing branch
<!-- gb area=workflows -->

A goal that names an existing branch uses that branch instead of cutting a new one, and two names offer a picker. When the branch is checked out in another worktree, you can open that worktree or start on a new branch.

A run whose planner is reworking the plan shows as Revising plan with the time the planner has worked, and Review plan returns when it is done.

#### Switching workspace
<!-- gb area=app -->

The top bar chip names the workspace you are opening at once and the board shows its loading state. A failed switch says Couldn't open with the name and a Retry, and leaves the current workspace untouched.

#### A quicker app
<!-- gb area=app -->

The Branch page, artifacts, the wireframe reader, the file diff drawer and the database migration code load when you first need them, so the app starts faster. The download is smaller too.

Loading skeletons no longer flash on fast loads and fade out when data arrives. Opening a session from the board cross-fades, and the board comes back at the same scroll. A lens you leave keeps its scroll and open items.

#### Skills are removed
<!-- gb area=settings -->

There is no Skills page in Settings and no slash skill prefix in the composer. A message starting with a slash sends as plain text.

Skill files in .goodboy/skills, .kay/skills or .claude/skills are ignored by this version, and your saved skill rows stay in the database.

### Fixed

- The branch header and the Push button quote the same number of commits not pushed, and say when origin has commits you lack. <!-- gb area=review -->
- A finished run or agent no longer shows a needs-you count, and the open question stays on the Needs you card. <!-- gb area=sessions -->
- A failed start says why and offers Connect a provider or Copy details. <!-- gb area=providers -->
- A refused token on Tasks says Reconnect and opens the tool's settings. <!-- gb area=inbox -->
- Unread works for older GitLab and Bitbucket connections without reconnecting. <!-- gb area=integrations -->
- A queued message is never sent twice after a crash. <!-- gb area=agents -->
- Archiving or restoring a session as the window regains focus no longer lets an older read undo it. <!-- gb area=sessions -->
- Terminal scrollback files are private to you and removed after a week if the tab never returns. <!-- gb area=app -->
- Rebase on main stays reachable from Branch actions while the branch is behind and another step leads. <!-- gb area=review -->
- The board skeleton no longer hangs when there is nothing to check. <!-- gb area=sessions -->
- The notification bell shows its count alone, without a second dot. <!-- gb area=inbox -->

## Goodboy v0.30.0

The pull request page counts the review threads you have not read, and Comments marks them for that visit.

This version updates your data in one direction. To go back to 0.29, restore the backup Goodboy made before updating.

### New

#### Unread review threads
<!-- gb area=review image=unread-threads -->

The line at the top of the pull request page now also counts the threads you have not read yet, after the open ones and the ones that need you.

In Comments, each unread thread gets a dot in the margin for that visit. Your own replies never make a thread unread, and threads from before the update count as read.

## Goodboy v0.29.10

Needs you reads like Waiting for you, and a stopped run shows its open questions.

### Improved

#### Needs you reads like Waiting for you
<!-- gb area=sessions image=needs-you -->

Needs you drops its grey group bars. Decide and Fix are quiet labels with a count, shown only when both are there, and every row lines up with the rows of Waiting for you.

#### A stopped run shows its questions
<!-- gb area=workflows image=stopped-questions -->

A run that stopped on its limit, on a failure or because you stopped it shows its open questions on the run page, where you can answer them. On every question card, Blocking sits on the top row with the pager and the question starts on its own line below.

## Goodboy v0.29.9

Pictures in What's new show whole, images as thumbnails with a viewer, hints on the run track, and fixes for multi repo runs and the terminal.

### Improved

#### Images as thumbnails
<!-- gb area=agents image=attachments -->

Images in a message or a run goal show as one row of thumbnails that fits the message, with a count for the rest. Other files keep their chip.

#### A viewer with every image
<!-- gb area=agents image=viewer -->

Opening an image shows the others from the same message in a rail on the left. Move with the arrow keys or a click, and Escape takes you back to the thumbnail.

#### Hints on the run track
<!-- gb area=workflows image=hint-node -->

A hint is a round node on the run's line, with its text, its images and a link to the step that read it. A long hint opens with Show more.

### Fixed

- Pictures in What's new show whole, at their own shape, instead of zoomed in and cut at the sides. <!-- gb area=app -->
- In a project with several repositories, the orchestrator sees every mount and sends each step to the right one. <!-- gb area=workflows -->
- The terminal panel opens in the installed app again. <!-- gb area=app -->
- After you move to another open question, keys 1 to 4 pick on that question. <!-- gb area=agents -->

## Goodboy v0.29.8

Agents grouped by state, answers under each question, a smaller blocking question, and a quieter header and sidebar.

### Improved

#### Agents grouped by state
<!-- gb area=agents image=rail-groups -->

In an Auto run the Agents rail shows Working, Waiting and Done with a count each and one summary line. Done stays folded while others work. Each row shows its full title, then the role and time.

#### Questions show their answer
<!-- gb area=sessions image=questions-answer -->

An answered question shows the answer on a second line under it, marked You or Agent, instead of a cut off column. In Artifacts, each state is a word with a small dot.

#### A smaller blocking question
<!-- gb area=agents image=question-card -->

A question that blocks an agent is one quiet card: Blocking sits beside the question, the choices are plain numbered rows, and Let an agent decide shares a line with Answer.

#### Quieter header and sidebar
<!-- gb area=sessions -->

The limit and the other settings under the session title show their border only on hover or focus. In the sidebar, group labels are small and faint, project names stand out and branch names are muted.

## Goodboy v0.29.7

Five clear text levels across the app, answers with real code blocks and tables, and pages where labels, names and the live step stand apart.

### Improved

#### Five text levels
<!-- gb area=sessions image=type-levels -->

Titles read at 18 on 28, headings, prose, rows and meta each have their own size, and figures line up only where they are numbers, such as costs, times and counts.

#### Answers with code blocks and tables
<!-- gb area=agents image=code-blocks -->

A code block has a header with its language, Wrap and Copy, and is never cut by Show more. Tables have quiet headers, one line between rows and numbers aligned right.

#### Overview and runs read in groups
<!-- gb area=sessions -->

Group labels stand above their rows with room between groups, a row's name leads it, the Runs page opens with one line, and the step that runs now is the strongest line on the run page.

### Fixed

- Orchestrated and Preset start from the Run defaults limit; Auto and a start with no kind start from the Auto limit. A typed amount stays for a retry. <!-- gb area=sessions -->
- A long answer never stops on a heading with nothing under it; it stops after the last whole paragraph or list. <!-- gb area=agents -->
- The Runs list fits its card at any width: origin and model hide first when the list is narrow. <!-- gb area=sessions -->

## Goodboy v0.29.6

Answers keep their headings apart, Show more lines up with the text, Stop appears once, and the picked Next step choice is easy to see.

### Improved

#### Answers read in clear sections
<!-- gb area=agents image=answer-sections -->

A heading inside an answer sits 24px under the text before it and close to the text it opens. A long answer stops at the end of its last whole block, and Show more lines up with the text.

#### The picked choice stands out
<!-- gb area=agents image=next-step-choice -->

In Auto's Next step card the picked choice is filled and outlined like any selected row, and Recommended is quiet text beside the advised one.

### Fixed

- A running agent shows Stop in its header and in the message box only, not again on the Writing the answer line. <!-- gb area=agents -->

## Goodboy v0.29.5

Agent chats read in a calm column with room between turns, a sent message stays in view, and the Next step card is short and quiet.

### Improved

#### Agent chats read in one calm column
<!-- gb area=agents image=reading-column -->

The chat, its header and the message box sit in one 720px column. Messages read larger with more room between lines, turns and blocks stand apart, and a long answer shows 12 lines before Show more. Copy appears when you point at a message or tab to it.

#### Your message stays where you can read it
<!-- gb area=agents image=sent-anchor -->

When you send, your message moves near the top and the reply grows below it. The view no longer jumps while you read, Jump to latest brings you back, and the last line never sits against the message box.

#### The Next step card is short and quiet
<!-- gb area=agents image=next-step-card -->

Auto's Next step is one neutral card with a status dot. The choices sit in one row with Recommended as a quiet tag, a hint opens only when you ask for it, and one button starts the step.

## Goodboy v0.29.4

One start form for every way in, a limit that is exactly what the form shows, and guidance that reaches every kind of run.

### Improved

#### One start form for every way in
<!-- gb area=sessions image=start-form -->

New session, a session's Runs page, ⌘K and setup's Scout run share one form. Pick Auto, Agent, Orchestrated or Preset, or press none and Auto picks. One row of chips holds Where, Role, Model, Asks you, Edits, Limit and Guidance, and each kind shows only what it uses.

#### Guidance for every kind of run
<!-- gb area=sessions -->

Guidance starts from your workspace text and can change for one run. Orchestrated and Preset hand it to the orchestrator, an agent reads it in its brief, and an Auto agent and its helpers read it on every turn.

#### Answer a run's questions on its page
<!-- gb area=workflows image=run-questions -->

A run's page shows its questions as the same card as the transcript, with the suggested answers, the recommended one and one or many picks. Several questions page as 1 of 2 and the last Answer sends them together.

#### A step that lost its branch says so
<!-- gb area=workflows image=blocked-step -->

A run step whose branch was detached from the session shows as waiting for that branch, with Reattach, Use the session's branch or Pick a branch. A new hint waits instead of adding another stuck step, and detaching a branch a run uses asks first.

### Fixed

- A run step no longer gets a reminder to continue while its agent waits on your answer, so the same question is not asked again. <!-- gb area=workflows -->
- When an agent asks again, its earlier open questions in the run close, and answering the newest one moves the run. <!-- gb area=workflows -->
- The transcript card says how many questions are left and jumps to the next one. <!-- gb area=workflows -->
- A run gets the limit the form showed: No limit means no limit, and the run page says whether the amount is the default or set for this run. <!-- gb area=workflows -->
- The limit menu names the session limit and each provider's monthly limit, with what is already spent. <!-- gb area=sessions -->
- A run started from the chat or a suggestion now stops at the Run defaults limit it shows. <!-- gb area=workflows -->
- Edits on the start form sets what agents may do in the session before the first one starts. <!-- gb area=sessions -->
- The Model chip looks and works the same on New session and on a session's Runs page. <!-- gb area=sessions -->
- Agents reply and ask in the language of the session goal, which their instructions now name, instead of guessing it. <!-- gb area=agents -->
- An agent that finds missing dependencies runs the install command for the lockfile instead of asking you how. <!-- gb area=agents -->
- Auto's replies no longer break a word into two paragraphs, and its hand over notes no longer show as raw text. <!-- gb area=agents -->
- A planner is no longer refused for a task that says not to run a command, and every refusal says what to change. <!-- gb area=agents -->
- When Auto keeps being refused, the chat says why and offers Retry instead of stopping in silence. <!-- gb area=agents -->

## Goodboy v0.29.3

Runs and agents read like a person wrote them, every agent shows its model by name, and every failure links to its transcript.

### Improved

#### Runs and agents read in plain words
<!-- gb area=sessions image=new-since -->

New since you last looked and Done show each run as its kind, its agent count and its progress, such as Orchestrated, 3 agents, 3 of 5 steps, and say only what needs you. Agent rows show their role and provider, and titles drop tags, hashes and slash lists.

#### The Agents panel keeps every launch in view
<!-- gb area=agents image=agents-fold -->

A run you started never folds away. A finished run keeps one line under it with its helper count and the most urgent state, and an agent with helpers folds to a count such as 2 helpers, Failed. A fold opens by itself when a hidden helper needs you.

#### Agent cards name their model and open in one click
<!-- gb area=agents image=auto-cards -->

Auto's agent cards, the Agents panel and the Runs grid show the model by name with its effort, such as Sonnet 5.5 High, never a routing id. A whole Auto card opens its agent; Stop is in its right click menu and on the agent's page.

### Fixed

- A failed turn has View transcript next to Retry, which opens the transcript at the call that failed. <!-- gb area=agents -->
- A blocked Auto run shows its whole reason on up to two lines, with the full text on hover or focus. <!-- gb area=agents -->
- A run that needs a human call offers View transcript. <!-- gb area=workflows -->
- Retry, Stop and Message this agent each appear once on a screen instead of twice. <!-- gb area=sessions -->
- A model Goodboy no longer lists keeps its name instead of showing its raw id. <!-- gb area=agents -->
- The limit chip reads Limit $5.00 and says default until you change it, and its menu names the run it limits. <!-- gb area=sessions -->
- A single agent no longer shows a spending limit it would not stop at. <!-- gb area=sessions -->
- Tooltips open beside what they describe and stay inside the window, and a cut title shows its full text on hover or keyboard focus. <!-- gb area=sessions -->
- Model, run settings, Asks you and limit menus open next to their button at a steady width, never past the window edge. <!-- gb area=sessions -->

## Goodboy v0.29.2

Agents follow what the session already decided, a run's steps stay on its branch, and a hint image reaches the agent that acts on it.

### Fixed

- Agents follow an active session decision instead of asking you to confirm it, even when it was written as an assumption. <!-- gb area=agents -->
- The orchestrator names the decisions that govern a step in its brief, so the step never has to find them. <!-- gb area=workflows -->
- A run's steps stay on the branch the run started on, even when another agent adds a branch or you switch branch. <!-- gb area=workflows -->
- A step whose branch was removed stops and names the branch instead of starting in another worktree. <!-- gb area=workflows -->
- The orchestrator looks at the images of your hints and writes what they show into the step brief, and the step gets those images by path. <!-- gb area=workflows -->
- Agents in a worktree install dependencies there instead of linking node_modules or build output from another folder. <!-- gb area=agents -->
- The orchestrator and the planner can only read files, never run commands or edit, even when your settings allow more. <!-- gb area=workflows -->

## Goodboy v0.29.1

A run that asks several questions shows them all on its page, and you answer them in one go.

### Improved

#### Answer every question of a run at once
<!-- gb area=workflows image=run-answers -->

When the agent of a run asks several questions, the run page lists each one with its own answer field and one Send answers button. The agent gets every answer together and resumes once; a failed send keeps what you typed and Retry sends the same answers again.

### Fixed

- An answer saved on the run page that did not reach the agent stays there with the error and Retry, which sends it again without saving twice. <!-- gb area=workflows -->
- A question another agent is already answering shows as waiting on the run page and is left out of the answers you send. <!-- gb area=workflows -->

## Goodboy v0.29.0

Auto asks you as much as you want, proposes its next step as a card, and its agents answer in one short reading order.

### New

#### Choose how much Auto asks you
<!-- gb area=agents image=asks-you -->

Auto has an Asks you level: Every step, After the plan or Never. Pick it in Start a run, change it from the running agent's settings line, and set a workspace default in Settings, separate from the workflow one. At Every step each agent waits for your go; After the plan, the default, waits only for the plan; Never runs on its own.

#### Auto proposes its next step as a card
<!-- gb area=agents image=next-step -->

Auto no longer ends on a yes or no question in prose. It proposes the next agent as a card with one main action, up to two alternatives and a hint field, and keys 1 to 3 pick. A hint you add travels with the agent's brief and survives a retry.

### Improved

#### The plan card opens the plan
<!-- gb area=agents image=plan-card -->

The Auto plan card shows the first steps and their file and risk counts, with View plan as the main action. Approve plan sits at the top right of the plan view and keeps the run inside Auto. An approved plan stays in the chat in the artifact colour.

#### Agents answer in one reading order
<!-- gb area=agents image=reading-order -->

Every agent message starts with a one line outcome, then its artifacts, then chips, with the rest folded under Notes. Goodboy corrects the outcome when checks fail or a push did not go through, and an Auto child's result card follows the same order.

#### Auto plans without the plan mode
<!-- gb area=agents -->

The Claude Auto lead runs outside the CLI plan mode, so it writes a real plan instead of a prose one, and stays limited to reading and searching.

#### Open a folder from the Changes card
<!-- gb area=review -->

A folder in the Changes card of a pull request opens Files showing only that folder, and Clear brings the whole tree back.

### Fixed

- If Auto did not hear a saved plan approval, the plan view offers Tell Auto instead of closing. <!-- gb area=agents -->
- Auto reads the Asks you level fresh at each handoff, so another window's change applies, and a pending confirmation survives a switch to Never. <!-- gb area=agents -->
- A decline from another window no longer cancels a child you just confirmed. <!-- gb area=agents -->

## Goodboy v0.28.7

Auto shows its agents at work and their artifacts, pull requests open on two short cards, and commits fit on one line.

### Improved

#### See Auto's agents at work
<!-- gb area=agents image=auto-agents -->

A running Auto child shows as a live card in the chat with its state, how long it has run, what it is doing right now, Open and Stop. A Working now strip above the message field lists the agents still running.

Opening a child from the chat reveals its row in Agents while Auto stays in view.

#### Messages to a busy Auto say what they wait for
<!-- gb area=agents image=auto-queue -->

A message you send to Auto while its agents work reads "Waits for" under it, with Send now to hand it to Auto at once without stopping the agents.

#### A pull request opens on two short cards
<!-- gb area=review image=pr-cards -->

The Pull request page of a branch opens on Commits and Changes cards instead of a list of every commit and file, and each card opens its tab. A branch with an open pull request counts its open review threads and the ones that need you.

#### Compact commits with day headings
<!-- gb area=review image=compact-commits -->

The Commits list uses one line per commit under day headings and keeps squash, reorder and the other history actions. Your own commits drop the author name, and other authors show as initials with the full name on hover.

#### The Agents panel follows you
<!-- gb area=agents image=agents-panel -->

The Agents panel scrolls to the agent you are on and opens the fold that hides it. Its rows line up in clean icon, chevron and time columns.

### Fixed

- A report, wireframe or plan an Auto agent produced shows in the Auto chat as a card you can open, with the agent's notes folded away. <!-- gb area=artifacts -->
- Auto no longer loses an agent it decided to start when the app restarts its recovery while the answer is still being saved. <!-- gb area=agents -->
- A message to an Auto conversation that is blocked or stopped no longer looks sent; it says Not delivered, with the reason. <!-- gb area=agents -->
- Auto delivers a waiting message once its agents have all ended instead of keeping it waiting. <!-- gb area=agents -->
- The Scribe opens pull requests against the base branch name instead of failing on origin/main. <!-- gb area=review -->
- The collapsed sidebar shows only a dot on a door, without a number that overlaps the icon. <!-- gb area=app -->
- Auto says a scout that wrote no report ended without one, instead of claiming its result could not be saved, and keeps a blocked scout blocked. <!-- gb area=agents -->
- Auto no longer sends a reviewer to audit a commit range it cannot read without git; it routes that work to an agent with a shell before any spend. <!-- gb area=agents -->
- A message waiting for Auto no longer vanishes when you stop Auto; it shows as Not delivered. <!-- gb area=agents -->
- The clock on a running Auto child counts its whole active time, matching Working now and the Agents panel. <!-- gb area=agents -->
- The Changes card of a pull request keeps the whole branch while the Files tab shows one commit. <!-- gb area=review -->
- Auto briefs name the pull request, threads and checks of each mount they mention, and say unknown instead of none when a mount was not read. <!-- gb area=agents -->

## Goodboy v0.28.6

Runs name their model, steps finish when the agent is done, plan parts stop colliding, and merged branches offer a clean up.

### Improved

#### Pick the model of a run where it starts
<!-- gb area=sessions image=model-chip -->

Start a run and the New session page show a Model chip next to Run as. It names the model the Auto agent or the orchestrator uses, follows your default, and lets you pick another one for that run only.

An orchestrated run shows its Orchestrator model next to Kind, and Settings > Models opens with a Runs section for the Auto agent and the Orchestrator.

#### A step that ends without a result says so
<!-- gb area=workflows image=step-ended -->

A step whose agent stopped without saying it is done reads "This step ended without a result", with Continue and Mark step done on the run page and the agent page. Goodboy also reads the done, question, plan and hand-off markers however an agent writes them.

#### Plan parts run in waves
<!-- gb area=workflows image=plan-waves -->

The planner names each part and the parts it comes after. The plan page groups parts into Runs first and Then, in parallel, shows the files of each part, and names a file two parts share and the order it forces. A part you start by hand while another works on the same files waits and says which part it waits for.

#### Merged branches are work complete
<!-- gb area=review -->

A merged branch says Merged, work complete and offers Clean up, which removes its folder and local branch after one inline confirmation and refuses when work would be lost. Clean up N merged handles several branches of a session at once.

#### See what is new in a session
<!-- gb area=sessions image=new-since -->

A session with unseen activity lists it under New since you last looked at the top of its overview, with Mark all seen, and its blue dot says what is new on hover.

#### Push fixes stay in view
<!-- gb area=review image=push-reinstall -->

The Fix the push card keeps showing the agent, its progress and its result when you leave the page or reload. Before a push, a worktree with missing dependencies, or one that reads them from another folder, gets Reinstall dependencies, which installs them there and retries the push.

#### Answer a run's question on the run page
<!-- gb area=workflows image=run-answer -->

A run waiting for your answer shows the question on the run page with an answer field, so you can reply without opening the agent chat.

#### Copilot in setup
<!-- gb area=providers image=copilot-setup -->

Copilot appears in the agents step of setup, next to the other agents.

#### Page crashes leave a trace
<!-- gb area=app -->

If a page of the app crashes, its error, stack and component path are written to the local app log so the cause can be found.

### Fixed

- A step no longer waits forever when its agent leaves a command running in the background after it said it was done. <!-- gb area=workflows -->
- Writing to an agent that is still wrapping up no longer starts a second copy of it on the same conversation. <!-- gb area=agents -->
- A plan no longer runs two parts on the same files at once; parts that share a file go one after the other. <!-- gb area=workflows -->
- A merged branch no longer shows the behind-main dot, a behind count, rebase offers or an old rebase conflict. <!-- gb area=review -->
- When the orchestrator cannot start the step it decided on, your queued hints stay queued instead of being marked as read. <!-- gb area=workflows -->
- Session and agent titles no longer keep a "Title:" label or a leaked sentence. <!-- gb area=sessions -->
- A fix run over more than 12 comments shows every comment as Fixing, not only the first 12. <!-- gb area=review -->
- Each Copilot turn after the first shows only its own premium requests, not the whole session's. <!-- gb area=providers -->
- Read-only Copilot runs refuse extra permission flags even when they are written with a value. <!-- gb area=providers -->
- Storage counts the Claude Code sessions Goodboy runs in its scratch folders and history copies, and says the sizes are saved sessions, not worktrees. <!-- gb area=storage -->
- The Running list group under Needs you reads Waiting for you instead of repeating the title. <!-- gb area=sessions -->

## Goodboy v0.28.5

Copilot joins as a provider, and the Running list, the step bar and the session tools read at a glance.

### New

#### Copilot is a provider
<!-- gb area=providers -->

Connect the Copilot command line tool, pick its models in the model picker and run turns on it. A Copilot turn shows how many premium requests it used instead of a cost, and Goodboy keeps a classic GitHub token out of Copilot runs because Copilot refuses it.

### Improved

#### The Running list groups what you do next
<!-- gb area=sessions -->

The Running list on the session overview is grouped into Needs you, Running and Stopped. Each row shows one short status with the cause on a second line, and durations line up in one column, also for the agents under a run.

#### Session tools run from reading to acting
<!-- gb area=sessions -->

The tools at the right of a session run Explore, Context, then Ask, Agents, Scripts, and the Terminal last, with a thin line between the groups. The count of sessions that need you is a small dot and a quiet number, red only when something is broken.

### Fixed

- The step bar of a run is colored by state, never by role, so green no longer reads as passed. <!-- gb area=sessions -->

## Goodboy v0.28.4

Runs, start a run, review comments and failed pushes now say what is going on and what you can do next.

### Improved

#### Start a run says what it starts
<!-- gb area=sessions -->

Start a run has a Run as choice (Auto, Orchestrated, a preset or a role) and the same ~ and @ menus as the chat box, and the line under the box says what Start does. It also takes images and files with the paperclip, paste or drop.

#### A blocked run shows its question
<!-- gb area=workflows -->

A step that stopped on a question shows it on the run page with an Answer field, Restart step as a secondary button and Open agent chat. A run the orchestrator stopped on a human call says why and offers Add a hint and continue instead of Retry.

#### Fix run comments show where they stand
<!-- gb area=review -->

Comments covered by a fix run say Fixing, Fixed in a commit with See diff, or why the fix failed. A finished fix run groups its comments under "Fix run finished: N fixes ready for you" with Apply and resolve, and warns when its checks were skipped.

#### A failed push says why
<!-- gb area=review -->

When a push stops on a repository check, the failure names the check and shows its first findings, and Let an agent fix the push starts an agent on the same branch that fixes it without skipping the check.

### Fixed

- An Auto run no longer gets a 5 dollar limit you never set: a limit exists only when you set one, and No limit removes it. <!-- gb area=agents -->
- A run's title no longer shows a leaked reply such as "Title: the user asked for a"; titles already saved are cleaned when they load. <!-- gb area=workflows -->
- Items under Left that name no role no longer show as steps, and a planned step that repeats an existing one shows once. <!-- gb area=workflows -->
- The Kind menu of a running run is read-only, and Restart as on a stopped run ends it instead of starting a second run on the same branch. <!-- gb area=workflows -->
- Comments you just sent to a fix run no longer come back selected when the fix is ready. <!-- gb area=review -->
- The Comments view no longer says "Nothing is waiting for the push" right after a push failed. <!-- gb area=review -->

## Goodboy v0.28.3

Files you drop on a message box attach again.

### Fixed

- Dropping an image or a file on a message box, a hint or a new run showed "Couldn't attach" for any file, whatever its size; the file now attaches. <!-- gb area=sessions -->

## Goodboy v0.28.2

A new install of Goodboy opens again on its first start, and so does an update from an older version.

### Fixed

- A new install, or an update from an older version, could stop at the first start with "Migration failed: authorization denied"; it now starts and migrates your data. <!-- gb area=storage -->

## Goodboy v0.28.1

Goodboy opens again after the update that stopped it at start, with your updated data kept.

### Fixed

- Goodboy 0.28.0 could stop at start with "Migration failed: authorization denied"; it now starts and keeps the data 0.28.0 already updated. <!-- gb area=storage -->

## Goodboy v0.28.0

Needs you counts everywhere, agents stop and resume cleanly, terminals re-run what they ran, and set up, shortcuts and security get sturdier.

This version updates your data in one direction. To go back to 0.27, restore the backup Goodboy made before updating.

### New

#### Needs you counts across sessions and workspaces
<!-- gb area=sessions screen=notifications -->

A card in Needs you says why, in the board and the list, and its round button goes where the reason clears. A run that stopped, paused at its limit or waits for you, an Auto agent that needs your OK and a Slack reply waiting for approval all count, longest wait first.

The Sessions door shows how many sessions need you, red when one is broken, and the Now chip leads with the same count. The workspace picker, the launcher and the dock badge add up your other workspaces too.

Goodboy shows a system banner and a number on the app icon when a session needs you while you are in another app, with two switches in Settings, General, Notifications. Mark a session as unread or read from its row or from several picked rows.

#### Stop an agent from its message box
<!-- gb area=agents -->

A running agent has a Stop square in the message box and a Stop in its header. Esc pressed twice stops it, a slow stop reads Stopping and then offers Force stop, and Stop all running agents stops every running agent of a session in one action.

Deny answers only the call in front of you. Never allow in the card's menu is the session-wide ban and names the command, and the always-allow buttons resume the blocked call without a Retry click.

#### Copy, re-run and send back what an agent ran
<!-- gb area=scripts -->

Commands an agent ran can be copied, re-run in a terminal (typed, never run for you) or sent back to the agent from their card. Shell blocks in messages get Copy and Run in terminal. Ask the agent about a script's or terminal's output in one click: it lands as an attachment on the composer.

Click a file path with a line number in the terminal or a script's output (Cmd-click in the terminal) to open your editor at that line. A busy terminal tab shows the process it runs, and the close question names it.

#### Terminals and scripts survive a restart
<!-- gb area=scripts -->

After a restart, a terminal that ran a command shows "ended when Goodboy quit" with Run it again, Scripts offers to start the services that were running, and Restart on an exited terminal runs its last command again.

Scripts and Terminal in the session tools column show a dot when a script runs or fails, and a script that ends in another session raises a toast with Open output. Start all services starts the whole stack. Open in terminal app is in the session, branch, worktree and Files folder menus, with a Terminal choice in Settings, Open with.

#### Set up clones a repository and finds your folders
<!-- gb area=app -->

Set up can clone a repository from GitHub, GitLab or Bitbucket into a folder you choose. The first workspace step lists the folders where your code usually lives: tick them and press Look to find your repositories.

The last step uses the same Start a run field as every session and opens on your first issue when a task tool is connected. An empty board over a repository with no commit offers Make the first commit in place.

#### Branches shows a pull request series
<!-- gb area=review -->

Branches shows Part 2 of 3 and a series strip for pull requests an agent declared as a series, and Next offers Merge in order, which stops at the first part that cannot merge.

A merge carries the commit you reviewed on GitHub, GitLab and Bitbucket: if the branch moved since, nothing merges and Goodboy asks you to refresh and review again. A branch whose online copy moved reads Diverged, and the new pull request form offers Force push and create behind the usual confirm.

#### Keyboard shortcuts you can change
<!-- gb area=settings screen=settings/app -->

In Settings, Keyboard shortcuts, click a row's keys to give it another chord. Conflicts are refused and each row has a Reset. Every key hint in tooltips, the Guide and field hints comes from the same list, so a changed key shows everywhere.

Terminal tabs get previous and next, tab N and F2 rename. On Linux and Windows the view shortcuts are Ctrl+Shift+Alt plus the same key, so the desktop no longer swallows them.

#### New branches start with your ignored files and setup
<!-- gb area=settings screen=settings/workspace/projects -->

Settings can tick the git-ignored files (.env, local config) a new branch should start with, and proposes its setup (pnpm install) on the branch with a Run button. Nothing runs and no secret travels unless you choose it.

#### Backup import shows what it brings
<!-- gb area=storage screen=settings/app/storage -->

Backup import lists every allow rule and script, refuses a file that changed after the preview, needs its own consent for allow-anything rules, and brings scripts in disabled. A restore brings back each workspace's After merge setting.

Storage says when a terminal keeps a clean folder from going and closes it on a click, and offers Undo after a removal.

#### Continue a stopped turn at a time you choose
<!-- gb area=providers screen=settings/providers -->

A usage limit with no other provider to move to offers Continue at 18:40 on the stopped turn. Nothing starts until you click it, and you can cancel it.

Provider limits trip at the same point everywhere: spend that reaches the cap counts as over it, and the budget month follows your local calendar.

### Improved

#### Recover when the database cannot open
<!-- gb area=app -->

When Goodboy cannot open its database, the start screen offers Retry first, then Move aside and restart, which keeps the old file next to a new empty one. A crash in one page, drawer or studio shows a recoverable message in that panel instead of replacing the whole window.

#### The overview states where the task stands
<!-- gb area=sessions -->

The overview shows the one-sentence State of the task under the goal, with when it was written, gray when it is old or when a pull request moved after it. The Done card lists the last three finished items with who did them, how long ago and a dot when the reply is unread.

When every branch of a session is merged or closed, Next offers Archive this session, and the Done lane has a menu to archive everything in it or what is older than 7 days, each with Undo.

#### One look for icons, forms, menus and motion
<!-- gb area=app -->

Icons share one size ladder and one stroke weight. Form fields type at 13px, disabled controls share one look, menus, bars and drag ghosts share one floating surface, and motion uses three durations and two curves. Looping working signs pause in a hidden window.

The sidebar ranks Sessions and Tasks first, then Workflows, Chat and Terminal. The theme moved from the top bar to Settings and the palette, and the top bar says Search or run.

#### Settings, General has a More contrast switch
<!-- gb area=settings screen=settings/app -->

More contrast is also on when your system asks for it. A screen reader hears one sentence per finished turn and when a session needs you, instead of every transcript row.

### Fixed

- Merge, mark ready, reopen, convert to draft and close act on the repository of the branch on screen, and GitLab and Bitbucket review comments refresh on their own. <!-- gb area=review -->
- Sessions fall back to Ask first, never Full access, when a workspace or its saved permission mode is missing or unknown; new workspaces still start on Full access. <!-- gb area=settings -->
- Permission globs match in linear time and a single `*` no longer crosses `;`, `&&` or `|`; issue and check text reaches agents inside an untrusted block. <!-- gb area=agents -->
- A turn can no longer use another workspace's integration credentials through the bridge, and the bridge socket limits line size, users, connections and idle time. <!-- gb area=integrations -->
- The phone connection limits idle and flooding connections, hides deleted sessions and absolute paths, and refuses an agent that is not in the session. <!-- gb area=app -->
- A new iPhone asks for your OK before it pairs, each paired iPhone has a name and its own Revoke, and iPhone turns run at Edits allowed at most. <!-- gb area=app -->
- A prompt with a pasted key no longer shows in the process list for Claude and Codex runs, and the monitor hides prompt text. <!-- gb area=agents -->
- The app refuses raw database statements and git revisions that could write files outside its own folders. <!-- gb area=storage -->
- Files the app reads or deletes for you are checked against the folder they belong to, so a bad link or a stray path can no longer reach other files. <!-- gb area=storage -->
- Provider install and login, editor launch and file open run only from fixed lists; executable files are no longer opened from Open. <!-- gb area=providers -->
- Connected GitLab, Jira and Bitbucket accounts send their token only to the host they were connected with, and GitLab and Jira connections need https. <!-- gb area=integrations -->
- Goodboy's data folder and database files are readable only by you, and leftover temporary chat folders from a crash are cleaned up at start. <!-- gb area=storage -->
- Bug reports, the process monitor and git errors hide the same set of keys, including Linear, Sentry, Atlassian and Slack app tokens and bearer values. <!-- gb area=app -->
- Forgetting a key removes it at once, API key checks say valid, rejected or not checked and never print the key, and a failed save leaves no key behind. <!-- gb area=providers -->
- GitHub actions stop with a clear error when the saved key cannot be read, instead of silently using the account signed in to gh. <!-- gb area=integrations -->
- A message full of nested notes or hostile text no longer freezes or crashes the window; it shows as plain text. <!-- gb area=sessions -->
- A link that cannot be opened shows a notification instead of reporting a crash, and mailto links are plain text. <!-- gb area=app -->
- Remote images refuse more reserved network ranges, and unexpected keys in model output can no longer slip past validation. <!-- gb area=app -->
- Undoing an archive whose sessions could not be restored says nothing changed instead of Undone. <!-- gb area=sessions -->
- A broken artifact no longer hides the rest of a session's artifacts. <!-- gb area=artifacts -->
- Saving a workspace setting writes only that setting, so a second window can no longer undo another one's change, and a refused value shows its name. <!-- gb area=settings -->
- Pinned sessions, the Auto limit, the terminal folder and a folder's face go with the workspace or folder when you delete it, and nothing is left behind. <!-- gb area=settings -->
- A setting that folders override says how many folders use their own value, and a folder's own After merge rule is marked From project. <!-- gb area=settings screen=settings/workspace/projects -->
- A setting you save in one window shows in your other windows at once, and a reply is marked seen only when the window is in front. <!-- gb area=settings -->
- Background screens stop checking terminals, ports and Auto agents while the window is hidden, and idle Auto sessions stop polling. <!-- gb area=app -->
- Send looks and is named the same in the session, Ask and Chat composers, and a refused send never overwrites what you typed meanwhile. <!-- gb area=sessions -->
- Every comment box saves with cmd+Enter, cancels with Esc one layer at a time and shows the same buttons; long reply threads fold the same way everywhere. <!-- gb area=review -->
- Stopping a Chat answer before the provider has started stops it for good, as it already did in Ask. <!-- gb area=sessions -->
- Image preview opens as a proper modal: focus lands on Close, Tab stays inside, and focus returns to where you were. <!-- gb area=app -->
- Rail flyouts and session hover cards follow their anchor on scroll and resize, and the task drag ghost no longer slips under popovers. <!-- gb area=app -->
- A session with no title reads Untitled session in the Now popover, toasts and the rail, and the switcher shows last seen as 5m ago. <!-- gb area=sessions -->
- The Files tree indents each level by 12px, like the Changes tree. <!-- gb area=sessions -->
- Auto agents and CI fixer have their own colors, and placeholders, integration chip labels and control borders keep consistent contrast on every surface. <!-- gb area=app -->
- Chained starts (After another workflow) can no longer be created; runs saved by an older release with it keep working. <!-- gb area=workflows -->
- The New session field reads Goal, the Scripts pane groups Services and Commands, and failed turns say The turn failed. <!-- gb area=app -->
- Skills you write in Goodboy are saved in .goodboy/skills of your folder; skills already in .kay/skills keep working until 0.31.0. <!-- gb area=settings -->
- Opening the bell marks only what you saw as read, and the bell scrolls past eight rows, counts every unread notification and shows the number on its icon. <!-- gb area=app screen=notifications -->
- Needs action lists only what you still owe, and a link such as Open spend is marked Opened and leaves the list when you use it. <!-- gb area=inbox screen=notifications -->
- Tasks marks what arrived since you last looked with a dot and a 2 new count, and the sidebar row shows a dot for something assigned to you. <!-- gb area=inbox screen=inbox -->
- A list shows an agent that waits for a permission as Needs permission instead of Running, and the Runs page puts what needs you first. <!-- gb area=agents -->
- A running agent that has been silent and idle for 5 minutes says Quiet for N min, and a window that stops answering leaves a report you can send. <!-- gb area=agents -->
- The Agents tool lists every agent of the session, including the ones you started yourself; opening one shows it beside the tree, and j and k hop between agents. <!-- gb area=agents -->
- Switching workspace quickly no longer shows the previous workspace's sessions, and a failed load keeps the workspace you were in. <!-- gb area=sessions -->
- Moving a folder into the open workspace, or merging workspaces, no longer stops running agents. <!-- gb area=agents -->
- Planner runs can be cancelled, and a stuck side job or a flood of blank agent lines no longer grows memory without bound. <!-- gb area=agents -->
- Cancelling a provider login stops everything it started, and a terminal or script that stops reading can no longer freeze the window or Stop. <!-- gb area=providers -->
- Starting a turn or a chat no longer re-runs the CLI version checks, and an agent that is still streaming keeps its history next to the live output. <!-- gb area=agents -->
- Moving a conversation to another model carries your original request and says what was carried over and what was left out; a message sent twice no longer starts two runs. <!-- gb area=agents -->
- A branch whose remote cannot be reached reports the failed fetch instead of looking up to date, and changed-file lists read non-English file names correctly. <!-- gb area=review -->
- A project whose only remote is not called origin reads as having no remote everywhere instead of being probed on one remote and pushed to another. <!-- gb area=review -->
- Moving a project's folder no longer touches a neighbor folder with a similar name, and undoing a bootstrap move keeps a branch that gained commits. <!-- gb area=storage -->
- A branch whose name contains a pipe shows in branch cleanup, and Goodboy no longer overwrites a .gitignore it cannot read. <!-- gb area=review -->
- A redirect to another host no longer receives your key, and rate-limited reads on GitLab, Bitbucket and Jira retry on their own. <!-- gb area=integrations -->
- Merge requests Goodboy opens on GitLab no longer force delete source branch, a draft title is not prefixed twice, and a hung gh command no longer wedges a card. <!-- gb area=integrations -->
- Merging a GitLab merge request from Tasks uses the merge method the project prefers, and task lists no longer show a slow answer for a workspace you left. <!-- gb area=inbox screen=inbox -->
- When the work of a session ships, Next offers to move its linked Linear or Jira item to Done, with Undo. <!-- gb area=integrations -->
- A failed push offers Retry push and says your work is still on the branch; a rejected Linear or Bitbucket sign-in offers Reconnect. <!-- gb area=app -->
- When GitLab or Bitbucket stops answering, Goodboy shows one line under the top bar with Retry, and says when the host is back. <!-- gb area=integrations -->
- An empty board shows the five lanes with one line each and a single New session; an empty Activity shows the steps a run takes. <!-- gb area=sessions -->
- What was done lists the files a turn wrote, and the restore question names the other agent that wrote the same file. <!-- gb area=sessions -->
- A rebase started in a terminal shows a banner with Continue, Open terminal and Abort, and a failed rebase action stays with its own branch. <!-- gb area=review -->
- Pushing from the header, the panel or after a rebase leaves the same trace: the pull request description, the edited replies and the history entry are updated. <!-- gb area=review -->
- If a pull request is opened but Goodboy cannot save its link, pressing create again links the existing request instead of opening a second. <!-- gb area=review -->
- A hint typed under Fix with agent applies when you press the verb from the Next list, the same as in the banner. <!-- gb area=review -->
- Cards on the overview, board and switcher keep their titles and actions whole at narrow widths, and long run step and card names wrap instead of being cut. <!-- gb area=sessions -->
- A step whose name matches its role no longer shows the role twice, and a failed module load shows plain words instead of an error string. <!-- gb area=workflows screen=workflows/steps -->

## Goodboy v0.27.15

Menus stay next to the button that opened them, and a long row wraps instead of stretching the menu across the window.

### Improved

#### The more menu on a Next card stays next to its button
<!-- gb area=sessions image=next-menu -->

Menus have a fixed maximum width and open under their button. A stopped rebase folded into an Update card reads as a title naming the branch that stopped, with a short detail under it, such as "Conflict in SideBarFooter.tsx, PastDue.tsx and 3 more" or "Origin moved". A long detail wraps to three lines at most.

### Fixed

- A long agent reply with many unclosed plan or handoff tags no longer stalls the transcript while it renders: the tags are now stripped in one pass over the text. <!-- gb area=sessions -->

## Goodboy v0.27.14

Auto runs on Cursor again, Codex agents can rebase in their worktree, and pull request writes act on the branch on screen.

### Improved

#### The session tool rail shows icons only
<!-- gb area=sessions image=tool-rail -->

Ask, Terminal, Explore, Context, Agents and Scripts are icons in a narrow rail, with the name and shortcut on hover. The Context dot sits on its icon.

### Fixed

- Auto runs on Cursor again: read-only Cursor runs pass the workspace trust flag that recent Cursor CLIs ask for, and still get no write rights. <!-- gb area=app -->
- A Codex agent can now rebase, merge and commit inside a session worktree, where git keeps its own folder outside the worktree. Before, git stopped with Operation not permitted. <!-- gb area=app -->
- Pull request actions, reviewers, linked issues and Scribe text go to the repository of the branch on screen, and a refused review request says why. <!-- gb area=review -->
- Needs you no longer asks you to approve a plan, or says Auto is stuck, for an agent that was deleted; deleting an agent closes its Auto run. <!-- gb area=sessions -->
- Opening the bell no longer marks every notification read: a row is read after a second on screen, and Mark all read clears the rest. <!-- gb area=app -->
- An Auto agent waiting for your OK or your answer no longer reads Queued with Stop agent; it says what it waits for. <!-- gb area=sessions -->
- The run's spend cap chip now counts the whole session against the session limit instead of only the run's spend. <!-- gb area=workflows -->
- Script output keeps accents, check marks and emoji whole, also when a character arrives split across two chunks. <!-- gb area=app -->
- The unread reply button on a board card now opens the agent that replied, not the first agent of the session. <!-- gb area=sessions -->
- A review thread's new on origin preview now reads the commit in the thread's own repository and says when it cannot read it. <!-- gb area=review -->
- Change folder in a terminal clears what is typed on the prompt first, so a half-typed command never runs with the cd glued to it. <!-- gb area=app -->

## Goodboy v0.27.13

The Pull request page leads with its one next step, the Overview sorts a session into five cards, and Asks you sets when a run stops for you.

### New

#### The Pull request page leads with its next step
<!-- gb area=review -->

The branch header's one button is the next step: Request review, Fix checks, Fix comments, Mark ready for review, the merge method, Push or Rebase on main. Other actions wait in the ⋯ menu with their reason. A strip under the title says Checks, Review, Merge and Branch once, and Checks opens its tab.

Reviewers sit in a side column with their verdict, bots that only commented are listed apart, and bot comments in a row fold into one activity event.

#### A branch with no pull request gets its own page
<!-- gb area=review -->

Every branch row lands on Pull request. With no pull request yet, the page names the branch, says whether it is pushed and how far ahead or behind it is, and offers Push or Rebase on main. Its strip shows Local checks: Passed or Declined from the last pre-push hook since Goodboy started, else Not run. The create form below reads the branch on screen.

#### The Overview sorts a session into five cards
<!-- gb area=sessions -->

Needs you, Running, Next, Branches and Done, in that order, each with its count, and an empty card stays hidden. Running rows show the kind, the step bar and the run's own primary button. Branches rank what blocks you first, and Next puts the row that unblocks the most on top.

Open the full log, in the session menu and `⌘K`, shows the whole log.

#### Asks you sets when a run stops for you
<!-- gb area=workflows -->

Asks you replaces Autonomy, and its values Every step, After the plan and Never replace Ask me, Balanced and Autopilot for runs. Search still finds the old names, and the session's own Autopilot keeps its name.

Asks you is a chip on the run page, in Run defaults and on the New session page for Orchestrated and Preset workflows, where it opens on Every step.

### Improved

#### Each run setting opens its own popover
<!-- gb area=workflows -->

The run page shows a line of chips: Kind, Asks you, Limit and Models, each with one popover that names where its value comes from. A limit applies on Enter or when the popover closes, and a Models change has Undo. Once work started, the Kind chip starts a second run with the same goal, and the first one keeps going.

#### One button leads each run page
<!-- gb area=workflows -->

The run header shows one primary: Answer, Raise limit, the next step, or Pause and Resume run. Stop run moved to the ⋯ menu, behind its confirm.

#### Agent and Auto pages share the chip line
<!-- gb area=agents -->

Agent and Auto agent pages show their settings as chips above the composer, which keeps only the message. An Auto limit never passes the session limit: the smaller one wins, and lowering the session limit pauses a running Auto at its next turn once it reaches the new limit.

#### Run defaults use the same chips
<!-- gb area=settings -->

Settings, Run defaults sets Asks you, Limit, Models and the Auto limit with the run page's chips. While a session is open, New runs in this session start as sets that session's default, with Undo.

#### Session tools say their names
<!-- gb area=sessions -->

Session tools show a word beside the icon. Archive, Delete and Restore moved from the rail foot to More session actions next to Pin, and Spend and limit opens the session spend.

### Fixed

- The branch header gives up its button and push while the rebase panel shows a stop, and Push works the same from both. <!-- gb area=sessions -->
- On GitLab, the merge request form opens from the branch on screen, with its title and description filled in. <!-- gb area=review -->
- Branch tabs, Checks and pull request actions read the branch on screen, not the session's write branch. <!-- gb area=review -->
- A merge held by an open rebase stop says to resolve the stop instead of pointing at a hidden Rebase button. <!-- gb area=review -->

## Goodboy v0.27.12

New session starts from the task and asks what kind of run, agents pick the folders they need, and a stopped rebase lands where you can act on it.

### New

#### New session starts from the task
<!-- gb area=sessions -->

Write the task first, or use Pick from Tasks. Then What kind of run? offers Workflow or Agent, each with one line and an example. Workflow asks Orchestrated or Preset, Agent asks Agent or Auto agent, and the form shows only that kind's controls, with Start named after it.

Not sure? Describe it and Auto picks lets Auto choose, and Pick it yourself brings the cards back. Where is optional: leave it on Auto picks, or pin folders yourself. New session opens on the kind you started last.

#### Agents pick the folders they need
<!-- gb area=agents -->

With nothing pinned in Where, a new session adds the workspace's only repo, the repo of a linked GitHub or GitLab issue, and the repos the task names. Past the session's allowance, a folder becomes a suggestion you accept.

An Auto writer with no folder adds the repo its task names before it asks where to work.

#### A stopped rebase opens one panel you can act on
<!-- gb area=sessions -->

A stopped rebase shows one panel on its own branch page, with the files or the new online commits and one row of verbs: Resolve with Auto, Resolve myself, Keep branch as it was, Bring them in, Undo rebase, Retry. A failed verb keeps its error in the panel with Retry.

The stop survives a restart and opens on its own branch. In Next, its row names the branch and offers the verb that fixes it.

### Improved

#### Each kind of run has one name everywhere
<!-- gb area=sessions -->

The route line, Change, Settings and the Runs list call a run Workflow or Agent, then Orchestrated, Preset, Auto agent or the role, the same names New session uses. `⌘K` offers New workflow session and New agent session.

#### Update all updates every stopped branch
<!-- gb area=sessions -->

In Next, Update all rebases the branches behind and the stopped ones, one at a time, and brings online commits in where they moved. It never starts Auto: a conflict stays as its own row, and a branch that fails keeps its error on its row.

#### The goal offer reads as an offer
<!-- gb area=sessions -->

When a session has linked work and no goal, the overview shows a notice with the issue, Write title and goal and Not now.

### Fixed

- The Pull request page shows the pull request of the branch you opened, not the create form, and its Checks tab reads that branch. <!-- gb area=review -->
- A branch whose pull request check came back empty keeps its known pull request. <!-- gb area=review -->
- The Conflict chip, the rebase line and the Next row clear once git shows the branch rebased and clean, and stay cleared after a reload. <!-- gb area=sessions -->
- A stopped rebase on a merged, closed or removed branch leaves Next. <!-- gb area=sessions -->
- An orchestrated run in the Overview opens that run, not the Runs list. <!-- gb area=sessions -->
- The rebase panel offers Push for a branch with no pull request and unpushed commits. <!-- gb area=sessions -->
- Pickers such as Group by, run autonomy, the terminal picker and the Jira menus move with the arrow keys, close on Escape and Tab, and mark the current value. <!-- gb area=app -->

## Goodboy v0.27.11

Start a run is the one way to start work, each run shows how Auto runs it and why, and a preset is the plan a run starts from.

### New

#### Change how Auto runs each run
<!-- gb area=sessions -->

Under a run that Start a run routed, one line shows what Auto chose and why, such as a plan from your preset because your ask matches it. Change runs it as a plan with steps or as one agent, starts it from another preset or none, and switches between Follow the preset and Adapt as it goes.

A run that already started work starts again as what you picked, with what the first one found, and the first shows what it became. Start every run in this session like this keeps your choice for the session, and New runs start as, in Settings, Workspace, sets it for new runs.

#### Presets as the plan a run starts from
<!-- gb area=workflows -->

A run from a preset keeps the preset's steps as its plan. With Adapt as it goes, Auto can add, move or skip a step: the checklist tags it Added or Moved, or lists it as Skipped, each with its reason, and the route line counts the changes.

With Follow the preset, Auto stops and asks before any change, with Add it, Skip or Switch to adapt. A pinned step always runs as the preset wrote it.

### Improved

#### Start a run replaces the other ways to start work
<!-- gb area=sessions -->

The separate start forms, the New session tabs and the Start an agent popover are gone. New session is your folders above the Start a run field, and the New menu keeps Start a run, Write a report and Draw a wireframe. Type @Scout or another role to start that role at once.

Continue cards, Ask about this file in Explore, workspace chat, a preset in Studio and Start on a task in Tasks open Start a run with the text or file already in it. Agents you started before open as they did, and only they offer Let Auto take it from here, the new name of Move to Auto.

#### Start a run matches presets by what they do
<!-- gb area=workflows -->

Start a run picks a preset when your ask shares words with its description or step titles, not only its name. A name match still ranks first, and among equal matches the preset you used last in the session wins.

## Goodboy v0.27.10

Next groups its rows by what you do, every run of a session sits under Runs, and Start a run picks how to run what you write.

### New

#### Start a run picks how to run what you write
<!-- gb area=sessions -->

Write what you want done at the top of New session or a session's Runs page and press Start. Goodboy picks a plan, one of your presets or one agent from what you wrote, and keeps the reason with the run. If the start fails, your text stays and Start becomes Retry.

Start a run is also in the New menu and in `⌘K`, which offers Start a run from each preset.

### Improved

#### Next groups its rows by what you do
<!-- gb area=sessions -->

In the new overview, Next sorts its rows into Decide, Fix, Update and Ship, always in that order, each folding behind its name with its count. A branch, pull request or plan shows once per group, led by its worst blocker, and a row keeps its place when the list refreshes.

Fix retries every stuck agent at once with Retry and the count, Update rebases every branch behind with Rebase all, and a click on a row opens its place. Questions an Auto run asked join the row of its plan.

#### One Runs entry for every run
<!-- gb area=sessions -->

Preset runs, orchestrated runs, Auto conversations and the agents you started sit in one rail entry, Runs, one row per request, newest first, each saying what it was. A link to the old Orchestrated, Agents or Auto agents page opens Runs.

### Fixed

- An agent Auto started that you stopped or declined leaves Next and shows in What was done, with Retry. <!-- gb area=agents -->
- An agent Auto started that a later agent replaced on the same branch no longer waits in Next. <!-- gb area=agents -->
- Auto agents that were deleted or moved to another session no longer show as stuck in Next, Now or What was done. <!-- gb area=agents -->
- A stuck agent in Next reads by its role and state, never the request Auto sent it. <!-- gb area=agents -->
- A stopped rebase of a branch that is still behind joins the branches behind card instead of a card of its own. <!-- gb area=sessions -->

## Goodboy v0.27.9

Every page shows the way up from where you are, and the text an agent writes appears live wherever it lands.

### Improved

#### A trail at the top of every page
<!-- gb area=app -->

Each page in a session draws a trail above its title, from the session down to the run, agent, artifact, branch, file or issue you are on. A crumb takes you up to that level, `⌘↑` goes up one, and Back after a crumb returns where you were.

The trail takes the place of the back links pages drew by hand. Tasks, Impact spend records and archived chats name their place in the band at the top of the studio, and an opened issue has its own address, so Back returns to the list.

#### Agent text writes in wherever it lands
<!-- gb area=agents -->

Ask answers and the workspace chat write in with the same fade as an agent's conversation, and stream as Claude writes. Auto child results, an agent's recorded outcome and the Debugger finding write in as they land.

Review replies and questions, decisions, commit and pull request text, orchestrator cards and handoffs fade in once as a run lands them. Text you open later or load after a reload shows whole.

## Goodboy v0.27.8

The Agents drawer reads like Activity, right click opens a Goodboy menu on every row, and Auto agents keep working until their task is done.

### Improved

#### The Agents drawer reads like Activity
<!-- gb area=agents -->

The Agents drawer draws the Activity rail: Now on top, each agent joined to the one that started it, the newest launch first and children above their parent. Every parent folds with its chevron or the arrow keys. A live tree opens, a settled one folds to one row that says how many agents it holds.

An agent Auto starts is named by its task, the same name in the drawer, the transcript, Next and Now. An Auto root reads its first ask.

#### Right click opens a Goodboy menu on every row
<!-- gb area=app -->

A right click on a session, agent, branch, pull request, changed file, check, review comment, decision or question row opens its Goodboy menu, never the system menu with Look Up or Translate. Rows in the Agents drawer, Activity steps and the session's Branches list gained one. Selected text in a message, a diff or a document, a text field and the terminal keep the system menu.

#### A steadier Now card with a Stuck state
<!-- gb area=sessions -->

The Now card keeps its groups in the order they started and shows one count of what waits on you, which takes you to Next. The tall color bar is gone.

When an agent Auto started cannot go on, Now says Stuck, names it and gives the reason in words. Answer and Stop sit right under the sentence, with Retry when the agent can run again. A finished agent shows what it reported.

#### One color per branch state
<!-- gb area=sessions -->

Each branch state has one color across the Now card and the rail: merged violet, approved and ready to merge green, open and in review blue, changes requested and conflicts amber, failing checks red. The branch stages draw as one connected track, each stage named on hover, and every branch row says one fact.

### Fixed

- Auto no longer sets money aside for each agent it starts, so a limit stops new agents only once it is really spent. <!-- gb area=agents -->
- An agent Auto started that keeps working is never cut at 30 minutes. Only one that shows no activity for 30 minutes is stopped, and its work is kept. <!-- gb area=agents -->
- A stopped, timed out or failed agent Auto started continues its own work in its worktree, keeping its commits, instead of starting over. <!-- gb area=agents -->
- A limit reached while agents run lets them finish, and their results reach Auto once you raise the limit. <!-- gb area=agents -->

## Goodboy v0.27.7

Auto checks and pushes what its agents write, Claude and Cursor answers show sooner, and hover facts sit in one card across the app.

### New

#### Auto checks and pushes its agents' work
<!-- gb area=agents -->

Mark a project script as an Auto check from its row in the folder's scripts. When an agent Auto started finishes its changes, Goodboy runs those scripts on the commit it ended on, and the card says Checks green, Checks red or Not checked with the reason. Run checks again runs them anew.

Auto can ask Goodboy to push the agent's branch. A push waits until the agent is done and its checks are not red, and Try the push again retries from the same commit. A force push keeps a backup of the online commit, waits for your Force push or Don't push, and Put back restores it. Agents Auto starts cannot push on their own.

#### Role glyphs in the Preset menu
<!-- gb area=workflows screen=workflows -->

Each preset in the Preset menu shows one role glyph per step, in step order, with +n after the fifth. Hover or focus a glyph for a card with its role, its step, model, effort, instruction and what it hands on. The arrow keys walk the glyphs.

### Improved

#### Focused briefs and branch facts for Auto agents
<!-- gb area=agents -->

An agent Auto starts reads its own brief and the goal, without the session's decisions, and the context drawer says so on every other part. Auto can hand it chosen decisions in full, give a scout a branch's commits, pull request, open review threads and checks, and add a scout helper under an agent waiting on a question. The card says when the branch changed online while the agent worked.

#### Claude and Cursor answers write in as they arrive
<!-- gb area=agents -->

With a Claude or Cursor CLI that offers partial output, an answer writes in as the model produces it, so the first words show sooner. Other providers and older CLIs write in whole blocks as before, and no text shows twice.

#### One hover card for facts across the app
<!-- gb area=app -->

A timeline role or model, a check, a usage limit, a commit mark, a diff file header, an artifact badge, an Agents row and a branch row now open one card of labeled facts on hover or keyboard focus. Short labels sit on the same surface as the card instead of an inverted pill.

Tooltips that repeated the text on screen are gone, and a name shows one only when it is cut. Screen readers hear a tooltip as the control's description, once.

## Goodboy v0.27.6

Answers write themselves in at a steady pace, every branch sits on one line of the Projects card, and a new overview tells each branch's story.

### New

#### Answers that write themselves in
<!-- gb area=agents -->

An agent's answer now writes itself in at a steady pace, with the newest words fading in softly. Only live text moves: a reload, an answer you open later, search and copy show the whole text, and with reduced motion on it appears at once.

On a long answer the view holds at its top while the rest writes in below, and Jump to latest follows it. A click, a selection, find, Stop or an error shows the rest at once.

#### New session overview to try
<!-- gb area=sessions -->

A Classic and New toggle sits left of New in a session header. Classic stays the default, the choice holds for every window, and going back to Classic from New offers Undo.

The new overview opens with Now: one row per branch with a track of seven steps, the step it stands at and what blocks it, with a dash for a step that does not apply. Next is one stack of cards, What was done lists finished work by day, and Full log opens the log in a drawer, where each Rebase all folds into one row.

#### Agents panel for runs and Auto
<!-- gb area=agents -->

Opening a preset run or Auto no longer swaps the session rail for its agents. Agents in the session tools (⌘⌥L) shows them as a tree: the run or Auto you have open, or every launch when nothing is open. An agent opens its transcript in the drawer, and Back to agents returns.

Like every drawer, it sits beside the page in a wide window and lies over it in a narrow one.

### Improved

#### Auto goes on until your spend limit
<!-- gb area=agents -->

An Auto tree no longer stops at a count of agents, turns or attempts. Only the spend limit you set stops it: it pauses at the limit and says what it spent, and Raise to or Change limit sets a new one in place, so the tree goes on.

#### One tree for every branch in the Projects card
<!-- gb area=sessions -->

Each branch is one line: its pull request state as a colored glyph, its title or branch name, and one chip only when something needs you. Live branches come first and finished ones fold into one line. Click a branch and its pages open under its row, with no level to step back from.

A divider separates one folder from the next, and chips, plus buttons and Abort end on one right edge.

#### Who does what on each branch row in Rebase all
<!-- gb area=sessions -->

While Rebase all runs, each branch row shows its own state: Rebasing, Queued, Conflict while it waits for Auto, Auto resolving with the file in its tooltip, Rebased by Auto until every branch Auto took is clean, or Failed with the cause in its tooltip. The card header counts Rebasing 2 of 9 with Abort beside it, then says Auto has the rest.

### Fixed

- A message typed in an agent's drawer went to Auto and shared Auto's draft. It now goes to the agent the drawer shows, with its own draft. <!-- gb area=agents -->
- The usage card clipped its values. It now fits its content, and a missing value shows a dash. <!-- gb area=agents -->
- The chat kept moving while you scrolled up and a row above showed or grew. The line you read now stays still, and the scrollbar jumps far less. <!-- gb area=agents -->
- The diff kept moving while you scrolled up and a file above showed for the first time. The file you read now stays still, and the scrollbar jumps far less. <!-- gb area=review -->

## Goodboy v0.27.5

The files list beside the diff stays where you left it while you scroll the changes.

### Fixed

- The files list beside the diff sometimes jumped up or down while you scrolled the diff. It now moves only to keep the file you are reading in view. <!-- gb area=review pr=2023 -->

## Goodboy v0.27.4

Next names the branch it opens a pull request for, a plan Auto already handed off stops asking for an implementer, and the rail says Projects again.

### Fixed

- The session rail called a git project's card Folders. It reads Projects again, and every plus button in the rail lines up on one edge. <!-- gb area=sessions pr=2021 -->
- Open a pull request in Next now names its branch, its menu lists the other branches without one, and Not now moves the card to the next branch. <!-- gb area=sessions pr=2019 -->
- Pull request cards disappeared for every branch while any agent ran. Now only the branch an agent is working on waits. <!-- gb area=sessions pr=2019 -->
- After Auto handed a plan to an implementer, Next still offered Start implementer until you switched sessions. The plan now shows as used right away, in every window. <!-- gb area=agents pr=2020 -->
- A plan Auto revised showed its old text until you switched sessions. The new text appears as soon as the revision lands. <!-- gb area=agents pr=2020 -->

## Goodboy v0.27.3

A folder without git is a full workspace: agents edit it in place, every turn is saved, and Auto picks each model from the role, the provider and the step.

### New

#### Plain folders without git
<!-- gb area=storage -->

A folder with no git history opens as a workspace. Goodboy asks what it is for, Code project or Documents, and preselects the answer from what the folder holds. An empty folder or a tie asks you at Create. Home, Folders and Storage show each folder's face, and Settings, Folders switches it later.

In a Documents folder, Word, PDF, Pages, Keynote, Numbers, Excel and PowerPoint files are read and never rewritten.

#### Agents edit in place, every turn saved
<!-- gb area=sessions -->

One session writes in a plain folder at a time, in the folder itself. Another session that wants to write waits, and can answer without editing meanwhile. Goodboy saves the files a turn may change before it runs, and each writing turn ends in a card with Review changes and Restore turn.

**Changes** in the session rail lists every turn with the files it added, changed or removed. Saved versions go 30 days after the session ends.

#### First commit, and git that appears later
<!-- gb area=sessions -->

Track a Code folder with git when it is created or later from Settings, Folders. Goodboy shows what goes in before the first commit and leaves out dependencies, build output and secrets.

When git appears in a folder on its own, a Code folder switches to it between turns, and a Documents folder asks once.

#### Models chosen by role, provider and step
<!-- gb area=providers -->

Auto picks a model for each role from one ladder per provider, five rungs from Quick to Top, and a small or large step moves the rung. The Models page shows what Auto runs for each size.

A switch for typed requests, off by default, lets a short classifier start a Scout, Planner, Debugger or Reviewer when it is sure.

#### New boot splash
<!-- gb area=app -->

Goodboy starts on a splash with the tile, the name and a progress bar that fills with each boot phase, then crossfades into the app. The window opens once the first frame is painted, so light theme never flashes dark.

### Improved

#### Select without checkboxes
<!-- gb area=sessions -->

Sidebar sessions and Board cards select by clicking with Shift, Option, Command or Control, or with Select in the row menu. Branches, Review and Storage keep their checkboxes.

#### Branch rows
<!-- gb area=sessions -->

A branch row reads the pull request title, else the branch name, with one signal: failing checks, a conflict or commits behind. The host shows as a logo alone, and rail cards sit on one inset.

#### Light theme backdrop
<!-- gb area=app -->

The backdrop glow is stronger in light theme, so it reads.

#### Agents and Auto agents markers
<!-- gb area=sessions -->

Agents no longer reads Deprecated. Auto agents keeps its Experimental marker, now in the attention yellow.

#### Composer toolbar in a narrow drawer
<!-- gb area=sessions -->

The composer toolbar stays inside a narrow drawer.

### Fixed

- A failed Auto start keeps its cause on the row. <!-- gb area=agents -->
- A history rewrite is no longer handed to Auto. Auto says to use the History flow or an Implementer. <!-- gb area=agents -->
- Auto gives a task that runs a command only to a role with a shell. <!-- gb area=agents -->
- Artifact text inside a code fence no longer shows in the chat, and a block that never closed stays text. <!-- gb area=artifacts -->
- A child's answer in the drawer renders as markdown. <!-- gb area=agents -->
- The close shortcut closes the terminal tab with the sessions list on screen. <!-- gb area=app -->
- A run's count row keeps its place when the run opens or folds. <!-- gb area=agents -->

## Goodboy v0.27.2

Setup is one guided flow, every surface says folder, and the session rail, rebase, Settings and update card get a pass.

### New

#### Setup in four steps
<!-- gb area=app -->

Welcome shows the Goodboy tile, then four steps: Agents, Tools, Workspace and First session. Setup pauses and resumes, and Home offers Resume setup while it is unfinished.

Agents are checked one by one, with sign in and install in place. One New workspace form covers repositories and plain folders.

#### Home with one New workspace door
<!-- gb area=app -->

Home shows the Goodboy lockup and one New workspace door, also on ⌘N. Each workspace row says how many folders it holds.

#### Rebase all
<!-- gb area=sessions -->

A rebase conflict asks in place. Rebase all rebases the clean branches with git and hands only the conflicted ones to one Auto run, with an opt-in to tidy commits.

### Improved

#### Folder instead of project
<!-- gb area=app -->

Every surface says folder for a Goodboy folder. Search and the palette still find the old words.

#### Session rail and sidebar
<!-- gb area=sessions -->

The plus on the Folders card connects a folder, and the plus on a folder row makes a branch or worktree. Sessions and Monitoring carry a dot instead of top bar banners, and Impact is back in the sidebar.

The Sessions filter is rebuilt. Archive asks first, with one confirm for many sessions, and keeps agents running. Long branch names are cut at the end.

#### Next and Activity
<!-- gb area=inbox -->

Next no longer repeats what Activity offers, and Activity icons match their concepts. Runs, Orchestrated, Agents and Auto agents explain themselves in two lines.

#### Auto results under the turn that read them
<!-- gb area=agents -->

Each child's result sits in that child's card, under the turn that read it.

#### Guide and Settings
<!-- gb area=settings -->

The Guide opens on chapter pages, with search. Settings is a tree with App, Workspace, Providers and models and Integrations, and iPhone pairing now sits in Settings.

#### Search and the palette
<!-- gb area=app -->

⌘K and ⌘F are compact.

#### One update card
<!-- gb area=app -->

Updates use one card, and the version pill stays on one line. What's new shows dates.

#### Rows with their actions
<!-- gb area=app -->

Notification, commit, storage and branch rows show their actions where they belong. The macOS menu bar and the Goodboy menu are rebuilt.

#### Provider and integration pages
<!-- gb area=providers -->

Provider and integration pages have one menu, and their dots only mean needs you.

#### Newer models and corrected prices
<!-- gb area=providers -->

Haiku 5.5, GPT-6 Luna and Sol, and the current Cursor, Gemini, OpenRouter and opencode rows are listed, with corrected prices and context windows.

### Fixed

- File versions read the session marker again. <!-- gb area=sessions -->

## Goodboy v0.27.1

Every start reads one verb, a finished orchestrated run takes a hint to keep going, and a question opens the agent that asked it.

### Improved

#### One verb for every start
<!-- gb area=sessions -->

Starting work reads the same everywhere: Run a workflow, Run an orchestrator, Start an agent and Start an auto. The New menu, drawer titles and their buttons, page headers, empty states, the palette, the composer plus menu, onboarding and the Guide all use them. Search still finds the old names.

#### Roles in a readable list
<!-- gb area=agents -->

The Role picker in Start an agent opens under its chip as a one column list, each role with its icon, its name and a one line hint, instead of tiles one letter wide.

#### Experimental and Deprecated markers
<!-- gb area=agents -->

On the session rail, Auto agents carries a quiet Experimental marker beside its count and Agents a Deprecated one. Hover the marker to read why in one short line; the count has its own tooltip.

#### Start an auto from the Auto agents page
<!-- gb area=agents -->

The Auto agents page has no composer of its own. Its empty state offers Start an auto, and once it has rows its header does. Both open the Auto form of the New drawer, with files, model and limit.

#### Continue a complete orchestrated run
<!-- gb area=workflows -->

A complete orchestrated run ends with a Continue with a hint field. Send a hint, with files if you need them, and the orchestrator picks the next step. When the run can't reopen, it stays complete, keeps your text and shows the reason with Retry.

Add step is on preset runs only, since the orchestrator picks the steps of an orchestrated run.

#### Open the agent that asked a question
<!-- gb area=sessions -->

The role in a question's title opens the agent that asked it, and a Questions row has a menu with Open question and Open the agent. An agent you started opens its conversation at the question, and a step of a run opens on that run.

### Fixed

- The dimmed area behind a drawer keeps the rounded top left corner of the page instead of squaring it off. <!-- gb area=app -->
- In a narrow window, a drawer beside the page no longer runs under the session tools column, so its buttons and Close stay in view. <!-- gb area=app -->

## Goodboy v0.27.0

Each session gets its own rail and tools column, every page shares one header, and comments, repositories and titles each take one click.

This version updates your data in one direction. To go back to 0.26, restore the backup Goodboy made before updating.

### New

#### A session rail beside the page
<!-- gb area=sessions -->

The sidebar always shows the workspace: New session, the doors, Pinned and Sessions. An open session has its own rail with its pages, a Projects card and a Linked card, and it steps into a worktree, a run or Auto, with a back row to return. Folding, stepping in and opening a drawer each move in one motion.

The Projects card is a tree: each project, then its branches, each starting with its pull request icon in its state color, then the branch's Pull request, Comments, Files and Checks. The foot shows what the session spent against its limit, with Archive and Delete under it.

⌘B folds the sidebar, and ⌥⌘B folds the session rail or the inner column of any page, such as the chat list. In a narrow window the sidebar folds first, then the rail.

#### Session tools in one column
<!-- gb area=sessions -->

Ask, Terminal, Explore, Context and Scripts sit as icons in a thin column at the right of the session, the same on every page and rail level. Each opens its pane beside the page, one at a time, also with ⌘L, ⌘⌥T, ⌘⌥X, ⌘⌥C and ⌘⌥S. The terminal pane switches its folder from one picker, the project then the branch.

#### Repository status in the top bar
<!-- gb area=app -->

A Repositories entry beside the workspace switcher says which repos have something to pull, such as 3 behind or Diverged. Goodboy fetches every 5 minutes without moving a local branch, and Settings, General, Repositories sets 15 or 30 minutes or Off.

Its list puts the repos that need you first, with Pull on each and Pull all once two can pull. The rest fold into one line, such as 18 up to date.

#### Orchestrated runs on their own page
<!-- gb area=workflows -->

Orchestrated runs have their own page after Runs. A run reads as a checklist of steps, each with why it was chosen, and the line under it says what the orchestrator does next. The composer sends a hint for the next decision, or Send now to read it at once, and a step opens in a pane.

#### Four ways to start a session
<!-- gb area=sessions -->

New session asks how you want to start: Pick up a task, Run a workflow, Orchestrate or Ask an agent. Projects is a search field with chips that opens on Suggested, then All projects. The New menu on the Overview opens the same forms beside the page.

#### Auto agents page
<!-- gb area=agents -->

Auto has its own page beside Agents, marked Experimental, and no longer needs a switch in Settings. Each hand off shows its role and result, an agent Auto started opens in a pane with its brief and conversation, and Auto asks which project to use when it cannot open one. Images you attach reach the agents it starts.

When Auto cannot decide its next step, it reads Blocked with the reason and Retry. Stop and Retry work from every Goodboy window.

### Improved

#### One header on every page
<!-- gb area=app -->

Every page starts on the same header row, at the same height and inset, so the rail, the page, the tools column and an open drawer share one title line. A page that loads shows its own skeleton, and an empty page says so under its title.

#### Review comments open in a drawer
<!-- gb area=review -->

Comments is one full list. A row opens the comment in a drawer with the code around the line, its thread, and Fix, Reply and Skip with their keys F, R and S. J and K move to the next or previous comment, Fix comments sits in the Branch header, and Back returns from it to the comment.

#### Rename a session from its title
<!-- gb area=sessions -->

The Overview is titled with the session name, and one click renames it in place. Enter saves, Escape cancels, and a ring at the end fills toward the new 120 character limit. A rename that fails keeps your text and offers Retry.

#### Board and List on the Sessions page
<!-- gb area=sessions -->

The Sessions page switches between Board and List and remembers the choice. A Board card shows the title, the project and one signal, with a thin line at its edge in its stage color, blue and breathing while running.

List puts each session on one row and groups the rows by the same stages as the board, each group with a dot in its lane color.

#### Quiet sessions move to Inactive
<!-- gb area=sessions -->

A session with no activity for three days moves to an Inactive group at the bottom of the sidebar, and its row says how long, such as inactive 5d. Pinned, open, running and waiting sessions never move there, and touching one brings it back up.

#### Agent pages read as a conversation
<!-- gb area=agents -->

An agent page shows each turn as your message, one line for its steps, the final answer and a footer with model, time and cost. View transcript opens the full record in a pane. The Agents page is one grid with fixed columns.

#### Tasks grouped and filtered
<!-- gb area=inbox -->

Tasks shows For me or All, with a filter menu and Group by, in groups of five. Enter opens an issue in a pane, Enter again starts work on it, and Open full gives it the whole page.

#### Preset runs step by step
<!-- gb area=workflows -->

A preset run opens in the session rail with its steps, Add step and its limit, and the line under the page names the next thing to do. Pause run and Stop run sit in the run header, and Resume run takes the place of Pause run once paused.

The time on a step and on that line counts only the time agents worked, never a wait for you. The Runs list is one grid grouped In progress, Finished and Archived.

#### Limit is the one word for spend
<!-- gb area=workflows -->

Spend cap reads Limit everywhere: runs, sessions, Auto and Run defaults. A run that stops at its limit says so with Raise limit, and the limit at the session rail foot opens its editor on every level.

#### Workflow history and one terminal list
<!-- gb area=workflows -->

A workflow row shows its last run and opens the history of its runs in a drawer. The Terminal page lists every terminal in one grid, grouped by session.

#### Changed files in a rail on the right
<!-- gb area=review -->

The changed files of a branch sit in a rail on the right of Files, with the lines added and removed in two aligned columns. Drag the rail wider or fold it, and Files in the toolbar, F or / opens it again.

#### Context as cards, questions in a drawer
<!-- gb area=sessions -->

Context reads as one scroll of cards: goal, decisions, summary and Explanations, each with its count. Explanations is the new name for what agents explained about your topics, apart from the summary's Learned block. The Questions page lists Needs you and Answered, and a row opens its card in a drawer.

#### Chat on one reading column
<!-- gb area=agents -->

The chat title, answers and message box share one column at every width. A session started from a chat leaves one quiet line under the answer that opens it. A chat row starts with its state, which turns into a checkbox to select it.

#### Selects open under their trigger
<!-- gb area=app -->

Every select, picker and filter opens under its trigger, aligned to its start. Each preset in a start form shows the provider marks of its steps, and Report a bug opens beside its icon.

#### Workspace switcher in one click
<!-- gb area=app -->

The workspace switcher puts the current workspace on top with Link a repository and Manage projects, then the others in one list: a click switches, and the window icon opens one in a new window. The sidebar foot shows one Goodboy lockup, and the window has a faint backdrop glow.

#### Row actions in sight
<!-- gb area=app -->

Actions no longer wait for the pointer. Chat rows, notifications, files in Explore, scripts, artifacts, review comments and line comments show their actions or a menu at rest. A menu always holds two or more actions, and a lone action is a quiet button.

### Fixed

- A fix for a failed check stays on the worktree it started on after another worktree is added. <!-- gb area=review -->
- A long chat keeps its place while new turns arrive. <!-- gb area=sessions -->
- Retry on an agent that Auto started goes through Auto. <!-- gb area=agents -->
- A worktree that git refuses to remove from Next keeps its card and its folder, shows the error, and Remove worktree tries again. <!-- gb area=sessions -->
- After you answer Auto, it rests instead of reading that it is still deciding what to do next. <!-- gb area=agents -->
- A message sent to Auto from another window reaches it once, even when the first try timed out. <!-- gb area=agents -->
- A right click on a board card or a list row opens its menu instead of selecting a word. <!-- gb area=sessions -->
- An orchestrated run shows its guidance once instead of twice. <!-- gb area=workflows -->
- An icon in a filled button takes the color of its label. <!-- gb area=app -->
- A drawer that closes over the page keeps its content while it fades out. <!-- gb area=app -->

## Goodboy v0.26.0

One New drawer starts a run, an agent or a document, a failed check goes from Analyze to Push, and terminals follow your worktrees.

This version updates your data in one direction. To go back to 0.25, restore the backup Goodboy made before updating.

### New

#### The New drawer
<!-- gb area=sessions image=new-drawer -->

New in a session opens one drawer with three tabs. Run takes a goal and plans the steps, as Orchestrate or from a saved preset. Agent starts one role. Write drafts a report or a wireframe.

The button is filled when nothing in the session is running, blocked or waiting on a question, and neutral otherwise. Autonomy, Starts and Spend cap sit at the end of Run, and Save as preset keeps a run you like.

#### Fix a failed check from Analyze to Push
<!-- gb area=review image=ci-fix -->

Analyze asks an agent why a check failed, Start fix commits a fix on the branch, and Push sends it. A committed fix reads Fixed, not pushed, and both the Checks row and the Next card offer Push.

The Debugger drawer opens with the outcome in one line, Push as its one primary action, and Analyze, Fix and Push as one-line steps. After the push it shows the check result: it passed, or it still fails with Analyze again. Nothing restarts on its own.

#### Terminals grouped by worktree
<!-- gb area=app image=terminal-tabs -->

The Terminal page groups terminals by session with one row per worktree. Each worktree shows its terminals as tabs with a plus to add one, and Open session on a group goes to that session. A port a terminal listens on shows as a chip on the tab and summed on the worktree, and a click opens it on localhost.

Tabs come back after a reload or a restart in the same order with the same active tab. A restart reopens each on its folder with its saved scrollback and the line "Session restored. The previous process ended."

#### Hints when a fix starts
<!-- gb area=review -->

Every start that launches a fix has one quiet line, Add a hint. It opens a field for what the agent should weigh, and your words go with the start. Fix comments, Start fix in the Debugger drawer, Analyze again, Fix with agent after a failed push and Rewrite with an agent have it.

A failed start keeps what you typed. The hint is never posted to GitHub, GitLab or Bitbucket.

#### Auto agent, an experiment in Settings
<!-- gb area=agents screen=settings/app -->

Auto answers a question itself and, when there is something to make, hands it to a Planner, Implementer, Tester, Reviewer or another role, chooses a model for each and reads what comes back. It is off until you turn on Auto agent in Settings, under Experiments.

Auto shows as one row in the Overview. Its chat has a Work list, a card for each agent it starts and Approve plan, and a Spend cap is set once per workspace. Move to Auto in an agent's menu hands it an agent you started, and Detach from Auto takes it back.

### Improved

#### One selector on the New session page
<!-- gb area=sessions image=new-session-page -->

The New session page has one compact selector with Pick up a task, Run a workflow and Ask an agent, and a line under it that says what the choice does. Discard draft and Start blank sit on the same row.

Run a workflow and Ask an agent are the same form as in the New drawer, at page width.

#### Esc closes New session and keeps your draft
<!-- gb area=sessions -->

Esc closes the New session page and takes you back to where you were. If you wrote something, Esc asks whether to keep the draft or discard it, and keeping it leaves New session ready with your text.

#### Fix and Transcript tabs in the fix run drawer
<!-- gb area=review image=fix-run-tabs -->

The fix run drawer has two tabs. Fix shows the status, the comments the run covers, what it did and its commits, each fact once. Transcript shows the whole conversation.

It opens on Transcript while the run works, and on Fix once it ended or asks a question. A dot on the other tab says when something new happens there.

#### One Push at a time
<!-- gb area=review image=one-push -->

Push in the Branch header always covers every ready comment. When nothing needs a decision it pushes on that click and says what went out in one line.

Otherwise a preview lists every commit that goes out, and its one Push sends them all. Push only this one in a comment's actions sends just that fix, and hides while the preview is open.

#### Buttons say working, done or failed
<!-- gb area=review -->

While Push, Rebase, Merge or another Branch header action runs, its button shows the pending word, such as Pushing, and ignores more clicks. When it finishes, a line under the header says what happened until you dismiss it or start the next action.

#### Next shows the role on its button
<!-- gb area=sessions image=next-grid -->

Next offers one short button such as Start, Analyze or Push. When the button starts an agent, its icon is that agent's role in its color. Other ways to do it, such as starting a tester, sit in the more menu, where pointing at one shows its role.

Not now says Dismissed with Undo, and Cmd+Z brings back the last dismissed suggestion, several times in reverse order.

#### Short worktree names
<!-- gb area=sessions -->

A new worktree gets a short folder name such as gb-7k2q9x. The session and the branch show next to it. Worktrees you already have keep their folder.

#### Images show in the message box and in chat
<!-- gb area=agents image=chat-image -->

An image you attach shows as a thumbnail in the message box and in your message, and a click opens it large.

#### One rule for drawers
<!-- gb area=app -->

A side drawer pushes the page from a 1024 px column and a reader drawer from a 1344 px column. Below that they lie over it, and the New drawer always does. Closing a drawer over the page leaves the page where it is, and the drawer fades out.

Drawers open with focus on the panel instead of on the close button.

#### The provider row in the step picker
<!-- gb area=workflows -->

Pin a model in a workflow step shows the compact provider row of the model picker, then Model, Version and Effort, instead of large named cards.

#### Autonomy reads Ask me, Balanced and Autopilot
<!-- gb area=workflows -->

The three autonomy levels have one name each in the run drawer, the run menu and Run defaults. Your saved choice carries over.

### Fixed

- Stop waits until the process has exited. If the agent cannot be stopped it stays running with the error shown, and a second press tries again. <!-- gb area=agents -->
- A queued message stays saved until the provider accepts it, so a refused send puts it back and a crash no longer loses it. <!-- gb area=agents -->
- An opened Activity row keeps a long decision inside the column, and the row grows with it. <!-- gb area=sessions -->
- A scout fan-out whose child ended blocked or stopped no longer waits for good, and consolidates once. <!-- gb area=agents -->
- A change typed in the planner's chat reaches the planner with its current plan, and the chat says when the plan did not change. <!-- gb area=workflows -->

## Goodboy v0.25.1

Decisions can be marked as read, Ask has a Reset chat, the chat transcript fills its column, and question blocks and diff stats show right.

### Improved

#### Mark the changed decisions as read
<!-- gb area=sessions image=mark-read -->

Mark as read on the changed section of Decisions clears what changed since you last looked and the dot on Context. Only Decisions has a changed section.

#### Reset chat in Ask
<!-- gb area=agents image=ask-reset -->

Reset chat in the Ask header starts a new chat and keeps the old one under Earlier. Cmd+N is the new thing of the page you are on: a new chat on Chat, a new terminal on Terminal, Reset chat inside Ask. Cmd+K goes anywhere else.

#### The chat transcript fills the column
<!-- gb area=agents image=transcript-width -->

Messages in a chat use the whole column instead of a narrow strip beside empty space. Only the column itself is capped, so long replies read the same on a wide window.

#### Side column info lines up
<!-- gb area=sessions image=side-column -->

The side column puts every count and dot on one edge. Chat and Terminal always show their plus. Chat counts running chats and shows a dot for a new reply. A session with several branches reads "3 branches" with no diff, and one branch keeps its +/- diff.

### Fixed

- The diff stat column is no longer cut when a count has many digits. <!-- gb area=review -->
- A question block whose opening tag ends with one bracket shows as a question card you can answer instead of raw text. <!-- gb area=agents -->
- A context block with an arrow in an attribute is stripped from the transcript instead of showing as text. <!-- gb area=agents -->

## Goodboy v0.25.0

You edit branch history live with Undo and Redo, the session terminal moves to a drawer, and Monitoring, Resolve and the queue get clearer.

### New

#### Edit branch history live
<!-- gb area=review image=live-edit -->

Commits applies each edit to the branch at once, with Undo and Redo in the header. A conflict stops the edit and leaves the branch as it was. Uncommitted work is stashed first and brought back after.

#### Previous versions
<!-- gb area=review -->

Every history edit and rebase keeps a version of the branch. The Previous versions drawer lists them with the reason each was kept, and Reset branch returns to one.

#### Fix a failed push
<!-- gb area=review image=push-failed -->

When a push fails, Fix with agent starts an agent on the failure, and Open terminal here opens a terminal on the worktree with the command ready. The agent commits and Goodboy pushes again with the same lease.

#### Read queued messages
<!-- gb area=workflows image=queue-read -->

When a run finishes with messages waiting, Read queued message hands them to the orchestrator in one turn. A stopped run offers Resume and read. Nothing starts on its own.

### Improved

#### Rebase from the base row
<!-- gb area=review image=rebase-base-row -->

The base row of Commits says how far the branch is behind and holds one Rebase onto latest button. Pick another branch in the row to rebase onto it. A version of the current history is kept.

#### One terminal list, in a drawer
<!-- gb area=sessions image=terminal-drawer -->

A session's terminal opens in a right drawer next to the transcript and shares one list with the Terminal page. Cmd+Alt+T toggles it on the active worktree. The session terminal lens is gone.

#### A clearer Monitoring grid
<!-- gb area=sessions image=monitoring-grid -->

Monitoring has column headers for Port, Label, Opened by, Process, Up, CPU and Memory. Agent children are indented and terminal rows say what they are, with the process and its pid.

#### Running counts in the column
<!-- gb area=sessions image=running-counts -->

Terminal and Monitoring in the side column show how many are running and in use, and a dot when the column is collapsed. Pinned ports are checked every 30 seconds while Monitoring is closed.

#### Actions in the file header
<!-- gb area=review image=file-actions -->

A file's header holds icon actions with tooltips for Open in editor, Show whole file and Copy path. Show whole file opens a drawer with its own unified and split switch.

#### Resolve in one run
<!-- gb area=review image=resolve-words -->

Resolve is one run with one set of words for Working, Ready, Applied, Failed and a question. A reply the agent asks for shows as a question and a final report no longer reads as one.

#### Branches follow your agents
<!-- gb area=agents -->

An agent that renames or splits a branch does it through Goodboy, so the mounted worktree follows the new name. A branch deleted on the remote shows a Remove button, and Restore branch when Goodboy kept a copy.

#### Queue is the primary
<!-- gb area=agents -->

In the message box Queue is the primary action on the right and Read now sits beside it as a ghost button.

### Fixed

- A tooltip no longer sticks in the file tree after you scroll. <!-- gb area=review -->
- Search fields show one focus ring, not two. <!-- gb area=app -->
- Resolve no longer says a thread is no longer on this branch when it is. <!-- gb area=review -->
- Continue is not offered while the run works. <!-- gb area=review -->
- A final report is no longer shown as a question. <!-- gb area=agents -->
- A new agent opens on Transcript when its Brief is empty. <!-- gb area=agents -->

## Goodboy v0.24.1

Ports sort into four groups, Terminal works like Chat, the side column is tidier, and pushes, deletes and popovers behave.

### Improved

#### Ports in four groups
<!-- gb area=sessions image=ports -->

Monitoring lists a port in one group only: Pinned, Run by Goodboy, From workspace or Listening on this Mac. Pin a port adds one with an optional description, and a row's menu offers Pin, Edit description, Unpin and Hide. Show hidden ports brings hidden ones back.

#### Terminal works like Chat
<!-- gb area=sessions image=terminal-page -->

Terminal opens a page like Chat, with a first-run state and any linked worktree one click away. Cmd+K has Terminal and New terminal. A + beside Terminal in the side column starts one.

#### A tidier side column
<!-- gb area=app image=side-column -->

The + sits on the Chat and Terminal doors, and New session is the first row of your sessions. A session row shows its branch name, its diff and a Running tone, and the column spacing is even.

#### The Debugger drawer in boxes
<!-- gb area=review image=debugger-drawer -->

The Debugger drawer shows what it was given, the cleaned failing log and its proposed fix in separate boxes. When it offers options, Start fix begins the one you choose.

#### A clearer identifier popover
<!-- gb area=review image=identifier-popover -->

Double click an identifier in Files and the popover lists the definition first, then the uses, changed lines first. Paths are split into folder and name, long snippets are cut, and Show more opens the rest with arrow keys.

#### Artifact pages use the full column
<!-- gb area=artifacts image=artifact-width -->

Plans and reports fill the page's column instead of a narrow reading strip. The drawer keeps the reading width.

#### Shorter feature pages
<!-- gb area=app -->

Every feature page in the docs and on the site is a name and up to three sentences.

#### Legacy layout is gone
<!-- gb area=settings -->

The Legacy layout switch in Settings, App, General is removed, and with it the top bar buttons and footer it brought back. The side column is the only layout.

### Fixed

- Exiting a shell closes its terminal tab. <!-- gb area=sessions -->
- Picking from a list inside a popover no longer closes the popover. <!-- gb area=app -->
- Deleting a blocked agent clears its Needs you. <!-- gb area=agents -->
- Not now fades while a step runs. <!-- gb area=sessions -->
- Force push N commits counts your commits and pushes with lease after you confirm. <!-- gb area=review -->
- A failed push says why. <!-- gb area=review -->
- The diff tree has no stacked guide lines. <!-- gb area=review -->
- The Explore folder dot is amber. <!-- gb area=sessions -->
- The Workspace folder chip is removed. <!-- gb area=sessions -->

## Goodboy v0.24.0

The Branch page is one page, Terminal and Monitoring join the column, and one drawer fixes every open comment.

This version updates your data in one direction. To go back to 0.23, restore the backup Goodboy made before updating.

### New

#### The Branch page is one page
<!-- gb area=review image=branch-page -->

A rail on the left lists the sections of the branch, Overview, Comments, Files, Commits and Checks, and only the ones that make sense. With no pull request it shows Overview, Files and Commits, and Comments once a note exists. There is no tab strip and no back link: the crumb above the title is the way up.

Every section sits on one centred column, so nothing moves when you switch. Comments lists your notes and the host's threads together, with a chip on each row. A note stays on its branch, and Post to GitHub moves it into your review draft. A branch with no pull request opens a create form with Write with Scribe, the base branch, Draft or Ready, reviewers and the issues it closes.

In Files, Show more lines opens the context around a change, up to the whole file, and a double click on a name shows where it is defined and used. A pull request held for a merge reads Queued, with Cancel auto-merge in its menu.

#### Fix comments in one drawer
<!-- gb area=review image=fix-comments -->

Fix comments opens a drawer beside the page with every open comment, your notes and the host's, grouped by file. Start fix runs one agent through the ones you check, and Analyze only leaves its changes as proposals.

Each comment ends in a plain outcome: Fix proposed with Apply fix, Question with Answer, No change with the reply it drafted, or Failed with Retry. Apply 3 fixes and Post 2 replies act on all of them, with one Undo. A branch runs one fix at a time, and later work says Queued, after the current fix.

#### Analyze a failing check
<!-- gb area=review image=analyze-fix -->

Analyze on a failing check starts the Debugger. It reads the log and the changed files without changing anything, then shows its finding and a proposed fix in a drawer. Start fix begins an Implementer on the branch with that proposal in one click, and Dismiss drops it. The check's row says Debugger proposes a fix until you choose.

#### Terminal
<!-- gb area=sessions image=terminal-studio -->

One studio lists every terminal of the workspace and of its sessions. A new terminal opens in the workspace folder, with chips to open one in any worktree or the main checkout. A busy terminal shows its command, an exited one offers Restart, and the shells and their output are still there after a reload. ⌃` opens it from anywhere.

#### Monitoring
<!-- gb area=sessions image=monitoring -->

Monitoring says which ports are taken and by whom: a worktree, a main checkout, or a script, terminal or agent Goodboy started. Watch a port adds one, and a port held while other worktrees run agents against the same project says so. Stop acts on the row at once, Force stop follows if the process stays, and Leftovers lists what an earlier run left behind.

#### Start one session from several issues
<!-- gb area=sessions image=start-many -->

Pick up to five issues in Tasks and start one session from them. The first names the branch, the brief is written from the whole set, and every issue is linked to the session. The button reads Start from HBL-412 and 2 more, and a line under it lists the issues the session closes when it merges.

#### Write a title and goal from linked work
<!-- gb area=sessions -->

A session started blank and linked to issues offers Write on its Overview. Goodboy drafts a title and a goal from up to five linked issues, and you edit them before Use title and goal. One Undo takes both back. Nothing is written until you press it.

#### Test a provider connection
<!-- gb area=providers screen=settings/providers -->

Test connection on Claude, Codex and Cursor makes a real account call and shows how long it took, or why it failed. History lists the last 20 changes to the provider's account in a popover.

### Improved

#### Drawers sit beside the page
<!-- gb area=app image=drawers -->

The plan, report, file and diff drawers open in their own container beside the page, and you drag the edge to resize each. Where there is no room, a drawer lies over the page. The page keeps its width, and Expand is gone.

#### One title and one main button on the run page
<!-- gb area=workflows image=run-header -->

The run page has one title, one main button and plain crumbs: Session, Runs, Run. Review plan, Resume or Stop run sits at the right, and Ask after the plan or Run on its own is one control. Step rows show the model over its effort. Make preset is gone.

#### A rebase is one job
<!-- gb area=sessions -->

A rebase shows as one banner under the Branch header, on every section. When it would touch files you have not committed, Stash and rebase sets them aside and brings them back. If that conflicts, they stay in a stash and the banner says so. A stopped rewrite offers Retry with a note, and a result that differs from your branch opens as a review before you accept it.

#### Commits shows one column
<!-- gb area=review -->

At rest, Commits is the branch as it is, with Rebase on main on its first row and a Keys button under the list. The panel with what the branch becomes opens when you plan a change. Backups sits in the menu, and Restore previous history asks beside its button.

#### Explore shows the project and what changed
<!-- gb area=sessions image=explore-changes -->

A chip says which project you are browsing, and opens a list when the session has several. Changed files carry M, A or D, and Changed lists only those. A file opens in a drawer with colored code, and a changed file adds a Changes view. Browse files on a project in the Overview opens Explore there.

#### Scripts shows what is running
<!-- gb area=scripts image=scripts-live -->

Scripts groups each project into Services and Tasks. A running service shows its port, uptime, CPU, memory and last output line, with Stop and Restart in view, and says when another worktree holds its port. A task shows its result, duration and age. A project with nothing pinned shows Suggested scripts with a Pin on each.

#### Filters in a rail for Tasks and Notifications
<!-- gb area=inbox screen=inbox -->

Tasks and Notifications put their filters in a rail beside the list, and fold them into one Filters button in a narrow window. Tasks opens with nothing open beside the list: Enter or a click opens a row, and Esc closes it.

#### Settings, Projects reads in groups
<!-- gb area=settings screen=settings/workspace/projects -->

Starred projects sit under their own heading, apart from Other projects. A project's scripts live in its card with a Pin on each, and one Terminal folder row says where new terminals start. Pickers with six or more projects show the same two headings.

#### Sessions has a filter and a list that stays put
<!-- gb area=sessions -->

The funnel in the Sessions header narrows the list by status or project, sorts it and groups it by PR state, Stage or Project. A badge counts the filters, and a line under the list says how many it hides, with Clear. Sessions that need you stay on top, and the rest follow their last activity.

#### Move an issue between the session and a branch
<!-- gb area=sessions -->

Move to on a linked issue puts it on the session or on any open branch of its project, at once, with an Undo toast. You can also drag the issue chip onto a branch row, and hold Alt to copy it instead.

#### The models you see are the models that run
<!-- gb area=settings screen=settings/providers image=models-page -->

One rule now picks the model for every role, step and run, and the Models page, the run pill and the builders all read it. A pin on a provider that is Off shows why it is skipped. Reset all to Auto asks beside its button.

#### Theme toggle in the top bar
<!-- gb area=app -->

A button in the top bar switches between light and dark. Settings keeps the choice of following your system.

#### One row of create buttons
<!-- gb area=app -->

The sidebar starts with + Session, + Chat and + Terminal in one row.

#### Confirms open beside their button
<!-- gb area=app -->

Delete, Close, Reset and Remove ask in a popover anchored to the button you pressed, with Esc to cancel. Anything you can take back acts at once and offers Undo.

#### Tooltips show the shortcut
<!-- gb area=app -->

An icon button's tooltip names its key, written the same way everywhere, and a cut-off name shows in full on hover.

#### An update card beside the chip
<!-- gb area=app -->

An update that is ready opens a card beside its chip with Restart now, Later and What's new. Later snoozes that version.

#### A Words chapter in the Guide
<!-- gb area=app -->

The Guide has a Words chapter near its start, with the terms Goodboy uses, one sentence each.

#### A chat that starts on one stage
<!-- gb area=agents -->

A chat with no message is one centred stage: Ask about your workspace, the message box and up to three suggested questions.

### Fixed

- Issues you tracked in the Board's Ongoing row are starred in Tasks, and the row is gone. <!-- gb area=sessions -->
- A project's old model settings no longer override the Models page. They stay saved until you apply or discard them. <!-- gb area=settings -->
- Open on a folder in Explore opens the folder, and a link to a folder lists as a folder. <!-- gb area=sessions -->
- Start fix on a check and Continue on an agent start one run, even when pressed from two places. <!-- gb area=agents -->
- Tooltips show a shortcut in one format everywhere. <!-- gb area=app -->

## Goodboy v0.23.2

Providers say what they know, the Models page shows the model each task runs, and a long list of small breakages is fixed.

### Improved

#### Providers say what they know
<!-- gb area=providers screen=settings/providers image=provider-standing -->

A check that times out says Can't check and keeps the last state it knew, never Not signed in. A first Not signed in answer is checked once more after 12 seconds. Tokens found on this Mac show apart from a confirmed sign-in. After three refused runs, Auto stops picking that provider, and a refused run leaves a quiet line in the transcript.

#### The Models page shows each model
<!-- gb area=settings screen=settings/providers image=models-will-use -->

Each role and task prints the model it runs, marked Pinned or Auto, with the reason when a pin is skipped and Back to Auto for pins that cannot run. A project's own model settings show on the page, with Use this page instead to clear them.

### Fixed

- The model you set for the orchestrator is the one that runs when a project is mounted. <!-- gb area=agents -->
- Run plan no longer comes back after you approve a plan. <!-- gb area=sessions -->
- The message box stays inside the window on an agent page. <!-- gb area=agents -->
- Delete all notifications opens beside its button and deletes what it says. <!-- gb area=inbox -->
- Mark all seen and Discard are visible buttons instead of hidden in a menu. <!-- gb area=agents -->
- Tasks opens without opening the first issue. <!-- gb area=inbox -->
- The diff tree keeps your folds and never opens a folder as you scroll. <!-- gb area=review -->
- A rebase checks for uncommitted files before it starts, and says which ones stop it. <!-- gb area=sessions -->
- The pull request form cannot be raced while Scribe writes the text. <!-- gb area=review -->
- Open in editor opens your editor. <!-- gb area=app -->
- Tooltips no longer cover the menu they belong to. <!-- gb area=app -->
- The Guide is in the Goodboy menu again. <!-- gb area=app -->
- Chat reopens your last chat. <!-- gb area=sessions -->
- The collapsed rail keeps your pins in place. <!-- gb area=sessions -->
- Scripts stop with all their processes, and processes a turn started stop with it, leaving no zombies. A helper run that goes quiet stops after 10 minutes. <!-- gb area=scripts -->

## Goodboy v0.23.1

Workflow steps, agent start and handoffs keep the provider you pick in the model picker.

### Fixed

- The model picker in workflow presets, steps, agent start and handoffs keeps the provider, model and effort you pick. It used to snap back to the previous provider. <!-- gb area=workflows -->

## Goodboy v0.23.0

A page for the pull request on every host, review notes in their own drawer, branches in the sidebar, one frame for every page, and Tasks in place of Inbox.

### New

#### A page for the pull request
<!-- gb area=review image=pull-request-page -->

The Pull request tab is the first tab of the Branch page, on GitHub, GitLab and Bitbucket. Rename the pull request and edit its description in place, then read its activity, reviewers and checks beside it. Merge offers the methods the host allows. A branch with no pull request offers Create pull request on the same tab.

#### Review notes in their own drawer
<!-- gb area=review image=review-notes -->

Notes N opens the notes you left on your own diff in a drawer, apart from the comments on the pull request. Fix, accept, close and delete work on a note as on a comment, and fixes on notes stack in the same lane as fixes on comments. Resolving a note never touches a thread on the host.

#### Branches of a session in the sidebar
<!-- gb area=sessions image=branch-rows -->

A session lists its branches under its row in the sidebar. One click switches the page to a branch. You can move pins up and down, and pinned sessions show on the rail when the sidebar is folded, with a flyout for the rest.

#### Start from an issue in one block
<!-- gb area=sessions image=start-from-issue -->

Start from an issue opens the New session draft with the issue picked and its brief being written. Pick how to work and press Start: the session, the run and a Follow toast come in one step. Review pull request starts a review from Tasks or from a pasted pull request link.

### Improved

#### Model and effort on every step row
<!-- gb area=workflows image=step-rows -->

Rows in Activity and Runs show the model and its effort instead of the role name, with the role as a small icon. Runs gets the same hover card as Activity. Both places read in the same order: icon, title, model, then time and cost.

#### Comments say where each fix stands
<!-- gb area=review image=comment-tally -->

One tally counts what needs you, in the sidebar, on the Comments tab and in the run bar. A push that failed shows in red. Starting a fix shows Fix run started, or Fix queued after the current fix, with Follow. A comment reads the same on every host.

#### One main button per header
<!-- gb area=app image=header-actions -->

Each page header keeps one primary button and puts the rest in one overflow menu. Delete, Archive and Discard ask inline under the header, with Esc to cancel and focus back on the button that opened them.

#### Cleaner overview and lists
<!-- gb area=sessions image=overview-lists -->

The Overview keeps every worktree on one 36px row, with a failed action shown as a notice under it. The agent page, Artifacts and Scripts lists drop their trash columns for a row menu, and the report page has one heading.

#### A calmer top bar
<!-- gb area=app image=top-bar -->

The top bar keeps Now, Limits, Spend and the bell. Impact opens from Spend, and the theme lives in Settings. Providers past the first few collapse into a +N chip.

#### One frame for every page
<!-- gb area=app image=one-frame -->

Every page has the same title row, the same controls and one type scale, with the buttons, fields and chips on one size ladder. Empty, loading and failed states look alike on each page, and a list keeps its rows when a refresh fails.

#### Provider policy in one place
<!-- gb area=settings image=policy-failures -->

When a provider is out lives in Providers, and Run defaults shows a summary with a link. A wireframe, a report or a publish that fails shows a notice that names the fix, with Details for the raw error.

#### Inbox is now Tasks
<!-- gb area=app image=tasks-words -->

The door, the bell and the palette say Tasks. Each job has one verb: Start for a task, Fix for a comment, Reply and Resolve for a thread. A permission is not an approval, and Waiting for your permission says which one you owe.

### Fixed

- Workflows never hand a step to the Resolve agent, so a run no longer stops on Couldn't fix. A step that ends with no result says so. <!-- gb area=workflows -->
- Summaries, titles and orchestrator replies that fail retry on the other models you allow, and you get one notice only when every model failed. <!-- gb area=providers -->
- The agent page opens on its Brief from every door. Transcript opens only from a link to a message, and an agent remembers the tab you picked. <!-- gb area=agents -->
- The agent header shows elapsed time instead of longer than usual, and the Brief no longer reads 0 turns or ready on a running agent. <!-- gb area=agents -->
- A run on its own no longer sits idle when it starts or between two steps. A run that cannot go on stops and says why. <!-- gb area=workflows -->
- A step the orchestrator could not create stops the run with a notice instead of leaving it hanging. <!-- gb area=workflows -->
- A step waiting on your answer says so in the run bar, with the step that asked and Answer. <!-- gb area=workflows -->
- Accepting a fix that hits a conflict keeps the note open, so you can fix it again. <!-- gb area=review -->
- A note opened from another branch of a multi-project session switches to that branch first. <!-- gb area=review -->
- Back after a click on a branch row returns to the branch you left, with its own files and pull request. <!-- gb area=sessions -->
- Editing the pull request on one branch never saves onto a pull request with the same number on another. <!-- gb area=review -->
- After Merge, Close or Ready the Activity of the pull request page updates at once. <!-- gb area=review -->
- The rebase row names the branch it rebases onto. <!-- gb area=review -->
- The sidebar flyout of many pins scrolls, and every pin is reachable by keyboard. <!-- gb area=sessions -->
- Pressing E edits the title only on the pull request you are looking at. <!-- gb area=review -->
- Drawers take focus when they open and give it back on close, and Esc leaves a draft before it closes the drawer. <!-- gb area=app -->
- The pull request page counts a fix to review or a failed push as waiting for you, like the Comments tab does. <!-- gb area=review -->
- Merging a pull request from a multi-project session uses the host of the branch you are on. <!-- gb area=review -->
- Opening a fork pull request checks out its real head, never a local branch that only shares its name. <!-- gb area=review -->
- A GitLab merge request with no approval left reads as not approved. <!-- gb area=review -->
- Pipeline jobs of a fork merge request load from the fork project. <!-- gb area=review -->
- Merge offers Rebase only on projects that merge by fast forward, and Squash is the only choice where the project requires it. <!-- gb area=review -->
- Checks that cannot be read say why, instead of loading forever. <!-- gb area=review -->
- On Bitbucket without a connection the pull request tab asks you to connect it, and its create link still opens. <!-- gb area=review -->
- The action column of the project rows in the Overview fits Reopen, Close branch and Push at every window width. <!-- gb area=sessions -->

## Goodboy v0.22.0

Plans are approved in a drawer where you read them, sessions can be pinned, checks say what they know, and the Branch page and the Board sit in the middle.

### New

#### Approve a plan where you read it
<!-- gb area=workflows image=plan-drawer -->

Review plan on a run opens the planner's plan in a drawer over the run page. Select text or click a block to comment, send the comments to the planner for a new version, or press Edit and change the plan by hand. Approve is the one filled button, and a question the planner asked comes first.

Approving moves the run on at once. One toast, Plan approved, offers Follow the run when you are on another page. The palette, search and chat open the same drawer.

#### Pin sessions to the top
<!-- gb area=sessions -->

Pin session, in a row's right-click menu or the command palette, moves a session to a Pinned group above the rest, in the order you pinned them, whatever the sort, grouping or project filter. Unpin session puts it back. A pinned session you archive returns to Pinned when you restore it.

#### Checks say what they know
<!-- gb area=review -->

The Checks tab reads checks, reviewers and review requests apart, so a check Goodboy can't read no longer hides who approved. It opens with one line of counts, then groups the runs as Failing, Running, Passed and Skipped.

When the GitHub access Goodboy uses can't read checks, the tab names the repository and the fix for that access, and Merge says Checks unknown instead of ready.

### Improved

#### Branch pages sit in the middle
<!-- gb area=review image=branch-centred -->

Every tab of the Branch page sits on one centred column, the header and Ask included, so nothing moves when you switch tabs. The file tree has a rail of its own at the left edge that never moves the page.

A branch chip in the header switches branches or starts a new one, and the pull request description opens when the pull request has one.

#### Done and Archived always on the Board
<!-- gb area=sessions image=board-lanes -->

The Board shows six lanes at all times, in the order of the work: building, running, needs you, in review, done and archived. Done and archived used to fold into two icons at the edge. Now they are lanes with every card, and an empty lane says so in one line, such as Nothing done yet.

The lanes sit in one centred frame with the title and the buttons.

#### Session marks say what waits
<!-- gb area=sessions -->

A session's mark in the sidebar is red only when something broke, amber when you must answer, approve or act, and green when its pull request is ready to merge. A done session is a filled violet disc with a check.

The open session sits in one card with its pages, and the row, the hover card and the Board card give the same reason in the same words.

#### The run page reads top to bottom
<!-- gb area=workflows -->

The run page puts the composer at the bottom, draws a line under the header once the steps scroll, indents sub-agents under their agent and folds a finished set into one row. Pause and Stop run are one pair in the header, and Review plan is one click away while the run waits for its plan.

#### Settings in one column
<!-- gb area=settings screen=settings/app -->

Settings uses the left column for its pages, with Back to app and Search settings above them, whether the sidebar is open or folded to the rail. The page fills one sheet with no band above it, each page is one line, and a dot marks a page that needs you.

#### Empty pages explain themselves
<!-- gb area=app -->

Lists and pages share four looks: first time, nothing matches, can't load and not connected. Each says what belongs there or why it is empty, with one action such as Start a run, Clear filter, Retry or Connect a tool, and a permission problem names the fix.

Notices and the Needs you card keep their tone as one line inside the card.

### Fixed

- On a small window the drawer covers the page from top to bottom, with a scrim behind it. <!-- gb area=app -->
- Ask shows its shortcut `⌘L` the way search shows `⌘K`. <!-- gb area=sessions -->
- A run in Activity highlights when you point at it again, and every row shows a focus ring. <!-- gb area=sessions -->
- Classic bars is now called Legacy layout, and it may be removed in a future version. <!-- gb area=settings -->
- The first comment in the Fix run drawer is no longer cut short. <!-- gb area=review -->
- Switching the theme no longer flickers. <!-- gb area=app -->
- The Done mark is a filled violet check, so a finished session reads as complete. <!-- gb area=sessions -->
- A closed or merged pull request no longer shows as Draft, even when it was a draft. <!-- gb area=review -->
- A session whose pull request waits in the merge queue shows In merge queue with its own mark, and stays out of Needs you. <!-- gb area=sessions -->
- When Merge is blocked, the Branch header says why beside it, such as 1 check still running. <!-- gb area=review -->
- Several comments go into one Fix run, and its drawer shows the status, the comments it covers and its commits. <!-- gb area=review -->
- You can pick a branch a teammate pushed and keep working on it, and a worktree left stranded is repaired. <!-- gb area=sessions -->
- The diff tree opens on the branch's changes and shows one empty state when there are none. <!-- gb area=review -->
- Accepting a fix whose draft went stale retries once and never shows a raw error. <!-- gb area=review -->
- Models you hide are never picked by Auto. <!-- gb area=providers -->
- A branch runs one fix at a time. Comments sent meanwhile wait as Queued, after the current fix, and each fix stacks on the one before. <!-- gb area=review -->

## Goodboy v0.21.2

Ask works with Claude again, branches an agent adds show up in the session, review replies post right away, and session rows and sub-pages look right again.

### Fixed

- A branch attached after the session opened, for example by an agent splitting work, shows its diff in Overview and Branch. <!-- gb area=sessions -->
- Agents in a run create branches through Goodboy, so they are attached to the session and named with your branch prefix, like `ak/feat-...`. <!-- gb area=agents -->
- The session Scripts page lists only the scripts pinned for the workspace and your saved ones, with a link to pin more in Settings. <!-- gb area=scripts -->
- A reply-only answer to a review comment is posted to GitHub right away, or with Post reply now when a push waits. A reply you posted by hand is recognised. <!-- gb area=review -->
- On a review thread you can ask to fix anyway, reply only, rewrite the reply with a hint, or edit it. <!-- gb area=review -->
- Session rows, the switcher and the hover card show the ticket key before the title again. <!-- gb area=sessions -->
- Ask answers with Claude again. It failed at once with an unrecognised model. <!-- gb area=sessions -->
- Sub-pages such as new run, a run, workflow studio, create PR and loading states sit in the middle like their pages. <!-- gb area=app -->

## Goodboy v0.21.1

Session pages, Settings and the doors sit in the middle of the window again, and a panel on the right moves the page aside.

### Fixed

- Session pages, Settings and the doors sit in the middle of the window again, while Branch, the diff and lists still use the full width. <!-- gb area=app -->
- Opening a panel on the right moves the page left to make room, and the Ask button lines up with the page. <!-- gb area=sessions -->

## Goodboy v0.21.0

One column on the left holds every place and every session, pages share one left edge with panels on the right, and ⌘K ranks what to do by what a session needs.

This version updates your data in one direction. To go back to 0.20, restore the backup Goodboy made before updating.

### New

#### One left column for every place
<!-- gb area=app image=left-column -->

Under New session sit Board, Inbox, Chat and Workflows, then your sessions. Settings, the Goodboy row and the bug report button sit at the bottom. The column stays beside every screen, so another place is always one click away.

Press ⌘B to fold it into a slim bar of icons. Rest the pointer on the window edge and the full column comes back over the page.

#### Where Board, Chat, Settings and Impact went
<!-- gb area=app -->

The top bar keeps Back, Forward, search, your spend and the limits of each provider. Impact is the icon beside the bell. The footer is gone: Board and Chat moved into the column, and the Limits chips open the Providers menu.

Settings swaps the column for its own list of pages, and Back to app returns to your sessions.

#### Session rows that show state
<!-- gb area=sessions image=session-rows -->

A session is one line: a sign and its title. The sign says needs you, running, done, idle or archived. Rest on a row for a card with the full title, the pull request and its checks, the agents, the spend and the age.

The Sessions menu sorts, groups by pull request state, stage or project, filters by project and shows archived. Needs you comes first by default, and your choice is kept per workspace.

#### Ask in a session
<!-- gb area=sessions image=ask-in-session -->

The Ask button at the right end of a session's page bar, or ⌘L, opens a panel that reads the session for you. Right now lists comments by word, running agents, open questions and cost, with no model call, and three questions to start from.

Answers carry buttons for what you can do now, like Answer question 2 or Review 3 ready. Nothing runs in one click, and a link in an answer moves the page beside the panel.

#### One left edge, panels on the right
<!-- gb area=app -->

Every page starts at the same left edge. Context, Ask, transcripts, plans and reports open in the space on the right, so the page you were reading does not shift. In a narrow window the panel lies over the page.

Plans, transcripts and chats read in a comfortable line width.

#### Diff split and comments in place
<!-- gb area=review -->

Split in the Display menu shows old and new side by side. A narrow window falls back to Unified and says so. A comment box spans both halves, opens where you clicked and gives focus back to the line when you close it.

Write review opens as a panel from the diff toolbar.

#### The fix run transcript beside comments
<!-- gb area=review -->

A fix run's agent opens beside the Comments tab, with the run summary on top and a field to write to the agent. There is no separate Fix run page: opening it from Activity, Needs you or ⌘K lands on Comments with the transcript open.

### Improved

#### ⌘K ranks by what a session needs
<!-- gb area=app -->

In a session an empty ⌘K lists Next steps first, then the verbs for this session in the order its state calls for, then Runs, then recent places. On the Board it starts with the sessions that need you.

Start a run asks you to confirm the session, the project, the model and the steps before anything starts.

#### Runs are called runs
<!-- gb area=workflows -->

A workflow you start is a run in menus, in ⌘K, in the Runs page and in the Guide: Start a run, Stop run, Open Runs. Workflow stays the name of the saved recipe.

#### Reports and wireframes open beside your work
<!-- gb area=artifacts -->

A report or wireframe row in Activity, or a chip in a transcript, opens in a panel on the right. Open in Artifacts and Expand are in its header.

#### Classic bars bring back the old frame
<!-- gb area=settings screen=settings/app -->

Settings, App, General, Classic bars puts Board and Chat back in the top bar, the footer with its doors, and the sessions list only inside a session, as in 0.20.

## Goodboy v0.20.0

One agent works through a pull request's comments, every comment in a fix run has one of five words, and Fix, answer and accept work on many comments at once.

This version updates your data in one direction. To go back to 0.19, restore the backup Goodboy made before updating.

### New

#### One fix run for the comments you pick
<!-- gb area=review -->

Fix on one comment or on many starts one fix run: one agent in one copy of your branch, working through the comments in order and reporting each as it finishes. You can accept the first fix while the others are still going.

A line under the tabs says what the run is doing, counts its comments by word, each count a filter for the list, and shows the model with Open transcript and Stop. A run starts on the model set for resolving, never on the one you used last. A model you pick in the panel holds for the session, and the panel says so.

#### Five words for comments in a fix run
<!-- gb area=review -->

A comment in a fix run reads Working, Needs you, Ready, Couldn't fix or Done, in the list, on the Branch page, in Activity and in Needs you. A comment that is not in a fix run reads Open. Done keeps a quiet word after it: Pushed, Resolved on GitHub, Skipped or Answered. The list groups by the words, Needs you on top and Done closed.

Activity shows one row per fix run, and Needs you shows one row per pull request. A comment that needs you or could not be fixed also marks the session as needing you and sends one notification.

#### The agent asks only when it must
<!-- gb area=review -->

The agent no longer asks permission to commit. It asks only when a comment reads two ways that lead to different code. The question shows in that comment's thread with its options, the one it recommends marked, a field for your own words and one Continue the fix run. The same question shows on the Fix run page.

#### Launch panel where you clicked
<!-- gb area=review -->

Fix opens its panel in the right column, in place of the thread: the comments it covers with a check to drop any, the model it runs on and an optional note. Start fixing begins, and Esc closes it. The Overview and the Board open this same panel and start nothing by themselves.

#### Fix, answer, retry and accept in bulk
<!-- gb area=review -->

With no run going, Fix 9 open comments checks every comment you can fix and opens the panel, and Cmd+A checks the same set. While a run waits on two or more questions, Use the recommended answers opens them all with the recommended option chosen, and Continue sends them to the same run. Retry 1 that couldn't fix puts every failed comment back in the same run.

The Ready group has Accept 5, and checked Ready comments make the bar say Accept 3. A bar with Undo follows, and Cmd+Z does the same. Nothing leaves your machine until Push.

### Improved

#### Couldn't fix says why
<!-- gb area=review -->

A comment that could not be fixed says why in one sentence: the fix did not start, the provider stopped it, every provider is over its spend cap, you stopped it, the app closed, or it conflicts with a fix you accepted. Retry in this run continues in the same copy of the branch, and Start over with a new agent begins a new run.

#### Failed checks stay beside Ready
<!-- gb area=review -->

When the checks fail after a fix, the comment stays Ready with a Checks failed note beside it, and you decide whether to accept.

### Fixed

- A fix agent's replies are read for comments from GitLab, Bitbucket and notes on your machine, as they are for GitHub. <!-- gb area=review -->
- A reason with an arrow or angle brackets no longer cuts the fix agent's reply short. <!-- gb area=review -->
- The copy of your branch for a fix run finds your installed packages, so the checks the agent runs work. <!-- gb area=review -->
- Activity names each day once when the feed crosses midnight. <!-- gb area=sessions -->

## Goodboy v0.19.0

Activity reads newest first and says who did the work, plans open beside the planner and take comments, and the Files tab keeps its place.

This version updates your data in one direction. To go back to 0.18, restore the backup Goodboy made before updating.

### New

#### Activity reads newest first
<!-- gb area=sessions -->

The feed reads up like a git graph: the newest row on top, the steps of a run above the run row, and the clock never rising as you go down. Each run gets a lane in its own colour, dashed up to Now while the run is live, and a click on the lane opens the run page.

A finished run or step folds into one indented count row on its lane, such as 3 subagents or 6 steps and 1 question answered. Click it or press Right to open it and Left to fold it. A branch that is still working stays open.

#### Who did the work on every row
<!-- gb area=sessions -->

Each agent row starts with its role as a small icon, and a workflow row with an icon of its own. On the right, the provider and the model that ran come before the duration, with the cost under it. When a step moved to another model, every model shows in the order it ran, as Kimi K3 → Sonnet 5.5.

A run shows Sonnet 5.5 + 1 on two models and 4 models on more. Rest the pointer on a role icon or a model to open its card: the model and effort, start and finish, tokens, cost and why a model took over. `I` on a focused row opens it.

#### Plans open beside the planner
<!-- gb area=artifacts -->

In the planner's chat and in its Brief, a plan is one row as wide as the page, with its version, its state and Run plan. Press it to read the plan in a drawer at half the window, with the agent still where you were. Expand gives it the whole pane, and Open in Artifacts is the only button that leaves.

While the planner reworks a plan, the row and the drawer say Revising to v2, the plan is dimmed and Run plan is off with the reason. When the new version lands, the earlier row turns into a slim line, Plan v1 replaced by v2, that opens v1.

#### Comments on a plan
<!-- gb area=artifacts -->

Point at a part, a heading, a paragraph or a few selected words of a plan and leave a comment, on the Artifacts page or in the drawer. A comment stays a draft, kept across a restart, until you press Send to planner. It posts them in the order of the plan, each with the text it points at, and asks for the full updated plan.

When the new version lands, each comment reads Addressed or Not changed in v2. A run held for your approval takes comments too, with Approve plan next to Send to planner.

### Improved

#### Run plan says what it did
<!-- gb area=artifacts -->

A plan that came from a workflow continues that workflow. When the workflow cannot take it, nothing starts and the toast says why, with Open the run. Only a plan whose run was discarded starts an implementer outside the workflow, and the toast says so.

#### Discard unassigned notes
<!-- gb area=review -->

Each note under Unassigned notes has Discard next to Move to, and Discard all appears from two notes. Discard acts at once and offers Undo, and Cmd+Z brings the same note back. Move to opens a chooser when the session has several branches.

#### Create PR keeps the text the Scribe wrote
<!-- gb area=review -->

Create PR now pushes the branch and opens the draft pull request as soon as the Scribe finishes, even if you left the page. The text shows in the Scribe's transcript and in its Brief as Pull request text.

When a step fails, the reason and the text stay, and Retry runs the step again. A later question to the Scribe only replaces the parts it answers.

#### Send a question as a message
<!-- gb area=workflows -->

A blocking question has Send as message. Write what you mean, press it, and the agent gets your words as a normal message while the question closes.

### Fixed

- A step's first message shows its text again and no longer reads older format. <!-- gb area=workflows -->
- A reply that says earlier steps are waiting on a confirmation is no longer taken for a blocking question. <!-- gb area=workflows -->
- Ask agent in the note box of a line keeps what you wrote under the quoted lines. <!-- gb area=review -->
- A repeated step transition or credential notice shows once in the transcript. <!-- gb area=sessions -->
- Each Activity label sits right beside its own marker, and children step in by one lane. <!-- gb area=sessions -->
- Icon buttons keep their full icon in the smallest size. <!-- gb area=app -->
- The Files tab shows the diff in the order of the tree, and moving between files keeps your place. <!-- gb area=review -->
- File names with accents or spaces show as they are written in the Files tab. <!-- gb area=review -->

## Goodboy v0.18.1

The Files tab gets a changed-files tree with reading progress, filters and keys, and you can comment on a whole file.

### New

#### Changed files tree
<!-- gb area=review -->

The Files tab lists the changed files as a tree beside the code, folders first, with a progress ring on each folder that fills as you mark its files Viewed. A click jumps to the file in one continuous diff, and generated files wait in a closed Generated row.

Type in the filter to narrow the files, turn on Unviewed or With notes, or group the tree by kind. A big change keeps the tree light, and a narrow window folds it to a thin strip.

#### Comment on a whole file
<!-- gb area=review -->

Every file header, and its row in the tree, has Comment on file. On a branch with a GitHub or GitLab pull request it drafts a review comment on the file. Without a pull request it saves a note on the file. Either one shows under the file header and in Comments, like a line comment.

### Improved

#### Keys for the Files tab
<!-- gb area=review -->

`J` and `K` (or `[` and `]`) move between files, `H` and `L` close and open a folder, `V` marks a file viewed and goes to the next one, `N` goes to the next unviewed file, `F` focuses the tree, `/` or `T` the filter, and `⌘⇧B` shows or hides the tree.

#### One line above the diff
<!-- gb area=review -->

A single line above the code says what you compare, and Display holds Unified, Split and Wrap long lines. The file count and the added and removed totals live in the tree, and the N files button is gone.

## Goodboy v0.18.0

Activity shows one row per launch, one Branch page replaces four, and a task link comes off at once with Undo.

This version updates your data in one direction. To go back to 0.17, restore the backup Goodboy made before updating.

### New

#### One Branch page
<!-- gb area=review -->

A branch has one page with the tabs Comments, Files, Commits and Checks. It replaces the PR, Review, Diff and Rewrite history pages. The trail above it is the same from every door: the palette, a notification, a chat card or the board.

Comments holds the threads and the one you opened. Files reads the code and writes your review. Commits reshapes the history and recovers a rewrite. Checks shows the CI run and the step that failed.

#### One Push in the header
<!-- gb area=review -->

Pick the commits in the Branch header and press Push with their count. An inline preview shows what leaves before it does. A thread and the diff no longer carry a Push of their own.

#### Fix run replaces the resolver Brief
<!-- gb area=review -->

A resolver run opens as a read-only Fix run: the comment it answers, its transcript and the commit it made. Open comments on a launch takes you to the threads on the Branch page.

#### Needs you and the Log
<!-- gb area=sessions -->

Activity starts with a Needs you block: the questions, failed steps and comments that wait for you, each with its button. The Log tab keeps the facts, such as links, branches and pull request events.

#### Notes belong to a branch
<!-- gb area=review -->

A note is saved with its project and its branch, and shows on that branch. Notes that have no branch wait under Unassigned notes on the Session overview.

#### Unlink a task with Undo
<!-- gb area=integrations -->

A task chip opens the task, and its cross unlinks at once. The toast says Unlinked NW-142 and keeps Undo for about 10 seconds. Cmd+Z undoes the last operation when focus is not in a text field, and Re-link on the unlink in the Log restores the placements.

### Improved

#### One row per launch
<!-- gb area=sessions -->

Activity shows one row per launch: a resolver launch with its comments, a workflow run or an agent. Rows lose the model column and the empty action slots. Cost and duration stay.

#### A step owns its subagents
<!-- gb area=workflows -->

The subagents of a step hang from the step as a count, and a run reads in the order it ran, from the first step to the last.

#### Prose stops at 72 characters
<!-- gb area=app -->

Session, Agent and Fix run keep reading text to 72 characters in one column. The Branch tabs use the full width of the pane.

## Goodboy v0.17.1

The resolver Brief always shows its comment and next action, a step's subagents hang from the step, and every provider page has the same CLI row.

### Improved

#### The resolver Brief is never blank
<!-- gb area=review -->

The Brief of a resolver shows the review comment, the reply, the commit, the state in plain words and the next action, also when the thread belongs to another pull request. A thread that is gone says so and offers Open in Review.

#### One shape for Providers and models
<!-- gb area=providers screen=settings/providers -->

The row for the provider order is now When a provider is out. A role and a chat row summarize their models in the same shape, and each provider page shows how many models are pinned.

#### The same CLI row on every provider page
<!-- gb area=providers screen=settings/providers -->

The CLI row and its update notice sit under the Account rows of every provider page, also before you sign in.

### Fixed

- A step's subagents hang from the step's ball in Activity, not from the group above it. <!-- gb area=sessions -->
- A CLI update always ends as updated, unchanged with the binary on your PATH, or failed. <!-- gb area=providers screen=settings/providers -->

## Goodboy v0.17.0

Every Activity group hangs on a numbered ball, a review comment is the message the agent gets, and each thing has one name.

This version updates your data in one direction. To go back to 0.16, restore the backup Goodboy made before updating.

### New

#### One numbered ball for every group
<!-- gb area=sessions -->

Every group in Activity opens from an indented, numbered ball with its own lane. Run context and questions live inside the run they belong to. The right side of a row is quieter, and a model name shows only when it differs from the agent's default. The provider icon is always there.

#### Your review comment is the message
<!-- gb area=review -->

When you resolve a review comment, the agent gets your words as written. The rules Goodboy adds sit behind Instructions, so you see what you wrote and what was added.

### Improved

#### One name per thing
<!-- gb area=app -->

Rules is now Run defaults, the Workflows lens in a session is Runs, and Spend limit is Spend cap. Delete, Remove, Archive, Stop and Retry each mean one thing. The old names still find the new ones in `⌘K`.

#### Rules stated once in the builder
<!-- gb area=workflows -->

The workflow builder shows From your rules only when a control differs from your run defaults. The list wording is shorter.

#### The type and spacing scale, finished
<!-- gb area=app -->

Every surface uses the same type sizes and the same 4px spacing steps, in session, chat, review and app chrome.

## Goodboy v0.16.1

Settings open on the page you used last, every studio closes the same way, and type, spacing and copy share one scale.

### New

#### Put a linked task on a branch
<!-- gb area=inbox -->

After you link a task, one step puts it on a branch or a worktree, so the work starts where the task lives.

### Improved

#### Settings without a home
<!-- gb area=settings -->

Settings opens on the last page you used, and on General after a relaunch. The settings home, the Help page and the Storage chip are gone, and the danger actions sit at the bottom of their page.

#### Run defaults
<!-- gb area=workflows -->

The Rules tab in Workflows is three controls: when to ask, the spend cap and providers with guidance. The Pay-as-you-go note is gone.

#### One exit and one look
<!-- gb area=app -->

Close, Esc and Back leave every studio for the same place, and each door has one selected look. Providers have one home, with Connect when none is set up. The breadcrumb shows plain ancestors, and the Now chip goes to the place it names.

#### Reply length
<!-- gb area=sessions -->

The choice reads Short, Normal or Long. A long transcript message clamps, and the handoff stays closed until you open it. One id, name and limit show on each surface, and the Board at rest and the Impact tiles are quieter.

#### Shorter copy and one scale
<!-- gb area=app -->

Copy and empty states say less. Rows are 13, titles 16 and meta 12 on a 4px grid, and Activity agent rows show the provider icon.

### Fixed

- The Rules tab in Workflows scrolls when its content is taller than the window. <!-- gb area=workflows -->

## Goodboy v0.16.0

Workflows follow your rules and can wait after the plan, branches take the name you set, tasks link to a branch or the workspace, and chats take images.

This version updates your data in one direction. To go back to 0.15, restore the backup Goodboy made before updating.

### New

#### Workflow rules
<!-- gb area=workflows screen=workflows image=workflow-rules -->

A Rules tab in Workflows sets how every run in the workspace starts: when it asks you, a default spend cap per run, and standing guidance. Ask after the plan waits once, when the plan is written. Approve it and the rest runs on its own. Each run keeps the copy of the rules it started with, and the builder opens from them.

Providers sums up your provider order and what each one has left. Spread by what I have left sends a step with no pinned provider to the one with room and puts a provider past 80% last. It starts on in workspaces created from 0.16.0, and off in the ones you already have.

Polish tidies the standing guidance into one rule per line. Orchestrated runs send it to the orchestrator, and in other runs a Guidance tag marks each step that received it.

#### Branch names
<!-- gb area=sessions image=branch-names -->

New sessions, in workspace settings, picks how branches are named: task id first, the default, without a task id, or Custom with placeholders for the prefix, the task id, a short name and your user. The preview shows the name your last session would get and says when git would refuse it.

#### Tasks linked to a branch or the workspace
<!-- gb area=inbox -->

Link work links a task to This session, This branch or Whole workspace, or to the session and its branch at once, and says whether merging the pull request closes it. Don't close writes Part of in the pull request instead. Branch tasks show on their project row, workspace tasks in an Ongoing row on the Board that filters the cards, and the Inbox lists every session of a task.

#### Learned
<!-- gb area=agents image=learned -->

List topics under Explain more when it touches, in About you, and Goodboy keeps what agents explained about them. You find it in the Learned tab of the Context drawer, under that field and as rows in Activity, with Dismiss and Undo. Learned items are written for you, and agents never receive them.

#### Images in chat
<!-- gb area=sessions -->

Paste, drop or attach up to 10 images to a chat message, in PNG, JPEG, GIF or WebP. Claude and Codex read them with your message, and the message shows them as tiles. If a message fails to send, its text and images go back to the composer.

### Improved

#### Context for each role
<!-- gb area=agents -->

Reviewers, debuggers and resolvers now also read the session's decisions. Each tab of the Context drawer says under Visible to which roles receive it, and a folded run ends with Context +N when its agents added decisions or learnings.

### Fixed

- Board card titles line up with the line under them again, and the selection checkbox shows only on hover, on focus or while you select. <!-- gb area=sessions -->

## Goodboy v0.15.5

Settings open on a home, each workspace sets which providers it runs on, finished runs fold into one row, and one composer and selection bar work everywhere.

### New

#### Settings home
<!-- gb area=settings screen=settings/app image=settings-home -->

Settings, its footer button, `Cmd+,` and the palette open on a home with App, Workspace, Providers & models and Integrations as cards, each page with its status. Pick a page and the cards become the rail. The Settings crumb takes you back to the home.

Workspace settings are pages now, each part in its own card. Copy settings from another workspace or restore the defaults in one inline flow that previews every change, and reset a single field where it differs from the default. Turning a folder into a repository happens inline on Projects.

Every studio rail and the Inbox filters resize by drag, keys or a double click, and remember their width. An Open with card in General picks the editor and the browser that files, links and artifacts open in.

#### Provider order and Auto
<!-- gb area=providers screen=settings/providers image=provider-policy -->

Providers in Defaults is one ordered list where each provider is On, Backup only or Off. Drag a row, or press Alt and an arrow, to change the order. Auto, pinned models, sessions, background tasks, workflow steps and the orchestrator all follow it, so an Off provider is never offered or estimated. The footer Providers button opens your limits and the same list.

Each role in Defaults shows how it runs, and Models for that role takes up to three models for Auto to pick from. The provider order is saved in a new shape: if you go back to 0.15.4, it reads no order and starts work on any connected provider.

#### Pause, resume and skip
<!-- gb area=workflows screen=workflows -->

Pause lets the step in flight finish and starts nothing new. Resume picks up where the run was, Skip cancels the step that is running, and a step quiet for 15 minutes offers Ask it to continue. If you go back to 0.15.4, a paused run shows as stopped.

The step editor keeps Done as its one button and moves Duplicate, Save as step, Move and Delete into a menu, with Undo on Delete. A step follows its role or pins a model, and a step added to a running run opens the same editor.

#### Fix diff notes with one agent per note
<!-- gb area=review -->

A note in the diff offers Fix, Close note and Delete, and the toolbar offers Fix N notes. Both open the fix strip under the diff with the model the fixers run on, and Start launches one agent per note. The notes drawer groups your notes by state, and Open in Review lands on them even with a pull request open.

### Improved

#### Finished runs fold into one row
<!-- gb area=workflows -->

A finished workflow run or agent chain with three rows or more folds into one row with its steps, answered questions, total time, cost and models. Runs that ask you something, failed or still run stay open, and so does one that finishes while you watch. A long group opens on the eight rows nearest the one you clicked, with Show more for the rest.

A squashed history reads as groups, with a chip for each kind of change. In a narrow row the model shrinks to its icon before the title gives way.

#### One selection bar for every list
<!-- gb area=sessions image=selection-bar -->

The Board, the session list, chats, Review comments, branches, worktree folders and the artifacts of deleted sessions share one selection bar: a checkbox on each row, the count, Select all and the actions. Delete and Remove confirm above the bar. `X` selects the row under the pointer and `Esc` clears.

Every chat row shows its model, and a chat can be deleted from its row or its header.

#### One composer for every agent field
<!-- gb area=agents -->

Chat, kickoff, answers, review replies, diff comments and workflow fields share one composer: Write and Preview, markdown, and files by paste, drop or Attach where the field takes them. Start agent and the issue kickoff now start on `Enter`, and review replies send on `Cmd+Enter`. Keys from before 0.15.5, in Shortcuts, brings the old keys back.

The orchestrator hint takes several lines, markdown and images, and the next agent reads them.

#### Artifacts grouped by state, with Undo
<!-- gb area=artifacts -->

Artifact lists group by state: Needs you, Ready, Running, Ran and Recently deleted. Each row says its state, such as Ready to run or Partly ran, and carries its action and a date, and New marks what arrived in the last day that you have not opened. Delete works on every kind with Undo, and Recently deleted restores.

#### Storage, branches and pinned scripts
<!-- gb area=storage screen=settings/app/storage -->

Branches has its own page in App settings, with a Recently deleted group you can restore from. Storage also lists the Claude Code, Codex and Cursor folders on your Mac, read only, with their size. Pin a script per project and it shows in the lens, under `$` in the palette and on the Projects page.

### Fixed

- Context updates show in the Context drawer with their model and cost, and Update now queues one. <!-- gb area=sessions -->
- Every shortcut the app lists is a key that works, the Inbox opens on its first row, and the Guide explains how Goodboy listens. <!-- gb area=app -->
- The session overview says once what waits on you, and every chat linked to a session shows where it came from. <!-- gb area=sessions -->
- The footer chip shows your version, the update pill stays calm, and Follow on X sits in its menu. <!-- gb area=app -->
- Agents show a kind chip with an icon and a name, and the dog drawings are gone except the logo. <!-- gb area=agents -->
- The Inbox shows Reply only on records you can reply to. <!-- gb area=inbox screen=inbox -->
- Model names in the picker use the interface font. <!-- gb area=providers -->

## Goodboy v0.15.4

Impact counts deleted sessions and what they shipped, Auto runs the newest model of each line, and one-click agents show their model before they start.

### Improved

#### Impact counts deleted sessions
<!-- gb area=providers screen=impact image=impact-deleted -->

Impact now counts every session you ran, archived and deleted ones too: their sessions, spend, merged pull requests and time. The summary says how many were deleted, and their rows carry a Deleted label and do not open. A pull request still open when you deleted its session is checked again when Impact opens, so a later merge still counts.

Reviews resolved counts only comments that were resolved, and comments sent to an agent show apart in Shipped. Impact, the Spend tab and the cost in the top bar add up spend the same way. Deleting a session now says that its cost and shipped work stay in Impact.

#### One-click agents show their model first
<!-- gb area=agents image=runs-on -->

Next steps that start an implementer, reviewer, resolver, PR reviewer or debugger in one click show Runs on with the model and effort the agent starts on. Change picks another one for that start. The next moves offered under a finished agent show the same line.

#### Auto runs the newest model of each line
<!-- gb area=providers screen=settings/providers -->

Roles that ran on Sonnet 5 now run on Sonnet 5.5, and Codex roles on GPT-6.1 Sol. On a Claude CLI older than 2.1.284, or a Codex CLI older than 0.160, Auto keeps Sonnet 5 and GPT-5.6 Sol. New chats without a default model start on the newest Sonnet.

A model you turn off under Models in the picker is left out of Auto and the workflow orchestrator, and a background task never moves to a more expensive model because of it. Re-checks of fixed comments get their own row under Review in Defaults.

### Fixed

- Restore built-in workflows works again instead of stopping on an error. <!-- gb area=workflows screen=workflows -->
- A confirmation whose action fails stays open and says why, instead of closing with nothing done. <!-- gb area=app -->
- A workflow keeps every setting you saved after you reopen it. <!-- gb area=workflows screen=workflows -->
- Resolve, the session kickoff, Explore and Next steps start agents on the workspace's default provider and the models pinned per role. <!-- gb area=agents -->
- Cost estimates for Gemini 3.6 Flash and Gemini 3 Flash on Cursor use Cursor's prices. <!-- gb area=providers -->
- The breadcrumb ends every part but the last with the same chevron, and page icons take their page's color. <!-- gb area=app -->
- Inbox stays lit in the footer while you filter it by a tool, and that tool's icon gets a ring. <!-- gb area=inbox screen=inbox -->
- Chat sits on the same column as the other pages, with text at reading width and tables and code at full width. <!-- gb area=agents -->
- A finished workflow run ends on its last step, without a Now line. <!-- gb area=workflows -->

## Goodboy v0.15.3

Start a project from an empty folder, pick the model new chats start on, and read context changes as a diff in the activity timeline.

### New

#### Start a project from nothing
<!-- gb area=app image=start-a-project pr=1952 -->

Choose Start a new project on the empty screen, in the workspace launcher or in the setup wizard. Goodboy makes the folder, starts a git repository on main with a first commit that holds only a .gitignore, and opens a first session that works right in that folder.

Publish creates a repository on your GitHub account, private or public, or links one you already have. When main is on the remote, Move my work puts everything you have not committed into a session named bootstrap with its own worktree, and the project folder is clean again. From then on the project works like any other.

#### Default model for new chats
<!-- gb area=providers screen=settings/providers -->

Pick the provider, model and effort that new chats in a workspace start on. Set it with Make default in the chat model picker, or under Chat in Defaults in the provider settings. Back to automatic clears it.

When the saved provider is not connected, the chat starts on the automatic model. Chats you already have keep theirs.

### Improved

#### A folder without a repository says how to start one
<!-- gb area=app pr=1952 -->

The git pill of a project with no repository offers Start a repository, then Make the first commit, and Publish once there is a commit, instead of asking you to run git yourself.

#### Context changes read as a diff
<!-- gb area=sessions -->

The activity timeline labels a change to a task's decisions as Context and shows it as a diff, +N for what was added and -M for what was removed. Rows where nothing changed are hidden.

### Fixed

- Decision changes in the activity timeline keep their counts after a reload, instead of showing 0 added and 0 removed. <!-- gb area=sessions -->
- The re-check scout sits under the resolver that worked its thread in the activity timeline, not at the top level. <!-- gb area=review -->
- Crash reports include the error message when a request fails with one, so a report says what went wrong. <!-- gb area=app -->


## Goodboy v0.15.2

Codex agents can run the newest Sol model, and the workflow builder and Studio list steps top down, step 1 first.

### New

#### GPT-6.1 Sol on Codex
<!-- gb area=providers pr=1951 -->

Codex agents can now run GPT-6.1 Sol. It shows in the model picker with the same effort levels as the other Codex models, and its usage is priced in the cost view. It needs Codex CLI 0.160 or newer.

### Improved

#### Workflow steps read top down
<!-- gb area=workflows screen=workflows image=workflow-plan-order pr=1949 -->

The workflow builder lists steps from the top: step 1 first, then the rest in the order they run, with Add step at the end. This holds in Preset, Custom and Orchestrated modes, in the kickoff and in the Workflows Studio editor. Orchestrated mode shows the Orchestrator and its guidance first, then the example steps.

Move step up now means earlier, and ArrowUp on a step's grip follows it. The up and down buttons are disabled at the first and last step, and a step you add scrolls into view. The activity timeline and the run detail still read from the bottom up to now.

### Fixed

- Cost estimates for GPT-5.6, Opus 5.5 and Gemini Flash agents now use the current prices, and Opus 4.6 no longer offers an effort level it cannot run. <!-- gb area=providers pr=1951 -->

## Goodboy v0.15.1

Suggested agents start briefed and on the model you pick, stopped agents resume in one action, and an agent handed work by another role no longer ends Blocked.

### Improved

#### Suggested agents start briefed
<!-- gb area=agents pr=1948 -->

A suggested agent now starts with the reason it was requested and what the previous agent wrote. Choose its provider, model and effort on the card before you press Start.

#### Resume stopped agents together
<!-- gb area=workflows pr=1948 -->

When a restart stops agents, Next steps offers one Resume all for the session, and each workflow run offers Resume all for its own stopped agents.

### Fixed

- An agent started from a suggested card no longer waits for a first message that never comes. <!-- gb area=agents pr=1948 -->
- An agent handed work by a different role now finishes on its own instead of being treated as a cluster part and marked Blocked. <!-- gb area=agents pr=1948 -->

## Goodboy v0.15.0

Goodboy opens faster and redraws lists less, times and budget errors read the same everywhere, and switching workspace stops all live work.

This version updates your data in one direction. To go back to 0.14, restore the backup Goodboy made before updating.

### Improved

#### A faster app
<!-- gb area=app pr=1942 -->

Goodboy opens with a much smaller first load. The session list, inbox, diff files and timeline redraw less when something changes. Finding a session among hundreds is quicker, and new database indexes speed up the common lookups.

Six slow commands no longer hold up the window while they run.

#### One time format
<!-- gb area=app pr=1942 -->

Times read like "Sep 29" on a 24-hour clock everywhere in the app.

#### Budget errors in one shape
<!-- gb area=settings pr=1942 -->

Budget errors now share one shape, so every screen that reports one reads the same.

#### A local log in release builds
<!-- gb area=app pr=1942 -->

Release builds write a local log of what the app did, with credentials redacted.

### Fixed

- Switching or disconnecting a workspace now stops blocked and deciding work too, and the confirmation says "active" sessions. <!-- gb area=sessions pr=1942 -->
- Copying a report that fails now shows an error instead of opening GitHub with nothing on the clipboard. <!-- gb area=app pr=1942 -->
- The diff, the change counters and the ahead and behind distance follow the base branch you chose. <!-- gb area=sessions pr=1942 -->
- Git calls time out after 30 minutes and network calls after 30 seconds. <!-- gb area=app pr=1942 -->

## Goodboy v0.14.0

Fix review comments in parallel on GitHub, GitLab and Bitbucket, start and track sessions from a chat, and read an agent's header in two rows.

This version updates your data in one direction. To go back to 0.13, restore the backup Goodboy made before updating.

### New

#### Fix review comments in parallel
<!-- gb area=review image=review -->

Press Fix on a comment, or select several with the box that shows on hover, X or `Cmd+A`, and press Fix N separately. A strip under the header sets the model and commit style. Each comment gets its own agent in its own copy of your branch, up to four at a time.

Accepting a fix puts it on your branch. If it collides with a fix you accepted before, the branch stays as it was and the comment says to redo it on top. A retry keeps the model, commit style and hint the comment started with.

#### Review pull requests from GitLab and Bitbucket
<!-- gb area=review -->

The picker under the Review title lists every pull request and merge request of the session with its provider icon and open count. Notes on this machine come last. A session with two projects on two providers shows two entries.

Reply and push work the same on each. Bitbucket cannot resolve a thread, so its comments offer Reply, and the push confirm says the thread stays open for the reviewer.

#### Commits view in Review
<!-- gb area=review -->

Review has two views, Comments and Commits, and `V` switches them. Commits lists the branch commits since the base with each resolve commit linked to its comment. Three presets set how they land: Keep as they are, Fold each into its original, One commit for the review.

A preview shows the resulting commits, the predicted outcome and the reply each comment carries once the shas move. Rewrite goes through Rewrite history, and Undo puts every comment back on its commit. The preset you pick is remembered per project.

#### What git says on each comment
<!-- gb area=review -->

A comment whose fix you already pushed reads Already on origin. One that someone else's commit seems to have fixed reads Looks fixed, with the commit and its author. Both offer Reply and resolve and never push. A thread you already answered reads You replied and offers Resolve only.

#### Re-check a fix that went missing
<!-- gb area=review -->

When the commit of a fix is no longer on the branch or on origin, the comment reads Fix went missing. A fix that only moved to another sha reads Folded in and stays in the push.

Otherwise Re-check starts a read-only agent that answers Already fixed here, No longer relevant or Still needed. A verdict never closes or fixes anything by itself.

#### Start a session from a chat
<!-- gb area=app image=chat-room -->

Start session creates the session and opens it on its overview with the title and goal, and nothing running yet. Under Drafted by you choose the model that writes the brief, and under Runs on the model and effort the session starts from.

Add to a session opens one you pick with the brief waiting in its message box, unsent. A session started from a chat shows From chat in its overview and opens that chat.

#### Choose the model and effort for each chat
<!-- gb area=app -->

The chat message box uses the same model picker as sessions, with an effort level kept for that chat. Each answer names the model and effort that wrote it, and a chat row shows the provider icons of the models it used.

#### Sessions linked to a chat
<!-- gb area=app -->

Once a session came from a chat, the chat header shows 1 session with a dot in the color of the session's stage. The chip lists each session with its stage and whether it was started or added from the chat. The note under the answer that started it stays after you restart Goodboy.

#### Manage your chats
<!-- gb area=app -->

Hover a chat for Pin and the menu, or right click it: Rename, Mark as unread, Pin, Archive and Delete. Delete asks first, offers Archive instead, and leaves any session started from the chat alone.

Archived chats sit under Archived at the bottom of the list, with Restore and Delete on hover. An archived chat opens with a banner, and sending a message restores it.

### Improved

#### The agent header takes two rows
<!-- gb area=agents image=agent-header -->

The title, the Brief and Transcript tabs and the actions share one row, and role, status, time and model sit on one line under it. Delete is an icon with a confirm anchored to it. The chips for what the agent received show once you open its first message.

#### Activity folds resolves and subagents
<!-- gb area=sessions -->

Resolves started together on one pull request fold into a single row with a summary of their states, and the row opens on a click or Enter. An agent with three or more subagents folds them the same way. A resolver row shows the state of its comment, such as Ready for you or Pushed, and anything failed or waiting on you counts in the need-you chip.

#### Manage a resolve from its Brief
<!-- gb area=review -->

A resolver opens on its Brief, where Accept, Edit, Reply and Skip sit beside the comment, the fix and the reply. Push now pushes exactly that fix, after a confirm that lists any earlier local commits it would take along. A resolve that fixed several comments shows Open in Review instead.

#### Review comment states and filters
<!-- gb area=review -->

The Review header shows one summary line, and a filter menu trims the list by state. A comment reads Comment changed only when the reviewer edited the original text after the draft. A new reply shows as New reply and never blocks Accept.

#### Failed drafts offer a next step
<!-- gb area=review -->

A failed draft says why in plain words, shows the last command the agent ran and links to the transcript. Try again, Try another model and Add a hint start a new attempt, and earlier attempts fold into one line. When the branch on origin moved, Sync and try again asks first and stops if the new commits conflict.

### Fixed

- Esc closes an open confirm popover before the drawer or palette behind it. <!-- gb area=app -->
- Undoing a history rewrite puts the resolve commits back on their comments. <!-- gb area=review -->
- A fix folded into another commit stays in the push, and its reply goes out after the push lands. <!-- gb area=review -->
- A resolver opens on its Brief instead of its transcript, and the tab stays when you come back to it. <!-- gb area=agents -->
- A running agent with no summary yet no longer shows a raw marker in the Latest band of its Brief. <!-- gb area=agents -->

## Goodboy v0.13.1

A new Sonnet joins the picker, Chat shows when it is working or has a new reply, and a resolver that committed no longer ends as a failed draft.

### New

#### Claude Sonnet 5.5
<!-- gb area=providers screen=settings/providers -->

Sonnet 5.5 is available for Claude, Cursor and OpenRouter. Pick it for an agent or a turn from the model picker, with any of its five effort levels. Your default models stay as they are.

### Improved

#### Start work from a chat with any projects
<!-- gb area=app image=chat -->

Start work picks projects and sessions from a search, not a select. Leave the project empty, pick one, or pick several and the new session opens on all of them.

#### See Chat working from any page
<!-- gb area=app -->

The Chat button in the top bar pulses while a chat is answering and shows a dot when a reply lands in a chat you are not looking at. The same marks sit on each chat in the list, and opening the chat clears them.

### Fixed

- A resolver that committed its fix no longer shows Draft failed. Its commit lands as a fix ready for review, and threads queued behind it stop sitting on Drafting. <!-- gb area=review -->
- A resolve run that does fail now says why, such as the provider error or a budget cap, instead of The run stopped on an error. <!-- gb area=review -->
- Esc no longer takes Goodboy out of full screen on macOS. It still closes popovers, drawers and the palette. <!-- gb area=app -->

## Goodboy v0.13.0

Ask the whole workspace a question in Chat, and answer every agent question from one card with a number key.

This version updates your data in one direction. To go back to 0.12, restore the backup Goodboy made before updating.

### New

#### Ask the workspace in Chat
<!-- gb area=app image=chat -->

Chat, right of Board, answers questions about the workspace without starting a session. It reads every project and never changes a file, and each answer lists the files it read. Pick Claude or Codex for each chat.

Start work drafts a title, a goal, what the chat established and the files it named. Edit any of it, then start a new session or send it to one that is already running.

Any search in `Cmd+K` starts with Ask in Chat. Chats you leave for seven days move to Idle, dimmed, and Archive idle clears them with an Undo.

### Improved

#### Answer a question from one card
<!-- gb area=agents image=question-card -->

Each question is one card: who asks, whether it blocks, the question and its answers as numbered tiles with the recommended one tagged. Pick with a number key and press Enter, or write something else in line. The same card sits in the Questions view, at the end of the transcript and at the top of the agent's Brief.

#### The Questions view lists what waits on you
<!-- gb area=sessions image=questions -->

The Questions view lists every question waiting on you next to the one you are answering, and `j` and `k` move through the list. Scrolled up in a transcript, the pill reads 1 question waiting and brings its card back into view.

### Fixed

- What's new in the update popover now shows every release the update brings, marked In the update, not only the one you have. <!-- gb area=app -->

## Goodboy v0.12.3

Link any tracker item to a session with `L`, copy a worktree path from `Cmd+K`, and open or undo a decision right where it sits.

### Improved

#### Link work from one search
<!-- gb area=sessions -->

The session overview always shows Link work, and `L` opens it. One search covers every connected tracker, with your recent inbox items on top and a filter per source. An issue code or a pasted link works too.

#### Decisions open in place, and a remove can be undone
<!-- gb area=sessions -->

Click a decision to open it, with Edit and Remove inside the open row. A removed decision is retired at once but stays in the list, struck through, with Undo until you leave. Closed decisions are split into Removed by you and Replaced, and the ones you removed can be restored.

#### One control for a folded commit
<!-- gb area=review image=history-row -->

A commit folded into another carries Keep title, Keep both and Separate in one control, and the row buttons no longer cover it. Hovering any commit of a fold, or its After Apply node, highlights the whole group.

#### Copy a worktree path
<!-- gb area=sessions -->

Copy worktree path in `Cmd+K` copies a session's only worktree at once. With several, pick one by project, branch and path, or press `Cmd+Enter` to copy them all. With an agent selected, the session actions are listed under their own group.

#### Limits as icons and bars
<!-- gb area=providers image=limits -->

The top bar shows each provider's limits as its icon and bars, without the card, the label or the weekly percentage. Providers with no figures sit under +N, and the percentage is in the tooltip.

#### The app is set in Inter
<!-- gb area=app image=inter pr=1924 -->

The app is now set in Inter, the same type as the website and the documents it creates.

### Fixed

- Picking a file in a long diff lands on that file, instead of stopping a few files away. <!-- gb area=review -->
- An agent waiting on your answer opens on its Brief. Any other agent opens on the transcript, scrolled to the latest line. <!-- gb area=agents -->
- The workspace tile sits on the same line as the collapsed sidebar icons. <!-- gb area=app -->

## Goodboy v0.12.2

Typing the start of any word in `Cmd+K` finds the action you meant, and a waiting agent is the one thing marked in the activity.

### Improved

#### One question, one signal in the activity
<!-- gb area=sessions image=one-signal pr=1920 -->

When an agent asks you something, its own row is the only thing marked in the activity, instead of the whole list lighting up. Its questions row stays quiet and keeps a plain Answer, and the needs-you count appears only when the filter hides the agent, counting questions the same way everywhere.

### Fixed

- Typing the start of any word in `Cmd+K` now finds the action, so "fold" finds Fold down. <!-- gb area=app pr=1918 -->

## Goodboy v0.12.1

Rewrite history is rebuilt: drag commits to fold, squash or move them, and see what the branch becomes before you apply.

### New

#### Rewrite history as two graphs
<!-- gb area=review image=history-plan -->

The branch is drawn as it is Now, next to what it becomes After Apply, with a color for each kind of change. Drag a commit between two others to move it, or onto another to fold it in, and rename, squash or remove it from the row, its menu, a right click or `Cmd+K`. Every planned change is listed and can be undone on its own.

#### Every rewrite is tried on a copy first
<!-- gb area=review image=history-trial -->

Apply tries each change on a temporary copy and checks the result, and only then moves your branch. If a step stops, the page says which one and why, and your branch stays exactly as it was.

#### Backups you can restore
<!-- gb area=review image=history-result -->

Every rewrite saves a backup first. The result shows it with Restore it, and Backups on the page lists the older ones. Apply and update online replaces the online branch only when nothing newer is there.

### Fixed

- Goodboy no longer grants Codex in workspace-write mode or Claude outside bypass mode write access to its data folder. The query socket now has a folder of its own. <!-- gb area=agents -->

## Goodboy v0.12.0

Right click any object, reach any action from `Cmd+K`, find anything with `Cmd+F`, and take review comments from draft to push in one flow.

This version updates your data in one direction. To go back to 0.11, restore the backup Goodboy made before updating.

### New

#### Right click on everything
<!-- gb area=app -->

Sessions, agents, workflow runs, artifacts, pull requests, worktree rows, diff files and messages open a menu at the pointer with every action they have. The `⋯` menu, the right click and the command palette list the same actions in the same order, and an action that cannot run says why.

`Shift+F10` and the Menu key open it on the focused row, and Control-click works like a right click.

#### A command palette built around actions
<!-- gb area=app image=palette -->

`Cmd+K` opens on what you are looking at, named in a chip, with its actions first. Typing gives one list ranked by how well it matches and what you used lately, so a few letters of each word find the session. Sessions from every workspace are listed.

The right arrow opens every action of a row, and a preview on the side describes the highlighted one.

#### Search sessions, messages, plans and more
<!-- gb area=app image=search -->

`Cmd+F` searches sessions, messages, agents, plans, reports, decisions, questions, issues, pull requests, branches, workflows and diff comments. Narrow it by type, project, provider, status and date, from the filter row or typed (`type:plan`, `in:ledger-core`, `after:7d`). A result opens where it lives with the words marked, and `Cmd+G` walks the matches.

The index lives in Goodboy's database on your machine. In a focused terminal, `Cmd+F` finds text in the scrollback.

#### See why each decision was made
<!-- gb area=sessions -->

When Goodboy records a decision from a session, it now keeps the reason that came with it. The Decisions tab of the context drawer shows that reason as a muted line under the decision, cut to two lines with Show more when it runs longer.

#### Pull request, Diff and Review open as layers
<!-- gb area=review -->

From a session, the pull request, its Diff and its Review open as one path in the trail, and Back walks it. Every link to a pull request lands on its page, which shows the next step as its one main action: Mark ready for review on a draft, Squash and merge once approved and green.

Merge and Close confirm right under the header.

#### Review as one flow with one push
<!-- gb area=review image=review -->

Review lists the comments on the left, grouped as Open, Waiting for the push and Done, with the one you picked on the right. Draft fixes for several comments at once, then accept, edit or skip each reply. One Push in the header sends them all, and it confirms before it goes.

Without a pull request, Review lists the session's notes with Open a pull request.

#### Write a review as a form
<!-- gb area=review -->

Write review puts its form under the diff: your line comments with Edit and Delete, the verdict and the summary, then one button named after the verdict (Approve, Request changes, Submit comments). `Cmd+Enter` in the summary sends it.

#### A quieter changelog list
<!-- gb area=app -->

The release list drops the date on every row. Only minor and major releases carry a mark, the ones that update your data in one direction.

### Improved

#### Worktree rows and the Diff offer the next step
<!-- gb area=sessions -->

The worktree row and the Diff header show one main action picked from the branch state, such as Rebase on main, Push 3 commits or Create PR. A branch whose rebase stopped reads Rebase stopped, next to Open terminal and Abort rebase.

### Fixed

- Menus no longer offer Open for the artifact, agent or run already on screen. <!-- gb area=app -->
- The actions on an agent card are reachable with the keyboard and a screen reader. <!-- gb area=agents -->

## Goodboy v0.11.6

Agents pick up where they were after a restart or an update, every form ends on one action row, and an open question shows once.

### New

#### Agents resume after a restart
<!-- gb area=agents -->

Restart Goodboy or install an update and the agents that were running pick up where they stopped, with a note in their transcript. Every window reopens where it was.

Reloading a window with `Cmd+R` keeps its running agents going. An agent a restart cut off any other way reads Stopped by restart, with Resume one click away.

#### Pick up a task with the workflow builder
<!-- gb area=workflows -->

Pick up a task opens the same workflow builder as Run a workflow, with the issue as the goal. Start links the issue, mounts its project, creates the session and starts the run in one action.

### Improved

#### Forms end on one action row
<!-- gb area=app image=form-actions -->

Every form, popover and creation flow ends the way the new workflow form does: quiet options on the left, the main action on the right, right after the content. Footer bars with a divider are gone.

#### Open questions show once
<!-- gb area=sessions image=question-once -->

A question an agent asks shows once in the session activity, on the row of the agent that asked. Next step and the needs-you callout leave out questions and approvals already on screen, and the sidebar names them once.

Answer on a workflow row opens the agent that asked, right at its question.

#### Theme switch cross-fades
<!-- gb area=app -->

Switching between light and dark fades the whole window at once while the theme icon turns. With reduced motion the switch stays instant.

#### Actions show busy until they finish
<!-- gb area=app -->

Next step actions, pull request and Resolve verbs, Continue, Start step and Restore show busy while they run and ignore a second click. A failure is logged once, naming what failed.

### Fixed

- The push count only counts commits missing from the branch's own remote, and drops to zero right after a push from the app, an agent or a terminal. <!-- gb area=sessions -->
- A branch whose remote was force-pushed reads diverged and opens its history, instead of offering a push that fails. <!-- gb area=sessions -->
- A resolver you start shows on its queue row right away, without a reload. <!-- gb area=review -->
- When an agent process refuses to stop, Stop logs it instead of showing the agent idle. <!-- gb area=agents -->
- A next step with alternatives shows its choices beside the main action again. <!-- gb area=sessions -->
- Mark ready and Merge from a next step act on the project and branch the suggestion names. <!-- gb area=review -->
- Change decision on a resolved comment reopens the decision so you can pick again. <!-- gb area=review -->
- A pull request action that cannot reach its pull request says so, instead of looking like it worked. <!-- gb area=review -->

## Goodboy v0.11.5

The Task, Workflow and Agent kickoff is back with Start blank and the full workflow builder, and sessions find pull requests made elsewhere.

### New

#### Run a workflow
<!-- gb area=workflows image=kickoff-workflow -->

New opens the kickoff again, with Pick up a task, Run a workflow and Ask an agent. It replaces the setup steps on the Overview from 0.11.4.

Run a workflow is the same builder as in a session: pick Orchestrated, Custom or Preset, see and edit the plan, add guidance, and set Can use, Starts, Autorun and a spend cap. Start workflow creates the session and starts the run in one action.

#### Start blank
<!-- gb area=sessions -->

Start blank in the kickoff header opens a new session straight on its Overview, where you add the goal, projects and work when you are ready.

#### Refresh a session
<!-- gb area=sessions -->

Pull requests an agent opened or you made in a terminal show up when the turn ends or when you come back to the window. Refresh, next to Archive and Delete in the session header, re-reads projects, branches and pull requests right away. It also runs from `Cmd+Shift+R` and the command palette.

### Improved

#### Inbox groups by project where it maps to code
<!-- gb area=inbox screen=inbox image=inbox-source -->

The Project filter shows for Sentry errors, and for GitHub or GitLab items when several projects live on that host. Linear and Jira stay one flat list.

Launching a session from a Sentry error or a GitHub or GitLab item mounts the project it belongs to, and the launch panel says why.

### Fixed

- Deleting a workflow run deletes its agents and their open questions, for every kind of workflow. Leftovers from earlier deletes are cleaned up at startup. <!-- gb area=workflows -->
- `Esc` no longer takes the window out of macOS full screen. It still closes menus and panels inside the app. <!-- gb area=app -->
- Pasting an issue code such as a Sentry short code into the Overview link picker finds the issue and links it. <!-- gb area=inbox -->

## Goodboy v0.11.4

New sessions open blank on their overview and set up in three short steps, with every kind of workflow one pick away.

### New

#### Start blank, set it up step by step
<!-- gb area=sessions image=session-start -->

New opens a session right away, with nothing to fill in first, and lands on its Overview. Set up this session walks you through Goal, Project and Start the work, one step at a time. Skip any step and reopen it later from the same list.

Press New again before you touch the session and you land back on it, so empty sessions do not pile up. Picking up an issue stays in the Inbox.

#### Pick any workflow to start the work
<!-- gb area=workflows image=workflow-picker -->

Start the work lists your workflows, the built-in ones, and an orchestrated or custom workflow. Picking any of them opens the workflow form filled in with your goal, so you can change the steps before it starts. Start agent runs one agent instead.

### Fixed

- A session with no goal yet reads Untitled session in the sidebar, on the board and in delete confirmations. <!-- gb area=sessions -->

## Goodboy v0.11.3

Report a bug from any screen with one shortcut, see your GitHub pull requests in the Inbox, and spot free disk space from the header.

### New

#### Report a bug from any screen
<!-- gb area=app image=report-sheet -->

Press `Cmd+I` (`Ctrl+Shift+I` on Windows and Linux) to open a one-line report sheet over whatever you are looking at. The footer chip, the command palette, Settings, the Help menu on macOS and Report this on a notification open the same sheet.

Your version, system, screen and CLI versions ride along as chips you can remove, and What gets sent shows exactly what leaves. Secrets, home folders, emails and project names are stripped first. Goodboy files the issue through gh when you are signed in, or opens it prefilled on GitHub.

If Goodboy crashed or hit an error last time, a toast offers to report it with the error attached. The crash and startup error screens show the same sheet.

#### GitHub pull requests in the Inbox
<!-- gb area=inbox screen=inbox -->

Pull requests waiting on your review and your own open pull requests from the last week show in the Inbox, next to GitLab and Bitbucket, with the same detail pane and Pick up flow.

#### Link an inbox item to a session
<!-- gb area=inbox screen=inbox -->

Link to a session sits next to Launch session on every inbox item. Pick one of the workspace's sessions to link the task without starting a new one. The Project filter folds projects with no items under Show N empty.

#### Free space in the header
<!-- gb area=storage screen=settings/app/storage image=storage-chip -->

When at least 1 GB of worktree folders can go, the top bar shows a Free N GB chip. A click opens Storage on every workspace, scrolled to the folders.

### Improved

#### The context drawer shows what changed
<!-- gb area=sessions image=context-drawer -->

The Context chip shows a dot when something changed since you last looked, and the drawer lists added, removed and reworded decisions first. Every tab reads as labelled blocks with a count, the key line first and the rest folded. Summary lists open questions after Next.

#### A Guide to how Goodboy works
<!-- gb area=app -->

The Guide has 18 short chapters that follow a task from setting up a workspace to keyboard shortcuts, with search and links that open the screen each chapter describes. Open it from the command palette.

#### Storage in two groups
<!-- gb area=storage screen=settings/app/storage -->

Storage reads as Free up space and Clean up branches, each with its own group. The workspace picker sits in the page header next to Check again.

#### Workspace settings in titled sections
<!-- gb area=settings screen=settings/workspace/projects -->

Projects, About you, New sessions and After a pull request merges each get a title and a one-line description, like Providers and Models. The auto-delete note folds into one line when more than one repo qualifies.

#### Agent brief with the turn usage row
<!-- gb area=agents -->

The agent brief shows usage in the same row and detail popover as a turn in the transcript. Its header puts name, role and status on one line, with provider, model and effort under it.

#### Theme in one click
<!-- gb area=settings screen=settings/app -->

The theme setting is a Light, Dark and System switch instead of a dropdown. In light mode the Goodboy mark in the footer sits on a dark chip.

### Fixed

- Board columns with no sessions line up at the same height. <!-- gb area=sessions -->
- The inbox shows the linked session for merge requests, Bitbucket pull requests, looked-up codes and tasks linked from a pasted link. <!-- gb area=inbox -->
- Linking a Sentry issue from a session lists the issues of every linked Sentry project. <!-- gb area=inbox -->
- The Context chip no longer counts every past decision change as new on a session you never opened. <!-- gb area=sessions -->

## Goodboy v0.11.2

Rewrite history opens again, reports leave out your personal details, and a report that failed to save no longer looks done.

### Fixed

- Rewrite history opens from the diff instead of crashing the window. <!-- gb area=review -->
- Crash, boot and notification reports leave out your home folder, email addresses, secrets and link parameters before you send them. <!-- gb area=app -->
- The inbox loads Sentry issues on the first try instead of showing an error banner over issues that already arrived. <!-- gb area=inbox -->
- An inbox loading error shows its real message instead of [object Object]. <!-- gb area=inbox -->
- Switching between light and dark mode changes the colors in one step, with no text fading out and back in. <!-- gb area=app -->
- Reports, wireframes and plans with long markdown bodies are saved reliably. <!-- gb area=artifacts -->
- A report or wireframe agent whose artifact was not saved ends blocked with a Retry capture action, instead of showing green. <!-- gb area=artifacts -->

## Goodboy v0.11.1

Every screen names a model the same way.

### Fixed

- Every screen names a model the same way. <!-- gb area=agents -->

## Goodboy v0.11.0

Pick up an issue and start work on it in one step, reconnect a project you moved, and see a merged branch that gained new commits.

This version updates your data in one direction. To go back to 0.10, restore the backup Goodboy made before updating.

### New

#### Start work right after picking up an issue
<!-- gb area=sessions image=pickup-kickoff -->

Once you settle an issue's brief in Pick up a task, How to work on it opens underneath with the goal already filled in. Run a workflow or ask an agent, and one click links the issue, creates the session and starts the work.

#### Choose the project when you ask an agent
<!-- gb area=agents image=project-chip -->

Ask an agent has a project chip next to role and model when the workspace has more than one repo project. With a single project it is picked for you.

#### A reopened note keeps its history
<!-- gb area=review -->

Reopening a resolved review note starts a new conversation next to the closed one, so both stay visible in Review.

### Improved

#### Merged, then new commits
<!-- gb area=storage screen=settings/app/storage image=merged-new-commits -->

A branch that gained commits after its pull request merged reads Merged, then N new commits, on the session overview and under Needs a look in Storage. After-merge cleanup keeps such a branch instead of deleting it.

#### Faster, clearer issue lookups
<!-- gb area=inbox screen=inbox -->

A lookup that hits a rate limit shows a countdown and tries again on its own, and Looking up names the trackers it asked. Linear and Jira hits show who the issue is assigned to. Starred issues refresh with one request per tracker where the tracker allows it.

#### See what an import changes before it applies
<!-- gb area=settings -->

Importing a settings bundle shows how many workspaces, projects, skills, workflows, rules, scripts and integrations it adds or updates before you confirm.

#### Quicker history rewrite previews
<!-- gb area=review -->

Rewrite history previews a long plan in a fraction of the time, so editing the plan stays responsive.

### Fixed

- Picking a moved project's new folder in the workspace picker reconnects the existing project, with its sessions and links, instead of adding a new one. <!-- gb area=app -->
- Continue with workflow shows for a session whose only workflow run was discarded. <!-- gb area=workflows -->
- A dismissed next step no longer comes back after two weeks. <!-- gb area=sessions -->
- Clicking a starred issue opens its details in Goodboy instead of the tracker in the browser. <!-- gb area=inbox -->
- Opening an artifact in your browser uses your default browser more reliably on macOS and Windows. <!-- gb area=artifacts -->
- A turn that falls back to another provider after hitting a limit no longer shows two stop errors for the same turn. <!-- gb area=sessions -->
- The security findings page describes only what it actually checks: a saved project script. <!-- gb area=settings -->

## Goodboy v0.10.0

Rewrite a branch's history from its own page, find any issue by its code, and give every decision and wireframe a history you can go back to.

This version updates your data in one direction. To go back to 0.9, restore the backup Goodboy made before updating.

### New

#### Rewrite history for any branch
<!-- gb area=review -->

A new Rewrite history page sits under any branch: reword, squash, fold into or drop a commit, or drag one to reorder the plan before you apply it. Goodboy tries the plan in a copy first, and a conflict names the files both commits change.

Apply pushes with a lease and keeps the old history as a backup you can restore. If origin gained commits in the meantime, bring them into the plan and push again. Rebase on main runs on the same engine and calls an agent only for a conflict.

Suggest a message drafts a squash or reword for you, and a pull request description Goodboy wrote updates after the push, unless you edited it.

#### Review works before a pull request exists
<!-- gb area=review -->

Review no longer needs a pull request. Internal notes on a branch read like comments, and Resolve on one works the same way it does on a review thread.

#### Every decision gets a number
<!-- gb area=sessions -->

Decisions in a session are numbered, so a reworded or replaced one still points back to what changed, with a reason attached. An agent or the summarizer can propose the same operations you would: replace, reword or withdraw one, always with a byline.

#### A version history for every wireframe
<!-- gb area=artifacts -->

Every wireframe keeps its past versions. Compare two side by side to see exactly what changed, and bring in a wireframe made outside Goodboy through the same import flow.

Ask for a change from a composer under the stage instead of leaving Goodboy, and the request tracks against the version it started from.

#### Restore an earlier version of any artifact
<!-- gb area=artifacts -->

Plans, reports and wireframes keep every revision. The artifact's details list them newest first with who wrote each one, and Restore brings an older one back as a new revision, so the history stays intact.

#### Find any issue by its code or link
<!-- gb area=inbox screen=inbox -->

Type or paste an issue code or link in the Inbox search or in Pick up a task, and Goodboy looks it up in the right tracker, even when the issue is not assigned to you. Hits show in a Not in your inbox group and open like any other issue.

When a lookup fails, the row says why, with Sign in again or Try again.

#### Star an issue to keep it up top
<!-- gb area=inbox screen=inbox -->

Star an issue from the Inbox, with the same star used for projects, and it stays in a Starred group at the top of the Inbox and of Pick up a task. Closed starred issues sink to the bottom of the group, where Unstar closed clears them with an Undo.

#### Choose what happens after a pull request merges
<!-- gb area=storage screen=settings/app/storage image=storage-branches -->

Set a default for every workspace: ask me, delete the branch on this Mac, or delete it on origin too, with an override per project. Goodboy deletes a branch only if it still points at the merged commit, and a deleted branch can be restored for 14 days.

Storage gets a Branches section: made by Goodboy, yours or all local, sorted into Safe to delete and Needs a look, each with its session and whether it lives on origin, only on this Mac, or is gone on origin.

#### Eleven more next steps
<!-- gb area=sessions -->

The Next slot reads what the session is doing and suggests eleven more moves: approve a pending permission, sign back in, unblock a failed step, retry a failed agent, fix failing checks, push, open or merge a pull request, mark a green draft ready, review finished changes, or clean up a merged worktree.

Merge and cleanup ask for one more click. A suggestion you dismiss stays dismissed, and once a scout finishes cleanly, Next offers to continue with your workspace's first library workflow.

#### Choose what agents can do in Slack
<!-- gb area=integrations screen=settings/tools -->

Pick the channels Goodboy follows, then choose what agents can do there: read threads, reply or react, each allowed, ask me first or never. Agents never start a conversation or send a direct message. An optional signature goes under the messages an agent writes, and under yours too if you want.

A reply waiting for you shows as a card in the session's transcript and in the Slack thread, ready to send, edit or discard. Each thread says whether it is answered or still open.

### Improved

#### Start a session three ways
<!-- gb area=sessions image=start-three-ways -->

A new session asks how you want to start, with three tabs: Pick up a task, Run a workflow and Ask an agent. Ask an agent is a real composer with the role and model below it. The role starts on Scout every time, and every other role needs a prompt.

In a session's Overview, Run workflow now sits next to Start agent, and reports and wireframes move into a Create menu.

#### Pull request gets its own page
<!-- gb area=review -->

A pull request now has its own page, with its state action and Write review at the top, then its details, checks and activity in the same property list as every other linked record. The number in the trail switches pull request. Review keeps only the conversations, and the pull request page sends you there when some are waiting.

#### Pull request text written for you
<!-- gb area=review -->

Write it for me fills the title and body of a new pull request, and you check them before pressing Create.

#### Reports look like a real document
<!-- gb area=artifacts image=report-document -->

A report renders as one real document, not a stack of print sheets, with the type scale and font Goodboy uses everywhere else. Open it straight in your browser, and see the folder it and every other artifact live in on disk.

#### Reconnect a workspace or a moved project
<!-- gb area=settings screen=settings/workspace/projects -->

Adding a folder that belongs to a disconnected workspace shows its name and how many sessions it holds, with Reconnect as a choice instead of a silent reconnect.

If you moved projects on disk, Locate moved projects finds them by repository identity, not only by name, moves them and repairs their git worktrees, with Undo move if you picked wrong.

#### Export and import your setup without keys or paths
<!-- gb area=settings screen=settings/workspace/projects -->

Export your setup in groups, with folder paths off by default and keys never included. Open security findings stay out unless you add them.

Import shows what it adds and updates before it writes anything, and it never deletes. Integrations you import ask you to sign in again.

#### Assign a Linear issue from its detail
<!-- gb area=integrations screen=settings/tools -->

Change a Linear issue's assignee, or unassign it, straight from its detail in Goodboy. The Integrations page now says how many of your tools are connected.

#### Resolve a comment again from the trail
<!-- gb area=review -->

The resolver's menu in the trail has Resolve again, which rereads the comment and tries once more. It stays hidden while an attempt on the same comment is still running.

#### Before and after pictures in release notes
<!-- gb area=app -->

A release note can show a before and an after picture next to the words, and the main changes of earlier releases from 0.5 onward now carry theirs.

### Fixed

- A branch merged with squash now reads as merged in the branch menu and the diff header. <!-- gb area=review -->
- Bulk actions in Storage name the scope they act on. <!-- gb area=storage -->

## Goodboy v0.9.0

Starting a session now walks you through setup, every provider gets one settings page, and Goodboy scans saved scripts for secrets before they ship.

This version updates your data in one direction. To go back to 0.8, restore the backup Goodboy made before updating.

### New

#### Start a session with a guided walkthrough
<!-- gb area=sessions -->

A new session now opens as a wizard: connect a provider, pick a project and code host, add your first tasks, and start the first agent. The footer's Goodboy chip stays out of the way until that first agent finishes.

Picking up a task, running a workflow, or asking an agent all start the same way, from one draft. A title Goodboy chose for you carries a quiet marker until you rename it.

#### Goodboy warns you before a secret ships
<!-- gb area=app -->

Saving a script now scans it for tokens and keys, and a new Security findings page under App lists what it found. Dismiss a match that is not a secret, or flag it again if you change your mind.

### Improved

#### One page per provider
<!-- gb area=providers screen=settings/providers image=provider-page -->

Every provider now lives on one page with its usage, models, permissions and account in clearly separated groups. Connecting Linear, Jira or Sentry walks you through numbered steps instead of one bare form, and Sentry can link more than one project per workspace.

Codex reads its usage straight from its own app server, and a free reset is one click from the provider page when Codex offers one.

#### A property list for every linked tool
<!-- gb area=integrations screen=settings/tools image=property-list -->

Linear, Jira, Sentry, Slack, GitHub and GitLab items in Review and Inbox now show the same label and value list, with a byline naming who opened it and when instead of scattered facts. Opening one no longer jumps as it loads.

#### Tool calls, turns and the composer, redesigned
<!-- gb area=sessions image=tool-calls -->

A tool call now shows its real state, running, waiting on you, stopped or denied, instead of one generic spinner. Every turn ends with a footer naming its provider, model and cost, with the full breakdown one click away.

The message field grew a single plus menu for attaching files, running a script, starting a workflow or asking another agent, replacing the separate buttons that used to sit around it.

#### Release notes you can search, downloaded ahead of time
<!-- gb area=app -->

Release notes now ship inside the app and open instantly, searchable by area, instead of loading from the network. An update downloads in the background as soon as Goodboy finds one, and a card tells you what changed once it is ready to restart into.

#### Check on your repos before Goodboy tells you they're fine
<!-- gb area=sessions -->

The Projects block now fetches every repo when you open it, tells you how many are behind, uncommitted or diverged, and updates all of them at once. A branch says plainly whether it only exists locally, is gone on origin, or is ahead of main, and a session sharing a branch with another one points you to it.

#### A project list that scales past twenty
<!-- gb area=settings screen=settings/workspace/projects -->

Workspace settings keeps starred projects first, holds the order still while you work in it, shows eight at a time with Show more, and adds a filter once you have ten. Click a project to edit its description, base branch and folder in place, and a missing folder is flagged on its row.

Settings now opens on App, and workspace settings opens from the gear on the current workspace in the workspace popover. The rail names what needs you on each page, such as folders not found, and Storage can show one workspace, removed ones, or the whole machine.

#### Keep .goodboy out of git without asking twice
<!-- gb area=settings screen=settings/workspace/projects -->

Goodboy now checks whether git already ignores .goodboy before asking you to hide it, so a project that is already covered by a global or repository rule is left alone. Where it still needs an answer, it asks once per project: existing rule, this Mac, this project, or every project.

### Fixed

- Linear links and the diff pane in Review no longer loop endlessly when a linked pull request or mounted project changes. <!-- gb area=inbox -->
- The page crumb menu row shows its label again. <!-- gb area=app -->
- Scroll fade now masks the viewport edge instead of painting a fading overlay on top of it. <!-- gb area=app -->

## Goodboy v0.8.0

Back works the same way everywhere, every provider honors the permission mode you picked, and every list you pick from behaves alike.

This version updates your data in one direction. To go back to 0.7, restore the backup Goodboy made before updating.

### New

#### Back always takes you back
<!-- gb area=app image=resolve-tabs pr=1899 -->

Studios, drawers and lenses now share one navigation history: opening one adds a step, closing it removes one, and Back or Esc walks it the same way everywhere.

The Resolve panel has a Comment tab and an Agent tab instead of a separate full page and return pills, and a resolver notification opens straight to the right one.

The Review conversation now opens in the same drawer as everything else, so Back restores it like any other panel.

### Improved

#### Every provider gets the permission mode you picked
<!-- gb area=providers screen=settings/providers image=permission-modes pr=1892 -->

Cursor, Codex, Antigravity and the opencode-based providers now receive the session's permission mode, not only Claude. When a provider can't honor a mode exactly, Goodboy runs it as the next stricter one, and the mode picker grays out the modes it can't honor and says why.

Signing in to a provider now opens exactly one tab, with a link to reopen it if it did not show up. Claude's usage chip reads both the 5 hour and the weekly window, Codex reads the right one, and the chip stacks both bars.

#### One control for every list you pick from
<!-- gb area=app pr=1896 -->

Every dropdown and hand-built list in the app now works the same way: type to filter, search once a list passes eight options, pick more than one where that makes sense, and see why an option is unavailable instead of guessing.

#### A calmer, more consistent look
<!-- gb area=app image=calmer-look pr=1893,1901 -->

Type sizes, corner radii and shadows now follow one scale across the app, and settings, model defaults and other boxed sections sit on a shared framed background. Tables with many columns stripe every five rows so your eye can track across them.

The session list shows each stage with a tone bar instead of a colored rail, the theme toggle is back in the top bar with a smooth crossfade, and scrollbars draw as a themed overlay that follows your system's "always show scrollbars" setting.

#### Reconnecting and importing work the way you'd expect
<!-- gb area=settings pr=1894 -->

Re-adding the folder of a disconnected workspace reconnects it and every project inside it, instead of failing with "already linked in another workspace." Importing a workspace bundle restores your workflows as they were, including deleted ones and custom steps, and skips workspaces that are still disconnected.

Notifications, the inbox and Add workspace no longer switch your open workspace behind your back and cancel whatever was running in it.

### Fixed

- Goodboy no longer gets stuck at launch after an interrupted database wipe: the wipe is now one atomic step, and a half-done one finishes itself at the next launch. <!-- gb area=app pr=1897 -->
- Resolve now accepts a fix for a comment that was already in the queue before the fix ran, instead of failing with "Approval revision is stale." <!-- gb area=review pr=1891 -->
- The pull request redirect into Review no longer breaks Back, and the linked pull request chip switches sessions properly. <!-- gb area=review pr=1898 -->
- The activity filter now shows a count of the rows it hides, always shows suggestions, and keeps a row visible if you just started it. <!-- gb area=sessions pr=1898 -->
- A leftover rebase marker from another worktree no longer makes Goodboy think a rebase is in progress. <!-- gb area=sessions pr=1898 -->
- Clicking a link or a control inside a description or a pull request overview no longer toggles the block open or closed. <!-- gb area=review pr=1900 -->
- Tool images from Linear, Jira and GitHub load through Goodboy directly, pinned to the tenant you're connected to. <!-- gb area=integrations pr=1900 -->
- Goodboy no longer calls your own Slack token a bot, and a bot token pasted by mistake is rejected with a clear error. <!-- gb area=integrations pr=1900 -->
- One-off run copies no longer show up in the preset list. <!-- gb area=workflows pr=1900 -->
- Reworded decisions no longer count as both added and removed, and the running summary keeps the newest decisions. <!-- gb area=sessions pr=1900 -->
- Handoff chips open one section at a time and stay visible, and a new "All" chip shows every section. <!-- gb area=agents pr=1900 -->
- The Scripts panel groups scripts by package in a monorepo, with each package collapsible and its own script count. <!-- gb area=scripts pr=1902 -->

## Goodboy v0.7.0

Plans and reports are saved as files you can open, review fixes land on a branch that moved, and replies to reviewers sound like you.

This version updates your data in one direction. To go back to 0.6, restore the backup Goodboy made before updating.

### New

#### Plans, reports and wireframes saved as files
<!-- gb area=artifacts pr=1886 -->

Each plan, report and wireframe is also saved as a folder inside its workspace folder, with a page you can open in a browser. The folder follows each new revision, and artifacts made before this version are copied after the first launch. Show in Finder, in the Details panel, opens it.

#### Replies to reviewers in your voice
<!-- gb area=review screen=settings/workspace/review-replies image=review-replies pr=1886 -->

Replies to review comments follow two templates, one for a fix and one for a change you decline, and the agent writes only the reason. In Settings, under Review replies, pick Terse, Friendly, Formal or Like my replies, which reads your last 20 replies and writes a short style note you can edit.

You also choose whether replies are signed, whether the thread is resolved after the reply, and how fix commits are written. A preview updates as you type.

#### Three built-in workflows
<!-- gb area=workflows screen=workflows image=builtin-workflows pr=1886 -->

Refactor, Plan and ship, and Fix a bug come with the app, with their steps ready to run. Your workspaces get them at the next launch, unless you already have a workflow with that name. If you edit or delete one, Restore built-in workflows puts it back.

### Improved

#### Review fixes land on a branch that moved
<!-- gb area=review pr=1886 -->

When you approve a fix and the branch got new commits in the meantime, Goodboy applies the fix on top of the latest one, so a second review round on the same pull request goes through. If the fix no longer fits, the branch stays as it was and Goodboy says so.

In the commit list, a fix made for an earlier commit shows which one, as fixup of or replaces.

#### Artifacts from deleted sessions in Storage
<!-- gb area=storage screen=settings/app/storage image=storage-artifacts pr=1886 -->

Storage lists the plans, reports and wireframes left behind by deleted sessions, with their size and when you last opened them. Open one, keep it for 30 days or for good, or delete it with its files. The ones you have not opened in a long time are grouped for one bulk delete.

### Fixed

- Learning your reply style skips a provider that reached its usage limit, like other tasks on Auto. <!-- gb area=review pr=1886 -->
- Built-in workflow names keep their capital letters in run titles and in the path at the top of the window. <!-- gb area=workflows pr=1886 -->

## Goodboy v0.6.0

Review comments move through eight clear states, you can stop an agent and continue later, and each provider shows how close you are to its limit.

This version updates your data in one direction. To go back to 0.5, restore the backup Goodboy made before updating.

### New

#### Usage limits for each provider
<!-- gb area=providers screen=settings/providers image=usage-limits pr=1884 -->

A chip in the top bar shows how much of each plan provider you have used, from 80% on, and the reset day once you run out. The provider page opens on Usage, with each window, when it resets, and what you spent in Goodboy today, over the last 7 days and this month.

When a provider reaches its limit, Auto moves to another one and names it.

#### Stop an agent and continue later
<!-- gb area=agents pr=1884 -->

A stopped agent shows as stopped, not failed, with a Continue button, and an agent that was running when Goodboy quit comes back as stopped. While an agent works, Enter queues your message for when it finishes and `⌘Enter` sends it right away. Queued messages can be edited, removed or sent.

The top of each chat shows what the agent was given when it started, and the exact text is one click away.

#### Starred projects and a profile in parts
<!-- gb area=settings screen=settings/workspace/projects pr=1884 -->

Star the projects you work on most and add a short description. Agents and the planner look at starred projects first, and pickers list them on top. Your profile is split into roles, work, working rules and topics you want explained, and each agent reads only the parts it needs.

#### Storage for worktree folders
<!-- gb area=storage screen=settings/app/storage pr=1884 -->

Storage lists the worktree folders on disk by repository, with size and state, and removes the safe ones in bulk while skipping folders with unsaved work. Goodboy lets you know once when idle folders pass 10 GB, and sooner when the disk is nearly full.

### Improved

#### Review comments in eight states
<!-- gb area=review image=review-states pr=1884 -->

Each comment is New, Working, Needs you, Ready, Approved, Resolved, Failed or Later, with one sentence and one action. Open comments are grouped by file, with the agent working on each one underneath. Select several to approve them or set them aside, then close them on GitHub in one go.

If Goodboy quits while posting replies, it checks GitHub before trying again, so a reply is not posted twice.

#### One diff view
<!-- gb area=review image=diff-view pr=1884 -->

Changes under review, the review you are writing and a single open file share one diff view, with syntax colors and file headers that stay in view. Press `T` to jump to a file and `[` or `]` to move between files. Code in chat uses the same colors.

#### Comment threads on Linear and GitLab
<!-- gb area=integrations pr=1884 -->

Replies on Linear and GitLab issues sit under the comment they answer, and Reply posts into that thread. Each tool shows comments the same way, with one box to write in at the bottom.

#### Plans, reports and wireframes
<!-- gb area=artifacts pr=1884 -->

Plans follow a fixed shape: each part says how you know it is done and which files it touches. Plans and reports open in their own window with Print and Copy, and a wireframe exports as a folder with one page per screen.

#### Steps, estimates and waiting for answers
<!-- gb area=workflows screen=workflows pr=1884 -->

Steps you save have their own tab in Workflows, and time estimates use your past runs from the first day. When an agent asks a question in plain text, the step waits for your answer. Failed now means the agent crashed or could not start; an agent that is alive but stuck shows as Blocked.

### Fixed

- Tasks on Auto, from titles to pull request drafts, skip a provider that reached its limit. <!-- gb area=providers pr=1884 -->
- Each workflow step gives its agent a place to ask you questions. <!-- gb area=workflows pr=1884 -->
- The agent summary starts with who started the agent and what it is doing now. <!-- gb area=agents pr=1884 -->

## Goodboy v0.5.3

Screens share one layout: a centered column, one header, one main action, and details in a side drawer.

### New

#### Choose how a session starts
<!-- gb area=sessions pr=1882 -->

An empty session asks how you want to begin: from a task in your tracker, with a workflow and a goal, or with a Scout that looks around first. Goodboy keeps your last choice for each workspace.

### Improved

#### One view for plans, reports and wireframes
<!-- gb area=artifacts pr=1882 -->

Plans, reports and wireframes open in the same view, with details and chat in a side drawer. A plan lists its parts with what done means and which files each one touches, and a wireframe opens on its flow.

#### An inbox you can scan
<!-- gb area=inbox screen=inbox image=inbox pr=1882 -->

The inbox lists items by day, newest first, with filters on the side and keyboard shortcuts. Each item has the same header and one main action, with the rest under `⋯`. Merge, Close and Decline ask before acting.

#### Workflows as a tree of steps
<!-- gb area=workflows screen=workflows image=workflow-tree pr=1882 -->

The Workflows page shows each workflow as a tree of steps you edit in place, and imports several workflows from other workspaces at once.

#### A clearer model picker
<!-- gb area=agents pr=1882 -->

The picker says Auto when Goodboy chooses for you, with a Suggested row that says why, next to the model you last used here. You pick which models the picker shows.

#### Script output in a drawer
<!-- gb area=scripts pr=1882 -->

Script output opens in a side drawer from the top bar or from `$`, with Stop, Run again and the exit code. The Scripts page groups scripts by project, with an inline editor.

### Fixed

- Start agent opens the agent's chat right away instead of asking for instructions first. <!-- gb area=agents pr=1882 -->
- Sidebar rows and board cards show the same step progress. <!-- gb area=sessions pr=1882 -->
- The workspace page is more compact: rename it in place and add projects from one menu. <!-- gb area=settings pr=1882 -->
- Chips, idle states and borders are easier to tell apart. <!-- gb area=app pr=1882 -->

## Goodboy v0.5.2

A new top bar and footer, one reading column in each pane, and time left on the work that runs.

### New

#### Time left on agents and runs
<!-- gb area=agents image=time-left pr=1880 -->

A running agent or workflow run shows how much time it has left, with the time spent in the tooltip. Start agent and the workflow run banner show an estimate before you launch, and a finished run says when it took longer than usual.

### Improved

#### A top bar for what is happening now
<!-- gb area=app image=top-bar pr=1880 -->

On macOS the window buttons sit in the top bar, and you can drag the window from anywhere on it. The search box in the middle opens the palette, also with `⌘K`. The Now chip lists what needs you, what is running and the scripts in progress, and Spend opens Impact.

#### A footer for places
<!-- gb area=app pr=1880 -->

The footer holds Inbox, Workflows and Settings. The Goodboy chip next to them has the version, updates, the setup checklist, bug reports and shortcuts. Settings opens on the current workspace.

#### One column and a side drawer
<!-- gb area=app pr=1880 -->

Each pane reads in the same centered column, and details open in a drawer on the right instead of covering the page.

#### Auto picks per provider
<!-- gb area=providers screen=settings/providers pr=1880 -->

Auto starts each role and task on the workspace's default provider, with a chosen model for each provider. Custom agents and reports run on Sonnet 5 Medium, and plan drafting on Sonnet 5.

### Fixed

- Agent rows show model and effort in one cell, and keep the model name visible as the window narrows. <!-- gb area=agents pr=1880 -->
- Popovers, dialogs, toasts and the palette share one floating surface. <!-- gb area=app pr=1880 -->

## Goodboy v0.5.1

Resolve closes threads on GitHub, and removing a leftover folder keeps your work.

### Improved

#### Resolve closes threads on GitHub
<!-- gb area=review pr=1878 -->

After Goodboy replies to a review comment, it resolves the thread on GitHub when your account is allowed to. The result says how many replies went out, how many threads closed and how many stayed open for the reviewer. Confirming twice posts once.

#### All review comments in the list
<!-- gb area=review pr=1878 -->

Conversations shows the open review threads of the whole pull request, not only the first page. If GitHub cannot be reached, you see the error and a Retry button instead of an empty list.

#### Resolve from a selection
<!-- gb area=review image=resolve-selection pr=1878 -->

Tick the comments you want and press Resolve, or resolve the new comments from the header. Both open one menu with your connected providers and models.

#### Leftover worktree folders stay safe
<!-- gb area=storage pr=1878 -->

Removing a leftover worktree folder skips folders with uncommitted changes or unpushed commits, and says why. You can still remove one after confirming.

#### Older versions leave newer data alone
<!-- gb area=app pr=1878 -->

If you open an older Goodboy after a newer one updated your data, it stops and offers the backup made before the update, instead of opening data it cannot read.

#### Done and Archived in the board dock
<!-- gb area=sessions image=board-dock pr=1878 -->

Done and Archived fold into two icons with a count at the side of the board. Hover to preview, click to open.

### Fixed

- `$` in the composer lists the scripts from each project's `package.json` and `composer.json`, next to your saved scripts. <!-- gb area=scripts pr=1878 -->
- Time estimates show up sooner: they count chat turns and reuse the same model and effort from your other workspaces. <!-- gb area=workflows pr=1878 -->
- Editing a built-in workflow step saves one copy instead of a new one each time you leave the field. <!-- gb area=workflows pr=1878 -->
- The restore confirmation names the workspace it resets. <!-- gb area=settings pr=1878 -->
- Merge and Close on GitLab ask before acting, as on Bitbucket. <!-- gb area=integrations pr=1878 -->

## Goodboy v0.5.0

Work reads as one tree, from the session overview down to a single agent.

### New

#### Time left on a running step
<!-- gb area=workflows pr=1875 -->

A running step fills its ring as it works, based on how long similar steps took. Paused time and time waiting on you are left out, and the workflow builder shows an estimate before you start.

#### Sessions from an issue, with a written brief
<!-- gb area=sessions pr=1875 -->

Starting from an issue, Goodboy drafts a short title and goal with a link back to the issue, instead of copying its text. Accept it, edit it or discard it.

#### Outdated provider CLIs
<!-- gb area=providers screen=settings/providers pr=1875 -->

When a model needs a newer CLI than the one installed, Goodboy shows both versions and an Update button, in Providers and in the chat.

### Improved

#### One tree for sessions, runs and agents
<!-- gb area=sessions image=work-tree pr=1875 -->

The overview, a workflow run, an agent's subagents and the workflow builder draw work the same way: numbered steps with provider, model, effort, time and cost in the same columns. Click the colored line to open the workflow, or a row to open that agent, question or artifact.

A step waiting on your answer, a failed step and a queued one look different at a glance. The next action for a stuck step sits above the tabs, and agents that finished show as done on their own.

#### A workflow builder that previews the run
<!-- gb area=workflows screen=workflows image=workflow-builder pr=1875 -->

The builder shows the plan as a tree before the run starts. In custom and preset plans you change each step's provider, model, effort, role and instructions in place. Autorun is a toggle, and each run gets a generated title.

#### Notifications you can scan
<!-- gb area=inbox screen=notifications image=notifications pr=1875 -->

Notifications show as one compact row each, with filters and counts. The list opens on this workspace, and `j`, `k` and `e` move through it.

#### Cleaner screens at any window size
<!-- gb area=app pr=1875 -->

Errors and warnings use one notice with a colored edge and an icon. The top bar keeps its right side in place on small windows, row titles stay readable as the window narrows, and shortcuts are grouped by task.

### Fixed

- Queued nested steps no longer show above later steps in the overview. <!-- gb area=sessions pr=1875 -->
- A hint sent with Read shows as read, and the input clears after sending. <!-- gb area=agents pr=1875 -->
- Long issue descriptions no longer cut the session goal mid-sentence. <!-- gb area=sessions pr=1875 -->
- Workflow rows show a title instead of the raw goal. <!-- gb area=workflows pr=1875 -->
- Questions from an agent inside a workflow show on the workflow too. <!-- gb area=workflows pr=1875 -->
- The collapsed sidebar avatar and the footer chip line up, and the logo follows the light and dark theme. <!-- gb area=app pr=1875 -->
- You can close a workflow from its header or from its row in the activity feed. <!-- gb area=workflows pr=1875 -->

## Goodboy v0.4.3

The board and your sessions answer every click again, and the board keeps its shape on wide screens.

### [#1874] Clicks reach the board and sessions again

In 0.4.2 the board and an open session could ignore clicks and hover while the top bar and footer still worked. Both respond normally again.

### [#1874] A board that holds its shape on any screen

Columns grow up to a comfortable width and the board stays centred, so a wide or zoomed-out window no longer stretches it. Cards keep one height, and their menu appears when you hover them.

## Goodboy v0.4.2

A faster, steadier Goodboy that looks the same in light and dark mode.

### [#1871] Performance and polish across the app

The app does less work at startup and on the busiest screens, and code and data it no longer used are gone. Colors, toasts, settings and the board now follow one consistent style in both themes.

### Fixes

- A round of fixes across sessions, workflows, mounts, updates and notifications [#1871]
- A goal made only of spaces now counts as no goal [#1871]
- Agents know that opening a pull request or merge request needs an explicit mount [#1870]

## Goodboy v0.4.1

Autorun can no longer send an agent the same instructions over and over.

### [#1860] Autorun caps the turns it sends an agent on its own

A cluster that came after a skipped cluster was handed its instructions again after every reply, even once it had finished, and each round was a full paid turn. It now moves on to the next cluster, or closes the step when it was the last one.

Autorun also sends an agent at most four turns an hour without you. Past that it stops the agent and tells you, and anything you write to that agent resets the count.

## Goodboy v0.4.0

Goodboy is now source-available under FSL-1.1-MIT. Still free, every feature included.

### [#1858] A new license, FSL-1.1-MIT

Goodboy ships under [FSL-1.1-MIT](https://github.com/akhayam99/goodboy/blob/main/LICENSE.md). Nothing changes in how the app works: every feature is still included, with no account and no new bill.

## Goodboy v0.3.15

The orchestrator starts on every provider, reads your hints when you say so, and the context bar shows what the model is really holding.

### [#1850] The Codex orchestrator starts outside a git repository

A dynamic run pinned to Codex exited with code 1 before the model ran whenever the session had no git worktree. It starts now, and when a planner call does fail, the error carries the last line the CLI printed instead of a bare exit code.

### [#1853] Hints: queue them or have them read now

Every hint you write lives in the orchestrator's context for the rest of the run, and each decision sees them all, marked new or with the step they were first read at. You pick one thing: Queue, read at the next decision, or Read now, which restarts the decision in flight, or stops the running step and decides again. The list keeps every hint with when it was read, and a queued one can be removed.

### [#1854] The workflow card reads top down

The orchestrator comes first, with autorun and Stop at the top right and one call to action for the state the run is in. Agents and their subagents follow, then what is done and what is missing side by side, then a two-line goal. Hints open under their own button. Role models are gone from the card: a preference for a provider or a model on a step is a hint now.

### [#1852] Task models have an Auto

Every task model row starts on Auto, which shows the model Goodboy picks and why, and Back to auto undoes an override. Auto passes a real effort to the CLI, so a low default in your own CLI config no longer leaks into Goodboy's tasks. Branch naming is gone from the list: no code ever read it.

### [#1856] Context means context

Codex reported the whole turn, so a short task read 2.8M of a 1M window. The bar now reads the last request from the session Codex keeps on disk. Gemini takes the last step of a multi-request turn, and Cursor shows a context only when the turn was a single request, rather than a sum.

### Fixes

- A budget fallback strikes the planned model as soon as the turn starts on the other one, not when it ends [#1851]
- An invalid model pinned on a run falls back to the task model instead of failing the decision [#1850]
- Cursor's cache writes count in usage [#1856]

## Goodboy v0.3.14

The model picker groups by family and splits every model into a version and a variant, and the closed picker says the whole selection.

### [#1846] One family, one chip

Gemini, Kimi, Grok, GLM, DeepSeek and Nemotron used to sit as flat rows next to families that already collapsed into a ladder. They are grouped now, under every provider, so Cursor goes from nineteen chips to eleven.

### [#1846] Version is the number, variant is the size

Gemini 3.8 Flash, GPT 5.6 Sol, Kimi K2.7 Code and DeepSeek V4 Pro used to fill the version row with one chip per size, and the number itself was never something you could pick. The version row lists the numbers and a Variant row lists the sizes. The Variant row shows whenever the chosen version has one, even with a single member, so GPT 6 still says Astra.

### [#1846] The closed picker says the whole selection

The trigger reads `Composer · 2.5 · Fast` or `GPT · 5.6 · Sol · High`, and the tooltip says the same thing with the provider in front. Composer Fast and plain Composer used to read identically.

No saved selection changes meaning: the model keys are the same, only what the picker shows moved.

### [#1845] Reports read as documents, and their PDF holds up

Report agents get a layout kit: a summary lead, metrics tiles, fact rows, a timeline, callouts and inline status pills, all drawn the same in the app and in the PDF. What you ask for still wins over the default shape. The PDF, printed by WebKit, no longer clips list numbers, strands a section rule at the bottom of a page or prints the logo as a black square.

### Fixes

- Picking a model without an effort setting, like Composer, after one that had it no longer leaves `high` saved in the selection [#1846]
- The line of CLI arguments at the bottom of the picker is gone [#1846]
- An unclosed callout in a report ends at the first blank line instead of swallowing the rest of the document [#1845]
- Task boxes `[ ]`, `[x]` and `[~]` render as boxes in reports [#1845]

## Goodboy v0.3.13

The model catalogs caught up with what the CLIs actually serve: Claude Opus 5.5, eleven more Cursor families, three more Kimi models, and an OpenRouter list that no longer offers models nobody can run.

### [#1837] Claude Opus 5.5 is selectable

Opus 5.5 sits in the Anthropic catalog one step above Opus 5. It is not the default, and Opus 5 still is, because Opus 5.5 needs Claude CLI 2.1.280 or newer and an older CLI gets turned down by the API. Pick it on an older CLI and Goodboy tells you to update instead of handing you the raw refusal, and the turn goes to Opus 5 rather than stopping.

Its price is an estimate carried over from Opus 5, not a published rate, so every cost it reports reads as approximate.

### [#1839] OpenRouter goes from 8 models to 37

Three entries had been withdrawn upstream, so anything that picked Gemini 3.1 Pro, DeepSeek V4 or Grok 4 through OpenRouter failed the moment it ran. All three point at a model that exists again, and 29 more arrive beside them across Anthropic, OpenAI, Google, DeepSeek, Moonshot, Z.ai and xAI, each at the price OpenRouter publishes for it. The list is grouped by family, so the picker shows version ladders instead of 37 flat rows.

### [#1840] Eleven more Cursor families

The Cursor CLI lists families the catalog never carried: Opus 5.5 and Opus 4.8, Fable 5.1 and Fable 5, Grok 4.7, four Gemini Flash lines, Gemini 3.1 Pro and Kimi K2.7 Code. Twenty eight combinations in all, each with its own rate, and the ones Cursor keeps behind Max Mode are marked as such.

Two automatic picks move with them: the planner on Cursor goes to Fable 5.1, which Cursor did not offer before, and the mid tier goes to Gemini 3.1 Pro.

### [#1841] Three more Kimi models

Moonshot serves Kimi K2.7 Code, its high speed twin and Kimi K2.6 alongside K3. All four are in the catalog and each reports its own cost.

### Fixes

- A model saved against one of the three withdrawn OpenRouter ids used to fall back to the provider default. It resolves to the replacement model now [#1839]
- A model both a direct provider and OpenRouter ship, Kimi K3 and Grok among them, stays with the direct provider instead of going to the aggregator [#1839]
- A turn refused because the installed CLI is too old for the model now says which version it wants, and retries on the closest model in the same family instead of failing outright [#1837]
- Every Cursor combination the picker can offer carries a price, so none of them is billed at the most expensive rate Goodboy knows [#1840]

## Goodboy v0.3.12

A question an agent is answering for you stops asking, the transcript drops the tinted blocks, and splitting one pull request across two mounts works from one call.

### [#1826] A question waits while its delegate answers

Handing a question to an agent left the card exactly as it was: radios, a free text row and a slot in the stepper, with one dim dashed line as the only sign somebody was on it. The question still counted as yours, and the agent was reachable only once it had finished.

A question with a live delegate now shows a single row saying an agent is answering it, and nothing to fill in. It leaves the queue, so the stepper walks only what is still yours and a cluster whose questions are all delegated stops asking for a send. The row opens the agent, from the transcript, the Questions lens and the brief alike, and next to it answer it yourself takes the question back.

The trail no longer repeats the question text twice at the end of the breadcrumb.

### [#1827] The kind of a card reads from its rail, not its fill

A column of transcript cards read as a stack of tinted blocks, and an expanded answer sat on a yellow field. Colour now lives in the left rail and the icon, where a question card already kept it, and the surface behind stays the app background. The answer you picked keeps its fill, because it is the one thing on a question card that should carry colour, and your own message keeps its bubble.

### Fixes

- Putting the second half of a split on its own branch and its own worktree was refused outright when that branch did not exist yet. It is cut from the base instead [#1830]
- A branch held by another worktree said so without saying which one, including when the holder was one of your own mounts. The refusal names the path now [#1830]

## Goodboy v0.3.11

A question the agent cannot settle on its own now holds the work until you answer it, every answer in a batch travels on one send, and a question you cannot answer can go to an agent that answers in your place.

### [#1816, #1820, #1821, #1822] Answer the questions before the document is written

A plan or a report used to arrive with its open questions attached and their answers already assumed inside it, so you spent the next minutes answering questions whose answers had shipped. An agent can now mark a question as blocking: the document is not produced until you answer, and a blocking question cannot be dismissed. Questions that merely pick between defensible defaults still ride along with the work, answered by the agent with the assumption recorded.

Answers are staged. Continue walks a cluster without touching anything, Send is the only moment something leaves, and until then you can go back and change your mind. An agent gets its turn when nothing it asked is still open, so answering one of two questions no longer wakes it up holding half of what it needed. An agent parked on you says needs you, and its questions open where you answer them.

The card is redesigned around two colours instead of four: the answer you picked is the only one that carries any, and a recommended answer no longer reads as a warning. A radio or a checkbox now says up front whether one answer is expected or several.

### [#1824] Let an agent answer a question in your place

The hand over sits last among the answers, after the free text row. Pick it and the options fold away into a panel with room for a hint and the model to run it on, and nothing spawns until Send, so you can still change who answers what.

The answer counts as yours: the asking agent unblocks on it, while the card keeps saying a machine wrote it. The delegate shows up as a child agent everywhere children already do, down to the breadcrumb. It can put a question to you, and it cannot hand that question on again.

### [#1813, #1818] Step handoffs arrive whole

A workflow step reading the previous step's output kept getting text cut mid sentence, and agents said so in their own output. Above two thousand characters, seven handoffs in ten were degraded. Cursor output decodes now, a good summary is no longer thrown away over a long opening line, scouts and standalone runs are summarized where before they were excerpted, and when there is genuinely no summary to be had the next agent gets a far longer excerpt that says what it is.

A summarizer model your account cannot reach now moves to another provider instead of dying on every step, and one notification names the model, the one that took over and where to change it.

### [#1819, #1823] Reports and wireframes are built from the newest evidence

Every agent's final message was cut to the same short length while most of the pack's budget went unspent, so a report was written from a dozen mutilated messages and pointed that out in its own text. The newest message is served whole first now, older ones hold a small reserve, and whatever is left over is shared out. Where a cut is still needed it lands on a paragraph, a line or a sentence.

### [#1817] The artifact PDF is typeset, not printed

An exported report or wireframe comes out as an A4 document: one type scale throughout, horizontal rules in place of table grids, callouts tinted by tone, prose held at a reading measure while tables and code run the full width. The dead Load image card no longer reaches the paper.

### Fixes

- A question asked by an agent you then delete goes with it, instead of staying open with nobody left to answer it [#1820]
- Answers an agent has already received are not sent to it again on a later round [#1821]

## Goodboy v0.3.10

Resolving a pull request comment is one surface with four moves, the reply you write is the one the reviewer reads, and a branch that has landed stops claiming it still carries work.

### [#1811] Four verbs on a comment, and the reply you edit is the one that ships

The reply the agent proposed was editable and the edit went nowhere: approval stored a hash of your text and published the agent's original, while a refusal rejected any reply that differed from it. The reply you choose is now saved with the decision, so rewriting it works in both directions.

A comment offers four moves instead of a fixed row of buttons. Fix it sends an agent back in with your instructions, or with none, which tells it to read the comment again. Discuss posts a reply and leaves the comment open, which there was no way to do before: the only path that posted a reply also passed judgement. Close settles it as will not fix. Resolve pushes, posts the reply and resolves the thread for that one comment, confirmed in its own footer, with no batch to assemble first. The batch is still there in the dock for when you want it.

Publishing one comment still pushes the branch, because git pushes branches and not comments. The reply and the thread resolution are scoped to the comment you acted on.

The surface itself is two columns now: the conversation at a reading measure, and commit, changes, checks, run and related comments as a quiet rail beside it.

### [#1809] The resolve surface opens over the whole pane

Opening a comment squeezed a fixed column beside the queue, under a pull request header that stayed put, and the panel's own toolbar was wider than the column it sat in, so its menu fell off the edge of the pane. A comment now covers the whole Review pane, header and publish dock included, and the controls wrap instead of leaving.

Every state offers one primary action derived from where the comment actually is, rather than the same approve and revise pair with everything else behind a kebab. Later is gone: it cleared the approval and hid the comment with no date, no reminder and no way back other than finding it again. Moving to another comment does that job. Comments already deferred keep their Resume.

View agent carries the comment with it. The agent surface says which comment sent you there and takes you back to it with the queue as you left it, and the comment shows the run's phase, its last reply and its cost without leaving.

### [#1810] A merged branch stops counting its own diff

A branch measured its changes against the point it forked from, so it kept showing the same additions and deletions after it had been merged, with nothing left to land. Once the base carries the work, by merge, squash or rebase, the branch reads clean and only what you start on it afterwards counts.

The session overview reads top down: what the session is for, what has been decided, then where it runs. Projects and their branch mounts sit closer together, and the rule under the title is gone.

## Goodboy v0.3.9

A workflow takes one more step even after it has finished, a custom workflow gets its name before it starts, and autorun reaches the agents that never belonged to a workflow.

### [#1807] Add a step to a workflow already running

A workflow ran exactly the steps it had when you attached it, and editing the template afterwards never reached a run in flight. You can now append a step to a live run, and to one that has already finished, which was the case that came up most: the workflow is done and you want one more agent on it.

A run started from a preset takes its own copy of the template before the new step lands, so the other runs on that preset and every future attach stay as they were, and the copy keeps the preset's name instead of renaming the workflow under you mid-run.

The request is turned down in three cases: the run was discarded, its template is gone, or the workflow is choosing its own next step at that moment.

### [#1805] Name a custom workflow before it starts

A custom workflow took whatever name the planner or the preset it started from happened to carry, and only the orchestrated mode let you type one. The builder now has a Workflow name field for both, showing the computed default until you type over it, and the name you picked survives closing the builder half way. An empty name blocks the start, as it already did.

Renaming a preset you picked in the builder counts as a change now: the run goes out under the new name as a workflow of its own, and the shared preset keeps the name every other run knows it by. Renaming the preset itself, from its own page, warns you while you edit that the new name shows on every run and every future attach.

### [#1804] Autorun covers the agents outside a workflow

Autorun was on and every agent outside a workflow still waited for you to continue it by hand, every child of a fan-out included. The session's own autorun is a real switch now, with a toggle in the Agents pane, covering the agents that run outside a workflow. An agent that already stopped stays stopped: the switch decides what happens next, not what already happened. A workflow attached to a session with autorun on starts with autorun on.

### Fixes

- A turn that hit a usage limit and moved to another provider landed on the weakest model of its class there instead of a peer of the one it lost. It now lands on a peer, and your provider order still decides which provider takes the turn [#1806].
- A fallback could hand implementation work to a model that only thinks the problem through [#1806].

## Goodboy v0.3.8

Every part of a session is one click from every other part, a report or a wireframe opens from the message that announced it, and the resolve queue reads as one inbox instead of four tabs that disagreed with each other.

### [#1798] Reach any part of a session from the trail

The crumb at the top of a session opens a menu of everywhere that session goes: Work, Output, Context and Tools, with the keyboard chord for each destination on its own row. Review and Questions carry a number when something there is waiting on you.

Until now every lens had a chord and a palette entry and nothing you could see, so the artifacts page and the resolve queue were reachable only by bouncing off a row in the overview.

Opening the command palette with nothing typed shows the lenses again. The empty list used to be cut at thirty entries in insertion order, so workspaces, sessions and agents filled it and no destination ever appeared.

### [#1799] Open an artifact from the message that announced it

A report or a wireframe was the one object with a page of its own that the conversation which produced it could not reach. The block in the transcript is a chip now, and it opens the artifacts page on that document. A block whose artifact is not in the session says so instead of doing nothing.

The overview header carries Questions, Review and Artifacts counts, each reading the same source as the page it sends you to.

### [#1800] The resolve queue is one inbox

Approving a comment used to drop it out of the Needs review tab while the publish bar went on counting it, so the set you were about to publish was visible nowhere. Approved comments stay in the queue with their own badge, and the tab and the bar count the same rows.

Arrows walk the list, Enter drops into the comment, Escape comes back, and deciding one moves to the next with the keyboard still in your hands. One fix can answer several comments: the panel names which ones before you approve, and marks the ones already parked or refused.

Badges say what a comment is, buttons say what pressing them does. Answer agent became Question for you, Review again became Comment changed, and publishing says it pushes the fix and resolves the threads.

The publish bar appears only on the queue now. It used to sit under PR details, PR activity and Checks, so a publication could be driven while looking at something else.

### [#1801] One scripts page, two collections

The scripts page nested a second list inside the first: pick a project, then pick a package, then see one package at a time. It is one page and one rail now, holding the two collections it names: the scripts you saved, and the ones read from a project manifest.

Every row carries one verb, with Copy, Edit and Delete behind a menu. A package you collapse answers the first press, a search reaches into every package instead of only the open one, and the row tells you how the last run actually ended.

### [#1802] Filters that show all of themselves

The artifact filter strip in the narrow rail wraps onto a second line instead of hiding its last tab, and the activity filter panel opens under its own button with a scrollbar that says when there is more below.

### Fixes

- The session destination menu was cut by its own height, so the whole Context group was unreachable with no scrollbar to say so [#1798].
- Escape closed the destination menu and also threw the session out of the agent overlay behind it [#1798].
- Picking the destination you were already standing in left the open plan or artifact in place, so the row appeared to do nothing [#1798].
- A plan revision opened the older document, and a block announcing one stayed inert [#1799].
- Deciding a comment from the keyboard left the focus nowhere, so the next arrow, Enter or Escape did nothing until you reached for the mouse [#1800].
- Approving a comment moved the panel on even when you had opened another one while the approval ran [#1800].
- Arrow keys on a parked or completed comment jumped to the top of the queue and opened whatever was there [#1800].
- Escape inside a reply moved the focus away with the draft still in the field [#1800].
- A comment with no fix offered to approve one [#1800].
- The first press on the first package's collapse did nothing [#1801].
- A package you had collapsed stayed collapsed during a search, hiding its matches [#1801].
- Searching hid the package a script was running in, and the only button that could stop it [#1801].
- Escape did not dismiss a script row's menu [#1801].
- The copy confirmation followed Copy into a menu that closes on the click, so nothing said the command had been copied [#1801].
- A stopped script showed an empty panel instead of saying it had been stopped [#1801].
- The activity filter panel opened upward over the session title although the room was below it [#1802].
- The finished register centred its toggle in a column that starts at the left [#1802].

## Goodboy v0.3.7

A wireframe stops being one agent guessing at a repository it never opened, the artifact gets back a third of the screen it was spending on chrome, and Save PDF prints the whole report instead of its first page.

### [#1795] Wireframes and reports are flows now, not one agent with a pack

Asking for a wireframe or a report used to hand one agent a packet of evidence and hope. Now it starts a run: scouts fan out in parallel across the repositories you picked, each claim they bring back is checked against the files on disk, and only then does the producing agent write the document.

You choose which repositories the run reads, in the creation pane, before you press the button. That ends the failure that started this work: the app decided alone which repository to walk, so a session with two of them attached and none selected walked nothing, and one with the wrong one selected walked the wrong repository in silence. A change report had the same defect, and now describes every repository its diff touched instead of the first one it found.

Reports get scouts of their own. A change summary sends one scout per repository the diff touched, to read what those functions did before, whether a test covers them and whether a doc went stale, because the diff itself carries hunks and never meaning. A session summary sends none and says so: its subject is the session, and the session is already recorded.

The producing agent may now ask you up to two questions, and produces the artifact in the same turn anyway, using its own recommended answer and naming the assumption in the document. Answering refines what you already have instead of making you wait for it.

A run survives a reload. Its phase, its roster and its deadline live on the artifact's provenance row, so a container whose scouts have all reported rejoins and produces instead of being marked failed.

### [#1796] The artifact gets its screen back

The Artifacts surface spent a third of the window on chrome before the first line of what you opened: 253px on a report and 248px on a wireframe, measured. It is now 61px and 123px, and the wireframe canvas grew by exactly the 125px it stopped paying, which is why a desktop screen would not fit on one page.

Three bands became one. Metadata and provenance moved behind the details disclosure, the report's Preview, Edit and Regenerate became actions in the band rather than a band of their own, and the export status slot stopped reserving 160px to show nothing.

Opening an artifact no longer destroys the list: a rail carries it alongside, when the pane is wide enough to hold both without squeezing the document.

The agents behind an artifact are visible while it is being made and afterwards: which ones were spawned, which repository and branch each one read, and the one line reason it was chosen.

The creation pane's choices became inline chips, so two binary choices cost 170px instead of 288 and nothing sits below the fold.

### [#1794] Save PDF prints the whole report

Save PDF had never printed more than one page. The document was cut wherever the first screenful ended and the footer read 1 / 1, so a seven page report shipped as a fragment. The application's own rule that keeps the window from scrolling was winning over the print stylesheet's reset, because both were unlayered with identical selectors and the application's came later in the bundle.

The page is A4 and says so. Without an explicit size the paper was whatever the print dialog defaulted to, and on US Letter the same document paginated differently.

The printed page is also a page now: 13pt body in a 165mm column instead of a 150mm ribbon adrift in 30mm margins, 75 to 83 characters a line instead of 85 to 90, tables that repeat their header when they cross a page and never break through a row, code blocks and paragraphs that break with orphans and widows instead of being declared unbreakable, and callouts and chips that declare themselves with a border and ink so they survive a print with background graphics switched off.

The window that opens after Save PDF scrolls, and Escape closes it.

### Fixes

- An answered question produced a second artifact instead of a new revision of the one you were improving [#1795]
- A finished run stayed in its producing phase forever, so the next session switch marked it failed [#1795]
- A repository repointed under the same name and branch went unnoticed by the creation pane, which kept reading the old worktree [#1795]
- Repositories resolved in the session's order rather than the order you chose them, so the theme could come from the one you picked second [#1795]
- A repository whose diff named no file still spent a scout turn on a report with nothing to read [#1795]
- A report pack could carry wireframe wording, telling a report agent that a wireframe was being drawn [#1795]
- Body text was clipped rather than wrapped in a narrow pane, in the shared studio layout that Workflows and Inbox also use [#1796]
- Every callout leaked a stray bracket into its text, on screen and on paper [#1794]

## Goodboy v0.3.6

A wireframe stops being drawn by one agent reading nothing. Two scouts read the
repository first, and what they could not prove does not become a screen.

### [#1792] A wireframe is scouted before it is drawn

Creating a wireframe starts two agents that read the mounted repository in
parallel and hand their reports to the agent that draws. One reads the routes,
panes and screens nearest what the goal names, which files they are, what each
already shows and whether a near neighbour of the feature already exists. The
other reads the types, store slices, queries and API shapes behind those
screens, down to the field names a screen can honestly render.

There is no scout for the design system. The app already walks the repository
for the tailwind config, the custom properties, the component variants and the
layout examples, deterministically and for free, so paying a model to read them
again would be the clearest waste on the list.

In a repository with more than one package each scout would otherwise pick its
own idea of the product, and the wireframe would land one package's screens on
another's data with nothing showing the seam. The app picks the root first,
from the workspace list scored against the goal and the brief, and pins it into
both briefs. The root is named in the creation pane before anything is spent.

### [#1792] What a scout could not prove does not become a screen

Every claim a scout makes has to end in a path. Those paths are checked before
the wireframe is written, by listing the directories they sit in, so a dozen
citations cost a handful of listings and no model call at all. A report carries
what it proved, `verified 7 of 12 cited paths`, and the rule the wireframe
agent is given is that a claim whose only support is a missing path is hearsay:
never a screen, never a theme value, at most a note. A report that proves less
than half of what it cites is demoted to notes. If both are demoted, the pack
says scouting produced nothing usable and the wireframe is written from the
evidence it would have had before.

This catches a scout that invents a file. It does not catch a scout that cites
a real file and describes it falsely, and it is not sold as if it did: the
wireframe agent is told to open a cited file before drawing a screen from it.

### [#1792] The fidelity is decided by the app

A wireframe used to be labelled with the fidelity you asked for while the
document underneath declared its own. High now survives only if you asked for
high and a design file was actually found. Otherwise the artifact is captured
as plain, with a line saying it was downgraded because no design source
survived. Whether the walk found anything is recorded when the pack is built
rather than guessed from the presence of prose about it.

### [#1792] Bounds

A scout cannot split itself, and that is enforced where the split happens
rather than requested in its brief. Each one gets a single turn. Six minutes
after they start, whatever has not finished is cancelled rather than
relabelled, and the wireframe is written with an honest line about what is
missing. Stop reaches a scout that has not started yet. Nothing is scouted when
no repository is mounted, when routing comes back blocked, or when the session
is over budget: each of those takes the single agent path, and the pane says so
before you spend anything.

### [#1791] High fidelity reads the files your repository actually has

The design profile was collected from six guessed paths shaped like this
application's own layout. A repository that keeps its code anywhere else
matched nothing, so high fidelity produced an empty profile, and the pack then
told the model in as many words that nothing was collected and to use the
generic theme. The model obeyed. High fidelity had never read a file.

It walks the repository now: the tailwind config wherever it lives, stylesheets
ranked by name and depth, components under any `components`, `ui`,
`design-system` or `ds` subtree, and the layout and page entry points. Bounded
by depth and by a directory budget, skipping the usual build output.

The pane also tells the three states apart, before you spend anything: no
repository is mounted, a repository was walked and nothing was found, or a
profile was read.

### [#1791] The header spent seven bands before the document

Title and actions, a meta line, a section switch, provenance, screen tabs,
canvas controls and a theme note, each on its own row. Two bands now: identity
with the section switch and the exports as icons, then one toolbar with the
view switch, the screen tabs scrolling rather than wrapping, the canvas
controls and the variant action. Kind, scope, revision, date and the agent that
wrote it moved behind a disclosure. The design sources are chips on one row
instead of full paths on two.

### [#1791] Fit fits

Fit measured the width and ignored the height, so a desktop screen fitted
across the pane and ran off the bottom at any zoom. It is the smaller of the
two ratios now, measured against the real box the canvas sits in and against
the height the frame actually draws.

### [#1791] Save PDF produces the sheet it always described

The print window came out unstyled: no page padding, the letterhead fields in a
bare column, the contents list without its numbering. The cause was not the
stylesheet. The application injects a nonce into every inline style tag it
embeds and appends that nonce to the style policy, and a nonce in the policy
makes `unsafe-inline` ignored, so the style element the print view created at
runtime was blocked while the bundled stylesheet loaded normally. It looked
correct in development because the development page never gets that policy.

The rules ship in the stylesheet now, unchanged, and the landscape sheet is a
named page so it can still be scoped. The regression test reads the stylesheet
from disk and asserts computed styles on rendered nodes.

### [#1791] Screens attached to a brief

The creation pane takes files alongside the brief, written into the session's
worktree, shown as chips with a thumbnail. Their paths go to the model as their
own part of the pack, listed in Included context like everything else. They do
not pass through the routing table that decides which roles read images, since
that table lists neither reports nor wireframes and would have dropped every
one of them without a word.

An attachment lives for the session: discarding the draft deletes the files,
and a restart clears both the paths and the files rather than leaving a chip
pointing at something that is gone.

### Fixes

- A scout that had not started yet ignored Stop, and the deadline that gave up
  on it only relabelled it while its request carried on [#1792]
- A session over budget could still start scouts, because the gate read the
  providers and not the session [#1792]
- A repository declaring its packages on one line lost its pinned root [#1792]
- The artifact mock scenes could not open an artifact, so the surface could not
  be looked at without installing a build [#1791]
- The attachments field named a control that does not exist [#1791]

## Goodboy v0.3.5

A wireframe stops being something only you can see. Every screen on one sheet,
and that sheet prints.

### [#1788] Every screen of a wireframe on one sheet

The studio has a Screen and Contact sheet pair at the head of its controls. The
sheet lays out every screen in document order, each in a device frame sized
from its own viewport, numbered, titled and carrying its notes.

The sheet is live. It shares where you are with the single screen view, so
following a hotspot keeps you on the sheet, moves the current screen ring to
the screen you landed on and scrolls it into view. Every frame label carries an
Open control that takes you to that screen on its own.

### [#1788] A wireframe is not assumed to be mobile

Every wireframe used to come back as phone screens. The creation pane asks for
a target now, mobile, desktop or both, and takes both unless you say otherwise.
The target goes to the model with the rest of the pack, and a desktop only
document prints landscape, on wider plates.

There is no tablet target. The schema still carries a tablet viewport per
screen, and a document whose screens include one is reported as having no
single target rather than being relabelled as desktop.

### [#1788] A wireframe prints

Printing a wireframe used to be refused outright, with copy that said the print
sheet only lays out markdown. It comes out as the contact sheet now, under the
same letterhead and meta fields a report prints with, so the two artifacts
arrive as one family and a frame never splits across a page. A wireframe whose
document cannot be read still refuses, and says what is wrong with it rather
than repeating the old notice.

On paper the sheet is inert, and a desktop or tablet frame falls to the height
of its own content, because nothing scrolls on a sheet of paper and an unfilled
window reads as a rendering error. A phone keeps its full height, since the
silhouette is what makes the page read as phones. A mixed document fills 77 and
76 per cent of its two pages and a desktop only one 71 and 82, where page one
used to be 15. Plates are sized so two mobile rows fit A4 at 20mm margins: a
different paper size or margin can push that to one row per page, and a desktop
screen prints small enough that its body text is a suggestion rather than
reading matter.

### [#1784] An exported PDF that reads like a document

The report sheet has a letterhead with the brand mark, a properties block, a
contents block built from the document's own headings, a heading ladder sized
for paper and a dated meta line. The boot message that used to print across the
middle of page one is gone, along with the duplicated title and the stylesheet
that came with it.

Code blocks are coloured, by the same colouring the app uses on screen, for ts,
json, bash, sql, rust and diff. Any other language prints plain, as it did
before. There are no page numbers and no running footer, because the print
window has nowhere to put them.

### [#1784] A wireframe flow you can follow

Screens were packed four to a row and every connection dived below the row and
climbed back, with labels landing on each other and boxes painted over them.
The flow ranks the screens instead, keeps the primary path straight, and gives
each connection a role: spine, branch, skip, back or self. Colour is never the
only cue, so the dash, the side it routes on and the arrowhead all stay and
nothing is lost in greyscale. No label sits on a line and no line crosses a
screen.

### [#1786] A wireframe survives a value we do not recognise

One unknown spacing value used to reject a whole wireframe. You had paid for it
and waited for it, and all that was left was the raw JSON in the transcript.

Presentation values Goodboy does not recognise now move to the nearest one it
does, and an unknown property is dropped rather than fatal. A document that
needed either says so in a collapsed line above the screen tabs, grouped by
field, so the adjustment worth knowing is near the top.

What still stops a document is what would make it unrenderable or a lie: an
unknown kind of node, ids and transition targets that do not line up,
duplicates, the size limits, the version, and the text patterns that keep
markup, scripts and outside addresses out of the application. The list of
design files a theme claims to have read stays fatal too.

### [#1785] A workflow report or wireframe step gets the evidence

A report or wireframe step scheduled by a workflow used to receive the goal and
its prompt and nothing else, so it could only invent its content. It now gets
the same evidence pack the pane builds when you start one by hand, scoped to
the workflow run, and what it was built from is recorded the same way on both
paths.

A workflow step cannot say which report type or which wireframe fidelity it
wants yet, so it takes session summary and low fidelity, low being the one that
does not read design files out of a mounted repository.

### [#1785] An artifact in the pack is excerpted by what it is

A wireframe used to reach the model as the first 400 characters of its source,
which is an opening brace and part of the theme. It contributes its screen
titles and its transitions now, and a report its headings. A document that
cannot be read falls back to the old slice, and the inventory row you read in
the creation pane before generating says which of the three it did.

### [#1787] An empty session offers all four actions

A session with nothing run yet showed Create agent and Add workflow, while the
Artifacts lens told you in prose that Create report and Create wireframe
existed. All four are on screen now. Create report is there and disabled, with
its reason on it: nothing has run yet, so there is nothing to work from. Create
wireframe stays live, because a wireframe from a goal and a brief is a
legitimate thing to ask for, and the brief is written in the pane it opens.

### [#1789] The goal you wrote is the goal the agent gets

A report or a wireframe was built from the session title, a clamped line, while
the goal you actually wrote sat in the session and never left it. Whatever you
wrote goes out as its own part of the pack now, listed in Included context and
counted in the clip notes like everything else. Use the session goal in the
creation pane inserts what you wrote, not the title.

### Fixes

- The block an artifact agent hands back used to arrive in the transcript as
  raw marker text with escaped newlines. It is recognised and rendered [#1784]
- The artifact header had four ways of writing a button and shifted sideways
  every time an export changed state. Two buttons, and the status has a slot of
  its own [#1784]
- The outline rail scrolled away as soon as you clicked an entry in it. It
  stays [#1784]
- The activity filter listed sixteen near identical rows. A parent's children
  are chips on one wrapping row, in a wider panel [#1784]
- A mobile screen never fitted the wireframe canvas and the bottom of it sat
  behind a nested scrollbar. The cap that did that is gone [#1788]
- Printing anything longer than a page produced one page and dropped the rest.
  It paginates [#1788]

## Goodboy v0.3.4

An artifact is something you author, not an agent you hire. A report or a
wireframe now starts from a setup pane that shows what will be sent before
anything runs.

### [#1781] Create report and Create wireframe open a setup pane

Both used to start an agent from a popover that asked you nothing. They open a
pane now: you say what you want, pick the type or the fidelity, choose whether
it is based on the whole session or one workflow run, and see exactly what will
be sent, before anything starts. Opening the pane costs nothing and starts
nothing. A draft survives navigating away and survives a restart.

Your brief goes to the model alongside the evidence, never in place of it,
redacted like the rest and clipped at 2000 characters with the clip declared.

### [#1781] Included context lists what goes out

The disclosure under the brief is generated from the evidence pack itself, so
it cannot drift from what is sent. It says what was collected, what was missing
and what was cut short.

It also corrects three things the old copy implied. Based on a run does not
restrict the evidence to that run: session events, checks and the local change
stay session wide for a report, and session plans stay session wide for a
wireframe. The change report never sees file contents, only paths, counts and
commit subjects. Checks means script runs from this session, never CI.

### [#1781] One collection of plans, reports and wireframes

The artifact lens used to be a rail of plans with reports hanging off it. It is
one filtered list now, with plans, reports and wireframes side by side. A
generation that produced nothing is visible and says so, with a stop control
while it runs and try again once it has failed, rather than vanishing.

### [#1781] Read the artifact and talk to its agent in one place

Artifact and Conversation tabs: the artifact on one, the transcript and composer
of the agent that produced it on the other, so there is one message history and
one draft. Attaching the artifact to the conversation is explicit and includes
your edits, because the agent does not remember them. A follow up produces
another output, not a new version of the one you are reading.

### [#1781] Goodboy records what an artifact was built from

Each generation keeps your brief, a sanitized inventory of the evidence that was
actually sent, what was omitted, and the source run kept apart from the run that
executed it. An artifact made before this release has no record and says so.

### [#1781] Report and wireframe leave the manual agent picker

The two roles sat next to implementer as if you were staffing a team. They are
gone from the picker; workflow steps still route to both.

### [#1783] Reports and wireframes land in Activity

The session feed only ever showed plans, so a report or a wireframe left no
trace of itself: the agent row was there, the thing it produced was not. Both
sit on the timeline now, beside the plans, nested under the workflow run that
produced them when there was one, and a row opens the artifact itself.

The filter followed. Plans, reports and wireframes are three sub rows under one
Artifacts category, so a feed crowded with wireframes can drop them and keep the
plans. A stored choice to hide plans carries over to the new category.

### Fixes

- Create report and Create wireframe could stay greyed out for the life of a
  session after a restart, a finished report on screen included. They enable
  again whenever nothing is running [#1781]

## Goodboy v0.3.3

An agent can hand back a wireframe now: screens you click through, drawn in the
app rather than described to you.

### [#1779] A wireframe an agent returns and Goodboy draws

A wireframe agent hands back a document, not markup: a list of screens, each a
tree of nodes, plus the transitions between them. Goodboy draws it natively.

The document is JSON against a closed schema, which is what keeps an agent from
putting scripts, arbitrary markup or an outside address into the application.
A document that breaks a rule is shown with what is wrong with it rather than
half drawn.

### [#1779] A studio you click through

The studio opens on the first screen, with a tab per screen and the hotspots
live, so you move through the flow by clicking it, with back and forward across
the screens you visited. The canvas fits the pane on open and on every screen
change, and a zoom you set by hand stays until you fit again.

Under it sits the flow: every screen and every transition between them, routed
so the labels can be read. Copy the document, or save it as JSON. There is no
PDF for a wireframe, because printing the document would print its source.

### [#1779] Plain, or styled from the project

A wireframe comes plain, or styled from the design files of a mounted project:
the colours, the type and the radii found there, with the files it read named
on the artifact. When it finds nothing to go on it says so and uses the generic
theme, rather than implying it matched an application it never saw.

Converting one into the other creates a separate variant and leaves the
original alone, which is what it always did, so it says so now.

### [#1779] Where a wireframe starts

The same two places a report starts: after a session has run, and on a finished
workflow. The wireframe role is selectable now, the last of this run to open
up.

### Fixes

- Credentials are now removed from the evidence a wireframe sends to the model
  provider, values read out of files in your own repository included. They used
  to go out as written [#1779]

## Goodboy v0.3.2

An agent can hand back something that is not a plan: a report Goodboy stores,
renders and keeps.

### [#1777] A report an agent writes and you keep

A report agent reads an evidence pack Goodboy builds rather than the repository
itself: the session, its agents, the local diff, the branch commits and the
checks that ran, each part bounded. It writes a session summary, what happened
in this session and what came out of it, or a local change report, what the
working tree and the branch hold right now.

Both are named for what they read, and neither reads a pull request. The type
that used to be named for one was built from the local diff all along, so it
now says so, and a report saved under the old name still opens.

### [#1777] A studio that reads it back

The report opens with an outline that follows the document, a body you can
edit, and the sources it was built from as chips that open the plan or the
agent behind them. Every artifact in the session sits in a rail beside it.

Copy it, save it as markdown, or send it to the print sheet for a PDF.
Regenerate replays the evidence the agent was given, and once that evidence is
no longer in memory, after a restart, the button is off and says why rather
than building a different report out of whatever is around now.

### [#1777] Where a report starts

A report is offered after a session has run and on a finished workflow, with no
prompt in the middle of one. The report role is selectable now that there is
somewhere to read what it produces.

### Fixes

- The evidence pack sent to the model provider now removes a labelled
  credential in full, and the free text around it, titles and commit subjects
  included. Some of both used to go out as written [#1777]

## Goodboy v0.3.1

A plan that comes back unreadable can be repaired instead of vanishing, and
every plan you have moves to a new store on first launch.

### [#1775] An unreadable plan can be repaired

When an agent ended a turn with something that looked like a plan and Goodboy
could not read it, the output was dropped. The transcript carried on as if the
agent had written nothing, and the only clue was the plan you were waiting for
never appearing.

You now see that the output came back unreadable, with the offer to repair it
in the same place. What you can ask an agent for is unchanged: a plan is still
the only thing it hands back that Goodboy stores and re-opens.

### [#1775] Plans move to a new store on first launch

Plans used to be kept apart from everything else an agent hands back. First
launch on 0.3.1 moves every plan you have into a general store: the title, the
body, the status, the dates, the agent that wrote it and the workflow run it
belongs to all come across.

The move runs once, behind the snapshot Goodboy saves before a migration that
rewrites data. If it would leave a single record pointing at something that no
longer exists, it stops and your database stays as it was. Every migration
after this one is held to that check.

### Fixes

- Replaying a turn that produced a plan no longer stores a second copy of it
  [#1775]

## Goodboy v0.3.0

A role means the same thing wherever you pick it, and a workflow step can be a
documentation step.

### [#1773] One meaning per role

The same role name could behave differently depending on where you chose it. A
`writer` step in a workflow and a `writer` agent picked by hand were not always
the same agent, and a role name Goodboy did not recognise ran anyway, as
something you never asked for.

Every role now resolves the same way from a workflow step, a role picker and a
plan. `writer` is the docs role, `debugger` is the investigator, `generic` is a
custom agent, and a name that matches nothing falls back to a custom agent
instead of running as a role of its own choosing.

`docs` is a role in its own right, so a workflow step can be a documentation
step rather than a coder asked to write prose.

### Fixes

- A review agent no longer runs the test suite itself. It reads the change and
  leaves running the tests to the agent whose job that is [#1773]
- A test agent no longer edits production code to make a failing test pass. It
  writes the tests and runs them, and a failure stays a failure [#1773]
- The role you pick for the first turn is the role that runs. Goodboy no longer
  reads the same sentence and starts a different one [#1773]

## Goodboy v0.2.34

Agents read across the whole workspace without asking, deleting one keeps the
work it produced, and a plan says who ran it.

### [#1769] An agent reads every project in the workspace

An agent asked about code in a project it did not start in would hesitate,
announce the question was out of its scope, answer it correctly anyway, and then
apologise for the source it used. The permission was there; how it was worded
depended on which projects happened to be checked out at that moment, and the
roles that exist only to read were the ones told least clearly.

Reading every project listed in the workspace is now stated once, the same way,
for every kind of agent and whatever is checked out. The directory an agent
starts in decides where it runs, not which projects it may look at. Writing is
unchanged: it still lands only in the session directory or a project that has
been materialized.

### [#1771] Deleting an agent keeps the plans and the history it produced

Deleting an agent deleted the plans it had written, and every record of those
plans having been run. Deleting an agent that had run a plan was quieter and
worse: the plan went on naming an older agent as the last one to execute it,
with nothing to show a run was missing.

An agent's transcript and tool output are still destroyed on delete, and the
agent still disappears from every list. What it produced stays: its plans, the
record of which plans ran, its review comments and the questions it raised.
Deletion cannot be undone.

### [#1770] A plan names the agent that ran it

A plan named the agent that wrote it and reduced the one that ran it to a count,
`ran once`, with the name a click away. The name now reads at rest wherever a
plan is summarised, with the number of further runs beside it, and the full
history stays behind the click.

### Fixes

- Workflow steps no longer report a routing change when the step ran on exactly
  the model it planned. Steps that really did move show the planned model struck
  through, with the model that ran in its place named on hover [#1768]
- A plan run more than once names the same agent as its most recent run wherever
  that run appears [#1770]

## Goodboy v0.2.33

Cursor offers its whole model line-up, and the action that moves a workflow on
sits where you are reading.

### [#1765] The Cursor picker carries every model Cursor runs

The Cursor picker listed eight models. It now lists every model the Cursor CLI
accepts: Kimi K3, GLM 5.2, Grok 4.6, Gemini 3.8 Flash, Muse Spark 1.3, Sonnet 5,
and the Terra and Luna variants of GPT-5.6. Each arrives with the effort levels
Cursor publishes for it, so the effort chips match what the model can actually
do, and with the rate Cursor charges, so a turn is counted against that model's
price rather than an approximation of it.

Automatic routing uses them too. A cheap role on Cursor runs on GPT-5.6 Luna and
a budget fallback lands on GPT-5.6 Terra, both cheaper per token than what they
replaced. Both are Max Mode models, so on a legacy request-based Cursor plan
automatic routing can now reach Max Mode; on a usage-based plan nothing about
billing changes.

Two models carry names Moonshot and OpenCode also use. Picking Kimi K3 or Muse
Spark from those providers still runs them there, not through Cursor.

### [#1766] Workflow actions sit where the conversation ends

Check completion and Skip blocked step were at the top of the session, a screen
away from the message that made them worth pressing. They now sit between the
last message and the composer.

They appear only in the chat of the agent working the current step, including
the agents clustered under it, since Skip rewrites the run and offering it over
an unrelated conversation is worse than leaving it at the top. When there is
nothing to advance the row is absent rather than empty, so the composer does not
move under you.

### Fixes

- Every turn on Gemini failed to start. Gemini turns run again, and the effort
  you pick reaches the model instead of being dropped on the way. [#1764]

## Goodboy v0.2.32

Agents mount the project they are about to write in, and leave the ones they
only read alone.

### Fixes

- A workflow step mounted every project its goal or plan happened to name, so
  read-only dependencies filled the session's automatic slots and the project
  the agent had to write in waited for your approval. A mount now follows the
  agent's own request to write, and the agent picks the work back up inside
  that mount instead of losing the turn. [#1762]
- A project named only in the goal text no longer counts as approved. The
  session's own project and anything an issue links mount freely, two more
  mount automatically, and the rest still ask you. [#1762]

## Goodboy v0.2.31

The sidebar survives grouping by pull request, and Sentry turns up where you
link an issue.

### Fixes

- Picking a session while the sidebar was grouped by pull request, or not
  grouped at all, took the whole app down with it. Both groupings hold now.
  [#1758]
- The `Link an issue` picker left Sentry out even with Sentry connected. Sentry
  is on the list, and the empty state names the trackers actually on offer
  instead of a fixed four. [#1759]

## Goodboy v0.2.30

A turn starts where the session already is, and on Claude it reaches the other
repositories the session has open.

### [#1756] Turns start without asking which folder

A session holding more than one repository used to refuse every turn until you
picked the folder it would write in. A turn now starts in one of them and says
which, and choosing a different one is something you do when you want it rather
than a step you owe before any work begins.

On Claude a turn can now also work in the session's other repositories, which
until now only Codex could do. The control that used to ask for a write
destination says what it actually sets: the folder where commands and git run.
A project mounted as a plain folder rather than a repository stays outside that
reach.

## Goodboy v0.2.29

A workflow that works across more than one repository keeps running instead of
stopping to ask which one it writes in.

### [#1754] Workflow steps pick their own repository

A session that mounts two repositories used to stop every step it started, with
the turn refused until you chose which mount to write in. Steps now pick one on
their own: the mount you chose if you chose one, otherwise the first the session
took. The pick lasts for that turn only and never replaces a choice you made.

The workflow now says which mount its steps are writing in, and the same control
lets you pin a different one for every turn after it. A retry that waits out a
provider limit comes back to the mount it started on rather than wherever the
session points by then.

## Goodboy v0.2.28

Every step of a workflow now runs on a model picked for that step, shown on the
node and yours to override.

### [#1752] The orchestrator chooses the model for each step

A step used to fall back on the role defaults however the plan was written.
Each one now gets its own provider and model, taken from the models you have
connected that are neither cooling down nor blocked, and your configured
defaults are what happens when nobody chose.

The choice sits on the node with a short reason for it. Open it and you get the
models within reach, the efforts each supports and the published price, and you
can pin a step to one model or hand it back. A pin you set wins over anything
the plan asked for. When a step fans out, each child resolves its own model from
its own work instead of inheriting the parent's.

If the model a step was running on goes away, Goodboy replaces it with one in
the same price tier, which matches what it costs rather than what it can do. No
model in the catalog carries a hand-graded score for ability, so every one of
them is a full candidate. The step menu and the per-child choice both ship on,
and `VITE_WORKFLOW_MODEL_METADATA=false` and
`VITE_WORKFLOW_CHILD_MODEL_SELECTION=false` turn them off one at a time.

### Fixes

- The Custom tab in the workflow builder can be written by hand, without running
  the planner first. [#1752]
- Re-planning threw away hand-written steps before it knew the new plan had
  worked. It keeps them until it does. [#1752]
- A refusal could name a model that never ran. It names the one it turned down.
  [#1752]
- A model pinned for a run was dropped without a word when its provider went
  cold. The run now says so and stops. [#1752]
- Preset workflows and new sessions started on models that were out of reach.
  They check first. [#1752]
- A fan-out child could lose the model pinned for the run. [#1752]
- A plan carrying a single unfamiliar field was discarded whole, and in silence.
  [#1752]
- A model still inside budget was swapped out as soon as a spend warning
  appeared. [#1752]

## Goodboy v0.2.27

A project can hold several worktrees in one session and every command, fix and
push lands in the one you chose. Review comments lead to the same place from
everywhere, and archiving is something you can take back.

### [#1745, #1747, #1749, #1750] Several worktrees on one project, each doing its own work

A session could always mount a second worktree on the same project. What it
could not do is keep track of which one you meant. The destination, the branch
switch, the sync, the rebase, the queued fix and the push all fell back to
whichever worktree happened to be selected, so work aimed at one could run in
another.

Each worktree is now a destination you pick by name. Every row control acts on
its own row: switching a branch, pushing, rebasing and opening a terminal stay
where you pressed them and leave the session destination alone. A fix runs in
the worktree it was queued against even if you move the destination while it
waits, and a publication pushes from the worktree its preview was built on, or
asks for a new preview if that worktree has moved.

When a session holds more than one and you have not chosen, it says so and
waits. It does not pick for you, and a turn will not start until you do. With
exactly one, that one is the destination.

Existing sessions keep their selection. Fixes and previews saved before this
release are matched to a worktree only when there is exactly one possible
answer; the rest stay readable and ask to be run again.

### [#1735] Worktree rows say what they know

A worktree nobody had read looked identical to one with nothing in it: both
said "No changes". Unknown now says unknown, and carries the reason. A merge,
rebase, cherry-pick or bisect left half done is named on the row it belongs to,
and the main checkout no longer wears the same mark as a worktree.

### [#1736] One route from a review comment to the work

Opening a comment could land on the wrong pull request, or on the right one in
the wrong project, and a comment that could not be found was forgotten without
a word. Every entry point now carries the pull request and the project it came
from, retrying keeps them, and a comment that is gone says so with a way to try
again. A thread GitHub has already resolved no longer reappears as open work.

### [#1741] Archive without a prompt, delete with the facts

Archiving is reversible, so it happens on the first press and offers an undo,
from every place that offers it. Deleting states what stays: the branch and its
commits remain in the repository, and a worktree still holding uncommitted work
is kept and listed in Settings. Closing a pull request or marking it ready
confirms first, and the merge confirmation names the branches and says the
branch is not deleted.

Reclaiming the disk space of archived worktrees lives in Settings, Storage,
where it says what it removes.

The session timeline now records the durable changes: archive and restore, a
change of destination, a dismissed question, the outcome of a publication.

### [#1744] A merge says why it cannot happen

The merge control used to let you press it and find out afterwards. It now
says merged, closed, still a draft, already queued with GitHub, or in conflict
with the base branch, and names the branch. A failing check or a requested
review does not block it, because GitHub decides what its protection rules
require; both are stated in the confirmation instead. While GitHub is still
working out whether the branch merges, that is what it says.

Two windows can no longer start the same merge, close or ready at once, and
neither can a window and the companion app.

### [#1743] Clean is not the same as merged

Removing a worktree checked for uncommitted files and unpushed commits and then
described a clean one in a way that read like the work had landed. It now
checks whether the branch is merged into the base that project actually uses,
and says which base. When it cannot tell, it says so and keeps the files: the
remove button is not offered on an answer nobody has.

### [#1746] The model you picked is the model that runs

Composer's Fast toggle drew itself off after you reopened the routing picker,
while the turn still ran Fast at six times the base rate, and "using default"
appeared next to an override. Thinking had the same problem on Sonnet and Opus,
where it also moved the effort. The variant you choose now survives to the
command line, through retries, resets and workflow steps, and the picker shows
the one that will run.

### [#1742] Codex routes to models that exist

Automatic work on Codex asked for a model a ChatGPT account cannot use, so
summaries, task models and workflow steps failed outright. Sol, Terra and Luna
are now separate entries priced apart, which gives Codex a working cheap tier
and a working mid tier, and the rate-limit step-down something to step down to.

Gemini gains 3.8 Flash and 3.7 Flash and moves its defaults there; 3.5 Flash is
retired and a stored selection lands on its replacement. Cursor's accepted
models are back in step with the CLI. Where a published rate does not exist,
spend is marked approximate rather than counted as measured.

### Smaller fixes

- Detaching the worktree you were writing into leaves the session with a
  correct destination, or none, instead of one that no longer exists. [#1747]
- A failed removal keeps the path, the cause and a way to try again instead of
  disappearing until the next sweep. [#1749]
- An agent spawned on a specific worktree runs its first turn there. [#1749]
- Deleting an agent releases every worktree it was holding, not just one.
  [#1750]
- A summary runs in the worktree its turn wrote to. [#1750]
- Past spend keeps its prices when a model is retired. [#1742]

## Goodboy v0.2.26

The resolve queue splits the outcomes it used to lump together, pull request
state reads the same on every surface, and detaching a project takes it out of
the session.

### [#1732] Five resolve outcomes instead of one bucket

"Needs review" covered three different situations, and a run that crashed sat
under the same label as one you stopped on purpose. There are five outcomes
now: fix ready, reply ready, nothing to change, run failed, run stopped. Each
carries its next step in words and its own icon, so none of them rests on
color. A fix that exists only on your machine is labelled that way, and an
approved change that has not gone out reads `Approved, not published`, so
neither can be mistaken for closed on the provider.

The queue counts what is in it, queued, working, question, failed and
published, and hides the buckets that are empty. A `retryable` filter narrows
it to the three states a retry can actually move.

`Publish` now commits to one of three things before you press it: send the fix
out, close the threads without one, or post replies. Closing without a fix is
the only one that asks you to confirm, restating the counts and the pull
request number.

### [#1733] One reading of pull request state everywhere

Merged, closed and approved each had their own color per provider: a merged
GitLab or Linear item wore a plain notice tone, an abandoned pull request wore
the merged one, and the board and the sidebar disagreed over which pull
requests counted as approved. All of it now comes from one grammar.

Approval and error no longer share a dot either. Plan and agent status show a
written label and a reason instead of a bare keyword, and every status dot
carries both, so nothing rests on color alone.

### [#1737] Detaching a project removes it from the session

Detaching a project left it in the Projects list with a `Mount` button beside
it, detaching it a second time did nothing at all, and the row menu of the one
it left behind opened an empty popover. Detach now takes the project out of
the session, which is what the word says; `Unmount branch` still covers the
narrower case.

A mount an agent or a terminal is still holding is refused instead of deleted,
and while a blocker stands the confirmation offers no button to press past it.
A row left over from before can leave on its own through `Remove from session`.
A directory still on disk is handed to the orphan sweep, so it turns up in
workspace settings instead of disappearing quietly.

### Fixes

- The command palette offered a skills filter the workspace has turned off,
  and typing it led nowhere; three surfaces that still advertised skills are
  now gated. (#1733)
- The composer's placeholder named a slash command it did not accept. (#1733)
- The palette listed four of seventeen lens destinations, leaving thirteen
  bound to shortcuts nobody was told about; all seventeen are listed with
  their shortcut, and the context chip and the permission picker teach theirs
  in place. The routing picker still does not show its own. (#1733)
- `Fix all` promised more than it did, since it started one shared run on the
  default resolver routing; it is now `Start resolve run`. (#1732)

## Goodboy v0.2.25

The chat shows where a session is about to write, model lists match what
actually resolves on the CLI, and permissions, budgets, pull request actions
and mount state stop showing you things that aren't true.

### [#1730] The chat shows where the session is about to write

Every agent in a session shares one destination, one project, one worktree,
one branch, and nothing on screen said so: changing a project row moved where
all of them wrote next, with no visible sign it had happened.

The destination is a control now. Opening it lists every project and
worktree with its branch and path, and nothing changes until you pick one and
confirm it for the whole session's next turns. While a
turn is running, the header keeps showing the destination that turn started
with, and names a newly picked one beside it only when the two differ. With
nothing mounted, it names the session's scratch folder instead of guessing at
a project.

### [#1726] Gemini and OpenCode model lists match what's actually live

Gemini adds `gemini-3.6-flash`, verified against the CLI Goodboy actually
spawns, with its own cost and routing weight.

OpenCode's free tier moved: `minimax-m2.5-free`, `nemotron-3-super-free` and
`ring-2.6-1t-free` no longer resolve and are gone from the picker. The six
free models that still resolve are updated with their real context windows,
and a session still pointed at a retired model now falls back to a working
one instead of being left on a dead selection.

### Fixes

- A detached project whose worktree stayed on disk, because it was dirty or
  held open by a terminal or agent, could come back attached after a reload;
  it now stays detached. (#1727)
- Restoring an archived task could leave it looking empty, with no branch and
  no agents, and say nothing about it; it now tells you when part of the
  restore didn't load. (#1727)
- The delete-session icon button drew a colored border at rest instead of
  staying borderless until you touched it. (#1728)
- Opening a session in your editor could fail with no toast and no
  explanation; it now tells you when it fails. (#1728)
- A session rename that failed to save kept showing the new title until the
  next restart, then reverted with no warning; it now reverts right away
  instead of lying in between. (#1728)
- The composer offered a skills slash command even when the skills feature
  was turned off; it now stays hidden until skills is on. (#1728)
- The permission picker could show a session as Bypass, its most permissive
  mode, when the session was actually declining every action that needed
  approval. (#1729)
- Editing a budget rule deleted and recreated it, leaving a moment with no
  rule in force and losing its history; editing now updates the rule in
  place. (#1729)
- A failed merge, close, reopen or mark-ready on a pull request showed
  nothing but a button that stopped spinning; it now tells you why it
  failed. (#1729)
- Clicking create agent twice in a row could spawn two agents from one
  submission; the control now blocks the repeat. (#1729)
- The empty projects state named where to add a project instead of taking
  you there; it now opens workspace settings straight to the projects
  section. (#1729)
- The command palette listed a Recents group that never held anything; it is
  gone. (#1729)

## Goodboy v0.2.24

### One rebase row, and it rebases the branch you picked

A session with several mounts of one project produced one rebase suggestion per mount, stacked one under
the other, every one of them titled the same and carrying the same key. The activity feed could show
thirteen copies of "Rebase internal-tools on main" and nothing distinguished them but a distance.

Worse, the button lied. Whichever row you clicked, the rebase started on the first mount that happened to
be behind, and the event it recorded carried that mount's distance, so the suggestion that went quiet
afterwards was not the one you had acted on.

There is one row now. With a single branch behind it rebases directly; with several it opens a popover
listing project, branch and distance, and each entry rebases its own mount. Mounts recorded before this
release, which carry no mount identity, still get their row and still rebase.

### A merged branch is history

A mount whose pull request is merged or closed kept behaving like live work: it showed how far behind its
branch was, offered to rebase it, and was polled for git distance in the background. Rebasing a branch
whose pull request is already merged is noise.

Completed mounts are quiet now. No distance, no rebase, no polling. The branch, the diff, the request link
and the detach controls all stay, because finished work still needs to be read and cleaned up.

### Remove the worktree of a completed mount

Finished mounts kept their directory on disk, and the only way to reclaim one was the project-wide detach,
which removes every mount of that project and would have taken the unfinished siblings of the same stack
with it.

A completed row now carries `Remove worktree`, scoped to that one mount. The branch and its commits stay
in the repository, the row stays in the session, and the `Mount` control that appears on a detached row is
what brings the checkout back.

Goodboy does not do this by itself when a pull request merges. The merge is a fact about the remote; the
deletion would be a fact about your disk.

### The removal warning now counts what it is about to delete

The assessment behind the destructive confirmation counted tracked and untracked files and ignored
everything git ignores. That is right for build output and wrong for a local env file, a development
database or ignored scratch work: the confirmation could report nothing at risk while erasing all three.

It now also counts ignored paths that are not obviously reproducible, skipping eleven build directories by
top level segment, and names up to five of them in the confirmation.

### Smaller

- Create agent is the primary action of a session's activity header and Add workflow its secondary
  companion. Both used to read as flat grey text.
- Rebasing one branch of a stack no longer silences the rebase suggestions of its siblings.

## Goodboy v0.2.23

The workspace name stops moving: it stays at the top bar's left on the board,
inside a session and under a studio, and the Goodboy mark takes the centre.
Agents can now mount a project without asking for every one of them, the
projects block finally carries a labelled way to mount, detaching cleans the
filesystem behind it with real friction when there is something to lose, and a
branch mount found on the wrong branch is no longer a dead end.

### [#1717] The workspace name stays where you left it

Identity used to move: it sat in the top bar on the board and slid into the
sidebar header once you opened a session, so the anchor you navigate by changed
place depending on where you were. It is now mounted once at the top bar's
left, everywhere, and the sidebar header reads Sessions. The Goodboy mark moves
to the centre of the window, on a grid whose right column is floored at its
laid out width, so a long workspace name and a busy signal strip can never
overlap the mark: at the smallest window the mark slides a little off centre
instead. The collapsed rail loses its second workspace switcher, which had been
listening for the same shortcut as the first.

### [#1718] An agent can mount a project without asking every time

An agent that needed a project the goal did not name had to stop and ask, even
on the first or second one, and the message it printed told the agent what to
do and told you nothing. A session holding no more than one project now gains
one unnamed project on its own; approval is still required past two unnamed
projects, and past two mounts inside a single request. The deferral says which
of the two limits it hit, and it is no longer rendered as a red error card: a
decision the system made on purpose used to reach you in the colour reserved
for failures. When the deferral belongs to a turn in the conversation you are
reading, its suggestion appears there with one action, rather than only in the
activity timeline.

### [#1715] Mount a project from the projects block

The projects block had a way to mount, but it was an unlabelled icon, which is
why an issue was filed saying there was none. It is a labelled Mount project
control now, present whether or not anything is mounted, and the empty block is
one quiet row with a sentence instead of a blank section. The picker
distinguishes a workspace with no projects from one where everything is already
mounted. Rows are tighter within a project and further apart between projects,
so the grouping reads.

### [#1716] Detaching cleans up, and says what it will cost

Detaching removed a clean worktree and kept a dirty one, and nothing anywhere
checked for commits that existed only locally. It now measures the mount before
asking: uncommitted files, unpushed commits, whether the branch has an upstream.
A clean published worktree is removed after a short confirmation. Anything else
asks first, naming the branch, the path and the exact counts, and saying plainly
that the branch and its commits stay in the repository while uncommitted file
content does not. Detach and keep files remains one click away. When a project
holds several mounts, the confirmation assesses all of them and speaks for all
of them, rather than reading one and deleting several.

### [#1719, #1720] A branch mount on the wrong branch is no longer a dead end

A mount recorded on one branch and found on another offered three controls, and
every one of them failed with a raw git error, because git will not check out
one branch in two worktrees at once. The note now checks whether the branch it
found is already held elsewhere, turns off the control that cannot work and
says why in its own words, and always leaves one control that resolves the
note. Checking again no longer clears the note when the check could not read
the mount. The root cause is fixed too: an observation from one worktree was
being recorded against a different mount of the same project.

### [#1709] Project mounts survive collisions, crashes and detach

Adopting a branch already checked out elsewhere failed at the git layer, mount
recovery had no caller and could wedge a session permanently on a synchronous
throw, a writer lease was released before the removal it was guarding, and
detaching a project marked every one of its mounts removed while deleting only
the first directory. All four are closed, with the lease now keyed the way the
registry actually stores it rather than by a canonicalised path that never
matched on a symlink.

### [#1710, #1711] The board and the session detail show work, not chrome

The board's cards carry the work and the filters moved out of the way, and the
session detail gets one row grammar: one visible action per row plus the
chevron, terminal state behind a count, and completed mounts hanging off the
project header instead of taking rows of their own. Show completed and hide
completed replace a toggle that never said which way it went.

### [#1712, #1713] Refuse a review comment, and decide from a board

A reviewer comment could be accepted or deferred, never refused, so the only
way to say no was to leave it open forever. It can now be refused with a reply
that is posted while the thread stays open. Resolve itself becomes a board: the
queue reads top to bottom with a fixed status column, shared runs are grouped
once instead of duplicating their proposal, the commit that carries the fix is
shown, and the entry point that used to sit between the workflow and agent
controls labelled with a configuration summary is gone. Review is the only way
in.

## Goodboy v0.2.22

Review comments are now a queue you work through, and nothing you skipped
leaves with what you accepted. Mounting a branch works again too: v0.2.21
shipped the multi mount feature with a defect that made every new mount fail
on the spot, and made an agent that asked for one loop through turn after
turn.

### [#1699, #1702, #1701, #1704, #1705] Work through review comments in one queue

Every comment waiting on you sits in one list, oldest first, each row leading
with the reviewer's own words and the agent's proposal underneath.

Skipping a comment used to be a lie. An agent working through several comments
commits as it goes, and one commit can touch two comments' files, so accepting
one fix and skipping the next sent the skipped change out anyway. Nothing
leaves without your approval now. A publication refuses any commit no
acceptance covers, a deferred item never counts as resolved, and an acceptance
made against work that has since moved is invalidated rather than honored.

Before you accept you see what you are accepting. Every comment the proposal
answers is quoted with its file and its line, and a change of up to 40 lines
renders each hunk whole, with old and new line numbers. Green means two runs
really happened, one on your current code and one on the proposal, and when
only one of them did the block says which. The agent's own account of its work
is labelled a claim, not a result. A short change with green checks can be
accepted from the row itself, and `Accept all` shows up only when every listed
item qualifies, never preselected.

Publishing is three lines in the dock that expand in place: the commits going
out, the replies being posted, the notes marked done, one button. A reply is
recorded before it is attempted, and when the answer that comes back cannot be
read, Goodboy hands the thread back to you rather than risk posting it twice.
One deliberate change of behavior: publishing no longer closes threads on
GitHub. Resolution is kept on your machine and the thread stays open for the
reviewer to close.

### [#1706] Fork a mount without hijacking the one you forked from

Creating a mount failed with `FOREIGN KEY constraint failed`, and an agent
that asked for one woke up in the directory it had just left, found its
branch still missing, and asked again, about ten times over.

Both came from the same line. The operation journal recorded a mount id when
the operation began, before the mount row existed. From the interface that
meant pointing at a row that was not there yet, which the database refused.
From an agent it meant something quieter and worse: the identifier already
in the journal was the mount being forked from, so the fork adopted it,
landed on the source directory, found it already there and handed the source
mount straight back. The turn that followed opened in the same place, on the
same branch, with the same work still to do.

The journal now records a mount only once it exists, and carries the mount it
intends to create separately, so an interrupted fork still finds its way back
to the right directory. A fork replays only when the request truly matches,
down to the branch it asked for. A fork that comes back holding the mount it
started from, or a branch nobody asked for, is refused rather than acted on.
And a chain of continuation turns now stops after three, refuses to reopen the
mount it is already in, and says why in the turn instead of going quiet.

The tests that would have caught this exist now. The store slice runs against
a real database with its constraints on, rather than a stand-in that accepted
anything, because the fault lived exactly in the seam neither half covered.

## Goodboy v0.2.21

A session can hold several branches of the same project at once. Split a
piece of work into three pull requests and each one gets its own row in
the overview, its own worktree, its own branch and its own pull request,
mounted and unmounted whenever you want. Checking out a branch by hand no
longer erases what the session knew about the request it belonged to.

### [#1700] Several branches and pull requests per project

Until now a session could mount a project once, on one branch, with one
pull request. That held right up to the moment a piece of work turned out
too big and you wanted to ship it in parts. Then the only way through was
to drive git by hand inside the single worktree, and every checkout
silently rewrote what the session believed it was working on and threw
away the pull request it had already found.

Now a project can own as many mounts as the work needs. Each mount is a
row under its project in the overview, carrying its own branch, its own
request state and its own actions, and each one mounts and unmounts on
its own without touching its siblings. Two branches of the same
repository show two different pull requests, and a merge on one no longer
stops the other from being followed.

Goodboy does not do the splitting. Your agent already does that well from
a plain description of what you want, so it keeps doing it, and Goodboy
keeps the books instead. The one thing an agent cannot leave implicit is
intent: cutting a new branch can mean this mount moves to it, or it can
mean a second line of work starts while the first stays alive with its
request. Nothing in the repository tells those apart, so the agent now
says which it meant, through commands that fork, switch, attach, unmount
and inspect a mount by name. A session with several mounts that does not
name one gets a refusal listing the candidates, instead of a silent guess
at the first.

Pull requests that belong to one split can be declared as a series with a
position, so a part carries `Part of` its ticket and its place in the run
rather than a closing reference that would shut the ticket too early.

Deleting a session is now thorough on disk and gentle in the database.
The worktree goes, with the same refusals that protect a running agent, a
bound terminal or a busy branch, and the folder is kept rather than lost
when removal is not safe. What the session knew stays: its mounts, the
requests they carried and the work you spent on them still show up in
Impact. A worktree abandoned by a deleted session can finally be found
and cleaned up, where before its row kept the path claimed forever.

## Goodboy v0.2.20

Review is one surface. The conversation list stays on screen from Fix
through Publish, a pull request no longer has five destinations, and
everything you send back to GitHub goes out through a single publisher
that shows you the exact replies and commits before it posts anything.
The old pending resolutions storage is gone with the layer that kept
it alive.

### [#1694] One publisher for review conversations

Replying to review comments used to be spread across several paths
that each pushed and posted on their own terms, so a failed push could
still leave threads closed against code that never reached the remote.
There is one publisher now. It freezes a preview of the exact reply
bodies and the exact commits that are about to go out, verifies every
commit it claims to be sending is really an ancestor of your branch
head, pushes first, and confirms the remote head actually moved to the
pushed commit before a single reply is posted. If a required push
fails, nothing is closed and nothing is sent. A publication survives a
restart with its per thread receipts, so retrying reconciles what is
uncertain against the pull request first and never posts the same
reply twice. Two sessions working on the same pull request take turns
rather than racing.

### [#1695] Review keeps the conversation list on screen

Review was a set of sub-tabs you left behind the moment you acted:
threads in one place, resolvers in another, pending resolutions in a
strip, decisions behind per thread menus. It is now one surface. The
conversation list stays put from Fix through Publish, with a detail
pane beside it and a publication dock at the foot that shows what is
being sent and reports when the work is done. Conversations are
grouped and ordered by what they need from you, and the status behind
each one is decoded in a single place instead of being reinvented by
every badge. The combined fix attempt is finally what its name says:
threads are grouped by file and split when a group gets too large for
one agent to hold, so you get one agent per file rather than one per
comment. A combined agent that stops to ask you a question no longer
drags its siblings down with it, and answering resumes only the
threads that were still waiting.

### [#1696] One destination for a pull request

A pull request used to live in as many places as you had ways to open
it, including a separate GitHub overlay that duplicated half of
Review. Details, activity, checks, writing a review and creating a
pull request are now modes of the Review surface, and every entry
point lands there. Local notes moved into PR activity, where you would
look for them. Drafting a pull request for a session that has none
happens inline. Repositories on GitLab, Bitbucket and unrecognized
remotes still open on their own code host.

### [#1697] The pending resolutions layer is removed

The compatibility layer that kept the old resolver code compiling
alongside the new one is gone, along with the `pending_resolutions`
table it stored into. Impact metrics now count from the durable
conversation records directly, and the upgrade path is pinned by a
test that runs the full migration chain from an older database and
checks that every existing row comes through intact.

## Goodboy v0.2.19

Workflow Studio can import a custom workflow from another workspace,
tasks left on auto now resolve against the workspace default provider
instead of the provider the session was created under, the overview
timeline draws its rail as a spine with depth elbows, and handing pull
request creation to an agent moves you to the overview while every
other create entry stays closed.

### [#1688] Import a workflow from another workspace

Workflows live per workspace, so the only way to reuse one was to
rebuild it by hand. The workflows rail now has an inline import
section: pick a project from another workspace, pick one of that
workspace's custom workflows, import. The copy lands in the current
workspace with fresh ids and every step field preserved, including
role, prompt, expected output, provider, model, effort and verbosity,
and is selected once the list refreshes. Library presets are left out
of the source list, since they already exist everywhere.

### [#1689] Auto tasks follow the workspace default provider

A task left on auto used to resolve against the provider the session
was captured under, so a workspace configured on Codex kept summarizing
an older Anthropic session on Haiku, while Providers Studio previewed
something else. One resolver now serves every runtime caller and reads
the workspace default first, with the session provider only as a
fallback: session and workflow summaries, handoff, orchestrator, goal
reprocessing, naming, PR and MR drafts, rebase and the planner picker.
Workflow Studio generation goes through the `plan_generation` task
rather than the first connected provider on a hardcoded cheap model,
configured effort reaches the agent it was set for, and an exact model
id such as `gpt-5.6-terra` no longer collapses to the first variant of
its family.

### [#1690] The timeline rail is a spine with depth elbows

The overview timeline drew its rail with departing and merging bezier
curves that were hard to follow once runs nested. It now uses the same
grammar as the workflows step graph: one neutral spine running through
NOW, day rules and every row, one column per depth, and a single elbow
where a parent branches into a child. An open run keeps a dashed line
up to NOW, a closed one stops at its top marker, and a column is only
given up when two groups actually overlap in time.

### [#1691] Creating a PR follows the drafting agent

Handing pull request creation to an agent used to leave the panel
parked in a pending-looking state with nothing to watch, and every
other create entry stayed live, so a second agent could open a
duplicate PR on the same branch. The spawn now moves you to the session
overview with the agent started toast, and the project mount row, the
PR lens empty state, the action bar and the create panel itself all
stay closed while that agent is pending or running.

## Goodboy v0.2.18

Settings gains a Tools scope for connecting Linear, Jira, GitLab,
Bitbucket, Sentry, Slack and GitHub, resolve turns now take a lease on
the session worktree so only one runs at a time, consecutive project
mounts and detaches group into one timeline row, the provider pool
override survives a reload, and the Goodboy signature on outbound
comments renders in italics.

### [#1685] Tools connect from a settings scope

The unified inbox in 0.2.16 removed the studios that used to hold each
integration's connect form, so from 0.2.16 to 0.2.17 a workspace could
not connect Linear, Jira, GitLab, Bitbucket, Sentry, Slack or a GitHub
key from inside the app. Settings now has a Tools scope next to
Providers and models: a list of tools with their connection status, and
a detail pane that holds the setup form or the connected identity with
a disconnect control. The footer, onboarding, the convert flow and the
inbox summary now send an unconnected tool there and a connected one to
the inbox.

### [#1682] Resolve turns take a lease on the worktree

Resolver turns used to queue inside the app window; a turn now asks the
backend for a lease on the session worktree first, so only one writer
runs at a time and waiting turns run in order. A turn whose window
closed before it started used to wedge the worktree; its lease is now
reclaimed after two minutes instead. A resolve attempt left marked
running is closed once its process actually exits.

### [#1687] A dirty worktree block survives a reload

Reloading the app used to clear the block that keeps resolve turns off
a worktree with uncommitted changes, so a turn could start on a dirty
tree. The block now holds until the tree is clean, and a database
error while checking the resolver agent is reported as an error rather
than as a missing agent.

### [#1681] Consecutive mounts and detaches group into one row

Mounting or detaching several projects back to back used to add one row
per project to the timeline. Consecutive mount and detach events now
fold into a single row listing what was mounted and what was detached,
so a busy stretch reads as one entry instead of a wall of
near-identical ones.

### [#1680] The provider pool override round-trips

The workspace provider pool setting was written under one key and read
back under another, so a pool chosen when a workspace was created got
overwritten by the next unrelated settings save and never came back
after a reload. The two sides now agree on the same key, and the pool
persists the way every other workspace override already does.

### [#1679] The Goodboy signature is now in italics

The Goodboy signature on outbound comments shipped as plain text. It
now renders in italics using the syntax each destination understands:
markdown emphasis for GitHub, GitLab, Bitbucket, Jira and Linear, and
Slack's own mrkdwn emphasis for Slack.

## Goodboy v0.2.17

Images an agent writes into the worktree now render in place, every
comment Goodboy posts carries a signature you can turn off, summarizers
switch providers instead of stalling on a usage limit, and GPT-6 Astra
joins the codex model catalog.

### [#1676] Images an agent writes now render in place

An image an agent writes into the worktree used to show up as a bare
file path. It now renders, both in a message written as markdown and
in the tool call that produced it, so you see the picture instead of
reading its location.

### [#1675] Every comment Goodboy posts now says so

Every comment Goodboy posts to GitHub, GitLab, Bitbucket, Jira, Linear
or Slack now ends with a line saying it was written by Goodboy. A
workspace setting turns the attribution off; it ships on by default.
A review summary carries the signature once rather than on every
inline comment.

### [#1674] Summarizers switch providers instead of retrying a dead one

A summarizer that hit its provider's usage limit used to keep asking
the same provider and fail on every turn. It now switches to an
aligned model on another connected provider, puts the exhausted one
on cooldown, and says so once instead of retrying forever.

### [#1671] GPT-6 Astra joins the codex model catalog

OpenAI's GPT-6 Astra is now available for agents from the codex model
catalog, priced and placed in the automatic routing order alongside
the rest.

### [#1677] The inbox no longer forces a selection

The inbox used to force-select the first item on open, so its empty
summary state was unreachable. Selection is now yours, and the item
header carries a close control that takes you back to nothing
selected.

### [#1673] Resolver outcomes persist across restarts

What a resolver decided, committed or drafted on a pull request
review comment now lives in the database instead of being rebuilt by
re-reading the transcript, so it survives a restart. No visible
change on its own; it is the ground for further resolve work.

## Goodboy v0.2.16

The website's landing page rewrites around what Goodboy does for you,
most tauri commands move off the desktop app's main thread, the
sentry lens retires into the inbox, and budget merges into impact
studio.

### [#1665] Website: the landing page rewrites around what the app does

The public website, not the app itself, rewrites its landing page
around what Goodboy does for you rather than how it's built, answers
a review right on the scrolling provider belt, and updates the
structured data to match.

### [#1666] 72 tauri commands move off the main thread

Of 86 tauri commands that used to run synchronously on the desktop
app's main thread, 72 now run off it; only terminal and provider
write and resize, and db_path, stay sync on purpose. Skill upsert,
delete and rescan no longer hold the database lock while they touch
disk, so a slow scan can't stall everything else waiting on it.

### [#1667] The sentry lens retires into the inbox

The sentry lens is gone. Sentry issues now open in the inbox with the
record focused, the way every other integration already works. The
inbox gains a session scope chip and an unlink action on sentry
records, five orphaned goodboy:open-*-studio listeners are deleted,
and cmd+alt+3 is unbound.

### [#1668] Budget merges into impact studio

Budget is no longer its own surface: it merges into impact studio as
one rail alongside the four impact sections, plus spend by provider
and by session, behind a single window picker. A spend section sits
under overview, and budget leaves settings and the more popover.
goodboy:open-budget-studio stays as an alias so old links keep
working.

## Goodboy v0.2.15

Every lens and detail page now names the session you're in, its title
renders the way you typed it, the activity timeline gains workflow
steps and a rebase suggestion that remembers what happened, mounts
stay write-only on every path, and four separate changes make the app
boot and stream faster.

### [#1648] The rebase suggestion remembers it ran

Clicking Rebase on the activity suggestion used to leave the row
sitting above NOW, only relabeled "Rebasing", as if nothing had
happened. The suggestion now drops out the moment the agent starts,
and comes back only if the base branch moves further ahead or the
rebase fails.

### [#1659] A session eyebrow above every page

Every lens and detail page now shows a small line naming the session
above its own title, so you don't lose track of which session you're
in while deep inside Questions, Plans, Workflows, Scripts, or a linked
GitHub, Linear, Sentry, GitLab, Jira or Slack panel. Click it to
return to the overview.

### [#1660] Session titles render inline markdown

A goal written with backticks, bold or italic used to show the raw
markup everywhere the title appeared. Session titles now render
inline code, bold and italic on the overview header, board cards,
sidebar rows and breadcrumbs, so formatting shows up the way you
typed it.

### [#1658] Workflow steps join the activity timeline rail

Workflow steps now draw on the same rail as the activity timeline,
with one marker per step status and dashed segments running into
steps that haven't started yet, instead of the separate numbered tree
the workflow page used before. Steps read the same visual language as
the rest of the app.

### [#1649] A side rail for manifests in scripts

Projects with several package manifests used to pile every workspace
package into a stack of collapsibles. Scripts now show a side rail
listing every manifest with its script count, so you can jump between
the root and any workspace package directly instead of scrolling
through folds.

### [#1651] Inbox: Enter opens, Clear filters stays visible

Enter on the selected inbox row now opens it in the launch dock, and
Cmd/Ctrl+Enter there still starts the session. Clear filters now sits
in the rail itself whenever a search, kind or provider filter is
active, not only inside the empty detail view.

### [#1657] Board cards get mount and resolve actions

Board cards now offer the same actions as the activity suggestions,
with the same icons: mounting a pending project, up to two at a time,
and resolving open review comments, alongside the existing run and
question actions.

### [#1650] Every mount path stays write-only

Two more paths could mount a project on sight: a bridge command, and
workflow step declarations that mounted every project named in the
step text. Both now go through the same write-only check as
everything else, so a project either one would have mounted becomes a
proposal you approve instead, capped at two mounts per request.

### [#1653, #1654, #1655, #1656] Faster

Four changes cut time off boot and runtime. Reading a project's git
status now takes three git processes instead of up to ten. Settings,
the guide, workflows, the inbox, the diff viewer and six more studios
now load only when you first open them, and the terminal loads only
once one mounts. Together, that's roughly 900 kB off the window's
boot bundle. A long streaming transcript now updates incrementally
from its last snapshot instead of rebuilding from scratch on every
tick.

### [#1652] Icon sizes unified across every feature

The icon size token pass from the last release now covers the rest of
the app: about 230 remaining icon sizes across just over 100 files
read from the same three size tokens as everywhere else, so nothing
is left sized as a one-off number.

## Goodboy v0.2.14

Session switches stop freezing the app, suggestions move into the
activity timeline, agents stop mounting projects they only read, the
inbox and the scripts pane are rebuilt around how you triage and run
things, and settings live on one surface.

### [#1645] Suggestions above NOW, mounts only to write

Suggestions now sit in the activity timeline above the NOW mark as
compact rows with their action, on a dashed rail so they read as not
done yet; the activity filter can hide them. The overview block is
gone. Agents are told that reading a project needs no mount and that
a project is materialized only to write to it. A mount the goal does
not name is no longer created on the spot: it becomes a suggestion you
approve or dismiss, and at most two mounts happen per turn.

### [#1646] One icon language

Projects, mounts, worktrees, run states and the common actions
(archive, delete, rename, restore, open outside) now share one glyph
each across the app, glyph sizes come from three tokens instead of
scattered numbers, session stages and suggestions read the same icon
map everywhere, and the footer integration strip is muted for
providers that are not connected.

### [#1644] Session switch off the main thread

Opening a session froze the window for three to four seconds. Git and
database commands now run off the main thread, the overview reads one
shared git status per mount instead of five, and the timeline and the
mount rows show skeletons while the first data lands.

### [#1642] Inbox as a triage list

A wider list with search, kind tabs and labeled provider chips that
always show their counts, records grouped by age (today, yesterday,
this week, older) with the urgent ones first, two-line rows, the first
record selected on open, arrow-key navigation, and a compact summary
instead of an empty placeholder. A provider deep link with no records
no longer hides the whole inbox behind an invisible filter.

### [#1643] Scripts pane, project first

Pick a project in a rail and see only its scripts: your own first, then
the manifest scripts of that mount with the root package open and the
workspace packages collapsed. Every package shows what it holds through
category badges, and inside a package the scripts are grouped by what
they do (dev, build, test, lint, typecheck, format, database, generate,
install, deploy, clean, docs) with an icon and a color each. Search
counts matches on the other projects too.

### [#1638] Settings on one surface

App, workspace, providers and models, and budget settings share one
Settings studio with a scope rail. The footer buttons, the command
palette, Cmd/Ctrl+, and every deep link (a provider, a section, a
budget scope) land on the right scope of that surface, and the old
per-surface events keep working. Deep links scroll to their section
even when it mounts late.

### [#1637] One workflow draft engine

The Workflow Studio, the in-session builder and the step library form
edit the same draft model with one validation and one effort clamp.
Resetting a step's model to auto now clamps the effort against the
model that will actually run, and a workflow without steps can no
longer be saved.

### [#1639] Suggestions block hidden when empty

The session overview no longer shows a "Suggestions" heading when the
only suggestions belong to other surfaces.

### [#1641] Model picker lands on the newest version

Switching the model group in the picker (Opus, Sonnet, Fable) selects
the newest version of that group instead of the oldest, so Opus means
Opus 5 unless you pick an older one.

## Goodboy v0.2.13

The inbox becomes the only door to your integrations, with one detail
shell behind it, and Claude Fable 5.1 joins the catalog.

### [#1630] Integration studios retire behind the inbox

Tracker chips, the board's merge request click, the footer glyphs and
the onboarding links all open the Inbox now, preselected on the right
provider, kind or record. The old per-provider studio events keep
working and land in the same place. The workspace studio shells for
GitHub issues, GitLab, Linear, Sentry, Jira, Slack and Bitbucket are
gone; session-scoped surfaces (a session's PR panel, the review hub)
are untouched.

### [#1635] One detail shell for every record

The eight provider detail panels share a single header (provider
glyph, identifier, title, state, external link, provider actions) and
a single launch dock, so starting a session from an issue, a merge
request, a thread or an error looks and behaves the same everywhere.
GitLab merge requests gain the launch affordance; Sentry's two detail
implementations become one.

### [#1631] Claude Fable 5.1

Fable 5.1 is in the Anthropic catalog with its own pricing and sits
above Fable 5 for the thinking roles; code roles keep their Opus
defaults. It needs Claude Code 2.1.251 or newer on your machine.

## Goodboy v0.2.12

A fix for session overviews freezing the app, and one inbox reading
work from every connected provider.

### [#1632] Opening a session no longer freezes the app

On v0.2.11, opening a session whose overview suggested a rebase could
lock the whole app; the overview now stays responsive.

### [#1629] One inbox for every integration

The new Inbox, reachable from the footer, reads work items from every
connected provider in one surface: GitHub, GitLab, Linear, Jira,
Sentry, Slack and Bitbucket. The rail carries search, provider chips
and a kind filter with counts (issues, PRs and MRs, threads, errors)
over newest-first rows; the detail side keeps each provider's panel,
so launching a session from a record works exactly as in the studios.

The per-provider studios are untouched; they stop being destinations
in a later phase.

## Goodboy v0.2.11

Scripts you can actually read, one home for resolve work, questions that
stay on the timeline after you answer them, and a single engine deciding
what to suggest next. Plus a cost fix that matters.

### [#1623] The Scripts page grows a hierarchy

The wall of wrapping project chips becomes one scrollable row of tabs
with counts. User scripts group per project under collapsible headers,
manifest packages collapse by default with the root package open, each
header naming its package manager and script count, and a search box
filters both sections while auto-expanding whatever matches. Running
scripts pulse, and the topbar counter now also counts scripts still
running in archived sessions.

### [#1625] [#1627] Resolve moves into the review board

The review lens is now the one home for resolve work: Review, Threads
and Resolvers tabs cover drafts and diff, thread triage with single,
batch and combined resolver spawns, resolver lanes and the batch push
of queued resolutions. The GitHub Studio Resolve tab, the resolve lens
and their duplicated triage lists are gone; old links land on the
review lens, the board's draft-comments chip finally opens it, and
amend/squash live in the diff lens where commits are.

### [#1624] Questions stay on the timeline

Open questions used to vanish from the session timeline the moment you
answered them. They now render as artifacts in the asking agent's lane,
colored like the rest of its chain, coalescing consecutive rows the way
context changes already do, and staying visible after consumption with
their answered or dismissed state.

### [#1626] One suggester to rule the next step

Overview next steps, the composer's plan-ready card and the sidebar
nudge now come from a single suggestion engine with one ranking:
questions to answer first, then a workflow step ready to start, a plan
ready to run, review threads worth resolving, and branches behind main
worth rebasing. Same look everywhere, same predicates, no more two
opinions about whether a plan is ready.

### [#1620] The summarizer is locked out of tools

The session summarizer's spawn never disabled built-in tools, so a
strong model pinned to the summarizer role could wander off exploring
the repository at your expense instead of summarizing the turn. The
spawn is now locked down, matching the planner.

## Goodboy v0.2.10

Notifications grow up: fewer of them, grouped where they repeat, and an
inbox that is actually pleasant to triage. Autorun also stops tripping
over its own summarizer.

### [#1618] The notifications inbox is rebuilt around groups

The Notifications Studio no longer renders a flat pile of identical
cards. Repeated failures stack into one row with a count, the newest
entry up front and the older ones a click away, each row carrying its
severity accent, unread state and context. A severity filter and an
unread-only toggle sit next to the existing bulk actions, and clearing
a filter is one click when it hides everything.

### [#1616] Fewer notifications, better ones

A dozen notification emitters that stated the obvious (session created,
branch changed, title generated, summary saved, and friends) are gone;
what remains is actionable. Unrelated errors of the same severity no
longer collapse into one entry, and the boundary-drift warning now
carries an Open agent button that takes you straight to the drifting
agent's chat.

### [#1615] Static autorun waits out the summarizer

A static workflow whose step finished while the session summarizer was
still running silently dropped its auto-advance; the run sat idle until
something else poked it. Autorun now waits for the summarizer with a
bounded gate (and proceeds anyway if it hangs), the same discipline the
dynamic orchestrator already had, without holding your turn hostage
while it waits.

### [#1614] Spawning an implementer from the brief fans out again

Spawning an implementer from a planner's brief ignored the plan's
clusters and started a single agent, while the same plan spawned from
the plan card fanned out correctly. The brief path now passes the plan
through, so both entry points behave the same.

## Goodboy v0.2.9

Your project's own scripts show up by themselves, the breadcrumb earns
its place, and the app stops freezing on heavy git work.

### [#1611] Manifest scripts appear on their own

The Scripts surface now lists every script your project already defines:
the root package.json, every workspace package in a monorepo (pnpm or npm
workspaces), and composer.json, grouped per package with the package
manager detected from the lockfile. Nothing is imported or duplicated;
the list is scanned fresh when you open the lens, and discovered scripts
run, stop and survive a reload exactly like the ones you write by hand.

### [#1609] Deleting and fast-forwarding no longer freeze the app

Deleting a session or worktree and fast-forwarding a project ran their
git and filesystem work on the thread the interface depends on, so the
whole window locked until they finished. That work now runs off the main
thread; the app stays responsive throughout.

### [#1610] The breadcrumb earns its place

The session breadcrumb now carries section icons, the live status of the
selected agent, and the pending count on the resolve crumb, with a
clearly readable current step. Scripts and terminal also stop sharing
near-identical icons everywhere they appear.

### [#1607] Every detail page lines up with the overview

Agent, resolver, pull request and integration detail pages used to put
secondary chips above a smaller title at a different height than the
overview. Every detail surface now leads with its title at the same size
and offset as the overview, with the chips below.

### [#1608] Split work is labeled for what it is

An agent that fans its work out to children showed them as "scouts" no
matter what they were, while the parent claimed it had not started. The
group is now named after its children, and the parent says it delegated
and how many children are still running.

### Under the hood

Knip gains a production pass in CI, funding a sweep of dead exports and
test-only modules [#1606]; the sweep orphaned one unused rust command,
removed in [#1612].

## Goodboy v0.2.8

Base branches become a real picker, suggested next steps stop spawning
twice, and the resolver keeps one commit per thread instead of stacking
them.

### [#1597] Base branch is a searchable select

The three base branch fields (overview project row, git pill, settings)
were free-text inputs even though the branches are known. They are now a
searchable select that fetches the repo's local and remote branches the
moment the picker opens, never on page render. Typing still works: an
unlisted branch can be committed as free text, and one action returns to
the default.

### [#1598] The suggested next step is a real card with a real state

The next-step suggestion in the transcript was a bare chip: clicking it
spawned an agent, then stayed clickable and could spawn duplicates, with
no trace of what it started. It is now a proper card that follows its
spawned agent: while the agent runs it shows the live status, when it
ends it says so, and a second spawn is impossible. The spawned agent is
linked back to the message that suggested it.

### [#1599] The resolver amends instead of stacking commits

Asking the resolver for further changes on a thread it already resolved
produced a new commit every time, even though the resolution was still
local. The resolver now amends its own unpushed resolution commit, keeping
one commit per thread, and the queued resolution follows the new commit so
the batch push resolves GitHub threads against a commit that exists. Once
a commit is on a remote the resolver falls back to normal commits and
never rewrites shared history.

### Under the hood

App.tsx went from 1163 lines to a 335-line shell: shortcuts live in a
dedicated hook [#1600] and every workspace overlay sits behind one overlay
router [#1603], with no behavior change. Dead weight left with [#1601]
(test-only panes and a sidebar filter subsystem no UI reached) and [#1602]
(eight tauri commands nothing invokes). A new CI gate [#1604] keeps the
rust command registry and the frontend invocations in lockstep both ways,
and the event bus inventory landed in docs/event-bus.md.

## Goodboy v0.2.7

Errors stop hiding, work survives a refresh, and agents route around a
provider that hits its limit instead of dying on it.

### [#1590] A provider at its usage limit is routed around

When a provider announces its usage limit mid-run, the turn now fails
properly, reroutes to another connected provider, and puts the limited one
on cooldown until the reset time the message declares. If no alternative
exists, one notification names the reset time and the run retries itself
when it arrives. Before, the error was swallowed and every retry burned
against the same wall.

### [#1588] Scripts and terminals survive a refresh

Reloading the app no longer orphans running scripts and terminals: the
processes always survived in the background, but the interface forgot
them, leaving servers holding ports with no way to see or stop them. The
app now re-attaches at startup, the running indicator returns, and stop
works on recovered runs. [#1592] adds a small activity dot on each project
row's terminal and scripts icons while something is alive there.

### [#1591] Chained workflows start when their predecessor finishes

An after-run workflow could miss its predecessor's completion and wait
forever, most visibly behind orchestrated runs. Every completion path now
wakes the chain evaluation, and loading a workspace un-stalls chains left
behind by earlier versions.

### [#1584] The resolver judges threads on the merits

The fix and analyze preset modes are gone: one hint field remains, and the
resolver decides per thread whether to implement the change or leave a
justified wontfix, never steered by a preset. [#1594] also gives the
resolver its own row in the Provider Studio role models, so its default
model is finally yours to set.

### [#1583] Replies follow the language you write

The reply language now anchors to the latest message you wrote in the
session instead of the goal's language, so writing Italian into an
English-goal session no longer earns an English answer. Machine-initiated
steps still fall back to the goal.

### [#1575] Errors reach the bell

System failures (audit retries, context near the limit) were collected in
a state no surface ever rendered. They now land in the notification bell
as coalesced, persisted entries.

### Fixes

- Session delete keeps what analytics and links need and purges the heavy
  data: transcripts and turn events go, metrics keep counting. [#1582]
- Deleting or archiving a session evicts every per-session cache through
  one declared registry with a compile-time completeness gate. [#1580]
- Sessions left running by a crash reconcile on every load, not only on a
  workspace switch. [#1576]
- The needs-you popover shows its per-reason icon and tone again. [#1574]
- The draft-comments chip on a board card opens the review board, and
  Review locally lands inside it. [#1577]
- Workflow lane colors start from a per-session seed: the first lane is no
  longer always violet, adjacent lanes stay far apart in tone. [#1578]
- The orchestrator queues concurrent decide and advance requests instead
  of dropping them, so a turn finishing mid-decision cannot stall a run.
  [#1579]
- While the orchestrator chooses the next step, the timeline shows a
  spinner in the lane color and the board reports the session as running.
  [#1593]
- A plan produced by an agent chain joins the chain's colored lane on the
  timeline instead of floating on the spine. [#1586]
- Claude turns no longer see personal claude.ai connectors: integrations
  flow through the app, identical for every provider. [#1587]
- Codex agents reach the network and the in-app bridge from their sandbox,
  so pushes and bridge verbs work without switching provider. [#1585]
- The worktree menu (open in editor, copy path) sits on each project row
  and targets that mount; the header keeps it only for sessions without a
  repository. [#1595]

## Goodboy v0.2.6

Codex agents stop fighting their sandbox, stopping a run stops being
destructive, and the notification panel learns to count.

### [#1565] Codex agents can commit and mount again

Codex agents in session worktrees died on every commit because the sandbox
blocked git's own metadata, and mounts requested mid-run never appeared.
The sandbox now covers each mounted repository's git directory and the
in-app query bridge, so commits land and a requested project is ready
inside the same run. A failed turn no longer loses the mounts it asked
for.

### [#1567] Pausing autorun lets the step finish

Turning autorun off used to kill the step in flight. It is now an instant,
safe pause: the running step completes and no new one starts. The
immediate kill is a separate Stop now action with its own confirmation.

### [#1568] One notification per story

Cluster handoffs now produce a real summary instead of raw output behind a
permanent warning, and the notification panel folds repeats into a single
group with a count, inline expansion and per-group retry and dismiss. The
bell badge counts stories, not repeats.

### Fixes

- A project row with changes and no pull request offers Create PR again,
  or Create MR on GitLab remotes, opening the studio on the create panel.
  [#1572]
- The chain glyph on trace chips sits beside the label again instead of
  overlapping it. [#1566]

## Goodboy v0.2.5

Branches get real names, scripts get their bearings and every workflow gets
its own color.

### [#1561] Branches named after the work, prefixed the way you asked

A session linked to GRW-1220 used to mount a branch called
goodboy/untitled-session-48c535d9. The branch prefix setting is now honored
everywhere a branch is cut, resolving project, workspace and global scopes
in that order. The name derives when the project mounts: the linked task
identifier plus the goal, so the same session now yields
ak/grw-1220-applicare-nuove-icone-alla-navbar. Sessions without a task use
their goal; untitled ones fall back to a short session id.

### [#1562] Scripts open where you are

Opening scripts from a project row lands on that project's scripts, with
All one click away. The overview header regains a scripts shortcut for the
workspace-wide view. Projects and scripts sort alphabetically, and group
headers carry a count so long lists stay scannable.

### [#1563] Every workflow lane keeps its own color

Two workflows in one session could draw the same color in the activity
trace, and one palette slot was nearly identical to the app accent. Lanes
now take distinct colors in creation order, starting from violet, and the
look-alike slot is gone.

## Goodboy v0.2.4

The board scales past a handful of projects and the overview earns its keep.

### [#1558] One git pill however many projects you mount

Three or more repository projects now share a single pill in the board
header: a summed badge for everything that needs action, a warning when any
checkout does, and a popover that lists every project sorted by urgency.
One click drills into the full detail for a project: counts, base branch,
fast-forward, open in editor. Two projects or fewer keep their own pills.
When fast-forward is blocked, the reason now reads right under the button
instead of hiding in a tooltip.

### [#1559] Detach with confidence, edit the base where you see it

Detaching a project now confirms inline: a clean worktree says it will be
removed, uncommitted changes stay on disk with the path spelled out and a
toast to find them later. The base branch is editable right on the
"Compared with" row of the sync popover, where the comparison already
lives. The rebase toast can open its agent the moment it starts, and
detached-project rows in the trace stopped pretending to be links.

Both surfaces also breathe better: a shared gutter, clearer section
separation and denser project rows.

## Goodboy v0.2.3

The board sheds its git banner and every project picks its own base branch.

### [#1553] The board header carries a git pill per project

The full-width main checkout band above the board is gone. Each repository
project now shows a compact branch pill next to the board controls, with a
count badge when there is something to act on: commits to pull, uncommitted
changes, conflicts. The detail, the fast-forward action, open in editor and
the first-time git setup guide all live in the pill. Workspaces with several
projects finally see the state of each checkout, not just the first one.

### [#1554] Choose the base branch per project

Everything assumed main: new session branches, diffs, rebases, sync state and
new pull requests. Each project now carries its own base branch, editable
from the git pill on the board and from the workspace settings. Leave it
empty and Goodboy follows the repository's default branch on its own.

### Fixes

- A burst of decision changes filled the activity trace with one row each;
  consecutive rows now collapse into one with the summed counts. [#1555]
- The session cost sits next to the context gauge instead of floating in the
  breadcrumb, and stray dividers under the breadcrumb, the Board button and
  the sidebar stage labels are gone. Filter buttons share one icon. [#1556]

## Goodboy v0.2.2

The session decides where it works. Projects mount as you go, and the app now
shows them, filters by them, and gives each one its own controls.

### [#1549] The overview gives each project its own row

A session that mounts several projects used to show git state for one of them
at a time. Now every mounted project gets its own row in the overview: the
branch, the diff so far, its pull request, and terminal and scripts buttons
that open in that project. Rebase and push live in a single sync control on
the row, with a badge when the branch is behind main and the full
ahead/behind detail one click away. Mounting another project is one action at
the top of the page.

The Plan and Pull requests lists are gone from the overview: plans keep their
own view, and pull requests live on the project rows and in the activity
trace. In their place, a Suggestions section appears only when there is
something worth doing: review comments waiting for a resolver, or a branch
behind main ready to rebase.

### [#1550] Start a session from an issue without picking a project

Launching a session from a Linear or GitHub issue, or from Sentry, GitLab,
Jira, Slack or Bitbucket, no longer asks which project to use. The session
starts empty and the agent mounts the projects the goal actually needs.
Reviewing a pull request still opens on the repository the pull request
belongs to.

### [#1551] See and filter sessions by project

Each session in the sidebar shows the project it has mounted, or a count with
the names on hover when there are several. A shared filter in the sidebar and
on the board narrows both to the projects you pick, with a bucket for
sessions that have not mounted anything yet.

### Fixes

- An agent created between two workflow steps stays at its own time in the
  activity trace instead of jumping below the workflow (#1547)
- Merged shows purple with the merge icon everywhere, including the activity
  trace, and approved uses the same check icon as the rest of the app (#1548)
- Agent labels sit centered in their chip, with the chain link pinned to the
  left edge when the agent is part of a chain (#1548)

## Goodboy v0.2.1

The first week on the new shape. Scripts, integration keys and plans now
follow the project they belong to, and the parts of the app that were still
reading the old one are fixed.

### [#1542, #1537] A script belongs to a project

A script now names the project it belongs to and runs in that project's
worktree for the session you are in, so a session that mounts several
repositories runs each script where it was written to run. When that project
is not mounted in the session the run is refused with the reason on the
button, rather than running somewhere else.

In a workspace with more than one project the list groups by project, chips
filter it to one, and the editor picks the project for a new script. With a
single project the panel looks exactly as it did.

### [#1538] Integration keys resolve per project

A session working in a project that has its own Linear, Sentry, GitLab, Jira
or Bitbucket connection now uses that connection, and falls back to the
workspace one otherwise. GitHub follows the same order.

A connection whose key has gone missing from the keychain says so in
settings instead of reporting itself as connected, which is what an upgraded
workspace looked like when a key did not come across.

### [#1536] The overview shows the review work waiting

The session overview carries a Resolve section: the unresolved review
comments on the session's pull request, the resolvers still open, or the
resolutions waiting to be pushed, whichever applies. Clicking it opens
resolve. With nothing waiting the section is not there.

### [#1534] Group workspaces is gone from settings

Settings no longer offers to merge whole workspaces into each other. Adding
a project whose folder lives in another workspace still offers to move it
across, which is the same job one project at a time.

### Fixes

- Scripts run again. Every script failed to start after the upgrade to
  v0.2.0 [#1535]
- Exporting and importing your configuration works again, and an exported
  file now carries the projects of each workspace; a file from an older
  version still imports [#1535]
- The mobile companion builds its snapshot again [#1535]
- The branch name on the overview updates after an agent renames the branch,
  without a reload [#1540]
- A plan whose workflow run was discarded no longer sits in the overview as
  if it were still the plan of the session [#1541]

## Goodboy v0.2.0

Goodboy changes shape: the workspace is now the place where a whole context
lives, with the repositories and folders you work on as projects inside it.
Sessions start empty and grow into the projects they actually touch, telling
that story as they go.

### The workspace holds projects

What used to be a workspace, one repository, is now a project. A workspace is
the container above it: name it after the company or the context,
link the projects that belong there (api, app-web, website, infra). A single
repository still works exactly as before, as a workspace with one project.
The old composite workspaces dissolve into this model; existing data is
migrated in place, and the active composite becomes a workspace with its
members as projects.

### Sessions start empty and explain themselves

Creating a session asks for nothing at all: it opens untitled, and the title
writes itself from your first message unless you set one by hand. No branch,
no worktree, no upfront choice of repositories. When work needs to write into a project, that
project is materialized: a worktree and a branch appear, and the session
records why, in plain words, in its activity timeline. Agents can request a
project themselves, with a reason, while planning or mid-conversation; you can
add one by hand with the "+ project" chip. Pull requests are tracked per
project, and the session page shows the whole story in one document: goal,
linked work, plan, workflows, PRs, activity. The lens sidebar is gone; the
left panel is your sessions, the rest happens on the page.

### An empty session says where to start

A session with nothing in it used to open on an empty Activity section. In its
place there are now two ways in, create an agent or add a workflow, and under
them the open issues from the trackers this workspace has connected: five per
tracker, without the ones another session already picked up. Choosing one links
it, writes the goal if the session has none, and titles the session after it.
With no tracker connected, or none with anything open, the line says so and
carries the glyphs that open each studio. All of it steps aside for good the
moment the session's first activity lands.

Answered questions read in the activity feed as their own category, so they can
be filtered like everything else, and the terminal and the scripts are one click
away from the session header, next to the folder and the archive.

### Integrations connect once per workspace

Linear, Sentry, Slack, Jira, Bitbucket, GitLab and GitHub now bind at the
workspace, so every project inside shares the connection; a project can carry
its own config where that matters. GitHub tokens join the same credential
system as everyone else, with the gh CLI still available as a fallback.
Secrets stay in the OS keychain, unchanged.

### Goodboy knows who you are here

Each workspace keeps a profile: a short bio in your own words, asked once
during onboarding and editable in Settings. Agents read it and adapt: a
non-developer gets outcomes instead of raw diffs, a platform engineer gets
cross-project reasoning. The profile is also written to a PROFILE.md file
under ~/.goodboy for your own reference, never with secrets in it.

### One-way door, with a copy of the key

First boot on 0.2.0 migrates the database to the new shape, and 0.1.x cannot
read it afterwards. Before migrating, Goodboy saves a snapshot of the database
next to the original; restoring that file is the way back if anything goes
wrong. The sessions you already had come across with their history, each one
attached to the project it worked in. The migration also clears years of accumulated dead weight: unused
columns, an unreachable parallel-groups feature, mixed timestamp formats, and
missing foreign keys.

Slack connects as you instead of as a bot, the activity feed stops rewriting
what it shows, and a popover that opened as a sliver opens at full height
again.

### [#1522, #1528] Slack connects as you, not as a bot

Slack asked for a bot token, which meant a second identity in your workspace:
Goodboy could only read the channels that bot had been invited to, and every
reply and reaction it sent arrived under the bot's name.

The connection now takes your own user token. It reads the public channels you
have joined, with no invitations to hand out, and replies and reactions go out
under your name. The five permissions it asks for are unchanged.

Getting that token used to be four steps on Slack's own site, with one of them
easy to get wrong. Goodboy now carries a ready app into Slack's creation flow:
one button, then install and paste. If you already made an app for Goodboy,
a second path adds the permissions to the one you have rather than starting
another. A connection you made with a bot token keeps working exactly as it
did until you choose to replace it.

### [#1518, #1526] Popovers open at their full height

A popover anchored to a small control was capped at the height of the control
itself, so it opened as a sliver a few pixels tall with its contents cut off,
and the Activity filter looked like it refused to open. Twelve popovers were
affected, among them the branch chip, the reviewer picker, the pull request
switcher, the Jira transition and assignee menus and the run spend limit.

They now take the room actually available between the control and the edge of
what encloses them, scroll inside themselves when the content is taller than
that, and flip above the control when there is more room up there. The Activity
filter also lists its seven categories one per row again, instead of two abreast.

### [#1524] A chain marks the agents in it, it does not rename them

An agent that had spawned others lost both its role and its name in the
activity feed: the role chip was replaced by a neutral `Chain` badge, and the
name by an arrow path of up to three descendants. The row said it was a chain
and stopped saying what it was.

The role and the name are back. The coloured lane still draws the tree, and
every agent in a chain, the one that started it and the ones it spawned, now
carries a small chain link on its role chip.

### [#1525] A discarded run reads as discarded

A discarded workflow run was drawn like a live one in the activity feed, and
merely a little pale everywhere else, sitting next to completed runs at almost
the same weight. Its lane, the lanes of everything under it, and its chip now
recede together while keeping the run's own colour, so the run stays
recognisable and reads as over. The cards and rows that show it elsewhere all
quote one shared value now, instead of each carrying its own.

### [#1523] The sidebar lists the integrations you have

The session sidebar offered all six integrations whether or not they were
connected, with the unconnected ones dimmed and badged. It now lists the ones
this session can reach. A provider you never connected is simply not there, and
the footer keeps offering the full set when you want to add one. A provider
that went away but still holds work here, a linked issue or an open pull
request, keeps its row.

### [#1527] Restoring a run is written down

The feed recorded a workflow being discarded and said nothing when it was
brought back, so it kept reporting a run as discarded after it was live again.
A restore is now part of the trace, filed under the same filter as the discard.

### [#1519, #1521] Report screenshots attach to the issue

Reporting an issue with screenshots offered to create a public repository on
your GitHub account to host them. That offer is gone, and nothing was ever
created by it.

The screenshots now go to the same place they land when you drag them into a
comment, attached to the issue Goodboy files and visible in its body. If that
upload does not go through, the report is still filed and the images are still
staged on disk, with one click to open the issue and the folder side by side.

## Goodboy v0.1.84

The activity feed becomes a full trace of everything the session did, and
every agent, not only Claude, can reach the workspace's connected
integrations.

### [#1505, #1510, #1511] The activity feed records the whole session

The feed only showed what could be derived from agents and runs, so a branch
switch, a merged pull request or an unlinked issue left no trace. The session
now keeps a persisted log. The trace opens with the worktree and its copyable
path, and every branch created or switched, issue linked or unlinked, pull
request created, approved, merged or closed, workflow discarded or deleted,
and decision change lands as its own row in the tone of what happened.

A filter on the Activity header picks which categories show and persists
across sessions. The count of hidden categories sits next to the icon, so a
filtered feed never looks empty by accident. Decisions start hidden.

An agent that spawned followers reads as a chain: a colored lane like a
workflow run, labeled with the path of names instead of a stepper.

### [#1508, #1514, #1515, #1516] Any agent queries the connected integrations

Only Claude could reach Linear, through MCP, and paid tokens for it on every
turn. Any agent Goodboy runs (Claude, Codex, Cursor, Gemini, opencode) can now
read and act on Linear, Sentry, GitLab, Jira, Bitbucket and Slack through a
`query` command the app serves from its own binary. 53 verbs, each backed by
the same call the app itself makes, on macOS and Linux.

The credential never leaves Goodboy. The agent names a provider and a verb,
the app runs the query with the key it already holds, and nothing the agent
receives can be replayed against a provider API. Each running instance serves
its own bridge, so an installed app and a dev build never answer for each
other.

### [#1504] The follow-up section tracks the agents it spawned

Spawning a follow-up was a dead end: the suggestion stayed, the toast faded,
and the agent it created was nowhere on the page. A spawned suggestion now
turns into a live status row with the agent's kind, name, current state and a
**Go to chat** button. The suggestions still on offer carry the colored chip
of the role they would start.

### [#1506] A new session links several tasks and drafts its goal

A session could start from exactly one issue. The picker now stays open and
appends, each linked task gets its own chip with its own remove control, and
switching the provider tab keeps what is already picked. From two tasks on,
an action next to the goal field drafts one goal covering all of them, still
yours to edit.

### [#1509] Report screenshots land inside the GitHub issue

Report an issue used to stage the screenshots in a folder and ask you to drag
them onto GitHub yourself. They now land inside the issue: on first send the
app asks before creating a small public assets repository on your account,
uploads the images there and embeds them in the body. A decline or a failed
upload files the issue exactly as before, drag reminder included.

### [#1507] Rename an agent and run the next step in place

Renaming an agent needed a double click on its sidebar card, and the title on
its own page was read-only. The detail header now renames in place, double
click or the pencil on hover. A run waiting between steps offered its next
step only in the workflow detail. The session overview now carries the same
button in an Up next band above the feed.

### Fixes

- The orchestrator card drops its spend and budget lines and actions. The
  spend limit keeps its place in the run header and the budget its own studio
  (#1503)
- With two binaries in the crate, `pnpm tauri dev` could not pick one and
  died on startup (#1513)

## Goodboy v0.1.83

The session Overview becomes a live activity feed, Context becomes two editable
surfaces, and an integration key you save once is offered to every project.

### [#1446, #1461, #1470, #1476, #1484] The Overview is the activity feed

A session's history was only readable by piecing together the workflow rail, the
agents list and the chat. The Overview is now one chronological feed of
everything that happened, newest first, with the block above it carrying the
request, the pull request and the running cost.

Each run owns a coloured lane drawn beside the spine, so a workflow and its
steps read as one thread rather than as a flat list. A lane departs from the
spine where its run starts, carries its steps, and merges back where it
finishes. What has not happened yet is dashed, what has is solid. Plans,
decisions and open questions appear inline at the moment they were produced,
and each row opens the surface it belongs to.

The chip on a row takes its lane colour and names what the row is, with the
kind's own glyph beside it.

### [#1442, #1462, #1475, #1483] Context is two surfaces you can edit in place

Goal, decisions and session summary were three sidebar entries for one thing
seen at three moments. Context is now a single lens holding Session summary and
Decisions, each with its own heading, glyph and tone, and the goal moved up into
the Overview where it is read first.

Editing works on the block you clicked rather than on the whole markdown
document, and a round trip preserves the bytes it did not touch. Decisions read
as rows instead of a wall of prose.

### [#1482] An integration key saved once is offered to every project

A credential is now its own object rather than a value copied into each project.
Connect GitHub, Linear, Sentry or Jira once with a personal API key and every
workspace is offered it, with the option to override it for a single project.

### [#1437] The footer shows what is connected, and one way to add

The integration groups in the footer are gone. The left side is the glyphs of
what is actually connected, each opening its studio and named by its tooltip,
followed by a single action to link a new one.

### [#1439, #1458] A workflow preset is built on the canvas

Creating a preset opened a dialog on top of the canvas, put its controls off
screen, and made a workflow vanish from the rail when it moved to draft.
Generation now happens on the canvas itself, a preset can be duplicated, and the
autosave indicator stops strobing between saving and saved on every keystroke.

### [#1433, #1465, #1489] An open question is answerable where you read it

Suggested answers sit on one row, each chip capped and truncated with its full
text on the title, and the suggested one comes first. A question can offer
checkboxes as well as radio buttons, and the send control is a compact button
rather than a full row of blue.

An open question also appears in the Brief of the step that is waiting on it,
since a step blocked on a human is state, not conversation.

### [#1440, #1464] Report an issue is compact and confirms in the app

The form leads with its title, guesses the kind from what you wrote, and
confirms in the app instead of throwing you into a browser. Attached files take
the full width of the drop zone.

### [#1460] Finished work is visible without asking for it

Completed workflows, agents, resolvers, questions and plans were behind a
toggle in the middle of the screen. Every lens now shows active work at the top
and finished work below it, each with its own state.

### [#1467, #1491] The orchestrated launch view fits on one screen

The Models by role block, seven selects deciding models for steps that do not
exist yet, is gone. In its place the form picks the model and effort the
orchestrator itself runs on. Switching approach no longer turns autorun back on
behind you.

### [#1436, #1457, #1466] The model picker offers only what you connected

Several surfaces received the connected provider list and rendered the whole
catalog anyway. The picker is one ladder over connected providers, ends with an
entry that opens Providers inside the app, and drops rows a model does not have.
A model chosen mid-chat is the model the next turn runs on.

### [#1448, #1468, #1481, #1492] One breadcrumb ladder across every lens

Selecting an agent, a resolver or a workflow step used to unmount what you were
reading and rebuild the trail from a new root. There is now one crumb ladder,
the parent comes from the object rather than from the surface you jumped from,
and the parent stays mounted while you move between its children.

### [#1449, #1459, #1474, #1493] One canon for actions, measures and type

Actions live in one place per surface, nothing truncates without a way to see
the rest, every detail surface shares one column width, and one type scale runs
across the panes. Concept tones stop colliding: a plan is violet rather than the
green a resolver uses. Every icon-only control says what it does on hover, and
archiving asks for confirmation the way deleting already did.

### [#1456, #1477] An agent leads with its outcome

The composer stopped taking a stack of full rows, and the four bordered stat
cards in an agent's Brief are one compact metadata line, so the transcript gets
the vertical space.

### [#1480] One language per session, chosen from the goal

A workflow whose goal was written in Italian drifted into English partway
through, decision by decision, including inside sub-steps. The session's
language is now settled from the goal once and carried into every step.

### [#1432] Autorun is a deliberate choice

A run no longer inherits autorun when nothing asks for it. A stored session
preference is still honoured, and discarding a workflow stops filing it under
completed.

### [#1443] A degraded handoff explains itself, and a stuck step recovers

`degraded handoff` said nothing about what had happened. It now names what was
thinned and what survived, and a step that ended in error offers a way forward
that does not involve typing the right sentence into the chat.

### [#1463, #1469] Session creation and Resolve read as decisions, not columns

Creating a session reads as three decisions with the integration glyph on the
task it came from, and the create action sits next to the branch name. The
Resolve lens shows the work it used to hide, and its header stops resizing when
you move between its tabs.

### Fixes

- A popover clamps to the viewport and keeps its action row visible, on every
  tall popover in the app, not only the one that was reported [#1434]
- Setup checklist items are clickable and lead to what they name [#1435]
- A goal created from a Linear task keeps its whole description, past the old
  1200 character cap [#1435]
- A step panel stops losing the newest turn to a read-modify-write race [#1441]
- A plan names its consumer when that consumer is a workflow step [#1445]
- An orchestrated workflow is named after its goal instead of a counter [#1447]
- Sidebar icons stop shifting by a pixel when you hover a row [#1478]
- Context shows what the session holds instead of an empty pane on reopen [#1485]
- A day rule draws only where two days meet, never directly under NOW [#1486]
- The running marker pulses a filled dot inside its ring [#1487]
- A marker occludes the lane it sits on, and a role says its full name [#1488]
- Pending steps head the feed and their lane reaches them [#1490]
- Feed timestamps show hours and minutes, and NOW keeps its dot [#1495]
- Every run keeps its own lane instead of falling back to the spine [#1494, #1496]
- The brand mark is the plain foreground lockup on a brand tile, in the top bar
  and in the app icon [#1497]

## Goodboy v0.1.82

Goodboy fast-forwards your checkout without a terminal, tells you when it cannot
read your repository instead of calling it in sync, and the first-run checklist
finally agrees with the app around it.

### [#1419] Repository status says when it cannot read your checkout, and offers a fast-forward

Goodboy used to report "In sync and clean" whenever it could not work out the
state of your repository, so a failed read looked exactly like a healthy one. It
now says it cannot read the checkout and names what went wrong: git could not
compare this branch with its upstream, git could not resolve a main branch to
compare against, or git status could not be read.

A file in conflict used to count twice, once as staged and once as unstaged. It
counts once now, as conflicted, and a merge, rebase, cherry-pick or bisect left
in progress shows in the panel now, where nothing read it before.

When your branch is behind its upstream and the tree is clean, the checkout
panel offers a fast-forward that names the branch and the upstream it will move.
It never rebases and never stashes. When it cannot run, the control stays
visible and disabled with the reason on it: uncommitted changes, no upstream, an
operation in progress, a status Goodboy could not read, or a branch already up
to date. A checkout Goodboy cannot read disables it exactly like a dirty one.

### [#1416] The first-run checklist matches the app it opens beside

The setup checklist used to open at "0 of 7 steps done" with "Connect a
workspace" unticked, next to a header naming the workspace you had just created.
It now counts what the app already has the moment it opens, so a workspace, a
code host, a connected tool, a session, an agent and a plan tick as soon as they
exist, and a step that has ticked stays ticked even if you later delete the
thing that earned it.

The wizard's progress dots mark where you are, distinct from what is done and
what is still ahead, one dot per screen you will actually see and no fraction
anywhere. Two of those screens, the tools step and the Sentry step, count toward
the same checklist entry, so connecting any one tool ticks both.

### [#1418] Archive and delete move to the session header

Archive, unarchive and delete used to sit at the bottom of the session rail
behind their own inline confirm and a single flat warning. They now live in a
Session actions menu in the session header, beside the editor and git actions,
and they route through the same confirm the keyboard shortcuts use, whose
warning differs for a session with a branch and one without. Two clicks to
confirm and Escape to dismiss, both unchanged.

A failed archive or delete reports inside the confirm now instead of as a toast.

### [#1422] Connect Slack while setting up

The first-run tools step offers Slack beside Linear and Jira, and connecting it
completes the setup step the same way a tracker does. That step is now called
Connect your tools, since it no longer covers trackers alone.

A connect that failed partway used to leave a Slack token in your keychain that
no screen in the app could remove. A failed connect now leaves nothing behind in
the keychain and puts the previous connection's record back, so you can
reconnect or disconnect it.

### Smaller fixes

- A run paused by the session budget offered two controls that opened the same
  budget screen, and now offers one [#1417]
- The first-run screens with no workspace to show use the same empty state as
  the rest of the app [#1420]
- Push and rebase are offered only when Goodboy knows how far ahead or behind
  the branch is [#1419]
- A remote address carrying a token no longer appears in git error text [#1419]
- `docs/concepts.md` and `docs/traps.md` now match the app that shipped [#1421]

## Goodboy v0.1.81

Goodboy reaches the board without waiting on provider detection, and the
failures that used to take the window down now leave a screen with a next step
on it.

### [#1405] The board appears without waiting on provider detection

Launch used to wait on provider detection before the board appeared, and that
cost between one and seven and a half seconds a launch. It is off the boot path
now, so the board comes up first and detection catches up behind it. A provider
Goodboy has not checked yet counts as not connected everywhere that matters, so
nothing runs on a guess.

The launch log at `~/.goodboy/boot-breadcrumbs.log` records each phase against
its own time. A log written by v0.1.80 or earlier reads shifted by one line.

### [#1407] A failure keeps the window up and shows the next step

The crash screen leads with Try again, wraps the error instead of clipping it,
and offers Report, which opens a prefilled GitHub issue in your browser carrying
the error, the app version, and where in the app it broke, with home folders
shortened to `~` on the crash screen. That text reaches GitHub as the page loads, and
it becomes an issue only once you submit the form there. `README.md` and
`SECURITY.md` now count the crash report alongside the boot log and the update
check.

A database Goodboy cannot open used to end the process before any window
appeared. The window now opens on a recovery screen that names
`~/.goodboy/data.db` and tells you to move that file aside, so the next launch
creates a fresh one.

### Fixes

- An agent row with a kind Goodboy does not recognise shows that value instead
  of taking the window down [#1407]
- The Diff lens no longer prints `0 files` above the banner saying it could not
  read the repository [#1407]
- Creating a GitHub repository checks the name and the visibility it got back
  against the ones you asked for, and a repository left behind by a later
  failure is named with its URL [#1407]
- Settings counts storage in the app's own language instead of the operating
  system's [#1407]
- The app icon carries the accent colour the app uses and the favicon the one
  the site uses, instead of a teal neither of them has [#1406]

## Goodboy v0.1.80

Goodboy opens. Every launch reaches a painted window, a folder without a git
repository is now a folder you can work in, and a lens that has not loaded shows
a skeleton instead of a zero.

### [#1397] The window paints on every launch

Five of seven launches used to show a window with a title bar and nothing in it,
and the splash never appeared even though it was wired to every boot phase. The
cause was not a slow bundle. Every database call the boot makes ran on the macOS
UI thread, so a slow query parked the thread that paints.

Those calls now run off it. The window declares its own background colour and
stays hidden until Rust shows it, so the first thing you see is Goodboy's
charcoal rather than a black rectangle, and the window appears whether or not the
web view ever runs.

When a phase takes longer than usual the splash says so and offers to restart.
If the boot fails outright, the error screen offers a retry that genuinely re-runs
it. Every launch also appends its phases and their timings to
`~/.goodboy/boot-breadcrumbs.log`, owner-only, phase and timing only, no paths and
no credentials, so a boot you cannot reproduce is still a boot you can report.

### [#1401] Create or link a repository when a folder has no git

Opening a folder without a git repository used to leave you with instructions and
no sessions. That folder is now a workspace you can use as it is, with a way to
link a code host whenever you want one. Create a new GitHub repository from inside
the app, pick public or private yourself with nothing preselected, and the app
tells you exactly what it is about to make before it makes it. Declining costs
nothing and the offer stays.

### [#1402] A lens shows a skeleton until it has loaded

A lens with no rows and a lens that had not loaded looked identical, so an empty
state could be a claim the app had no evidence for. Collections that have not
loaded now show a skeleton, and an empty state means the app looked and found
nothing.

### Fixes

- Status dots in the session rail carry labels for screen readers [#1402]
- The README no longer describes screens that are not there, and says what the
  website measures and what the app does not [#1399]
- Shipped database migrations are guarded against edits after release [#1395]

## Goodboy v0.1.79

The resolver becomes a dashboard, a run gets a spending limit you set yourself, and two counts that disagreed about your session become one.

### [#1386] Every resolver thread offers a next action

Resolver detail opens on a dashboard instead of a transcript: a run recap card on top, a lead and contextual actions per thread, and the transcript demoted to a tab.

Every thread state now offers a next action. Hints can be attached to the fix-anyway and rework actions rather than only to redo, and every lock, whether the agent is queued, running or resolved, or the thread is batched or busy, runs through one gate. A locked action shows as a disabled button with the reason. Before this, a busy or locked thread could offer nothing at all.

Run summaries go through a single codec. The orchestrator emits its done and remaining counts as JSON, and the desktop summary falls back to the older markdown when the shared parser returns nothing.

### [#1382] Set what a run is allowed to spend

A run's step ceiling was a fixed number in the code. It is now a spending limit in dollars that you set per run, from a popover on the run's meta row, in the orchestrator panel and in the workflow creation form, and you choose whether hitting it notifies you or pauses the run. The fixed ceiling is gone with it, and the limit defaults to unlimited, so a dynamic run has no automatic stop until you set one.

The orchestrator sizes its own step count from the goal and the process rather than against a fixed ceiling, and consolidates the work that is left as it approaches the limit.

### [#1390] One count of active resolvers feeds the overview and the sidebar

The session overview counted five different things and called the total comments to resolve, while the Resolve row in the sidebar counted something else. The two numbers came from separate code and could disagree, so the overview could say nothing needs you while the sidebar showed work.

Both now read one count of active resolvers: the overview says `N active resolvers` rather than describing them as comments, queued replies not yet pushed get their own line, `N resolutions ready to push`, and the Resolve row keeps a dot when something is queued but nothing is active. Pull request comments with no resolver behind them no longer inflate that count, and an unanswered comment that blocks a review still surfaces, through the pull request lens where it lives.

### [#1389] Impact Studio starts recording shipped pull requests

Nothing ever wrote the pull request cache, so the shipped pull requests panel in Impact Studio has been empty for every user since the table was added. Refreshing a session's pull request now writes to it.

Sessions record which repository they belong to, so two repositories in one workspace that share a branch name no longer have each other's pull requests and spend counted against them, and only the number, title, url, state and update time are stored, never the description. Rows are written when a pull request refreshes, so the panel fills from the first sweep after updating rather than from the archive. The paired phone still matches on branch alone, which can still misattribute a pull request when two repositories share one.

### [#1388] A failed commit surfaces as a visible error on the turn

An agent's `git commit` fails when an editor is holding the repository's index lock, and that failure arrived as text buried in the transcript. It now surfaces as a visible error on the turn, with the cause named and the turn marked retryable, for every provider that reports tool failures back to Goodboy. Gemini does not report them, so a commit blocked this way still passes quietly there.

### Fixes

- Dynamic workflow runs no longer show a "Step X of Y" subtitle, which counted against a total that does not exist for runs whose steps are spawned as they go. They show the number of steps actually spawned [#1382].
- A run stopped by its budget always surfaces the stop message, and says it in neutral wording rather than session-level copy [#1382].
- Duplicate desktop components were folded into the shared component package: the card and ghost action buttons, the icon-only copy button and its link hook, and the issue state badge, which is now the shared chip. Four hand-rolled dropdown backdrops in the Jira assignee picker, the transition menu, the pull request verdict action and the pull request switcher now go through the shared dropdown, the switcher and reviewer picker drop their re-implemented popovers, and the layering values behind floating surfaces became named tokens [#1381].
- The session overview uses the shared pane frame, two duplicated icon entries in the next-up card now come from the shared concept map, and the confirmation pill moved next to its only caller. Nothing moves on screen [#1391].
- The migration test suite stopped rebuilding a database for every intermediate version, which took six seconds and grew with every release shipped. It samples instead, still rejects a duplicate version, a gap and a filename that disagrees with its number, and gives up one detection route that started from a mid-history version [#1392].

## Goodboy v0.1.78

One sidebar for every surface, and chrome that stays where you left it.

### [#1379] One sidebar carries navigation on the board and inside a session

The left rail and the session sidebar were two columns, each with its own
header, its own controls and its own idea of where you were. Moving between the
board and a session swapped one for the other, so the workspace name, the
switcher and the hide control changed place under the cursor.

There is now a single sidebar across the board, a session, the collapsed rail
and the peek that opens when you hover that rail. It opens with the workspace
identity, the switcher and Preferences, then Board, then the session title when
a lens is open. The breadcrumb sits in the page above the lens instead of in the
top bar, and the top bar keeps the workspace identity on the board only, so the
switcher shortcut always resolves to one popover.

Integration lenses read with the tool name their sidebar row uses,
`Overview > GitHub > PR #12` rather than a generic pull request crumb, with
GitLab, Jira, Linear, Sentry and Slack at the same depth. A list view no longer
shows a crumb for an item you have not opened.

### [#1379] A workflow run carries a recap of what it has landed

Reading what a run had done meant opening its steps one by one. The
orchestrator now writes a short recap with every decision, what the run has
landed and what is still open, and the run detail shows it under the steps. It
belongs to the run you are looking at, not to the workflow, and it is rewritten
on each decision through to done or blocked.

### Fixes

- The workspace switcher opened two popovers at once when the sidebar was
  collapsed or peeking, because each state mounted its own listener [#1379]
- An orchestrator decision that never closed its marker swallowed the recap
  that followed it; the search for the decision's end now stops at the recap
  [#1379]
- Autorun, stop and retry appeared twice on an orchestrated run, once in the
  chat and once in the orchestrator panel that owns them; the chat now shows
  the next step only [#1379]

## Goodboy v0.1.77

Controls you can reach, and a board that does not claim what it has not checked.

### [#1358] Reach every sidebar control with more than one project mounted

With two or more project mounts, the sidebar's Open, Branch, Archive and Delete
controls were pushed past the sidebar's edge and could not be clicked at all.
The switcher grew a tab per mount inside a row that neither wrapped nor
scrolled, so the controls went off-surface at any sidebar width.

That row now scrolls horizontally, with a fade at each edge when there is more
to reach. With a single mount it looks exactly as it did.

### [#1363] An unfetched pull request reads as checking, not missing

At launch the board placed every session it had not yet asked GitHub about as
though the answer were already in, then moved cards between columns one at a
time as the real answers arrived. Nothing was missing from that first board;
what was on it was labelled wrong.

A session whose pull request state has not arrived now says so, in place, with
the chip slot showing it is still checking. A session GitHub could not be
reached for shows a quiet offline marker and is retried. A session that has
been checked and genuinely has no pull request reads exactly as before, and a
running agent, an error or an open question still outrank all of it.

A `gh` call that never returns no longer freezes a card for the rest of the
session: those calls now give up after a minute and the card retries instead
of waiting forever.

### [#1365] A stop mid-decision reads as stopping until it lands

Stopping a run while the orchestrator was choosing its next step showed
Stopped on the rail card and the collapsed row for as long as the decision ran,
which is the surface the stop button sits on. Those surfaces now say stopping
until the decision ends.

A stop is also no longer overwritten when the decision in flight fails or comes
back unreadable: the run stays stopped by you rather than reporting a failure
you did not cause.

### [#1366] Images in a pull request body load when you ask

An image in a pull request or merge request body showed as broken. It now
renders as a placeholder naming the host it would come from, and loads only
when you click it, one image at a time. Nothing is fetched before that click,
because loading a remote image tells whoever hosts it that you opened the page.

This covers every body the app renders that way, including GitLab merge
requests, Bitbucket pull requests and Slack threads.

### [#1362] Autorun reads as autorun everywhere

Three surfaces called it "auto" and coloured it as an error: the session
overview lane, the board card and the activity bar. All three now say Autorun
in the same tone as the toggle, and the in-app guide's colour legend matches.

Delete on a session card now sits behind a divider instead of directly beside
Archive.

### [#1364] "Nothing needs you" no longer appears while resolvers are running

The session overview could show "Nothing needs you right now" above a rail
counting live resolve work, because the two counted different things. A
resolver started without a source comment now counts on both.

### [#1361] Two removals on the security perimeter

Two Tauri commands were removed: one could return any credential from the
keychain to the interface, the other reported whether one existed. Neither
had a caller. The webview's standing
permission to reach Linear's API has been removed too: those calls are all made
outside the interface.

## Goodboy v0.1.76

v0.1.75 gave a hands-free run a stop. This one puts it in the pane you are already watching, not only in the sidebar.

### [#1349] Stop a hands-free run from the chat header

The stop existed, on the workflow row in the sidebar and on the workflow detail. The chat header, the one you actually read while an agent works, offered nothing at all during a hands-free run.

It now carries the autorun state and the stop, in the slot the manual advance button used to sit in. The same control the workflow detail already carried, same label, same confirm.

After a stop the control stays put and becomes the way back: a static run resumes from the same click, and a run the orchestrator is driving gets a Resume beside it. You are not sent back to a sidebar you had already navigated away from.

### [#1346] A run stopped mid-decision reads as stopping

Stop a run while the orchestrator is choosing the next step and the panel kept reading "Choosing the next step" until that choice landed, which its own timeout bounds at two minutes. It now reads as stopping, and waits.

It does not read as stopped. The decision has not come back, and the run is not stopped until it does.

### [#1350] Draft comments are readable in the dark theme

The draft-comment badges on the board and in the diff, and the review-requested badge beside them, used a fixed indigo that lands at 2.54 to 1 against the dark background, under the contrast floor at any size. They now use a theme-aware tone that clears it in both themes.

### [#1351] Disconnecting an integration asks first

The Disconnect button inside an integration's form removed the token and the connection the moment you clicked it. It now asks, the way the button in the studio header already did. Each integration keeps its own description of what disconnecting does, which is not the same for all of them.

### Fixes

- The stage reason on a session's overview adds the stage it belongs to, instead of a tooltip repeating the line already in front of you [#1351]
- The autorun toggle on the workflow detail says whether it is on or off, instead of reading "Autorun" either way [#1351]
- Deleting a single session asks "Delete 1 session?" instead of "Delete 1 sessions?" [#1352]
- The workflow builder, the cluster notice and the step notice all call the hands-free mode Autorun. The session overview still labels it `auto` [#1352]
- The Slack setup text now says that connecting also reads your workspace's member list, and describes the token check and where the token is kept in the order they actually happen [#1352]
- A provider Goodboy supports now reaches every list that offers one: chat, routing, budgets, onboarding and the phone companion [#1347]
- The session view menu keeps its place near the screen edge, flipping upward when there is no room below [#1348]

## Goodboy v0.1.75

Turning autorun off now stops the step in flight, raw output standing in for a summary is labeled as such, and controls that only showed on hover now show on keyboard focus.

### [#1339] Stop an orchestrated run, then resume it

The autorun toggle sits on the workflow's row, in the sidebar and on the workflow detail. Turning it off while a step is still running now asks first: "Stop this run?" Confirm, and the turn is canceled, the step in flight is marked skipped, and everything it already wrote is kept. Turning autorun off when nothing is running is unchanged, with no confirm and no extra write.

A run you stopped reads as stopped rather than "Orchestrator failed", both in the orchestrator panel and in the sidebar. Resume clears the stop, turns autorun back on and asks for the next step, rather than advancing one step and stopping again.

A stop you send while the orchestrator is choosing the next step is no longer erased when that choice lands.

### [#1337] Steps that could not be summarized are flagged everywhere

When a step's output cannot be summarized, Goodboy shows the raw truncated output in its place. Sequential steps already labeled that substitution and put a notification in the inbox with a retry action. Steps inside a cluster, a scout's branches, and parallel steps made the same substitution silently. All four now behave the same way, one notification per agent, so raw output is labeled as raw output rather than passing for a summary.

### [#1340] Hover-only controls stay visible under keyboard focus

The remove and delete buttons on chat attachments, goal attachments and provider credentials only appeared on hover. They were always in the tab order, so a keyboard user could land on an invisible control and press it. They now appear on focus, as does the copy affordance on an assistant message.

### Fixes

- Counts read "1 agent", "1 session" and "1 folder", not "1 agents" [#1341]
- The pull request pane calls linked work "Linked work" and "Completed linked work", one name where it used to carry two [#1341]
- The routing status chip reads in sentence case rather than all caps, and its label and its screen-reader label now match [#1341]
- The permission, issue, reviewer and resolver menus close on Escape and flip upward when there is no room below them [#1338]
- The stage reason and the edit-branch control on the session overview use Goodboy's own tooltip, not the browser's [#1340]
- A provider added without a routing priority is caught before it ships, rather than dropping out of the priority list unnoticed [#1343]

## Goodboy v0.1.74

Review threads carry GitHub's outdated mark, the note you send the orchestrator is kept with its decision, and a failed comment push names what broke.

### [#1330] See what you told the orchestrator

The note you type into "Not done? Say what is missing" now stays with the decision it triggered. It used to be sent to the model for that one call and then cleared, so afterwards there was no way to read back what you had asked for.

It shows up on the orchestrator's decision card in the transcript: a "your note" chip on the card head, and the note in full under its own label when you open the card, above the orchestrator's own text so the two never read as one voice. Terminal decisions carry it too, so a `done` or `blocked` verdict shows what it was answering.

Standing hints are unchanged. They persist by design, are read before every step the orchestrator decides, and have their own Clear hints control.

### [#1328] Outdated review threads carry a mark

GitHub marks a review thread whose code a later commit superseded. Goodboy fetched that fact and dropped it. Now the thread head carries an "Outdated" mark in the pull request conversation and on the resolve board, so you can tell a live comment from a stale one before you spend a resolver agent on it. Outdated threads are not hidden or collapsed and stay selected when you resolve all, so the mark tells you what to skip rather than skipping it for you.

### [#1331] A failed comment push carries its stage and a retry

Pushing a batch of resolve verdicts could fail while reading or refreshing the queue, and the only trace was a generic "an action failed in the background" row with no session link and no way back. Those failures now name the stage, say what is still queued, and link to the session. The Retry re-runs the push, which skips any reply already posted.

### Fixes

- The diff viewer and the review board dead-ended on a load error. Both now show the error with a retry in place [#1329]
- Hover-only actions on the file tree, the review lines and the diff comment rows are revealed by keyboard focus too [#1329]
- Resolver verdict and status chips read in sentence case instead of all caps [#1329]
- The reduced-motion gate on the spinning border, the pulsing border and the attention ring is pinned by a test [#1329]

## Goodboy v0.1.73

A workspace no longer needs a repository to exist first, and a failed integration list is no longer a dead end.

### [#1325] Start a workspace without a repository, then link one

Goodboy could already run a workspace with no git behind it, as plain folders, but only for people who said they do not write code. It is now offered on the developer path too, so you can start on a goal before the repository exists.

The onboarding step says what the choice costs while you are making it: plain folders, no branch, no diff and no pull requests until you link a code host. Linking one later is the control that already sits in the footer, and from that point new sessions get their own branch and worktree.

Sessions you created before linking keep working as plain folders. They are also no longer mistaken for branch-backed sessions afterwards, which is what used to let a push or a pull request start against a branch that was never there.

### [#1321] A failed integration inbox offers its retry

Open a studio, have a token expire or a request drop, and the list collapsed to a red box with the error text and nothing to click. In GitLab, GitHub and Bitbucket there was no way to try again without closing the studio and opening it again.

The retry now sits in the error itself, in all five studio inboxes and on a Linear task opened inside a session. Jira and Slack already kept a working refresh in their header; they get the same in-place control.

### [#1323] A workflow step hands over the summary it produced

A workflow step passes its output to the next one through a short summary. When that summary ran past the size the handoff allows, the whole thing was discarded and replaced with a raw head-and-tail cut of the full output, which is longer and less useful than the summary it replaced.

The summary is now trimmed to the last whole line that fits, so nothing is cut mid-line, and it says so: it ends by naming the trim and pointing at the full step output. An empty summary is still treated as a failure, because there is nothing there to keep. The "degraded handoff" marker in the transcript used to guess by matching the shape of the discarded text and could not recognise a short output at all, so within the session it now appears when the handoff actually degraded and stays away when it did not. After a restart it goes back to reading the summary's shape.

### [#1326] The merge request form keeps its submit button in view

Opening a GitLab merge request from Goodboy put the Create button inside the scrolling form, so expanding the agent options pushed it off screen. It is now pinned below the form the way the pull request equivalent already was.

### Smaller fixes

- A busy button shows a pulsing dot instead of a spinner [#1324]
- Two animated styles in the app now stop entirely when the system asks for reduced motion [#1324]
- The new-script form drops the box drawn around it, matching every other create surface in the app [#1326]
- The budget cap editor separates its threshold section with a divider instead of a border [#1326]
- The integrations menu in the footer scrolls with a fade instead of a hard cut [#1326]
- The cost colors block in the guide no longer sits with more space above it than its neighbors [#1326]

## Goodboy v0.1.72

The release now carries Linux packages, credentials there go to the system keyring, and the shortcuts answer to Ctrl.

### [#1316] Download Goodboy for Linux as an AppImage, deb or rpm

Until now a tagged build produced one thing, a macOS universal `.dmg`. The same tag now also builds on Linux and attaches three x86_64 packages to the same release: an AppImage, a `.deb` and an `.rpm`, needing glibc 2.39 or newer, so Ubuntu 24.04 and Debian 13 upward.

The `.deb` and the `.rpm` declare what they link against, read out of the binary with `dpkg-shlibdeps` rather than written by hand, so your package manager resolves the GTK and WebKit stack for you. The AppImage carries its own and needs FUSE 2 on the machine, which recent Ubuntu does not install by default (`sudo apt install libfuse2`, or run it with `--appimage-extract-and-run`). None of the three is signed, and in-app updates stay macOS-only for now, so on Linux a new version is a new package from the release page.

macOS is untouched: the same universal build, the same Apple signing and notarization, the same four assets, the same Homebrew cask. The Linux leg runs after the macOS one, passes no release body and no updater key, and goes red on its own.

### [#1317] Credentials on Linux go to your keyring

Integration tokens and provider credentials live in the operating system's credential store. On Linux that is the freedesktop Secret Service, GNOME Keyring or KWallet, so a keyring daemon has to be running before a token can be saved, and the session negotiates a Diffie-Hellman key so a secret does not cross the session bus in the clear. macOS keeps the Keychain exactly as before.

### [#1318] Shortcuts use Ctrl on Linux

Every shortcut asked for Command, which a Linux keyboard labels Super and the desktop environment mostly keeps for itself, so none of them fired. They resolve to Ctrl off macOS now, and the shortcuts screen and every hover hint show the combination you press. macOS bindings are unchanged.

One exception, and it is GNOME's rather than ours: the terminal lens sits on Ctrl+Alt+T, which GNOME takes for its own terminal, so there the shortcuts screen lists a combination that will not open it. Open that lens from the session's lens list instead.

## Goodboy v0.1.71

The window comes up while Goodboy looks for your CLIs instead of after, and a phone can now start a session from a Jira issue.

### [#1314] The window opens before Goodboy has found your CLIs

Launching Goodboy used to mean an empty desktop while it worked out which provider CLIs you have. On a machine with all five installed that was about 2.4 seconds of nothing on screen, most of it the login shell Goodboy runs to resolve your `PATH`.

That work now happens in the background, once the window exists, and the five checks run together rather than one after another, which takes them from about 2.0 seconds to about 1.35 seconds. What you see is unchanged: the splash still names the phase it is in, and the provider list still arrives filled in.

### [#1312] Start a session from a Jira issue on your phone

The mobile companion could browse issues and start a session from Linear, Sentry and GitLab, but not Jira, so a team running on Jira had nothing to open. Jira now sits with the other three: its issues reach the phone, and a session starts from one with the goal already written. Every check that guards a Linear issue guards a Jira one identically.

Asking the companion for a provider it does not support used to be answered with every issue from every connected provider instead, with no sign the request had been changed. It now refuses by name. GitHub, Slack and Bitbucket stay out on purpose: a GitHub session starts from a pull request, Slack threads are not issues, and Bitbucket has no issue tracking because Atlassian points that at Jira.

### [#1313] The Beta badge carries a support message

The Beta badge in the footer opens a popover now: Goodboy is free and open source, and one action opens GitHub Sponsors in your browser. The badge still reads Beta.

## Goodboy v0.1.70

The session tells you the truth about what it holds, and filing a bug no longer costs you the page you were on.

### [#1309] File an issue from the top bar

A bug control now sits in the top bar, between running scripts and notifications, and opens a popover that takes an issue type and a description right where you hit the problem. Close it and the draft is still there when you come back. Reset empties it, and the trigger carries a dot while a draft is waiting.

The popover's primary action opens the full form on the same draft, which is where the title, the area and the preview live. Settings keeps its entry, the command palette keeps its command, and all three land on that same form. The full form now closes and clears the draft once the report is filed, instead of showing a success state and sitting there with your text still in it, and on the direct path the created issue opens in your browser.

The issue type is a new field rather than a rename of the area, and it reaches GitHub as the first line of the issue body. Screenshots are not part of this: the app has no screen capture of its own, and there is nowhere to put an image that survives GitHub's issue renderer.

### [#1308] Read a linked Sentry issue whole in the session

A Sentry issue linked to a session showed less than the same issue shows in the Sentry studio. The session pane never fetched the issue at all, only its latest event, so the culprit, the level and the status were blank by construction.

The session pane now reads the issue itself and lists level, culprit, status, events, users, first seen and last seen. Those last four had no path to the screen anywhere in the app before this. Loading is a skeleton and a failure is a retryable error strip.

### [#1306] Link a GitHub issue to a session by hand

A GitHub issue could only reach a session by accident, through a pull request that happened to say "Closes #N". The link menu offered Linear, Sentry, GitLab, Jira and Slack but not GitHub, and the empty state asked you to link a GitHub issue while giving you no way to do it.

GitHub now sits in the link menu with the others, and the empty state carries the action it was asking for. A hand-linked issue is stored the way every other linked issue is stored, so it survives the next pull request refresh.

### Fixes

- A workflow attaching in the background no longer pulls you out of the lens you are reading, and the new run is still focused for when you open the workflows lens yourself [#1305]
- A workflow run now waits for the session summarizer, up to a minute, before reporting done, instead of flipping to complete and then being summarized again [#1304]
- Picking a model from a different provider in an orchestrator routing row or a library step form now saves the pair you picked, though a pair saved wrong before this release stays as it is [#1307]

## Goodboy v0.1.69

When something fails, Goodboy stops leaving you stuck: your message survives a spent budget, a stalled workflow says so where you can see it, and a saved setting stops disappearing.

### [#1292] Send anyway when every budget cap is spent

With every connected provider over its cap, sending did nothing you could recover from. The composer cleared itself before the send ran, the turn was refused, and the message you typed was gone from the composer, the draft and the database alike. The button that offered a way out called the same path that had already refused it, so it did nothing at all.

Your text and its attachments now come back when a send is blocked. A line above the composer says every provider is over its cap and offers Send anyway, which runs that one turn on your preferred provider even though it is over. The attachments of a message that was never sent were also being deleted from disk on the way out; they are kept now.

The same line now shows for the ordinary case too, naming where the next turn is about to go and why when a budget or a disconnected provider moves it. It appears only when routing actually moves or is blocked, and it clears itself the moment that changes.

### [#1294] Pick the fallback model for each agent role

A turn already retried somewhere else when a provider failed, but the choice was a heuristic you could not see or influence. For an authentication failure it was literally the first other connected provider you had.

Agent roles in the providers studio now take a second, optional model under each pinned role: where that role goes first when its primary choice fails. Left alone it reads Automatic and the existing heuristic runs exactly as before, so nothing changes until you set one.

The fallback carries no effort of its own and inherits the one you chose for the role. It applies to agent roles; the task models beside them keep picking automatically. It is set per workspace, not per session. A fallback pointing at a provider you have since disconnected, or at a model the catalogue does not know, is dropped and the heuristic runs instead: it never fails the turn, and it never drags the pinned model down with it.

### [#1293] Report an issue without leaving the app

Filing a bug meant leaving for a browser. Settings now has Report an issue, also reachable from the command palette. It carries the version you are running, an area, a title and your notes, then shows a read-only preview of exactly what will be sent before you send it.

With the GitHub CLI or a token that reaches the repo, it files the issue and hands back the link. Without either, it opens GitHub's own new-issue page with the fields already filled in, rather than asking you to sign in to something new.

Only four things go in: the version, the area, the title and your notes. Nothing else is read from the app, no logs, no session data, no paths. The issue posts publicly under your own GitHub account, and the form says so above the button.

The list of areas is our own choice rather than a settled taxonomy, and it will change as the app does. Screenshots are not supported: a GitHub issue body is markdown text and there is no attachment path that survives it, so the form points you at dragging one onto the issue once it opens.

### [#1291] See a blocked workflow step from the board

A workflow run stuck on a failed step was invisible everywhere except the workflow pane. The board card's action quietly disappeared, the pipeline lane said nothing, and a hands-free run stopped without a word, because the code behind those surfaces could not tell "blocked" apart from "nothing left to do".

The pipeline lane now reads Blocked at the step that failed, the board card offers Skip blocked step with a confirm, and a hands-free run that stops says so once, naming the step. The failed step still shows when an open question or a running summarizer is holding the run as well, so the board, the overview and the workflow pane agree on what happened.

### [#1295] Keep the provider you picked in a routing row

Switching provider inside a routing row's picker could throw the switch away and take the row with it. Picking a new provider fired two updates in one click, the second of them still holding the old provider, and the mismatched pair was refused and the whole saved override for that role deleted. On a role that had gained a fallback, the fallback went too.

Both routing rows now commit the provider you actually picked. A pair the registry refuses is repaired to the model's real owner rather than clearing the row, so a refusal is never answered by deleting what you saved. This also covers connecting a provider from inside the open picker, where the row could not otherwise know which provider the model belonged to.

## Goodboy v0.1.68

A budget cap now moves work before it is spent, and the cost figures stop claiming to know things they never measured.

### [#1287] Divert work at the budget threshold you set

A provider cap used to sit idle until spending passed 100% of it, and then block the turn outright. The threshold you already set for alerts now also moves work: past it, the next turn prefers another connected provider; over the cap, that provider is excluded as before.

The move is no longer silent. A turn that lands somewhere else for a budget reason writes a line into the transcript naming where it went and why, the way a provider error already did. Both cases were silent until now.

The threshold sits next to the cap in the budget studio, and it is one number doing two jobs: it raises the alert, and it moves the next turn. Spend past it still runs on the same provider when no other one has room, so nothing that used to run now blocks. Session soft caps have no threshold of their own and are unchanged.

### [#1288, #1289] See which spend was measured and which was estimated

Goodboy priced every turn with equal confidence, including the ones it had no price for. An OpenCode, OpenRouter or Moonshot turn is billed at whatever the CLI reports, or at nothing when it reports nothing, and that zero went into your spend total as fact.

The budget studio now marks each model row: `unpriced` when Goodboy holds no rate for that model and the run recorded nothing, `approx` when the figure comes from an estimated rate rather than a billed amount, and no mark at all when the price is real. Where turns went uncounted, the provider says so above its cap control, because a cap can only add up the spend it has.

An unknown Cursor model also used to be priced at the cheapest rate in the table, understating an unrecognised Opus run by roughly ten times. It now takes the most expensive rate, so a cap errs toward protecting your money instead of spending it.

### [#1285] Read what the work you shipped cost

Impact Studio reported what shipped and how long it took, with no money anywhere. It now carries a spend total for the window, the sessions that cost the most, and a figure on each merged pull request, so the run worth looking at is visible without opening a diff.

Spend attributed to a pull request is the spend of the sessions on its branch, not a per-commit measurement, and a session with nothing recorded reads as absent rather than as zero.

### [#1286] Resolve a merge request thread from the review card

A GitLab review thread could be read and replied to inside Goodboy, and then you opened the browser to tick resolve. The thread card now carries the action itself, in both directions, and the card reconciles against GitLab after every write so a refusal cannot leave it showing a state the server never accepted.

## Goodboy v0.1.67

The footer and the top bar were reorganised, and a workspace can now hold more than one code host.

### [#1277] Connect integrations from grouped footer controls

Seven integration buttons had grown to fill half the footer, in one undifferentiated row, each carrying a text label whether or not you used it. They are now three groups, split by a divider: code hosts (GitHub, GitLab, Bitbucket), trackers (Linear, Jira, Sentry), and conversation tools (Slack).

A group shows only what you have connected, as a glyph, and ends with an add control. Opening that control lists every integration of that kind with its connection state, so the ones you have not turned on are one click away instead of taking a permanent slot. A group with nothing connected labels its add control with what it offers, so a first run reads "Code host" rather than three anonymous glyphs.

In a workspace with no repository the code-host group gives way to the same "Add a repo" action as before, and Sentry drops out of the trackers.

### [#1282] Reach settings, updates and the changelog from the footer

The top bar now reports only what is happening: what needs you, what is running, today's spend, notifications, and the theme. Settings and the update control moved down to the footer, which is where destinations live. Budget, Impact and the changelog moved behind one More control beside them.

That More control carries a dot when the notes for the version you are running have not been opened, and clears it once the changelog is open with those notes actually loaded. Offline, or while the fetch is still in flight, the dot stays put rather than being spent on an error screen. Today's spend still sits in the top bar and still opens the budget studio in one click.

### [#1278] Use GitHub for code and GitLab for tickets

Connecting GitHub used to block GitLab, and connecting GitLab used to block GitHub. Both restrictions are gone, and so is the deeper one behind them: GitHub counted as connected only when the workspace's git remote was GitHub, so a valid token reported itself as absent and GitHub disappeared from the new-session issue picker on any other repository.

A workspace can now hold any mix of the three code hosts. Six connect forms also stopped claiming your token "never leaves this machine", which was never true for a token the vendor has to receive: they now say it is stored in your keychain, sent to the vendor over HTTPS, and never touches Goodboy's own servers.

### [#1279] Disconnect an integration from its studio

The disconnect button lived inside the connect form, and the connect form unmounts the moment you connect, so from the studio there was no way back out. For Slack there was no way out anywhere in the app.

Every integration studio now carries a disconnect in its header, behind a confirm, and it clears the credential from your keychain along with the workspace's record of it. For GitHub it removes this workspace's token and says so, and it never touches a system `gh` login, so it does not appear when that login is all you have.

### [#1281] Read what went wrong when a token is refused

Pasting a bad GitHub token used to print the `gh` command's own error output into the onboarding step. It now says which of six things happened, and what to do next: the token was rejected, it expired, it is missing the repo scope or an SSO authorization, GitHub is rate limiting it, the certificate could not be verified, or github.com could not be reached. Anything unrecognised still quotes what `gh` said, rather than guessing.

### Fixes

- Escape closes the onboarding wizard wherever "Skip setup" is offered, so an accidental reopen is no longer a full-screen dead end [#1281]
- "Connect a provider" is now in the command palette, the one setup step you cannot skip [#1281]
- The onboarding checklist's hide control no longer points at the sidebar for a control that lives in the top bar [#1281]
- The code-host onboarding step no longer says you can only use one at a time [#1278]
- A GitLab failure no longer poisons the pull request panel when the GitHub half succeeded [#1278]
- Review comments resolve to one pull request deterministically, instead of following whichever linked task happened to load first [#1278]
- The empty-provider nudge in the footer now respects reduced-motion settings [#1282]

## Goodboy v0.1.66

Seven hosts are connected. This release makes every one of them reachable from the footer, and makes the states they report honest.

### [#1272] Connect Bitbucket from the footer

Bitbucket shipped whole in v0.1.64 except for the way in. The footer, where a workspace connects an integration, had no entry for it, so unless you had already linked a pull request to a session there was no route to the token field.

It sits with the other code hosts now. Not connected, it opens the same connect panel as everything else. Connected, it opens the repository's pull requests, and Start session works from there. That workspace view is read only: approve, request changes, merge, decline, comment and reply stay inside a session, where they are keyed to its worktree. A composite workspace has no single repository to read outside a session, so it shows an empty state and points you back into one.

### [#1271] Pull requests carry the queued check state

A pull request whose checks were queued or still running reported as passed, so Goodboy could tell you CI was green on a run that had not started. The rollup now calls green only on an affirmative pass, reads anything it does not recognise as pending, and treats action required and startup failure as the failures they are.

Sending a pull request to the merge queue also read as plain open, with Merge still on the button, so a second click looked like the first had not worked. Goodboy now shows the real placement, "In merge queue #3", and auto-merge keeps its own wording.

### [#1273] Comment on a Linear issue from the app

Linear could show you an issue and start a session from it, and write back nothing but the description. Commenting meant opening linear.app, which is the tab this is supposed to remove.

You can now comment on an issue from the studio and the session pane, through the same composer the other hosts use, and the comment Linear returns lands in the thread you are reading. Assign and transition are still missing: both need the team and workflow state ids, which Goodboy does not read from Linear yet.

### [#1274] Popovers open above full-page surfaces

Notifications and the workspace selector did nothing visible while an integration studio, a studio page or settings was open: the popover was opening a layer too low, behind the page.

Layering is a named scale now rather than four numbers that happened to agree, so a studio, a popover, the command palette, a tooltip and a toast each know where they stand. The four popovers are wider and taller, and their scroll fade matches the surface it sits on. Workspace settings moved out of the workspace popover onto the workspace row, where settings that apply to every session are visible without opening anything.

### Fixes

- The board control in the collapsed session rail was grey where its expanded twin is tinted, and sat in a shorter box than the Overview row beside it. It now shares both [#1275]
- Clicking the pull request card in a GitHub session did nothing when that card was the pull request already selected, which is the usual case. Clicking it now opens the review studio, and the row says which of the two it will do [#1275]
- Plans put its "consumed" toggle inside the empty state, while workflows, agents and resolve all put it in a row underneath. Plans now matches them, with active plans and without [#1275]

## Goodboy v0.1.65

Slack is the seventh host, and the first conversation Goodboy can hold. Read the thread here, answer it here, and turn it into a session.

### [#1249, #1250, #1261] Slack, from the thread to the session

Goodboy could hold an issue, an alert and a pull request. It could not hold the conversation the work actually started in, so the one place a task is most often born was the one place you still had to go and look. Slack closes that.

Connect a workspace with a bot token from your Slack app. Goodboy checks it against Slack before it stores anything, tells you the five scopes the bot needs, and keeps the token in your operating system keychain. From the app footer, a Slack studio opens on the channels the bot has joined, then the threads inside them, then the whole thread rendered here: avatars, author names, and Slack's own markup translated for reading. Not a preview and not a link out.

What you can do to it: reply in the thread, and react to any message. A reply posts as the connected bot rather than as you, and the line above the box says so before you send. Replies go out as plain text. A control that cannot fire stays where it is and says why.

Where it takes you: Start session from thread opens a session with the goal written out of the conversation and the branch named after it. Pasting a Slack permalink into Link work does the same, and the thread then gets its own lens in the session rail, so the conversation sits beside the diff and the checks instead of behind them.

The limits, stated plainly. Public channels only, and only the ones the bot has been invited to: no private channels, no direct messages. Each channel reads its most recent 200 messages, so an old thread in a busy channel will not appear and there is no load more. The studio reads the first 12 joined channels per refresh and says so under the list when you have more. Outgoing replies are not translated back into Slack's markup. The connection is per workspace, because the company layer this belongs to is not built yet.

The honest part: none of this has run against a real Slack workspace. Every call is contract-tested against fixtures built from Slack's documentation, which proves the requests agree with the docs and proves nothing about the docs. Worst first, `auth.test`, which the whole connect flow rests on, and whether a bot carrying exactly the five scopes Goodboy asks for satisfies every call. Then the shapes of `conversations.list`, `conversations.history` and `conversations.replies`, which every channel row, every thread row and the thread itself are decoded from. Then whether a bot-authored reply actually threads under its parent instead of landing at the top of the channel, which is the riskiest single claim in this release. When a shape does differ, the pane shows Slack's own error name, `missing_scope: channels:history`, instead of an empty list that tells you nothing. Try it, break it, send the error back.

### [#1247] Workflows read newest first, and say when they started

The workflows lane listed runs oldest first while the agents lane and the resolve lane both listed newest first, so the run you just attached was at the bottom of the one lane where you went looking for it. Workflows now matches, using the same comparator the other two already use.

Each card also carries when it was attached, on a scale that degrades as it ages: `5m ago`, `3h ago`, `yesterday`, then `2 aug`, then `12 dec 2025` once the year has turned. It is GitHub's own timestamp behavior, relative while it is fresh and an absolute date once it is not, and `yesterday` is a calendar comparison, so a run from 22:00 still reads as yesterday at 01:00. The same scale replaced the bare dates in the GitHub, GitLab, Jira and Bitbucket inbox rows, where a five minute old item used to read as a plain date with the recency thrown away, and it retired two hand-rolled copies of the same idea under the permissions views.

The column the date comes from already existed and was already being written. It had been left out of the query that reads a workflow run, so nothing could reach it.

### [#1248] The Moonshot mark is the real one

The Moonshot AI provider shipped in v0.1.63 with a stock crescent moon, which is not the company's logo. It is now the vendor's own mark, taken from their published branding files, drawn to match every other provider mark in the app: one shape, one color, legible at 12 pixels. The provider color went with it, from an invented teal to the blue the vendor uses inside the mark itself.

### Fixes

- [#1247] The workflow reorder arrows moved cards the wrong way once the lane was flipped. They now move a card the direction the arrow points, and the boundaries disable at the ends you can see
- [#1247] Reordering workflows restamped every run's creation time to the moment you dragged it. It carries the original through now, which mattered the moment a card started showing it
- [#1247] Auto-run workflows advanced in whatever order the list happened to arrive in. Scheduling no longer follows display order, so several eligible runs still advance oldest first

## Goodboy v0.1.64

Bitbucket is the third code host, and the first one that arrives whole in a single release: read the pull request, review it, vote on it, merge it, and turn it into a session, without a browser tab.

### [#1241, #1243, #1245] Bitbucket, end to end

A Bitbucket pull request used to be a link Goodboy could not read. Now it is an object in the workspace. Connect a Bitbucket Cloud workspace with your account email and an Atlassian API token, and the `pr` lens starts finding the pull request that belongs to your session's branch.

What you see: the pull request in full. Number, state, title, the description as markdown, the source and destination branches, the changed files as a real diff, the build statuses, and the review conversation with each comment's author, age, and the file and line when it is inline. The checks tab opens with a line in plain words, "2 failed, 1 in progress", instead of a row of icons to decode. GitHub's checks tab got that line too.

What you can do to it: approve, revoke your approval, request changes, withdraw that request, comment, reply on a thread, merge, and decline. The vote state reads as a sentence above the buttons, "You approved this pull request. 2 approvals, 1 change request so far". Merge and decline ask before they fire, because they are the only writes here that cannot be undone. A control that cannot fire stays where it is and says why in its tooltip, rather than disappearing.

Where it takes you: Start session on any pull request opens a session with the goal and the branch name seeded from it, and the pull request linked back. Pasting a `bitbucket.org/{workspace}/{repo}/pull-requests/{id}` URL into Link work does the same.

Bitbucket did not get a lens of its own. GitHub and GitLab already share the `pr` lens with a host switcher, so Bitbucket joins them as the third tab, and the tabs only list hosts that actually have something to show.

The limits. Bitbucket Cloud only, no Server or Data Center, which runs a different API. No Bitbucket issues: Atlassian's issue tracker is Jira, and Jira shipped last release. No reopen, because Bitbucket has no reopen verb, so a declined pull request is declined. No merge strategy picker: the merge is sent without one so your repository's own default applies. Goodboy finds Bitbucket work only through the workspace connection, not by reading your git remote. The mobile companion cannot see Bitbucket.

The honest part: none of these calls has run against a real Bitbucket workspace. Every endpoint is contract-tested against fixtures built from Atlassian's documentation, which proves the request shapes agree with the docs and proves nothing about the docs. Two places to watch. The auth scheme is Basic with an Atlassian API token, which is where Atlassian says Bitbucket is heading as it retires app passwords; if a scope still wants an app password instead, every call answers 401, and the error names both schemes so you can tell which one you have. And the change request verb is the least certain path of the six: its hyphenated URL is an assumption, so a workspace on an older API surface could answer 200 without recording the vote, leaving the summary saying you have not voted after a write that reported success. If the pull request list comes back in a shape the docs did not describe, the pane is simply empty and none of the tests will have caught it. Try it, break it, send the error back.

### [#1242] One comment thread, five hosts

Every integration that renders a comment thread had hand-copied the same avatar, header and card. When Jira shipped last release it reused the shared composer and, in the same change, copied the note card and header byte for byte from GitLab. Bitbucket was about to become the sixth copy.

The note is a primitive now. One avatar, one header, one card, one composer, used by GitLab, Jira, Linear, GitHub and Bitbucket, with each host mapping its own fields onto them. Five avatar copies became one, and the three leftover composers were retired onto the one that already shipped. A broken avatar URL now falls back to the author's initial everywhere, which previously only happened on the review surface.

### [#1239] About 1,300 lines of dead code, gone

`GithubCard` and its fourteen files were an entire tabbed pull request view with no consumer: the live path has been a different component for a long time. It survived every cleanup because the repo's unused-file check treats test files as entry points, so its own tests kept it reachable. Five pieces of it were genuinely in use and moved out first, then the rest went.

### Smaller fixes

- [#1240] The GitLab approve button no longer vanishes when the approval state fails to load. It stays where it is, disabled, with the reason in its tooltip, and it now respects whether you are allowed to approve at all
- [#1240] Leaving the plans lens or the GitHub issue lens and coming back shows the list again instead of silently reopening whatever you last had focused
- [#1240] The mobile companion's issue lookups are now checked for completeness by the compiler, so a provider added without its own handling cannot quietly query GitLab instead
- [#1240] The workflow gate message on the session overview comes from the same place as everywhere else, so it cannot drift
- [#1244] A provider union and an exhaustive switch landed in separate pull requests and left the build broken between them, which this closed

## Goodboy v0.1.63

Jira is the fifth host Goodboy reads, and the first one you can assign and transition from without opening a browser tab. Moonshot joins the provider list with Kimi K3, and the Plans lens finally works like every other lens.

### [#1233, #1236, #1237] Jira, end to end

A Jira ticket used to be a URL you pasted somewhere. Now it is an object in the workspace. Connect a Jira Cloud site with your account email and an API token, and the left rail grows a Jira row next to Linear, Sentry and GitLab.

What you see: the issue rendered in full, through the same page anatomy every other host already uses. Key, summary, description, status, type, priority, assignee, reporter, labels, dates, and the comment thread. Jira's rich text is converted to markdown on the way in, and the nodes we do not model flatten to their text rather than disappearing.

What you can do to it: comment, assign or unassign, move it through its workflow, and edit the description. Assign and transition are the first of their kind anywhere in Goodboy, since no other connected host has ever had them. The move menu is built from the transitions Jira reports for that one issue, never from a fixed list of statuses, because every Jira project carries its own workflow. When the workflow cannot be read the control stays where it is and says why, instead of disappearing.

Where it takes you: Start session on any issue opens a session with the goal and the branch name already seeded from the ticket, and the ticket linked to it. Pasting an `atlassian.net/browse/KEY` URL into Link work does the same.

The limits. Jira Cloud only, no Data Center or Server. API token, no OAuth. One project key per workspace. Assignable users come back one page at a time, so on a large project the filter box searches the first page. A transition that needs a screen is offered and attempted plainly, and Jira's answer is shown as it comes. The mobile companion cannot list or create sessions from Jira issues yet.

The honest part: none of these calls has run against a real Atlassian site. Every endpoint is tested against fixtures built from Atlassian's own documentation, which proves the request shapes agree with the docs and proves nothing about the docs. If the issue search behaves differently from its documented shape, the inbox will be empty and none of those tests will have caught it. Try it, break it, send the error back.

### [#1235] Moonshot, with Kimi K3

Moonshot is a provider in its own right, not a row in someone else's catalogue. Its own connect flow, its own key, its own mark in the picker. Kimi K3 shows up everywhere a model is picked, with the full effort ladder.

It sits in the mid cost bracket, priced per token the same as Sonnet 4.5, and it is weighted so automatic routing can reach for it on mid-tier work without ever displacing the models that carry the code roles. A test now pins that band, so the next model added cannot quietly outrank them.

Unverified here too: the model id comes from opencode's registry and has not been resolved against a live Moonshot account.

### [#1234] Plans reads like every other lens

Plans had a grammar of its own. Landing on it silently opened the last plan you happened to create, and the rest lived behind an Other plans button that slid a resizable panel in from the right, with its own close control. Nothing else in the app worked that way.

It works like workflows now. No active plans shows an empty state, with the consumed ones behind a count you can reveal in place. Active plans show as a list. Clicking one opens it as a subpage with a breadcrumb and a back button. The right-hand panel is gone.

Two things that were quietly broken are fixed by the same change. Clicking a plan chip in a transcript while already on the Plans lens did nothing at all, and neither did clicking Plans in the breadcrumb while a plan was open. Both read the store once at mount and never again. Both work now.

### Smaller fixes

- [#1237] The Jira comment box says plain text, because that is what Goodboy sends, and markdown you typed would have been stored literally
- [#1237] Acting on an issue refreshes the row in the list beside it, so the detail and the list cannot show two different statuses at once
- [#1237] Switching issues in the inbox right after a write no longer paints the previous issue's title under the new issue for a frame
- [#1236] The onboarding tracker step offers Jira as a live choice instead of a greyed-out badge
- [#1236] Connecting only Jira completes the tools step of the onboarding checklist, which used to need Linear or Sentry

## Goodboy v0.1.62

Click a linked issue and you land on that issue, not on a list of them. The review thread behind a resolver reads in the chat card, and a workflow step that refuses to start finally says why.

### [#1228] A linked Linear, Sentry or GitLab issue opens focused

Clicking a named linked object from Linked work or from the pull request pane opened its provider lens on the full inbox, with nothing selected. You clicked one issue and got the list. GitHub was the only source that had a focus slot, so it was the only one that landed where you pointed.

The three other sources have one now. A click carries the provider and the external id into the store, and the pane behind the Linear, Sentry and GitLab lenses opens that task's detail instead of the list. Opening the same lens from the rail still shows the list, because the focus clears the moment you change lens, so nothing you clicked earlier is waiting for you the next time you go looking.

GitHub goes through the same action for symmetry, which fixes a smaller thing on the way: a session with two linked GitHub tasks used to always open the first one, and now it opens the one you clicked. A linked pull request chip inside a Linear issue routes to the pull request in the app rather than to a browser tab, and falls back to the browser when the session does not track that pull request or when a studio overlay is covering the surface it would navigate to.

### [#1227] The review thread reads in the chat card

When a resolve fans out, the card in the transcript listed each review thread by title and offered a button that left for a browser tab. The thread body was already in memory, fetched with the pull request detail, and the card showed none of it.

The card now docks the real thread, collapsed, and opens it in place with the comment bodies, the authors and the resolved state. It reuses the same thread view the pull request conversation renders, so the two agree. When the pull request detail has not loaded yet, or the thread is not among the ones loaded, the card falls back to the summary it always showed with an honest link out. The resolver lane's jump to a source comment now also matches its way back to a thread in the app before falling back to the browser.

Reading is all this ships. Replying and resolving from the docked thread stay where they are, in the queue that batches them, because moving them is a separate decision.

### [#1230] A workflow step that will not start says so

The advance button re-read the gate from the database, got refused, and showed nothing: the button reset, the run stalled, no message. The rejection had no catch anywhere along the chain, so it landed nowhere. This has now been the same failure twice.

A refused advance raises the notification that was already written for it, addressed to the session, and the skip-a-stuck-step path got the same treatment. Underneath both, the app now has a global handler for a rejected promise that nothing caught, so a failure with no home surfaces instead of vanishing. Expect to see failures that were silent before.

Two engine surfaces stopped lying while we were in there. One unanswered question from a free agent used to block every workflow run in the session, because a question with no run attached matched every run; only a question belonging to a run blocks that run now. And the next-step badge recomputed its model from your current preferences while the run used the model frozen when the agent was spawned, so changing a preference mid-session made the badge show a model that was not going to run. The badge reads the frozen value, on both the chat strip and the workflows list.

### [#1231] Answer chips are in English

A yes-no question from an agent rendered its two answer chips in Italian. The fallback that generates them when a question ships no answers of its own, which is most of the time, was written with Italian words in it. They read `yes` and `no` now, and the question patterns that trigger them are English only.

Completed work on an integration lens also folds behind a count instead of listing every closed issue inline, matching how the workflows lens has always handled its finished items.

### Smaller fixes

- [#1226] Opening the diff from a resolver lands on a fresh view instead of whichever commit the previous resolver was looking at
- [#1229] A resolution that failed to push loads with the session instead of waiting for you to visit the overview first, so the resolve lens shows its pending push and its rail marker without a detour
- [#1229] A resolver that fails to start reports it, rather than failing silently
- [#1231] The kind an agent gets assigned no longer prints a warning to the console in release builds

## Goodboy v0.1.61

A linked GitHub issue opens inside the session now, from every place that lists one. A plan run that gets held back says so instead of doing nothing, and a resolver verdict survives a restart.

### [#1223, #1224] Linked GitHub issues open where the work is

A GitHub issue linked to a session was the last integration object that sent you to a browser tab. Linear, Sentry and GitLab already routed theirs internally. The GitHub issue view had been write-complete for a while, comments and description edits included, but the only way to reach it was one tab inside the GitHub studio, so every other surface fell back to a link.

There is now a GitHub issue lens, and every entry point goes through it: the linked issues parsed from a pull request body's "Closes #N" lines, the work items on the pull request pane, and the linked work list on the session overview. The lens takes an issue number directly, so an issue mentioned by a pull request opens even when nothing links it to the session as a task. In the session overview, the two lists that used to disagree with each other now behave the same way.

Two labels stopped lying while we were in there. The resolver thread card said "Open on GitHub" for a click that never left the app, and the pull request pane said "Open in code host" for a button that opens the create-PR panel in place. The changelog's release view dropped its "Open on GitHub" button, which duplicated a body already rendered underneath it.

One entry point stays external on purpose: the issue links preview inside the create-PR form, because navigating away from a half-written pull request would discard the draft. Assigning an issue and moving its status are still not built, on any source.

### [#1220] A plan run that is held back says so

v0.1.60 moved the open-question gate into the engine, and the plan run path was never wired to it. Pressing Run plan with an unanswered question in the session did nothing at all: no run, no error, no message. The rejection had nowhere to land, because the app has no global handler for one.

The plan run now goes through the same wrapper the workflow paths use, so a blocked run raises the notification that was already written for it. The pipeline lane on the session overview carried the identical unguarded call, unreachable today but one refactor away from repeating this, and it is guarded now too.

A held-back run also stops reporting itself as started. The wrapper swallowed the refusal but the caller still returned an agent id, so an "Implementer started" toast fired for a run that never began, right underneath the warning saying it had not. The same false announcement on the auto-advance path is gone as well.

### [#1221] A resolver verdict survives a restart

A queued resolution stored its verdict only in memory. Restart the app before pushing, and the verdict was gone: push-all read nothing, found the reply had already been posted, did nothing about the thread, and deleted the row on its way out. The review thread stayed open on GitHub and disappeared from the pending queue with no notice.

The verdict is now written with the row. Where the thread came from an agent's settlement, it is carried through directly. Where it came from a single-thread resolve, it is derived from what was actually posted: a commit means resolved, a stated reason means wontfix, a reply on its own means analyzed, and a resolve that posted nothing records no verdict rather than inventing one.

This also fixes the display it fed. A queued thread used to read as open after a restart even when it carried a real verdict, because the same missing value was standing in for one.

### Smaller fixes

- [#1222] The session goal editor keeps what you wrote when you close it. Escape and Cancel used to wipe the draft outright, and an unsaved draft now carries a marker next to the trigger
- [#1222] Editing the goal field directly no longer leaves a stale expanded draft behind that a later save would write back over the newer text
- [#1222] Six performance logs stopped printing to the console in release builds

## Goodboy v0.1.60

GitLab stops being a read-only mirror: the merge request conversation, its approvals, and issue comments all live here now. The open-question gate moved into the engine, and a retried resolution no longer posts the same reply twice.

### [#1215] The merge request conversation, and the actions on it

Goodboy could already post to a GitLab merge request and never show you what it posted. `gitlab_create_mr_discussion` and `gitlab_create_mr_note` shipped wired only into the review publish flow, so an agent could leave an inline discussion you had no way to see without opening gitlab.com. The merge request detail rendered three things: state badges, the description, and a merge button.

There is now a Conversation tab. Threads render their head note and replies, with the file and line when the discussion is anchored to a diff position, and a resolved badge when every resolvable note in the thread is settled. GitLab system notes are filtered out and the count reported underneath, so "changed title from X to Y" does not bury the review. An Approvals row shows how many approvals are in, how many the project requires, and who gave them.

From the same panel you can reply inside a thread, post a standalone note, approve or revoke your approval, close, reopen, and toggle draft. GitLab models draft as a title prefix, so the toggle rewrites the title and handles the `[Draft]`, `(Draft)` and legacy `WIP:` forms. Every action reflects its result without a manual refresh, because the command returns the updated merge request and the panel adopts it.

Still ahead: resolving a thread from the app, emoji awards and suggestions, and anchoring an existing discussion inside the diff viewer. There is no polling. Instances without the approvals endpoint hide the row rather than taking the panel down, which also means their approval rules are not shown.

### [#1218] Comment on and edit a GitLab issue in place

A GitLab issue showed its title, description, and state, and nothing else, while GitHub issues already took comments and description edits. Both GitLab issue surfaces now carry the same tabbed layout as the merge request panel: notes render oldest first with the composer at the bottom, system notes filtered and counted the same way, and the description is editable inline through the same editor the other issue sources use.

### [#1214] The open-question gate moved into the engine

v0.1.59 closed three manual bypasses one call site at a time, but the gate still lived in the callers, so every new entry point could forget it, and one already had: the mobile bridge reimplemented next-step selection and activated a step with no gating at all, so a phone tap could force a run past a question the desktop blocks on.

Starting a pending step now refuses by default when its workflow run has an unanswered question, and only an explicit bypass gets through. Four call sites carry that bypass, each one a start the operator already confirmed. Every refusal reaches you rather than disappearing: the orchestrator records the block and the panel asks for an answer, the mobile bridge returns the real reason instead of a generic failure, and fire-and-forget starts raise a notification. Forcing a skip past a blocked step now carries that decision into dynamic runs too, where it used to be dropped.

One related fix on the same path: a stuck step could be force-skipped from the sidebar for a session you had never opened, because the check read in-memory turn state that is only filled in for the session on screen. It now reads what the database says first.

### [#1216] A retried resolution posts its reply once

Resolve posted a reply and then resolved the thread with nothing tying the two together. If the resolve failed after the reply had already landed, the queued row stayed put and the UI invited a retry, which posted the identical comment again, compounding every time. A resolution now records that its reply went out before it attempts the resolve, so a retry skips straight to resolving. The ad-hoc single-thread path had no queued row to record against, so it persists one first.

Three more on the same path: the push-all summary only counts a comment when one actually went out, the outcome dispatch is exhaustive so a new outcome cannot fall through it silently, and a resolver turn that fails now says so instead of failing quietly. Two resolvers can no longer start at the same time, and the hand-off to the next resolver in a chain still runs.

### [#1217] Review drafts stay on the pull request they were written for

Publishing a review selected every draft in the session and never checked which pull request it belonged to, so drafts staged against one PR could post onto another. v0.1.59 opened a second place to publish from, where the target and the drafts could disagree. Drafts are now matched to the resolved target, and the ones that belong elsewhere stay where they are and are reported rather than posted.

### Smaller fixes

- [#1217] Deleting a provider API key or removing a budget cap asks first, and names what it is removing
- [#1217] Switching agents no longer carries the previous agent's diff jump and merge dialog over
- [#1217] Spawning from the composer no longer pulls you into the chat view
- [#1217] A disabled Run control keeps its tooltip, so it can say why it is disabled
- [#1217] The questions pane shows a skeleton instead of flashing "no open questions" before it has loaded, and the pull request pane has a loading skeleton on first fetch
- [#1217] The companion setup reports a failure in words instead of printing the raw exception
- [#1217] The link-issue form shows its error in the footer, where the other forms put theirs

## Goodboy v0.1.59

Approving a pull request and replying to an issue both happen here now, a queued resolution never closes a thread nobody settled, and a workflow stops walking past a question nobody answered.

### [#1209] Approve or request changes from the pull request panel

The GitHub pull request panel rendered the whole PR and could merge, close, reopen and toggle draft, but it had no verdict control, so approving meant leaving for a browser tab. A Review action now sits in the same bar: approve, request changes, or comment, with an optional summary. It shares in-flight state with the other writes, so nothing else fires while a review posts, and it is hidden on merged and closed PRs where a verdict means nothing. One thing had to be fixed before it could ship: the publish path resolved its target from the session's first linked pull request rather than the one on screen, so in a session with more than one PR a verdict would have landed on the wrong one. The panel now passes the PR you are looking at. Note that submitting a verdict also publishes any review drafts staged in that session, which is how the publish path already behaved.

### [#1210] Read and write a GitHub issue conversation in place

A GitHub issue showed its title, state and description and nothing else. Its conversation was invisible, and no issue in the product had a composer at all. The issue detail now carries a Conversation tab with the full thread (author, date, markdown body) and a composer at the bottom that posts back to GitHub and reloads the thread. When a post fails it keeps what you typed and shows what GitHub returned. This is the first issue comment you can write from inside Goodboy. Linear, GitLab and Sentry issues stay read-only for now.

### [#1211] A review thread never closes on a verdict nobody gave

A queued resolution carrying no verdict was read as a fix, so the thread was resolved on GitHub. Every row written before the verdict column existed carries no verdict, so this was reachable rather than theoretical. An unknown verdict now posts its reply, leaves the thread open, and says so in the toast. Three more fixes on the same path: a batch that hits an error keeps going instead of abandoning every thread after the first one and still refreshes what it did close, a rejected push no longer marks items failed that never needed the push, and the three paths that delete queued resolutions can no longer run at the same time and post the same comment twice.

### [#1212] A blocked workflow says so at the button

The open-question gate stopped a workflow from marching past a question nobody answered, but enforcing it was left to each caller, and three manual start paths walked around it. Both run start buttons now carry the blocked state at the action itself and route through the same confirm the next-step action already used, so starting anyway is a deliberate second click. Starting a step agent refuses an unconfirmed start of a blocked run instead of relying on the caller to have checked. Engine-level enforcement, where the gate lives inside the store action rather than the buttons, is still ahead.

### Smaller fixes

- [#1208] A linked GitHub issue opens the issue instead of landing in the pull request pane
- [#1208] External links go through one shared open path rather than raw anchors that a webview may not honor

## Goodboy v0.1.58

Deleting a session no longer leaves an orphaned worktree behind, a new Storage section lets you see and reclaim what archived sessions cost on disk, the issue-to-PR loop closes on GitHub and GitLab alike, and Linear and GitLab issue descriptions get the same in-app editor GitHub already had.

### [#1202] Deleting a session cleans up its worktree, every time

Deleting a session could fail with "Directory not empty" when a dev server was still running inside its worktree: git de-registered the folder anyway and it stayed on disk forever. Closing a session now kills every process in its terminal session, not just the shell, waits for the terminals to close before touching the filesystem, retries the removal and falls back to deleting the folder directly if it still won't budge, and reports the path if it truly can't. On startup, folders git or the app lost track of are found and offered up for cleanup, never removed automatically.

### [#1203] See what archived sessions cost on disk, and reclaim it

Settings gets a Storage section, above the danger zone, showing the database size and how much archived sessions' transcripts and worktrees add up to. Two explicit actions, each confirmed twice: prune archived transcripts (deletes their `turn_events` rows and vacuums the database so the file actually shrinks; the chat view of an unarchived session comes back empty, though the session's own messages stay in the database) and remove archived worktrees (drops the folders and keeps the branches, so a worktree can be recreated later). Nothing runs on a timer, nothing runs automatically.

### [#1205] The issue-to-PR loop closes on GitHub and GitLab

An issue linked to a session after its pull request was already open never got a `Closes #N` line, so it never auto-closed. Linked issues now get a "Link issue" action that adds the reference to an already open PR. On GitLab, a work item now also completes when its merge request merges, matching the behavior GitHub already had.

### [#1204] Edit a Linear or GitLab issue description in place

GitHub issue descriptions became editable in-app in the last release. Linear and GitLab issues now get the same editor, writing straight back to the provider.

### [#1200] A resolver's verdicts survive a restart

Restarting the app used to wipe a resolver's decisions on a review thread, and the "no verdicts" warning would blame the agent for threads it had actually resolved. Verdicts are now rebuilt from the session transcript on load, so a restart no longer loses them.

### Smaller fixes

- [#1201] The "update available" chip pulses three times, then rests, instead of forever
- [#1198] Spawning a resolver shows a status dot instead of a spinner

## Goodboy v0.1.57

One visual grammar across every screen, a provider you connect in one click, diffs side by side, and the round where a workflow's orchestrator stopped hiding what it decided.

### [#1174] One grammar for every lens

The integrations lens, the inspector and the workflows lens had each grown their own way of drawing a header, a row and an empty state, so the same idea looked different depending on where you found it. They now share extracted primitives: agent cards come down to three tiers, the explore tree is a tree again, history stops crowding the present, and a pulsing dot means something is actually running rather than decorating a finished card. Creating something no longer yanks you somewhere else, and navigation is an explicit choice instead of a side effect. The theme toggle is back in reach, prose in a list has one answer, and the resolver panel is readable: replies follow a contract, comment previews stop showing their raw source, and control markers no longer reach the screen.

### [#1175] One rhythm for every pane, one click to connect a provider

Every pane measure is centred inside its surface, the chat header lines up with the transcript, the workflow builder and the provider studios sit on the shared rhythm, each region has exactly one scroll owner, and every studio panel has a real heading. Connecting a provider used to mean a terminal and a copy-pasted command: it is one button now, backed by a per-provider state machine that probes real auth, injects its own login env, opens the most auth-shaped URL it sees (never a docs link, and never an unsafe one), reads the URL across PTY chunk boundaries, and keeps probing after the login process exits. The inbox is told when a provider connects. Dates and money are formatted at one pinned locale and one precision, so the same number reads the same everywhere, and a GitHub or GitLab issue opens in full inside the session pane.

### [#1177] The orchestrator says what it decided, and who decides next

The run pill contradicted the strip, the card said "running" three times, and a run stuck on a failed step stayed frozen. The strip is rebuilt around a derived state ladder, a run gets a generated title and can be renamed from its header, lifecycle actions live in the detail header, and open questions surface even under autorun. Spend is charged to the run that made the decision rather than a faked turn, with the orchestrator's own telemetry kind, and a run records why it stopped instead of leaving you to read it off the copy.

### [#1179] One detail grammar, one diff geometry

The GitHub, Linear, Sentry and GitLab detail panes each carried a right-hand column that squeezed the content and left the labels misaligned; the properties now live in the header band as one grid, which is also what aligned the studio and session panes. The split diff had columns sized by their content, so every file came out a different width with stray horizontal scroll: both sides are exactly half now, rows wrap, and the layout is identical from file to file. The `@@ -15,15 +16,15 @@` hunk header is replaced by what it actually means, `Lines 16-30 · in export const FlowProvider`.

### [#1178] A resolution reply has a shape

A resolver's reply on a review thread is now wrapped by the app itself: the verdict, your explanation, and the resolution with a link to the commit that carries the fix. The model writes only the middle, so nothing states the outcome twice.

### [#1180] Fable stays at the top, off the coding roles

A workspace that pointed a coding role at another provider's model could be substituted onto Fable when the run landed on Anthropic, because the substitution picks the strongest model in the same cost tier and Fable outweighs Opus. It still does, and the escalation paths that depend on that ordering are untouched. Fable is marked as a thinking model instead, and the substitution skips it for anything but a role that only thinks.

### [#1181] The pull requests a session actually has

The session's code-host pane offered one CTA, "open in code host", even when the session had a pull request. It lists every pull request on that branch now, with its state, the one you are reading marked, and a click to switch between them.

### Smaller fixes

- [#1174] Reaching a resolver's diff no longer needs the inspector, and the shortcut stops claiming a file while it is still loading
- [#1175] The overview skeleton matches the pane that replaces it, and the issue inbox skeleton no longer grows unbounded
- [#1177] A step summary gets a 60s budget and its child is killed on timeout, with the retry running against the original output
- [#1177] Toasts moved to the top right, under the bell, and stay above the panels they warn about
- [#1179] A refused model pick is notified instead of silently ignored
