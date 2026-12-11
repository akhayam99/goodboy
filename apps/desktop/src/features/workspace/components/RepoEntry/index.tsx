import { Suspense } from 'react';
import { SkeletonRows } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { lazyNamed } from '../../../../shared/lib/lazyNamed';
import { useRepoEntries } from '../../hooks/useRepoEntries';

const RepoEntryPanel = lazyNamed({
  load: () => import('./RepoEntryPanel'),
  pick: ({ RepoEntryPanel }) => RepoEntryPanel,
});

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const RepoEntry = ({ workspaceId }: Props) => {
  const entries = useRepoEntries({ workspaceId });
  if (entries.length === 0) {
    return null;
  }
  return (
    <Suspense fallback={<SkeletonRows label="Loading projects" />}>
      <RepoEntryPanel workspaceId={workspaceId} entries={entries} />
    </Suspense>
  );
};
