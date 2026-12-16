import type { WorkspaceId } from '@goodboy/types';
import { INBOX_SOURCE_NAME } from '../../../features/inbox/inboxSourceName';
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

const staleOf = ({
  get,
  workspaceId,
  providers,
  since,
}: FreshParams): ReadonlyArray<InboxProvider> => {
  const sources = get().trackerSources[workspaceId] ?? {};
  return providers.filter((provider) => (sources[provider]?.fetchedAt ?? 0) < since);
};

type FailedParams = {
  readonly get: GetFn;
  readonly workspaceId: WorkspaceId;
  readonly stale: ReadonlyArray<InboxProvider>;
};

const failedProvidersOf = ({
  get,
  workspaceId,
  stale,
}: FailedParams): ReadonlyArray<InboxProvider> => {
  const failed = get().taskFeedFailed[workspaceId] ?? [];
  return stale.filter((provider) => failed.includes(provider));
};

export const refreshTrackerItems = ({ get }: SliceDeps) => {
  return async ({ workspaceId }: RefreshTrackerItemsParams): Promise<void> => {
    const sources = get().trackerSources[workspaceId] ?? {};
    const bindings = get().workspaceIntegrations[workspaceId] ?? [];
    const providers = INBOX_PROVIDERS.filter(
      (provider) =>
        sources[provider] !== undefined ||
        bindings.some((binding) => binding.provider === provider),
    );
    if (providers.length === 0) {
      throw new Error('Tasks are not loaded yet');
    }
    const since = Date.now();
    get().retryTaskFeed({ workspaceId });
    const deadline = since + TRACKER_REFRESH_TIMEOUT_MS;
    let hasLoaded = false;
    while (Date.now() < deadline) {
      const stale = staleOf({ get, workspaceId, providers, since });
      if (stale.length === 0) {
        return;
      }
      const isLoading = get().taskFeedLoading[workspaceId] === true;
      hasLoaded = hasLoaded || isLoading;
      const failed = failedProvidersOf({ get, workspaceId, stale });
      if (hasLoaded && !isLoading && failed.length === stale.length) {
        throw new Error(
          `${failed.map((provider) => INBOX_SOURCE_NAME[provider]).join(', ')} did not answer`,
        );
      }
      await new Promise<void>((resolve) => setTimeout(resolve, TRACKER_REFRESH_POLL_MS));
    }
    throw new Error('Tasks did not answer');
  };
};
