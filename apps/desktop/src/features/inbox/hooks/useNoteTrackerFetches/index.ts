import { useEffect, useRef } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { INBOX_PROVIDERS, type InboxProvider, type InboxRecord } from '../../types';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly records: ReadonlyArray<InboxRecord>;
  readonly loading: Readonly<Record<InboxProvider, boolean>>;
  readonly errors: Readonly<Record<InboxProvider, string | null>>;
};

type KeyParams = {
  readonly key: string;
};

const providersOf = ({ key }: KeyParams): ReadonlyArray<InboxProvider> =>
  INBOX_PROVIDERS.filter((provider) => key.split(' ').includes(provider));

export const useNoteTrackerFetches = ({ workspaceId, records, loading, errors }: Params): void => {
  const noteTrackerFetch = useAppStore((state) => state.noteTrackerFetch);
  const wasLoading = useRef<ReadonlyArray<InboxProvider>>([]);
  const loadingKey = INBOX_PROVIDERS.filter((provider) => loading[provider]).join(' ');
  const failedKey = INBOX_PROVIDERS.filter((provider) => errors[provider] !== null).join(' ');
  useEffect(() => {
    const isLoadingNow = providersOf({ key: loadingKey });
    const failed = providersOf({ key: failedKey });
    const finished = wasLoading.current.filter(
      (provider) => !isLoadingNow.includes(provider) && !failed.includes(provider),
    );
    wasLoading.current = isLoadingNow;
    const fetchedAt = Date.now();
    for (const provider of finished) {
      noteTrackerFetch({
        workspaceId,
        provider,
        records: records.filter((record) => record.provider === provider),
        fetchedAt,
      });
    }
  }, [noteTrackerFetch, workspaceId, records, loadingKey, failedKey]);
};
