# Set up

Get from install to a first agent. Check the agents on this Mac, make a workspace from your folders, link your tools and tell agents who you are.

### Your agents

Setup opens on your agents, step one of three from install to a first agent reading your code. The three steps are **Agents**, **Workspace** and **First session**, and the first opens with the welcome and the line that Goodboy pushes nothing until you say so.

#### Check your agents

Goodboy runs the coding agents already on this Mac, and one ready agent is enough. Claude, Codex, Cursor, Gemini and Copilot each have a row. Each row says where its CLI stands:

- **Ready**, with its version and account.
- **Not signed in**, with **Sign in**.
- **Not installed**, with **Install** and the exact command.
- **Can't start**, with the CLI's output and **Check again**.
- **Update needed**, with **Update**, when the CLI is too old to report its sign in.

Rows check again when you come back to the window. The agent marked **Default** becomes the default of your first workspace. Providers billed by API key sit behind **Use an API key instead**.

#### Leave and resume setup

Nothing is saved until you create a workspace.

- **Set up later** sits in the header. The next launch opens at the step you left.
- Escape goes back one step and never ends setup.
- If one step of the launch takes ten seconds, the splash says so and offers **Restart**.
- If making the workspace fails, the reason shows in the action row of the Workspace step and the buttons stay.
- A setup card on the Board counts the three steps, **Setup · 2 of 3** beside a small meter. It folds finished steps into one line, gives the open step the one button, and offers **Resume setup** while setup is paused.

#### First session

The last step is **Write your first task**: the same **Start a run** field a session uses, empty. A Lead plans the task in its own branch, and nothing is pushed. Under the field one line says who works, and **Change** opens the rest.

- With a task tool connected and an open issue, the issues appear above the field. Picking one writes its goal into the field, and you can edit it. **Start** starts the Lead on it, with the issue linked. No second form opens.
- With no tool, a **Connect Linear or Jira** link opens the tools and brings you back.
- **Skip** ends setup and keeps what you wrote.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-agents-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-agents-light.webp" alt="The first setup screen, the Agents step under the heading Welcome to Goodboy, with the steps Agents, Workspace and First session and Set up later along the top: Claude Ready and marked Default with Claude Code 2.1.280 and its account, Codex Not signed in with Sign in, Cursor and Copilot Not installed with Install, Gemini Not installed with Set up, the Use an API key instead row, the line 1 ready, checks again when you come back, and Continue">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Your first workspace

A workspace is what you work on: one repository, or a folder that holds several. Nothing is saved until **Create**.

#### Add a folder

Drop a folder or press **Choose folder** (⌘O). The workspace takes the folder's name, so acme-web becomes Acme web, which you can edit in place.

- A folder of repositories shows them all checked.
- A plain folder asks whether it is a **Code project** or **Documents**. The answer is preselected from what the folder holds, with git offered at **Create** for code.
- A folder another workspace holds asks whether to move it here.

#### Find folders

Under the drop area, **Likely folders** lists the places code usually lives, as boxes to tick. It shows only the ones this Mac has: ~/code, ~/dev, ~/Developer, ~/work and the like, plus ~/Documents on macOS.

A tick reads nothing. **Look in 2 folders** reads the ticked ones, and their repositories appear checked.

#### Clone a repository

A repository that isn't on this Mac clones from the same step. **Clone it** takes a GitHub, GitLab or Bitbucket address: `https://github.com/owner/name`, `git@github.com:owner/name.git` or `owner/name`, which asks for the host.

- The destination starts as `~/Developer/<name>` and stays editable.
- The clone shows its progress with **Cancel**, and a cancel removes the partial folder.
- A folder that already holds files is never overwritten. Setup offers the next free name, such as `name-2`.
- A private repository clones with the login `gh`, `glab` or git already holds. With none, **Sign in to GitHub** opens under the line and the clone goes on by itself. For GitLab and Bitbucket the line names the command to run.
- A network failure offers **Retry**.
- On success the folder is added exactly like a ticked one.

**Start from scratch** makes a new repository instead.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-workspace-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-workspace-light.webp" alt="The Workspace step of setup, Your first workspace: the line A workspace is what you work on, a repository, a folder of repositories, or a folder of documents, a drop area reading Drop a folder here, a tick list with ~/Code and ~/Documents, Clone it, Start from scratch, and Back and Choose folder">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Workspaces

