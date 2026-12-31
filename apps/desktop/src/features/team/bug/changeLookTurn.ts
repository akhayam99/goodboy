import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { TeamThreadParams } from '../../../store/slices/team/types';
import type { TeamChatTurn } from '../work/teamChatTypes';
import type { BugLook } from './bugLookTypes';

type Params = TeamThreadParams & {
  readonly turnId: string;
  readonly change?: Partial<TeamChatTurn>;
  readonly look?: Partial<BugLook>;
};

export const changeLookTurn = ({ turnId, change = {}, look = {}, ...chat }: Params): void => {
  const { teamChats, settleTeamTurn } = useAppStore.getState();
  const turn = teamChats[teamThreadKeyOf(chat)]?.find(({ id }) => id === turnId);
  if (turn === undefined || turn.look === null) {
    return;
  }
  settleTeamTurn({ ...chat, turn: { ...turn, ...change, look: { ...turn.look, ...look } } });
};
