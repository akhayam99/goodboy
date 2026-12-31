import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { TeamThreadParams } from '../../../store/slices/team/types';
import { NOT_TOLD } from '../../mail/work/NOT_TOLD';
import { activeChatBackend } from '../../workspace-chat/activeChatBackend';

type Params = TeamThreadParams & {
  readonly turnId: string;
};

export const stopThreadCodeCheck = async ({ turnId, ...chat }: Params): Promise<void> => {
  const { teamChats, settleTeamTurn } = useAppStore.getState();
  const turn = teamChats[teamThreadKeyOf(chat)]?.find(({ id }) => id === turnId);
  const runId = turn?.check?.runId ?? null;
  if (turn === undefined || turn.check === null || runId === null) {
    return;
  }
  settleTeamTurn({
    ...chat,
    turn: {
      ...turn,
      check: { ...turn.check, status: 'offered', runId: null },
      spend: NOT_TOLD,
    },
  });
  await activeChatBackend.cancelTurn({ runId });
};
