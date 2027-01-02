# Search and navigation

Find any session, message, plan or action, and reach it from the keyboard. The sidebar holds your places and your sessions, and **⌘K** and **⇧⌘F** cover everything else.

### Places rail

Move between your places from the rail on the left, in one even column, with setup at the foot. Hover a place to read what it's for.

#### The sidebar

- **New session** sits first, under the name of the workspace. A dot marks a draft waiting there.
- **Home**, **Board**, **Tasks** and **Chat** are your work: what waits for you, your sessions, what your tools send you and a quick question.
- After a small space, **Mail**, **Team** and **Calendar** are your people and your time. **Workspace** follows after another one.
- Your sessions come next, the pinned ones first. [Switch between tasks](switching.md#sessions) covers the list.
- At the foot sit **Accounts**, **Settings** and your name. When an update is waiting, an **Update** mark sits above your name.
- **Impact** opens from **This month** on the Workspace page, or from the **Spend** card on Home.
- An amber number on **Board** counts sessions that need you. A dot on **Tasks** marks new tasks. The number on **Team** counts the threads that wait for you, with a dot when one is new.
- Hover a place to see its key: **⌃1** to **⌃8**, **⌃9** for **Mail** and **⌃0** for **Team**.
- After an update, a note at the foot of the sidebar can say what moved. **Close this note** hides it for good. If your saved layout cannot be read, the default one starts and the note says so.
- **Reset panel layout**, in the menu bar and in **⌘K**, shows the sidebar, leaves one session on the page and puts the panels back where they started. Undo in the toast brings your layout back. It leaves sessions, branches and data alone.

**⌘B** hides the sidebar, and its right edge drags to resize it. The **?** at the top of a page opens Help, with the guide, what's new, the shortcuts and a way to report a bug.

#### Session pages

A session opens on its Overview, with its title, **New** and **⋯** above the page tabs. The tabs are **Overview**, **Runs**, **Artifacts** and **Context**, and Runs and Artifacts show counts. A question waits under **Needs you** on the Overview.

- The **Context** tab holds a **Projects** card that folds each folder and branch, and a **Linked** card with the work linked to it.
- Click a branch's pull request icon to open its Branch page, with the tabs **Pull request**, **Changes**, **Comments**, **Checks**, **Commits** and **Runs**.
- The **⋯** menu has **Rename**, **Pin session**, **Archive** and, while an agent works, a stop.

A branch, an artifact or a run has one back button in place of the tabs. It names the page it opens, and **Esc** does the same.

#### Ask about this session

**Ask about this session**, from **⌘K** or ⌘L, opens the Ask panel beside the page. A suggestion under **Try asking** asks at once and never fills the field, so type in the field if you want to write a question first.

#### Tools

**Terminal**, **Browser**, **Monitoring**, **Ask** and **Fido** sit at the bottom right of the window, on every page. Hover a tool to see what it does and its shortcut, and click it to open it beside the page. An open tool stays open as you move between pages.

- When you open more tools they share the space in columns of two, each in its own card.
- Drag a tool by its head to place it above, below, left or right of another, or onto its head to merge it as a tab.
- **F6** moves between the page and the panels, and **⌘⇧W** closes the one with the focus.

Outside a session there is no **Ask**, because Fido answers there. In a narrow window the tools show icons only.

#### Fold a side list

**⌥⌘B** folds the list beside the page you're on, such as the files of the Changes page, Chat, the Guide or Settings. Each of those lists has its Hide button at its top left.

### Go anywhere

Reach any screen without the mouse. **⌘K** opens a window where a few letters find any session, agent, plan, page or script in any workspace, and **Enter** opens it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/search-go-anywhere-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/search-go-anywhere-light.webp" alt="Search or run after typing webhook: Ask about this session and Ask in chat, then Go to with the session Stop retried webhooks posting a second credit and the Replay a webhook event script, with the details of the session on the right">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Search or run

Press **⌘K**, or click **Search or run** in the top bar, to act on what you're looking at. Inside a session it opens on **Next**, the step Goodboy would take now, then the actions that fit the session, ranked by how often you use them. Any text you type can also go to **Ask in chat** as a new question. When the text reads like a phrase, such as `open the settings`, a **Do it** row sends it to [Voice control](voice.md#from-any-page). A question gets an **Ask Fido** row, first when Fido can answer it. Delete stays out of the default list, but typing its name finds it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/search-command-palette-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/search-command-palette-light.webp" alt="Search or run on the agent Resolve review on payments-api#318: Next offers Answer open questions, marked Needs you, and Open a pull request for hl/fix-retry-storm, and For this agent lists Open in Changes, Message this agent, Rename and Change model, with the Commands and Search switch at the top right">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Search

Find a message, a plan, a decision, an issue or a branch with **⇧⌘F**. Search starts in the open session and widens to the workspace or everything, with filters for type, project and date. **Open in agent** lands on the hit in context, with a find bar on the page that you can edit. The index stays on your computer. **⌘F** is the other search: it finds text in the page you are on, and **⌘G** walks its matches. In **Changes** it reads every file of the change, also the ones further down.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/search-overlay-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/search-overlay-light.webp" alt="Search for credit inside one session: two messages, the session Stop retried webhooks posting a second credit, the plan Dedupe on the event id, the issue HBL-412 and pull request #318 as results, the filters Type, Folder, Provider, Status and Date above them, and the picked message with Open in agent and its actions on the right">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/search-jump-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/search-jump-light.webp" alt="The session transcript after opening a hit, with credit highlighted in the messages and a find bar reading credit, 2 of 3, with previous, next and close buttons">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Right click menus

Right click a session, agent, run, artifact, pull request, file or message to see every action it has. The `⋯` menu and Search or run list the same actions, and one that can't run says why.

## Under the hood

The frame and its rules are in [navigation.md](../navigation.md), **⌘K** in [palette.md](../navigation/palette.md) and the search index in [search.md](../search.md).
