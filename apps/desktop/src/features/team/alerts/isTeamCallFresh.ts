import type { TeamChannelRead, TeamMark } from '@goodboy/types';
import { isTeamTalkYoung } from '../rows/isTeamTalkYoung';
import type { TeamRow } from '../rows/teamRowTypes';
import type { TeamChannel } from '../rows/teamSnapshot';

type Params = {
  readonly row: Pick<TeamRow, 'channelId' | 'threadTs' | 'reasonTs' | 'isNew'>;
  readonly channel: TeamChannel;
  readonly marks: ReadonlyArray<TeamMark>;
  readonly channelReads: ReadonlyArray<TeamChannelRead>;
  readonly now: number;
};

export const isTeamCallFresh = ({ row, channel, marks, channelReads, now }: Params): boolean => {
  const { channelId, threadTs, reasonTs, isNew } = row;
  if (reasonTs === null || !isNew) {
    return false;
  }
  const isKnown = marks.some(
    (mark) =>
      mark.kind === 'waiting' &&
      mark.channelId === channelId &&
      mark.threadTs === threadTs &&
      mark.lastTs >= reasonTs,
  );
  if (isKnown) {
    return false;
  }
  const read = channelReads.find((candidate) => candidate.channelId === channelId);
  if (read !== undefined) {
    return reasonTs > read.startTs && reasonTs > read.readTs;
  }
  return channel.isFound || isTeamTalkYoung({ channel, now });
};
