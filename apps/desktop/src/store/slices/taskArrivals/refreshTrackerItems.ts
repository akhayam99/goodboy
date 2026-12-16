import type { WorkspaceId } from '@goodboy/types';
import { INBOX_PROVIDERS, type InboxProvider } from '../../../features/inbox/types';
import type { GetFn, SliceDeps } from '../../slice-types';

export type RefreshTrackerItemsParams = {
  readonly workspaceId: WorkspaceId;
};

type FreshParams = {
  readonly get: GetFn;
  readonly workspaceId: WorkspaceId;
  readonly providers: ReadonlyArray<InboxProvider>;
  readonly since: number;
};

export const TRACKER_REFRESH_POLL_MS = 200;

export const TRACKER_REFRESH_TIMEOUT_MS = 15_000;

const isEverySourceFresh = ({ get, workspaceId, providers, since }: FreshParams): boolean => {
  const sources = get().trackerSources[workspaceId] ?? {};
  return providers.every((provider) => (sources[provider]?.fetchedAt ?? 0) >= since);
};

export const refreshTrackerItems = ({ get }: SliceDeps) => {
  return async ({ workspaceId }: RefreshTrackerItemsParams): Promise<void> => {
    const sources = get().trackerSources[workspaceId] ?? {};
    const providers = INBOX_PROVIDERS.filter((provider) => sources[provider] !== undefined);
    if (providers.length === 0) {
      throw new Error('Tasks are not loaded yet');
    }
    const since = Date.now();
    get().retryTaskFeed({ workspaceId });
    const deadline = since + TRACKER_REFRESH_TIMEOUT_MS;
    while (!isEverySourceFresh({ get, workspaceId, providers, since })) {
      if (Date.now() >= deadline) {
        throw new Error('Tasks did not answer');
      }
      await new Promise<void>((resolve) => setTimeout(resolve, TRACKER_REFRESH_POLL_MS));
    }
  };
};
