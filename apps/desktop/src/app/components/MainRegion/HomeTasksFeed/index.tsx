import { Suspense } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { INBOX_PROVIDERS } from '../../../../features/inbox/types';
import { lazyNamed } from '../../../../shared/lib/lazyNamed';

const RunFeed = lazyNamed({
  load: () => import('./RunFeed'),
  pick: ({ RunFeed }) => RunFeed,
});

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const HomeTasksFeed = ({ workspaceId }: Props) => {
  const bindings = useAppStore((state) => state.workspaceIntegrations[workspaceId] ?? EMPTY_ARRAY);
  const isConnected = bindings.some((binding) =>
    INBOX_PROVIDERS.some((provider) => provider === binding.provider),
  );
  return isConnected ? (
    <Suspense fallback={null}>
      <RunFeed workspaceId={workspaceId} />
    </Suspense>
  ) : null;
};
