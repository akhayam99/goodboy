import type { WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { INBOX_PROVIDERS } from '../../../../features/inbox/types';
import { RunFeed } from './RunFeed';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const HomeTasksFeed = ({ workspaceId }: Props) => {
  const bindings = useAppStore((state) => state.workspaceIntegrations[workspaceId] ?? EMPTY_ARRAY);
  const isConnected = bindings.some((binding) =>
    INBOX_PROVIDERS.some((provider) => provider === binding.provider),
  );
  return isConnected ? <RunFeed workspaceId={workspaceId} /> : null;
};
