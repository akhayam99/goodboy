import { NAMES } from '../../shared/utils/names';
import { RULES_SECTIONS } from './rulesSection';

type WorkspaceSettingsPage = {
  readonly section: string;
  readonly label: string;
};

export const WORKSPACE_SETTINGS_PAGES: ReadonlyArray<WorkspaceSettingsPage> = [
  { section: 'models', label: NAMES.models },
  ...RULES_SECTIONS.map(({ id, label }): WorkspaceSettingsPage => ({ section: id, label })),
];
