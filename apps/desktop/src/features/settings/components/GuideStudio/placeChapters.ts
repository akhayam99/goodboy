import type { GuideChapter } from './guideChapters';
import { placeMeaning } from '../../../../shared/navigation/placeMeaning';
import { NAMES } from '../../../../shared/utils/names';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';

export const PLACE_CHAPTERS: ReadonlyArray<GuideChapter> = [
  {
    id: 'home',
    group: 'places',
    place: 'home',
    title: NAMES.home,
    lead: placeMeaning({ id: 'home' }),
    points: [
      {
        term: 'First cards',
        desc: 'A new Home shows Sessions to finish, Needs you, Next up and Tasks for you.',
      },
      {
        term: 'More cards',
        desc: 'Running now, provider usage and Spend stay in the catalog, hidden until you add them.',
      },
    ],
    links: [],
  },
  {
    id: 'board',
    group: 'places',
    place: 'board',
    title: NAMES.board,
    lead: placeMeaning({ id: 'board' }),
    points: [
      {
        term: 'Needs you',
        desc: 'One card per session that waits on you; a click opens it where it waits.',
      },
      {
        term: 'Lanes and Sessions',
        desc: 'In review merges what is ready, in order. Sessions in the top bar lists the same sessions; the funnel in the Board header sorts and narrows them.',
      },
      {
        term: 'Session card',
        desc: 'The title, the folder and one signal: an open question, a failed check, the pull request in its state color or what the agent is doing right now. Rest on it for age, issues and cost.',
      },
      {
        term: 'Done and archived',
        desc: 'Lanes of their own, after the others. Restore reopens an archived session and brings back the worktree of each open pull request. Delete removes the transcript and files for good; its cost still counts in Impact.',
      },
      {
        term: 'Now pill',
        desc: 'Counts running sessions and scripts from any screen, with the tightest provider limit beside it. A click lists them. Sessions that need you put an amber number on Board in the rail.',
      },
    ],
    links: [{ label: 'Open board', target: { kind: 'board' } }],
    extra: 'stages',
  },
  {
    id: 'tasks',
    group: 'places',
    place: 'inbox',
    title: NAMES.tasks,
    lead: placeMeaning({ id: 'inbox' }),
    points: [
      {
        term: 'Agents use your tools',
        desc: 'Goodboy makes the call for the agent, so your keys never reach it. They stay in your system credential store.',
      },
      {
        term: NAMES.tasks,
        desc: 'Issues, pull requests, threads and errors in one list, opening on For you: assigned to you, starred or linked to your sessions. Filters narrows by source, type and folder, and a row opens in the pane on the right.',
      },
      {
        term: 'Start from anything',
        desc: `${NAMES.startSession} on an issue or an error opens a draft with its brief, and Review pull request starts a read-only reviewer. Link to a session attaches an item to an existing one.`,
      },
      {
        term: 'Task links',
        desc: `A Linked row in the rail opens its task. Its right click menu holds Move to, Remove from this branch and ${NAMES.unlink}, each with Undo; the Log keeps Re-link.`,
      },
      {
        term: 'Integration pages',
        desc: `Each tool has a page in ${NAMES.accounts}, and a missing key gets Paste a new key. On Slack's, pick the channels and what agents may do; replies default to Ask first.`,
      },
    ],
    links: [
      {
        label: `Open ${NAMES.tasks}`,
        target: { kind: 'studio', studio: { kind: 'inbox', focus: null } },
      },
      {
        label: `Open ${NAMES.accounts}`,
        target: { kind: 'studio', studio: { kind: 'connections', focus: null } },
      },
    ],
  },
  {
    id: 'chat',
    group: 'places',
    place: 'chat',
    title: NAMES.chat,
    lead: `${placeMeaning({ id: 'chat' })} It reads every project and never changes a file.`,
    points: [
      {
        term: 'Chats',
        desc: 'The list groups Pinned, Today, This week and Idle, with Archived at the foot.',
      },
      {
        term: 'Ask is Chat',
        desc: 'Ask, on the Tools rail, is a chat in a side panel. It follows where you are, the workspace or a session, and lands in this list.',
      },
      {
        term: 'Start work from chat',
        desc: 'Drafts a session from an answer. It opens Start a run with the brief.',
      },
    ],
    links: [],
  },
  {
    id: 'calendar',
    group: 'places',
    place: 'calendar',
    title: NAMES.calendar,
    lead: `${placeMeaning({ id: 'calendar' })} Goodboy reads your calendar and never changes an event.`,
    points: [
      {
        term: 'Day and Week',
        desc: 'Week shows seven days and Day shows one, and each workspace remembers which. Previous, Next and Today move the grid.',
      },
      {
        term: 'Before a call',
        desc: 'A click on a meeting opens a card with Join call and Copy link.',
      },
      {
        term: 'Meetings',
        desc: 'Lists every meeting that holds notes, a transcript or a report, newest first.',
      },
      {
        term: 'Your list',
        desc: 'Opens from the Calendar head. Todos, notes and reminders sit in Today, Later and No date.',
      },
      {
        term: 'Connect a calendar',
        desc: "With none connected, the page asks right there: Use this Mac's calendars or Add a calendar link.",
      },
    ],
    links: [],
  },
  {
    id: 'workflows',
    group: 'places',
    place: 'workflows',
    title: NAMES.workflows,
    lead: placeMeaning({ id: 'workflows' }),
    points: [
      {
        term: 'Built in and your own',
        desc: 'Refactor, Plan and ship and Fix a bug come with the app; New workflow or Duplicate workflow builds your own, and Restore built-in workflows restores one.',
      },
      {
        term: 'Run page',
        desc: 'A run lists its steps, with Add step under them. The line at the end says what it waits for, with the button that moves it on. A halted step reads Needs you, with Open step N.',
      },
      {
        term: 'Stops for your OK and pause',
        desc: 'Every step, After the plan or Never sets how often workflows and the Lead stop for you, in Every run on Workflows.',
      },
      {
        term: 'First check and stop',
        desc: 'The Lead reports the first check before any agent writes. A failed check offers Switch to, Continue with or Stop the run.',
      },
      {
        term: 'Open questions',
        desc: 'Each question is one card: pick an answer by its number and press Enter, or write your own. Let an agent decide passes the question to an agent.',
      },
    ],
    links: [{ label: 'Open Workflows', target: { kind: 'studio', studio: { kind: 'workflow' } } }],
  },
  {
    id: 'impact',
    group: 'places',
    place: 'impact',
    title: NAMES.impact,
    lead: placeMeaning({ id: 'impact' }),
    points: [
      {
        term: 'Three tabs',
        desc: 'Overview, Spend and Agents. A tile on Overview jumps to its section.',
      },
      {
        term: 'Overview',
        desc: 'Sessions, merged pull requests, resolved reviews and runs by workflows, then the top sessions.',
      },
      {
        term: 'Shipped, in Overview',
        desc: 'Open pull requests, review throughput, hot files and the issues your sessions linked.',
      },
      {
        term: 'Flow, in Overview',
        desc: 'How long agents take and how long work waits on you.',
      },
      {
        term: 'Spend',
        desc: "What each provider, model and session cost, with each provider's Monthly limit.",
      },
      {
        term: 'Agents',
        desc: 'Which roles did the work, on which models and effort, and the share you pinned.',
      },
      {
        term: 'How cost is counted',
        desc: 'Cost is estimated from the tokens each turn used. Tokens and cost, in Reference, explains them.',
      },
    ],
    links: [
      {
        label: 'Open Impact',
        target: { kind: 'studio', studio: { kind: 'impact', scope: null } },
      },
    ],
  },
  {
    id: 'providers',
    group: 'places',
    place: 'connections',
    title: NAMES.accounts,
    lead: placeMeaning({ id: 'connections' }),
    points: [
      {
        term: NAMES.accounts,
        desc: `${NAMES.accounts} has the tabs Providers, Calendar and Integrations. A tile per provider opens its page: usage, picker models, permissions and your account.`,
      },
      {
        term: 'Usage in the Now pill',
        desc: 'The Now pill in the top bar shows the provider limit closest to running out. Click it for every provider, and rest on one for the reset time.',
      },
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
      {
        term: NAMES.spendCap,
        desc: "A session's limit sits on the spend at the foot of its rail. A provider's Monthly limit, with Warn at for the warning, sits in Impact, Spend.",
      },
    ],
    links: [
      {
        label: `Open ${NAMES.accounts}`,
        target: { kind: 'studio', studio: { kind: 'connections', focus: null } },
      },
      {
        label: 'Open Impact, Spend',
        target: { kind: 'studio', studio: { kind: 'impact', scope: { kind: 'spend' } } },
      },
    ],
  },
  {
    id: 'settings',
    group: 'places',
    place: 'settings',
    title: 'Settings and backup',
    lead: placeMeaning({ id: 'settings' }),
    points: [
      {
        term: 'Settings rail',
        desc: `Settings, or ${shortcutGlyphs('settings.open')}, opens as a page beside the rail, on the page you used last. Its rail groups This Mac and the workspace; providers and integrations moved to ${NAMES.accounts}. Search settings finds any setting, and a dot marks a page that needs you.`,
      },
      {
        term: 'Copy and restore',
        desc: 'Copy from another workspace, or Restore defaults, previews every change before it applies. A field that differs from its default has a dot and a Reset.',
      },
      {
        term: 'This Mac pages',
        desc: `${NAMES.lookAndAlerts}, with Updates at its end, ${NAMES.editorTerminalGit}, ${NAMES.keyboardShortcuts}, ${NAMES.storageAndSearch} and ${NAMES.backupAndReset}. ${NAMES.iphone} shows once a phone is paired.`,
      },
      {
        term: 'Export and import',
        desc: `${NAMES.backupAndReset} exports in groups such as workspaces and workflows, and Never included lists what stays behind, keys first. Import shows what it adds before writing and never deletes.`,
      },
      {
        term: 'Backup before a data update',
        desc: 'Before an update changes your data, Goodboy makes a full copy and keeps the last two. An older Goodboy on newer data offers Restore backup or Quit.',
      },
    ],
    links: [
      {
        label: 'Open Settings',
        target: { kind: 'studio', studio: { kind: 'settings', focus: { scope: 'home' } } },
      },
      {
        label: `Open ${NAMES.backupAndReset}`,
        target: {
          kind: 'studio',
          studio: { kind: 'settings', focus: { scope: 'app', section: 'backup' } },
        },
      },
    ],
  },
  {
    id: 'help',
    group: 'places',
    place: 'help',
    title: NAMES.help,
    lead: placeMeaning({ id: 'help' }),
    points: [
      {
        term: NAMES.guide,
        desc: 'One chapter per place, in the order of the rail. Each opens with what its place is for.',
      },
      {
        term: 'Update ready',
        desc: 'The dot on the Goodboy mark opens the update card: Update now downloads, then Restart now installs. Restart when they finish waits for running agents. A failed update offers Retry.',
      },
      {
        term: 'Check for Updates',
        desc: `In the Goodboy menu of the macOS menu bar, or Check for updates on Settings, ${NAMES.lookAndAlerts}, it looks for an update now.`,
      },
      {
        term: NAMES.whatsNew,
        desc: 'Release notes, in the Help menu beside the Guide. After an update, one page covers skipped releases, and a release that changes your data in one direction carries a mark.',
      },
      {
        term: 'Report a bug',
        desc: `In the Help menu, or ${shortcutGlyphs('report.open')} from any screen. It opens Report a bug, and What gets sent shows exactly what leaves.`,
      },
    ],
    links: [
      {
        label: `Open ${NAMES.whatsNew}`,
        target: { kind: 'studio', studio: { kind: 'changelog' } },
      },
    ],
  },
];
