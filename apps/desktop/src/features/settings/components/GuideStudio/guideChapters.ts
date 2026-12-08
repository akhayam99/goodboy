import type { GuideLink } from './guideTarget';
import { PLACE_CHAPTERS } from './placeChapters';
import { START_CHAPTERS } from './startChapters';
import type { RailPlaceId } from '../../../../shared/navigation/destinations';
import { NAMES } from '../../../../shared/utils/names';
import { shortcutGlyphs, shortcutRangeGlyphs } from '../../../../shared/keyboard/registry';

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
          studio: { kind: 'settings', focus: { scope: 'workspace', section: 'projects' } },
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
        desc: 'Picking a folder asks what it is for. Change it later in Settings, Projects.',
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
          studio: { kind: 'settings', focus: { scope: 'workspace', section: 'projects' } },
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
        desc: 'The workspace mark, New session, then three groups: Home, Board, Tasks, Chat and Calendar; Workflows and Impact; Accounts, Settings and Help. An amber number on Board says sessions need you; Ports on the right rail says when a pinned port is down.',
      },
      {
        term: 'Sessions',
        desc: `${shortcutGlyphs('sessions.toggle')} opens Sessions. Type to narrow, Enter opens. A card says where they moved, and closes the first time you open Sessions.`,
      },
      {
        term: 'Pin a session',
        desc: 'The pin on a row of Sessions keeps it in Pinned on top.',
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
        desc: "Terminal, Browser, Scripts, Ports and Ask, at the right edge of every screen. In a session, all five build the Desk beside the overview, and one folds into a neighboring tab when they don't fit. Open full page makes one a page.",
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
          studio: { kind: 'settings', focus: { scope: 'workspace', section: 'review-replies' } },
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
        desc: 'A conflict keeps the branch and asks: Start new Lead, Resolve in terminal or Abort rebase, with Add a hint. A Lead resolves in the worktree and never pushes; Resolve in terminal starts the rebase there.',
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
          studio: { kind: 'settings', focus: { scope: 'workspace', section: 'branches' } },
        },
      },
    ],
  },
  {
    id: 'artifacts',
    group: 'daily',
    title: 'Artifacts',
    lead: 'Plans, reports and wireframes live next to the session instead of inside a chat, with who made each and what it was built from.',
    points: [
      {
        term: 'One list',
        desc: 'All, Plans, Reports and Wireframes filter one list grouped by branch, waiting work first. Each row shows its state and one action, such as Run plan or Approve. Used rows collapse into a count.',
      },
      {
        term: 'Plans',
        desc: 'A plan can give each part done-when checks and the files it expects to touch, and Run plan turns each part into a sub-agent.',
      },
      {
        term: 'Plan beside the planner',
        desc: 'In the planner chat a plan is one row. It opens in a drawer where Approve or Run plan moves it on and Edit changes it.',
      },
      {
        term: 'Comments on a plan',
        desc: 'Point at a part or a few words to comment. Comments stay drafts until Send to planner, and read Addressed or Not changed when the new version lands.',
      },
      {
        term: 'Reports',
        desc: 'Read a report as one document with an Outline, or open its file in a browser.',
      },
      {
        term: 'Wireframes',
        desc: 'Before drawing, two scouts read your code, one for screens and one for data. Compare two versions side by side.',
      },
      {
        term: 'Revisions',
        desc: 'Restoring an earlier version adds it as a new revision, so nothing later is lost.',
      },
    ],
    links: [],
  },
  {
    id: 'monitoring',
    group: 'daily',
    title: NAMES.ports,
    lead: 'The ports in use, who opened them down to the session, run and branch, and how to stop them, on macOS and Linux.',
    points: [
      {
        term: 'Four groups',
        desc: 'Pinned holds ports you add with Pin a port, with your description. Run by Goodboy, From workspace and Listening on this Mac follow; a port shows in one only.',
      },
      {
        term: 'A pinned port down',
        desc: 'When a pinned port stops listening, Ports on the right rail names the port when you rest on it.',
      },
      {
        term: 'Rows',
        desc: 'Resting on a row shows Stop and the ⋯ menu; a right click opens the same menu: Open in browser, Pin, Hide and Copy address.',
      },
      {
        term: 'Stop',
        desc: "Asks first and names who loses the port. A process that doesn't exit offers Force stop; a refused stop keeps the row with its reason.",
      },
      {
        term: 'Leftover processes',
        desc: 'Processes an earlier run left behind, with their age. Stop leftover processes ends them.',
      },
      {
        term: 'Hidden ports',
        desc: 'Hide takes a row out of the list, and Show hidden ports shows them again.',
      },
    ],
    links: [
      { label: `Open ${NAMES.ports}`, target: { kind: 'studio', studio: { kind: 'monitoring' } } },
    ],
  },
  {
    id: 'models',
    group: 'housekeeping',
    title: NAMES.models,
    lead: 'Models decides which provider and model each role runs on, and what happens when one runs out.',
    points: [
      {
        term: 'Provider order',
        desc: 'Models lists the providers in order, each On, Backup only or Off. Drag a row, or press Alt and an arrow, to move it. Provider priority, By order or By load, decides when several fit.',
      },
      {
        term: 'Auto in Models',
        desc: 'The model setting, not the Lead: each role runs on a rung of one ladder per provider, moved by step size. A model turned off is left out.',
      },
      {
        term: 'Fallback',
        desc: 'When a provider runs out, the turn can move to the next provider the order allows, and the chat says where it went.',
      },
    ],
    links: [
      {
        label: `Open ${NAMES.models}`,
        target: {
          kind: 'studio',
          studio: { kind: 'settings', focus: { scope: 'workspace', section: 'models' } },
        },
      },
    ],
  },
  {
    id: 'storage',
    group: 'housekeeping',
    title: 'Storage and cleanup',
    lead: 'See what is kept on disk, free space safely, and catch a secret before it travels.',
    points: [
      {
        term: 'Worktrees',
        desc: 'The worktree folders of archived, deleted or gone sessions, with their size and whether each is safe to remove. Folders with changes or running agents are skipped, with the reason. Worktrees on a project block lists one project across sessions.',
      },
      {
        term: 'Scope',
        desc: 'The picker in the page header cleans up this workspace, other workspaces, removed ones or all of them.',
      },
      {
        term: NAMES.branches,
        desc: 'Under Worktrees, the branches safe to delete; Recently deleted restores one. Workspace, Branches keeps Naming and After merge: Ask first, Delete on this Mac or Also on origin. A branch with later commits stays.',
      },
      {
        term: 'Other tools',
        desc: 'The Claude Code, Codex and Cursor folders on this Mac, read only, with how much came from Goodboy sessions.',
      },
      {
        term: 'Secrets in saved scripts',
        desc: 'A band of the workspace Permissions page. Saving a script checks it for keys and tokens on your Mac; Not a secret dismisses a finding, and Flag again restores it.',
      },
    ],
    links: [
      {
        label: `Open ${NAMES.storageAndSearch}`,
        target: {
          kind: 'studio',
          studio: { kind: 'settings', focus: { scope: 'app', section: 'storage' } },
        },
      },
      {
        label: `Open ${NAMES.branches}`,
        target: {
          kind: 'studio',
          studio: { kind: 'settings', focus: { scope: 'workspace', section: 'branches' } },
        },
      },
    ],
  },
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
        desc: `The macOS menu bar carries every key. ${shortcutGlyphs('view.reload')} reloads where you are: the Browser tab when it has the keyboard, else the session. ${shortcutGlyphs('app.reload')} reloads Goodboy.`,
      },
      {
        term: 'Rail and panes',
        desc: `${shortcutRangeGlyphs({ first: 'place.1', last: 'place.9' })} opens the places of the rail, in its order, Home to Settings. ${shortcutGlyphs('sessions.toggle')} opens Sessions, ${shortcutGlyphs('innerColumn.toggle')} folds the page column.`,
      },
      {
        term: 'Terminal',
        desc: `Control and backtick, or ${shortcutGlyphs('session.terminal')}, show or hide the Terminal dock on any screen. ${shortcutGlyphs('terminal.newTab')} adds a tab while one has focus, and shells survive a reload. A zsh row shows its last command.`,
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
