import type { SessionId } from '@goodboy/types';
import { adaptJiraIssues } from '../../../inbox/adapters/jira';
import { jiraSearchIssues } from '../../../integrations/jira/client';
import { buildIssueGroups } from '../../../integrations/jira/JiraStudio/buildIssueGroups';
import type { HostParams, HostRead } from '../types';
import { NoPlaceError } from './NoPlaceError';

const PAGE = 50;
const NO_SESSIONS: ReadonlyMap<string, SessionId> = new Map();

export const jiraTasksOf = async ({ scope, ask, isMine }: HostParams): Promise<HostRead> => {
  if (scope.jira === null) {
    throw new NoPlaceError('Jira has no project here');
  }
  const issues = await jiraSearchIssues({
    workspaceId: scope.workspaceId,
    siteUrl: scope.jira.siteUrl,
    email: scope.jira.email,
    projectKey: scope.jira.projectKey,
    phrases: ask.phrases.flatMap(({ stems, joined }) =>
      stems.length > 1 ? [stems, [joined]] : [stems],
    ),
    state: ask.state,
    isMine,
  });
  return {
    records: adaptJiraIssues({
      groups: buildIssueGroups({ issues, sessionIdByExternalId: NO_SESSIONS }),
    }),
    isPartial: issues.length >= PAGE,
    unread: null,
  };
};
