import type { SessionId, WorkspaceId } from '@goodboy/types';
import { scopeWorkspaceOf } from './scopeWorkspaceOf';

type Params = {
  readonly sessionId: SessionId;
};

type ReportTarget = {
  readonly sessionId?: SessionId;
  readonly workspaceId?: WorkspaceId;
};

export const browserReportTarget = ({ sessionId }: Params): ReportTarget => {
  const workspaceId = scopeWorkspaceOf({ sessionId });
  if (workspaceId !== null) {
    return { workspaceId };
  }
  return { sessionId };
};
