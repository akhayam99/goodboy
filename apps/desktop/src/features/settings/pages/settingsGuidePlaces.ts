import type { GuidePageId } from '../../../shared/navigation/guidePages';
import type { AppSection } from './appSections';
import type { RulesSection } from '../../workspace/rulesSection';

export const APP_SECTION_GUIDE_PLACES = {
  general: 'settingsLook',
  devtools: 'settingsEditor',
  shortcuts: 'settingsKeyboard',
  storage: 'settingsStorage',
  backup: 'settingsBackup',
  voice: 'settings',
  iphone: 'settingsIphone',
} as const satisfies Record<AppSection, GuidePageId>;

export const RULES_SECTION_GUIDE_PLACES = {
  'about-you': 'settingsAbout',
  instructions: 'settingsRuns',
  initiative: 'settingsRuns',
  permissions: 'settingsPermissions',
  branches: 'settingsBranches',
  'review-replies': 'settingsReplies',
} as const satisfies Record<RulesSection, GuidePageId>;
