# Goodboy features

The full feature guide, from setup and your tools to starting a task, reviewing and shipping the code, then cost, disk and shortcuts. Each entry gives one sentence on what the feature does for you, and its page says how to use it.

New here? [Your first task](docs/first-session.md) walks from install to a merged pull request, and three [walkthroughs](docs/walkthroughs/fix-a-failing-check.md) follow common paths.

Most pictures follow one team and one task. Harborline keeps three repos, payments-api, ledger-core and notify-relay, and issue HBL-412 says retried webhooks post a second credit. The pictures show that fix from the first brief to pull request #318.

<a id="welcome-to-goodboy"></a><a id="your-agents"></a><a id="provider-connection"></a><a id="your-first-workspace"></a><a id="workspaces"></a><a id="one-page-per-provider"></a><a id="update-the-provider-cli"></a><a id="permissions-for-each-provider"></a><a id="integrations"></a><a id="about-you"></a><a id="iphone"></a><a id="settings-home"></a><a id="settings"></a>

## Set up

Get from install to a first agent. Check the agents on this Mac, make a workspace from your folders, link your tools and tell agents who you are.

- **Your agents**: The first launch is one page that fills itself in with what it finds on this Mac: the agents, your code and a first task.
- **Your first workspace**: A workspace is what you work on: one repository, or a folder that holds several.
- **Workspaces**: Each workspace has one page in Places, with an Overview, then tabs for its projects, workflows, rules and models.
- **Integrations**: Connect GitHub, GitLab, Bitbucket, Linear, Jira, Sentry and Slack from Accounts, and see the account behind each.
- **iPhone**: Pair Goodboy for iPhone with this Mac and follow your sessions from the phone over your local network.

[More on set up](docs/features/setup.md)

<a id="supported-tools"></a><a id="agents-use-your-tools"></a><a id="inbox"></a><a id="tasks"></a><a id="find-any-issue-by-code-or-link"></a><a id="starred-issues"></a><a id="start-from-any-item"></a><a id="link-an-item-to-a-session"></a><a id="trackers"></a><a id="code-hosts"></a><a id="slack-what-agents-can-do"></a><a id="reply-ready-for-channel"></a><a id="slack-signature"></a><a id="images-from-your-tools"></a><a id="records-read-the-same-way"></a><a id="comment-threads"></a>

## Tasks and your tools

Connect your trackers and code hosts once. Their work lands in one list called Tasks, and agents can read and act on it without leaving Goodboy.

- **Tasks**: Work from one list instead of seven tabs.
- **Trackers**: Read Sentry errors with stack trace, breadcrumbs and tags inside Goodboy, and filter them by project.
- **Code hosts**: Work on GitHub pull requests and issues, GitLab merge requests, and Bitbucket comments, approvals and merges without leaving Goodboy.
- **Start from any item**: Press Start on an issue or an error, or Start from HBL-412 from the row's menu.

[More on tasks and your tools](docs/features/inbox.md)

<a id="start-a-run"></a><a id="what-auto-chose-and-change"></a><a id="one-start-form"></a><a id="the-kind-chip"></a><a id="the-model-of-a-run"></a><a id="the-new-session-page"></a><a id="start-on-a-task"></a><a id="start-from-a-task"></a><a id="how-do-you-want-to-start"></a><a id="pick-up-a-task-with-a-drafted-brief"></a><a id="review-a-pull-request"></a><a id="run-a-workflow"></a><a id="ask-an-agent"></a><a id="start-an-agent"></a><a id="start-more-work-in-a-session"></a><a id="start-blank"></a><a id="named-by-goodboy"></a><a id="undo-an-unlink"></a><a id="move-an-issue-between-the-session-and-a-branch"></a><a id="start-one-session-from-several-issues"></a><a id="star-an-issue-from-link-work"></a><a id="star-an-issue-from-link-a-task"></a><a id="the-start-work-composer"></a><a id="permission-rows"></a><a id="initiative"></a>

## Start a task

Begin from an issue, a workflow or a question. Everything starts as one draft, and it becomes a session only when you press Start, so empty sessions don't pile up.

