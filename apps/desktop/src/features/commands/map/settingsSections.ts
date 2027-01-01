import { NAMES } from '../../../shared/utils/names';
import { APP_SECTIONS } from '../../settings/pages/appSections';
import { PLAN_PAGES, planPageLabel } from '../../settings/workspaceSettings/planPages';
import { isOffered } from '../../../shared/platform/isOffered';

export type SettingsSectionChoice = {
  readonly choice: string;
  readonly scope: 'app' | 'workspace';
  readonly section: string;
  readonly label: string;
};

const APP_CHOICE_OF: Readonly<Record<string, string>> = {
  general: 'appearance',
  ...(!isOffered({ thing: 'talking' }) && { voice: 'meetings' }),
};

export const SETTINGS_SECTIONS: ReadonlyArray<SettingsSectionChoice> = [
  ...PLAN_PAGES.filter((id) => id !== 'profile').map((id) => ({
    choice: id,
    scope: 'workspace' as const,
    section: id,
    label: planPageLabel({ page: id }),
  })),
  {
    choice: 'workflows',
    scope: 'workspace' as const,
    section: 'workflows',
    label: NAMES.workflows,
  },
  { choice: 'limits', scope: 'workspace' as const, section: 'limits', label: NAMES.spendCaps },
  { choice: 'models', scope: 'workspace' as const, section: 'models', label: NAMES.models },
  ...APP_SECTIONS.map(({ id, label }) => ({
    choice: APP_CHOICE_OF[id] ?? id,
    scope: 'app' as const,
    section: id,
    label,
  })),
];
