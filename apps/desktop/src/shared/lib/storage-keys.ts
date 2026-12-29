const PREFIX = 'goodboy:';

export const STORAGE_KEYS = {
  theme: `${PREFIX}theme`,
  contrast: `${PREFIX}contrast`,
  material: `${PREFIX}material:v1`,
  iphoneBarIcon: `${PREFIX}iphone-bar-icon:v1`,
  awayBadge: `${PREFIX}away-badge:v1`,
  awayBanner: `${PREFIX}away-banner:v1`,
  callChip: `${PREFIX}call-chip:v1`,
  callNoticeShown: `${PREFIX}call-notice-shown:v1`,
  pricingSortKey: `${PREFIX}pricing-sort-key`,
  diffLayoutMode: `${PREFIX}diff-layout-mode`,
  diffFilesByFolders: `${PREFIX}diff-files-by-folders`,
  diffWrap: `${PREFIX}diff-wrap`,
  exploreWrap: `${PREFIX}explore-wrap:v1`,
  sessionRailCollapsed: `${PREFIX}session-rail-collapsed:v1`,
  changelogCache: `${PREFIX}changelog-cache:v1`,
  paletteFrecency: `${PREFIX}palette-frecency:v1`,
  chatUnread: `${PREFIX}chat-unread:v1`,
  heldAnswers: `${PREFIX}held-answers:v1`,
  zoom: `${PREFIX}zoom`,
  windowReloadIntent: `${PREFIX}window-reload-intent`,
  rowActionsCue: `${PREFIX}row-actions-cue:v1`,
  voiceListenTold: `${PREFIX}voice-listen-told:v1`,
  noteRingTold: `${PREFIX}note-ring-told:v1`,
  isTasksMovedNoteHidden: `${PREFIX}tasks-moved-note-hidden:v1`,
  pushFixes: `${PREFIX}push-fixes:v1`,
  settledRebaseStops: `${PREFIX}settled-rebase-stops:v1`,
  browserToolsDock: `${PREFIX}browser-tools-dock:v1`,
  browserSignInNotice: `${PREFIX}browser-sign-in-notice:v1`,
  browserPasskeyOffer: `${PREFIX}browser-passkey-offer:v1`,
} as const;

export const STORAGE_PREFIXES = {
  diffReviewed: `${PREFIX}diff-reviewed:`,
  diffFolds: `${PREFIX}diff-folds:v1:`,
  sessionView: `${PREFIX}session-view:`,
  sessionFilters: `${PREFIX}session-filters:`,
  sessionGrouping: `${PREFIX}session-grouping:v1:`,
  cursorMaxMode: `${PREFIX}cursor-max-mode:`,
  inboxKindFilter: `${PREFIX}inbox-kind-filter:`,
  taskListView: `${PREFIX}task-list-view:v1:`,
  taskArrivals: `${PREFIX}task-arrivals:v1:`,
  mergeMethod: `${PREFIX}merge-method:v1:`,
  taskPickerSource: `${PREFIX}task-picker-source:v1:`,
  artifactDrafts: `${PREFIX}artifact-drafts:`,
  agentDraft: `${PREFIX}agent-draft:v1:`,
  questionDraft: `${PREFIX}question-draft:v1:`,
  homeDays: `${PREFIX}home-days:v1:`,
  sessionDraft: `${PREFIX}session-draft:v1:`,
  scriptsGroupsCollapsed: `${PREFIX}scripts-groups-collapsed:v1:`,
  scriptsPackagesCollapsed: `${PREFIX}scripts-packages-collapsed:v1:`,
  turnCursor: `${PREFIX}turn-cursor:`,
  noteDraft: `${PREFIX}note-draft:v1:`,
  noteEdit: `${PREFIX}note-edit:v1:`,
} as const;

export const wipeLocalStorage = (): void => {
  if (typeof localStorage === 'undefined') {
    return;
  }
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key?.startsWith(PREFIX)) {
      keys.push(key);
    }
  }
  for (const key of keys) localStorage.removeItem(key);
};

type PrefArea = 'local' | 'session';

type PersistedPrefParams<T> = {
  readonly key: string;
  readonly parse: (raw: string) => T | undefined;
  readonly fallback: T;
  readonly serialize?: (value: T) => string;
  readonly area?: PrefArea;
};

export type PersistedPref<T> = {
  readonly read: () => T;
  readonly write: (value: T) => void;
  readonly clear: () => void;
};

const storageFor = (area: PrefArea): Storage =>
  area === 'session' ? sessionStorage : localStorage;

export const persistedPref = <T>({
  key,
  parse,
  fallback,
  serialize = (value) => JSON.stringify(value),
  area = 'local',
}: PersistedPrefParams<T>): PersistedPref<T> => ({
  read: () => {
    try {
      const raw = storageFor(area).getItem(key);
      if (raw === null) {
        return fallback;
      }
      const parsed = parse(raw);
      return parsed === undefined ? fallback : parsed;
    } catch {
      return fallback;
    }
  },
  write: (value) => {
    try {
      storageFor(area).setItem(key, serialize(value));
    } catch {
      return;
    }
  },
  clear: () => {
    try {
      storageFor(area).removeItem(key);
    } catch {
      return;
    }
  },
});
