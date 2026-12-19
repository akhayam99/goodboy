import type { SettingsFocus } from '../../../../features/settings/settingsFocus';
import { WORKFLOWS_PAGE_SECTION } from '../../../../features/settings/workflowsPage';

export const RULES_LINK_TARGET = {
  scope: 'workspace',
  section: WORKFLOWS_PAGE_SECTION,
} as const satisfies SettingsFocus;
