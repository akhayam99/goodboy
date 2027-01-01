# Concepts

> **Read this when** you want to know what Goodboy is, or what something in it
> is: a workspace, a project, a session, an agent, a run, an artifact, a mount.
> **Not for** the code behind them, see [architecture.md](architecture.md), or
> how a screen should look, see [DESIGN.md](../DESIGN.md).

Goodboy is an ADE: a desktop app, local and open source, where a person hands
over work, agents do it, and the person stays in charge. It is for developers
first, with all the work around their task.

The core is one path. A task goes to a **Lead**. The Lead runs agents on any
provider, in the order the person chose. The person decides. Around it:

- **Home**: what waits for you, what runs, what comes today
- **Board**: every session by stage
- **Tasks**: issues, pull requests and errors from your tools
- **Mail**, **Team** (Slack) and **Calendar**: read beside the work, with calls
  and their transcript
- **Chat**: questions about the workspace without a session
- **Browser** and **Terminal**: beside the page, and a tab can be lent to an
  agent
- **iPhone**: a companion that follows the sessions of this Mac

Three names are not the same thing. **Goodboy** is the app, and the Lead speaks
as Goodboy. **Fido** is the assistant you talk to. The **Lead** runs the agents
of a task.

What never changes: a project without git is a real project. There is no server,
no account and no telemetry in the app. A level says how much a run asks, and a
merge, a release or a deploy never follows from a level alone.

Each object below has a page in [concepts/](concepts/). The other docs link here
and don't explain it again.

## At a glance

- **Workspace**: where you work, named after what you work on
- **Project**: one repository or plain folder inside a workspace
- **Session**: one goal, the unit of work, with its own limit and shared notes
- **Agent**: one chat inside a session, with its own provider and model
- **Workflow**: a list of steps you can reuse, and each step gets its own agent;
  a run follows it as written or adapts it as it goes
- **Run**: one go at a goal inside a session, started as a workflow, an agent or
  the Lead
- **Plan**: the steps an agent writes before it builds, kept as an artifact you
  approve or revise
- **Lead**: the agent that picks how a run goes and starts helpers, under your
  limit (`auto` in code; on screen, Auto means only an automatic pick of a model
  or a folder)
- **Scout**: a role that reads the code and answers, and changes no code; on a
  Mac it can also try your app in a browser tab you lend it
- **Artifact**: a plan, report or wireframe an agent saves as its own page
- **Lens**: one view of a session, such as its plans, questions or diff
- **Turn**: one message from you and one answer from the agent
- **Mount**: a worktree with its branch, of one project in one session

## How they fit together

A workspace holds projects and sessions. A session holds agents, workflow runs
and artifacts. It only touches a project when the work needs it.

```text
workspace
├── profile, integration bindings, workflows
├── project (repo or folder)
│   └── scripts, settings override, binding override
└── session (one goal)
    ├── mounts: a worktree and branch per project it touches
    ├── agents: one or more chat threads
    ├── workflow runs: steps, each with its own agent
    ├── artifacts: plans, reports, wireframes
    └── activity: what happened, in order
```

A few rules are always true:

- A single repository is a workspace with one project
- A session belongs to the workspace, never to a project
- A session started with **Start** has a Lead from the first turn. One opened
  with **Start blank** has no agent until you start a run
- Goodboy creates or rewrites git history of its own only when you ask: tracking
  a folder with git, publishing it, amend, squash, a fix run. Creating or
  mounting a project leaves history as it is
- A branch goes online when you say so, or when the level of the session allows
  it

## Map

- [workspaces.md](concepts/workspaces.md): creating, naming, switching or
  disconnecting a workspace, and a plain folder's face
- [sessions.md](concepts/sessions.md): a session's stage, the Needs you ranking,
  Done and the Overview
- [lazy-sessions.md](concepts/lazy-sessions.md): when a session gets a worktree,
  mounts, Unmount, Cleanup and Storage
- [activity.md](concepts/activity.md): the Activity and Log feeds, the Needs you
  block and history rows
- [next-steps.md](concepts/next-steps.md): suggestion kinds, ranking, dismiss
  and undo, the failing check chain
- [agents.md](concepts/agents.md): an agent's life, the queue, the Lead, agent
  kinds and open questions
- [artifacts.md](concepts/artifacts.md): plans, parts and waves, plan comments,
  wireframes and versions
- [shared-context.md](concepts/shared-context.md): the session record, lenses,
  turns and Ask
- [branch-comments.md](navigation/branch-comments.md): notes, review
  threads, the words of a comment, its git state and its verbs
- [fix-runs.md](concepts/fix-runs.md): how a fix run starts, retries and pushes,
  and how a reply reads
- [settings.md](concepts/settings.md): setting levels and saves, the workspace
  profile, the editor and Open with
- [permissions.md](concepts/permissions.md): permission rules and how an ask is
  answered
- [integrations.md](concepts/integrations.md): bindings, what each tool can do,
  routing an item, the tracker after a merge
- [tasks.md](concepts/tasks.md): the Tasks list, its filters, record links and
  the project Start mounts
- [spend.md](concepts/spend.md): provider routing, spend figures and limits,
  what Impact keeps
- [vocabulary.md](concepts/vocabulary.md): words and labels on screen, and the
  guards that check them
- [identifiers.md](concepts/identifiers.md): code names of stages, reasons and
  kinds, and where each concept lives

## Sessions

A **session** holds one goal. Goodboy derives its stage on every read. The
stages are **open**, **running**, **needs you**, **in review** and **done**, and
the board has a lane for each one except **needs you**, whose cards sit at the
top of **Running**. "Running" means an agent turn starting or running, an agent
waiting for a permission, or a workflow run deciding its next step.

Each state word means what this table says. The regression guard checks its own
copy of the meanings and the state maps against it.

| State word       | Meaning                                                       |
| ---------------- | ------------------------------------------------------------- |
| Needs you        | Only you can move it. The sentence says what it needs.        |
| Needs approval   | A plan waits for your approval. Counts as Needs you.          |
| Needs permission | A tool waits for your permission. Counts as Needs you.        |
| Not finished     | A step stopped before its work was done. Counts as Needs you. |
| Running          | Work is happening now.                                        |
| Queued           | Starts by itself when its turn comes.                         |
| Ready            | Starts when you say so.                                       |
| Paused           | Held on purpose, or at a limit. Nothing new starts.           |
| Failed           | Ended on an error.                                            |
| Stopping         | Stopping is in progress. What it wrote is kept.               |
| Stopped          | You or a restart ended it. What it wrote is kept.             |
| Done             | Finished its work.                                            |
| Idle             | Nothing happening. Write to continue.                         |
| Not started      | Ended and never ran.                                          |
| Skipped          | Nothing ran for this step.                                    |
| Closed           | You marked it done, so it no longer waits on you.             |

Needs you counts three units, and each tooltip names its own: sessions ("2
sessions need you") on the Board door, the dock badge and Search or run;
questions ("3 questions") in the Needs you list of the session Overview; items
("4 items need you") on the Overview card and the Runs group. The bell is
unchanged. `needsYouText` and `countNoun` write every one of them.

[concepts/sessions.md](concepts/sessions.md) has the ranking and Done.