- **The New session page**: Start a session from your goal: write it or pick an issue, then choose the kind of run.
- **Start a run**: Write what you want done and press Start.
- **Start from a task**: Start a session from an issue in Tasks, with the issue linked and its goal written in.
- **Initiative**: A run's initiative is one level from 1 to 5: how much the Lead or a workflow does on its own inside the goal.
- **Review a pull request**: A pull request waiting on you in Tasks shows Review pull request in place of Start.

[More on starting a task](docs/features/start.md)

<a id="session-overview"></a><a id="refresh-a-session"></a><a id="activity"></a><a id="full-log"></a><a id="cards"></a><a id="new-session-overview-experimental"></a><a id="next"></a><a id="time-left"></a><a id="changes"></a><a id="file-versions"></a>

## Overview and activity

Open a session to see what it is for, what needs you and what happened so far.

- **Session overview**: Read a session as one page, with its goal, what needs you, what runs and where each branch stands.
- **Cards**: See where each branch of the session stands, and what finished, under Branches.
- **Activity**: Follow what happened in a session in one list.
- **Next**: Know the moves that unblock the task, such as answering a question, fixing a failing check or opening a pull request.

[More on overview and activity](docs/features/overview.md)

<a id="home"></a><a id="queue"></a><a id="needs-you"></a><a id="merge-train"></a><a id="stage-board"></a><a id="session-card"></a><a id="list-view"></a><a id="done-and-archived-dock"></a><a id="done-and-archived-lanes"></a><a id="bulk-select"></a>

## The board

The board shows every session of a workspace in lanes by stage, with what waits on you at the top of Running, so you see where each task stands and which ones need you. Sessions move between lanes by themselves as their work changes.

- **Home**: Home is the first page of a workspace: what waits for you, what works now, what comes today and what happened since yesterday.
- **Needs you**: See what waits on you at the top of the Running lane.
- **Merge train**: Merge several pull requests, across sessions and repositories, with one gesture.
- **Stage board**: See where each task stands without moving cards around.
- **Session card**: Read a task at a glance: its title in full, where it lives, its size and checks, and what happens now.

[More on the board](docs/features/board.md)

<a id="session-list"></a><a id="sessions"></a><a id="pin-a-session-to-keep-it-at-the-top"></a><a id="open-sessions-side-by-side"></a><a id="now-chip"></a><a id="now-pill"></a><a id="notifications"></a><a id="open-in-new-window"></a>

## Switch between tasks

Move between the tasks of a workspace without losing your place, and see from any screen which one needs you.

- **Sessions**: The sidebar lists the workspace's sessions on every screen.
- **Pin a session to keep it at the top**: Keep the sessions you return to at the top of the sidebar.
- **Open sessions side by side**: Drag a session from the sidebar, the Board or a list to the side of the one you are in, and it opens beside it.
- **Now pill**: See what's running from any screen.
- **Notifications**: Catch up in one place.

[More on switching between tasks](docs/features/switching.md)

<a id="resolve"></a><a id="hints-when-a-fix-starts"></a><a id="bulk-actions"></a><a id="review-sources"></a><a id="comment-states"></a><a id="run-from-a-comment"></a><a id="failed-drafts"></a><a id="see-what-a-resolve-did"></a><a id="fixes-already-on-the-branch"></a><a id="a-fix-that-went-missing"></a><a id="close-on-github"></a><a id="push-fixes-and-replies"></a><a id="review-replies-in-your-voice"></a><a id="replies-in-your-voice"></a><a id="fixes-on-a-branch-that-moved"></a><a id="squash-and-fold-the-resolve-commits"></a><a id="notes-before-a-pull-request"></a><a id="github-pull-request-page"></a><a id="pull-request-diff-and-review-as-layers"></a><a id="write-it-for-me"></a><a id="write-it"></a><a id="pr-description-follows-the-push"></a><a id="diff"></a><a id="write-review"></a><a id="read-the-code"></a><a id="pull-request-on-the-branch-page"></a><a id="one-trail-to-the-branch-page"></a><a id="work-behind-a-branch"></a>

## Review and resolve on the Branch page

The Branch page holds one branch: its pull request, review comments, changed files, commits and checks. Use it to read your own diff, let an agent turn review comments into commits and send everything back with one push. It works the same on GitHub, GitLab and Bitbucket.

