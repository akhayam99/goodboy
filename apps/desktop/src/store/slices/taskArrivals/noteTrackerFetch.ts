import type { WorkspaceId } from '@goodboy/types';
import type { InboxProvider, InboxRecord } from '../../../features/inbox/types';
import type { SliceDeps } from '../../slice-types';

export type NoteTrackerFetchParams = {
  readonly workspaceId: WorkspaceId;
  readonly provider: InboxProvider;
  readonly records: ReadonlyArray<InboxRecord>;
  readonly fetchedAt: number;
};

export const noteTrackerFetch = ({ set }: SliceDeps) => {
  return ({ workspaceId, provider, records, fetchedAt }: NoteTrackerFetchParams): void =>
    set((current) => {
      const sources = current.trackerSources[workspaceId] ?? {};
      const held = sources[provider];
      if (held !== undefined && held.fetchedAt > fetchedAt) {
        return {};
      }
      return {
        trackerSources: {
          ...current.trackerSources,
          [workspaceId]: { ...sources, [provider]: { records, fetchedAt } },
        },
      };
    });
};
