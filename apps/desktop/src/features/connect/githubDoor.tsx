import { Suspense } from 'react';
import { SkeletonRows } from '@goodboy/ui';
import type { GithubDoor } from '../../shared/components/githubDoorContext';
import { lazyNamed } from '../../shared/lib/lazyNamed';

const GithubConnect = lazyNamed({
  load: () => import('./tools/GithubConnect'),
  pick: ({ GithubConnect }) => GithubConnect,
});

export const githubDoor: GithubDoor = ({ repo, onDone, onClose }) => (
  <Suspense fallback={<SkeletonRows label="Loading the sign in" />}>
    <GithubConnect
      key={repo ?? ''}
      workspaceId={null}
      repo={repo}
      right={null}
      why={null}
      hasHead
      isFlat={false}
      shouldTakeFocus
      shouldAskAtOnce
      onDone={onDone}
      onClose={onClose}
    />
  </Suspense>
);
