import type { SessionId } from '@goodboy/types';
import { adaptLinearIssues } from '../../../inbox/adapters/linear';
import { linearSearchIssues } from '../../../integrations/linear/client';
import { buildIssueGroups } from '../../../integrations/linear/LinearStudio/buildIssueGroups';
import type { HostParams, HostRead } from '../types';

const PAGE = 50;
const NO_SESSIONS: ReadonlyMap<string, SessionId> = new Map();

export const linearTasksOf = async ({ scope, ask, isMine }: HostParams): Promise<HostRead> => {
  const issues = await linearSearchIssues({
    workspaceId: scope.workspaceId,
    phrases: ask.phrases.map(({ stems }) => stems),
    state: ask.state,
    isMine,
  });
  return {
    records: adaptLinearIssues({
      groups: buildIssueGroups({ issues, sessionIdByExternalId: NO_SESSIONS }),
    }),
    isPartial: issues.length >= PAGE,
    unread: null,
  };
};
