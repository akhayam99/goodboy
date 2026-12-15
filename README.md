<div align="center">

<a href="https://goodboy-ai.dev"><img src="./docs/readme/readme-hero-dark.webp" width="100%" alt="A Harborline session where the Lead has three agents on one task, two done and one still reviewing, with the test run in the terminal below and the changes on the right"></a>

<br>

# Goodboy

**The agentic development environment for your coding agents.**<br>
Run them side by side and let Goodboy pick the right model and effort for every step.

**Download for** [**macOS**](https://github.com/akhayam99/goodboy/releases/latest) &nbsp;&bull;&nbsp; [**Linux**](https://github.com/akhayam99/goodboy/releases/latest)

[Live demo](https://demo.goodboy-ai.dev) &nbsp;&bull;&nbsp; [Features](#what-it-does) &nbsp;&bull;&nbsp; [Documentation](#documentation) &nbsp;&bull;&nbsp; [Changelog](./CHANGELOG.md)

One goal in, a reviewed branch out. Free, and no account.<br>
Goodboy pushes nothing until you say so. The app has no servers of ours. See [Your data](./SECURITY.md#your-data).

[![Stars](https://img.shields.io/github/stars/akhayam99/goodboy?style=flat&logo=github&label=stars&color=0e9aa4)](https://github.com/akhayam99/goodboy/stargazers)
[![Release](https://img.shields.io/github/v/release/akhayam99/goodboy?style=flat&label=release&color=0e9aa4)](https://github.com/akhayam99/goodboy/releases/latest)

</div>

<br>

## What it does

### Agents and tools

Goodboy connects the coding agents you already pay for, Claude Code, Codex, Cursor, Gemini and many more, on your own plans or on local models. It also connects GitHub, GitLab, Bitbucket, Jira, Linear, Sentry and Slack, so your issues, errors and threads sit beside the agents. [Docs →](./docs/providers.md)

### Workspace

A workspace holds one repo or a folder of several, and one session can work across them. Star the ones you use most and switch from the sidebar. [Docs →](./docs/features/workspace.md#workspace-with-several-folders)

<img src="./docs/readme/readme-workspace-dark.webp" width="100%" alt="The Harborline workspace settings with ledger-core open: its description for the agents, base branch, folder and pinned scripts">

### The Lead

The Lead splits each task and runs a team of agents on it. Each task gets a plan and parallel agents, each in its own git worktree: one builds, one tests, one reviews. [Docs →](./docs/features/agents.md#lead)

<img src="./docs/readme/readme-team-dark.webp" width="100%" alt="The Lead chat after a Tester, an Implementer and a Reviewer finished the payout export">

### Models by weight

The Lead weighs every step and sends it to the model that fits. Hard design goes to heavy models and small edits to light ones, so your plan lasts longer. [Docs →](./docs/features/providers.md#models-by-weight)

<img src="./docs/readme/readme-weight-dark.webp" width="100%" alt="Models by weight: heavy, standard and light, each with its Claude, Codex, Cursor and Gemini models">

### Session report

When the agents finish, the session report says what was done, why, and what changed. [Docs →](./docs/features/artifacts.md#report-as-a-document)

<img src="./docs/readme/readme-report-dark.webp" width="100%" alt="A session report: retried webhooks no longer double credit">

### Review

The agents answer every review comment with a fix in the same pull request. Each comment shows its proposed change, and the reply goes back to the pull request when you post it. [Docs →](./docs/features/review.md#resolve)

<img src="./docs/readme/readme-review-dark.webp" width="100%" alt="Eight review comments on pull request 318, four already fixed">

### Meetings

Every call in your calendar keeps its transcript, and Goodboy writes the report you ask for. [Docs →](./docs/features/meetings.md#the-meetings-page)

<img src="./docs/readme/readme-meetings-dark.webp" width="100%" alt="The calendar week with the Northwind sync open: transcript saved, report summary and decisions">

<br>

## More in the app

- **[Browser](./docs/features/keyboard.md#point-at-part-of-a-page)**: open your dev server beside the session, press **⌘⇧C** and click the part of the page you want changed
- **[Monitoring](./docs/features/workspace.md#monitoring)**: see what runs on this Mac, grouped by session, and stop what you don't need
- **[Storage](./docs/features/storage.md#worktree-folders)**: free old worktrees, removed only when you say so, with **Undo**
- **[Workflows](./docs/features/workflows.md)**: save the steps you repeat, each with its role, model and effort
- **[Usage limits](./docs/features/providers.md#usage-limits-chip)**: see what each plan has left before a run stops
- **[Worktrees](./docs/features/workspace.md#worktrees)**: one branch per session, kept apart from your checkout
- **[Terminal](./docs/features/keyboard.md#terminal)**: a real login shell next to the session
- **[Ask](./docs/features/agents.md#ask-in-a-session)**: ask where any session stands, without leaving it

The [feature guide](./FEATURES.md) covers every area, and [goodboy-ai.dev](https://goodboy-ai.dev) tells the same story in a minute.

<br>

<a id="where-your-work-lives"></a>

## Privacy

- Tasks, decisions, settings and usage records stay on your computer, in `~/.goodboy`
- Your prompts go to the provider you chose
- Tool keys stay in your system credential store
- You don't need an account, and there's no Goodboy server

[What leaves your machine](./SECURITY.md#your-data) lists every request Goodboy makes.

<br>

## Install

On **macOS**, with Homebrew:

```bash
brew install --cask akhayam99/tap/goodboy
```

Or pick a package from the [latest release](https://github.com/akhayam99/goodboy/releases/latest):

- **macOS**: the `.dmg`, then drop Goodboy in Applications
- **Linux**: `AppImage`, `.deb` or `.rpm`

Sign in to each coding agent from the app, or paste its key.

<br>

## Run from source

Goodboy is built with **Tauri 2**, **React 19**, **TypeScript** and **SQLite**. You need **Node 22** or newer, **pnpm 10.33.4** and a **Rust** toolchain.

```bash
pnpm install
pnpm tauri:dev
```

- `pnpm tauri:build` produces a production build
- The [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) list the platform packages
- The [desktop notes](./apps/desktop/README.md) cover the local loop

<br>

## Documentation

Start with the page for what you want to do:

- [Your first task](./docs/first-session.md): from install to a merged pull request
- [Concepts](./docs/concepts.md): sessions, workspaces, projects and how they fit
- [Providers](./docs/providers.md): installation and sign-in for each one
- [Workflows](./docs/workflows.md): steps, the orchestrator and hands-free runs
- [Keyboard shortcuts](./docs/features/keyboard.md): every chord, by area
- [Where your data lives](./SECURITY.md#your-data): what stays on your computer and what leaves it
- [Query bridge](./docs/query-bridge.md): how agents read from your tools
- [Walkthroughs](./docs/walkthroughs/fix-a-failing-check.md): fix a failing check, comment on a plan, review with comments in place

Working on Goodboy? Start at the [contributor map](./docs/README.md), then read [Architecture](./docs/architecture.md).

<br>

## Contributors

[<img src=".github/contributor-akhayam99.png" width="56" height="56" alt="Amin Khayam">](https://github.com/akhayam99)
&nbsp;
[<img src=".github/contributor-teckperry.png" width="56" height="56" alt="Luca Laudiero">](https://github.com/teckperry)
&nbsp;
[<img src=".github/contributor-lucapav01.png" width="56" height="56" alt="LucaPav01">](https://github.com/LucaPav01)
&nbsp;
[<img src=".github/contributor-samux01.png" width="56" height="56" alt="Samuele">](https://github.com/Samux01)
&nbsp;
[<img src=".github/contributor-stefanozanini.png" width="56" height="56" alt="Stefano Zanini">](https://github.com/stefanozanini)

<br>

## Support Goodboy

The best help is to run Goodboy on your real work and tell us what you find.

- Use Report a bug in the app when something feels off, or you have an idea
- Open an [issue](https://github.com/akhayam99/goodboy/issues)
- Send a pull request
- Leave a star if it earns one

[![Star Goodboy on GitHub](https://img.shields.io/github/stars/akhayam99/goodboy?style=flat&logo=github&label=star%20Goodboy&color=0e9aa4)](https://github.com/akhayam99/goodboy/stargazers)
