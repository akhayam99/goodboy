import type { TeamPerson, WorkspaceId } from '@goodboy/types';
import { installSceneTeam } from '../team/installSceneTeam';
import { sceneChannel } from '../team/sceneChannel';
import { sceneMessage } from '../team/sceneMessage';
import { STORY_SLACK_CHANNELS, STORY_SLACK_USERS } from './storyTasks';

type AgoParams = {
  readonly minutes: number;
};

type Params = {
  readonly workspaceId: WorkspaceId;
};

const ME = 'demo-story-user-dana';
const NADIA = 'demo-story-user-nadia';
const MARCO = 'demo-story-user-marco';
const PERSON: TeamPerson = { source: 'slack', teamId: 'demo-story-team', userId: ME };
const [PAYMENTS, RELEASES] = STORY_SLACK_CHANNELS;

const tsAgo = ({ minutes }: AgoParams): string =>
  `${Math.floor(Date.now() / 1000) - minutes * 60}.000100`;

export const seedStoryTeam = ({ workspaceId }: Params): void => {
  const creditsTs = tsAgo({ minutes: 20 });
  const answers = [
    sceneMessage({
      ts: tsAgo({ minutes: 16 }),
      threadTs: creditsTs,
      by: MARCO,
      text: `Looks like the retry path. <@${ME}> is this the one in HBL-412?`,
    }),
  ];
  const channels = [
    sceneChannel({
      channelId: PAYMENTS?.id ?? '',
      name: PAYMENTS?.name ?? '',
      threads: [
        {
          head: sceneMessage({
            ts: creditsTs,
            by: NADIA,
            text: 'Seeing double credits on two accounts this morning. Same delivery id on both rows.',
            replies: answers,
            reactions: [{ name: 'eyes', count: 1, users: [MARCO] }],
          }),
          replies: answers,
        },
        {
          head: sceneMessage({
            ts: tsAgo({ minutes: 150 }),
            by: MARCO,
            text: 'The webhook dashboard has a new panel for retries.',
          }),
        },
      ],
    }),
    sceneChannel({
      channelId: RELEASES?.id ?? '',
      name: RELEASES?.name ?? '',
      threads: [
        {
          head: sceneMessage({
            ts: tsAgo({ minutes: 60 }),
            by: MARCO,
            text: 'Cutting 2.18 once the retry fix is in. Anything else that should ride along?',
          }),
        },
      ],
    }),
  ];
  installSceneTeam({
    workspaceId,
    person: PERSON,
    people: STORY_SLACK_USERS,
    channels,
    channelReads: channels.map(({ channelId }) => ({
      channelId,
      startTs: tsAgo({ minutes: 30 }),
      readTs: '0',
    })),
  });
};
