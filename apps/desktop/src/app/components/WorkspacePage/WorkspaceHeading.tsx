import type { Workspace } from '@goodboy/types';
import { WorkspaceTile } from '../../../features/workspace/components/WorkspaceSwitcher/WorkspaceTile';

type Props = {
  readonly workspace: Workspace;
};

export const WorkspaceHeading = ({ workspace }: Props) => (
  <span className="flex min-w-0 items-center gap-tight">
    <WorkspaceTile workspace={workspace} className="size-6" />
    <span className="min-w-0 truncate">{workspace.name}</span>
  </span>
);
