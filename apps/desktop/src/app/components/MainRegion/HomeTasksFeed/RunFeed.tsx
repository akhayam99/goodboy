import { useEffect, useRef } from 'react';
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
  const retries = useAppStore((state) => state.taskFeedRetries[workspaceId] ?? 0);
  const { refetch } = useInboxRecords({ workspaceId, rootPath: rootPath ?? '' });
  const refetchRef = useRef(refetch);
  useEffect(() => {
    refetchRef.current = refetch;
  });
  useEffect(() => {
    if (retries > 0) {
      refetchRef.current();
    }
  }, [retries]);
  return null;
};
