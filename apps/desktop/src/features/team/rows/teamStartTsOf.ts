import { isTeamTalkYoung } from './isTeamTalkYoung';
import { newestTsOf } from './newestTsOf';
import type { TeamChannel } from './teamSnapshot';

type Params = {
  readonly channel: TeamChannel;
  readonly now: number;
};

const NOTHING_YET = '0';

export const teamStartTsOf = ({ channel, now }: Params): string => {
  if (channel.isFound || isTeamTalkYoung({ channel, now })) {
    return NOTHING_YET;
  }
  const messages = [...channel.messages, ...channel.threads.flatMap((thread) => thread.messages)];
  return (
    newestTsOf({ times: messages.flatMap((message) => [message.ts, message.latestReplyTs]) }) ??
    NOTHING_YET
  );
};
