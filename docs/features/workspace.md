# Workspaces and folders

A workspace keeps your folders together, and one session can work across several of them. A project that is online gives each branch its own worktree, so agents edit in parallel without touching your checkout. A project that isn't online works in its own folder.

### Start from scratch

Begin with an empty folder and no git. **Start a new one**, inside **New workspace**, makes the folder and opens **New session**. Agents work in that folder until you press [Publish](#publish).

### Track a folder with git later

Start in a plain code folder and add git when you want it. When you pick a folder, Goodboy asks whether it is a **Code project** or **Documents**, preselected from what it holds. You can change it later in **Workspace › Projects**.

#### Where a project works

- A project with nothing online works **In the folder**, with git or without. A local repository you add starts this way too.
- A project that is online works **On branches**, one for each session that edits it.
- **Work on branches**, in **Workspace › Projects** or in the **⋯** of the project on the Overview, moves a project with git to branches. Commit your files first.
- **Keep editing in place** brings a local repository back to its folder, while no session has a branch open on it.

The Lead sends its agents to the folder like to any project. One agent writes at a time, and the others can read.

#### Track with git

**Track with git** in **Workspace › Projects** shows the first commit before it happens.

- It lists what goes in.
- Dependency and build folders stay out until you tick them back in.
- Files that look like secrets stay out. One that only may hold a secret can be ticked in.
- Files the system leaves behind, such as folder thumbnails, stay out too.

The project keeps working in its folder after it. Nothing leaves your Mac until **Publish**.

#### Publish

**Publish** puts a project online, with git or without. It makes a repository on GitHub, or uses the address of an empty one.

- It says how many files go online, and **Show files** lists them. You can leave out the new ones.
- If a file changes after you looked, nothing goes online and you get the new list.
- Earlier commits go online too. When one holds a file named like a secret, you read the file and tick it first. If that file holds a key Goodboy knows, it can't go online. While no commit holds the key, take it out of the file and press **Check again**.
- Goodboy goes by the names of files, so it doesn't find a key pasted in your code.
- If a step fails, **Retry** goes on from there.

After it, new sessions work on their own branch. The sessions you have keep their chat and their undo.

#### Plain folders

A project that works in its folder is edited in place by one session at a time. The next one waits its turn and starts by itself. Reading is never blocked.

If you move or rename the folder, its row says **Folder missing**. Press **Choose folder** to pick it again, and its saved versions follow.

Each plain folder row in **Workspace › Projects** opens to its face, the saved versions it uses and a switch between Code project and Documents. Office files and PDFs are read, never rewritten, in a documents folder.

What each turn changed stays in the session's [file versions](overview.md#changes), also after you later track the folder with git. Unlinking a folder waits while an agent is writing in it.

### Workspace with several folders

Keep your repos together as one workspace, and let one session work across several of them. **Branches**, on the Overview of a session, lists each repo it touches, with its branch and the size of its changes. A folder gets a branch only when an agent needs to edit it.

**Mount a project** adds another folder of the workspace. **Choose a folder**, in the same list, connects a new one.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-several-projects-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-several-projects-light.webp" alt="A Harborline session on its Overview: Split the ledger reconciliation rewrite with $10.29 and 4h 24m of agent time, Next with Open pull request for fix/ledger-reconciliation-audit-trail and Merge in order for 2 parts, then Branches across ledger-core, notify-relay and payments-api, each with its pull request state and a closed one with Reopen">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Starred folders, descriptions and base branch

Point agents at the right repo without naming it. Star a folder and give it a one-line description, and both go into each agent's brief. Starred folders come first in the pickers, and each repo shows its base branch, read from origin. A folder without a description says **No description**, a long one is read in full, and the field grows to show the whole text while you edit.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-starred-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-starred-light.webp" alt="The Projects tab of the Harborline workspace: the Terminal folder with Change, a Search projects field, Starred 4 with cascadia-web, ledger-core, notify-relay and payments-api, Other projects 6, each repository with its base branch main, an Add project button and Disconnect workspace at the foot">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Worktrees

Let agents edit in parallel without touching your checkout. Each branch of a project that works on branches gets its own worktree, a separate folder with its own changes and pull request. Goodboy names it gb- and six characters, such as gb-7k2q9x, and shows the session and the branch next to it.

- **New branch**, in the head of **Branches**, adds one.
- **Close branch** clears a merged one.
- **Reopen** brings back one whose files were kept.

#### The branches of a session

**Branches** on the Overview lists every branch of the session, with its project, the state of its pull request and its changes. **Mount a project** adds a project.

Click a branch to open its pages: pull request, comments, changes, commits and checks.

The branch menu opens from the dots on the row, a right click or ⇧F10, and holds the same rows everywhere, with Close branch at the end.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-worktrees-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-worktrees-light.webp" alt="A session on its Overview: Next with Open pull request for hl/settlement-rounding in ledger-core, then Branches with hl/dedupe-load-test with no pull request, hl/fix-duplicate-credit with PR #318 open, hl/reconcile-settlement-export with draft PR #90, and hl/payout-hold-warning closed with its folder kept and Reopen, plus Mount a project">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Several branches per repo

Work on several branches of one repo in the same session, each in its own worktree. If a worktree ends up on another branch, a card says so and offers **Use this branch here** or **Keep both branches**.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-branches-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-branches-light.webp" alt="The Next list of one session where two branches are not the ones recorded: ledger-core is on another branch and offers Check again and Not now, and notify-relay offers Use this branch here, Keep both branches and Not now">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Name, what it is and who it is for

A workspace has a name and two optional facts. **What it is** is one plain line of up to 80 characters, such as "Payments platform: ledger, public API and merchant notices". **Who it is for** is **A client**, **A team** or **Just you**. Both start empty.

Press **Edit details** in the head of **Workspace › Overview** or **Projects**, then **Save details**. The form closes once it is saved. A failed save keeps what was there and shows the error with **Retry**.

### Workspace switcher and Reconnect

Press the name of the workspace at the top of the sidebar, or **⌘O**, to see your workspaces. The one you are in has a tick. The others follow, the last one you used first. When the sidebar is hidden, the tile of the workspace is in the top bar.

- A click or **Enter** opens a workspace, and its sessions fill in right after. A failed load stays there with **Retry**.
- **⌘Enter**, or the window icon of a row, opens it in a new window.
- The arrows move through the list. Start typing to search by name or folder. From seven workspaces up a search field shows. **Esc** closes the list.
- When agents are at work here, choosing another workspace asks first. **Open in a new window** keeps them going, **Stop them and switch** stops them.
- A disconnected workspace keeps its place with **Reconnect**. Disconnecting keeps its history, and adding its folder again offers **Reconnect** too.
- **New workspace** opens the one form. **Workspace settings** opens the [Workspace page](#the-workspace-page), where you add and manage projects.

**Move it here** moves a folder into the open workspace, or merges it, and adds the moved sessions without stopping any running agent. It is refused, with the number of agents running in the source, until you stop them.

#### Workspaces that need you

A workspace you aren't looking at can still need you. A yellow dot shows on the name at the top of the sidebar. In the list, the row of that workspace says what waits, such as **Question for you**.

It counts an open question, a fix run waiting for your answer, a failed push, failing checks and an errored session. The bell can widen to **All workspaces**.

### Sessions in the bar

Open any session from one list. **Sessions**, at the top left of the bar, or **⌘B** from any screen, lists them. [Switch between tasks](switching.md#sessions) says how the list works.

### Tools beside the page

Open Terminal, Browser, Monitoring, Ask or Fido at the bottom right, and the tool opens in the dock beside the page, the same on every screen. The page narrows to make room, and a Terminal or Browser that would cover the page opens under it instead. The dock is yours for the whole window: changing session or cell moves nothing, and a restart brings every open tool back where it was. Each tool's head names what it looks at, the session or the workspace.

Close the last tool and the page is whole again. The tools stay open as you move between the Board and your sessions, and a session remembers how you laid them out.

#### In the dock

- The tools fill it in up to four columns of two, and every one of them drags, as wide as the page's minimum allows.
- The agent or a pull request opens beside them. Drag a branch row from the Overview into the dock to open it where the pointer lands.
- A tool never shrinks under its own width. When a new one doesn't fit, the tool you used least folds into a tab of its neighbor. A tool with something going on stays in view. A toast says what folded, with **Undo**. A wider window brings the columns back.
- Drag a tool from the bottom right into the dock or under the page, and back. The moves in ⌘K do the same. Every panel head menu has **Move to the bottom** or **Move to the right**, and **Maximize** with **Restore**.
- Drag a tool by its head to place it anywhere in the dock. Thin lines show only the places that change the layout, and one outline shows where the tool lands. The panels already there slide aside to make room, and slide back if you let go elsewhere or press Esc.
- A panel has five places. Its four edge bands stack or split the tool beside it, and the center turns the tool into a tab. A line in the tab strip shows where the tab lands. The edges of the dock place the tool at the far left or right.
- No label sits on a place. A chip at the pointer says the result, such as where the tool lands or what it joins.
- Hold Option over the center to swap the two tools instead. The dock never offers a place that would fold a panel into tabs for lack of room.
- Drag one tab out of a cell by its name to move that tool alone. The empty part of the head moves the whole cell. In a cell the window folded for lack of room, every tab drags the same way and only the one you grab leaves.
- With the keyboard, Tab reaches a head, **Enter** lifts the tool, the arrows walk the places, **Enter** drops and **Esc** cancels. Each place is read aloud.
- A tool you opened stays open in the next session. Each session remembers its own columns and sizes, and the last place you moved a tool wins: a terminal you put at the bottom stays there on the Board and in every session you open next.
- Moving to another page never changes the shell or the tool you are reading. A tab from another session names that session when you hover it. The plus button and ⌘T open a new shell in the folder of the page you are on. A shell you leave keeps running, and the Terminal counts the ones running in other sessions.
- A tool that fails to load shows an error with **Retry** inside that tool.

#### Terminal in the dock

⌃` opens the terminal beside the page.

The terminal has one tab per worktree of the session, named after its project. A shell that ends with an error keeps its output and offers Restart.

As shells multiply, the tabs shrink evenly like browser tabs, down to the icon and its status dot. Past that the strip scrolls on its own and keeps the tab you picked in view.

The row under the shell names its folder on the left and holds **Run** on the right. The folder shows only the last part of the branch. Hover it for the full name, or click it to pick another folder. Its list follows the focused session. It also offers the worktrees of the other open sessions under their titles. You can search it. **Move to the bottom**, **Maximize** and **Restore** are in the head's **More** menu.

Above the prompt, the terminal suggests one command at a time, such as the failing test or a new migration. It shows the whole command and its folder, with **Run** or **Add to prompt**, and **Not now**.

- Only a script Goodboy found, with nothing added from outside, runs on the click.
- A test name read from a check log, or a script that migrates, seeds, deploys or cleans, is typed into the prompt and says **Press Enter to run**. It never runs on its own.

### New worktrees start usable

A new worktree is a clean checkout, so the folder settings carry what it lacks.

- **Worktree setup**, under a repository folder in Settings, lists its git-ignored files (`.env.local`, `config/local.json`), none ticked. A secret is marked **secret: only when ticked**. In a project you allowed, a new folder an agent asked for installs its dependencies before the agent starts.
- The ticked files are copied into every new worktree, only when git ignores them and never over a file that is already there.
- **Copy setup files** brings the ticked files into a branch you already have. It is in the **⋯** menu of the branch page and in the command palette, or say "copy the env files into this branch". One line names what was copied and what was left. Only you can start it, never an agent.
- **Setup after creation** is prefilled from the lockfile (`pnpm install`) and says where it came from.

When a session creates a worktree, the overview shows **Worktree payments-api/retry-webhook is ready**, what was copied and the proposed setup with **Run** and **Not now**. The setup never runs without that click. While it runs the line shows the seconds and **Stop**. Dependencies are never copied byte by byte. The setup handles them instead.

### Repo status across folders

See which repos have something to pull, on **Workspace › Projects**.

Every 5 minutes Goodboy fetches origin for each repo. It compares the local base branch (the folder's base branch, else the remote default branch) with its upstream. Fetching never moves a local branch.

- A repo that is behind adds to a small count beside **Workspace** in the sidebar. Hover it to read which one. Click it to pull right there. With the sidebar hidden, the count sits beside the workspace in the top bar.
- The list that opens holds only the projects behind, starred first. Each has **Pull**, and **Pull all** is on top for two or more.
- A project that is pulled says **Up to date**, then leaves the list. You can close the list while a pull runs. If one fails after that, the count turns amber and the bell tells you.
- **Open projects** at the bottom goes to **Projects**, and so does a click on **Workspace**.
- Its row reads **3 behind**, with **Pull**, on **Projects** and on the **Projects** card of **Workspace › Overview**.
- A repo whose base branch has commits of its own reads **Diverged**. Goodboy only fast-forwards, so its row opens the terminal there for you to merge or rebase.
- When origin can't be reached, its row has **Retry**, and there is no toast.

The line on top of **Workspace › Projects** says how many repositories are behind and when origin was last checked. **Check now** checks again. The button beside it pulls the one that is behind by name, or says **Pull all** for two or more. Each row says **Pulling** until its own pull ends.

- A behind project has **Pull** on its row.
- A diverged one says why under its row, with **Open in Terminal**.
- A failed check has **Retry**.
- The projects that need something come first. One that is up to date shows nothing. Click its row to read its git state.

A pull leaves a checkout on a feature branch where it is. Your changed files stay as they are. When the new commits touch the same files, nothing moves. The row names the files in the way and offers **Open in Terminal**, and **Pull** stays there to try again. A pull that stops halfway says so in the same place, and the other projects still go on. For any other failure, **What git said** opens the words of git. A project waits while an agent works in its folder on the base branch.

**Settings › This Mac › Editor, terminal, git › Git** sets how often it checks (Off, 5, 15 or 30 minutes).

⌘K **Pull the base branch in all linked repos** and **Pull <branch> in <repo>** run the same pull. A toast lists each repo with its branch, and the title counts updated, skipped and failed.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-repo-status-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-repo-status-light.webp" alt="The Projects tab: 3 projects are behind with Pull all, two rows with Pull, one Diverged and one that couldn't reach origin with Retry">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Locate moved folders

If you moved your repos to a new folder, the workspace settings name the folders Goodboy can't find. **Locate folders** finds them in the parent folder you pick, by their first commit and remote, and repairs the worktrees, with **Undo move**. After a failure, the move and the undo both pick up at the folder that stopped them.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-locate-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/workspace-locate-light.webp" alt="The Locate moved folders form: Confirm the folders to reconnect, ledger-core and notify-relay moved to ~/code/harborline as the same repository, payments-api left unchecked with Same name, can't confirm, and the buttons Cancel, Choose another folder and Move 2 folders">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Keep .goodboy out of git

Keep Goodboy's own folder out of your commits with one click. The card shows up only when git doesn't already ignore `.goodboy`.

### Branch names

Choose how new session branches are named, under **Name of a new branch** on **Workspace › Rules › Branches**. Type a prefix, then pick a name with the task id, without it, or your own pattern. The row shows the name it would give your last session, and existing branches keep their names.

### Initiative

Choose how much a new run in this workspace does on its own, from 1 to 5, under **Runs with a Lead** on **Workspace › Rules › Initiative**. The line under it says what the level you picked does. It is one saved level, and a failed save keeps the old one and says so.

Each Lead can change its own level from its page. No level merges, releases or deploys.

#### Default for new sessions

**Default for new sessions**, on the same page, picks the mode a new session in this workspace starts with: Read only, Ask first, Edits allowed or Full access. A new workspace starts with the mode shown in the form that makes it, Full access unless you change it. A session already open keeps its own mode. For a Lead and the agents it starts, the stricter of this mode and the initiative wins.

With Read only here, a run changes nothing at any level, and Start says so in one line. A provider that can't hold Read only does not start, and the run says why. On Claude, a command your own Claude settings allow still runs. That also holds for a session already open that has a Lead. Raising the level there changes nothing until you loosen this mode.

#### Spend

**Limit for each run** pauses a new run at that amount, and you can raise it. An empty field means no limit. The monthly limit of an agent account is one value for every workspace. Set it on the page of that account, a line here opens **Accounts**, or in **Impact › Spend**.

### Monitoring

See what runs on this Mac, grouped by session, and stop what you don't need.

**Monitoring**, at the bottom right, opens a panel beside your page. Its dot and number count what the panel lists for this session, and nothing shows when it lists nothing there. It warns when a pinned port is down, a process stayed hot or a port is in use in two worktrees.

#### Groups and rows

A summary on top shows CPU, memory, ports in use and worktrees on disk, each with a caption for its scope. Searching never changes it. **Pinned** ports come next, then one group per session with its branch, CPU, memory and the disk its worktree takes, then **Outside Goodboy**, which starts closed. Sort the groups by CPU, Memory, Newest or Name, from the sort control or a summary cell.

A row is one process: its mark, name, up time, CPU, memory and command. The columns that fit stay. A narrow panel drops Up, then Memory, CPU and the command, and Stop moves into the **⋯** menu. Click a name to see its command line. A name or command that does not fit is cut, and its full text shows in a tooltip. Select rows from their mark to stop several at once.

Monitoring keeps your search text, the folds you opened and the scroll position when you leave and come back. From a branch it opens on that branch only, and a link shows every process again.

#### Stopping a process

Stop starts a five second wait. The row says "Stopping node in 5 s" with **Cancel** and, when there is room, **Stop now**. Agent runs stop at once. **Force stop** opens a strip on the row that says it ends the process at once, without letting it save or clean up.

A group's **⋯** menu holds **Stop all N processes**, **Reveal worktree folder** and **Open session**. A right click on a row opens its menu: Open in browser, Open session, Pin or Edit description, Hide or Unpin, Copy URL and Stop.

A refused stop leaves the row and reports why. After a stop the pane says "Stopped node." for a few seconds.

#### Attention

One line on top names the worst case. It is a process over 80% of a core for three minutes, one over 2 GB of memory, or one that looks stuck. It can also be a pinned port that fell or a port also in use in another worktree. **Show** filters the list to it and **Stop it** stops it. The count on **Monitoring** and the **Now** pill say the same in one line. Nothing pops up and nothing plays a sound.

With nothing running the page says **Nothing is running**. It works on macOS and Linux.

### Copy settings from another workspace

Set up a new workspace by copying another one. **Copy settings from a workspace**, in the menu of the Workspace page, takes them all. **Put every rule back to default** undoes your changes to the rules. Your instructions are text you wrote, so they stay unless you tick them. You see what changes before anything is saved, with the permissions always open. All of it is saved, or none of it. **Undo** stays in the notice after the box closes, and says so if those settings changed again. Folders and accounts are never copied.

#### Opening another workspace

Click a workspace and it opens at once. The top bar names it with a soft pulse while the board shows its loading state, then its sessions fill in. If it can't load, a small card under the name says "Couldn't open Northwind." with a **Retry** button.

### The Workspace page

Open **Workspace** in **Places**, after Calendar, to see the workspace you are in. The head shows its tile and name. Under the name sits a line with who it is for (**A client**, **A team** or **Just you**) and what it is. A field you left empty is left out of the line. **Edit details**, on **Overview** and **Projects**, opens the form above the projects. Without it **Projects** starts with the projects.

- **Overview** answers six questions on one screen: what is in it, what it costs, what is waiting, how it behaves, who is connected and who works here.
- **Projects** holds the name, the folders of the workspace and the way to disconnect it.
- **Workflows** holds the Lead, the saved steps and the workflows of the workspace.
- **Rules** holds what agents know, may do and follow, in a list on the left.
- **Models** says who works with what, the order of the providers and the weight of each model.

**Rules** has six sections, and each opens with what it is for.

- **About you** is what agents know about you, and how long and in which language they answer.
- **Instructions** is one text: what every agent here should always do. If another window changes it while you write, nothing is replaced: press **Keep mine** or **Use the other text**.
- **Initiative** holds how much agents ask, pull requests, merging and the limit of a run.
- **Permissions** holds your rules, the repositories you trust, recent decisions and secrets found in saved scripts.
- **Branches** holds the names, what is left after a merge, and how a fix lands.
- **Review replies** holds the tone, the signature and the wording.

Open security findings show as a count on **Rules**, and folders Goodboy can't find as a count on **Projects**. Settings has no workspace pages. An old link or a search, such as Run defaults, Every run or Security findings, opens the section of this page that holds it. Lead and workflows, or Saved steps, opens the **Workflows** tab.

The page opens on **Overview**. The tab you pick stays in the address, so Back and Forward return to it. **Search or run** finds the page as **Go to Workspace**, and also by **Workspace settings** and **Projects**. The Go menu lists **Workspace** after Calendar. It has no number key.

#### Overview

Overview has seven cards. Each one reads what the app already knows, holds nothing of its own and ends in one link to the page that owns the data.

- **Projects** lists starred folders first, then the others. Each row shows the name with its description below, the open work and the base branch. The description takes up to two full lines. Where they are not enough, the whole text is in the tooltip. A project without one says **No description**, and one without work says **No open work**, both quietly. A row opens that project's editor on the Projects tab. Focus lands in the Description when it is empty. Back returns here. The link is **Add project**.
- **Providers and spend** shows what each provider spent against its limit this month and when limits reset. Each carries its place as the Models tab words it, such as **Default for new work**, **Second** or **Never used**. The bar shows only for a provider with a limit. The numbers are the ones **Impact › Spend** shows. A row opens its provider. The link is **Open spend**.
- **Open pull requests** counts the open ones and lists their title, repo and state. A reviewer shows only where the Board knows one. A row opens its pull request. The link is **Open Board**.
- **Rules** reads the level, when the Lead opens pull requests, when runs merge and the limit for each new run. The link is **Open rules**.
- **Accounts** lists each connected account and says whether it acts on all workspaces or this workspace has its own key. A shared key shows as all workspaces. A row opens that account. The link is **Open Accounts**.
- **Who works here** shows you, the Lead with its workflows and the workflow that ran most this month. The Lead row opens Workflows. The link is **Open About you**.
- **This month** shows the sessions, the merged pull requests and the spend against the limits, over the 30 days Impact opens on. It reads two counts from the database and never asks a provider. The link is **Open Impact**.

A workspace with nothing in it shows each card as one plain sentence and the same link.

## Under the hood

Hover-card fixtures use branded ids and timestamps in `apps/desktop/src/features/workspace/components/SessionHoverCard/index.test.tsx`.

This part is for contributors and agents who change the feature.

- Workspace details: `WorkspaceDetailsForm` in `shared/components/` saves through `updateWorkspaceDetails` in `store/slices/workspaces/`. The write is `setWorkspaceDetails`, by workspace id, on the `name`, `description` and `audience` columns (m265). The store changes only after the write returned. An older save that answers late is dropped. Test: `apps/desktop/src/store/slices/workspaces/updateWorkspaceDetails.test.ts`.
- Workspace page: `workspacePage` is the destination (`destinations.ts`, group `daily`, home `column`). The sidebar item `workspace` is the switcher. `workspace` is the studio kind (`{ kind: 'workspace', tab, section }`). `WorkspacePage` (`app/components/WorkspacePage/`) draws a `PaneShell` with `WorkspaceTabs`. `WORKSPACE_TABS` (`workspaceTab.ts`) is the tab list. `WORKSPACE_TAB_BODIES` (`tabBodies.ts`) maps each tab to its body, so a new tab adds one entry to each. `workspaceTabOf` falls back to Overview for an unknown tab. A tab change calls `amendStudio`. `CHORD_PLACE_ORDER` skips `workspacePage`. The saved layout is a one-way door for the previous release (`rollback-previous-release.test.ts`). Tests: `WorkspacePage/index.test.tsx`, `WorkspacePage/OverviewTab/*.test.ts`, `workspace-page/place.test.tsx`, `workspace-overview/place.test.tsx` (the parity test against `useWorkspaceSpend` and the empty scene), `column-doors.rows.tsx`.
- Overview tab: `OverviewTab` (`app/components/WorkspacePage/OverviewTab/`) holds no state. `OverviewCards` calls one read hook for each card, such as `useOverviewWork` and `useOverviewSpend`. Each hook hands plain props to a card file.
- Overview spend: the figures come from `spendFigures` (`features/budget/spendFigures.ts`) over `useWorkspaceSpend`, the function the Impact provider page reads. Providers and spend and This month never compute a second total (`monthSpendOf`). A provider role is the `policyRowStatus` text of its `policyRows` row (the place among On providers comes from the `rows` it is given), the same one the Models tab shows. This month reads `useImpactMetrics` with `isCountsOnly`: the same two count queries as Impact, with no sweep.
- Rules rows: `WorkspaceDefaultModeRow` saves `setWorkspacePermissionDefault` for the `permissionMode` field (row `default-permission-mode`). The monthly limit of a provider is edited in Impact only. `apps/desktop/src/app/components/WorkspacePage/RulesTab/rulesRows.test.tsx` covers it, `apps/desktop/src/features/settings/settingRows.test.tsx` and `apps/desktop/src/features/workspace/workspaceAddressOf.test.ts` walk their addresses.
- One level: m266 (`packages/db/src/migrations/m266-one-level.ts`) removes `autonomy` from `workspaces.workflow_rules` and keeps the Lead's `auto.level`. `changeStopsLevel` is one `changeAutoLevel` write, `useStopsLevel` reads `auto.level`, and `packages/db/src/migrations/m266-one-level.test.ts` and `apps/desktop/src/store/slices/settings/changeStopsLevel.sqlite.test.ts` prove them.
- Overview rows: `OverviewRow` wraps `InteractiveRow`, so a row is one button. A repository that is behind adds the **Pull** of `RepoStateAction` and the reason of `RepoStateNote` on top of it. `useOverviewLinks` holds each row link. `openProject` pushes a Workspace address whose section is `projectSectionOf` (`apps/desktop/src/features/workspace/projectSection.ts`).
- Project focus: `ProjectsTab` passes the project of the section to `ProjectLinkList` as `focusedProjectId`. That row opens, scrolls into view and takes focus. An unknown id focuses nothing. `entryStudioOf` (`apps/desktop/src/store/slices/navigation/history.ts`) makes the section its own history entry, so Back returns to Overview.
- Pull list: `RepoPullBadge` (`features/workspace/components/RepoPullBadge/`) draws the count and the list. It reads `useRepoStatus`, like the Projects tab, and its rows use the same `RepoStateMark`, `RepoStateAction` and `RepoStateNote`.
- Pull results: `pullRepoBases` settles each project by itself. `checkoutWriterOf` refuses a folder where an agent writes on the base branch, and `pullReasonOf` words the git error. `reportPullFailures` writes the bell line. Test: `RepoPullBadge/index.test.tsx`.
- Overview rows have no right-click menu: `PROJECT_KIND` needs a session id.
- Overview row tests: `apps/desktop/src/app/components/WorkspacePage/projectRowFromOverview.test.tsx` and `apps/desktop/src/app/components/WorkspacePage/OverviewTab/overviewCardsInvite.test.tsx`, which fails on an inviting text outside a button or link.
- Overview links: pull requests come from `sessionPullRequestOf`, which carries no reviewer. `RULES_LINK_TARGET` (`rulesLinkTarget.ts`) is the one place that says where **Open rules** goes. The head line is `workspaceDetailsLineOf`.
- Projects tab: `ProjectsTab` renders `WorkspaceProjectsSection`, with `WorkspaceDetailsForm` above it on the `details` section, and `WorkspaceDisconnectBand`. The `row` and `flow` of the address feed `SettingRowFocusContext` and `WorkspaceSettingsFlow`. `WorkspaceActions` is the menu of the page (kind `workspacePage`): copy settings, and put every rule back. `WorkspaceTabs` puts `openFindingsCountOf` and `missingFoldersCountOf` (`workspaceTabBadges.ts`) on the Rules and Projects tabs. Models renders `DefaultsBands`, the bands `DefaultsPanel` also draws. `CHORD_PLACE_ORDER` skips `workspacePage`. The saved layout is a one-way door for the previous release (`rollback-previous-release.test.ts`). Tests: `WorkspacePage/index.test.tsx`, `workspace-page/place.test.tsx`, `column-doors.rows.tsx`.
- Rules tab: `RulesTab` (`RulesTab/`) draws a rail of `RULES_SECTIONS` (`rulesSection.ts`, with the old ids in `FORMER_RULES_SECTIONS`) beside `RulesSectionBody`. The body mounts the same band components as the Settings pages, so a band is never copied. The section stays in the address. `SETTING_ROWS` gives each workspace row its tab and, on Rules, its section. `workspaceAddressOf` (`features/workspace/`) is the one mapper from an old section id to a tab and section, and `apps/desktop/src/features/workspace/workspaceAddressOf.test.ts` walks every id and row. Tests: `RulesTab/index.test.tsx`, `settingRows.test.tsx`.

- Switch mark: `WorkspaceIdentityRow`, the first row of the sidebar, reads `switchingToWorkspaceId` and `workspaceSwitchError` through `useWorkspaceSwitchState`. **Retry** calls `setCurrentWorkspace` with the failed id. `StageBoard` draws its skeleton while a switch is set. The failed line floats in `AnchoredLayer` to the right of the mark, so the rail never cuts it. The mark is busy (`aria-busy`) while the switch loads. The switcher opens under the name; `CompactWorkspace` puts the same mark in the top bar while the sidebar is hidden. ⌘O sends `goodboy:open-workspace-switcher`. ⌘1 to ⌘9 call `openWorkspace` (`useAppShortcuts/workspaceKeys.test.tsx`).

- Attention count of an open workspace: the window that shows it sends its count to the other windows on `goodboy:attention`.
- Attention count of another workspace: `loadOtherWorkspaceScope` loads each live session's mounts (removed ones too), their stored pull request links and its review threads. So `stageInfoOf` settles a merged branch there as it does in the open workspace (`loadOtherWorkspaceScope.sqlite.test.ts`).
- Rust settled clause: `attention.rs` applies the same rule in SQL. Every branch holds a merged or closed link and no thread is in `needs_answer` or `failed`. A failed agent that finished before the latest known merge no longer counts the stored error.
- Parity: the `parity.json` cases carry a `settle` block. `attentionParity.test.ts` runs it through `isSettledOf`, `settledAtOf` and `failureStandingOf`.
- Parity reasons: `parity.json` lists the 5 reasons SQL counts under `reasons` and the other 12 under `memoryOnly`. `attentionParity.test.ts` fails when a reason sits in neither or in both, and the Rust test fails when SQL counts a `memoryOnly` reason.

- Sidebar sessions: `PinnedSessions` and `OpenSessions` (`features/workspace/components/`) draw the same `PinnedSessionRow`, memoized, from `SidebarSection` (`scroll="cap"` and `scroll="fill"`, on `ScrollFade`). `useOpenSessions` reads the sessions, the pins, the last turns and the stages. `openSessionsOf` drops the pinned sessions and sorts by `sessionsByActivityOf`. The done ones go to `FinishedRow`, but for the one you have open. `useRowWindow` draws only the rows in view, so the stage reads of an agent write follow the rows you see (`app/shellBudgets.test.tsx`); a list with no height draws none. `ShellLeft/index.test.tsx` covers the split, the repeat, the scroll region and the arrow keys. `sessions.toggle` (⌘B) shows or hides the sidebar (`SidebarToggle`).
- Sidebar room: each list keeps one whole row in view, tighter under 760px of height, and the open session is brought there once: `useCurrentRowInView` in Pinned, `useRowWindow` in Sessions, which draws only the rows near the view.
- Sidebar session dots: a row's dot is `switcherDotOf` (`PinnedSessions/`): `warning` when `attentionCountOf` counts the session and none of its reasons is `danger`, `info` while it runs. `PinnedSessionRow` draws it as a `StatusMark` dot with the state's words as its label, else the row keeps its own mark (`surfaces/session-marks.test.tsx`, `bitbucket-page.rows.tsx`).
- Monitoring panel: `monitoringDrawerRegistration` renders `LazyMonitoringDrawer`, which loads `MonitoringDrawer` on first open. The drawer draws `MonitoringPane`.
- Monitoring drawer: `toggleRailTool` toggles the workspace drawer, and `UNSAVED_DRAWER_KINDS` excludes it from saved layouts. The Monitor is a side panel (`DRAWER_KINDS`, `place` row, `rowMin` 180).
- Cut cells: `MonitorItemName` and `MonitorItemRow` put the name and the command in a `Tooltip`, never a native `title` (`MonitoringPane/index.test.tsx` covers the name).
- Monitoring signal: `ToolRailFrame` (the tools in the footer bar) feeds `toolCountOf` and `portsFactOf` from `monitoringSignalOf` and `monitoringAttentionOf`. The Now chip reads the same two, and the sidebar has no Monitoring signal.
- Fit columns: `FitColumns` (`packages/ui`) keeps the columns of `MONITOR_COLUMNS` whose minimum widths, gaps and edges fit, and drops the lowest priority first. Every row reads the same set through `FitRow` (`MonitoringPanel.test.tsx` covers 900, 520, 440, 380 and 320).
- Scan errors: a scan that answers nothing is an error that keeps the old snapshot (`createMonitorRefresh`). `MonitoringPane/index.test.tsx` and `SessionTools/index.test.tsx` cover the pane and rail.
- Groups and totals: `useMonitorBoard` reads `monitorItemsOf` rows through `sessionGroupsOf` and `monitoringTotalsOf`. The CPU and memory history is the 60 reading ring in `monitorHistory`.
- Disk: `monitor_disk` answers through `useMonitorDisk`, refreshed on mount and every 5 minutes. A group with no measure shows none.
- Stop wait: `scheduleStop` (`store/slices/monitoring/scheduleStop.ts`) records a `PendingStop` in `monitorPendingStops` and arms one timer per pid (`stopTimers.ts`) for `STOP_WAIT_MS` (5000). A second stop of the same pid is ignored.
- Stop ends: `cancelStop` clears the timer and the entry, and `stopNow` fires it at once. Agent ledger kinds (turn, chat, planner, summary) skip the wait. `monitorLastStop` is set only after the process is gone.
- Row requests: Force stop and Show command line are window events (`PORT_FORCE_EVENT`, `PORT_COMMAND_EVENT`) that the row listens to through `useRowRequests`. `port.stop.test.ts`, `MonitoringPane/index.test.tsx` cover the wait, Cancel, Stop now, the refusal and the group stop.
- Attention: `monitoringAlertsOf` returns the alerts in the order hot, stuck, memory, conflict, pin down. The thresholds are in `MONITORING_ALERT_THRESHOLDS` (`hotReadings` 36 at 5 seconds, `memoryBytes` 2 GB).
- Attention readers: `monitoringAttentionOf` feeds the rail and the Now chip from the store, so it never reports stuck. `useMonitoringAlerts` feeds the pane and adds it from the idle counts. `alertSummaryOf` writes the chip line and `alertTextOf` the pane line.
- Dock fold: next the solver folds one cell at a time into its nearest neighbor (`foldStatesOf`). The order is `dockFoldOrderOf`: least recently focused first, a tool with activity last (`dockBusyKindsOf`: a terminal that needs attention, a pinned port that is down). A fold is derived at render and never written. `dockFoldOrderOf.test.ts` covers the order.
- Terminal in the dock: `TerminalDrawerBody` has no row of its own: the dock head carries one tab per terminal (`TerminalHeadTabs`), and the short `TerminalScopePicker` chip sits at the head's end and the Run menu floats in the corner of the terminal body. The chip's menu lists one place per `mountId` from `worktreeTabsOf`, attached and on disk, and a pick opens through `openSessionTerminal`, which reuses the live shell at that folder. `TerminalDrawer/index.test.tsx` and `worktreeTabsOf.test.ts` cover each case.
- Command strip: `TerminalCommandSuggestion` keeps the first `run-failing-test` or `next-script` move of the track on screen (`terminalCommandMoveOf`). `commandRunOf` decides run or type, and only then it mounts `TerminalCommandRunner`. Typed text comes from `promptTextOf`: a cd to its folder first, never a return at the end. It writes only to the terminal on screen, and Add to prompt is off while that shell is busy or ended. It runs through the same runner as Next, so Not now has Undo. `TerminalCommandSuggestion/index.test.tsx`, `commandRunOf.test.ts` and `terminalCommandMoveOf.test.ts` cover each case.
- Dock per window: `useWindowLayout` starts `useWindowDockGrid`, which saves the dock of the workspace window under `shell.dock` and shows it whole at launch. A session change moves nothing. The rules and the failure table live in [dock-grid.md](../navigation/dock-grid.md#the-dock-saved-on-the-window). `watchWindowDockGrid.test.ts` covers each case.
- Page memory: the `monitoring-view` slice (`store/slices/monitoring-view/`) holds the Monitoring search text and open folds (`monitoringViews`) and the Terminal Archived fold (`terminalArchivedOpen`). Both are stored per workspace, and every write names its workspace.
- Process folds: a fold on a process is keyed `proc:<pid>:<birthId>:...` (`processFoldKey`); `birthId` is the native birth time (macOS seconds and microseconds, Linux boot time and start ticks). `startedAt` stays milliseconds for display. A reused pid starts closed. A failed lookup (another user's process) gives a null `birthId`. The key then uses the pid and the command line. The fold is pruned only when the pid disappears. A full snapshot drops the keys of processes it no longer lists (`pruneProcessFolds`, called from `createMonitorRefresh`).
- Scroll: `useScrollMemory` keys it `monitoring:<workspace>:<target>`, so the full list and each branch keep their own position.
- Address: `{ kind: 'monitoring', target: { workspaceId, projectId, branch } }` in `store/slices/navigation/studio.ts`. The same branch name in another workspace or repository never matches.
- Ledger: every spawn records `agentId`, `runId` (the workflow run), `mountId` and the `branch` read from the worktree HEAD at spawn (`proc/ledger.rs`, `proc/git_head.rs`). Terminals and scripts take `mountId` from the session mount that holds their folder (`ledger::mount_id_in`). In memory only, no table. `process_ledger_list` reads each row at its mount's current folder (`session_worktrees` by `mountId`, else the recorded folder). `branchPath` says where the branch was confirmed on this read. `ledgerMountOf` prefers the recorded mount and branch over the mount's current branch, unless the ledger confirmed that branch outside the mount's current folder.
- Branch rename: a gone branch follows a rename only through a `Branch: renamed` reflog line that names it (`git_head::renamed_to`), never through HEAD. The line must be dated at or after the process start, from a name not recreated since. It must sit after the reflog line seen at spawn (`git_head::reflog_mark`). The rename chain in that reflog must end at its own name. When no reflog still holds the spawn line (pruned or rewritten), the plain lookup without the spawn line runs instead. Without such a line the recorded name stays. The lookup runs with the ledger unlocked, reads each reflog back to the start only, and is cached until the ref folders change.
- Polling: `useMonitorPolling` takes `isEnabled`, and every caller joins one shared interval in `joinMonitorPoll`.
- Ownership: `ownedMountsOf` merges `sessionMounts` with the hydrated `sessionProjectMounts`, and `selectPortRows` and the page both read it. `mountContaining` maps a process or terminal to the mount whose worktree holds its path (cwd included) and never matches a null path.
