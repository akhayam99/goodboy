import { useAppStore } from '../../../../store';
import type { WorkspaceTabProps } from '../tabProps';
import { OverviewCards } from './OverviewCards';

export const OverviewTab = ({ workspaceId }: WorkspaceTabProps) => {
  const workspace = useAppStore(
    (state) => state.workspaces.find((candidate) => candidate.id === workspaceId) ?? null,
  );
  if (workspace === null) {
    return null;
  }
  return <OverviewCards workspace={workspace} />;
};
