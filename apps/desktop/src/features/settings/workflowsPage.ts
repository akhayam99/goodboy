import type { ReactNode } from 'react';
import type { WorkspaceId } from '@goodboy/types';

export const WORKFLOWS_PAGE_SECTION = 'workflows';

export const LEAD_AND_WORKFLOWS = 'Lead and workflows';

export type WorkflowsPageParams = {
  readonly workspaceId: WorkspaceId;
};

export type WorkflowsPageRenderer = (params: WorkflowsPageParams) => ReactNode;