Each workspace has one page in Places, with an Overview, then tabs for its projects, workflows, rules and models. A window with no workspace open lists your workspaces with their folder count and where their folders live. It also holds the Goodboy tile with the version. **New workspace** (⌘N) opens the same form in place. With no workspace yet, the page says where setup paused and offers **Resume setup**. **Reopen the last workspace on launch** opens your last workspace at launch instead.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-home-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-home-light.webp" alt="Workspaces with the Goodboy tile, the Workspaces list with Harborline 3 projects, Northwind 2 projects, Acme web 1 project and Cascadia 4 projects, each with where it lives and when it was last opened, a New workspace button, and the switch Reopen the last workspace on launch">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### One page per provider

Each provider has its own page in **Accounts** with its usage first, then a monthly limit, the models shown in the picker, your account and what works with it. Providers billed per token say so instead of showing usage windows.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-provider-page-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-provider-page-light.webp" alt="The Claude page in Accounts: a warning that Claude is about to run out, Usage with a 5-hour window at 85% used and a Weekly bar at 48% used, Models in the picker showing Haiku, Sonnet, Opus and Fable, and the Account group">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Update the provider CLI

When a model needs a newer provider CLI, the provider page says so and one button installs it. The update waits for running turns to finish.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-cli-update-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-cli-update-light.webp" alt="The Account group at the foot of the Claude page: the signed in account with Max plan, an Update needed badge, and a banner reading Fable 5.2, Opus 5.6, Opus 5.5, Sonnet 5.6, Sonnet 5.5 and Haiku 5.5 need a newer Claude CLI, You have Claude CLI 2.1.260, Update to 2.1.354 or newer, with an Update Claude CLI button and a collapsed Permissions row">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Permissions for each provider

See which permission modes a provider can honor before you pick one, from **Read only** to **Full access**. A mode a provider can't honor never runs looser: it falls back to a stricter one and the table says why.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-permissions-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-permissions-light.webp" alt="The Permissions table on a provider page: Read only Works, Ask first Not available, Edits allowed Partly, Full access Partly, Rules Not followed and Role limits Not enforced, each with its reason in words">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Integrations

Connect GitHub, GitLab, Bitbucket, Linear, Jira, Sentry and Slack from **Accounts**, and see the account behind each. A folder can use a different account than its workspace. Keys stay in your system credential store. Every account is a row with one word for its state. When something is wrong the row has one button that fixes it there: **Update**, **Sign in** or **Renew**. A GitLab token turns amber a week before it ends. A page menu holds **Open in Tasks**, **Check again** and **Disconnect**.

Goodboy asks each tool whether your key still works. A key that ended or was removed reads **Key refused** in red, and its page takes a new one. With no network the last answer stays. **Renew** takes a new key and says what went wrong: the key, a missing right or no answer.

Every tool connects in three steps: the page where the key is made, a paste, and the proof with your name and what the key can do. An account this Mac already has comes first, in one button. The page asks to read. Another button asks to write too. GitHub needs no token: you give a short code to github.com and come back signed in. A Mac without the GitHub CLI installs it in the same place.

Where a tool is missing, the same steps open there: in a chat whose agent needs it, on a pasted issue, on a record, on checks. What only reads goes on by itself after. A push or a reply waits for you.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-integrations-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-integrations-light.webp" alt="The GitHub page in Accounts: what GitHub does in Harborline (Your pull requests, Reviews waiting on you and Issues in Tasks), the all workspaces account connected as harborline-bot with a personal API key, and Use a different key for Harborline">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### About you

Tell agents once who you are and how you like to work, in four short fields. **See who reads what** shows which agent role reads each part, and **Explanations** collects what agents explained to you about your topics.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-about-you-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-about-you-light.webp" alt="The About you page in the workspace Rules tab: Your job (Tech Lead, Backend Engineer), About your work, How agents should work with you, Explain more when it touches (Rust, Database migrations, Idempotency), the Explanations count with Open and a See who reads what link">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### iPhone

Pair Goodboy for iPhone with this Mac and follow your sessions from the phone over your local network. Every paired phone reads sessions. By default it can also reply and approve. Merging pull requests and starting sessions stay off until you switch each on for that phone.

