import type { GuideChapter } from './guideChapters';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { isOffered } from '../../../shared/platform/isOffered';
import { NAMES } from '../../../shared/utils/names';
import { workspaceStudioOf } from '../../workspace/workspaceStudioOf';

export const WORK_CHAPTERS: ReadonlyArray<GuideChapter> = [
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
      },
      {
        term: 'A branch only when needed',
        desc: 'An online project gets a worktree and branch only when an agent edits it, so your checkout stays as it is. Rules, Branches in Workspace says how branches are named.',
      },
      {
        term: 'Repositories',
        desc: 'On Workspace, Projects, it shows repos with something to pull, such as 3 behind, and pulls them. The count on Workspace in the sidebar says how many. Repos are fetched every 5 minutes, no local branch ever moves.',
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
    id: 'shell',
    group: 'daily',
    title: 'Rail, Sessions and session pages',
    lead: 'The rail looks the same on every screen, Sessions is one key away, and a session opens its pages beside it.',
    points: [
      {
        term: 'Places rail',
        desc: `The workspace name, New session, then Home, Board, Tasks, Chat, Mail, Team, Calendar and Workspace; your sessions; Accounts and Settings. An amber number on Board counts sessions that need you${isOffered({ thing: 'monitoring' }) ? '; a dot on the tools means a pinned port is down' : ''}.`,
      },
      {
        term: 'Sessions',
        desc: `The sidebar lists them under Pinned and Sessions, newest activity first. Pin, in the menu of a session, keeps it on top. ${shortcutGlyphs('sessions.toggle')} shows or hides the sidebar.`,
      },

      {
        term: 'Session pages',
        desc: 'Tabs under the title: Overview, Runs, Artifacts and Context. Runs opens the latest Lead. The key under the title opens the linked task, and + links another. Under a tab, Esc goes one up.',
      },
      {
        term: 'Session actions',
        desc: 'Mount a project, in Branches, adds a project, and Remove from session in the menu of a branch takes it out. More session actions, next to New, holds Rename, Pin, Link a task, Archive and Delete.',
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
    id: 'context',
    group: 'daily',
    title: 'Shared context',
    lead: 'What one agent learns, the next one reads. The goal, decisions and a running summary travel with the session.',
    points: [
      {
        term: 'Decisions',
        desc: 'Each decision gets a number and a byline, and a recorded one keeps why. Click one in Context to edit or withdraw it, with Undo.',
      },
      {
        term: 'Running summary',
        desc: 'After each turn, State, Next and Learned are updated for the next agent, and an edit you made is kept. Context shows them as Where it stands, and the first line of the Overview says it in one sentence.',
      },
      {
        term: 'Context tab',
        desc: `Context, a tab of the session (${shortcutGlyphs('lens.context')}), is the page agents read with every message: goal, where it stands, decisions, files and open questions. New marks what changed since your last visit, and Update now queues an update.`,
      },
      {
        term: 'Visible to',
        desc: "Pick a role to read the page as that agent does. What it doesn't get turns pale.",
      },
      {
        term: 'Explanations',
        desc: 'List topics under Explain more about, in About you, and Explanations collects what agents explained about them, with Dismiss and Undo.',
      },
    ],
    links: [],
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
        desc: 'A conflict keeps the branch and asks: Send to Lead (Start new Lead when there is none), Resolve in terminal or Abort rebase, with Add a hint. A Lead resolves in the worktree and never pushes.',
      },
      {
        term: 'Rebase all',
        desc: 'With two or more branches behind, Rebase all in Branches rebases the clean ones with git and sends conflicts to one Lead run. Rows show Rebasing, Waiting or Conflict; the header has Abort.',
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
        term: 'Comments on a plan',
        desc: 'Point at a part or a few words to comment. Comments stay drafts until Send to planner, and read Addressed once a new version takes them in. Restoring an old version adds a new one, so nothing is lost.',
      },
      {
        term: 'Reports',
        desc: 'Read a report as one document with an Outline, or open its file in a browser.',
      },
      {
        term: 'Wireframes',
        desc: 'Before drawing, two scouts read your code, one for screens and one for data. Compare two versions side by side.',
      },
    ],
    links: [],
  },
  {
    id: 'monitoring',
    needs: 'monitoring',
    group: 'daily',
    title: NAMES.monitoring,
    lead: 'The ports in use, who opened them down to the session, run and branch, and how to stop them, on macOS and Linux.',
    points: [
      {
        term: 'Groups',
        desc: `Pinned holds ports you add with Pin a port, with your description. Your sessions follow, each with what it runs, then Outside Goodboy; a port shows in one only.`,
      },
      {
        term: 'A pinned port down',
        desc: 'When a pinned port stops listening, Monitoring at the bottom right names the port when you rest on it.',
      },
      {
        term: 'Rows',
        desc: 'Resting on a row shows Stop and the ⋯ menu; a right click opens the same menu: Open in browser, Pin, Hide and Copy URL. Show hidden ports brings the hidden ones back.',
      },
      {
        term: 'Stop',
        desc: "Asks first and names who loses the port. A process that doesn't exit offers Force stop; a refused stop keeps the row with its reason. Stop leftover processes ends what an earlier run left.",
      },
    ],
    links: [
      {
        label: `Open ${NAMES.monitoring}`,
        target: { kind: 'ports' },
      },
    ],
  },
];
