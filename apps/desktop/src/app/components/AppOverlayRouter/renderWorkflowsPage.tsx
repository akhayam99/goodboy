import { Suspense, type ReactNode } from 'react';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import type { WorkflowsPageParams } from '../../../features/settings/workflowsPage';

const WorkflowsPanel = lazyNamed({
  load: () => import('../../../features/workflows/components/WorkflowsPanel'),
  pick: ({ WorkflowsPanel }) => WorkflowsPanel,
});

export const renderWorkflowsPage = ({ workspaceId }: WorkflowsPageParams): ReactNode => (
  <Suspense fallback={null}>
    <WorkflowsPanel key={workspaceId} workspaceId={workspaceId} />
  </Suspense>
);
