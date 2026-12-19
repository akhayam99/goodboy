import type { ComponentType } from 'react';
import type { WorkspaceTab } from '../../../features/workspace/workspaceTab';
import { ModelsTab } from './ModelsTab';
import { OverviewTab } from './OverviewTab';
import { ProjectsTab } from './ProjectsTab';
import type { WorkspaceTabProps } from './tabProps';

export const WORKSPACE_TAB_BODIES = {
  overview: OverviewTab,
  projects: ProjectsTab,
  models: ModelsTab,
} as const satisfies Record<WorkspaceTab, ComponentType<WorkspaceTabProps>>;
