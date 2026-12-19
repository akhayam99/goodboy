import type { GuidePageId } from '../../../shared/navigation/guidePages';
import type { AppSection } from './appSections';
import type { PlanPage } from './workspacePages';

export const APP_SECTION_GUIDE_PLACES = {
  general: 'settingsLook',
  devtools: 'settingsEditor',
  shortcuts: 'settingsKeyboard',
  storage: 'settingsStorage',
  backup: 'settingsBackup',
  voice: 'settings',
  iphone: 'settingsIphone',
} as const satisfies Record<AppSection, GuidePageId>;

export const WORKSPACE_PAGE_GUIDE_PLACES = {
  projects: 'settingsProjects',
  profile: 'settingsAbout',
  general: 'settingsRuns',
  permissions: 'settingsPermissions',
  branches: 'settingsBranches',
  'review-replies': 'settingsReplies',
} as const satisfies Record<PlanPage, GuidePageId>;
