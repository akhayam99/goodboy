import type { SlackIntegrationConfig, WorkspaceId } from '@goodboy/types';
import { maskMailSecrets } from '../../../shared/utils/maskSecrets/maskMailSecrets';
import type { IssueCandidate } from '../fetchIssueCandidates';
import {
  slackGetPermalink,
  slackListChannels,
  slackListThreadHeads,
  slackListUsers,
  type SlackChannel,
  type SlackMessage,
} from './client';
import { goalFromThread } from './goalFromThread';
import { slackUserNames } from './nameMaps';
import {
  slackThreadBranchSlug,
  slackThreadExternalId,
  slackThreadIdentifier,
  slackThreadTitle,
} from './threadFormulas';

const CHANNELS_WITHOUT_A_CHOICE = 12;
const CANDIDATE_CAP = 25;

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly config: SlackIntegrationConfig | null;
};

type Head = {
  readonly channel: SlackChannel;
  readonly head: SlackMessage;
};

const headTimestamp = (head: SlackMessage): string => head.latestReplyAt ?? head.postedAt ?? '';

type ChannelsParams = {
  readonly channels: ReadonlyArray<SlackChannel>;
  readonly config: SlackIntegrationConfig | null;
};

const channelsToRead = ({ channels, config }: ChannelsParams): ReadonlyArray<SlackChannel> => {
  const publicChannels = channels.filter((channel) => channel.kind === 'public');
  if (config?.hasSelectedChannels !== true) {
    return publicChannels.slice(0, CHANNELS_WITHOUT_A_CHOICE);
  }
  const followed = new Set(config.followedChannels.map((channel) => channel.id));
  return publicChannels.filter((channel) => followed.has(channel.id));
};

export const slackThreadCandidates = async ({
  workspaceId,
  config,
}: Params): Promise<ReadonlyArray<IssueCandidate>> => {
  const [channels, users] = await Promise.all([
    slackListChannels({ workspaceId }),
    slackListUsers({ workspaceId }),
  ]);
  const userNames = slackUserNames({ users });
  const perChannel = await Promise.all(
    channelsToRead({ channels, config }).map(async (channel) => {
      const heads = await slackListThreadHeads({ workspaceId, channelId: channel.id });
      return heads.map((head) => ({ channel, head }) satisfies Head);
    }),
  );
  const ranked = perChannel
    .flat()
    .sort((left, right) => headTimestamp(right.head).localeCompare(headTimestamp(left.head)))
    .slice(0, CANDIDATE_CAP);

  return Promise.all(
    ranked.map(async ({ channel, head }) => {
      const threadTs = head.threadTs ?? head.ts;
      const url = await slackGetPermalink({
        workspaceId,
        channelId: channel.id,
        messageTs: threadTs,
      }).catch(() => '');
      const goal = goalFromThread({ place: `#${channel.name}`, messages: [head], userNames });
      const text = maskMailSecrets({ text: head.text });
      return {
        provider: 'slack',
        externalId: slackThreadExternalId({ channelId: channel.id, threadTs }),
        identifier: slackThreadIdentifier({ channelName: channel.name, text }),
        title: slackThreadTitle({ text }),
        url,
        goal,
        body: goal,
        branchSlug: slackThreadBranchSlug({ text }),
      } satisfies IssueCandidate;
    }),
  );
};
