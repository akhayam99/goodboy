<div align="center">

<br>

<img src="./docs/readme/readme-logo.svg" width="88" alt="Goodboy">

# Goodboy

### Hand a task to your coding agents<br>and get back a branch you can merge

Goodboy is an agentic development environment (ADE): a desktop app<br>that runs the coding agents you already use as one team.

<br>

<a href="https://github.com/akhayam99/goodboy/releases/latest"><img src="./docs/readme/readme-download-macos.svg" height="44" alt="Download for macOS"></a>&nbsp;&nbsp;&nbsp;<a href="https://github.com/akhayam99/goodboy/releases/latest"><img src="./docs/readme/readme-download-linux.svg" height="44" alt="Download for Linux"></a>

<sub>Free and open source, no account &nbsp;&nbsp;|&nbsp;&nbsp; <a href="https://demo.getgoodboy.dev">Try it in your browser</a> &nbsp;&nbsp;|&nbsp;&nbsp; <a href="https://getgoodboy.dev/docs">Docs</a></sub>

<br>

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-logos-dark.svg"><img src="./docs/readme/readme-logos-light.svg" height="26" alt="Works with Claude Code, Codex, Cursor, Gemini, Copilot, OpenCode, OpenRouter, Moonshot, GitHub, GitLab, Bitbucket, Linear, Jira, Sentry and Slack"></picture></p>

<br>

<picture><source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="./docs/readme/readme-hero-still-dark.webp"><source media="(prefers-reduced-motion: reduce)" srcset="./docs/readme/readme-hero-still-light.webp"><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-hero-dark.webp"><img src="./docs/readme/readme-hero-light.webp" width="100%" alt="The app page by page: agents, a plan, the changes, a pull request, the board, tasks, the browser, voice and the calendar"></picture>

</div>

<br>

## How it works

You talk to the **Lead**. It reads your code, plans the work with you, and asks Goodboy to start an agent for each job.

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-run-dark.svg"><img src="./docs/readme/readme-run-light.svg" width="100%" alt="You give the Lead a goal, the Lead asks for a step, Goodboy checks it, starts an agent and reports back what changed"></picture></p>

1. You give a goal: an issue, a failing check, or a sentence.
2. The Lead picks the next step, such as sending a Scout to find the cause.
3. Goodboy checks that the step is allowed, picks the model, and starts the agent with a short brief.
4. The agent does its job on the branch of the task, so your own files don't change.
5. Goodboy reads which files changed, runs your checks, and reports to the Lead.
6. When the goal is done, the branch goes online if you say so, or if your level allows it.

Steps 2 to 5 repeat until the work is done. If a provider reaches its limit halfway, the next one in your order takes over the job.

<br>

### The tools agents get

An agent asks Goodboy for what it needs, and Goodboy makes the call with your connection. You connect a tool once, and agents on any provider can use it.

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-tools-dark.svg"><img src="./docs/readme/readme-tools-light.svg" width="100%" alt="An agent asks Goodboy, which calls the tool: issues, pull requests, errors, messages, the browser or the repositories"></picture></p>

Agents started by the Lead can read, comment and reply. They can't push or merge: Goodboy does that itself, after its checks. Before a Scout sends, buys or deletes anything in the browser, it asks you.

<br>

<a id="where-your-work-lives"></a>

### What runs on your computer

<p><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-parts-dark.svg"><img src="./docs/readme/readme-parts-light.svg" width="100%" alt="Goodboy runs on your computer: interface, engine, system layer and database. Prompts go to your agents, pushes and replies to your tools"></picture></p>