- **Resolve**: Turn review comments into commits without writing the fixes yourself.
- **Review sources**: The Review section lists pull request comments and your own notes together.
- **Run from a comment**: A comment that asks for a rework starts a run instead of a quick fix.
- **Push fixes and replies**: Finish a review with Push N commits in the Branch header.
- **Read the code**: Read the branch against its base in Changes, in one column or two.

[More on review and resolve on the branch page](docs/features/review.md)

<a id="rewrite-history"></a><a id="safe-apply"></a><a id="conflict-prediction"></a><a id="conflicts-merged-in-a-copy"></a><a id="push-with-lease-and-restore"></a><a id="backups"></a><a id="suggest-a-message"></a><a id="bring-them-into-the-plan"></a><a id="rebase-on-their-commits"></a><a id="rebase-on-main"></a><a id="after-a-pull-request-merges"></a><a id="shape-the-history"></a><a id="safe-edits"></a><a id="conflicting-edits"></a>

## Commits and history

The Commits section of the Branch page lets you clean up a branch before it goes to review. Fixup, squash, move, reword and drop commits live, with Undo and Redo and a backup before every edit.

- **Shape the history**: Clean up a branch by hand in the Commits section.
- **Safe edits**: Undo and Redo, also ⌘Z and ⌘⇧Z, restore edits while the Commits page stays open.
- **Conflicting edits**: A conflicting edit names the file and leaves the branch as it was.

[More on commits and history](docs/features/branch-history.md)

<a id="start-a-workflow"></a><a id="run-a-preset"></a><a id="workflow-builder"></a><a id="orchestrated"></a><a id="older-runs"></a><a id="a-preset-as-the-plan-a-run-starts-from"></a><a id="the-lead-follows-the-workflow"></a><a id="preset-and-custom"></a><a id="built-in-workflows"></a><a id="runs-of-a-workflow"></a><a id="create-and-edit-a-workflow"></a><a id="saved-steps"></a><a id="model-per-step"></a><a id="weight-per-step"></a><a id="when-to-ask"></a><a id="autonomy"></a><a id="asks-you"></a><a id="stops"></a><a id="pause-resume-and-skip"></a><a id="steps-that-cannot-finish"></a><a id="run-defaults"></a><a id="rules-for-every-run"></a><a id="runs-in-settings"></a><a id="every-run"></a><a id="workflow-rules"></a><a id="spend-cap"></a><a id="limit"></a><a id="chained-starts"></a><a id="workflow-run"></a><a id="hints-to-the-orchestrator"></a><a id="why-each-step-and-the-run-recap"></a><a id="step-handoff-summary"></a><a id="open-questions"></a><a id="let-an-agent-decide"></a><a id="import-workflows"></a>

## Workflows

A workflow runs several agents in one session, each step with its own role, weight and effort. Use it to split a job into steps such as scout, plan, implement and review, and to steer the run while it goes. You choose how much it asks you and how much it may spend.

- **Run a preset**: Run a preset from Use a workflow in the + menu, or take the one Start a run offers.
- **Older runs**: A run started before runs had a Lead is kept as a note.
- **Rules for every run**: Set what every new run starts with on the Rules tab of Workspace.
- **Limit**: Cap what a run or a session can spend.

[More on workflows](docs/features/workflows.md)

<a id="workspace-chat"></a><a id="ask-in-a-session"></a><a id="images-in-chat"></a><a id="roles"></a><a id="agent-header"></a><a id="one-page-per-agent"></a><a id="agent-and-pull-request-on-the-desk"></a><a id="pull-request-panel"></a><a id="what-the-agent-received"></a><a id="transcript"></a><a id="agent-transcript"></a><a id="one-dock"></a><a id="questions-in-the-chat"></a><a id="agent-suggests"></a><a id="queue-or-send-now"></a><a id="message-and-document-fields"></a><a id="stop-and-continue"></a><a id="quiet-agents"></a><a id="turn-footer"></a><a id="tool-call-states"></a><a id="composer-plus-menu"></a><a id="attach-files"></a><a id="drift-warning"></a><a id="subagents-from-plan-parts"></a><a id="auto-agent"></a><a id="lead"></a><a id="work-section"></a><a id="history-rewriter-and-scribe"></a><a id="one-language-per-session"></a><a id="agents-column"></a><a id="the-lead-page"></a>

## Agents

