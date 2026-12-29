import { adaptGitlab } from '../../../inbox/adapters/gitlab';
import { gitlabSearchIssues } from '../../../integrations/gitlab/gitlabSearchIssues';
import type { HostParams, HostRead } from '../types';
import { firstFound } from './firstFound';
import { NoPlaceError } from './NoPlaceError';
import { readPlaces } from './readPlaces';
import { repoPathsOf } from './repoPathsOf';

const PAGE = 25;

export const gitlabTasksOf = async ({
  scope,
  ask,
  isMine,
  timeUp,
}: HostParams): Promise<HostRead> => {
  const host = scope.gitlabHost;
  if (host === null) {
    throw new NoPlaceError('GitLab has no host here');
  }
  const places = await repoPathsOf({ projects: scope.projects, host: 'gitlab', gitlabHost: host });
  return firstFound({
    wordings: ask.phrases.length === 0 ? [''] : ask.phrases.map(({ stems }) => stems.join(' ')),
    read: async ({ wording: text }) => {
      const { found, isPartial, unread } = await readPlaces({
        places,
        pageSize: PAGE,
        timeUp,
        read: ({ place: projectPath }) =>
          gitlabSearchIssues({
            workspaceId: scope.workspaceId,
            host,
            projectPath,
            text,
            state: ask.state,
            isMine,
          }),
      });
      return {
        records: found.flatMap((issue) =>
          adaptGitlab({
            issueGroups: [
              {
                key: issue.references.full,
                label: issue.references.full.split('#')[0] ?? issue.references.full,
                rows: [{ issue, sessionId: null }],
              },
            ],
            mrGroups: [],
            host,
          }),
        ),
        isPartial,
        unread,
      };
    },
  });
};
