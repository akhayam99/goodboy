import { APP_SECTIONS } from '../../settings/pages/appSections';
import { WORKSPACE_PAGES } from '../../settings/pages/workspacePages';

export type SettingsSectionChoice = {
  readonly choice: string;
  readonly scope: 'app' | 'workspace';
  readonly section: string;
  readonly label: string;
};

const APP_CHOICE_OF: Readonly<Record<string, string>> = { general: 'appearance' };

export const SETTINGS_SECTIONS: ReadonlyArray<SettingsSectionChoice> = [
  ...WORKSPACE_PAGES.map(({ id, label }) => ({
    choice: id,
    scope: 'workspace' as const,
    section: id,
    label,
  })),
  ...APP_SECTIONS.map(({ id, label }) => ({
    choice: APP_CHOICE_OF[id] ?? id,
    scope: 'app' as const,
    section: id,
    label,
  })),
];
