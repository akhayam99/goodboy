import type { GuideChapter } from './guideChapters';
import { isOffered } from '../../../shared/platform/isOffered';
import { shortcutGlyphs, shortcutRangeGlyphs } from '../../../shared/keyboard/registry';
import { NAMES } from '../../../shared/utils/names';
import { reloadPointOf } from './reloadPointOf';

export const REFERENCE_CHAPTERS: ReadonlyArray<GuideChapter> = [
  {
    id: 'words',
    group: 'reference',
    title: 'Words',
    lead: 'The words used here, one sentence each.',
    points: [
      {
        term: 'Workspace',
        desc: 'Where you work, named after what you work on, with your projects, connected tools and sessions.',
      },
      {
        term: 'Project',
        desc: 'One repository or plain folder in a workspace, with its own scripts and settings.',
      },
      {
        term: 'Session',
        desc: 'One goal with its own agents, limit and notes, moving across the board until it is done.',
      },
      {
        term: 'Agent',
        desc: 'One chat in a session with its own provider and model; every session has at least one.',
      },
      {
        term: 'Run',
        desc: 'One go at a goal inside a session.',
      },
      {
        term: 'Plan',
        desc: 'The steps an agent writes before it builds.',
      },
      {
        term: 'Workflow',
        desc: 'Saved steps a Lead follows as its plan.',
      },
      {
        term: NAMES.lead,
        desc: 'The agent that plans a run and starts the agents it needs.',
      },
      {
        term: 'Scout',
        desc: 'A role that reads the code and changes nothing.',
      },
      {
        term: 'Turn',
        desc: 'One message from you and the answer, which adds to what the model reads.',
      },
      {
        term: 'Worktree and branch',
        desc: 'A copy of an online repository on its own branch, named gb- and six characters, so a session never touches your checkout.',
      },
      {
        term: NAMES.spendCap,
        desc: 'The most a session, a run or a provider may spend, with a warning near it.',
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
  {
    id: 'keyboard',
    group: 'reference',
    title: 'Keyboard shortcuts',
    lead: 'Most of the app works from the keyboard.',
    points: [
      {
        term: 'Search or run',
        desc: `${shortcutGlyphs('palette.open')} opens on what you look at: in a session, Next steps first. A few letters find any session, message, agent, page, script or action, and any text can go to Ask in chat.`,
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
        desc: 'The most a chat holds before the model forgets older parts. The model mark under a reply opens how full it is.',
      },
    ],
    links: [],
  },
];
