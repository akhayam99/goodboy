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
  mail: { chapterId: 'mail', name: NAMES.mail },
  team: { chapterId: 'team', name: NAMES.team },
  calendar: { chapterId: 'calendar', name: NAMES.calendar },
  meetings: { chapterId: 'calendar', name: NAMES.meetings },
  connections: { chapterId: 'providers', name: NAMES.accounts },
  impact: { chapterId: 'impact', name: NAMES.impact },
  notifications: { chapterId: 'settings', name: NAMES.notifications },
  settings: { chapterId: 'settings', name: NAMES.settings },
  settingsLook: { chapterId: 'settings', name: NAMES.lookAndAlerts },
  settingsEditor: { chapterId: 'settings', name: NAMES.editorTerminalGit },
  settingsAbout: { chapterId: 'settings', name: 'About you' },
  settingsBranches: { chapterId: 'settings', name: 'Branches' },
  settingsReplies: { chapterId: 'settings', name: 'Replies' },
  settingsIphone: { chapterId: 'settings', name: NAMES.iphone },
  settingsKeyboard: { chapterId: 'keyboard', name: NAMES.keyboardShortcuts },
  settingsStorage: { chapterId: 'settings', name: NAMES.storageAndSearch },
  settingsBackup: { chapterId: 'settings', name: NAMES.backupAndReset },
  settingsModels: { chapterId: 'workspace-page', name: NAMES.models },
  settingsRuns: { chapterId: 'answer', name: NAMES.everyRun },
  settingsInstructions: { chapterId: 'workspace-page', name: 'Instructions' },
  settingsLimits: { chapterId: 'answer', name: NAMES.spendCaps },
  settingsProjects: { chapterId: 'folders', name: NAMES.projects },
} as const satisfies Record<string, GuidePageEntry>;

export type GuidePageId = keyof typeof GUIDE_PAGES;
