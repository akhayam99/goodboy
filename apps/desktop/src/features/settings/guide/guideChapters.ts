import type { GuideLink } from './guideTarget';
import { PLACE_CHAPTERS } from './placeChapters';
import { START_CHAPTERS } from './startChapters';
import { WORK_CHAPTERS } from './workChapters';
import type { RailPlaceId } from '../../../shared/navigation/destinations';
import { NAMES } from '../../../shared/utils/names';
import { shortcutGlyphs, shortcutRangeGlyphs } from '../../../shared/keyboard/registry';
import { workspaceStudioOf } from '../../workspace/workspaceStudioOf';

export type GuideGroup = 'start' | 'places' | 'daily' | 'housekeeping' | 'reference';

export type GuideExtra = 'stages' | 'shortcuts' | 'listens' | 'legend';

type GuidePoint = {
  readonly term: string;
  readonly desc: string;
};

export type GuideChapter = {
  readonly id: string;
  readonly group: GuideGroup;
  readonly place?: RailPlaceId;
  readonly title: string;
  readonly lead: string;
  readonly points: ReadonlyArray<GuidePoint>;
  readonly links: ReadonlyArray<GuideLink>;
  readonly extra?: GuideExtra;
};

export const GUIDE_GROUP_ORDER: ReadonlyArray<GuideGroup> = [
  'start',
  'places',
  'daily',
  'housekeeping',
  'reference',
];

export const GUIDE_GROUP_LABEL: Readonly<Record<GuideGroup, string>> = {
  start: 'Start here',
  places: 'Pages',
  daily: 'Working',
  housekeeping: 'Setup and care',
  reference: 'Reference',
};