- **Pair an iPhone** in Search or run shows a QR code to scan with the phone.
- The **iPhone** page in Settings lists your paired phones and what each may do. A phone paired before merging got its own switch has it off, and its row says so until you read it. It joins the Settings pages once a phone is paired.
- A phone icon sits before the bell in the top bar and shows whether the phone is Live or Offline.

### Settings

Settings opens from the foot of the places rail or with **⌘,**, on the page you used last. It is a page like the others: the places rail stays visible.

#### Pages

Its pages sit in their own list at its left, which folds. Each page is one thing you came to change.

- The one group, with no heading, holds Look and alerts, Voice and meetings, Editor, terminal, git, Keyboard shortcuts, Storage, and Updates and backup.
- Settings is only for This Mac. Projects, About you, **Models**, Permissions, Branches and Review replies live on the Workspace page. An old link or a search opens them there.
- The run defaults live on the **Rules** tab, in **Initiative**, and so does the most an agent may do. The Lead model and the weights live in **Models**.
- The **iPhone** page joins the list once a phone is paired. Until then Search or run finds it.
- The **Now** pill in the top bar lists your iPhone under **This Mac**. Its row says Live, Offline or a pairing problem, and a click opens the iPhone page. A switch on that page hides the row.

#### Find a setting

**Search or run** (**⌘K**) finds any setting by its name, its old name, its help line or the words people use: "full access", "vs code", "start over". Settings has no search field of its own.

- A result names the setting and its page. It opens the page and lights the row for a moment.
- Searching Providers or Integrations finds **Go to Accounts**. Runs, Run defaults or Start as finds **Rules › Initiative**.
- Every page and every setting is in Search or run, tagged Setting. A dot marks a page that needs you.

#### Look and alerts

- **Look** holds the theme, **Glass** and **More contrast**. Search or run has the theme too: type Theme for **Theme: dark**, **Theme: light** and **Theme: system**.
- **More contrast** gives stronger borders, hover marks and quiet text. It turns on by itself when your system asks for more contrast, and on request with the switch, which is remembered on this Mac.
- **Glass** lets your desktop show through the left column, the bars and the menus. The page you read stays solid. Search or run has it too: **Turn on glass** and **Turn off glass**. The choice is remembered on this Mac.
- **When an agent needs you** holds **Banner** and **Number on the Dock icon**. The banner asks once and the number starts on. Both are remembered on this Mac.
- **When the app opens** holds **Go back to the last workspace**.

#### Voice and meetings

How you talk to Goodboy, and what happens when a call starts: the offer to transcribe, the language of your calls and the transcripts on this Mac.

#### Updates and backup

The version you run with **Check now** and **What's new**, the switch to download new versions by itself, your backup file, and **Delete all data**. A new version puts its dot on this page.

#### Editor, terminal, git and storage

- **Editor, terminal, git** holds the apps that open your files, whether Goodboy looks for new commits, and a simpler drawing for the terminal.
- **Storage** ends with the search index, since the index is disk too.
- When folders hold an After merge rule of their own, its row says how many ("2 folders use their own"). A folder's own rule is marked **From project**, so you stop wondering why one folder behaves differently.

**Also in this area**

| Feature       | What it does for you                                           |
| ------------- | -------------------------------------------------------------- |
| Settings rail | Each settings area says what needs you, like folders not found |

## Under the hood

This part is for contributors and agents who change the feature.

- Update needed: `agentRowOf` turns a found CLI whose auth reason is `cli_too_old` into the `outdated` row, and its button runs `updateProviderCli`. The version gate is in `docs/providers.md`, How the checks read the answer.
- Settings in several windows: `listenSettingChanges` reads the `goodboy:data-changed` event described in `docs/event-bus.md`.
- Settings rail: `settingsDirectory` builds the one group. `appSectionOf` opens the old `updates` id on Look and alerts and the old `advanced` id on Editor, terminal, git (`devtools`). `workspaceAddressOf` sends every old workspace section id and row to the Workspace page. Models and every model row id go to Models. The old Runs page and its rows go to Rules, Initiative. iPhone is hidden until `useIsIphonePaired` reads a paired phone from `bridge_status`.

- Settings beside the places rail: `apps/desktop/src/App.tsx` supplies `AppShell.leftRail`; `apps/desktop/src/app/components/ShellLeft/index.tsx` keeps Settings in its foot.
