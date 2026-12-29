import { WorkspaceIdentityRow } from '../../../features/workspace/components/WorkspaceIdentityRow';
import { RepoPullBadge } from '../../../features/workspace/components/RepoPullBadge';
import { useAppStore } from '../../../store';
import { useSidebarHidden } from '../../hooks/useSidebarHidden';

export const CompactWorkspace = () => {
  const { isHidden } = useSidebarHidden();
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  if (!isHidden) {
    return null;
  }
  return (
    <>
      <WorkspaceIdentityRow isCurrent={false} place="bar" />
      {workspaceId === null ? null : (
        <RepoPullBadge key={workspaceId} workspaceId={workspaceId} place="bar" />
      )}
    </>
  );
};
