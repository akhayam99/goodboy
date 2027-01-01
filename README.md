<div align="center">

<br>

<img src="./docs/readme/readme-logo.png" width="88" alt="Goodboy">

### Hand a task to your coding agents<br>and get back a branch you can merge

**Goodboy** is an agentic development environment (ADE): a desktop app<br>that runs the coding agents you already use as one team.

<br>

<a href="https://github.com/akhayam99/goodboy/releases/latest"><img src="./docs/readme/readme-download-macos.svg" height="44" alt="Download for macOS"></a>&nbsp;&nbsp;&nbsp;<a href="https://github.com/akhayam99/goodboy/releases/latest"><img src="./docs/readme/readme-download-linux.svg" height="44" alt="Download for Linux"></a>

<sub>Free and open source, no account &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; <a href="https://demo.getgoodboy.dev">Try it in your browser</a> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; <a href="https://getgoodboy.dev/docs">Docs</a></sub>

<br>

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-logos-dark.svg"><img src="./docs/readme/readme-logos-light.svg" height="26" alt="Works with Claude Code, Codex, Cursor, Gemini, Copilot, OpenCode, OpenRouter, Moonshot, GitHub, GitLab, Bitbucket, Linear, Jira, Sentry and Slack"></picture></p>

<br>

<picture><source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="./docs/readme/readme-hero-still-dark.webp"><source media="(prefers-reduced-motion: reduce)" srcset="./docs/readme/readme-hero-still-light.webp"><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-hero-dark.webp"><img src="./docs/readme/readme-hero-light.webp" width="100%" alt="The app page by page: agents, a plan, the changes, a pull request, the board, tasks, the browser, voice and the calendar"></picture>

</div>

<br>

### How it works

You talk to the **Lead**. It reads your code, plans the work with you, and asks Goodboy to start an agent for each job.

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-run-dark.svg"><img src="./docs/readme/readme-run-light.svg" width="100%" alt="You give the Lead a goal, the Lead asks for a step, Goodboy checks it, starts an agent and reports back what changed"></picture></p>

The agent works on the branch of the task, so your own files don't change. A project that isn't online has no branches: the agent works in its folder, and you can undo each reply. Goodboy checks each step, runs your checks and, at the end, the branch goes online if you say so, or if your level allows it. If a provider reaches its limit halfway, the next one in your order takes over the job.

<br>

### The tools agents get

An agent asks Goodboy for what it needs, and Goodboy makes the call with your connection. You connect a tool once, and agents on any provider can use it.

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-tools-dark.svg"><img src="./docs/readme/readme-tools-light.svg" width="100%" alt="An agent asks Goodboy, which calls the tool: issues, pull requests, errors, messages, the browser or the repositories"></picture></p>

Agents started by the Lead can read, comment and reply. They can't push or merge: Goodboy does that itself, after its checks. Before a Scout buys or deletes anything in the browser, or messages people, it asks you.

<br>

<a id="where-your-work-lives"></a>

### What runs on your computer

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-parts-dark.svg"><img src="./docs/readme/readme-parts-light.svg" width="100%" alt="Goodboy runs on your computer: interface, engine, system layer and database. Prompts go to your agents, pushes and replies to your tools"></picture></p>

Goodboy has no server, no account and no telemetry. [Every request the app can make](./SECURITY.md#your-data) is listed on one page. To read the code, start from the [architecture](./docs/architecture.md).

<br>

### The agents

- **Scout, Investigator, Planner** and **Reviewer** read your code, find causes, plan and review. They change nothing.
- **Implementer, Tester, CI fixer** and **Docs** write code, tests, fixes and documentation.
- **Scribe** writes the pull request and answers reviewers.
- **Git** rebases, squashes and renames.

Up to four agents work at the same time. Small jobs go to light models and hard ones to the strongest you have.

<br>

### How much it asks you

1. **Asks often**: it stops before the plan, each agent and each push.
2. **Asks before risky steps**: the same, but agents that only read start by themselves.
3. **Works on its own**: it stops for the plan, then builds and pushes its branch.
4. **Asks only when unclear**: it stops when it needs a decision from you.
5. **Free to act**: it rarely stops, and it closes the work too.

You pick a level for each task. You can also set a spending limit, and the work pauses when it gets there. No level releases or deploys anything.

<br>

### What's in the app

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-plan-dark.webp"><img src="./docs/readme/readme-plan-light.webp" width="49%" alt="A plan with three steps and the button Approve and build"></picture>&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-changes-dark.webp"><img src="./docs/readme/readme-changes-light.webp" width="49%" alt="A comment on a changed line with the fix ready below it"></picture></p>

**[Plans](./docs/features/artifacts.md)**: the Lead writes the steps, and you approve them or ask for a change.<br>**[Changes](./docs/features/review.md#read-the-code)**: comment on a line, and an agent prepares the fix right under your comment.

<br>

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-pr-dark.webp"><img src="./docs/readme/readme-pr-light.webp" width="49%" alt="A pull request with its checks passed and two approvals"></picture>&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-voice-dark.webp"><img src="./docs/readme/readme-voice-light.webp" width="49%" alt="A spoken request to merge a pull request, waiting for a yes"></picture></p>

**[Pull requests](./docs/features/review.md#pull-request-on-the-branch-page)**: checks, reviewers and comments are on one page. Goodboy can merge when the checks pass.<br>**[Voice control](./docs/features/voice.md)**: tell Fido what you want done, and it answers in your language. It asks before it merges or deletes.

<br>

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-browser-dark.webp"><img src="./docs/readme/readme-browser-light.webp" width="49%" alt="A Scout types a promo code in a checkout page inside Goodboy"></picture>&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-tasks-dark.webp"><img src="./docs/readme/readme-tasks-light.webp" width="49%" alt="Issues from Linear and Jira in one list"></picture></p>

**[Browser](./docs/features/keyboard.md#browser)**: open your app beside the work, and lend the tab to an agent that has to try it.<br>**[Tasks](./docs/features/inbox.md)**: issues, errors and threads from your tools are in one list. Start from any of them.

<br>

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-board-dark.webp"><img src="./docs/readme/readme-board-light.webp" width="49%" alt="The board with sessions by stage"></picture>&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-calendar-dark.webp"><img src="./docs/readme/readme-calendar-light.webp" width="49%" alt="Three days of meetings"></picture></p>

**[Board](./docs/features/board.md)**: see every task by stage, and find the ones that wait for you.<br>**[Calendar and meetings](./docs/features/calendar.md)**: see your week next to your tasks, with notes, a transcript and a report for each call.

There is also a terminal, saved workflows, a budget for each provider, and tasks that span several repositories. [See every feature](./FEATURES.md)

<br>

### Install

```bash
brew install --cask akhayam99/tap/goodboy
```

You can also download the [macOS app or the Linux package](https://github.com/akhayam99/goodboy/releases/latest). One coding agent is enough to start, and [your first task](./docs/first-session.md) explains the rest, from sign in to a merged pull request.

<details>
<summary><b>Build from source</b></summary>

<br>

You need Node 22, pnpm 10.33.4, a Rust toolchain and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```bash
pnpm install
pnpm tauri:dev
```

</details>

<br>

### Contribute

Try Goodboy on your own work and [open an issue](https://github.com/akhayam99/goodboy/issues) when something feels off. If you want to send a pull request, start from the [contributor map](./docs/README.md).

Goodboy is open source under the [MIT license](./LICENSE.md).