Talk to agents, watch what they do and steer them while they work. You can ask questions without starting a session, see exactly what each agent was told and cost, and stop or redirect one without losing its work.

- **Workspace chat**: Ask about the workspace without starting a session.
- **Ask in a session**: Ask what is happening in a session without leaving it.
- **Roles**: The Lead gives each agent the job it's good at.
- **Transcript**: Follow one agent's work as one conversation you can write in.
- **The Lead page**: A Lead run and every agent under it share one page, with one session head and no side column.
- **Lead**: A Lead hands work to helpers, writes a plan only for work with parts, and asks you only when your level of initiative says so.

[More on agents](docs/features/agents.md)

<a id="artifacts"></a><a id="plan-parts-and-run-plan"></a><a id="plan-beside-the-planner"></a><a id="comment-on-a-plan"></a><a id="report-as-a-document"></a><a id="files-on-disk"></a><a id="create-a-wireframe"></a><a id="wireframes-scouted-first"></a><a id="wireframe-versions"></a><a id="compare"></a><a id="ask-for-a-change"></a><a id="import-wireframe-json"></a><a id="revisions-and-restore"></a><a id="save-a-copy-and-new-variant"></a><a id="save-as-and-draw-again"></a>

## Plans, reports and wireframes

Plans, reports and wireframes live next to the task, not inside a chat. You can read, comment on, version and run them, and every one stays available as a file on disk.

- **Artifacts**: Keep everything a session made in one list.
- **Create a wireframe**: Describe the screen, add attachments, and choose how faithful it is and which device it targets.
- **Compare**: See what changed between two wireframe versions side by side.

[More on plans, reports and wireframes](docs/features/artifacts.md)

<a id="decisions"></a><a id="see-why-each-decision-was-made"></a><a id="running-summary"></a><a id="context-drawer"></a><a id="context-tab"></a><a id="decisions-drawer"></a><a id="who-receives-what"></a><a id="learned"></a><a id="explanations"></a><a id="context-budgets"></a><a id="plans-handed-to-the-next-agent"></a>

## Shared context

What one agent learns, the next one reads. The goal, decisions and a running summary travel with the session, so a new agent starts informed instead of from a blank chat.

- **Decisions**: Record a decision once for the roles that receive it.
- **Running summary**: After a reply, the summary says where the work stands, for you and for the next agent.
- **Context tab**: The Context tab is one page, the one agents read with every message.
- **Who receives what**: Pick a role above the page to read it as that agent does.
- **Explanations**: Explained to you sits under the page and shows what agents explained about the topics you follow.

[More on shared context](docs/features/context.md)

<a id="usage-limits-chip"></a><a id="use-reset"></a><a id="fallback-when-a-limit-is-hit"></a><a id="fallback-order-and-auto"></a><a id="provider-order-and-auto"></a><a id="provider-order-and-weights"></a><a id="your-own-provider"></a><a id="agents-you-run"></a><a id="custom-agents"></a><a id="model-picker"></a><a id="impact"></a><a id="monthly-cap-and-budget-alert"></a>

## Providers, limits and cost

Watch how much of each plan is left, keep work moving when a provider runs out, and see what it all costs. Goodboy shows limits in the top bar and spend in one place, so you decide where work goes before a limit stops it.

- **Usage limits chip**: See how much of each plan is left before a run stops.
- **Fallback when a limit is hit**: Keep a task moving when a provider runs out.
- **Your own provider**: Add any service that answers like the OpenAI API, such as a gateway, a hosted model or a local server.
- **Custom agents**: Run any agent that speaks the Agent Client Protocol.
- **Model picker**: Pick a model with the reason next to it.
- **Impact**: See what Goodboy got done and what it cost over 7 days, 30 days or All time.
- **Monthly cap and budget alert**: Set a monthly cap per provider and hear about it before you reach it.

[More on providers, limits and cost](docs/features/providers.md)

