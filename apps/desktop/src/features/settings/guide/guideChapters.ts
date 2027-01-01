import type { GuideLink } from './guideTarget';
import { PLACE_CHAPTERS } from './placeChapters';
import { START_CHAPTERS } from './startChapters';
import { WORK_CHAPTERS } from './workChapters';
import type { RailPlaceId } from '../../../shared/navigation/destinations';
import { NAMES } from '../../../shared/utils/names';
import { isOffered } from '../../../shared/platform/isOffered';
import { offeredOnly } from '../../../shared/platform/offeredOnly';
import type { SystemThing } from '../../../shared/platform/offers';
import { reloadPointOf } from './reloadPointOf';
import { shortcutGlyphs, shortcutRangeGlyphs } from '../../../shared/keyboard/registry';
import { workspaceStudioOf } from '../../workspace/workspaceStudioOf';

export type GuideGroup = 'start' | 'places' | 'daily' | 'housekeeping' | 'reference';

export type GuideExtra = 'stages' | 'shortcuts' | 'listens' | 'legend';

type GuidePoint = {
  readonly term: string;
  readonly desc: string;
  readonly controls?: ReadonlyArray<string>;
  readonly needs?: SystemThing;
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
  readonly needs?: SystemThing;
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

const EVERY_CHAPTER: ReadonlyArray<GuideChapter> = [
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
        desc: `${NAMES.addProject}, on Workspace, ${NAMES.projects}, adds a repository or a plain folder. A star and a one line description on a project go into every agent brief.`,
      },
      {
        term: 'Start from scratch',
        desc: 'Start a new one, inside New workspace, makes an empty folder. Agents work in it, and Publish puts it on GitHub.',
        controls: ['New workspace', 'Publish'],
      },
      {
        term: 'A branch only when needed',
        desc: 'An online project gets a worktree and branch only when an agent edits it, so your checkout stays as it is. Rules, Branches in Workspace says how branches are named.',
      },
      {
        term: 'Repositories',
        desc: 'On Workspace, Projects, it shows repos with something to pull, such as 3 behind, and pulls them. The count on Workspace in the sidebar says how many. Repos are fetched every 5 minutes, no local branch ever moves.',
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
    title: 'Projects in their folder',
    lead: "Agents edit a project that isn't online in place, and every change can be undone.",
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
        controls: ['Undo restore'],
      },
      {
        term: 'Saved versions',
        desc: 'Each writing turn saves what it may change first, for 30 days after the session ends.',
      },
      {
        term: 'Track it with git',
        desc: 'Shows the first commit before it happens.',
      },
      {
        term: 'Publish or work on branches',
        desc: `Both are in ${NAMES.workspacePage}, ${NAMES.projects}. After either, new sessions work on their own branch.`,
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
        desc: 'The Lead plans it. Use a workflow, in the + menu, gives it the steps of one you saved.',
      },
      {
        term: NAMES.start,
        desc: 'Press no kind and a Lead plans the run; @Scout starts that role alone. Esc closes the draft, asking first if you wrote something.',
      },
      {
        term: 'Start from Tasks',
        desc: `${NAMES.start}, on an issue in Tasks, opens New session with the issue linked and its goal written in. Pick from Tasks does the same on the page, with a tab per source.`,
        controls: ['New session'],
      },
      {
        term: 'Pin folders',
        desc: 'The folders chip reads Auto picks: an agent adds the folder it must edit. Pin folders there from Starred, Recent or All projects, and star a row to keep it on top.',
        controls: ['Auto picks', 'Starred', 'Recent', 'All projects'],
      },
      {
        term: 'New menu',
        desc: "New, in a session's Overview header, opens Start a run on Runs, or Write a report and Draw a wireframe, each a form in a pane.",
        controls: ['Start a run', 'Write a report', 'Draw a wireframe'],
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
        desc: `The workspace name, New session, then Home, Board, Tasks, Chat, Mail, Team, Calendar and Workspace; your sessions; Accounts and Settings. An amber number on Board counts sessions that need you${isOffered({ thing: 'monitoring' }) ? '; a dot on the tools means a pinned port is down' : ''}.`,
        controls: ['New session'],
      },
      {
        term: 'Sessions',
        desc: `The sidebar lists them under Pinned and Sessions, newest activity first. ${shortcutGlyphs('sessions.toggle')} shows or hides the sidebar.`,
        controls: ['Pinned'],
      },
      {
        term: 'Pin a session',
        desc: 'Pin session in the session menu keeps it in Pinned on top.',
        controls: ['Pinned'],
      },
      {
        term: 'Session pages',
        desc: 'Tabs under the title: Overview, Runs, Artifacts and Context. Runs opens the latest Lead. The key under the title opens the linked task, and + links another. Under a tab, Esc goes one up.',
      },
      {
        term: 'Session actions',
        desc: 'Mount a project, in Branches, adds a project, and Remove from session in the menu of a branch takes it out. More session actions, next to New, holds Rename, Pin, Link a task, Archive and Delete.',
        controls: [
          'Remove from session',
          'New',
          'Rename',
          'Pin',
          'Link a task',
          'Archive',
          'Delete',
        ],
      },
      {
        term: 'Run agents',
        desc: `A run is its Lead's chat, with each agent a line in it. A line opens that agent. ${shortcutGlyphs('session.spawned')} opens Runs on what is running.`,
      },
      {
        term: 'Tools',
        desc: `${isOffered({ thing: 'browserPane' }) ? 'Terminal, Browser, Monitoring, Ask and Fido' : 'Terminal, Ask and Fido'}, at the bottom right. They open beside the page, folding into tabs when they don't fit. Each panel can move to the bottom, maximize or close.`,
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
        desc: `Enter queues your message for the next turn, and ${shortcutGlyphs('composer.submit')} sends it now. Stop names what it stops and offers Continue. A message that can't start reads Not delivered, with Retry.`,
        controls: ['Continue', 'Not delivered', 'Retry'],
      },
      {
        term: 'Runs page',
        desc: 'Every run of the session, what needs you first. Each agent opens as one page with its brief and what came back.',
      },
      {
        term: 'The Lead',
        desc: 'Leads each new run: reads the code, sizes the work and starts the agents it needs, under a limit. A small change gets one Implement agent.',
      },
      {
        term: NAMES.sendToLeadReadOnly,
        desc: "Hands the Lead an agent you started; Take back from the Lead returns it to you. A Lead that can't decide reads Blocked with Retry.",
        controls: ['Blocked', 'Retry'],
      },
      {
        term: 'Overview',
        desc: 'Reads the state, Needs you, Now, Next, Projects and Activity. Ask opens in a pane beside it. Enter runs the move in front.',
        controls: ['Needs you', 'Now', 'Next', 'Activity'],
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
        desc: 'Each decision gets a number and a byline, and a recorded one keeps why. Click one in Context to edit or withdraw it, with Undo.',
        controls: ['Undo'],
      },
      {
        term: 'Running summary',
        desc: 'After each turn, State, Next and Learned are updated for the next agent, and an edit you made is kept. Context shows them as Where it stands, and the first line of the Overview says it in one sentence.',
        controls: ['State', 'Next', 'Learned', 'Where it stands'],
      },
      {
        term: 'Context tab',
        desc: `Context, a tab of the session (${shortcutGlyphs('lens.context')}), is the page agents read with every message: goal, where it stands, decisions, files and open questions. New marks what changed since your last visit, and Update now queues an update.`,
        controls: ['Update now'],
      },
      {
        term: 'Visible to',
        desc: "Pick a role to read the page as that agent does. What it doesn't get turns pale.",
      },
      {
        term: 'Explanations',
        desc: 'List topics under Explain more about, in About you, and Explanations collects what agents explained about them, with Dismiss and Undo.',
        controls: ['Explain more about', 'About you', 'Explanations', 'Dismiss', 'Undo'],
      },
      {
        term: 'What the agent received',
        desc: 'The top of each chat shows the parts of its brief.',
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
        desc: 'Each branch is a row on the Overview. Click it and its page opens in place, on the tab its state names: Pull request, Changes, Comments, Checks, Commits and Runs. Its header opens a terminal, the browser or a new run there.',
      },
      {
        term: 'Pull request',
        desc: 'One line says if it can merge, a list what is left, next step first. Add reviewers or merge the ways the host allows; with none yet, a create form offers Write with Scribe.',
        controls: ['Write with Scribe'],
      },
      {
        term: 'Runs',
        desc: 'The runs of the branch in one list, a waiting run first, and a count of what waits.',
      },
      {
        term: NAMES.comments,
        desc: 'Threads and notes, grouped Needs you, Working and Done. A row opens the code, the thread and Fix, Reply and Skip on F, R and S.',
        controls: ['Needs you', 'Working', 'Done', 'Fix', 'Reply', 'Skip'],
      },
      {
        term: 'Fix comments',
        desc: 'In the Branch header, one agent works through the comments you check, in its own copy of the branch. Each ends in a fix, reply or question, and nothing leaves until Push.',
        controls: ['Push'],
      },
      {
        term: 'Changes',
        desc: 'The diff, with its files in a rail on the left, Changed or All files. Viewed ticks a file off, and the rail counts what is left. Comment on a line or a file, then review with Approve, Request changes or Submit comments.',
        controls: ['Changed', 'All files', 'Approve', 'Request changes', 'Submit comments'],
      },
      {
        term: 'Checks',
        desc: 'CI runs grouped Failing, Running, Passed and Skipped. Analyze on a failing row shows the Debugger at work, then Cause found, Review fix, Apply fix and Push.',
        controls: [
          'Failing',
          'Running',
          'Passed',
          'Skipped',
          'Cause found',
          'Review fix',
          'Apply fix',
          'Push',
        ],
      },
    ],
    links: [
      {
        label: `Go to ${NAMES.repliesAndCommits}`,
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
        controls: ['Not pushed'],
      },
      {
        term: 'Undo and versions',
        desc: `Undo and Redo, or ${shortcutGlyphs('history.undo')} and ${shortcutGlyphs('history.redo')}, work while the page stays open. Every edit saves a backup first, and Previous versions lists them with Reset branch to this version.`,
        controls: ['Redo', 'Previous versions', 'Reset branch to this version'],
      },
      {
        term: 'Conflicts stop an edit',
        desc: 'An edit that would conflict changes nothing: the row names the file and offers Rewrite with an agent, which merges in a copy first.',
        controls: ['Rewrite with an agent'],
      },
      {
        term: 'Rebase',
        desc: 'Rebase on the status line moves a branch that is behind onto the latest base with git alone, no tokens, and sets your uncommitted files aside and back.',
      },
      {
        term: 'A rebase conflict asks',
        desc: 'A conflict keeps the branch and asks: Send to Lead (Start new Lead when there is none), Resolve in terminal or Abort rebase, with Add a hint. A Lead resolves in the worktree and never pushes.',
        controls: ['Start new Lead', 'Resolve in terminal', 'Abort rebase', 'Add a hint'],
      },
      {
        term: 'Rebase all',
        desc: 'With two or more branches behind, Rebase all in Branches rebases the clean ones with git and sends conflicts to one Lead run. Rows show Rebasing, Queued or Conflict; the header has Abort.',
        controls: ['Rebase all', 'Rebasing', 'Queued', 'Conflict', 'Abort'],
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
        controls: ['Next', 'Ask in chat'],
      },
      {
        term: 'Search',
        desc: 'Finds sessions, messages, agents, plans, decisions, issues, pull requests and branches, by type, folder or provider, and in a focused terminal its scrollback.',
      },
      {
        ...reloadPointOf(),
      },
      {
        term: 'Rail and panes',
        desc: `${shortcutRangeGlyphs({ first: 'place.1', last: 'place.8' })} opens Home, Board, Tasks, Chat, Calendar, Workspace, Accounts and Settings, ${shortcutGlyphs('place.9')} ${NAMES.mail}, ${shortcutGlyphs('place.10')} ${NAMES.team}. ${shortcutGlyphs('sessions.toggle')} shows or hides the sidebar, ${shortcutGlyphs('innerColumn.toggle')} folds the page column.`,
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
        desc: `In a message, ${shortcutGlyphs('composer.send')} sends and ${shortcutGlyphs('composer.newLine')} adds a line; in a document, ${shortcutGlyphs('composer.submit')} saves. ${shortcutGlyphs('overlay.close')} closes the menu, panel or dialog in front${isOffered({ thing: 'menuBar' }) ? ', never macOS full screen' : ''}.`,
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
    lead: "Every message, yours and the agent's, is split into tokens, short pieces of text, before billing. How many depends on the model and the language.",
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
        controls: ['Needs you'],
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

export const GUIDE_CHAPTERS: ReadonlyArray<GuideChapter> = offeredOnly({
  entries: EVERY_CHAPTER,
}).map((chapter) => ({ ...chapter, points: offeredOnly({ entries: chapter.points }) }));
