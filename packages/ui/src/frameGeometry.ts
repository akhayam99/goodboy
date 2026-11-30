import type { PageColumnWidth } from './components/PageColumn';

export const FRAME_BAND_PX = 40;

export const FRAME_TITLE_ROW_PX = 32;

export const FRAME_TITLE_CENTRE_PX = FRAME_BAND_PX + FRAME_TITLE_ROW_PX / 2;

export const FRAME_PAGE_HEADER_INSET_PX = 8;

export const SHELL_GUTTER_PX = 12;

export const FRAME_PAGES = [
  'home',
  'board',
  'terminal',
  'browser',
  'overview',
  'activity',
  'branch',
  'branchChanges',
  'runs',
  'run',
  'orchestrated',
  'agents',
  'agent',
  'auto',
  'questions',
  'inbox',
  'workflows',
  'impact',
  'guide',
  'whatsNew',
  'notifications',
  'settings',
  'chat',
  'connections',
  'scripts',
  'artifacts',
  'explore',
  'storage',
  'monitoring',
  'calendar',
  'yourList',
  'calendarMeeting',
  'plan',
  'report',
  'wireframe',
  'release',
  'guideChapter',
] as const;

export type FramePage = (typeof FRAME_PAGES)[number];

export const FRAME_TYPES = ['column', 'reader', 'stage', 'split'] as const;

export type FrameType = (typeof FRAME_TYPES)[number];

export const PAGE_FRAME: Readonly<Record<FramePage, FrameType>> = {
  home: 'column',
  overview: 'column',
  activity: 'column',
  runs: 'column',
  run: 'column',
  orchestrated: 'column',
  agents: 'column',
  agent: 'column',
  auto: 'column',
  questions: 'column',
  workflows: 'column',
  impact: 'column',
  connections: 'column',
  scripts: 'column',
  artifacts: 'column',
  explore: 'column',
  storage: 'column',
  monitoring: 'column',
  plan: 'reader',
  report: 'reader',
  wireframe: 'reader',
  release: 'reader',
  guideChapter: 'reader',
  board: 'stage',
  calendar: 'stage',
  yourList: 'column',
  calendarMeeting: 'column',
  terminal: 'stage',
  browser: 'stage',
  chat: 'split',
  branch: 'split',
  branchChanges: 'split',
  guide: 'split',
  whatsNew: 'split',
  inbox: 'split',
  notifications: 'split',
  settings: 'split',
};

export type FrameTitleLeft = 'column' | 'stage' | 'detail';

export type FrameTier = 'column' | 'full';

const TITLE_LEFT_OF: Readonly<Record<FrameType, FrameTitleLeft>> = {
  column: 'column',
  reader: 'column',
  stage: 'stage',
  split: 'detail',
};

const TIER_OF: Readonly<Record<FrameType, FrameTier>> = {
  column: 'column',
  reader: 'column',
  stage: 'full',
  split: 'column',
};

type FrameTypeParams = {
  readonly type: FrameType;
};

export const frameTierOf = ({ type }: FrameTypeParams): FrameTier => TIER_OF[type];

export type FrameGeometry = {
  readonly type: FrameType;
  readonly bandHeight: number;
  readonly titleRowHeight: number;
  readonly titleCentreY: number;
  readonly drawerRowHeight: number;
  readonly titleLeft: FrameTitleLeft;
};

type FramePageParams = {
  readonly page: FramePage;
};

export const PAGE_MEASURE: Readonly<Record<FramePage, PageColumnWidth>> = {
  home: 'column',
  overview: 'column',
  activity: 'column',
  runs: 'column',
  run: 'column',
  orchestrated: 'column',
  agents: 'column',
  agent: 'reading',
  auto: 'column',
  questions: 'column',
  artifacts: 'column',
  branch: 'column',
  branchChanges: 'column',
  inbox: 'column',
  workflows: 'column',
  impact: 'column',
  connections: 'column',
  guide: 'column',
  whatsNew: 'column',
  notifications: 'column',
  settings: 'column',
  scripts: 'column',
  explore: 'column',
  storage: 'column',
  monitoring: 'column',
  plan: 'column',
  report: 'column',
  wireframe: 'column',
  release: 'column',
  guideChapter: 'column',
  chat: 'measure',
  board: 'full',
  calendar: 'full',
  yourList: 'column',
  calendarMeeting: 'column',
  terminal: 'full',
  browser: 'full',
};

export const frameGeometryOf = ({ page }: FramePageParams): FrameGeometry => {
  const type = PAGE_FRAME[page];
  const bandHeight = FRAME_PAGE_HEADER_INSET_PX;
  return {
    type,
    bandHeight,
    titleRowHeight: FRAME_TITLE_ROW_PX,
    titleCentreY: bandHeight + FRAME_TITLE_ROW_PX / 2,
    drawerRowHeight: FRAME_TITLE_ROW_PX,
    titleLeft: TITLE_LEFT_OF[type],
  };
};
