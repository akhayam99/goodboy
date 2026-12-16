import type { WorkspaceId } from '@goodboy/types';
import { INBOX_REFETCHES } from './inboxRefetchMap';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly refetch: () => void;
};

export const registerInboxRefetch = ({ workspaceId, refetch }: Params): (() => void) => {
  const known = INBOX_REFETCHES.get(workspaceId) ?? new Set<() => void>();
  known.add(refetch);
  INBOX_REFETCHES.set(workspaceId, known);
  return () => {
    known.delete(refetch);
    if (known.size === 0) {
      INBOX_REFETCHES.delete(workspaceId);
    }
  };
};
