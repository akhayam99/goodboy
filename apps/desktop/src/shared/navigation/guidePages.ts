import { NAMES } from '../utils/names';

export type GuidePageEntry = {
  readonly chapterId: string;
  readonly name: string;
};

export const GUIDE_PAGES = {
  home: { chapterId: 'home', name: NAMES.home },
  board: { chapterId: 'board', name: NAMES.board },
  inbox: { chapterId: 'tasks', name: NAMES.tasks },
  workflows: { chapterId: 'workflows', name: NAMES.workflows },
  chat: { chapterId: 'chat', name: NAMES.chat },
  calendar: { chapterId: 'calendar', name: NAMES.calendar },
  yourList: { chapterId: 'calendar', name: NAMES.yourList },
  meetings: { chapterId: 'calendar', name: NAMES.meetings },
  connections: { chapterId: 'providers', name: NAMES.accounts },
  impact: { chapterId: 'impact', name: NAMES.impact },
  scripts: { chapterId: 'shell', name: NAMES.scripts },
  ask: { chapterId: 'chat', name: NAMES.askAgent },
  monitoring: { chapterId: 'monitoring', name: NAMES.monitoring },
  notifications: { chapterId: 'settings', name: NAMES.notifications },
  terminal: { chapterId: 'shell', name: NAMES.terminal },
  browser: { chapterId: 'shell', name: NAMES.browser },
  settings: { chapterId: 'settings', name: NAMES.settings },
  settingsLook: { chapterId: 'settings', name: NAMES.lookAndAlerts },
  settingsEditor: { chapterId: 'settings', name: NAMES.editorTerminalGit },
  settingsAbout: { chapterId: 'settings', name: 'About you' },
  settingsBranches: { chapterId: 'settings', name: 'Branches' },
  settingsReplies: { chapterId: 'settings', name: 'Replies' },
  settingsIphone: { chapterId: 'settings', name: NAMES.iphone },
  settingsKeyboard: { chapterId: 'keyboard', name: NAMES.keyboardShortcuts },
  settingsStorage: { chapterId: 'storage', name: NAMES.storageAndSearch },
  settingsBackup: { chapterId: 'settings', name: NAMES.backupAndReset },
  settingsModels: { chapterId: 'models', name: NAMES.models },
  settingsRuns: { chapterId: 'settings', name: NAMES.everyRun },
  settingsPermissions: { chapterId: 'agents', name: 'Permissions' },
  settingsProjects: { chapterId: 'folders', name: NAMES.projects },
} as const satisfies Record<string, GuidePageEntry>;

export type GuidePageId = keyof typeof GUIDE_PAGES;
