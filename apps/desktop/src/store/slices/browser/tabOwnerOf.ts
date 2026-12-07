import type { SessionId } from '@goodboy/types';
import { scopeWorkspaceOf } from './scopeWorkspaceOf';
import type { TabOwner } from './types';

type Params = {
  readonly sessionId: SessionId;
};

export const tabOwnerOf = ({ sessionId }: Params): TabOwner => {
  const workspaceId = scopeWorkspaceOf({ sessionId });
  if (workspaceId !== null) {
    return { kind: 'workspace', workspaceId };
  }
  return { kind: 'session', sessionId };
};