Goodboy has no server, no account and no telemetry. [Every request the app can make](./SECURITY.md#your-data) is listed on one page. To read the code, start from the [architecture](./docs/architecture.md).

<br>

## The agents

| Agent            | Job                                                        | Can change               |
| :--------------- | :--------------------------------------------------------- | :----------------------- |
| **Scout**        | Finds where something is and tries your app in the browser | Nothing                  |
| **Investigator** | Finds why something breaks                                 | Nothing                  |
| **Planner**      | Writes the plan you approve                                | Nothing                  |
| **Reviewer**     | Reads the result and says what is wrong                    | Nothing                  |
| **Implementer**  | Writes the code                                            | Files                    |
| **Tester**       | Writes and runs the tests                                  | Files                    |
| **CI fixer**     | Repairs a failing check                                    | Files                    |
| **Docs**         | Updates the documentation                                  | Files                    |
| **Scribe**       | Writes the pull request and answers reviewers              | Text on the pull request |
| **Git**          | Rebases, squashes and renames                              | Commit history           |

Up to four agents work at the same time. Small jobs go to light models and hard ones to the strongest you have.

<br>

## How much it asks you

| Level | Name                        | When it stops for you                                   |
| :---: | :-------------------------- | :------------------------------------------------------ |
|   1   | **Asks often**              | Before the plan, each agent and each push               |
|   2   | **Asks before risky steps** | The same, but agents that only read start by themselves |
|   3   | **Works on its own**        | For the plan, then it builds and pushes its branch      |
|   4   | **Asks only when unclear**  | When it needs a decision from you                       |
|   5   | **Free to act**             | Rarely, and it closes the work too                      |

You pick a level for each task. You can also set a spending limit, and the work pauses when it gets there. No level releases or deploys anything.

<br>

## What's in the app

<table>
<tr>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-plan-dark.webp"><img src="./docs/readme/readme-plan-light.webp" width="100%" alt="A plan with three steps and the button Approve and build"></picture><br><br><b><a href="./docs/features/artifacts.md">Plans</a></b><br>The Lead writes the steps, and you approve them or ask for a change.<br><br></td>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-changes-dark.webp"><img src="./docs/readme/readme-changes-light.webp" width="100%" alt="A comment on a changed line with the fix ready below it"></picture><br><br><b><a href="./docs/features/review.md#read-the-code">Changes</a></b><br>Comment on a line, and an agent prepares the fix right under your comment.<br><br></td>
</tr>
<tr>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-pr-dark.webp"><img src="./docs/readme/readme-pr-light.webp" width="100%" alt="A pull request waiting for its checks"></picture><br><br><b><a href="./docs/features/review.md#pull-request-on-the-branch-page">Pull requests</a></b><br>Checks, reviewers and comments are on one page. Goodboy can merge when the checks pass.<br><br></td>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-voice-dark.webp"><img src="./docs/readme/readme-voice-light.webp" width="100%" alt="A spoken request to merge a pull request, waiting for a yes"></picture><br><br><b><a href="./docs/features/voice.md">Voice control</a></b><br>Say what you want done, and Goodboy answers in your language. It asks before it merges or deletes.<br><br></td>
</tr>
<tr>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-browser-dark.webp"><img src="./docs/readme/readme-browser-light.webp" width="100%" alt="A Scout types a promo code in a checkout page inside Goodboy"></picture><br><br><b><a href="./docs/features/keyboard.md#browser">Browser</a></b><br>Open your app beside the work, and lend the tab to an agent that has to try it.<br><br></td>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-tasks-dark.webp"><img src="./docs/readme/readme-tasks-light.webp" width="100%" alt="Issues from Linear and Jira in one list"></picture><br><br><b><a href="./docs/features/inbox.md">Tasks</a></b><br>Issues, errors and threads from your tools are in one list. Start from any of them.<br><br></td>
</tr>
<tr>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-board-dark.webp"><img src="./docs/readme/readme-board-light.webp" width="100%" alt="The board with sessions by stage"></picture><br><br><b><a href="./docs/features/board.md">Board</a></b><br>See every task by stage, and find the ones that wait for you.<br><br></td>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/readme/readme-calendar-dark.webp"><img src="./docs/readme/readme-calendar-light.webp" width="100%" alt="Three days of meetings"></picture><br><br><b><a href="./docs/features/calendar.md">Calendar and meetings</a></b><br>See your week next to your tasks, with notes, a transcript and a report for each call.<br><br></td>
</tr>
</table>

There is also a terminal, saved workflows, a budget for each provider, and tasks that span several repositories. [See every feature](./FEATURES.md)

<br>

## Install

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

## Contribute

Try Goodboy on your own work and [open an issue](https://github.com/akhayam99/goodboy/issues) when something feels off. If you want to send a pull request, start from the [contributor map](./docs/README.md).

Goodboy is open source under the [MIT license](./LICENSE.md).
