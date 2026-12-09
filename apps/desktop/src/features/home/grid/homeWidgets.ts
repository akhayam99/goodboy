import { NAMES } from '../../../shared/utils/names';

export type HomeWidgetId =
  | 'sessionsToFinish'
  | 'needsYou'
  | 'runningNow'
  | 'providerLimits'
  | 'spend'
  | 'tasksInbox'
  | 'mergedThisWeek'
  | 'longRunning'
  | 'nextUp'
  | 'transcriptsToFinish'
  | 'spaceUsed'
  | 'branchesToClean';

export type WidgetSize = 'S' | 'M' | 'L';

export type WidgetSpan = {
  readonly cols: number;
  readonly rows: number;
};

export type HomeWidgetSpec = {
  readonly id: HomeWidgetId;
  readonly title: string;
  readonly spans: Readonly<Partial<Record<WidgetSize, WidgetSpan>>>;
  readonly defaultSize: WidgetSize;
};

export const HOME_WIDGETS: Readonly<Record<HomeWidgetId, HomeWidgetSpec>> = {
  sessionsToFinish: {
    id: 'sessionsToFinish',
    title: 'To finish',
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 2 },
      L: { cols: 4, rows: 2 },
    },
    defaultSize: 'L',
  },
  needsYou: {
    id: 'needsYou',
    title: 'Needs you',
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 3 },
      L: { cols: 4, rows: 3 },
    },
    defaultSize: 'M',
  },
  runningNow: {
    id: 'runningNow',
    title: 'Running now',
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 3 },
      L: { cols: 4, rows: 3 },
    },
    defaultSize: 'M',
  },
  spend: {
    id: 'spend',
    title: NAMES.spend,
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 4 },
      L: { cols: 4, rows: 4 },
    },
    defaultSize: 'M',
  },
  tasksInbox: {
    id: 'tasksInbox',
    title: 'New tasks',
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 3 },
    },
    defaultSize: 'M',
  },
  mergedThisWeek: {
    id: 'mergedThisWeek',
    title: 'Merged',
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 3 },
      L: { cols: 4, rows: 3 },
    },
    defaultSize: 'M',
  },
  longRunning: {
    id: 'longRunning',
    title: 'Long running',
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 2 },
    },
    defaultSize: 'M',
  },
  nextUp: {
    id: 'nextUp',
    title: 'Next meetings',
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 3 },
      L: { cols: 4, rows: 3 },
    },
    defaultSize: 'M',
  },
  transcriptsToFinish: {
    id: 'transcriptsToFinish',
    title: 'Transcripts to finish',
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 3 },
      L: { cols: 4, rows: 3 },
    },
    defaultSize: 'M',
  },
  spaceUsed: {
    id: 'spaceUsed',
    title: 'Space used',
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 2 },
      L: { cols: 4, rows: 2 },
    },
    defaultSize: 'M',
  },
  branchesToClean: {
    id: 'branchesToClean',
    title: 'Branches you can clean',
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 2 },
      L: { cols: 4, rows: 3 },
    },
    defaultSize: 'M',
  },
  providerLimits: {
    id: 'providerLimits',
    title: NAMES.usage,
    spans: {
      S: { cols: 1, rows: 2 },
      M: { cols: 2, rows: 4 },
      L: { cols: 4, rows: 3 },
    },
    defaultSize: 'M',
  },
};

export const DEFAULT_HOME_LAYOUT: ReadonlyArray<HomeWidgetId> = [
  'needsYou',
  'nextUp',
  'tasksInbox',
  'transcriptsToFinish',
  'spaceUsed',
  'branchesToClean',
];

export const ALL_HOME_WIDGETS: ReadonlyArray<HomeWidgetId> = [
  ...DEFAULT_HOME_LAYOUT,
  'sessionsToFinish',
  'runningNow',
  'providerLimits',
  'spend',
  'mergedThisWeek',
  'longRunning',
];
