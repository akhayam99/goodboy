import type { PageTabOption } from '@goodboy/ui';

export const WORKSPACE_TABS = [
  { value: 'projects', label: 'Projects' },
  { value: 'rules', label: 'Rules' },
  { value: 'models', label: 'Models' },
] as const satisfies ReadonlyArray<PageTabOption>;

export type WorkspaceTab = (typeof WORKSPACE_TABS)[number]['value'];

export const DEFAULT_WORKSPACE_TAB: WorkspaceTab = 'projects';

type TabParams = {
  readonly tab: string | null | undefined;
};

export const workspaceTabOf = ({ tab }: TabParams): WorkspaceTab =>
  WORKSPACE_TABS.find((entry) => entry.value === tab)?.value ?? DEFAULT_WORKSPACE_TAB;
