import type { PageTabOption } from '@goodboy/ui';
import { NAMES } from '../../shared/utils/names';

export const WORKSPACE_TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'projects', label: 'Projects' },
  { value: 'workflows', label: NAMES.workflows },
  { value: 'rules', label: NAMES.rules },
  { value: 'models', label: 'Models' },
] as const satisfies ReadonlyArray<PageTabOption>;

export type WorkspaceTab = (typeof WORKSPACE_TABS)[number]['value'];

export const DEFAULT_WORKSPACE_TAB: WorkspaceTab = 'overview';

type TabParams = {
  readonly tab: string | null | undefined;
};

export const workspaceTabOf = ({ tab }: TabParams): WorkspaceTab =>
  WORKSPACE_TABS.find((entry) => entry.value === tab)?.value ?? DEFAULT_WORKSPACE_TAB;
