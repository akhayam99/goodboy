import { INBOX_PROVIDERS, type InboxRecord } from '../../inbox/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
};

export type TrackerItem = {
  readonly record: InboxRecord;
  readonly fetchedAt: number;
};

export const trackerItemsOf = ({ state }: Params): ReadonlyArray<TrackerItem> => {
  const workspaceId = state.currentWorkspaceId;
  if (workspaceId === null) {
    return [];
  }
  const sources = state.trackerSources[workspaceId] ?? {};
  return INBOX_PROVIDERS.flatMap((provider) => {
    const source = sources[provider];
    return source === undefined
      ? []
      : source.records.map((record) => ({ record, fetchedAt: source.fetchedAt }));
  });
};
