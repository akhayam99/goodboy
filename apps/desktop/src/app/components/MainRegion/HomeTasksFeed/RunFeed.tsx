import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useInboxRecords } from '../../../../features/inbox/useInboxRecords';
import { primaryProjectRoot } from '../../../../features/workspace/primaryProjectRoot';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const RunFeed = ({ workspaceId }: Props) => {
  const rootPath = useAppStore((state) =>
    primaryProjectRoot({ projects: state.projects, workspaceId }),
  );
  useInboxRecords({ workspaceId, rootPath: rootPath ?? '' });
  return null;
};
