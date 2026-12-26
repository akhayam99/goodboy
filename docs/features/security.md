# Security, backup and updates

Keep tokens out of what you save, move your setup between machines, and update without losing data. Goodboy checks locally, backs up before it changes your data, and tells you what each release does.

### Security findings

Catch a token pasted into a saved script before it travels. Each time you save a project script, Goodboy checks it for keys and tokens on your Mac. Findings show under **Secrets in saved scripts** on **Workspace › Rules › Trust**, and on the workspace's **Permissions** page. **Not a secret** dismisses one and **Flag again** brings it back.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-findings-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-findings-light.webp" width="658" alt="Secrets in saved scripts: 1 saved script looks like it contains a token, seed-sandbox, Token ending 9f2c, with Details and the Not a secret button">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Trusted repositories

Load a repository's agent settings, hooks and tool servers only once you trust them. A cloned repository starts untrusted, so its agents still run and its own config waits. An agent that would load that config anyway doesn't start: Cursor on Full access, or OpenCode, Copilot and Antigravity when the repository ships plugins or hooks for them.

**Workspace › Rules › Permissions › Trusted repositories** lists each repository that ships one. **Look and trust** shows the files first, and **Stop trusting** takes it back. If the config changes, Goodboy asks again, and it never loads the config of a branch from a fork. Trust never changes what an agent may do. Projects you had before this update stay trusted, and a notice says so once.

A copied folder whose own git settings run a program asks the same question. Goodboy runs none of those programs before your yes.

### Pull requests and merging

Choose from which level the Lead opens a pull request by itself, and when that pull request merges. **Workspace › Rules › Initiative › Pull requests** saves each choice at once.

**Open pull requests by itself** is **From level 3** by default. From the level you pick up to level 5 the Lead opens the pull request without asking; below it the Lead asks first. **Never, ask me** asks at every level. A goal that asks for a pull request in words opens it at any level. The level menu says, level by level, whether the Lead opens a pull request by itself.

Merging is set separately:

- **Ask in the chat** is the default. When your goal or the workflow asks for a merge, the run opens the pull request and asks you once in the chat, for the commit you see. A yes counts for that commit only: before a newer one is pushed, Goodboy takes the yes back, and then asks again. **Stop** takes it back too. A no leaves the pull request to you.
- **When the goal says so** merges without asking, only when your goal or the workflow asks for it in words.
- **Never** keeps every merge yours, even when a goal asks.
- **When checks pass** merges each pull request a run opens on GitHub, once reviews and checks pass. Other hosts wait for you. You pick the merge method and can cancel it on the pull request.

Every merge goes through the host's own auto-merge, so only GitHub pull requests merge this way. On GitLab and Bitbucket the pull request waits for you. A run never releases or deploys on its own. If a save fails, the old choice stays and the page says why. Goodboy never force pushes to the default branch of a repository or to the base branch of a mount, from a button, a run or an agent's request. If it cannot tell which branch is the default, it refuses force pushes and still allows plain ones.

### Findings kept out of the export

Move your setup to a new machine without carrying a flagged token. An export leaves out the script that holds it, unless you include it on purpose.

### Export and import your setup

Move your setup to another Mac, or keep a copy.

#### Export

Press **Save a file** in **Settings › This Mac › Updates and backup**. **Choose what's inside** lists the parts, such as workspaces, workflows and saved scripts. **Never included** lists what always stays behind, keys and sign-ins first.

A finished export says **Saved** with the file name and a button to show the file.

#### Import

- **Import** shows what it adds and what it replaces before writing, and never deletes.
- **Merge into** adds to a workspace you have. **Add as a new workspace** leaves that one alone, and its new sessions start with Full access. **Reconnect** brings back one you disconnected, with its folders.
- A folder another workspace holds stays there, and the preview names that workspace. A workspace you didn't choose is never touched.
- A value the backup doesn't have never erases yours.
- A saved GitLab or Jira sign-in stays on its own address. If the backup names another one, the preview shows both and keeps yours.
- The preview lists every allow rule and the first line of every script, and it carries the file's SHA-256. Import refuses a file that changed after the preview.
- A rule that allows anything needs its own checkbox.
- Imported scripts arrive disabled until you open one and save it.

A failed export or import goes to the log with **Retry**. A file that moved says so.

**Delete all data** sits alone at the end of the page and asks before it runs.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-export-import-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-export-import-light.webp" alt="Settings › Updates and backup, Export: checkboxes for Workspaces, Projects, Folder paths (off), About you, Workflows you made, Workflows the orchestrator wrote (off), Saved scripts, Permission rules, Limits, Linked integrations and App preferences, a collapsed Never included row, the Export button, and below it Import a backup with Choose file">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Backup before a data update

Goodboy copies your data before an update changes it. It makes a full copy and keeps the last two, and if the copy fails, the update doesn't start. A release that changes data in one direction says so in its changelog entry.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-backup-notice-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-backup-notice-light.webp" width="754" alt="The changelog entry for Goodboy 0.40.0 with its intro sentence about a new frame with places on the left, tools on the right and your sessions one key away, and the notice This version changes your data: To go back to 0.39, restore the backup">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Newer data guard

Open an older Goodboy on newer data without damage. It stops before touching anything and offers **Restore backup** or **Quit**, and your current data stays in a copy next to the database.

When the database can't be opened at all, the start screen offers **Retry** first, because a locked file is often temporary.

**Start with a new database** asks once, moves the file and its journals next to it as `data.db.unopened-<time>`, and starts with an empty database. Nothing is deleted.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-newer-data-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-newer-data-light.webp" alt="The screen an older Goodboy shows on newer data: This database was upgraded by a newer Goodboy, with the buttons Restore backup and Quit">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Updates

Get updates in the background, then see what is new. When one is ready, the Update mark at the foot of the rail opens a card with **Restart now** and **Later**, and a **What's new** link in its sentence. With agents running, **Restart when they finish** waits for them. The Updates band of **Settings › This Mac › Updates and backup** shows the installed version and **Check now**.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-updates-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-updates-light.webp" width="564" alt="The Update button at the foot of the places rail with its card open: Goodboy 0.67.2 is ready, Nothing is running, What's new, and the buttons Later and Restart now">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Changelog in the app

Read release notes inside the app, in the **What's new** tab of Help, searchable, with links into the screen each change touched. The Goodboy mark at the foot of the rail opens it, with a dot while new notes are unread.

- Every release in the list shows its version, its date and whether it is installed.
- A release that changes your data carries a quiet mark.
- Before an update, **What's new** shows every release it brings, and after one it covers the releases you skipped.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-changelog-update-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/security-changelog-update-light.webp" alt="What's new in help with a search box and the releases from 0.67.1 down to 0.66.4 in a list, and Goodboy 0.67.1 open on the right, marked Installed, with its new features and improvements">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Before and after pictures

See a change instead of reading about it. Release notes can show **Before** and **After** pictures, with a lightbox, in light and dark.

### Guide

Learn how Goodboy works in short chapters, one per page with Previous and Next. Open it from Help in the menu bar, or from Search or run.

- Help holds two tabs, **Guide** and **What's new**, with one search over both.
- Results lead with title matches and show a line of context. Press Enter to land on the point you need.
- The links at the end of a chapter open its screen.
- **Back to app** at the top left, or Esc, leaves Help.
- **Sponsor on GitHub** sits in its band.

**Also in this area**

| Feature     | What it does for you                                         |
| ----------- | ------------------------------------------------------------ |
| Update mark | A quiet mark at the foot of the rail when an update is ready |
