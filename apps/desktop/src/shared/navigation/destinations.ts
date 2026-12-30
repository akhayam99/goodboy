import type { IconGlyph } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../components/conceptIcons';
import type { ShortcutId } from '../keyboard/registry';
import type { SystemThing } from '../platform/offers';
import { NAMES, formerNamesOf } from '../utils/names';
import { ACCOUNT_WORDS } from './accountWords';
import { isOffered } from '../platform/isOffered';
import { computerWord } from '../platform/computerWord';

export type FootDestinationId = 'settings' | 'guide' | 'whatsNew';

export type DestinationId =
  | 'home'
  | 'board'
  | 'inbox'
  | 'workflows'
  | 'chat'
  | 'mail'
  | 'team'
  | 'calendar'
  | 'workspacePage'
  | 'voice'
  | 'notes'
  | 'connections'
  | 'impact'
  | 'terminal'
  | 'browser'
  | 'monitoring'
  | 'notifications'
  | FootDestinationId;

export type RailDestinationId = 'terminal' | 'browser' | 'monitoring';

export type StudioDestinationId = Exclude<DestinationId, 'home' | 'board'>;

export type PageDestinationId = Exclude<StudioDestinationId, RailDestinationId>;

export type DestinationHome = 'column' | 'workspace' | 'rail' | 'palette' | 'topBar' | 'foot';

export type DestinationScope = 'app' | 'workspace' | 'session';

export type DestinationGroup = 'daily' | 'reference' | 'setup';

type PlaceFields = {
  readonly group: DestinationGroup;
  readonly meaning: string;
};

type DestinationBase = {
  readonly id: DestinationId;
  readonly label: string;
  readonly paletteLabel?: string;
  readonly icon: IconGlyph;
  readonly menuId?: string;
  readonly scope: DestinationScope;
  readonly aliases: ReadonlyArray<string>;
  readonly shortcutId?: ShortcutId;
  readonly needs?: SystemThing;
};

export type PlacedDestination = DestinationBase &
  PlaceFields & { readonly home: 'column' | 'foot' };

type LooseDestination = DestinationBase &
  Partial<PlaceFields> & { readonly home: Exclude<DestinationHome, 'column' | 'foot'> };

export type Destination = PlacedDestination | LooseDestination;

export type RailPlaceId = DestinationId | 'help';

export const PLACE_ORDER = [
  'home',
  'board',
  'inbox',
  'chat',
  'mail',
  'team',
  'calendar',
  'workspacePage',
  'voice',
  'workflows',
  'impact',
  'connections',
  'settings',
  'help',
] as const satisfies ReadonlyArray<RailPlaceId>;

export type RailBand = 'work' | 'people' | 'place';

export const RAIL_ORDER = [
  { id: 'home', band: 'work' },
  { id: 'board', band: 'work' },
  { id: 'inbox', band: 'work' },
  { id: 'chat', band: 'work' },
  { id: 'mail', band: 'people' },
  { id: 'team', band: 'people' },
  { id: 'calendar', band: 'people' },
  { id: 'workspacePage', band: 'place' },
  { id: 'connections', band: 'place' },
] as const satisfies ReadonlyArray<{ readonly id: RailPlaceId; readonly band: RailBand }>;

export const CHORD_PLACE_ORDER = [
  'home',
  'board',
  'inbox',
  'chat',
  'calendar',
  'workspacePage',
  'connections',
  'settings',
  'mail',
  'team',
] as const satisfies ReadonlyArray<RailPlaceId>;

export const HELP_PLACE = {
  id: 'help',
  label: NAMES.help,
  group: 'setup',
  meaning: 'Where to learn the app, see what changed and report a problem.',
} as const satisfies PlaceFields & { readonly id: 'help'; readonly label: string };