<a id="start-from-scratch"></a><a id="start-a-project-from-nothing"></a><a id="track-a-folder-with-git-later"></a><a id="workspace-with-several-folders"></a><a id="workspace-with-several-projects"></a><a id="starred-folders-descriptions-and-base-branch"></a><a id="starred-projects-descriptions-and-base-branch"></a><a id="worktrees"></a><a id="several-branches-per-repo"></a><a id="several-branches-per-project"></a><a id="workspace-switcher-and-reconnect"></a><a id="sessions-in-the-bar"></a><a id="overview-and-desk"></a><a id="tools-beside-the-page"></a><a id="repo-status-across-folders"></a><a id="repo-status-across-projects"></a><a id="repository-status"></a><a id="locate-moved-folders"></a><a id="locate-moved-projects"></a><a id="keep-goodboy-out-of-git"></a><a id="branch-names"></a><a id="new-runs-start-as"></a><a id="copy-settings-from-another-workspace"></a><a id="the-workspace-page"></a><a id="monitoring"></a><a id="ports"></a><a id="workspace-and-projects"></a><a id="new-worktrees-start-usable"></a><a id="auto-asks-you"></a><a id="lead-asks-you"></a><a id="stops-for-your-ok"></a><a id="name-what-it-is-and-who-it-is-for"></a>

## Workspaces and folders

A workspace keeps your folders together, and one session can work across several of them. A project that is online gives each branch its own worktree, so agents edit in parallel without touching your checkout. A project that isn't online works in its own folder.

- **Workspace with several folders**: Keep your repos together as one workspace, and let one session work across several of them.
- **Worktrees**: Let agents edit in parallel without touching your checkout.
- **New worktrees start usable**: A new worktree is a clean checkout, so the folder settings carry what it lacks.
- **Repo status across folders**: See which repos have something to pull, on Workspace › Projects.
- **Monitoring**: See what runs on this Mac, grouped by session, and stop what you don't need.

[More on workspaces and folders](docs/features/workspace.md)

<a id="cleanup"></a><a id="worktrees-of-a-project"></a><a id="worktree-folders"></a><a id="branches"></a><a id="storage-scope"></a><a id="artifacts-from-deleted-sessions"></a><a id="goodboy-can-free-n-gb"></a><a id="n-gb-can-be-freed"></a><a id="other-tools"></a>

## Storage

Free disk space and clean up branches, with what is safe to remove spelled out. Goodboy tells you why each folder or branch exists and what removing it costs, so you can clear space without guessing.

- **Cleanup**: Clean every other leftover from one list.
- **Worktrees of a project**: Manage the worktrees of a project from its block on the session overview.
- **Worktree folders**: Free disk space from the checkout folders of archived, deleted or gone sessions.
- **Branches**: Delete old branches with confidence.
- **N GB can be freed**: Goodboy tells you about reclaimable space once, when idle safe folders pass 10 GB or the disk runs low.
- **Other tools**: See how much space the other coding tools keep, without risking their history.

[More on storage](docs/features/storage.md)

<a id="security-findings"></a><a id="repository-agent-config"></a><a id="trusted-repositories"></a><a id="what-a-goal-may-reach"></a><a id="pull-requests-and-merging"></a><a id="findings-kept-out-of-the-export"></a><a id="export-and-import-your-setup"></a><a id="backup-before-a-data-update"></a><a id="newer-data-guard"></a><a id="updates"></a><a id="changelog-in-the-app"></a><a id="before-and-after-pictures"></a><a id="guide"></a>

## Security, backup and updates

Keep tokens out of what you save, move your setup between machines, and update without losing data. Goodboy checks locally, backs up before it changes your data, and tells you what each release does.

- **Security findings**: Catch a token pasted into a saved script before it travels.
- **Trusted repositories**: Load a repository's agent settings, hooks and tool servers only once you trust them.
- **Export and import your setup**: Move your setup to another Mac, or keep a copy.
- **Updates**: Get updates in the background, then see what is new.

[More on security, backup and updates](docs/features/security.md)

<a id="places-rail"></a><a id="sidebar"></a><a id="go-anywhere"></a><a id="command-palette"></a><a id="search-or-run"></a><a id="search"></a><a id="right-click-menus"></a>

## Search and navigation

Find any session, message, plan or action, and reach it from the keyboard. The places rail keeps workspace navigation on the left, and **⌘K** and **⇧⌘F** cover the rest.

- **Places rail**: Move between your places from the rail on the left, in one even column, with setup at the foot.
- **Go anywhere**: Reach any screen without the mouse.
- **Search or run**: Press ⌘K, or click Search or run in the top bar, to act on what you're looking at.
- **Search**: Find a message, a plan, a decision, an issue or a branch with ⇧⌘F.

