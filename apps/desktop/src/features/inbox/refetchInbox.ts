import type { WorkspaceId } from '@goodboy/types';
import { INBOX_REFETCHES } from './inboxRefetchMap';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const refetchInbox = ({ workspaceId }: Params): boolean => {
  const known = INBOX_REFETCHES.get(workspaceId);
  if (known === undefined || known.size === 0) {
    return false;
  }
  for (const refetch of known) {
    refetch();
  }
  return true;
};
