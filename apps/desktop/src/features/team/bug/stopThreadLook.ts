import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { TeamThreadParams } from '../../../store/slices/team/types';
import { cancelThreadRead } from '../work/cancelThreadRead';
import { changeLookTurn } from './changeLookTurn';

type Params = TeamThreadParams & { readonly turnId: string };

export const stopThreadLook = async ({ turnId, ...chat }: Params): Promise<void> => {
  const { teamChats, dropTeamTurn } = useAppStore.getState();
  const turn = teamChats[teamThreadKeyOf(chat)]?.find(({ id }) => id === turnId);
  const look = turn?.look ?? null;
  if (turn === undefined || look === null || turn.status !== 'running') {
    return;
  }
  if (look.account !== null) {
    changeLookTurn({
      ...chat,
      turnId,
      change: { status: 'done' },
      look: {
        stage: 'offered',
        runId: null,
        tookMs: look.tookMs + Date.now() - look.startedAt,
      },
    });
    return;
  }
  dropTeamTurn({ ...chat, turn });
  await cancelThreadRead({ runId: turn.runId });
};