[More on search and navigation](docs/features/search.md)

<a id="terminal"></a><a id="keyboard-shortcuts-back-and-forward"></a><a id="run-a-script"></a><a id="open-in-editor"></a><a id="explore"></a><a id="browser"></a>

## Keyboard and terminal

Drive Goodboy from the keyboard, run a shell in the session's worktree, and open the code in your own editor. Scripts, files and terminals sit next to the session, so you rarely leave the app to check on them.

- **Terminal**: Open a real login shell in the workspace folder or any linked worktree.
- **Keyboard shortcuts, back and forward**: Move through Goodboy, change a shortcut and stop an agent without leaving the keyboard.
- **Explore**: Browse the session folder as a file tree on the Changes page of a branch.
- **Browser**: Open your dev server, a port or a link beside the session or on a page of its own, without leaving Goodboy.

[More on keyboard and terminal](docs/features/keyboard.md)

<a id="your-day-and-your-week"></a><a id="before-a-call"></a><a id="the-call-chip"></a>

## Calendar and reminders

See your meetings next to your agents. Goodboy only reads your calendar, and never changes an event.

- **Your day and your week**: Calendar in the places rail shows your meetings from today onward on an hour axis, with a line at the time now.
- **Before a call**: Click a meeting to open it in the drawer beside the week, with its time and its source.
- **The call chip**: Five minutes before a meeting, Goodboy shows a toast in front or a small window over other apps.

[More on calendar](docs/features/calendar.md)

<a id="what-needs-you"></a><a id="reading-a-mail"></a><a id="the-next-step"></a><a id="check-sender"></a><a id="connect-a-mailbox"></a>

## Mail

The mail that needs you, apart from the rest. Goodboy never sends, moves, flags or deletes a mail.

- **What needs you**: Mail sorts the last 30 days into what waits for you, what is worth a glance and what can wait.
- **Reading a mail**: A mail opens beside the group it came from, with its titles and lists, and no picture is loaded.
- **The next step**: Ask about a mail in the panel under it, or take the one job it calls for.
- **Check sender**: Check sender says who signed a mail, how old the domain is and where its links go.
- **Connect a mailbox**: Connect a mailbox with one button on a Mac, from the accounts you already have in the Mail app.

[More on mail](docs/features/mail.md)

<a id="threads-that-wait-for-you"></a><a id="when-someone-names-you"></a><a id="your-channels"></a><a id="reading-a-thread"></a><a id="ask-about-a-thread"></a><a id="from-a-bug-to-its-cause"></a><a id="reply-and-react"></a><a id="drafts-in-your-own-way"></a><a id="from-a-thread-to-a-session"></a><a id="from-a-thread-to-a-task"></a><a id="connect-slack"></a>

## Team

The Slack threads that wait for you, then the channels you follow. Nothing leaves this page unless you ask.

- **Threads that wait for you**: Team puts the threads that name you or answer you on top, under For you.
- **Your channels**: Each channel you follow shows its three newest threads, and a line opens the rest.
- **Reading a thread**: A thread opens beside the list it came from, with its names, links, lists, code and reactions.
- **Reply and react**: Write in the box under the thread, then press the button that names the channel it goes to.
- **From a thread to a session**: Start a session, in the column, opens the goal with the thread already in it, and you can edit it first.

[More on team](docs/features/team.md)

<a id="the-meetings-page"></a><a id="the-meeting-page"></a><a id="notes"></a><a id="transcript"></a><a id="copy-and-delete"></a><a id="settings"></a>

## Meetings

Keep your notes, a transcript and a report with the meeting they belong to, on your own machine.

- **The Meetings page**: Meetings lists every meeting that holds notes, a transcript or a report, newest first.
- **The meeting page**: Open meeting in a calendar event drawer swaps the drawer for the meeting, and the week stays beside it.
- **Notes**: A note on a meeting is the same note you jot with the pen, so it shows in your notes too.
- **Transcript**: The Transcript tab starts with a find field that keeps only the lines that match, in every call.
- **Copy and delete**: Copy meeting copies the title, the report, the notes and the transcript as text.
- **Settings**: Settings has a Meetings group for the call prompt, the speech model, the transcription language and your transcripts.

[More on meetings](docs/features/meetings.md)

