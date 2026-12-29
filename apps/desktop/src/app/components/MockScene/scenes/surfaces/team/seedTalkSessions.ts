import { slackThreadExternalId } from '../../../../../../features/integrations/slack/threadFormulas';
import { TEAM_TALK } from '../../../../../../features/team/rows/TEAM_TALK';
import { useAppStore } from '../../../../../../store';
import { WORKSPACE_ID } from '../../BoardScene';

type Params = {
  readonly channelId: string;
  readonly count: number;
};

export const seedTalkSessions = ({ channelId, count }: Params): void =>
  useAppStore.setState(({ sessions, sessionExternalTasks }) => ({
    sessionExternalTasks: {
      ...sessionExternalTasks,
      ...Object.fromEntries(
        sessions
          .filter((session) => session.workspaceId === WORKSPACE_ID)
          .slice(0, count)
          .map(({ id, createdAt }) => [
            id,
            [
              {
                sessionId: id,
                provider: 'slack',
                externalId: slackThreadExternalId({ channelId, threadTs: TEAM_TALK }),
                identifier: 'Nora Vale',
                url: '',
                title: 'Messages with Nora Vale',
                createdAt,
              },
            ],
          ]),
      ),
    },
  }));
