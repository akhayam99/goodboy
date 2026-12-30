import { isTeamTalkChannel } from './isTeamTalkChannel';
import type { TeamChannel } from './teamSnapshot';

type Params = {
  readonly channels: ReadonlyArray<TeamChannel>;
};

type Reading = {
  readonly done: number;
  readonly total: number;
  readonly isOver: boolean;
};

export const teamReadingOf = ({ channels }: Params): Reading => {
  const followed = channels.filter(
    (channel) => !channel.isFound && !isTeamTalkChannel({ channel }),
  );
  const total = followed.length;
  const done = followed.filter(
    (channel) => channel.isFirstPassOver || channel.failure !== null,
  ).length;
  return {
    done,
    total,
    isOver: done === total && channels.some((channel) => channel.isFirstPassOver),
  };
};