<a id="write-report"></a><a id="long-calls"></a><a id="when-it-fails"></a><a id="actions"></a>

## Meeting report

Turn the transcript of a call into a short report, with its decisions and actions, in one request that you start.

- **Write report**: Write report sits in the Report tab of the meeting.
- **Long calls**: Goodboy cuts a call longer than one request holds by time, gets an answer for each part and joins the answers in order.
- **When it fails**: A failed request shows its reason under the card, for example that you are signed out or out of quota.
- **Actions**: Each action in the report can become a todo linked to the meeting, or a session.

[More on meeting report](docs/features/meeting-report.md)

<a id="the-speech-model"></a><a id="the-speech-engine"></a><a id="what-it-writes"></a><a id="who-said-what"></a><a id="when-it-ends"></a><a id="when-you-leave-the-call"></a><a id="pause-me"></a><a id="mute-mic"></a><a id="where-it-works"></a>

## Transcription

Turn a call into text on your own Mac, with a speech model that downloads once.

- **The speech model**: Goodboy downloads the speech model once, in the background, the first time it starts after the install.
- **The speech engine**: The engine runs on this Mac, in a separate process, so a crash in it never ends a recording.
- **What it writes**: Your microphone and the call are decoded apart, in windows of up to 30 seconds.
- **Who said what**: When a meeting ends, Goodboy can tell the voices on the call apart and label them Speaker A, Speaker B and so on.
- **Where it works**: Transcription works on a Mac with Apple silicon.

[More on transcription](docs/features/transcription.md)

<a id="the-pen"></a><a id="what-it-understood"></a><a id="it-repeats"></a><a id="find-a-note"></a><a id="your-notes"></a><a id="an-open-note"></a><a id="in-the-calendar"></a><a id="reminders"></a>

## Notes and reminders

Write a note from the top bar, and find it again in the same box.

- **The pen**: The pen sits right of the search in the top bar and opens your notes, with one box to write and to find.
- **What it understood**: The words that make the date are lit in the text, and the day and the hour show under it before you save.
- **It repeats**: Say it in the note: "every Monday at 9 check the backups", "ogni primo del mese fattura".
- **Find a note**: Type in the same box, and what you already wrote about it shows below, also from inside a long note.
- **Your notes**: With the box empty you see your notes: Late, Today, Later, Notes and what is done.
- **An open note**: Press a note to read all of it in the same place and change it, and it saves while you type.
- **In the Calendar**: A note with an hour stands in the week and in the day, at its hour, with a bell.
- **Reminders**: A reminder comes due once, at its time, in any workspace, even when you are looking at another one.

[More on notes](docs/features/capture.md)

<a id="one-chat"></a><a id="click-and-it-listens"></a><a id="hold-to-talk"></a><a id="dictate-into-a-field"></a><a id="words-you-use"></a><a id="from-any-page"></a><a id="longer-phrases"></a><a id="follow-up-phrases"></a><a id="ask-a-question"></a><a id="answers-read-aloud"></a><a id="confirm-and-undo"></a><a id="settings-the-board-filter-reminders-and-the-browser"></a><a id="the-terminal-changed-files-and-help"></a><a id="fido-in-the-dock"></a><a id="goodboy-in-the-dock"></a><a id="when-something-happens-do-this"></a>

## Voice control

Say or type what you want done, check the steps, confirm and undo.

- **One chat**: Fido is the assistant that listens and runs the app for you.
- **Click and it listens**: Click the microphone next to Search or run, or tap ⌃ Space.
- **Hold to talk**: On a Mac, hold fn while Goodboy is in front.
- **Dictate into a field**: Put the cursor in a text field and hold fn.
- **Ask a question**: Ask Fido about your work and it answers in one short line.
- **Confirm and undo**: Each step is a row with a word for its state: Waiting, Running, Done, Needs you, Failed or Skipped.
- **Fido in the dock**: Fido is the last of the tools at the foot of the window.

[More on voice control](docs/features/voice.md)

<a id="report-a-bug"></a>

## Support Goodboy

The best support is running Goodboy on the work you already have. When something feels off, or you have an idea, report it from inside the app in one line.

- **Report a bug**: Tell us what broke in one line.

[More on supporting Goodboy](docs/features/support.md)

<a id="also-there"></a>
