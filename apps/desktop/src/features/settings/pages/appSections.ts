import type { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import type { SystemThing } from '../../../shared/platform/offers';
import { formerNamesOf, NAMES } from '../../../shared/utils/names';
import { isOffered } from '../../../shared/platform/isOffered';
import { offeredOnly } from '../../../shared/platform/offeredOnly';

export type AppSection =
  | 'about-you'
  | 'general'
  | 'alerts'
  | 'voice'
  | 'devtools'
  | 'shortcuts'
  | 'storage'
  | 'backup'
  | 'iphone';

type AppSectionEntry = {
  readonly id: AppSection;
  readonly label: string;
  readonly concept: keyof typeof CONCEPT_ICONS;
  readonly searchAliases: ReadonlyArray<string>;
  readonly needs?: SystemThing;
};

const EVERY_SECTION: ReadonlyArray<AppSectionEntry> = [
  {
    id: 'about-you',
    label: NAMES.aboutYou,
    concept: 'profile',
    searchAliases: formerNamesOf(NAMES.aboutYou),
  },
  {
    id: 'general',
    label: NAMES.look,
    concept: 'appearance',
    searchAliases: ['General', ...formerNamesOf(NAMES.look)],
  },
  {
    id: 'alerts',
    label: NAMES.alerts,
    concept: 'notifications',
    searchAliases: formerNamesOf(NAMES.alerts),
  },
  {
    id: 'devtools',
    label: NAMES.editorTerminalGit,
    concept: 'terminal',
    searchAliases: ['Advanced', 'Git'],
  },
  {
    id: 'voice',
    label: isOffered({ thing: 'talking' }) ? `${NAMES.assistant} and meetings` : 'Meetings',
    concept: isOffered({ thing: 'talking' }) ? 'voice' : 'meetings',
    searchAliases: [
      ...(isOffered({ thing: 'talking' })
        ? ['Voice and meetings', 'Voice', 'Speech', 'Microphone']
        : []),
      'Meetings',
      'Transcripts',
      ...(isOffered({ thing: 'talking' }) ? [NAMES.assistant] : []),
    ],
  },
  { id: 'shortcuts', label: NAMES.keyboardShortcuts, concept: 'shortcuts', searchAliases: [] },
  {
    id: 'storage',
    label: NAMES.storageAndSearch,
    concept: 'storage',
    searchAliases: ['Search index', ...formerNamesOf(NAMES.storageAndSearch)],
  },
  {
    id: 'backup',
    label: NAMES.backupAndReset,
    concept: 'backup',
    searchAliases: ['Updates', ...formerNamesOf(NAMES.backupAndReset)],
  },
  { id: 'iphone', label: NAMES.iphone, concept: 'iphone', searchAliases: [], needs: 'phone' },
];

export const APP_SECTIONS = offeredOnly({ entries: EVERY_SECTION });

const DEFAULT_APP_SECTION: AppSection = 'general';

export const UPDATES_SECTION_ID = 'updates';

export const IPHONE_SECTION_ID: AppSection = 'iphone';

const APP_SECTION_ALIASES: ReadonlyMap<string, AppSection> = new Map<string, AppSection>([
  [UPDATES_SECTION_ID, 'backup'],
  ['advanced', 'devtools'],
  ['profile', 'about-you'],
]);

const isAppSection = (value: string | undefined): value is AppSection =>
  APP_SECTIONS.some((section) => section.id === value);

export const appSectionOf = ({ section }: { readonly section?: string }): AppSection => {
  if (isAppSection(section)) {
    return section;
  }
  return (
    (section === undefined ? undefined : APP_SECTION_ALIASES.get(section)) ?? DEFAULT_APP_SECTION
  );
};
