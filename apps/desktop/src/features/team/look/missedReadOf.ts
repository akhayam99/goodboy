import type { WorkspaceId } from '@goodboy/types';
import { countNoun } from '../../../shared/utils/countNoun';
import type { AppStore } from '../../../store/store';
import { isTeamKeyKind } from '../rows/isTeamKeyKind';
import { isChannelNamed } from './isChannelNamed';
import { OPEN_THREAD_LINES } from './OPEN_THREAD_LINES';
import { openChannelsOf } from './openChannelsOf';

type Params = {
  readonly state: Pick<AppStore, 'workspaceIntegrations' | 'teamFeeds' | 'teamFailures'>;
  readonly workspaceId: WorkspaceId;
  readonly channelName: string;
};

type MissedRead = {
  readonly reason: string | null;
  readonly line: string | null;
};

const { noAnswer, keyRefused, stale } = OPEN_THREAD_LINES;

export const missedReadOf = ({ state, workspaceId, channelName }: Params): MissedRead => {
  const asked = openChannelsOf({ state, workspaceId }).filter(
    (channel) =>
      !channel.isFound && (channelName === '' || isChannelNamed({ channel, channelName })),
  );
  const failed = asked.filter(({ failure }) => failure !== null);
  const isAllFailed = asked.length > 0 && failed.length === asked.length;
  const failure = state.teamFailures[workspaceId];
  const isKeyRefused =
    failure === 'key' ||
    (isAllFailed && failed.every(({ failure: kind }) => isTeamKeyKind({ kind })));
  if (failure !== undefined || isAllFailed) {
    return { reason: isKeyRefused ? keyRefused : noAnswer, line: stale };
  }
  const threads = (state.teamFeeds[workspaceId]?.threadFailures ?? []).filter(({ channelId }) =>
    asked.some((channel) => channel.channelId === channelId && channel.failure === null),
  );
  const missing = [
    ...(failed.length > 0 ? [countNoun({ count: failed.length, one: 'channel' })] : []),
    ...(threads.length > 0 ? [countNoun({ count: threads.length, one: 'thread' })] : []),
  ].join(' and ');
  return {
    reason: null,
    line: missing === '' ? null : `Slack didn't give ${missing}: say that this part was not read.`,
  };
};
