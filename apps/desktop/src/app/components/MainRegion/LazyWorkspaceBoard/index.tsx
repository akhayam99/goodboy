import { Suspense, useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { lazyNamed } from '../../../../shared/lib/lazyNamed';
import { PlaceSkeleton } from '../../../../shared/components/PlaceSkeleton';

const createBoard = () =>
  lazyNamed({
    load: () => import('../../../../features/workspace/components/StageBoard/WorkspaceBoard'),
    pick: ({ WorkspaceBoard }) => WorkspaceBoard,
  });

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const LazyWorkspaceBoard = ({ workspaceId }: Props) => {
  const [Board] = useState(createBoard);
  return (
    <Suspense fallback={<PlaceSkeleton shape="cards" page="board" label="Loading the board" />}>
      <Board workspaceId={workspaceId} />
    </Suspense>
  );
};
