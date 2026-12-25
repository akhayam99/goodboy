<div align="center">

# Goodboy

**The agentic development environment for your coding agents.**<br>
Run them side by side and let Goodboy pick the right model and effort for every step.

**Download for** [**macOS**](https://github.com/akhayam99/goodboy/releases/latest) &nbsp;&bull;&nbsp; [**Linux**](https://github.com/akhayam99/goodboy/releases/latest)

One goal in, a reviewed branch out. Free, with no account.<br>
Goodboy pushes nothing until you say so. The app has no servers of ours.

<a href="https://getgoodboy.dev"><img src="./docs/readme/readme-hero-dark.webp" width="100%" alt="A Harborline session: the Lead runs three agents on one task, tests run below and the changes sit on the right"></a>

[Live demo](https://demo.getgoodboy.dev) &nbsp;&bull;&nbsp; [Features](#what-it-does) &nbsp;&bull;&nbsp; [Documentation](#documentation) &nbsp;&bull;&nbsp; [Changelog](./CHANGELOG.md)

[![Stars](https://img.shields.io/github/stars/akhayam99/goodboy?style=flat&logo=github&label=stars&color=0e9aa4)](https://github.com/akhayam99/goodboy/stargazers)
[![Release](https://img.shields.io/github/v/release/akhayam99/goodboy?style=flat&label=release&color=0e9aa4)](https://github.com/akhayam99/goodboy/releases/latest)

</div>

<br>

## What it does

Goodboy runs the coding agents you already pay for, Claude Code, Codex, Cursor, Gemini and more, on your own plans or on local models. GitHub, GitLab, Bitbucket, Jira, Linear, Sentry and Slack sit beside them. [Docs →](./docs/providers.md)

### The Lead

The Lead splits the task and runs a team of agents, each in its own worktree. One builds, one tests and one reviews. [Docs →](./docs/features/agents.md#lead)

<p align="center"><img src="./docs/readme/readme-team-dark.webp" width="640" alt="The Lead chat after a Tester, an Implementer and a Reviewer finished the payout export"></p>

### Models by weight

Each step goes to the model that fits it, heavy for hard design and light for small edits, so your plan lasts longer. [Docs →](./docs/features/providers.md#models-by-weight)

<img src="./docs/readme/readme-weight-dark.webp" width="100%" alt="Models by weight: heavy, standard and light, each with its Claude, Codex, Cursor and Gemini models">

### One page per workspace

The Workspace page holds a workspace's projects, workflows, rules and models in one place. It opens on the Overview: its repos, open pull requests, spend and rules at a glance. [Docs →](./docs/features/workspace.md#the-workspace-page)

<img src="./docs/readme/readme-workspace-overview-dark.webp" width="100%" alt="The Harborline Workspace page on its Overview: four projects, Claude and Codex spend, four open pull requests, rules and accounts">

### One session, several repos

A session mounts every repo its task needs, and each one gets its own branch and pull request. [Docs →](./docs/features/overview.md#projects)

<p align="center"><img src="./docs/readme/readme-workspace-dark.webp" width="560" alt="A session with two projects mounted: payments-api with pull request 318 in review and 311 merged, and notify-relay with 57 running its checks"></p>

### Review

The agents answer every review comment with a fix in the same pull request. [Docs →](./docs/features/review.md#resolve)

<p align="center"><img src="./docs/readme/readme-review-dark.webp" width="360" alt="One review comment open in a drawer: the reviewer asks to cap the retries, and the proposed change sits below"></p>

### Session report

When the agents finish, the report says what was done, why, and what changed. [Docs →](./docs/features/artifacts.md#report-as-a-document)

<p align="center"><img src="./docs/readme/readme-report-dark.webp" width="480" alt="A session report: what was wrong with retried webhooks and where it came from"></p>

### Meetings

Every call in your calendar keeps its transcript and the report you ask for. [Docs →](./docs/features/meetings.md#the-meetings-page)

<img src="./docs/readme/readme-meetings-dark.webp" width="100%" alt="The calendar week with the Northwind sync open beside it: report summary, decisions and actions">

The [feature guide](./FEATURES.md) covers the rest: browser, terminal, workflows, usage limits, worktrees and more.

<br>

<a id="where-your-work-lives"></a>

## Privacy

Your work stays on your computer, in `~/.goodboy`. Goodboy has no server, no account and no telemetry. Your prompts go only to the provider you chose, and your keys stay in your system credential store. [What leaves your machine](./SECURITY.md#your-data) lists every request.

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

## Documentation

- [Your first task](./docs/first-session.md): from install to a merged pull request
- [Concepts](./docs/concepts.md): sessions, workspaces and projects
- [Providers](./docs/providers.md): install and sign in to each agent
- [Keyboard shortcuts](./docs/features/keyboard.md)

<br>

## Run from source

Goodboy is built with **Tauri 2**, **React 19**, **TypeScript** and **SQLite**. You need **Node 22** or newer, **pnpm 10.33.4** and a **Rust** toolchain.

```bash
pnpm install
pnpm tauri:dev
```

`pnpm tauri:build` makes a production build, and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) list the platform packages. Working on Goodboy? Start at the [contributor map](./docs/README.md).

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

## License

Goodboy is open source under the [MIT license](./LICENSE.md).

<br>

## Support Goodboy

Run it on your real work and tell us what you find. Report a bug from the app, open an [issue](https://github.com/akhayam99/goodboy/issues) or send a pull request. A star helps too.