export const GUIDE_CHAPTERS: ReadonlyArray<GuideChapter> = [
  ...START_CHAPTERS,
  ...PLACE_CHAPTERS,
  {
    id: 'folders',
    group: 'daily',
    title: 'Workspaces and projects',
    lead: 'A workspace holds what you work on: projects, git repositories or plain folders, and one session can work across several of them.',
    points: [
      {
        term: 'One window per workspace',
        desc: 'Open each workspace in its own window, so switching never stops a running agent; while agents run, the switcher offers a new window. After a reload or an update, every window comes back.',
      },
      {
        term: 'Add a project',
        desc: `${NAMES.addProject}, in the workspace switcher or on Settings, Workspace, ${NAMES.projects}, adds a repository or a plain folder. A star and a one line description on a project go into every agent brief.`,
      },
      {
        term: 'Start from scratch',
        desc: 'Inside New workspace, it makes the folder, starts a git repository with a first commit and opens a first session. Publish later puts it on GitHub.',
      },
      {
        term: 'A branch only when needed',
        desc: 'A folder gets a worktree and branch only when an agent edits it, so your checkout stays as it is. New sessions, in workspace settings, names the branches.',
      },
      {
        term: 'Repositories',
        desc: 'Beside the workspace name in the top bar, it says which repos have something to pull, such as 3 behind or Diverged. Repos are fetched every 5 minutes, no local branch ever moves.',
      },
      {
        term: 'About you',
        desc: 'Tell agents once who you are and how you work. See who reads what shows which role reads each part.',
      },
    ],
    links: [
      {
        label: `Open ${NAMES.projects}`,
        target: {
          kind: 'studio',
          studio: workspaceStudioOf({ section: 'projects' }),
        },
      },
      { label: NAMES.newWorkspace, target: { kind: 'studio', studio: { kind: 'addWorkspace' } } },
    ],
  },
  {
    id: 'plain-folders',
    group: 'daily',
    title: 'Folders without git',
    lead: 'Agents edit a folder without git in place, and every change can be undone.',
    points: [
      {
        term: 'Code or Documents',
        desc: `Picking a folder asks what it is for. Change it later in ${NAMES.workspacePage}, ${NAMES.projects}.`,
      },
      {
        term: 'One writer at a time',
        desc: 'One session writes in a folder at a time. The next waits its turn.',
      },
      {
        term: 'Changes',
        desc: `Open in Changes on a reply, or ${shortcutGlyphs('lens.files')}, lists each reply's files. Restore a file or a whole reply, then Undo restore if you change your mind.`,
      },
      {
        term: 'Saved versions',
        desc: 'Each writing turn saves what it may change first, for 30 days after the session ends.',
      },
      {
        term: 'Track it with git',
        desc: 'Add git for branches and pull requests. The first commit is shown before it happens.',
      },
      {
        term: 'Git set up outside',
        desc: 'Code folders move to branches between turns. Documents folders ask first.',
      },
    ],
    links: [
      {
        label: `Open ${NAMES.projects}`,
        target: {
          kind: 'studio',
          studio: workspaceStudioOf({ section: 'projects' }),
        },
      },
      { label: NAMES.newWorkspace, target: { kind: 'studio', studio: { kind: 'addWorkspace' } } },
    ],
  },
  {
    id: 'kickoff',
    group: 'daily',
    title: 'New session',
    lead: 'A session starts from one goal: write it or pick one from Tasks, then pick the kind of run. It stays a draft until you press Start or Start blank.',
    points: [
      {
        term: 'Plan',
        desc: 'The Lead plans it, with a Workflow pill, or One agent.',
      },
      {
        term: NAMES.start,
        desc: 'Press no kind and a Lead plans the run; @Scout starts that role alone. Esc closes the draft, asking first if you wrote something.',
      },
      {
        term: 'Start from Tasks',
        desc: `${NAMES.start}, on an issue in Tasks, opens New session with the issue linked and its goal written in. Pick from Tasks does the same on the page, with a tab per source.`,
      },
      {
        term: 'Pin folders',
        desc: 'The folders chip reads Auto picks: an agent adds the folder it must edit. Pin folders there from Starred, Recent or All projects, and star a row to keep it on top.',
      },
      {
        term: 'New menu',
        desc: "New, in a session's Overview header, opens Start a run on Runs, or Write a report and Draw a wireframe, each a form in a pane.",
      },
      {
        term: 'Start blank',
        desc: 'Opens the session on its Overview, to add the goal, folders and work later.',
      },
    ],
    links: [{ label: 'Start a new session', target: { kind: 'newSession' } }],
  },
  {
    id: 'shell',
    group: 'daily',
    title: 'Rail, Sessions and session pages',
    lead: 'The rail looks the same on every screen, Sessions is one key away, and a session opens its pages beside it.',
    points: [
      {
        term: 'Places rail',
        desc: 'The workspace mark, New session, then three groups: Home, Board, Tasks, Chat, Calendar, Workspace and Voice; Workflows and Impact; Accounts, Settings and Help. An amber number on Board says sessions need you; a dot on the tools at the right edge says when a pinned port is down.',
      },
      {
        term: 'Sessions',
        desc: `The sidebar lists them under Pinned and Sessions, newest activity first. ${shortcutGlyphs('sessions.toggle')} shows or hides the sidebar.`,
      },
      {
        term: 'Pin a session',
        desc: 'Pin session in the session menu keeps it in Pinned on top.',
      },
      {
        term: 'Session pages',
        desc: 'Tabs under the title: Overview, Runs, Artifacts and Context. Open questions wait in Needs you on the Overview. Runs opens the latest Lead. Context holds the Projects and Linked cards. Under a tab, Esc goes one up.',
      },
      {
        term: 'Session actions',
        desc: 'Mount a project, at the head of Projects, adds a project, and Unmount in a project menu takes it out. More session actions, next to New, holds Pin, Link work, Copy, Archive and Delete.',
      },
      {
        term: 'Run agents',
        desc: `A run is its Lead's chat, with each agent a line in it. A line opens that agent. ${shortcutGlyphs('session.spawned')} opens Runs on what is running.`,
      },
      {
        term: 'Tools rail',
        desc: "Terminal, Browser, Monitoring and Ask, at the right edge of every screen. In a session, all four build the Desk beside the overview, and one folds into a neighboring tab when they don't fit. Each panel head can move it to the bottom, maximize it and close it.",
      },
    ],
    links: [],
  },
  {
    id: 'agents',
    group: 'daily',
    title: 'Agents and roles',
    lead: 'An agent is one run of a provider CLI inside a session. Its role sets its instructions, its default model and what it hands back.',
    points: [
      {
        term: 'Roles',
        desc: 'Scout, Plan, Implement, Debug, Test, Review, Docs, Resolve and Generalist. Resolve answers review comments, never as a workflow step.',
      },
      {
        term: 'Talking to an agent',
        desc: `Enter queues your message for the next turn, and ${shortcutGlyphs('composer.submit')} sends it now. Over an open permission ask it denies the ask. Stop names what it stops and offers Continue. A message that can't start reads Not delivered, with Retry.`,
      },
      {
        term: 'Runs page',
        desc: 'The latest Lead. Switch run lists the others, newest first. Each agent opens as one page with its brief and what came back.',
      },
      {
        term: 'The Lead',
        desc: 'Leads each new run: reads the code, sizes the work and starts the agents it needs, under a limit. A small change gets one Implement agent. Fine-tune this run sets one row per decision.',
      },
      {
        term: NAMES.sendToLeadReadOnly,
        desc: "Hands the Lead an agent you started; Take over from the Lead takes it back. A Lead that can't decide reads Blocked with Retry.",
      },
      {
        term: 'Overview',
        desc: 'Reads the state, Needs you, Now, Next, Projects and Activity. Ask opens in a pane beside it. Enter runs the move in front.',
      },
    ],
    links: [],
  },
  {
    id: 'context',
    group: 'daily',
    title: 'Shared context',
    lead: 'What one agent learns, the next one reads. The goal, decisions and a running summary travel with the session.',
    points: [
      {
        term: 'Decisions',
        desc: 'Each decision gets a number and a byline, and a recorded one keeps why. Click one in Context to edit or remove it, with Undo while the pane is open.',
      },
      {
        term: 'Running summary',
        desc: 'After each turn, State, Next and Learned are updated for the next agent, and an edit you made is kept. The State heads Context with its blockers; Next reads as steps and Learned as facts.',
      },
      {
        term: 'Context pane',
        desc: `Context, a tab of the session (${shortcutGlyphs('lens.context')}), holds the goal, decisions, summary and explanations in one column, with Copy context. Changes carry a mark until Mark as read, and Update now queues an update.`,
      },
      {
        term: 'Visible to',
        desc: 'Change visibility, in the menu of each card, says which roles receive it. Planners, implementers, reviewers, debuggers and resolvers read the decisions.',
      },
      {
        term: 'Explanations',
        desc: 'List topics under Explain more when it touches, in About you, and Explanations collects what agents explained about them, with Dismiss and Undo.',
      },
      {
        term: 'What the agent received',
        desc: 'The top of each chat shows the parts of its brief, and View as sent shows the exact text.',
      },
    ],
    links: [],
  },
  {
    id: 'review',
    group: 'daily',
    title: 'Review and the Branch page',
    lead: 'One page per branch, so you read the code, fix review comments and merge without leaving the app.',
    points: [
      {
        term: 'Branch page',
        desc: 'Each branch is a row on the Overview. Click it and its page opens in place, on the tab its state names: Conversation, Changes, Commits, Checks, Runs and Review. Its header opens a terminal, the browser or a new run there.',
      },
      {
        term: 'Conversation',
        desc: 'One merge box says whether it can merge, then what holds it, worst first. Add reviewers or merge the ways the host allows; with none yet, a create form offers Write with Scribe.',
      },
      {
        term: 'Runs',
        desc: 'The runs of the branch in one list, a waiting run first, and a count of what waits.',
      },
      {
        term: NAMES.review,
        desc: 'Threads and your notes in one list, grouped Needs you, Working and Done. Fixes report on their row. A row opens a drawer with the code, the thread and Fix, Reply and Skip on F, R and S. A rework comment offers Start a run.',
      },
      {
        term: 'Fix comments',
        desc: 'In the Branch header, it runs one agent through the comments you check, in its own copy of the branch. Each ends in a fix, a reply or a question, and nothing leaves until Push, which previews first when something needs a decision.',
      },
      {
        term: 'Changes',
        desc: 'The diff, with its files in a rail on the left, Changed or All files, and Viewed N of M on top. Comment on a line or a file, then review with Approve, Request changes or Submit comments.',
      },
      {
        term: 'Checks',
        desc: 'CI runs grouped Failing, Running, Passed and Skipped. Analyze on a failing row shows the Debugger at work, then Cause found, Review fix, Apply fix and Push.',
      },
    ],
    links: [
      {
        label: `Open ${NAMES.repliesAndCommits}`,
        target: {
          kind: 'studio',
          studio: workspaceStudioOf({ section: 'review-replies' }),
        },
      },
    ],
  },
  {
    id: 'commits',
    group: 'daily',
    title: 'Commits',
    lead: 'The Commits section of the Branch page shapes a branch before review: move, fixup, squash, reword or drop commits, each with Undo.',
    points: [
      {
        term: 'Shape the history',
        desc: 'Drag a commit to move it, or onto another to fixup into it, and reword, squash or drop it from its row. Each edit applies at once, and commits not yet online read Not pushed.',
      },
      {
        term: 'Undo and versions',
        desc: `Undo and Redo, or ${shortcutGlyphs('history.undo')} and ${shortcutGlyphs('history.redo')}, work while the page stays open. Every edit saves a backup first, and Previous versions lists them with Reset branch to this version.`,
      },
      {
        term: 'Conflicts stop an edit',
        desc: 'An edit that would conflict changes nothing: the row names the file and offers Rewrite with an agent, which merges in a copy first.',
      },
      {
        term: 'Rebase',
        desc: 'Rebase on the status line moves a branch that is behind onto the latest base with git alone, no tokens, and sets your uncommitted files aside and back.',
      },
      {
        term: 'A rebase conflict asks',
        desc: 'A conflict keeps the branch and asks: Send to Lead (Start new Lead when the session has none), Resolve in terminal or Abort rebase, with Add a hint. A Lead resolves in the worktree and never pushes; Resolve in terminal starts the rebase there.',
      },
      {
        term: 'Rebase all',
        desc: "With two or more branches behind, Rebase all on the Projects card rebases the clean ones with git and sends conflicts to one Lead run. Rows show Rebasing, Queued or Conflict; the header has Abort. Next's rebase picker adds Also tidy commits with the Lead.",
      },
      {
        term: 'Force push',
        desc: "Replaces the online branch only when nothing newer is there, so it never overwrites a teammate's work.",
      },
    ],
    links: [
      {
        label: `Open ${NAMES.branches}`,
        target: {
          kind: 'studio',
          studio: workspaceStudioOf({ section: 'branches' }),
        },
      },
    ],
  },
  ...WORK_CHAPTERS,
  {
    id: 'keyboard',
    group: 'reference',
    title: 'Keyboard shortcuts',
    lead: 'Most of the app works from the keyboard.',
    points: [
      {
        term: 'Search or run',
        desc: 'Opens on what you look at: in a session, Next steps first, then its actions. A few letters find sessions, agents, plans, pages, scripts and actions, and any text can go to Ask in chat.',
      },
      {
        term: 'Search',
        desc: 'Finds sessions, messages, agents, plans, decisions, issues, pull requests and branches, by type, folder or provider, and in a focused terminal its scrollback.',
      },
      {
        term: 'Menu bar and reload',
        desc: `The macOS menu bar carries every key. ${shortcutGlyphs('view.reload')} reloads where you are: the Browser tab when it has the keyboard, else the session. Reload Goodboy in the View menu reloads the whole app.`,
      },
      {
        term: 'Rail and panes',
        desc: `${shortcutRangeGlyphs({ first: 'place.1', last: 'place.9' })} opens the places of the rail, in its order, Home to Settings. ${shortcutGlyphs('sessions.toggle')} shows or hides the sidebar, ${shortcutGlyphs('innerColumn.toggle')} folds the page column.`,
      },
      {
        term: 'Terminal',
        desc: `Control and backtick show or hide the Terminal dock on any screen. ${shortcutGlyphs('terminal.newTab')} adds a tab while one has focus, and shells survive a reload. A zsh row shows its last command.`,
      },
      {
        term: 'Right click',
        desc: `Any session, agent, run, artifact, pull request, worktree row, file or message opens a menu with every action it has. ${shortcutGlyphs('menu.open')} opens it on the focused row.`,
      },
      {
        term: 'Composer keys',
        desc: `In a message, ${shortcutGlyphs('composer.send')} sends and ${shortcutGlyphs('composer.newLine')} adds a line; in a document, ${shortcutGlyphs('composer.submit')} saves. ${shortcutGlyphs('overlay.close')} closes the menu, panel or dialog in front, never macOS full screen.`,
      },
    ],
    links: [
      { label: 'Open Search or run', target: { kind: 'palette' } },
      {
        label: 'Show all shortcuts',
        target: {
          kind: 'studio',
          studio: { kind: 'settings', focus: { scope: 'app', section: 'shortcuts' } },
        },
      },
    ],
    extra: 'shortcuts',
  },
  {
    id: 'listens',
    group: 'reference',
    title: 'How the app listens',
    lead: 'The same few rules hold on every screen.',
    points: [],
    links: [],
    extra: 'listens',
  },
  {
    id: 'tokens',
    group: 'reference',
    title: 'Tokens and cost',
    lead: "Every message, yours and the agent's, is turned into tokens before billing. One token is about three quarters of an English word.",
    points: [
      {
        term: 'Input tokens',
        desc: 'Everything sent into the model: instructions, history, tool results and your latest message. It grows every turn.',
      },
      {
        term: 'Cached input tokens',
        desc: 'Parts of the prompt the provider reuses from a recent call, billed at a fraction of the input rate.',
      },
      {
        term: 'Output tokens',
        desc: 'What the model writes back, text plus tool calls.',
      },
      {
        term: 'Context window',
        desc: 'The most one call can hold. The context meter in each turn footer shows how full it is.',
      },
    ],
    links: [],
  },
  {
    id: 'tips',
    group: 'reference',
    title: 'Tips',
    lead: 'Habits that pay off across sessions.',
    points: [
      {
        term: 'Work down Needs you',
        desc: 'Start with the Needs you cards, then merge what is ready, and let the running ones run.',
      },
      {
        term: 'One short goal per session',
        desc: 'Open-ended sessions drift. When the scope grows, start a new one.',
      },
      {
        term: 'Light models for looking around',
        desc: 'A light model can search, list and summarize cheaply.',
      },
    ],
    links: [],
  },
  {
    id: 'legend',
    group: 'reference',
    title: 'Legend',
    lead: 'What the colors and marks mean across the app.',
    points: [],
    links: [],
    extra: 'legend',
  },
];
