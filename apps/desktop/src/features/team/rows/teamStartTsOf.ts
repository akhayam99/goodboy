import { newestTsOf } from './newestTsOf';
import type { TeamChannel } from './teamSnapshot';

type Params = {
  readonly channel: TeamChannel;
};

const NOTHING_YET = '0';

export const teamStartTsOf = ({ channel }: Params): string => {
  const messages = [...channel.messages, ...channel.threads.flatMap((thread) => thread.messages)];
  return (
    newestTsOf({ times: messages.flatMap((message) => [message.ts, message.latestReplyTs]) }) ??
    NOTHING_YET
  );
};