export const DESTINATIONS: ReadonlyArray<Destination> = [
  {
    id: 'home',
    label: NAMES.home,
    icon: CONCEPT_ICONS.home,
    menuId: 'menu.home',
    home: 'column',
    scope: 'workspace',
    aliases: ['Go to Home', 'Dashboard'],
    group: 'daily',
    meaning: 'What waits for you today, what runs, what is left.',
  },
  {
    id: 'board',
    label: NAMES.board,
    icon: CONCEPT_ICONS.board,
    menuId: 'place.2',
    home: 'column',
    scope: 'workspace',
    aliases: ['Sessions', 'Back to board'],
    group: 'daily',
    meaning: 'Every session of this workspace, by stage.',
  },
  {
    id: 'inbox',
    label: NAMES.tasks,
    icon: CONCEPT_ICONS.inbox,
    menuId: 'menu.tasks',
    home: 'column',
    scope: 'workspace',
    aliases: formerNamesOf(NAMES.tasks),
    group: 'daily',
    meaning: 'What your tools send you: issues, pull requests and errors.',
  },
  {
    id: 'chat',
    label: NAMES.chat,
    icon: CONCEPT_ICONS.chat,
    menuId: 'menu.chat',
    home: 'column',
    scope: 'workspace',
    aliases: [],
    group: 'daily',
    meaning: 'Ask about the workspace without starting a session.',
  },
  {
    id: 'mail',
    label: NAMES.mail,
    icon: CONCEPT_ICONS.mail,
    menuId: 'menu.mail',
    home: 'column',
    scope: 'workspace',
    aliases: ['Email', 'Posta'],
    group: 'daily',
    meaning: 'The mail that needs you, apart from the rest.',
  },
  {
    id: 'team',
    label: NAMES.team,
    icon: CONCEPT_ICONS.team,
    menuId: 'menu.team',
    home: 'column',
    scope: 'workspace',
    aliases: ['Slack', 'Channels', 'Threads'],
    group: 'daily',
    meaning: 'The Slack threads that wait for you, and your channels.',
  },
  {
    id: 'calendar',
    label: NAMES.calendar,
    icon: CONCEPT_ICONS.calendar,
    menuId: 'menu.calendar',
    home: 'column',
    scope: 'workspace',
    aliases: ['Meetings'],
    group: 'daily',
    meaning: 'Your time: meetings and reminders.',
  },
  {
    id: 'workspacePage',
    label: NAMES.workspacePage,
    icon: CONCEPT_ICONS.workspace,
    menuId: 'menu.workspace',
    home: 'column',
    scope: 'workspace',
    aliases: ['Go to Workspace', 'Workspace settings', NAMES.projects],
    group: 'daily',
    meaning: 'This workspace: projects, workflows, rules and models.',
  },
  {
    id: 'voice',
    label: NAMES.assistant,
    icon: CONCEPT_ICONS.voice,
    home: 'palette',
    scope: 'workspace',
    aliases: [...(isOffered({ thing: 'talking' }) ? ['Voice', 'voce'] : []), 'Goodboy'],
    group: 'daily',
    meaning: `${isOffered({ thing: 'talking' }) ? 'Say or type' : 'Type'} what you want done, then confirm or undo.`,
  },
  {
    id: 'notes',
    label: NAMES.notes,
    paletteLabel: 'Notes and reminders',
    icon: CONCEPT_ICONS.notes,
    home: 'topBar',
    scope: 'workspace',
    aliases: ['Todos', 'Reminders', 'Your list', 'Promemoria', 'Note', 'Appunti'],
    shortcutId: 'capture.open',
  },
  {
    id: 'connections',
    label: NAMES.accounts,
    icon: CONCEPT_ICONS.connections,
    menuId: 'menu.connections',
    home: 'column',
    scope: 'workspace',
    aliases: [
      NAMES.providers,
      NAMES.integrations,
      'Connect',
      ...formerNamesOf(NAMES.accounts),
      ...ACCOUNT_WORDS,
    ],
    group: 'setup',
    meaning: 'Agents, calendar and tools you connected.',
  },
  {
    id: 'workflows',
    label: NAMES.workflows,
    icon: CONCEPT_ICONS.workflows,
    menuId: 'menu.workflows',
    home: 'workspace',
    scope: 'workspace',
    aliases: [],
    group: 'reference',
    meaning: 'How agents work: recipes, and what every run starts with.',
  },
  {
    id: 'impact',
    label: NAMES.impact,
    icon: CONCEPT_ICONS.impact,
    menuId: 'menu.impact',
    home: 'workspace',
    scope: 'workspace',
    aliases: [],
    group: 'reference',
    meaning: 'What got done, and what it cost.',
  },
  {
    id: 'monitoring',
    label: NAMES.monitoring,
    icon: CONCEPT_ICONS.monitoring,
    home: 'palette',
    scope: 'workspace',
    aliases: formerNamesOf(NAMES.monitoring),
    group: 'reference',
    meaning: 'What your sessions run: processes, ports, CPU, memory and disk.',
    needs: 'monitoring',
  },
  {
    id: 'notifications',
    label: NAMES.notifications,
    icon: CONCEPT_ICONS.notifications,
    menuId: 'menu.notifications',
    home: 'topBar',
    scope: 'workspace',
    aliases: [],
  },
  {
    id: 'terminal',
    label: NAMES.terminal,
    icon: CONCEPT_ICONS.terminal,
    menuId: 'terminal.studio',
    home: 'rail',
    scope: 'workspace',
    aliases: ['Go to Terminal', 'Terminals', 'Show or hide Terminal'],
    shortcutId: 'terminal.studio',
    meaning: 'A shell on this branch or workspace.',
  },
  {
    id: 'browser',
    label: NAMES.browser,
    icon: CONCEPT_ICONS.browser,
    menuId: 'menu.browser',
    home: 'rail',
    scope: 'workspace',
    aliases: ['Go to Browser'],
    meaning: 'A page you keep open next to your work.',
    needs: 'browserPane',
  },
  {
    id: 'settings',
    label: NAMES.settings,
    icon: CONCEPT_ICONS.settings,
    menuId: 'settings.open',
    home: 'foot',
    scope: 'app',
    aliases: ['Open settings'],
    shortcutId: 'settings.open',
    group: 'setup',
    meaning: `How Goodboy behaves on this ${computerWord()} and in this workspace.`,
  },
  {
    id: 'guide',
    label: NAMES.guide,
    icon: CONCEPT_ICONS.guide,
    menuId: 'menu.guide',
    home: 'foot',
    scope: 'app',
    aliases: [],
    group: 'setup',
    meaning: 'How each place works, and how to use it.',
  },
  {
    id: 'whatsNew',
    label: NAMES.whatsNew,
    icon: CONCEPT_ICONS.changelog,
    menuId: 'menu.whatsNew',
    home: 'foot',
    scope: 'app',
    aliases: formerNamesOf(NAMES.whatsNew),
    group: 'setup',
    meaning: 'What changed in each release.',
  },
];
