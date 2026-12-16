import { Suspense } from 'react';
import { EMPTY_ARRAY, useAppStore } from '../../../store';
import { INBOX_PROVIDERS } from '../../../features/inbox/types';
import { lazyNamed } from '../../../shared/lib/lazyNamed';

const RunFeed = lazyNamed({
  load: () => import('./RunFeed'),
  pick: ({ RunFeed }) => RunFeed,
});

export const TrackerFeed = () => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const bindings = useAppStore((state) =>
    workspaceId === null ? EMPTY_ARRAY : (state.workspaceIntegrations[workspaceId] ?? EMPTY_ARRAY),
  );
  const isConnected = bindings.some((binding) =>
    INBOX_PROVIDERS.some((provider) => provider === binding.provider),
  );
  return workspaceId !== null && isConnected ? (
    <Suspense fallback={null}>
      <RunFeed key={workspaceId} workspaceId={workspaceId} />
    </Suspense>
  ) : null;
};
