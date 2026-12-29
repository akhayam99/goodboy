import { newestTsOf } from './newestTsOf';
import type { TeamThreadView } from './teamRowTypes';

type Params = {
  readonly thread: TeamThreadView;
  readonly repliesReadTo: string | null;
};

export const teamFetchedTsOf = ({
  thread: { threadTs, head, messages, readToTs },
  repliesReadTo,
}: Params): string => {
  const latestReplyTs = head?.latestReplyTs ?? null;
  const isLatestFetched =
    latestReplyTs !== null && repliesReadTo !== null && latestReplyTs <= repliesReadTo;
  return (
    newestTsOf({
      times: [messages.at(-1)?.ts, readToTs, isLatestFetched ? latestReplyTs : null],
    }) ?? threadTs
  );
};
