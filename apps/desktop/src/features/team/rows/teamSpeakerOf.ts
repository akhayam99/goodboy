import { newestMessageOf } from './newestMessageOf';
import type { TeamRowPerson, TeamThreadMessage, TeamThreadView } from './teamRowTypes';
import type { TeamChannel } from './teamSnapshot';
import { TEAM_TALK } from './TEAM_TALK';

type Params = {
  readonly channel: Pick<TeamChannel, 'kind' | 'withUserIds'>;
  readonly thread: TeamThreadView;
  readonly message: TeamThreadMessage;
};

export const teamSpeakerOf = ({ channel, thread, message }: Params): TeamRowPerson => {
  const isWholeTalk = thread.threadTs === TEAM_TALK;
  const other = isWholeTalk
    ? (newestMessageOf({ thread, isWanted: ({ message: said }) => said.author === 'person' }) ??
      newestMessageOf({ thread, isWanted: ({ message: said }) => said.author === 'robot' }))
    : null;
  const [withUserId] = channel.withUserIds;
  if (isWholeTalk && other === null && withUserId !== undefined) {
    return { userId: withUserId, robotName: null, isRobot: false };
  }
  const speaker = other ?? message;
  return {
    userId: speaker.userId,
    robotName: speaker.robotName,
    isRobot: speaker.author === 'robot',
  };
};
