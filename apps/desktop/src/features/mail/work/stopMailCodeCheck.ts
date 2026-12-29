import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { activeChatBackend } from '../../workspace-chat/activeChatBackend';
import { mailChatKeyOf } from './mailChatKeyOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string;
  readonly turnId: string;
};

export const stopMailCodeCheck = async ({
  workspaceId,
  rowHash,
  turnId,
}: Params): Promise<void> => {
  const { mailChats, settleMailTurn } = useAppStore.getState();
  const turn = mailChats[mailChatKeyOf({ workspaceId, rowHash })]?.find(({ id }) => id === turnId);
  const runId = turn?.check?.runId ?? null;
  if (turn === undefined || turn.check === null || runId === null) {
    return;
  }
  settleMailTurn({
    workspaceId,
    rowHash,
    turn: { ...turn, check: { ...turn.check, status: 'offered', runId: null } },
  });
  await activeChatBackend.cancelTurn({ runId });
};
