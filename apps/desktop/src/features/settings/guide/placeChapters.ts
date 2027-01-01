import { workspaceStudioOf } from '../../workspace/workspaceStudioOf';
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
      },
      {
        term: 'Task links',
        desc: `A Linked row in the rail opens its task. Its right click menu holds Move to, Remove from this branch and ${NAMES.unlink}, each with Undo; Activity keeps Re-link.`,
      },
      {
        term: 'Integration pages',
        desc: `Each tool has a row in ${NAMES.accounts}, and Renew puts in a new key when the old one ends. Slack's says what agents may do, Ask first by default.`,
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
        desc: 'The list groups Pinned, Today, This week and Earlier, with Archived at the foot.',
      },
      {
        term: 'Ask is Chat',
        desc: 'Ask, at the foot of a session, is a chat beside the page you are on. It lands in this list.',
      },
      {
        term: 'Start work from chat',
        desc: 'Drafts a session from an answer. It opens Start a run with the brief.',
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
      },
      {
        term: 'Now and next',
        desc: 'A line names the live meeting or the next one, with its countdown.',
      },
      {
        term: 'Before a call',
        desc: 'A click on a meeting opens Join call and Copy link.',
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
      },
      {
        term: 'Order of models',
        desc: 'Models lists the providers in order, each On, Backup or Off. Drag a row, or press Alt and an arrow, to move it. The first one with room gets the work.',
      },
      {
        term: 'Models by weight',
        desc: 'Heavy, Standard and Light list your models. Move one, or turn it off. The Lead asks for a weight and the app picks.',
      },
      {
        term: 'When one runs out',
        desc: 'The turn can move to the next provider in the order, and the chat says where it went.',
      },
      {
        term: NAMES.rules,
        desc: 'Initiative says how far agents go and holds the permission rules. Limits stops the spending. Instructions is one text every agent here follows. Branches and Review replies come after.',
      },
      {
        term: 'Secrets and trust',
        desc: `At the end of Initiative, Secrets in saved scripts lists a key or token left in a script; Flag again brings back one you dismissed. Trusted repositories may load the agent settings they ship, in every workspace on this ${computerWord()}.`,
      },
    ],
    links: [
      {
        label: 'Open Workspace',
        target: { kind: 'studio', studio: { kind: 'workspace', tab: null, section: null } },
      },
      {
        label: `Open ${NAMES.models}`,
        target: {
          kind: 'studio',
          studio: workspaceStudioOf({ section: 'models' }),
        },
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
      },
      {
        term: 'Start one',
        desc: 'Start a run, on the row or the page of a workflow, opens a new session that follows its steps. Keep steps holds the Lead to their order, and May change steps lets it adapt.',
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
        term: 'Overview',
        desc: 'What got done: sessions, merged pull requests and resolved reviews, then how long work waits on you.',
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
    title: 'Settings',
    lead: placeMeaning({ id: 'settings' }),
    points: [
      {
        term: 'Settings rail',
        desc: `Settings, or ${shortcutGlyphs('settings.open')}, opens on the page you used last. Search or run finds any setting, and a dot marks a page that needs you.`,
      },
      {
        term: 'Copy and restore',
        desc: 'The menu of Workspace has Copy settings from a workspace and Put every rule back to default. Both show every change before it applies. Reset puts one field back.',
      },
      {
        term: 'Yours or the workspace',
        desc: `On this ${computerWord()} lists what is yours. The list under it opens the rules of the open workspace.`,
      },
      {
        term: NAMES.aboutYou,
        desc: 'Your name, your job and how agents answer you. Click your name in the sidebar. What agents know is kept for each workspace, and a new workspace starts with the same answers.',
      },

      {
        term: NAMES.storageAndSearch,
        desc: 'The folders your sessions left, with their size and whether each is safe to remove. Folders with changes or running agents stay. The picker in the head changes the workspace.',
      },
      {
        term: 'Old branches',
        desc: `Under Worktrees, the branches safe to delete; Recently deleted restores one. Rules, Branches on Workspace says what goes after a merge.`,
      },

      {
        term: 'Export and import',
        desc: `${NAMES.backupAndReset} saves one file, and Never included lists what stays behind, keys first. Import shows what it changes before writing and never deletes. An older version on newer data offers Restore backup or Quit.`,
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
      {
        label: `Open ${NAMES.storageAndSearch}`,
        target: {
          kind: 'studio',
          studio: { kind: 'settings', focus: { scope: 'app', section: 'storage' } },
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
        desc: 'Start here follows one piece of work from goal to merge. Then one chapter for each page.',
      },
      {
        term: 'Update ready',
        desc: 'Update, at the foot of the sidebar, opens the update card: Update now downloads, then Restart now installs. A failed update offers Retry.',
      },
      {
        term: 'Check for Updates',
        desc: `${isOffered({ thing: 'menuBar' }) ? 'In the Goodboy menu of the macOS menu bar, or on' : 'On'} Settings, ${NAMES.backupAndReset}.`,
      },
      {
        term: NAMES.whatsNew,
        desc: 'Release notes, in the Help panel beside the Guide. After an update, one page covers the releases you skipped.',
      },
      {
        term: 'Report a bug',
        desc: `In the Help panel or from the palette. It opens Report a bug, and What gets sent shows exactly what leaves.`,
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
