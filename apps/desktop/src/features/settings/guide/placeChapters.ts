import { WORKFLOWS_TAB_PLACE } from '../../workflows/workflowsPlace';
import { holdKeysOf } from '../../voice/holdKeysOf';
import type { GuideChapter } from './guideChapters';
import { placeMeaning } from '../../../shared/navigation/placeMeaning';
import { KEY_STORAGE_NOTE } from '../../../shared/copy/storageNotes';
import { NAMES } from '../../../shared/utils/names';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { isOffered } from '../../../shared/platform/isOffered';
import { computerWord } from '../../../shared/platform/computerWord';

export const PLACE_CHAPTERS: ReadonlyArray<GuideChapter> = [
  {
    id: 'home',
    group: 'places',
    place: 'home',
    title: NAMES.home,
    lead: placeMeaning({ id: 'home' }),
    points: [
      {
        term: 'What waits',
        desc: 'The first thing that waits for you stands open, with its action in place. The next ones stand beside it.',
      },
      {
        term: 'Your day',
        desc: 'Under it stand the sessions at work, what comes today and what happened since yesterday.',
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
        desc: 'In review merges what is ready, in order. The sidebar lists the same sessions, and Filter on the Board sorts and narrows them.',
        controls: ['Filter'],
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
        term: 'What runs',
        desc: 'The top bar counts running sessions and scripts on every screen. A click lists them.',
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
        desc: 'The call is made for the agent, so your keys never reach it. They stay in your system credential store.',
      },
      {
        term: NAMES.tasks,
        desc: 'Issues, pull requests and errors in one list, yours first: assigned to you, starred or linked to your sessions. For you hides the others. Filters narrows by source, type and folder.',
      },
      {
        term: 'Start from anything',
        desc: `${NAMES.start} on an issue or an error opens a draft with its brief, and Review pull request starts a read-only reviewer. Link to a session attaches an item to an existing one.`,
        controls: ['Review pull request'],
      },
      {
        term: 'Task links',
        desc: `A Linked row in the rail opens its task. Its right click menu holds Move to, Remove from this branch and ${NAMES.unlink}, each with Undo; the Log keeps Re-link.`,
        controls: [
          'Linked',
          'Move to',
          'Remove from this branch',
          'Unlink',
          'Undo',
          'Log',
          'Re-link',
        ],
      },
      {
        term: 'Integration pages',
        desc: `Each tool has a row in ${NAMES.accounts}, and Renew puts in a new key when the old one ends. Slack's says what agents may do, Ask first by default.`,
        controls: ['Renew', 'Ask first'],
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
        controls: ['Pinned', 'Today', 'This week', 'Idle', 'Archived'],
      },
      {
        term: 'Ask is Chat',
        desc: 'Ask, at the foot of a session, is a chat beside the page you are on. It lands in this list.',
      },
      {
        term: 'Start work from chat',
        desc: 'Drafts a session from an answer. It opens Start a run with the brief.',
        controls: ['Start a run'],
      },
    ],
    links: [],
  },
  {
    id: 'mail',
    group: 'places',
    place: 'mail',
    title: NAMES.mail,
    lead: `${placeMeaning({ id: 'mail' })} Nothing in your mailbox is sent, moved or deleted.`,
    points: [
      {
        term: 'For you',
        desc: 'A question, review or bill for you, each with its job.',
      },
      {
        term: 'Good to know',
        desc: 'Cards for a parcel, a payment or a meeting.',
      },
      {
        term: 'Put away',
        desc: 'Newsletters, receipts and notices in closed groups.',
      },
      {
        term: 'Check sender',
        desc: 'Who signed it, the domain age and where links go.',
      },
    ],
    links: [],
  },
  {
    id: 'team',
    group: 'places',
    place: 'team',
    title: NAMES.team,
    lead: `${placeMeaning({ id: 'team' })} It reads your channels about every minute.`,
    points: [
      {
        term: 'For you',
        desc: 'Direct messages, and threads that name or answer you. A reply, reaction or Done clears one.',
        controls: ['Done'],
      },
      {
        term: 'Later',
        desc: 'Aside until 9:00 tomorrow or someone writes.',
      },
      {
        term: 'In a thread',
        desc: 'Ask, reply, react, start sessions, create tasks. Nothing leaves without a press.',
      },
    ],
    links: [
      {
        label: `Open ${NAMES.accounts}`,
        target: { kind: 'studio', studio: { kind: 'connections', focus: null } },
      },
    ],
  },
  {
    id: 'calendar',
    group: 'places',
    place: 'calendar',
    title: NAMES.calendar,
    lead: `${placeMeaning({ id: 'calendar' })} Your calendar is read and no event is ever changed.`,
    points: [
      {
        term: 'Day and Week',
        desc: 'Week shows seven days from today, Day shows today, and each workspace remembers which.',
        controls: ['Day'],
      },
      {
        term: 'Now and next',
        desc: 'A line names the live meeting or the next one, with its countdown.',
      },
      {
        term: 'Before a call',
        desc: 'A click on a meeting opens Join call and Copy link.',
        controls: ['Join call', 'Copy link'],
      },
      {
        term: 'Meetings',
        desc: 'Opens from the Calendar head and lists the calls with notes, a transcript or a report.',
      },
      {
        term: 'Reminders',
        desc: 'A note with an hour stands in the week at its hour. A click opens it under the pen.',
      },
      {
        term: 'Connect a calendar',
        desc: `With none connected, the page asks right there: ${isOffered({ thing: 'menuBar' }) ? `Use this ${computerWord()}'s calendars or Add a link` : 'Add a link'}.`,
        controls: ['Add a link'],
      },
    ],
    links: [],
  },
  {
    id: 'workspace-page',
    group: 'places',
    place: 'workspacePage',
    title: NAMES.workspacePage,
    lead: placeMeaning({ id: 'workspacePage' }),
    points: [
      {
        term: 'Tabs',
        desc: `${NAMES.overview}, ${NAMES.projects}, ${NAMES.workflows}, ${NAMES.rules} and ${NAMES.models}. The tab stays in the address, so Back returns to it.`,
        controls: ['Back'],
      },
    ],
    links: [
      {
        label: 'Open Workspace',
        target: { kind: 'studio', studio: { kind: 'workspace', tab: null, section: null } },
      },
    ],
  },
  {
    id: 'voice',
    group: 'places',
    place: 'voice',
    title: NAMES.assistant,
    lead: `${placeMeaning({ id: 'voice' })}${isOffered({ thing: 'talking' }) ? ` The sound never leaves your ${computerWord()} and is never saved.` : ''}`,
    points: [
      {
        term: NAMES.startListening,
        desc: `Click the microphone or tap ${shortcutGlyphs('voice.talk')} to talk. Every phrase heard goes as text to your chosen AI provider. Esc stops it. Hold ${holdKeysOf()} for one phrase.`,
        needs: 'talking',
      },
      {
        term: 'Confirm and pick',
        desc: 'Enter confirms, Esc cancels, and 1, 2 or 3 picks a choice.',
      },
      {
        term: 'The chat',
        desc: 'Your phrases of this workspace, each with Undo or Retry when it has one.',
        controls: ['Undo', 'Retry'],
      },
      {
        term: 'Ask a question',
        desc: `Ask how something works. For ${isOffered({ thing: 'transcripts' }) ? 'your meetings or Slack' : 'Slack'}, turn on its switch in Accounts.`,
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
        desc: 'Refactor, Plan and ship and Fix a bug come with the app; New workflow or Duplicate builds your own, and Restore built-in workflows restores one.',
        controls: [
          'Refactor',
          'Plan and ship',
          'Fix a bug',
          'New workflow',
          'Duplicate',
          'Restore built-in workflows',
        ],
      },
      {
        term: 'Start one',
        desc: 'Start a run, on the row or the page of a workflow, opens a new session that follows its steps. Keep steps holds the Lead to their order, and May change steps lets it adapt.',
        controls: ['Start a run', 'Keep steps', 'May change steps'],
      },
      {
        term: 'Stops and pause',
        desc: 'Initiative, in Rules on Workspace, sets from 1 to 5 how far a run goes before it asks you.',
      },
      {
        term: 'First check and stop',
        desc: 'The Lead reports the first check before any agent writes. A failed check offers Switch to, Continue with or Stop the run.',
        controls: ['Switch to', 'Continue with', 'Stop the run'],
      },
      {
        term: 'Open questions',
        desc: 'Each question is a tile in Needs you: pick an answer by its number and press Enter, or write your own. Let an agent decide hands it to an agent.',
        controls: ['Needs you'],
      },
    ],
    links: [
      {
        label: 'Open Workflows',
        target: {
          kind: 'studio',
          studio: WORKFLOWS_TAB_PLACE,
        },
      },
    ],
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
        controls: ['Monthly limit'],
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
        desc: `One page lists your agents, the tools for code and tasks, your calendars and your mail. A row opens its account.`,
      },
      {
        term: 'Usage in the top bar',
        desc: 'A ring for each provider shows how much of its limit is used. Rest on one for the reset time, and click it for all of them.',
      },
      {
        term: 'Keys and tokens',
        desc: KEY_STORAGE_NOTE,
      },
      {
        term: NAMES.spendCap,
        desc: "A session's limit is on the spend, in the line under its title. A provider's Monthly limit, with Warn at for the warning, sits in Impact, Spend.",
        controls: ['Monthly limit', 'Warn at'],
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
        desc: `Settings, or ${shortcutGlyphs('settings.open')}, opens on the page you used last. Rules and models are in Workspace; providers and integrations are in ${NAMES.accounts}. Search or run finds any setting, and a dot marks a page that needs you.`,
      },
      {
        term: 'Copy and restore',
        desc: 'Copy settings from a workspace and Restore defaults, in the menu of Workspace, preview every change before it applies. A field that differs from its default has a dot and a Reset.',
        controls: ['Restore defaults', 'Reset'],
      },
      {
        term: `This ${computerWord()} pages`,
        desc: `${NAMES.lookAndAlerts}, ${isOffered({ thing: 'talking' }) ? 'Voice and meetings' : 'Meetings'}, ${NAMES.editorTerminalGit}, ${NAMES.keyboardShortcuts}, ${NAMES.storageAndSearch} and ${NAMES.backupAndReset}.${isOffered({ thing: 'phone' }) ? ` ${NAMES.iphone} shows once a phone is paired.` : ''}`,
        controls: [
          'Voice and meetings',
          'Editor, terminal, git',
          'Keyboard shortcuts',
          'Storage',
          'Updates and backup',
        ],
      },
      {
        term: 'Export and import',
        desc: `${NAMES.backupAndReset} exports in groups such as workspaces and workflows, and Never included lists what stays behind, keys first. Import shows what it adds and replaces before writing. It never deletes or takes a folder from another workspace.`,
        controls: ['Never included'],
      },
      {
        term: 'Backup before a data update',
        desc: 'Before an update changes your data, the last two full copies are kept. An older version on newer data offers Restore backup or Quit.',
        controls: ['Restore backup', 'Quit'],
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
        desc: 'One chapter per page, in the order of the rail.',
      },
      {
        term: 'Update ready',
        desc: 'Update, at the foot of the sidebar, opens the update card: Update now downloads, then Restart now installs. A failed update offers Retry.',
        controls: ['Restart now', 'Retry'],
      },
      {
        term: 'Check for Updates',
        desc: `${isOffered({ thing: 'menuBar' }) ? 'In the Goodboy menu of the macOS menu bar, or on' : 'On'} Settings, ${NAMES.backupAndReset}.`,
        controls: ['Updates and backup'],
      },
      {
        term: NAMES.whatsNew,
        desc: 'Release notes, in the Help panel beside the Guide. After an update, one page covers the releases you skipped.',
      },
      {
        term: 'Report a bug',
        desc: `In the Help panel or from the palette. It opens Report a bug, and What gets sent shows exactly what leaves.`,
        controls: ['Report a bug', 'What gets sent'],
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
