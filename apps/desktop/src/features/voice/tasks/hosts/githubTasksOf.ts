import { adaptGithubIssues } from '../../../inbox/adapters/github';
import { ghSearchIssues } from '../../../integrations/github/github';
import type { HostParams, HostRead } from '../types';
import { firstFound } from './firstFound';
import { placedRecord } from './placedRecord';
import { readPlaces } from './readPlaces';
import { repoPathsOf } from './repoPathsOf';
import { wordingsOf } from './wordingsOf';

const PAGE = 25;

export const githubTasksOf = async ({
  scope,
  ask,
  isMine,
  timeUp,
}: HostParams): Promise<HostRead> => {
  const places = await repoPathsOf({ projects: scope.projects, host: 'github', gitlabHost: null });
  return firstFound({
    wordings: wordingsOf({ phrases: ask.phrases }),
    read: async ({ wording: words }) => {
      const { found, isPartial, unread } = await readPlaces({
        places,
        pageSize: PAGE,
        timeUp,
        read: ({ place: repo }) =>
          ghSearchIssues({
            repo,
            words,
            state: ask.state,
            isMine,
            workspaceId: scope.workspaceId,
          }),
      });
      const rows = found.map((issue) => ({ issue, sessionId: null }));
      return {
        records: adaptGithubIssues({ groups: [{ key: 'found', label: 'Found', rows }] }).map(
          (record) => placedRecord({ record, place: record.context }),
        ),
        isPartial,
        unread,
      };
    },
  });
};
