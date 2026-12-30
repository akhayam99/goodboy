import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { TeamThreadParams } from '../../../store/slices/team/types';
import { cancelThreadRead } from './cancelThreadRead';

type Params = TeamThreadParams;

export const stopThreadQuestion = async ({ ...chat }: Params): Promise<string | null> => {
  const { teamChats, dropTeamTurn } = useAppStore.getState();
  const turn = teamChats[teamThreadKeyOf(chat)]?.find(({ status }) => status === 'running');
  if (turn === undefined) {
    return null;
  }
  dropTeamTurn({ ...chat, turn });
  await cancelThreadRead({ runId: turn.runId });
  return turn.question;
};
