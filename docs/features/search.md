# Search and navigation

Find any session, message, plan or action, and reach it from the keyboard. The places rail keeps workspace navigation on the left, and **⌘K** and **⇧⌘F** cover everything else.

### Places rail

Move between your places from the rail on the left, in one even column, with setup at the foot. Hover a place to read what it's for.

#### The rail

- **New** sits first and opens **New session**. A dot marks a draft waiting there.
- **Home**, **Board**, **Tasks** and **Chat** are your work: what waits for you, your sessions, what your tools send you and a quick question.
- After a small space, **Mail**, **Team** and **Calendar** are your people and your time. **Workspace** follows after another one.
- The run rules, once called **Lead and workflows**, are **Rules › Initiative** on the Workspace page. **Impact** opens from **This month** on the same page, or from the **Spend** card on Home. Both are quiet places for when you set up or check something.
- At the foot sit **Accounts**, **Settings** and **Help**. When an update is waiting, an **Update** mark sits above **Help**.
- After an update, a note at the foot of the sidebar says what moved. **Close this note** hides it for good. A new install never shows it.
- **Reset panel layout**, in the menu bar and in **⌘K**, shows the sidebar and puts the panels of the open session back where they started. It leaves sessions, branches and data alone.
- If your saved layout cannot be read, the default one starts and the note says so.
- An amber number on **Board** counts sessions that need you. A dot on **Tasks** marks new tasks. The number on **Team** counts the threads that wait for you, with a dot when one is new.
- **Help**, the Goodboy dog, opens a small menu with **Guide**, **What's new**, **Keyboard shortcuts** and **Report a bug**. A dot on the dog means there are unread release notes.

The rail holds no session list and never folds. In a window narrower than 1100 pixels, the words below the icons move into tooltips. **Ports** opens from the tools rail or **⌘K**. Hover a place to see its key: **⌃1** to **⌃8**, **⌃9** for **Mail** and **⌃0** for **Team**.

#### Find a session

Every open session is in the sidebar, and **⌘K** finds a session by title in any workspace. [Switch between tasks](switching.md#sessions) covers the list.

#### Session pages

A session opens on its Overview, with its title, **New** and **⋯** above the page tabs. The tabs are **Overview**, **Runs**, **Artifacts**, **Questions** and **Context**, and Runs, Artifacts and Questions show counts.

- The **Context** tab holds a **Projects** card that folds each folder and branch, and a **Linked** card with the work linked to it.
- Click a branch's pull request icon to open its Branch page, with the tabs **Pull request**, **Changes**, **Comments**, **Checks**, **Commits** and **Runs**.
- The **⋯** menu has **Rename**, **Pin session**, **Archive** and, while an agent works, a stop.

A branch, an artifact or a run has one back button in place of the tabs. It names the page it opens, and **Esc** does the same.

#### Ask about this session

**Ask about this session**, from the **⋯** or ⌘L, opens the Ask pane as a dock at the right edge, and the page and its title move together. In a narrow window the dock lies over the page. A suggestion under **Try asking** asks at once and never fills the field, so type in the field if you want to write a question first.

#### Tools rail

The tools rail sits at the right edge of every page and holds **Terminal**, **Browser**, **Ask** and **Ports**. Hover a tool to see its name and shortcut. A click opens the tool to its left. Tools stay open as you move between pages, and each session keeps its own.

- When you open more tools they share the space, up to four in two columns of two, each in its own card.
- Drag a tool by its head onto a labeled card to place it above, below, left or right, or to merge it as a tab.
- **F6** moves between the page and the panels, and **⌘⇧W** closes the one with the focus.

In a window narrower than 1100 pixels the tools rail shows icons only. A narrow tool still sits beside the page, and the Browser lies over it.

#### Fold a side list

**⌥⌘B** folds the list beside the page you're on, such as the files of the Changes page, Chat, Terminal, the Guide or Settings. Each of those lists has its Hide button at its top left.

A drawer that opens in the side slot keeps the one it replaced in a chip at the left of the drawer head. **Esc**, the close button or **⌘⇧W** brings the replaced one back with its state.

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

- **Places rail**: `apps/desktop/src/app/components/ShellLeft/index.tsx` renders New, the places and the foot. `apps/desktop/src/shared/navigation/destinations.ts` owns their order, their full names and Ports' menu home. `apps/desktop/src/shared/navigation/railRowOf.ts` gives every page the one row it lights.
- **Places rail signals**: `apps/desktop/src/app/components/ShellLeft/railMarkOf.ts` selects Board's count, Tasks' dot and Team's number with its dot from `apps/desktop/src/app/components/ShellLeft/useDoorSignals/index.ts`. New's draft mark is derived in `apps/desktop/src/app/components/ShellLeft/index.tsx`.
- **Places rail size**: `apps/desktop/src/App.tsx` supplies the rail to `packages/ui/src/components/AppShell.tsx` without a fold control, and `AppShell` draws its resize handle. `packages/ui/src/components/ShellRail/useShellRailForm/index.ts`, `packages/ui/src/components/ShellRail/shellRailGeometry.ts` and `packages/ui/src/components/ShellRail/ShellRailItem.tsx` own the width breakpoint, words and tooltips.

- **Tools rail and grid**: `apps/desktop/src/app/components/ShellToolRail.tsx` draws the five tools in the footer bar through `ToolbarPortal`, and `apps/desktop/src/features/session/components/SessionTools/sessionTools.ts` lists the five tools. `apps/desktop/src/store/slices/drawer/gridAfterOpen.ts` places a new tool, `packages/ui/src/dockLayout.ts` lays out the page, detail, grid and rail, and `apps/desktop/src/features/workspace/hooks/useWindowDockGrid/watchWindowDockGrid.ts` saves and restores the grid per workspace window.

- **Sessions**: `apps/desktop/src/app/components/ShellLeft/index.tsx` mounts `apps/desktop/src/features/workspace/components/PinnedSessions/index.tsx` and `apps/desktop/src/features/workspace/components/OpenSessions/index.tsx`. `apps/desktop/src/store/slices/session-view/openSessionsOf.ts` orders the open list and puts the finished ones apart.
