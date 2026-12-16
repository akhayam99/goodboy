import type { WorkspaceId } from '@goodboy/types';
import { starIdentityOf, starKey } from '../../integrations/starred/starredIssueOf';
import type { InboxRecord } from '../../inbox/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
  readonly record: InboxRecord;
};

export const recordStarredOf = ({ state, workspaceId, record }: Params): boolean | null => {
  const identity = starIdentityOf(record);
  if (identity === null) {
    return null;
  }
  const key = starKey(identity);
  return (state.starredIssues[workspaceId] ?? []).some((issue) => starKey(issue) === key);
};
