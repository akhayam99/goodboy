import type { FramePage, Tone } from '@goodboy/ui';
import type { IconGlyph } from '@goodboy/ui/icons';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../shared/components/conceptIcons';
import type { PlaceShape } from '../../../shared/components/PlaceSkeleton/placeSkeletonBodies';
import { WORKSPACE_PAGE_NAME } from '../../../shared/navigation/workspacePageName';
import { NAMES } from '../../../shared/utils/names';
import type { StudioKind } from '../../../store';

export type StudioSkeletonShape = Exclude<PlaceShape, 'drawer' | 'panel'>;

export type StudioSkeletonSpec = {
  readonly shape: StudioSkeletonShape;
  readonly hasRail: boolean;
};

type StudioCloseHome = 'none' | 'back';

type StudioMeta = {
  readonly icon: IconGlyph;
  readonly tone?: Tone;
  readonly title: string;
  readonly close: StudioCloseHome;
  readonly tier: 'column' | 'full';
  readonly page: FramePage | null;
  readonly skeleton: StudioSkeletonSpec;
  readonly railWidth?: 'narrow' | 'standard';
  readonly canHostDrawer?: boolean;
};

export const STUDIO_META = {
  settings: {
    icon: CONCEPT_ICONS.settings,
    tone: CONCEPT_TONE.settings,
    title: NAMES.settings,
    close: 'back',
    tier: 'column',
    page: 'settings',
    skeleton: { shape: 'rows', hasRail: true },
    railWidth: 'narrow',
  },
  guide: {
    icon: CONCEPT_ICONS.guide,
    tone: CONCEPT_TONE.guide,
    title: NAMES.help,
    close: 'back',
    tier: 'column',
    page: 'guide',
    skeleton: { shape: 'prose', hasRail: true },
    railWidth: 'standard',
  },
  addWorkspace: {
    icon: CONCEPT_ICONS.workspace,
    tone: CONCEPT_TONE.workspace,
    title: NAMES.newWorkspace,
    close: 'back',
    tier: 'column',
    page: null,
    skeleton: { shape: 'rows', hasRail: false },
  },
  inbox: {
    icon: CONCEPT_ICONS.inbox,
    tone: CONCEPT_TONE.inbox,
    title: NAMES.tasks,
    close: 'none',
    tier: 'column',
    page: 'inbox',
    skeleton: { shape: 'rows', hasRail: false },
    railWidth: 'standard',
    canHostDrawer: true,
  },
  impact: {
    icon: CONCEPT_ICONS.impact,
    tone: CONCEPT_TONE.impact,
    title: NAMES.impact,
    close: 'none',
    tier: 'column',
    page: 'impact',
    skeleton: { shape: 'cards', hasRail: false },
  },
  changelog: {
    icon: CONCEPT_ICONS.changelog,
    tone: CONCEPT_TONE.changelog,
    title: NAMES.whatsNew,
    close: 'back',
    tier: 'column',
    page: 'whatsNew',
    skeleton: { shape: 'prose', hasRail: true },
  },
  notifications: {
    icon: CONCEPT_ICONS.notifications,
    tone: CONCEPT_TONE.notifications,
    title: NAMES.notifications,
    close: 'none',
    tier: 'column',
    page: 'notifications',
    skeleton: { shape: 'rows', hasRail: true },
    railWidth: 'standard',
  },
  chat: {
    icon: CONCEPT_ICONS.chat,
    tone: CONCEPT_TONE.chat,
    title: NAMES.chat,
    close: 'none',
    tier: 'column',
    page: 'chat',
    skeleton: { shape: 'room', hasRail: true },
    railWidth: 'standard',
    canHostDrawer: true,
  },
  calendar: {
    icon: CONCEPT_ICONS.calendar,
    tone: CONCEPT_TONE.calendar,
    title: NAMES.calendar,
    close: 'none',
    tier: 'full',
    page: 'calendar',
    skeleton: { shape: 'rows', hasRail: false },
    canHostDrawer: true,
  },
  workspace: {
    icon: CONCEPT_ICONS.workspace,
    tone: CONCEPT_TONE.workspace,
    title: WORKSPACE_PAGE_NAME,
    close: 'none',
    tier: 'column',
    page: 'workspace',
    skeleton: { shape: 'rows', hasRail: false },
  },
  voice: {
    icon: CONCEPT_ICONS.voice,
    tone: CONCEPT_TONE.voice,
    title: NAMES.voiceControl,
    close: 'none',
    tier: 'column',
    page: 'voice',
    skeleton: { shape: 'rows', hasRail: false },
  },
  yourList: {
    icon: CONCEPT_ICONS.yourList,
    tone: CONCEPT_TONE.yourList,
    title: NAMES.yourList,
    close: 'none',
    tier: 'column',
    page: 'yourList',
    skeleton: { shape: 'rows', hasRail: false },
  },
  calendarMeeting: {
    icon: CONCEPT_ICONS.meetings,
    tone: CONCEPT_TONE.meetings,
    title: NAMES.meetings,
    close: 'none',
    tier: 'column',
    page: 'calendarMeeting',
    skeleton: { shape: 'rows', hasRail: false },
  },
  connections: {
    icon: CONCEPT_ICONS.connections,
    tone: CONCEPT_TONE.connections,
    title: NAMES.accounts,
    close: 'none',
    tier: 'column',
    page: 'connections',
    skeleton: { shape: 'cards', hasRail: false },
  },
} as const satisfies Record<StudioKind, StudioMeta>;
