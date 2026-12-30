import { brandId, type SlackIntegrationBinding, type WorkspaceId } from '@goodboy/types';
import { configFromSlackConnection } from '../../../../store/slices/integrations/configFromSlackConnection';
import type { AppStore } from '../../../../store/store';
import { ADA, ME, OMAR, reachOf, rowsAt } from '../../rows/testing/teamFixtures';
import type { TeamChannel } from '../../rows/teamSnapshot';

type Followed = SlackIntegrationBinding['config']['followedChannels'];

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly followed?: Followed;
  readonly userId?: string;
  readonly myGroupIds?: ReadonlyArray<string>;
};

type SlackFeedState = Pick<AppStore, 'workspaceIntegrations' | 'slackUsers' | 'teamFeeds'>;

const AT = brandId<SlackIntegrationBinding['createdAt']>({ value: '2026-12-01T00:00:00.000Z' });
const LATE = 7_200;
const PEOPLE = [
  { id: ME, name: 'Robin', isBot: false, isDeleted: false, avatarUrl: null },
  { id: ADA, name: 'Ada', isBot: false, isDeleted: false, avatarUrl: null },
  { id: OMAR, name: 'Omar', isBot: false, isDeleted: false, avatarUrl: null },
];

export const slackFeedStateOf = ({
  workspaceId,
  channels,
  followed,
  userId = ME,
  myGroupIds = [],
}: Params): SlackFeedState => {
  const connection = { teamId: 'T1', teamName: 'Harborline', userId, userName: 'robin' };
  const binding: SlackIntegrationBinding = {
    id: brandId({ value: 'binding-slack' }),
    projectId: null,
    workspaceId,
    provider: 'slack',
    config: {
      ...configFromSlackConnection({ connection }),
      followedChannels: followed ?? [],
      hasSelectedChannels: followed !== undefined,
    },
    credentialId: brandId({ value: 'credential-slack' }),
    createdAt: AT,
    updatedAt: AT,
  };
  const rows = rowsAt({ channels, now: LATE, userId, myGroupIds }).map((row) => ({
    ...row,
    workspaceId,
  }));
  return {
    workspaceIntegrations: { [workspaceId]: [binding] },
    slackUsers: { [workspaceId]: PEOPLE },
    teamFeeds: {
      [workspaceId]: {
        person: { source: 'slack', teamId: 'T1', userId },
        reach: reachOf({ myGroupIds }),
        channels,
        threadFailures: [],
        marks: [],
        channelReads: [],
        agentWrites: [],
        rows,
        waiting: null,
      },
    },
  };
};
