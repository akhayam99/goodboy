import { Suspense, useCallback } from 'react';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import { PageGuideButton } from '../../../features/help/PageGuideButton';
import type { WorkspaceTab } from '../../../features/workspace/workspaceTab';
import { useAppStore } from '../../../store';
import { WorkspaceHeading } from './WorkspaceHeading';
import { WorkspaceTabs } from './WorkspaceTabs';
import type { WorkspaceTabProps } from './tabProps';

const WorkflowsPanel = lazyNamed({
  load: () => import('../../../features/workflows/components/WorkflowsPanel'),
  pick: ({ WorkflowsPanel }) => WorkflowsPanel,
});

export const WorkflowsTab = ({ workspaceId }: WorkspaceTabProps) => {
  const workspace = useAppStore((state) =>
    state.workspaces.find((candidate) => candidate.id === workspaceId),
  );
  const amendStudio = useAppStore((state) => state.amendStudio);
  const selectTab = useCallback(
    (next: WorkspaceTab) =>
      amendStudio({ studio: { kind: 'workspace', tab: next, section: null } }),
    [amendStudio],
  );
  const openWorkspace = useCallback(
    () => amendStudio({ studio: { kind: 'workspace', tab: null, section: null } }),
    [amendStudio],
  );
  if (workspace === undefined) {
    return null;
  }
  return (
    <Suspense fallback={null}>
      <WorkflowsPanel
        key={workspaceId}
        workspaceId={workspaceId}
        frame={{
          title: <WorkspaceHeading workspace={workspace} />,
          tabs: <WorkspaceTabs value="workflows" onChange={selectTab} />,
          guide: <PageGuideButton />,
          workspaceName: workspace.name,
          onOpenWorkspace: openWorkspace,
        }}
      />
    </Suspense>
  );
};
