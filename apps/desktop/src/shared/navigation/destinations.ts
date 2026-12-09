import type { IconGlyph } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../components/conceptIcons';
import type { ShortcutId } from '../keyboard/registry';
import { NAMES, formerNamesOf } from '../utils/names';

export type FootDestinationId = 'settings' | 'guide' | 'whatsNew';

export type DestinationId =
  | 'home'
  | 'board'
  | 'inbox'
  | 'workflows'
  | 'chat'
  | 'calendar'
  | 'yourList'
  | 'connections'
  | 'impact'
  | 'terminal'
  | 'browser'
  | 'monitoring'
  | 'notifications'
  | FootDestinationId;

export type RailDestinationId = 'terminal' | 'browser';

export type StudioDestinationId = Exclude<DestinationId, 'home' | 'board'>;

export type PageDestinationId = Exclude<StudioDestinationId, RailDestinationId>;

export type DestinationHome = 'column' | 'rail' | 'palette' | 'topBar' | 'foot';

export type DestinationScope = 'app' | 'workspace' | 'session';

export type DestinationGroup = 'daily' | 'reference' | 'setup';

type PlaceFields = {
  readonly group: DestinationGroup;
  readonly meaning: string;
};

type DestinationBase = {
  readonly id: DestinationId;
  readonly label: string;
  readonly icon: IconGlyph;
  readonly menuId?: string;
  readonly scope: DestinationScope;
  readonly aliases: ReadonlyArray<string>;
  readonly shortcutId?: ShortcutId;
};

export type PlacedDestination = DestinationBase &
  PlaceFields & { readonly home: 'column' | 'foot' };

type LooseDestination = DestinationBase &
  Partial<PlaceFields> & { readonly home: Exclude<DestinationHome, 'column' | 'foot'> };

export type Destination = PlacedDestination | LooseDestination;

export type RailPlaceId = DestinationId | 'help';

export const RAIL_ORDER = [
  'home',
  'board',
  'inbox',
  'chat',
  'calendar',
  'workflows',
  'impact',
  'connections',
  'settings',
  'help',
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
    menuId: 'session.board',
    home: 'column',
    scope: 'workspace',
    aliases: ['Sessions', 'Back to board'],
    shortcutId: 'session.board',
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
    meaning: 'What your tools send you: issues, pull requests, errors, threads.',
  },
  {
    id: 'workflows',
    label: NAMES.workflows,
    icon: CONCEPT_ICONS.workflows,
    menuId: 'menu.workflows',
    home: 'column',
    scope: 'workspace',
    aliases: [],
    group: 'reference',
    meaning: 'How agents work: recipes, and what every run starts with.',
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
    id: 'calendar',
    label: NAMES.calendar,
    icon: CONCEPT_ICONS.calendar,
    menuId: 'menu.calendar',
    home: 'column',
    scope: 'workspace',
    aliases: ['Meetings'],
    group: 'daily',
    meaning: 'Your time: meetings, notes and your own list.',
  },
  {
    id: 'yourList',
    label: NAMES.yourList,
    icon: CONCEPT_ICONS.yourList,
    home: 'topBar',
    scope: 'workspace',
    aliases: ['Todos', 'Notes', 'Reminders'],
  },
  {
    id: 'connections',
    label: NAMES.accounts,
    icon: CONCEPT_ICONS.connections,
    menuId: 'menu.connections',
    home: 'column',
    scope: 'workspace',
    aliases: [NAMES.providers, NAMES.integrations, 'Connect', ...formerNamesOf(NAMES.accounts)],
    group: 'setup',
    meaning: 'Agents, calendar and tools you connected.',
  },
  {
    id: 'impact',
    label: NAMES.impact,
    icon: CONCEPT_ICONS.impact,
    menuId: 'menu.impact',
    home: 'column',
    scope: 'workspace',
    aliases: [],
    group: 'reference',
    meaning: 'What got done, and what it cost.',
  },
  {
    id: 'monitoring',
    label: NAMES.ports,
    icon: CONCEPT_ICONS.monitoring,
    home: 'palette',
    scope: 'workspace',
    aliases: ['Go to Ports', ...formerNamesOf(NAMES.ports), 'Go to Monitoring'],
    group: 'reference',
    meaning: 'Ports your sessions are listening on.',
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
    meaning: 'How Goodboy behaves on this Mac and in this workspace.',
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

const RAIL_PLACES: ReadonlyArray<RailPlaceId> = RAIL_ORDER;

type PositionParams = {
  readonly id: DestinationId;
};

const railPositionOf = ({ id }: PositionParams): number => {
  const position = RAIL_PLACES.indexOf(id);
  return position === -1 ? RAIL_PLACES.length : position;
};

export const DESTINATIONS_IN_RAIL_ORDER: ReadonlyArray<Destination> = [...DESTINATIONS].sort(
  (a, b) => railPositionOf({ id: a.id }) - railPositionOf({ id: b.id }),
);
