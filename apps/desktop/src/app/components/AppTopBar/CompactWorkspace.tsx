import { WorkspaceIdentityRow } from '../../../features/workspace/components/WorkspaceIdentityRow';
import { useSidebarHidden } from '../../hooks/useSidebarHidden';

export const CompactWorkspace = () => {
  const { isHidden } = useSidebarHidden();
  return isHidden ? <WorkspaceIdentityRow isCurrent={false} place="bar" /> : null;
};
