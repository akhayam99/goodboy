import type { WorkspaceId } from '@goodboy/types';
import { countNoun } from '../../../shared/utils/countNoun';
import type { TeamFailure } from '../../../store/slices/team/state';
import type { AppStore } from '../../../store/store';
import { keyFailureOf } from '../rows/keyFailureOf';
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

const { noAnswer, keyRefused, keyUnread, stale } = OPEN_THREAD_LINES;

const REASONS = {
  key: keyRefused,
  mac: keyUnread,
  away: noAnswer,
} as const satisfies Readonly<Record<TeamFailure, string>>;

export const missedReadOf = ({ state, workspaceId, channelName }: Params): MissedRead => {
  const asked = openChannelsOf({ state, workspaceId }).filter(
    (channel) =>
      !channel.isFound && (channelName === '' || isChannelNamed({ channel, channelName })),
  );
  const failed = asked.filter(({ failure }) => failure !== null);
  const isAllFailed = asked.length > 0 && failed.length === asked.length;
  const failure = state.teamFailures[workspaceId];
  if (failure !== undefined || isAllFailed) {
    const shown = failure === 'key' ? 'key' : (keyFailureOf({ channels: asked }) ?? failure);
    return { reason: REASONS[shown ?? 'away'], line: stale };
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
